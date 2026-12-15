#![no_std]
//! Throwaway contract for the Day-1 spike: writes one persistent entry of `n` bytes
//! under the symbol key `blob`, so its rent can be measured with an ExtendFootprintTtlOp simulation.
use soroban_sdk::{contract, contractimpl, symbol_short, Bytes, Env};

#[contract]
pub struct RentProbe;

#[contractimpl]
impl RentProbe {
    pub fn put(env: Env, n: u32) {
        let mut b = Bytes::new(&env);
        for i in 0..n {
            b.push_back((i % 251) as u8);
        }
        env.storage().persistent().set(&symbol_short!("blob"), &b);
    }
}
