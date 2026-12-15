/** Small motion helpers. All of them do nothing when the visitor prefers reduced motion. */
export const reduced = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts the number inside `el` up to its final text (keeps the unit, commas and decimals of the final value). */
export function countUp(el: HTMLElement, finalText: string, ms = 1100): void {
  const m = finalText.match(/^(-?[\d,]*\.?\d+)(.*)$/);
  if (!m || reduced()) { el.textContent = finalText; return; }
  const raw = m[1].replace(/,/g, "");
  const target = Number(raw);
  const decimals = raw.includes(".") ? raw.split(".")[1].length : 0;
  const grouped = m[1].includes(",");
  const fmt = (n: number) => (grouped ? n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : n.toFixed(decimals));
  const t0 = performance.now();
  const tick = (t: number) => {
    const p = Math.min(1, (t - t0) / ms);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = p >= 1 ? finalText : fmt(target * eased) + m[2];
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** Adds `.in` to every `.reveal` inside `root` as it scrolls into view; `--i` on the element staggers it. */
export function reveal(root: ParentNode): void {
  const els = [...root.querySelectorAll<HTMLElement>(".reveal")];
  if (reduced() || !("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
  }, { threshold: 0.15 });
  els.forEach((e) => io.observe(e));
}
