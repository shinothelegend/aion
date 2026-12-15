import "@fontsource/newsreader/400.css";
import "@fontsource/newsreader/500.css";
import "@fontsource/newsreader/400-italic.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./styles.css";
import { REPO, VAULT_ID } from "./config.ts";
import { esc } from "./dom.ts";
import { shortId } from "./format.ts";
import { HOURGLASS } from "./logo.ts";
import * as views from "./views.ts";
import * as wallet from "./wallet.ts";

const app = document.getElementById("app")!;
app.innerHTML = `
<header class="nav"><a class="brand" href="#/">${HOURGLASS}Aion</a>
  <nav class="nav-links" aria-label="Main"><a href="#/pin" data-r="pin">Pin</a><a href="#/keepers" data-r="keepers">Keepers</a><a href="#/docs" data-r="docs">Docs</a></nav>
  <span class="net">testnet</span><button class="btn btn-ghost" id="wb" style="min-height:44px">Connect wallet</button></header>
<main id="view" tabindex="-1"></main>
<footer>Aion runs on Stellar testnet only. Vault <a class="mono" href="https://stellar.expert/explorer/testnet/contract/${esc(VAULT_ID)}" target="_blank" rel="noopener">${esc(shortId(VAULT_ID))}</a> · <a href="${esc(REPO)}" target="_blank" rel="noopener">Source</a></footer>`;

const view = document.getElementById("view")!;
const wb = document.getElementById("wb") as HTMLButtonElement;
wallet.onWallet((a) => { wb.textContent = a ? shortId(a) : "Connect wallet"; });
wb.addEventListener("click", async () => { if (wallet.address()) await wallet.disconnect(); else await wallet.connect().catch(() => {}); });

function route() {
  const h = location.hash.replace(/^#\/?/, "");
  const [seg, arg] = h.split("/");
  document.querySelectorAll<HTMLAnchorElement>(".nav-links a").forEach((a) => (a.dataset.r === seg ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  window.scrollTo(0, 0);
  if (seg === "pin") views.pinPage(view);
  else if (seg === "p" && arg) views.recordPage(view, arg);
  else if (seg === "keepers") views.keepersPage(view);
  else if (seg === "docs") views.docsPage(view);
  else views.home(view);
}
window.addEventListener("hashchange", route);
route();
