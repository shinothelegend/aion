#![no_std]
//! Aion: endowment-funded permanent Soroban state.
//!
//! An owner pins a record with one deposit. The deposit sits in a yield source; only the yield
//! above the deposit (the "surplus") pays whoever extends the record's TTL. The extension happens
//! inside the paid call, so payment and renewal are one atomic, permissionless transaction.
//! See `specs/aion.md`.
use soroban_sdk::{contract, contractclient, contracterror, contractevent, contractimpl, contracttype, Address, Bytes, BytesN, Env};

pub const BPS: i128 = 10_000;
/// Rent is configured in micro-stroops per ledger (real rent for small entries is below 1 stroop/ledger).
pub const MICRO: i128 = 1_000_000;
/// Share index fixed point used by every yield source.
pub const INDEX_ONE: i128 = 1_000_000_000;
/// Bytes a pin's ledger entry holds besides the record itself (key, owner, amounts, live_until).
/// Checked against a real testnet entry at deploy time (see DEPLOYMENTS.md).
pub const ENTRY_OVERHEAD: u32 = 220;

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
}

#[contracttype]
#[derive(Clone)]
pub enum Key {
    Config,
    Pin(BytesN<32>),
    Count,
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
}

#[contractevent]
pub struct Pinned { #[topic] pub id: BytesN<32>, #[topic] pub owner: Address, pub principal: i128, pub size: u32, pub live_until: u32 }
#[contractevent]
pub struct Touched { #[topic] pub id: BytesN<32>, #[topic] pub keeper: Address, pub live_until: u32, pub paid: i128 }
#[contractevent]
pub struct ToppedUp { #[topic] pub id: BytesN<32>, pub amount: i128, pub principal: i128 }
#[contractevent]
pub struct Unpinned { #[topic] pub id: BytesN<32>, pub returned: i128 }

/// Rent for one ledger of an entry of `size` bytes, micro-stroops.
pub fn rent_micro(c: &Config, size: u32) -> Result<i128, Error> {
    todo!()
}

/// Perpetuity sizing: principal P is sustainable iff P * yield >= yearly cost * (1 + bounty).
/// Yearly cost = rent for a year + one op fee per touch (a touch every extend_to - threshold ledgers).
/// P = yearly_cost * (1 + bounty) / yield * (1 + safety). Integer math, rounded UP.
pub fn required_endowment(c: &Config, data_len: u32) -> Result<i128, Error> {
    todo!()
}

/// Reimbursement for extending an entry of `size` bytes by `added` ledgers.
pub fn payout(c: &Config, size: u32, added: u32) -> Result<i128, Error> {
    todo!()
}

#[contract]
pub struct Aion;

#[contractimpl]
impl Aion {
    pub fn init(env: Env, config: Config) -> Result<(), Error> { todo!() }
    pub fn set_rent(env: Env, rent_base_micro: i128, rent_byte_micro: i128, op_fee: i128) -> Result<(), Error> { todo!() }
    pub fn config(env: Env) -> Result<Config, Error> { todo!() }
    pub fn quote(env: Env, data_len: u32) -> Result<i128, Error> { todo!() }
    pub fn count(env: Env) -> u32 { todo!() }
    pub fn pin(env: Env, owner: Address, id: BytesN<32>, data: Bytes, endowment: i128) -> Result<u32, Error> { todo!() }
    pub fn top_up(env: Env, from: Address, id: BytesN<32>, amount: i128) -> Result<i128, Error> { todo!() }
    pub fn status(env: Env, id: BytesN<32>) -> Result<Status, Error> { todo!() }
    pub fn touch(env: Env, keeper: Address, id: BytesN<32>) -> Result<i128, Error> { todo!() }
    pub fn unpin(env: Env, owner: Address, id: BytesN<32>) -> Result<i128, Error> { todo!() }
    pub fn read(env: Env, id: BytesN<32>) -> Option<Bytes> { todo!() }
}

#[cfg(test)]
mod test;
