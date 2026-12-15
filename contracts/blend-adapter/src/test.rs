//! Unit tests cover only the adapter's own math and access control (both fail or finish before any
//! pool call). Supply/withdraw against Blend are tested on testnet against the real pool
//! (`packages/integration`, see TESTING.md); there is no stand-in for Blend.
extern crate std;
use super::*;
use soroban_sdk::{testutils::Address as _, Address, Env};

#[test]
fn index_rescales_blend_b_rate_from_1e12_to_1e9() {
    // live testnet value read on 15 Dec 2026
    assert_eq!(index_from_b_rate(3_303_748_426_216), 3_303_748_426);
    assert_eq!(index_from_b_rate(1_000_000_000_000), 1_000_000_000);
}

#[test]
fn shares_to_amount_rounds_down_so_the_pool_never_burns_more_than_we_hold() {
    // 302_685_656 bTokens at the stored b_rate 3.303748426216 -> 999_997_259.7 -> 999_997_259 stroops
    // (the pool accrues interest before a withdraw, so the real rate is >= the stored one)
    assert_eq!(
        amount_for_shares(302_685_656, 3_303_748_426_216).unwrap(),
        999_997_259
    );
    assert_eq!(amount_for_shares(0, 3_303_748_426_216).unwrap(), 0);
}

#[test]
fn only_the_vault_can_move_funds() {
    // No auth is mocked: only a real authorisation by the vault could pass.
    let env = Env::default();
    let vault = Address::generate(&env);
    let stranger = Address::generate(&env);
    let pool = Address::generate(&env);
    let xlm = Address::generate(&env);
    let id = env.register(BlendAdapter, ());
    let a = BlendAdapterClient::new(&env, &id);
    a.init(&vault, &pool, &xlm);
    assert_eq!(
        a.try_deposit(&stranger, &100).err().unwrap().unwrap(),
        Error::NotVault
    );
    // withdraw names the recipient, so it checks the vault's authorisation instead of the caller argument
    assert!(a.try_withdraw(&stranger, &100).is_err());
    assert_eq!(
        a.try_init(&vault, &pool, &xlm).err().unwrap().unwrap(),
        Error::AlreadyInitialized
    );
}
