#![no_std]
//! `YieldSource` over a real Blend v2 lending pool (supply-only, no borrowing).
//!
//! Shares are the pool's bTokens for one reserve, held by this adapter on behalf of exactly one
//! vault. `index()` is Blend's `b_rate` (12-decimal fixed point) rescaled to 1e9.
//! Types and request numbers were checked against the live testnet pool's interface
//! (`spike/blend-pool-interface.rs`) and `blend-contracts-v2/pool/src/pool/actions.rs`.
use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    contract, contractclient, contracterror, contractimpl, contracttype, symbol_short, token, vec,
    Address, Env, IntoVal, Map, Vec,
};

pub const B_RATE_ONE: i128 = 1_000_000_000_000; // Blend SCALAR_12
pub const INDEX_ONE: i128 = 1_000_000_000;
pub const REQUEST_SUPPLY: u32 = 0;
pub const REQUEST_WITHDRAW: u32 = 1;

// ---- The subset of the Blend v2 pool interface the adapter uses (field names/types must match). ----
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Request {
    pub address: Address,
    pub amount: i128,
    pub request_type: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Positions {
    pub collateral: Map<u32, i128>,
    pub liabilities: Map<u32, i128>,
    pub supply: Map<u32, i128>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReserveConfig {
    pub c_factor: u32,
    pub decimals: u32,
    pub enabled: bool,
    pub index: u32,
    pub l_factor: u32,
    pub max_util: u32,
    pub r_base: u32,
    pub r_one: u32,
    pub r_three: u32,
    pub r_two: u32,
    pub reactivity: u32,
    pub supply_cap: i128,
    pub util: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReserveData {
    pub b_rate: i128,
    pub b_supply: i128,
    pub backstop_credit: i128,
    pub d_rate: i128,
    pub d_supply: i128,
    pub ir_mod: i128,
    pub last_time: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Reserve {
    pub asset: Address,
    pub config: ReserveConfig,
    pub data: ReserveData,
    pub scalar: i128,
}

#[contractclient(name = "BlendPoolClient")]
pub trait BlendPool {
    fn submit(
        env: Env,
        from: Address,
        spender: Address,
        to: Address,
        requests: Vec<Request>,
    ) -> Positions;
    fn get_reserve(env: Env, asset: Address) -> Reserve;
    fn get_positions(env: Env, address: Address) -> Positions;
}

// ---- Adapter ----
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    NotInitialized = 1,
    AlreadyInitialized = 2,
    NotVault = 3,
    BadAmount = 4,
    Math = 5,
}

#[contracttype]
#[derive(Clone)]
pub struct Setup {
    pub vault: Address,
    pub pool: Address,
    pub asset: Address,
}

#[contracttype]
#[derive(Clone)]
enum K {
    Setup,
}

/// Blend b_rate (1e12) -> YieldSource index (1e9), rounded down so value is never overstated.
pub fn index_from_b_rate(b_rate: i128) -> i128 {
    b_rate / (B_RATE_ONE / INDEX_ONE)
}

/// Underlying amount a number of bTokens is worth, rounded down.
pub fn amount_for_shares(shares: i128, b_rate: i128) -> Result<i128, Error> {
    Ok(shares.checked_mul(b_rate).ok_or(Error::Math)? / B_RATE_ONE)
}

fn setup(env: &Env) -> Result<Setup, Error> {
    let s: Setup = env
        .storage()
        .instance()
        .get(&K::Setup)
        .ok_or(Error::NotInitialized)?;
    env.storage().instance().extend_ttl(2_000_000, 3_000_000);
    Ok(s)
}

fn only_vault(s: &Setup, caller: &Address) -> Result<(), Error> {
    if caller != &s.vault {
        return Err(Error::NotVault);
    }
    caller.require_auth();
    Ok(())
}

fn supplied(env: &Env, s: &Setup, reserve_index: u32) -> i128 {
    BlendPoolClient::new(env, &s.pool)
        .get_positions(&env.current_contract_address())
        .supply
        .get(reserve_index)
        .unwrap_or(0)
}

#[contract]
pub struct BlendAdapter;

#[contractimpl]
impl BlendAdapter {
    /// One adapter serves one vault, one pool and one reserve asset.
    pub fn init(env: Env, vault: Address, pool: Address, asset: Address) -> Result<(), Error> {
        if env.storage().instance().has(&K::Setup) {
            return Err(Error::AlreadyInitialized);
        }
        env.storage()
            .instance()
            .set(&K::Setup, &Setup { vault, pool, asset });
        env.storage().instance().extend_ttl(2_000_000, 3_000_000);
        Ok(())
    }

    /// Pulls `amount` from the vault (which pre-authorised that transfer), supplies it to Blend and
    /// returns the bTokens minted.
    pub fn deposit(env: Env, from: Address, amount: i128) -> Result<i128, Error> {
        let s = setup(&env)?;
        only_vault(&s, &from)?;
        if amount <= 0 {
            return Err(Error::BadAmount);
        }
        let me = env.current_contract_address();
        token::Client::new(&env, &s.asset).transfer(&from, &me, &amount);
        let pool = BlendPoolClient::new(&env, &s.pool);
        let ri = pool.get_reserve(&s.asset).config.index;
        let before = supplied(&env, &s, ri);
        // The pool pulls the tokens from the adapter, so pre-authorise that nested transfer.
        env.authorize_as_current_contract(vec![
            &env,
            InvokerContractAuthEntry::Contract(SubContractInvocation {
                context: ContractContext {
                    contract: s.asset.clone(),
                    fn_name: symbol_short!("transfer"),
                    args: (me.clone(), s.pool.clone(), amount).into_val(&env),
                },
                sub_invocations: vec![&env],
            }),
        ]);
        let req = Request {
            address: s.asset.clone(),
            amount,
            request_type: REQUEST_SUPPLY,
        };
        let after = pool
            .submit(&me, &me, &me, &vec![&env, req])
            .supply
            .get(ri)
            .unwrap_or(0);
        Ok(after - before)
    }

    /// Withdraws the underlying worth `shares` bTokens from Blend straight to `to`; returns the amount sent.
    /// The vault's own call is the authorisation; `to` is whoever the vault pays (keeper or owner).
    pub fn withdraw(env: Env, to: Address, shares: i128) -> Result<i128, Error> {
        let s = setup(&env)?;
        // `to` is not the caller here: the vault calls with the recipient, so check the invoker is the vault.
        s.vault.require_auth();
        if shares <= 0 {
            return Err(Error::BadAmount);
        }
        let pool = BlendPoolClient::new(&env, &s.pool);
        let amount = amount_for_shares(shares, pool.get_reserve(&s.asset).data.b_rate)?;
        if amount <= 0 {
            return Err(Error::BadAmount);
        }
        let me = env.current_contract_address();
        let req = Request {
            address: s.asset.clone(),
            amount,
            request_type: REQUEST_WITHDRAW,
        };
        pool.submit(&me, &me, &to, &vec![&env, req]);
        Ok(amount)
    }

    /// Value of one bToken in the underlying, 1e9 fixed point. Monotonic (Blend's b_rate only grows).
    pub fn index(env: Env) -> Result<i128, Error> {
        let s = setup(&env)?;
        Ok(index_from_b_rate(
            BlendPoolClient::new(&env, &s.pool)
                .get_reserve(&s.asset)
                .data
                .b_rate,
        ))
    }

    pub fn setup(env: Env) -> Result<Setup, Error> {
        setup(&env)
    }
}

#[cfg(test)]
mod test;
