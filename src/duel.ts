// 결투 신청: one hero against the foe's champion, fought out on its own (no drawing) with the battle's own rules.
import { hostFor, startBattle, step } from './battle.ts';
import { makeIsland } from './island.ts';
import { RELICS, UNITS, rewardMul, type UnitKind } from './data.ts';
import { take, wares, type Army } from './army.ts';
import { hostStage, realmOf, type Place } from './route.ts';
import { fieldFor } from './data.ts';

/** A champion against the hero: its health and its blows, each a share of the hero's own. */
export const DUEL = { hp: 1.1, blow: 1.3 };
/** The foe's champion: the strongest of an elite host of this step. */
export function champion(army: Army, seed: number): { kind: UnitKind; tier: number } {
  const host = hostFor(fieldFor(realmOf(army.route), 0.5), hostStage(army.route), seed, false, true, undefined, realmOf(army.route));
  let best = { kind: host.waves[0][0], tier: host.tiers[0][0] }, score = -1;
  host.waves.forEach((w, i) => w.forEach((k, j) => {
    const st = UNITS[k], t = host.tiers[i][j], v = st.hp * (st.dmg / st.cooldown) * (1 + t * 0.3);
    if (v > score) { score = v; best = { kind: k, tier: t }; }
  }));
  return best;
}

/** The duel: the healthiest hero steps out. Returns what happened, for the screen (the place is spent). */
export function fightDuel(army: Army, place: Place): string {
  place.stock = 0;
  const hero = army.heroes.filter((h) => !h.hurt).sort((a, b) => (b.level ?? 1) - (a.level ?? 1))[0];
  const seed = army.seed * 7 + army.island * 131 + army.route.row * 17 + army.route.col;
  const foe = champion(army, seed);
  const b = startBattle(makeIsland(seed, 'plain'), { ...army, soldiers: [], heroes: [hero], prisoners: [] }, seed);
  b.units = b.units.filter((u) => u.side !== 'ally' || u.hero);
  Object.assign(b, { waves: [[foe.kind]], tiers: [[foe.tier]], captain: -1, nextWave: 0.5, hunt: true });
  let foeSeen = false;
  for (let t = 0; t < 90 && b.phase !== 'over'; t += 0.05) {
    step(b, 0.05);
    const live = b.units.filter((u) => u.side === 'enemy' && u.hp > 0), foes = live.length;
    if (foes && !foeSeen) { const me = b.units.find((u) => u.side === 'ally' && u.hero)!; for (const u of live) { u.maxHp = me.maxHp * DUEL.hp; u.hp = u.maxHp; u.power = me.power * DUEL.blow; } } // a champion: a match for the hero, whatever the ranks behind it
    if (foes) foeSeen = true;
    if (foeSeen && !foes) break;
    if (!b.units.some((u) => u.side === 'ally' && u.hp > 0)) break;
  }
  const won = foeSeen && !b.units.some((u) => u.side === 'enemy' && u.hp > 0) && b.units.some((u) => u.side === 'ally' && u.hp > 0);
  const who = `${hero.name} 대 ${UNITS[foe.kind].name}`;
  if (!won) { hero.hurt = true; return `${who} · 결투 패배 · ${hero.name} 부상`; }
  const r = wares(army, place)[0];
  take(army, r);
  const gold = Math.round(40 * rewardMul(army.route.chapter));
  army.gold += gold;
  return `${who} · 결투 승리 · ${RELICS[r].name}, 금 +${gold}`;
}
