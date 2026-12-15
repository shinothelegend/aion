/** Maps the vault's contract error codes (contracts/aion/src/lib.rs `Error`) to a sentence a person can act on. */
const MESSAGES: Record<string, string> = {
  "1": "The vault is not initialised.",
  "2": "The deposit is less than the vault's quote for this size (underfunded).",
  "3": "That record is already pinned.",
  "4": "The vault has no such record.",
  "5": "Not due yet: this record still has more than the renewal threshold of ledgers left.",
  "6": "Only the record's owner can do that.",
  "7": "Invalid parameters.",
  "8": "Arithmetic overflow.",
  "9": "No surplus yield yet: paying the keeper would dip into the principal, so the vault refused.",
  "10": "The record is too large (more than the vault's byte limit).",
  "11": "The vault is already initialised.",
  "12": "That value is outside the limits the vault was deployed with.",
  "13": "Too soon: wait for the cooldown between changes to pass.",
};

/** Turns an RPC/simulation error into one readable line. Unknown codes and non-contract errors pass through. */
export function explainContractError(message: string): string {
  const m = message.match(/Error\(Contract, #(\d+)\)/);
  if (m && MESSAGES[m[1]]) return MESSAGES[m[1]];
  return message.split("\n")[0];
}
