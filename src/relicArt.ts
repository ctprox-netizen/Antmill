// Pictures of the relics, painted, in public/assets/relics.
import type { RelicId } from './data.ts';

// Painted pictures, one per relic, kept inside an <svg> so every place that sizes the relic art still fits them.
const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
const pic = (id: RelicId) => `<svg viewBox="0 0 64 64"><image href="${base}assets/relics/${id}.webp" width="64" height="64"/></svg>`;
const IDS: RelicId[] = ['medics','smith','dealer','mapmaker','prisoners','pureBanner','mixedBanner','whetstone','arrows','strap','spearhead','crank','feather','horseshoe','levy','bell','journal','canteen','boots','marchMap','shell','cloak','pitch','javQuiver','helm','rope','drum','coastFlag','clanShield','hammer','ram','horn','mail','contract','seal','ledger','bloodFlag','royalBanner','goldQuiver','crownHelm','wagon','ballista','generalHelm','tombSeal','jarlMace','redSail','sandDrum','goldCrescent','marshalBaton','siegeXbow','captainPurse','whitePikes','lionLance','royalBow','wolfPelt','khanBow','crowCloak','varkanSack','roqueHook','rumKeg','hornRing','steppeBanner','lastArrows','battleSheath','gateShield','spearOrder','throwBelt','warhorse','throwGrip'];
export const RELIC_ART = Object.fromEntries(IDS.map((id) => [id, pic(id)])) as Record<RelicId, string>;
