//! Unit tests. `TestYield` below is a deterministic stand-in for OUR OWN `YieldSource` interface,
//! used only here so the share index can be moved by hand. The deployed system uses
//! `blend-adapter` over a real Blend pool, covered by the testnet integration test (see TESTING.md).
extern crate std;

use super::*;
use soroban_sdk::{
    contract, contractimpl, contracttype,
    testutils::{storage::Persistent as _, Address as _, Ledger},
    token::{StellarAssetClient, TokenClient},
    Address, Bytes, BytesN, Env,
};

#[contracttype]
enum YK { Token, Index }

#[contract]
pub struct TestYield;

#[contractimpl]
impl TestYield {
    pub fn init(env: Env, token: Address) {
        env.storage().instance().set(&YK::Token, &token);
        env.storage().instance().set(&YK::Index, &INDEX_ONE);
        env.storage().instance().extend_ttl(3_000_000, 3_000_000);
    }
    pub fn bump_index(env: Env, new_index: i128) {
        env.storage().instance().set(&YK::Index, &new_index);
    }
    pub fn deposit(env: Env, from: Address, amount: i128) -> i128 {
        let t: Address = env.storage().instance().get(&YK::Token).unwrap();
        TokenClient::new(&env, &t).transfer(&from, &env.current_contract_address(), &amount);
        let idx: i128 = env.storage().instance().get(&YK::Index).unwrap();
        amount * INDEX_ONE / idx
    }
    pub fn withdraw(env: Env, to: Address, shares: i128) -> i128 {
        let t: Address = env.storage().instance().get(&YK::Token).unwrap();
        let idx: i128 = env.storage().instance().get(&YK::Index).unwrap();
        let amt = shares * idx / INDEX_ONE;
        TokenClient::new(&env, &t).transfer(&env.current_contract_address(), &to, &amt);
        amt
    }
    pub fn index(env: Env) -> i128 {
        env.storage().instance().get(&YK::Index).unwrap()
    }
}

const START: u32 = 1_000;

struct Ctx<'a> {
    env: Env,
    vault_id: Address,
    vault: AionClient<'a>,
    y: TestYieldClient<'a>,
    tok: TokenClient<'a>,
    sac: StellarAssetClient<'a>,
    owner: Address,
    keeper: Address,
}

/// Rent model fitted from the Day-1 testnet spike; small extend_to so tests stay inside SAC balance TTLs.
fn config(_env: &Env, admin: Address, token: Address, yield_src: Address) -> Config {
    Config {
        admin, token, yield_src,
        rent_base_micro: 24_700, rent_byte_micro: 3_108, op_fee: 7_400,
        ledgers_per_year: 6_307_200,
        yield_bps: 400, safety_bps: 5_000, bounty_bps: 1_000,
        extend_to: 518_400, threshold: 50_000, max_data: 4_096,
    }
}

fn setup<'a>() -> Ctx<'a> {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|l| {
        l.sequence_number = START;
        l.min_persistent_entry_ttl = 120_960;
        l.max_entry_ttl = 3_110_400;
    });
    let admin = Address::generate(&env);
    let sac_c = env.register_stellar_asset_contract_v2(admin.clone());
    let tok = TokenClient::new(&env, &sac_c.address());
    let sac = StellarAssetClient::new(&env, &sac_c.address());
    let y_id = env.register(TestYield, ());
    let y = TestYieldClient::new(&env, &y_id);
    y.init(&sac_c.address());
    let vault_id = env.register(Aion, ());
    let vault = AionClient::new(&env, &vault_id);
    vault.init(&config(&env, admin, sac_c.address(), y_id));
    let owner = Address::generate(&env);
    let keeper = Address::generate(&env);
    sac.mint(&owner, &10_000_000_000);
    Ctx { env, vault_id, vault, y, tok, sac, owner, keeper }
}

fn id(env: &Env, b: u8) -> BytesN<32> { BytesN::from_array(env, &[b; 32]) }
/// 36-byte record -> entry size 36 + ENTRY_OVERHEAD = 256 bytes.
fn record(env: &Env) -> Bytes { Bytes::from_array(env, b"deed:lot-42/plan-7/owner-hash:9f2c1a") }

fn advance(env: &Env, ledgers: u32) { env.ledger().with_mut(|l| l.sequence_number += ledgers); }

fn pin_ttl(c: &Ctx, pid: &BytesN<32>) -> u32 {
    c.env.as_contract(&c.vault_id, || c.env.storage().persistent().get_ttl(&Key::Pin(pid.clone())))
}

#[test]
fn record_fixture_is_256_bytes_on_ledger() {
    let env = Env::default();
    assert_eq!(record(&env).len() + ENTRY_OVERHEAD, 256);
}

#[test]
fn sizing_matches_the_perpetuity_formula() {
    let env = Env::default();
    let a = Address::generate(&env);
    let mut c = config(&env, a.clone(), a.clone(), a);
    c.extend_to = 3_000_000;
    c.threshold = 500_000;
    // rent: 24_700 + 3_108 * 256 = 820_348 µ/ledger -> ceil(820_348 * 6_307_200 / 1e6) = 5_174_099 / yr
    assert_eq!(rent_micro(&c, 256).unwrap(), 820_348);
    // touches/yr: ceil(6_307_200 / 2_500_000) = 3 -> 22_200 op fees; cost 5_196_299
    // * 1.10 / 4% = 142_898_222.5 -> 142_898_223; * 1.5 = 214_347_334.5 -> 214_347_335
    assert_eq!(required_endowment(&c, 36).unwrap(), 214_347_335);
    c.yield_bps = 0;
    assert_eq!(required_endowment(&c, 36), Err(Error::BadParams));
}

#[test]
fn payout_reimburses_rent_for_added_ledgers_plus_op_fee_and_bounty() {
    let env = Env::default();
    let a = Address::generate(&env);
    let c = config(&env, a.clone(), a.clone(), a);
    // ceil(820_348 * 480_000 / 1e6) = 393_768; + 7_400 = 401_168; * 1.1 = 441_284 (floored)
    assert_eq!(payout(&c, 256, 480_000).unwrap(), 441_284);
}

#[test]
fn quote_grows_with_size_and_with_rent() {
    let c = setup();
    let small = c.vault.quote(&36);
    let big = c.vault.quote(&1_024);
    assert!(big > small);
    c.vault.set_rent(&49_400, &6_216, &7_400);
    assert!(c.vault.quote(&36) > small);
}

#[test]
fn init_twice_is_refused() {
    let c = setup();
    let cfg = c.vault.config();
    assert_eq!(c.vault.try_init(&cfg).err().unwrap().unwrap(), Error::AlreadyInitialized);
}

#[test]
fn underfunded_duplicate_and_oversize_pins_are_rejected() {
    let c = setup();
    let q = c.vault.quote(&36);
    let r = c.vault.try_pin(&c.owner, &id(&c.env, 1), &record(&c.env), &(q - 1));
    assert_eq!(r.err().unwrap().unwrap(), Error::Underfunded);
    c.vault.pin(&c.owner, &id(&c.env, 1), &record(&c.env), &q);
    let r = c.vault.try_pin(&c.owner, &id(&c.env, 1), &record(&c.env), &q);
    assert_eq!(r.err().unwrap().unwrap(), Error::AlreadyPinned);
    let huge = Bytes::from_slice(&c.env, &[7u8; 4_097]);
    let r = c.vault.try_pin(&c.owner, &id(&c.env, 2), &huge, &(q * 100));
    assert_eq!(r.err().unwrap().unwrap(), Error::TooLarge);
}

#[test]
fn pin_stores_the_record_moves_the_deposit_and_sets_the_ttl() {
    let c = setup();
    let q = c.vault.quote(&36);
    let before = c.tok.balance(&c.owner);
    let live_until = c.vault.pin(&c.owner, &id(&c.env, 3), &record(&c.env), &q);
    assert_eq!(live_until, START + 518_400);
    assert_eq!(c.tok.balance(&c.owner), before - q);
    assert_eq!(c.tok.balance(&c.y.address), q);
    assert_eq!(c.vault.read(&id(&c.env, 3)).unwrap(), record(&c.env));
    assert_eq!(pin_ttl(&c, &id(&c.env, 3)), 518_400);
    assert_eq!(c.vault.count(), 1);
    let st = c.vault.status(&id(&c.env, 3));
    assert_eq!((st.size, st.principal, st.value, st.surplus, st.due), (256, q, q, 0, false));
}

#[test]
fn touch_before_due_is_refused() {
    let c = setup();
    let q = c.vault.quote(&36);
    c.vault.pin(&c.owner, &id(&c.env, 4), &record(&c.env), &q);
    c.y.bump_index(&(INDEX_ONE * 2));
    assert_eq!(c.vault.try_touch(&c.keeper, &id(&c.env, 4)).err().unwrap().unwrap(), Error::NotDue);
}

#[test]
fn touch_without_surplus_is_refused_and_principal_is_never_spent() {
    let c = setup();
    let q = c.vault.quote(&36);
    c.vault.pin(&c.owner, &id(&c.env, 5), &record(&c.env), &q);
    advance(&c.env, 480_000);
    assert!(c.vault.status(&id(&c.env, 5)).due);
    assert_eq!(c.vault.try_touch(&c.keeper, &id(&c.env, 5)).err().unwrap().unwrap(), Error::NoSurplus);
    assert_eq!(c.tok.balance(&c.keeper), 0);
}

#[test]
fn keeper_is_paid_from_yield_only_and_the_ttl_really_moves() {
    let c = setup();
    let pid = id(&c.env, 7);
    let q = c.vault.quote(&36);
    c.vault.pin(&c.owner, &pid, &record(&c.env), &q);
    advance(&c.env, 480_000);
    c.y.bump_index(&(INDEX_ONE * 105 / 100));
    let expected = c.vault.status(&pid).payout;
    assert_eq!(expected, 441_284);
    let paid = c.vault.touch(&c.keeper, &pid);
    assert!(paid >= expected && paid <= expected + 2, "paid {paid}, expected {expected} (+share rounding)");
    assert_eq!(c.tok.balance(&c.keeper), paid);
    let st = c.vault.status(&pid);
    assert_eq!(st.live_until, START + 480_000 + 518_400);
    assert_eq!(pin_ttl(&c, &pid), 518_400);
    assert_eq!(st.principal, q);
    assert!(st.value >= st.principal, "principal must stay whole");
    assert_eq!(c.vault.read(&pid).unwrap(), record(&c.env));
}

#[test]
fn many_touches_over_years_never_dip_into_principal() {
    let c = setup();
    let pid = id(&c.env, 8);
    let q = c.vault.quote(&36);
    c.vault.pin(&c.owner, &pid, &record(&c.env), &q);
    let mut index = INDEX_ONE;
    for _ in 0..10 {
        advance(&c.env, 480_000);
        // 4%/yr sizing yield, accrued over 480_000 ledgers
        index += index * 400 * 480_000 / (BPS * 6_307_200);
        c.y.bump_index(&index);
        c.vault.touch(&c.keeper, &pid);
        let st = c.vault.status(&pid);
        assert!(st.value >= st.principal, "value {} < principal {}", st.value, st.principal);
        // the TTL entry is re-extended each time, so the SAC balance entries stay live too
        c.sac.mint(&c.owner, &1);
    }
    assert!(c.tok.balance(&c.keeper) > 0);
}

#[test]
fn top_up_raises_principal_and_anyone_may_fund() {
    let c = setup();
    let pid = id(&c.env, 9);
    let q = c.vault.quote(&36);
    c.vault.pin(&c.owner, &pid, &record(&c.env), &q);
    let friend = Address::generate(&c.env);
    c.sac.mint(&friend, &1_000);
    assert_eq!(c.vault.top_up(&friend, &pid, &1_000), q + 1_000);
    assert_eq!(c.vault.status(&pid).principal, q + 1_000);
}

#[test]
fn only_the_owner_can_unpin_and_gets_everything_back() {
    let c = setup();
    let pid = id(&c.env, 10);
    let q = c.vault.quote(&36);
    c.vault.pin(&c.owner, &pid, &record(&c.env), &q);
    assert_eq!(c.vault.try_unpin(&c.keeper, &pid).err().unwrap().unwrap(), Error::NotOwner);
    c.y.bump_index(&(INDEX_ONE * 101 / 100));
    // back the 1% index growth with real tokens in the venue, as earned interest would be
    c.sac.mint(&c.y.address, &(q / 100 + 1));
    let before = c.tok.balance(&c.owner);
    let out = c.vault.unpin(&c.owner, &pid);
    assert_eq!(out, q * 101 / 100);
    assert_eq!(c.tok.balance(&c.owner), before + out);
    assert!(c.vault.read(&pid).is_none());
    assert_eq!(c.vault.try_status(&pid).err().unwrap().unwrap(), Error::NotFound);
    assert_eq!(c.vault.count(), 0);
}
