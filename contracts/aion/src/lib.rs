#![no_std]
//! Aion: endowment-funded permanent Soroban state.
//!
//! An owner pins a record with one deposit. The deposit sits in a yield source; only the yield
//! above the deposit (the "surplus") pays whoever extends the record's TTL. The extension happens
//! inside the paid call, so payment and renewal are one atomic, permissionless transaction.
//! See `specs/aion.md`.
use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    contract, contractclient, contracterror, contractevent, contractimpl, contracttype,
    symbol_short, token, vec, Address, Bytes, BytesN, Env, IntoVal,
};

pub const BPS: i128 = 10_000;
/// Rent is configured in micro-stroops per ledger (real rent for small entries is below 1 stroop/ledger).
pub const MICRO: i128 = 1_000_000;
/// Share index fixed point used by every yield source.
pub const INDEX_ONE: i128 = 1_000_000_000;
/// Bytes a pin's ledger entry holds besides the record itself (key, owner, amounts, live_until).
/// Measured on testnet 15 Dec 2026: a pin with a 36-byte record is a 344-byte entry (DEPLOYMENTS.md).
pub const ENTRY_OVERHEAD: u32 = 308;

/// What a yield venue must expose. The deployed system uses `blend-adapter` over a real Blend pool.
#[contractclient(name = "YieldSourceClient")]
pub trait YieldSource {
    /// Pulls `amount` of the underlying from `from`, returns shares minted.
    fn deposit(env: Env, from: Address, amount: i128) -> i128;
    /// Burns `shares`, sends the underlying to `to`, returns the amount sent.
    fn withdraw(env: Env, to: Address, shares: i128) -> i128;
    /// Underlying value of one share, scaled by 1e9. Monotonic non-decreasing.
    fn index(env: Env) -> i128;
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    pub admin: Address,
    /// SEP-41 token the endowment is held in (native XLM SAC: rent is paid in XLM).
    pub token: Address,
    pub yield_src: Address,
    /// Rent model, micro-stroops per ledger: base + per_byte * (data_len + ENTRY_OVERHEAD).
    pub rent_base_micro: i128,
    pub rent_byte_micro: i128,
    /// Fixed non-rent cost of one extend transaction, stroops.
    pub op_fee: i128,
    pub ledgers_per_year: u32,
    /// Conservative yearly yield used for SIZING only.
    pub yield_bps: u32,
    /// Extra overfunding, e.g. 5000 = +50%.
    pub safety_bps: u32,
    /// Keeper margin on top of the cost reimbursement.
    pub bounty_bps: u32,
    /// Each touch sets the entry's TTL to now + extend_to (must stay under the network max_entry_ttl).
    pub extend_to: u32,
    /// A pin is due once live_until - now <= threshold.
    pub threshold: u32,
    pub max_data: u32,
    /// Limits on the admin-set rent model (the trust assumption, bounded): each call to `set_rent` may move
    /// `rent_base_micro` and `rent_byte_micro` by at most this many bps of their current value...
    pub rent_step_bps: u32,
    /// ...may never set `op_fee` above this cap (fixed at init)...
    pub max_op_fee: i128,
    /// ...and may be called at most once per this many ledgers.
    pub rent_cooldown: u32,
}

#[contracttype]
#[derive(Clone)]
pub enum Key {
    Config,
    Pin(BytesN<32>),
    Count,
    LastRent,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Pin {
    pub owner: Address,
    pub shares: i128,
    pub principal: i128,
    pub live_until: u32,
    pub data: Bytes,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Status {
    pub owner: Address,
    pub size: u32,
    pub value: i128,
    pub principal: i128,
    pub surplus: i128,
    pub live_until: u32,
    pub due: bool,
    /// What a touch would pay right now (rent for the ledgers it adds, op fee, bounty).
    pub payout: i128,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    NotInitialized = 1,
    Underfunded = 2,
    AlreadyPinned = 3,
    NotFound = 4,
    NotDue = 5,
    NotOwner = 6,
    BadParams = 7,
    Math = 8,
    NoSurplus = 9,
    TooLarge = 10,
    AlreadyInitialized = 11,
    /// `set_rent` asked for a value outside the limits fixed at init.
    OutOfBounds = 12,
    /// `set_rent` was called again before `rent_cooldown` ledgers passed.
    TooSoon = 13,
}

#[contractevent]
pub struct Pinned {
    #[topic]
    pub id: BytesN<32>,
    #[topic]
    pub owner: Address,
    pub principal: i128,
    pub size: u32,
    pub live_until: u32,
}
#[contractevent]
pub struct Touched {
    #[topic]
    pub id: BytesN<32>,
    #[topic]
    pub keeper: Address,
    pub live_until: u32,
    pub paid: i128,
}
#[contractevent]
pub struct RentChanged {
    pub rent_base_micro: i128,
    pub rent_byte_micro: i128,
    pub op_fee: i128,
}
#[contractevent]
pub struct ToppedUp {
    #[topic]
    pub id: BytesN<32>,
    pub amount: i128,
    pub principal: i128,
}
#[contractevent]
pub struct Unpinned {
    #[topic]
    pub id: BytesN<32>,
    pub returned: i128,
}

fn ceil_div(a: i128, b: i128) -> Result<i128, Error> {
    if b <= 0 || a < 0 {
        return Err(Error::Math);
    }
    a.checked_add(b - 1).map(|x| x / b).ok_or(Error::Math)
}

/// |new - old| must be at most old * step_bps / BPS (rounded down).
fn within_step(old: i128, new: i128, step_bps: u32) -> Result<(), Error> {
    let allowed = mul(old, step_bps as i128)? / BPS;
    if (new - old).abs() > allowed {
        Err(Error::OutOfBounds)
    } else {
        Ok(())
    }
}

fn mul(a: i128, b: i128) -> Result<i128, Error> {
    a.checked_mul(b).ok_or(Error::Math)
}

/// Rent for one ledger of an entry of `size` bytes, micro-stroops.
pub fn rent_micro(c: &Config, size: u32) -> Result<i128, Error> {
    mul(c.rent_byte_micro, size as i128)?
        .checked_add(c.rent_base_micro)
        .ok_or(Error::Math)
}

/// Perpetuity sizing: principal P is sustainable iff P * yield >= yearly cost * (1 + bounty).
/// Yearly cost = rent for a year + one op fee per touch (a touch every extend_to - threshold ledgers).
/// P = yearly_cost * (1 + bounty) / yield * (1 + safety). Integer math, rounded UP.
pub fn required_endowment(c: &Config, data_len: u32) -> Result<i128, Error> {
    if c.yield_bps == 0 || c.extend_to <= c.threshold || c.ledgers_per_year == 0 {
        return Err(Error::BadParams);
    }
    let size = data_len.checked_add(ENTRY_OVERHEAD).ok_or(Error::Math)?;
    let lpy = c.ledgers_per_year as i128;
    let rent_year = ceil_div(mul(rent_micro(c, size)?, lpy)?, MICRO)?;
    let touches = ceil_div(lpy, (c.extend_to - c.threshold) as i128)?;
    let cost = rent_year
        .checked_add(mul(touches, c.op_fee)?)
        .ok_or(Error::Math)?;
    let with_bounty = mul(cost, BPS + c.bounty_bps as i128)?;
    let base = ceil_div(with_bounty, c.yield_bps as i128)?; // (cost*(1+b)) / (yield_bps/BPS) / BPS
    ceil_div(mul(base, BPS + c.safety_bps as i128)?, BPS)
}

/// Reimbursement for extending an entry of `size` bytes by `added` ledgers:
/// (rent for the added ledgers + one op fee) * (1 + bounty), rounded down.
pub fn payout(c: &Config, size: u32, added: u32) -> Result<i128, Error> {
    let rent = ceil_div(mul(rent_micro(c, size)?, added as i128)?, MICRO)?;
    let cost = rent.checked_add(c.op_fee).ok_or(Error::Math)?;
    Ok(mul(cost, BPS + c.bounty_bps as i128)? / BPS)
}

fn cfg(env: &Env) -> Result<Config, Error> {
    let c = env
        .storage()
        .instance()
        .get(&Key::Config)
        .ok_or(Error::NotInitialized)?;
    bump_instance(env, &c);
    Ok(c)
}

/// The vault's own config must outlive every pin, so every call keeps the instance alive too.
fn bump_instance(env: &Env, c: &Config) {
    env.storage()
        .instance()
        .extend_ttl(c.extend_to, c.extend_to);
}

fn load(env: &Env, id: &BytesN<32>) -> Result<Pin, Error> {
    env.storage()
        .persistent()
        .get(&Key::Pin(id.clone()))
        .ok_or(Error::NotFound)
}

fn save(env: &Env, c: &Config, id: &BytesN<32>, p: &Pin) {
    let key = Key::Pin(id.clone());
    env.storage().persistent().set(&key, p);
    env.storage()
        .persistent()
        .extend_ttl(&key, c.extend_to, c.extend_to);
}

fn size_of(p: &Pin) -> u32 {
    p.data.len() + ENTRY_OVERHEAD
}

fn value_of(shares: i128, index: i128) -> Result<i128, Error> {
    Ok(mul(shares, index)? / INDEX_ONE)
}

/// Moves `amount` (already held by the vault) into the yield source and returns the shares minted.
fn deposit_to_yield(env: &Env, c: &Config, amount: i128) -> i128 {
    let me = env.current_contract_address();
    // The venue pulls the tokens from the vault, so the vault pre-authorises that nested transfer.
    env.authorize_as_current_contract(vec![
        env,
        InvokerContractAuthEntry::Contract(SubContractInvocation {
            context: ContractContext {
                contract: c.token.clone(),
                fn_name: symbol_short!("transfer"),
                args: (me.clone(), c.yield_src.clone(), amount).into_val(env),
            },
            sub_invocations: vec![env],
        }),
    ]);
    YieldSourceClient::new(env, &c.yield_src).deposit(&me, &amount)
}

fn pull_and_deposit(env: &Env, c: &Config, from: &Address, amount: i128) -> i128 {
    token::Client::new(env, &c.token).transfer(from, &env.current_contract_address(), &amount);
    deposit_to_yield(env, c, amount)
}

fn count_add(env: &Env, delta: i32) {
    let n: u32 = env.storage().instance().get(&Key::Count).unwrap_or(0);
    env.storage()
        .instance()
        .set(&Key::Count, &((n as i64 + delta as i64).max(0) as u32));
}

#[contract]
pub struct Aion;

#[contractimpl]
impl Aion {
    pub fn init(env: Env, config: Config) -> Result<(), Error> {
        if env.storage().instance().has(&Key::Config) {
            return Err(Error::AlreadyInitialized);
        }
        config.admin.require_auth();
        if config.extend_to <= config.threshold
            || config.yield_bps == 0
            || config.ledgers_per_year == 0
            || config.rent_step_bps > BPS as u32
            || config.max_op_fee < config.op_fee
            || config.op_fee < 0
            || config.rent_base_micro < 0
            || config.rent_byte_micro < 0
        {
            return Err(Error::BadParams);
        }
        env.storage().instance().set(&Key::Config, &config);
        bump_instance(&env, &config);
        Ok(())
    }

    /// Rent prices move with network config; the admin keeps them current. That is a trust assumption, so it is
    /// bounded: per call each of base and per-byte may move by at most `rent_step_bps` of its current value,
    /// `op_fee` may never exceed `max_op_fee`, and calls are at least `rent_cooldown` ledgers apart. Every change
    /// emits `RentChanged`.
    pub fn set_rent(
        env: Env,
        rent_base_micro: i128,
        rent_byte_micro: i128,
        op_fee: i128,
    ) -> Result<(), Error> {
        let mut c = cfg(&env)?;
        c.admin.require_auth();
        if rent_base_micro < 0 || rent_byte_micro < 0 || op_fee < 0 {
            return Err(Error::BadParams);
        }
        if op_fee > c.max_op_fee {
            return Err(Error::OutOfBounds);
        }
        let now = env.ledger().sequence();
        if let Some(last) = env.storage().instance().get::<_, u32>(&Key::LastRent) {
            if now < last.saturating_add(c.rent_cooldown) {
                return Err(Error::TooSoon);
            }
        }
        within_step(c.rent_base_micro, rent_base_micro, c.rent_step_bps)?;
        within_step(c.rent_byte_micro, rent_byte_micro, c.rent_step_bps)?;
        c.rent_base_micro = rent_base_micro;
        c.rent_byte_micro = rent_byte_micro;
        c.op_fee = op_fee;
        env.storage().instance().set(&Key::Config, &c);
        env.storage().instance().set(&Key::LastRent, &now);
        RentChanged {
            rent_base_micro,
            rent_byte_micro,
            op_fee,
        }
        .publish(&env);
        Ok(())
    }

    pub fn config(env: Env) -> Result<Config, Error> {
        cfg(&env)
    }

    /// Endowment needed to keep a record of `data_len` bytes alive indefinitely.
    pub fn quote(env: Env, data_len: u32) -> Result<i128, Error> {
        required_endowment(&cfg(&env)?, data_len)
    }

    /// Number of live pins.
    pub fn count(env: Env) -> u32 {
        env.storage().instance().get(&Key::Count).unwrap_or(0)
    }

    /// Pins `data` under `id` with `endowment` (>= quote). Returns the record's live_until ledger.
    pub fn pin(
        env: Env,
        owner: Address,
        id: BytesN<32>,
        data: Bytes,
        endowment: i128,
    ) -> Result<u32, Error> {
        owner.require_auth();
        let c = cfg(&env)?;
        if data.len() > c.max_data {
            return Err(Error::TooLarge);
        }
        if env.storage().persistent().has(&Key::Pin(id.clone())) {
            return Err(Error::AlreadyPinned);
        }
        if endowment < required_endowment(&c, data.len())? {
            return Err(Error::Underfunded);
        }
        let shares = pull_and_deposit(&env, &c, &owner, endowment);
        let live_until = env.ledger().sequence() + c.extend_to;
        let p = Pin {
            owner: owner.clone(),
            shares,
            principal: endowment,
            live_until,
            data,
        };
        save(&env, &c, &id, &p);
        count_add(&env, 1);
        Pinned {
            id,
            owner,
            principal: endowment,
            size: size_of(&p),
            live_until,
        }
        .publish(&env);
        Ok(live_until)
    }

    /// Adds `amount` to a pin's principal. Anyone may fund any pin. Returns the new principal.
    pub fn top_up(env: Env, from: Address, id: BytesN<32>, amount: i128) -> Result<i128, Error> {
        from.require_auth();
        if amount <= 0 {
            return Err(Error::BadParams);
        }
        let c = cfg(&env)?;
        let mut p = load(&env, &id)?;
        p.shares = p
            .shares
            .checked_add(pull_and_deposit(&env, &c, &from, amount))
            .ok_or(Error::Math)?;
        p.principal = p.principal.checked_add(amount).ok_or(Error::Math)?;
        env.storage().persistent().set(&Key::Pin(id.clone()), &p);
        ToppedUp {
            id,
            amount,
            principal: p.principal,
        }
        .publish(&env);
        Ok(p.principal)
    }

    pub fn status(env: Env, id: BytesN<32>) -> Result<Status, Error> {
        let c = cfg(&env)?;
        let p = load(&env, &id)?;
        let index = YieldSourceClient::new(&env, &c.yield_src).index();
        let value = value_of(p.shares, index)?;
        let now = env.ledger().sequence();
        let size = size_of(&p);
        let target = now + c.extend_to;
        let added = target.saturating_sub(p.live_until);
        Ok(Status {
            owner: p.owner,
            size,
            value,
            principal: p.principal,
            surplus: value - p.principal,
            live_until: p.live_until,
            due: p.live_until <= now + c.threshold,
            payout: payout(&c, size, added)?,
        })
    }

    /// Anyone may keep a due pin alive. The TTL extension happens here, in the paid call, and the
    /// keeper is reimbursed (rent for the ledgers added + op fee + bounty) ONLY out of surplus yield.
    pub fn touch(env: Env, keeper: Address, id: BytesN<32>) -> Result<i128, Error> {
        keeper.require_auth();
        let c = cfg(&env)?;
        let mut p = load(&env, &id)?;
        let now = env.ledger().sequence();
        if p.live_until > now + c.threshold {
            return Err(Error::NotDue);
        }
        let target = now + c.extend_to;
        let pay = payout(&c, size_of(&p), target - p.live_until)?;
        let ys = YieldSourceClient::new(&env, &c.yield_src);
        let index = ys.index();
        let shares_out = ceil_div(mul(pay, INDEX_ONE)?, index)?;
        let remaining = p.shares.checked_sub(shares_out).ok_or(Error::Math)?;
        // Principal is never spent: after paying, what is left must still be worth the principal.
        if remaining < 0 || value_of(remaining, index)? < p.principal {
            return Err(Error::NoSurplus);
        }
        let paid = ys.withdraw(&keeper, &shares_out);
        p.shares = remaining;
        p.live_until = target;
        save(&env, &c, &id, &p);
        Touched {
            id,
            keeper,
            live_until: target,
            paid,
        }
        .publish(&env);
        Ok(paid)
    }

    /// Owner exits: the record is deleted and the whole remaining value goes back to the owner.
    pub fn unpin(env: Env, owner: Address, id: BytesN<32>) -> Result<i128, Error> {
        owner.require_auth();
        let c = cfg(&env)?;
        let p = load(&env, &id)?;
        if p.owner != owner {
            return Err(Error::NotOwner);
        }
        let out = YieldSourceClient::new(&env, &c.yield_src).withdraw(&owner, &p.shares);
        env.storage().persistent().remove(&Key::Pin(id.clone()));
        count_add(&env, -1);
        Unpinned { id, returned: out }.publish(&env);
        Ok(out)
    }

    pub fn read(env: Env, id: BytesN<32>) -> Option<Bytes> {
        env.storage()
            .persistent()
            .get::<_, Pin>(&Key::Pin(id))
            .map(|p| p.data)
    }
}

#[cfg(test)]
mod test;
