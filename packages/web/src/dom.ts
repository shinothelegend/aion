/** Tiny DOM helpers. Everything that came from the chain or a user is escaped before it reaches innerHTML. */
export function esc(s: unknown): string {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
export const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);

export function stateBox(kind: "empty" | "error" | "loading" | "setup", title: string, body = ""): string {
  if (kind === "loading") return `<div class="state" role="status"><strong>${esc(title)}</strong><span class="skeleton" style="width:12ch"></span></div>`;
  return `<div class="state ${kind === "error" || kind === "setup" ? "error" : ""}" role="${kind === "error" ? "alert" : "status"}"><strong>${esc(title)}</strong>${esc(body)}</div>`;
}

let toastTimer: number | undefined;
export function toast(html: string, ms = 9000) {
  document.querySelector(".toast")?.remove();
  const t = document.createElement("div");
  t.className = "toast"; t.setAttribute("role", "status"); t.innerHTML = html;
  document.body.appendChild(t);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.remove(), ms);
}
