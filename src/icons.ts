// Small pictures drawn in SVG (24 by 24) for the map, the roster and the reckoning after a fight. currentColor is the ink.
const S = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
export const ICONS = {
  swords: `<g ${S} stroke-width="2.2"><path d="M5 5l11 11M19 5L8 16"/><path d="M13 17.5l4.5-4.5M6.5 13l4.5 4.5" stroke-width="2.4"/><path d="M16.5 16.5l3 3M7.5 16.5l-3 3" stroke-width="2.8"/></g>`,
  shield: `<path d="M12 2.8l8 3v5.6c0 5.1-3.3 8.5-8 10.2-4.7-1.7-8-5.1-8-10.2V5.8z" fill="currentColor" stroke="#24180f" stroke-width="1.4" stroke-linejoin="round"/><path d="M12 5.5v12" stroke="#ffffff88" stroke-width="1.2"/>`,
  house: `<path d="M3.5 11.5L12 4l8.5 7.5" ${S} stroke-width="2.2"/><path d="M6 11v9h4.5v-5h3v5H18v-9l-6-5.2z" fill="currentColor"/>`,
  tent: `<path d="M12 4L3 20h18z" ${S} stroke-width="2.2"/><path d="M12 11.5L9 20h6z" fill="currentColor"/>`,
  ask: `<path d="M9 9a3 3 0 1 1 4.2 2.8C12.4 12.3 12 13 12 14.2" ${S} stroke-width="2.6"/><circle cx="12" cy="18.3" r="1.6" fill="currentColor"/>`,
  check: `<path d="M5 12.5l4.5 4.5L19 7.5" ${S} stroke-width="3.2"/>`,
  rook: `<path d="M6 4h2.6v2h2.1V4h2.6v2h2.1V4H18v5l-2 1.8v6.4l2 1.8v2H6v-2l2-1.8v-6.4L6 9z" fill="currentColor"/>`,
  target: `<circle cx="12" cy="12" r="8" ${S} stroke-width="2"/><circle cx="12" cy="12" r="4.2" ${S} stroke-width="2"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>`,
  cross: `<path d="M10 3h4v6h6v4h-6v8h-4v-8H4V9h6z" fill="currentColor"/>`,
  skull: `<path d="M12 3C7.3 3 4.3 6.3 4.3 10.3c0 2.4 1.1 3.9 2.6 4.9V18h2.6v-1.7h1.7V18h1.6v-1.7h1.7V18h2.6v-2.8c1.5-1 2.6-2.5 2.6-4.9C19.7 6.3 16.7 3 12 3z" fill="currentColor"/><circle cx="9" cy="10.8" r="1.9" fill="#2a0d10"/><circle cx="15" cy="10.8" r="1.9" fill="#2a0d10"/><path d="M12 12.6l-.9 1.8h1.8z" fill="#2a0d10"/>`,
  bones: `<g ${S} stroke-width="2.4"><path d="M4.5 17.5l15-5.5M4.5 12l15 5.5"/></g>`,
  coin: `<circle cx="12" cy="12" r="9" fill="#e9b949" stroke="#8a5a14" stroke-width="1.6"/><circle cx="12" cy="12" r="6" fill="none" stroke="#b07a1c" stroke-width="1.4"/><path d="M9.5 8.5h5M12 8.5v7M9.5 15.5h5" stroke="#8a5a14" stroke-width="1.6" stroke-linecap="round"/>`,
  helmet: `<path d="M4 15.5a8 8 0 0 1 16 0V19h-5.2v-4.2H9.2V19H4z" fill="currentColor"/><path d="M12 6.5v8" stroke="#00000055" stroke-width="2"/>`,
  relic: `<path d="M8 3h8l-1 6H9z" fill="currentColor" opacity=".7"/><circle cx="12" cy="14.5" r="5.5" fill="currentColor"/><path d="M12 11.2l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z" fill="#00000066"/>`,
  heart: `<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.3 4.2 4.2 0 0 1 19.5 10C19.5 15.4 12 20 12 20z" fill="currentColor"/>`,
  sword: `<path d="M19.5 4.5L9 15M6.5 12.5l5 5M7.8 16.2L4.5 19.5" ${S} stroke-width="2.4"/>`,
  map: `<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" fill="currentColor" opacity=".85"/><path d="M9 4v14M15 6v14" stroke="#00000055" stroke-width="1.5"/>`,
  plus: `<path d="M12 5v14M5 12h14" ${S} stroke-width="2.6"/>`,
  minus: `<path d="M6 12h12" ${S} stroke-width="3"/>`,
  retry: `<path d="M19 12a7 7 0 1 1-2.1-5" ${S} stroke-width="2.4"/><path d="M20.5 3.5v5h-5" ${S} stroke-width="2.4"/>`,
  flag: `<path d="M5 3v18" ${S} stroke-width="2.4"/><path d="M6 4h12l-3 4.5 3 4.5H6z" fill="currentColor"/>`,
  clock: `<circle cx="12" cy="12" r="8.5" ${S} stroke-width="2.2"/><path d="M12 7.5V12l3.2 2.2" ${S} stroke-width="2.4"/>`,
  boot: `<path d="M7 3h6v9.5l6.2 2.6c.9.4 1.3 1.1 1.3 2V20H4.5v-3.2L7 15z" fill="currentColor"/>`,
  bow: `<path d="M6 3.5c7 2.5 9.5 10 8 17" ${S} stroke-width="2.2"/><path d="M6 3.5L14 20.5" ${S} stroke-width="1.2"/><path d="M4 12h15M16 9.5l3 2.5-3 2.5" ${S} stroke-width="2"/>`,
  eye: `<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" ${S} stroke-width="2"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/>`,
  dodge: `<path d="M4 6l7 6-7 6" ${S} stroke-width="2.4"/><path d="M12 6l7 6-7 6" ${S} stroke-width="2.4" opacity=".55"/>`,
  star: `<path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.1l-5.7 3.2 1.2-6.4-4.7-4.4 6.4-.8z" fill="currentColor"/>`,
} as const;
export type IconName = keyof typeof ICONS;

/** An inline picture for HTML; it takes the text's colour. */
export const icon = (name: IconName, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
/** The same picture nested in another SVG, centred on (x, y), size s. */
export const iconAt = (name: IconName, x: number, y: number, s: number, cls = 'pic') =>
  `<svg class="${cls}" x="${x - s / 2}" y="${y - s / 2}" width="${s}" height="${s}" viewBox="0 0 24 24">${ICONS[name]}</svg>`;

/** Big pictures for the three cards after a win: a stack of coins, a skull on crossed swords, a winged star. */
export const PRIZE_ART = {
  gold: `<svg viewBox="0 0 64 56" aria-hidden="true"><g stroke="#7a4c10" stroke-width="1.5">
    ${[[14, 44], [14, 38], [14, 32], [32, 46], [32, 40], [32, 34], [32, 28], [50, 44], [50, 38]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="11" ry="4.5" fill="#f0c048"/><path d="M${x - 11} ${y}v3a11 4.5 0 0 0 22 0v-3" fill="#c88a22"/>`).join('')}
    <circle cx="44" cy="20" r="11" fill="#f6d160"/><circle cx="44" cy="20" r="7.5" fill="none" stroke="#b07a1c"/></g>
    <path d="M10 14l1.6 3.4 3.4 1.6-3.4 1.6L10 24l-1.6-3.4L5 19l3.4-1.6z" fill="#fff6c8"/></svg>`,
  kills: `<svg viewBox="0 0 64 56" aria-hidden="true"><g stroke-linecap="round"><path d="M8 6l40 40M56 6L16 46" stroke="#cfd6dc" stroke-width="4.5"/>
    <path d="M42 50l9-9M13 41l9 9" stroke="#b8862e" stroke-width="4"/><path d="M50 50l5 5M14 50l-5 5" stroke="#5a3a1a" stroke-width="4.5"/></g>
    <path d="M32 10c-10 0-16 6.6-16 15 0 5 2.3 8.2 5.4 10.2V41h5.4v-3.4h3.4V41h3.6v-3.4h3.4V41h5.4v-5.8c3.1-2 5.4-5.2 5.4-10.2 0-8.4-6-15-16-15z" fill="#efe6d2" stroke="#6a5030" stroke-width="1.5"/>
    <circle cx="26" cy="24.5" r="4" fill="#3a2012"/><circle cx="38" cy="24.5" r="4" fill="#3a2012"/><path d="M32 28.5l-2 3.6h4z" fill="#3a2012"/></svg>`,
  xp: `<svg viewBox="0 0 64 56" aria-hidden="true"><g fill="#f3d27a" stroke="#8a6420" stroke-width="1.2">
    <path d="M18 30C9 30 3 22 2 12c5 4 10 5 16 5zM18 36C11 37 6 33 4 27c4 2 9 3 14 2z"/>
    <path d="M46 30c9 0 15-8 16-18-5 4-10 5-16 5zM46 36c7 1 12-3 14-9-4 2-9 3-14 2z"/></g>
    <path d="M32 6l14 8v16L32 38 18 30V14z" fill="#e8c25a" stroke="#7a5418" stroke-width="2"/>
    <path d="M32 11l3 6.4 7 .9-5.1 4.8 1.3 6.9L32 26.6 25.8 30l1.3-6.9-5.1-4.8 7-.9z" fill="#fff3c2" stroke="#a87a22" stroke-width="1"/></svg>`,
} as const;
