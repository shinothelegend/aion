import { EXPLORER, KNOWN_PINS, REPO, VAULT_ID } from "./config.ts";
import { $, esc, stateBox, toast } from "./dom.ts";
import { explainContractError } from "./errors.ts";
import { formatXlm, humanDuration, isPinId, ledgerToDate, pinIdFromText, rentMicroPerLedger, runwayLedgers, shortId } from "./format.ts";
import { hourglass, stepIcon } from "./art.ts";
import { countUp, reveal } from "./motion.ts";
import * as chain from "./rpc.ts";
import * as wallet from "./wallet.ts";

const tx = (h: string) => `<a href="${EXPLORER}/tx/${esc(h)}" target="_blank" rel="noopener" class="mono">${esc(shortId(h))}</a>`;
const err = (e: unknown) => (e instanceof Error ? e.message : String(e));

async function run(btn: HTMLButtonElement, label: string, job: () => Promise<wallet.TxResult>, done: (r: wallet.TxResult) => void) {
  btn.disabled = true; const prev = btn.textContent; btn.textContent = label;
  try { const r = await job(); done(r); }
  catch (e) { toast(`<strong>Not sent.</strong> ${esc(explainContractError(err(e)))}`); }
  finally { btn.disabled = false; btn.textContent = prev; }
}

/* ---------------- home ---------------- */
export async function home(el: HTMLElement) {
  el.innerHTML = `
  <section class="hero">
    <div>
      <div class="eyebrow">Stellar testnet · Soroban state rent</div>
      <h1>Pay once. It <em>stays</em> alive.</h1>
      <p class="lede">Deposit once. The deposit earns yield in a real Blend pool, the yield pays anyone who renews your record's rent, and your principal is never spent.</p>
      <div class="cta-row"><a class="btn btn-primary" href="#/pin">Pin a record</a><a class="btn btn-ghost" href="#/docs">How it works</a></div>
    </div>
    <div class="hero-art">${hourglass({ mode: "loop", label: "An hourglass whose sand runs down and then flips, with two small satellites orbiting it" })}</div>
  </section>
  <section class="grid grid-4" aria-label="Live vault numbers" id="stats">
    ${["Pins in the vault", "Cost to pin 36 bytes", "Renews when fewer than", "Keeper bounty"].map((l, i) => `<div class="card stat"><div class="label">${l}</div><div class="big" id="s${i}"><span class="skeleton"></span></div><div class="unit" id="u${i}"></div></div>`).join("")}
  </section>
  <section class="steps4" aria-label="How it works">
    ${([["deposit","Deposit once","Pay the vault's quote for your record's size. It goes into a Blend lending pool."],["yield","Yield accrues","The pool pays interest. The principal stays yours and is never spent."],["renew","Anyone renews","When the TTL runs short, any keeper extends it and is paid from the surplus only."],["exit","Exit any time","Unpin and take back the principal and what is left of the yield."]] as const).map(([k, h, p], i) => `<div class="step-card reveal" data-n="${i + 1}" style="--i:${i}">${stepIcon(k)}<h3>${h}</h3><p>${p}</p></div>`).join("")}
  </section>
  <section style="margin-top:56px"><h2>Records pinned by this project</h2><div id="known">${stateBox("loading", "Reading the vault")}</div></section>`;
  reveal(el);
  try {
    const [cfg, count, q, ledger] = await Promise.all([chain.vaultConfig(), chain.pinCount(), chain.quote(36), chain.latestLedger()]);
    const set = (i: number, big: string, unit: string) => { countUp($(`#s${i}`, el)!, big); $(`#u${i}`, el)!.textContent = unit; };
    set(0, String(count), "live records");
    set(1, formatXlm(q), "XLM, one-time deposit");
    set(2, cfg.threshold.toLocaleString("en-US"), `ledgers left (≈ ${humanDuration(cfg.threshold * 5)})`);
    set(3, `${cfg.bountyBps / 100}%`, "on top of rent, from yield only");
    const rows = await Promise.all(KNOWN_PINS.map(async (k) => ({ k, s: await chain.pinStatus(k.id).catch((e) => e as Error) })));
    $("#known", el)!.innerHTML = rows.map(({ k, s }) => {
      if (s instanceof Error) return stateBox("error", "Could not read this record", s.message);
      if (!s) return stateBox("empty", "No longer pinned", `${shortId(k.id)} was unpinned by its owner.`);
      return `<a class="card" style="display:flex;justify-content:space-between;gap:16px;text-decoration:none;color:inherit;flex-wrap:wrap" href="#/p/${esc(k.id)}"><span class="mono">${esc(shortId(k.id))} <span class="faint">· ${esc(k.note)}</span></span><span class="mono">live until ledger ${s.liveUntil.toLocaleString("en-US")} (≈ ${ledgerToDate(s.liveUntil, ledger, Date.now()).toISOString().slice(0, 10)})</span></a>`;
    }).join("") || stateBox("empty", "Nothing pinned yet", "Be the first: pin a record.");
  } catch (e) {
    $("#stats", el)!.innerHTML = stateBox("error", "Could not reach the Stellar testnet RPC", err(e));
    $("#known", el)!.innerHTML = "";
  }
}

/* ---------------- pin ---------------- */
export async function pinPage(el: HTMLElement) {
  el.innerHTML = `
  <h1 style="font-size:48px;max-width:none;margin-top:40px">Pin a record</h1>
  <p class="lede" style="margin-left:0">Whatever you write here is stored in the vault and kept alive. Its id is the SHA-256 of the text, so the same text always has the same address.</p>
  <div class="form">
    <div class="card">
      <div class="field"><label for="rec">RECORD (UTF-8 TEXT)</label><textarea id="rec" maxlength="4096" placeholder="deed:lot-42/plan-7/owner-hash:9f2c1a"></textarea><div class="hint" id="len">0 bytes</div></div>
      <div class="field"><label>RECORD ID</label><div class="mono dim" id="rid" style="overflow-wrap:anywhere">enter text first</div></div>
      <button class="btn btn-primary" id="go" disabled>Connect wallet to pin</button>
      <div class="hint">Testnet only. You need testnet XLM (<a href="https://friendbot.stellar.org" target="_blank" rel="noopener">Friendbot</a>). The deposit is yours: unpin any time and the vault returns principal plus remaining yield.</div>
    </div>
    <div class="card"><div style="max-width:150px;margin:0 auto 8px">${hourglass({ mode: "gauge", left: 1, label: "A full hourglass: the deposit buys a full renewal period, again and again" })}</div><div class="label mono faint">ONE-TIME DEPOSIT</div><div class="quote" id="q">—</div><div class="unit mono dim">XLM, quoted by the vault for this size</div>
      <dl class="rows" style="margin-top:20px"><div><dt>Covers</dt><dd id="cov">—</dd></div><div><dt>Spent</dt><dd>never: only yield pays</dd></div></dl></div>
  </div>`;
  const rec = $<HTMLTextAreaElement>("#rec", el)!, go = $<HTMLButtonElement>("#go", el)!;
  let quote: bigint | undefined, id = "", bytes = new Uint8Array();
  let cfg: chain.VaultConfig | undefined;
  chain.vaultConfig().then((c) => { cfg = c; }).catch(() => {});
  const refresh = async () => {
    bytes = new TextEncoder().encode(rec.value);
    $("#len", el)!.textContent = `${bytes.length} bytes${cfg ? ` of ${cfg.maxData} max` : ""}`;
    if (!bytes.length) { $("#rid", el)!.textContent = "enter text first"; $("#q", el)!.textContent = "—"; quote = undefined; sync(); return; }
    id = await pinIdFromText(rec.value);
    $("#rid", el)!.textContent = id;
    try {
      const my = bytes.length;
      quote = await chain.quote(my);
      if (rec.value && new TextEncoder().encode(rec.value).length === my) {
        $("#q", el)!.textContent = formatXlm(quote);
        $("#cov", el)!.textContent = cfg ? `${humanDuration(cfg.extendTo * 5)} per renewal, indefinitely` : "indefinitely";
      }
    } catch (e) { quote = undefined; $("#q", el)!.textContent = "error"; toast(`<strong>Quote failed.</strong> ${esc(err(e))}`); }
    sync();
  };
  const sync = () => {
    const a = wallet.address();
    go.textContent = !a ? "Connect wallet to pin" : quote === undefined ? "Enter a record" : `Pin for ${formatXlm(quote)} XLM`;
    go.disabled = !!a && quote === undefined;
  };
  let t: number | undefined;
  rec.addEventListener("input", () => { clearTimeout(t); t = window.setTimeout(refresh, 250); });
  wallet.onWallet(sync); sync();
  go.addEventListener("click", async () => {
    if (!wallet.address()) { try { await wallet.connect(); } catch (e) { toast(esc(err(e))); } sync(); return; }
    if (quote === undefined) return;
    await run(go, "Waiting for your wallet…", () => wallet.pin(id, bytes, quote!), (r) => {
      toast(`<strong>Pinned.</strong> Tx ${tx(r.hash)} · <a href="#/p/${esc(id)}">open the record</a>`, 20000);
      location.hash = `#/p/${id}`;
    });
  });
}

/* ---------------- record ---------------- */
export async function recordPage(el: HTMLElement, id: string) {
  if (!isPinId(id)) { el.innerHTML = stateBox("error", "That is not a record id", "A record id is 64 lowercase hex characters."); return; }
  el.innerHTML = `<h1 style="font-size:40px;max-width:none;margin-top:40px;overflow-wrap:anywhere" class="mono">${esc(shortId(id))}</h1>${stateBox("loading", "Reading the vault")}`;
  try {
    const [s, ledger, vcfg] = await Promise.all([chain.pinStatus(id), chain.latestLedger(), chain.vaultConfig()]);
    if (!s) { el.innerHTML = `<h1 class="mono" style="font-size:40px;max-width:none;margin-top:40px">${esc(shortId(id))}</h1>${stateBox("empty", "Not in the vault", "This record was never pinned, or its owner unpinned it.")}`; return; }
    const record = await chain.readRecord(id);
    const secsLeft = (s.liveUntil - ledger) * 5;
    const date = ledgerToDate(s.liveUntil, ledger, Date.now()).toISOString().slice(0, 10);
    const mine = wallet.address() === s.owner;
    const runway = runwayLedgers(s.surplus, rentMicroPerLedger(vcfg.rentBaseMicro, vcfg.rentByteMicro, s.size));
    const runwayText = runway > 0
      ? `Yield already earned above the principal pays this record's rent for about ${humanDuration(runway * 5)} (until about ${ledgerToDate(ledger + runway, ledger, Date.now()).toISOString().slice(0, 10)}), not counting any future yield.`
      : "No surplus yet: nothing has been earned above the principal, so there is no yield to pay a renewal from.";
    el.innerHTML = `
    <div class="record-top"><div><div class="hg-wrap">${hourglass({ mode: "gauge", left: Math.max(0, Math.min(1, (s.liveUntil - ledger) / vcfg.extendTo)), label: `Sand gauge: ${Math.round(Math.max(0, Math.min(1, (s.liveUntil - ledger) / vcfg.extendTo)) * 100)} percent of one renewal period is left` })}</div><div class="gauge-cap">${Math.round(Math.max(0, Math.min(1, (s.liveUntil - ledger) / vcfg.extendTo)) * 100)}% of the renewal period left</div></div>
    <div><div class="eyebrow" style="margin-top:8px">RECORD</div>
    <h1 class="mono" style="font-size:30px;max-width:none;margin:8px 0 0;overflow-wrap:anywhere">${esc(id)}</h1></div></div>
    <div class="grid grid-4">
      <div class="card stat"><div class="label">Principal</div><div class="big">${esc(formatXlm(s.principal))}</div><div class="unit">XLM, never spent</div></div>
      <div class="card stat"><div class="label">Value now</div><div class="big">${esc(formatXlm(s.value))}</div><div class="unit">XLM in Blend</div></div>
      <div class="card stat"><div class="label">Surplus yield</div><div class="big">${esc(formatXlm(s.surplus))}</div><div class="unit">XLM available for rent</div></div>
      <div class="card stat"><div class="label">Alive for</div><div class="big">${esc(humanDuration(secsLeft))}</div><div class="unit">until ledger ${s.liveUntil.toLocaleString("en-US")} (≈ ${date})</div></div>
    </div>
    <div class="grid grid-2" style="margin-top:24px">
      <div class="card"><h2>Summary</h2><dl class="rows">
        <div><dt>Status</dt><dd>${s.due ? `<span class="pill due">renewal due</span>` : `<span class="pill live">alive</span>`}</dd></div>
        <div><dt>Owner</dt><dd><a href="${EXPLORER}/account/${esc(s.owner)}" target="_blank" rel="noopener">${esc(shortId(s.owner))}</a></dd></div>
        <div><dt>Entry size</dt><dd>${s.size} bytes</dd></div>
        <div><dt>Rent covered by yield</dt><dd>${runway > 0 ? esc(humanDuration(runway * 5)) : "none yet"}</dd></div>
        <div><dt>A renewal would pay</dt><dd>${esc(formatXlm(s.payout))} XLM</dd></div>
        <div><dt>Vault</dt><dd><a href="${EXPLORER}/contract/${VAULT_ID}" target="_blank" rel="noopener">${esc(shortId(VAULT_ID))}</a></dd></div></dl></div>
      <div class="card"><h2>Stored record</h2><div class="mono" style="overflow-wrap:anywhere;background:var(--bg);padding:16px;border-radius:16px;border:1px solid var(--line)">${record === undefined ? "<span class='faint'>(unreadable)</span>" : esc(record)}</div>
        <div class="hint">Read from the vault by a contract call, not from an index.</div>
        <p class="dim" id="runway" style="margin:16px 0 0">${esc(runwayText)}</p>
        <div class="cta-row" style="justify-content:flex-start;margin-top:20px">
          <button class="btn btn-primary" id="touch" ${s.due ? "" : "disabled"} title="${s.due ? "" : "Not due yet"}">Renew now${s.due ? "" : " (not due)"}</button>
          ${mine ? `<button class="btn btn-ghost" id="unpin">Unpin and withdraw</button>` : ""}</div></div>
    </div>
    <div class="tabs" role="tablist"><button role="tab" aria-selected="true">History</button></div><div id="hist">${stateBox("loading", "Reading events")}</div>`;
    $<HTMLButtonElement>("#touch", el)!.addEventListener("click", async (ev) => {
      if (!wallet.address()) { try { await wallet.connect(); } catch (e) { toast(esc(err(e))); } return; }
      await run(ev.currentTarget as HTMLButtonElement, "Waiting for your wallet…", () => wallet.touch(id), (r) => { toast(`<strong>Renewed.</strong> You were paid ${esc(formatXlm(BigInt(String(r.returnValue))))} XLM. Tx ${tx(r.hash)}`, 15000); recordPage(el, id); });
    });
    $<HTMLButtonElement>("#unpin", el)?.addEventListener("click", async (ev) => {
      if (!confirm("Unpin this record? It is deleted from the vault and your deposit plus remaining yield is returned.")) return;
      await run(ev.currentTarget as HTMLButtonElement, "Waiting for your wallet…", () => wallet.unpin(id), (r) => { toast(`<strong>Unpinned.</strong> Returned ${esc(formatXlm(BigInt(String(r.returnValue))))} XLM. Tx ${tx(r.hash)}`, 15000); location.hash = "#/"; });
    });
    history(el, id, ledger);
  } catch (e) { el.innerHTML += stateBox("error", "Could not read this record", err(e)); }
}

async function history(el: HTMLElement, id: string, ledger: number) {
  const box = $("#hist", el)!;
  try {
    const { events, oldestLedger } = await chain.events(ledger - 120_960);
    const mine = events.filter((e) => e.id === id).reverse();
    box.innerHTML = mine.length ? `<div class="card table-wrap"><table><thead><tr><th>Event</th><th>When (UTC)</th><th class="num">Live until</th><th class="num">XLM</th><th>Tx</th></tr></thead><tbody>${mine.map((e) => `<tr><td><span class="pill ${e.kind === "pinned" ? "live" : "due"}">${e.kind === "pinned" ? "pinned" : "renewed"}</span></td><td class="mono">${esc(e.at.replace("T", " ").slice(0, 19))}</td><td class="num">${e.liveUntil.toLocaleString("en-US")}</td><td class="num">${esc(formatXlm(e.amount))}</td><td>${tx(e.txHash)}</td></tr>`).join("")}</tbody></table></div>`
      : stateBox("empty", "No events in the RPC window", `Testnet RPC keeps about 7 days of events (oldest available: ledger ${oldestLedger.toLocaleString("en-US")}). Older history is on the explorer.`);
  } catch (e) { box.innerHTML = stateBox("error", "Could not read events", err(e)); }
}

/* ---------------- keepers ---------------- */
export async function keepersPage(el: HTMLElement) {
  el.innerHTML = `<h1 style="font-size:48px;max-width:none;margin-top:40px">Keeper board</h1>
  <p class="lede" style="margin-left:0">Anyone can renew a due record and be paid out of that record's own yield. This is every record the vault has emitted events for, plus the ones this project pinned.</p><div id="kb">${stateBox("loading", "Scanning the vault")}</div>`;
  const kb = $("#kb", el)!;
  try {
    const [ledger, vcfg] = await Promise.all([chain.latestLedger(), chain.vaultConfig()]);
    const { events, oldestLedger } = await chain.events(ledger - 120_960);
    const ids = [...new Set([...KNOWN_PINS.map((k) => k.id), ...events.map((e) => e.id)])];
    const rows = (await Promise.all(ids.map((id) => chain.pinStatus(id).catch(() => undefined)))).filter((s): s is chain.PinStatus => !!s);
    if (!rows.length) { kb.innerHTML = stateBox("empty", "No live records", "Pin one and it will show up here."); return; }
    rows.sort((a, b) => a.liveUntil - b.liveUntil);
    kb.innerHTML = `<div class="card table-wrap"><table><thead><tr><th>Record</th><th class="num">Live until</th><th>State</th><th>Sand left</th><th class="num">Pays</th><th></th></tr></thead><tbody>${rows.map((s) => `<tr><td><a class="mono" href="#/p/${esc(s.id)}">${esc(shortId(s.id))}</a></td><td class="num">${s.liveUntil.toLocaleString("en-US")}</td><td>${s.due ? `<span class="pill due">due</span>` : `<span class="pill live">alive · ${esc(humanDuration((s.liveUntil - ledger) * 5))}</span>`}</td><td><div class="bar" role="img" aria-label="${Math.round(Math.max(0, Math.min(1, (s.liveUntil - ledger) / vcfg.extendTo)) * 100)} percent of the renewal period left"><i style="--w:${Math.max(0, Math.min(1, (s.liveUntil - ledger) / vcfg.extendTo))}"></i></div></td><td class="num">${esc(formatXlm(s.payout))} XLM</td><td class="num"><button class="btn btn-ghost" data-touch="${esc(s.id)}" style="min-height:40px" ${s.due ? "" : "disabled"}>Renew</button></td></tr>`).join("")}</tbody></table></div>
    <div class="hint">Window: ledger ${oldestLedger.toLocaleString("en-US")} to ${ledger.toLocaleString("en-US")} (testnet RPC retention). Want it automatic? Run the keeper bot: <code>node --env-file=.env packages/keeper/src/main.ts</code>.</div>`;
    kb.querySelectorAll<HTMLButtonElement>("button[data-touch]").forEach((b) => b.addEventListener("click", async () => {
      if (!wallet.address()) { try { await wallet.connect(); } catch (e) { toast(esc(err(e))); } return; }
      await run(b, "…", () => wallet.touch(b.dataset.touch!), (r) => { toast(`<strong>Renewed.</strong> Tx ${tx(r.hash)}`, 15000); keepersPage(el); });
    }));
  } catch (e) { kb.innerHTML = stateBox("error", "Could not scan the vault", err(e)); }
}

/* ---------------- docs ---------------- */
export function docsPage(el: HTMLElement) {
  el.innerHTML = `<h1 style="font-size:48px;max-width:none;margin-top:40px">How Aion works</h1>
  <ol class="steps" style="margin:24px 0 40px">
    <li><div><h3>You pay once</h3><p>The deposit sized to your record goes into a real Blend v2 pool on testnet. The vault stores a share of that position, not cash.</p></div></li>
    <li><div><h3>Yield pays the rent</h3><p>When your record's time-to-live runs short, anyone can call <code>touch</code>. In that same call the vault extends the TTL and pays the caller rent plus a small bounty, out of surplus yield only.</p></div></li>
    <li><div><h3>The principal is never spent</h3><p>If paying would leave less than your principal, the vault refuses (<code>NoSurplus</code>). You can <code>unpin</code> at any time and take back principal and remaining yield.</p></div></li></ol>
  <div class="prose"><h2>Honest limits</h2>
    <p>This runs on <strong>Stellar testnet only</strong>. Nothing here has touched mainnet.</p>
    <p>Testnet Blend yield is not representative of real yield, so "forever" is the design, not a measured result. It is only as perpetual as the yield source is real.</p>
    <p>The vault admin sets the rent price model (<code>set_rent</code>). That is a trust assumption, stated in the spec.</p>
    <p>Each renewal costs about 17,800 stroops in network fees, so very frequent renewals make the quote expensive. The vault renews every ~144 days.</p>
    <h2>Run it yourself</h2><pre>git clone ${esc(REPO)}\ncd aion\nscripts/test-contracts.sh</pre>
    <p>Contract: <a href="${EXPLORER}/contract/${VAULT_ID}" target="_blank" rel="noopener" class="mono">${esc(shortId(VAULT_ID))}</a> · Source: <a href="${esc(REPO)}" target="_blank" rel="noopener">GitHub</a></p></div>`;
}
