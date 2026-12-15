/** Deployment the site reads. Override at build time with VITE_* (see .env.example). All public values; testnet only. */
export const NETWORK = "testnet" as const;
export const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";
export const RPC_URL: string = import.meta.env.VITE_RPC_URL || "https://soroban-testnet.stellar.org";
/** Main vault: renews every ~144 days (extend_to 3,000,000 / threshold 500,000). See DEPLOYMENTS.md. */
export const VAULT_ID: string = import.meta.env.VITE_AION_VAULT_ID || "CDU6JEEM36RUYBDEXJG5TWAVLV4PS3ILTTJE3R2OX7X4WXWWUUR3SQZ2";
export const EXPLORER = "https://stellar.expert/explorer/testnet";
export const REPO = "https://github.com/shinothelegend/aion";
/** Pins created on the real vault by this project, so the site can show them even after RPC event retention (about 7 days) has passed. */
export const KNOWN_PINS: Array<{ id: string; note: string }> = [
  { id: "a049580ef198b49f84b9b2a9f7059d0b0f7eeb03a5731bbf06b81d2d42812020", note: "demo record, pinned 15 Dec 2026" },
];
