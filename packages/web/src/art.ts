/** Original artwork, drawn as inline SVG and animated with CSS (see styles.css). No third-party images. */

let uid = 0;

/**
 * The Aion hourglass. mode "loop": sand runs down and the glass flips, forever (hero).
 * mode "gauge": a still glass whose top bulb holds `left` (0..1) of the sand, still trickling (Record page).
 */
export function hourglass(opts: { mode: "loop" | "gauge"; left?: number; label: string }): string {
  const id = `hg${uid++}`;
  const left = Math.min(1, Math.max(0, opts.left ?? 1));
  const glass = "M110 70 C110 150 190 200 190 240 C190 280 110 330 110 410 H290 C290 330 210 280 210 240 C210 200 290 150 290 70 Z";
  const orbit = opts.mode === "loop"
    ? `<g class="hg-orbit" transform="translate(200 240) scale(1 .32)"><circle r="196" fill="none" stroke="url(#${id}-ring)" stroke-width="1.4" stroke-dasharray="3 9"/><g class="hg-sat"><circle cx="196" cy="0" r="9" fill="#FFD98A"/><circle cx="196" cy="0" r="18" fill="#FFD98A" opacity=".18"/></g></g>
       <g class="hg-orbit slow" transform="translate(200 240) rotate(-24) scale(1 .22)"><circle r="170" fill="none" stroke="url(#${id}-ring)" stroke-width="1" stroke-dasharray="1 7"/><g class="hg-sat rev"><circle cx="-170" cy="0" r="5" fill="#EFE3C8"/></g></g>`
    : "";
  const motes = opts.mode === "loop"
    ? Array.from({ length: 12 }, (_, i) => `<circle class="mote" cx="${70 + ((i * 53) % 270)}" cy="${300 + ((i * 37) % 150)}" r="${1 + (i % 3) * 0.6}" style="--d:${(i * 0.7).toFixed(1)}s;--x:${(i % 2 ? 1 : -1) * (8 + (i % 5) * 4)}px"/>`).join("")
    : "";
  return `<svg class="hg ${opts.mode}" viewBox="0 0 400 480" role="img" aria-label="${opts.label}" style="--left:${left}">
  <defs>
    <linearGradient id="${id}-ring" x1="0" x2="1"><stop offset="0" stop-color="#D9A441" stop-opacity="0"/><stop offset=".5" stop-color="#D9A441"/><stop offset="1" stop-color="#D9A441" stop-opacity="0"/></linearGradient>
    <linearGradient id="${id}-sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD98A"/><stop offset="1" stop-color="#D9A441"/></linearGradient>
    <linearGradient id="${id}-frame" x1="0" x2="1"><stop offset="0" stop-color="#8a6420"/><stop offset=".5" stop-color="#FFD98A"/><stop offset="1" stop-color="#8a6420"/></linearGradient>
    <radialGradient id="${id}-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#D9A441" stop-opacity=".45"/><stop offset="1" stop-color="#D9A441" stop-opacity="0"/></radialGradient>
    <clipPath id="${id}-clip"><path d="${glass}"/></clipPath>
  </defs>
  <circle class="hg-glow" cx="200" cy="240" r="190" fill="url(#${id}-glow)"/>
  ${orbit}
  <g class="hg-body">
    <path d="${glass}" fill="rgba(239,227,200,.05)" stroke="#EFE3C8" stroke-opacity=".55" stroke-width="2.5" stroke-linejoin="round"/>
    <g clip-path="url(#${id}-clip)">
      <rect class="sand-top" x="100" y="110" width="200" height="130" fill="url(#${id}-sand)"/>
      <path class="sand-bottom" d="M100 410 V382 Q200 326 300 382 V410 Z" fill="url(#${id}-sand)"/>
      <line class="stream" x1="200" y1="236" x2="200" y2="410" stroke="#FFD98A" stroke-width="3" stroke-linecap="round"/>
    </g>
    <path d="M122 84 C124 140 176 190 190 236" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="3" stroke-linecap="round"/>
    <rect x="92" y="52" width="216" height="18" rx="9" fill="url(#${id}-frame)"/>
    <rect x="92" y="410" width="216" height="18" rx="9" fill="url(#${id}-frame)"/>
  </g>
  ${motes}
</svg>`;
}

/** Small line icons for the four steps. They draw themselves in when the card is revealed. */
export function stepIcon(kind: "deposit" | "yield" | "renew" | "exit"): string {
  const paths: Record<string, string> = {
    deposit: `<ellipse cx="24" cy="14" rx="14" ry="5"/><path d="M10 14v8c0 2.8 6.3 5 14 5s14-2.2 14-5v-8"/><path d="M10 22v8c0 2.8 6.3 5 14 5s14-2.2 14-5v-8"/>`,
    yield: `<path d="M6 38c6-2 8-10 14-10s7 7 12 1 7-18 10-19"/><path d="M36 10h6v6"/>`,
    renew: `<path d="M14 6h20M14 42h20M16 6c0 9 8 9 8 18s-8 9-8 18M32 6c0 9-8 9-8 18s8 9 8 18"/>`,
    exit: `<path d="M20 8H10v32h10"/><path d="M18 24h24M34 16l8 8-8 8"/>`,
  };
  return `<svg class="icon" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths[kind]}</svg>`;
}
