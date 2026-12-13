// Pictures of the relics (painted, in public/assets/relics) and the route-map marks (small flat SVGs).
import type { RelicId } from './data.ts';

// palette
const W='#8a5a34',WD='#5e3b22',I='#a9b6bf',ID='#5d6870',G='#e8b93c',GD='#a8781c',L='#a0643a',LD='#6e4123',R='#c0392b',RD='#7d2219',B='#2e6fa8',BD='#1d4670',P='#efe2c0',PD='#c9b88f',S='#8a979c',K='#2a2a2a',GR='#3f8f4f';
const svg = (b: string) =>`<svg viewBox="0 0 64 64" stroke-linejoin="round" stroke-linecap="round">${b}</svg>`;
// Painted pictures, one per relic, kept inside an <svg> so every place that sizes the relic art still fits them.
const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
const pic = (id: RelicId) => `<svg viewBox="0 0 64 64"><image href="${base}assets/relics/${id}.webp" width="64" height="64"/></svg>`;
const IDS: RelicId[] = ['whetstone','arrows','strap','spearhead','crank','feather','horseshoe','levy','bell','journal','canteen','boots','marchMap','shell','cloak','pitch','javQuiver','helm','rope','drum','coastFlag','clanShield','hammer','ram','horn','mail','contract','seal','ledger','bloodFlag','pennant','psalter','trophy','royalBanner','goldQuiver','crownHelm','wagon','ballista'];
export const RELIC_ART = Object.fromEntries(IDS.map((id) => [id, pic(id)])) as Record<RelicId, string>;

/** Marks on the route map for the meetings that deal in relics: a merchant's scales, the ruins' broken tower. */
export const PLACE_ART = {
  merchant: svg(`<path d="M32 10 V50" stroke="${G}" stroke-width="4"/><path d="M14 18 H50" stroke="${G}" stroke-width="4"/><path d="M14 18 L8 34 H20Z M50 18 L44 34 H56Z" fill="${G}" stroke="${GD}" stroke-width="2"/><path d="M22 54 H42" stroke="${G}" stroke-width="5"/>`),
  ruins: svg(`<path d="M16 54 V22 L22 16 V24 L28 14 V22 L34 18 L38 26 L44 20 V54Z" fill="${S}" stroke="${ID}" stroke-width="3"/><rect x="26" y="38" width="10" height="16" rx="5" fill="${K}"/><path d="M10 54 H54" stroke="${ID}" stroke-width="4"/>`),
};
