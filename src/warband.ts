import { FOES, FOE_TREES, UNITS, WAVES, fieldMix, foeBreak, foeLine, foePower, type Field, type Realm, type UnitKind } from './data.ts';
import { rng } from './hex.ts';
import type { Host } from './battle.ts';

// Classify the soldier after promotion. A horse archer is a shooter, a mounted
// swordsman without a charge is a flanker, and a harpoon is not a crossbow.
function role(k: UnitKind) {
  const u = UNITS[k];
  if (u.ranged) return u.ammo !== undefined ? 'throw' : 'shoot';
  if (u.charge) return 'charge';
  if (u.antiCharge) return 'pike';
  if (u.shield !== undefined) return 'guard';
  if (u.mounted || u.flank) return 'flank';
  if (foeBreak(k) > 1) return 'break';
  return 'foot';
}

// A guardrail on substitutions, not an estimate of win probability. Compare
// effective durability and sustained damage, with a premium for range/mobility.
export function lineValue(k: UnitKind) {
  const u = UNITS[k];
  const durability = u.hp / (1 - Math.min(7, u.def ?? 0) / 10) / (1 - (u.eva ?? 0) / 100)
    / (0.65 * (u.guard ?? 1) + 0.35 * (u.shield ?? 1));
  const damage = Math.max(u.dmg * 0.3, u.dmg - 3 * (1 - (u.pierce ?? 0))) / u.cooldown;
  const melee = (u.rage ? 1.15 : 1) * (1 + 0.12 * (u.cleave ?? 0)) * (1 + (u.stunHit ?? 0));
  return Math.sqrt(durability * damage) * (u.ranged ? 1.35 : melee) * (u.mounted || u.charge ? 1.12 : 1);
}

/** Faction warbands: how each realm actually fights, as encounter weights.
 * A formation names a lead line and a covering line (by the line's first kind);
 * the mixed entry keeps the generic terrain-weighted draw. The mixed share
 * stays at 20%+, so a counter is rewarded without ever being required.
 * `signature` marks the realm's representative tactic, weighted so it is the
 * plurality line in at least about a quarter of encounters; where the base
 * draw rarely fields it as the plurality (north, lion) its weight rises
 * above the usual 40 cap, taken from the other named formations. In the
 * opening realms it may also move more troops than the usual cap. */
export interface WarbandFormation { name: string; lead?: UnitKind; cover?: UnitKind; weight: number; signature?: boolean }
export const WARBAND_FORMATIONS: Record<Realm, WarbandFormation[]> = {
  dead: [
    { name: '해골 방진', lead: 'shieldSkel', cover: 'spearSkel', weight: 40, signature: true },
    { name: '궁수 무리', lead: 'archerSkel', cover: 'shieldSkel', weight: 20 },
    { name: '돌격 망자대', lead: 'charger', cover: 'archerSkel', weight: 15 },
    { name: '혼성 망자대', weight: 25 },
  ],
  bandits: [
    { name: '암살대', lead: 'banditKnife', cover: 'banditArcher', weight: 40, signature: true },
    { name: '궁수 매복대', lead: 'banditArcher', cover: 'banditShield', weight: 20 },
    { name: '약탈대', lead: 'banditShield', cover: 'banditKnife', weight: 20 },
    { name: '혼성 도적단', weight: 20 },
  ],
  pirates: [
    { name: '석궁 갑판대', lead: 'pirateHarpoon', cover: 'pirateShield', weight: 40, signature: true },
    { name: '돌격 상륙대', lead: 'pirateCutlass', cover: 'pirateHarpoon', weight: 25 },
    { name: '방패 갑판대', lead: 'pirateShield', cover: 'pirateCutlass', weight: 15 },
    { name: '혼성 해적단', weight: 20 },
  ],
  north: [
    { name: '광전사 돌격대', lead: 'berserkRaider', cover: 'shieldRaider', weight: 70, signature: true },
    { name: '방패벽', lead: 'shieldRaider', cover: 'javelinRaider', weight: 5 },
    { name: '투창대', lead: 'javelinRaider', cover: 'berserkRaider', weight: 5 },
    { name: '혼성 북방군', weight: 20 },
  ],
  south: [
    { name: '궁기병대', lead: 'horseScout', cover: 'javScout', weight: 40, signature: true },
    { name: '투창 종사대', lead: 'javScout', cover: 'scimitar', weight: 20 },
    { name: '곡도 측면대', lead: 'scimitar', cover: 'horseScout', weight: 20 },
    { name: '혼성 남부군', weight: 20 },
  ],
  west: [
    { name: '철퇴 방진', lead: 'maceman', cover: 'ironShield', weight: 40, signature: true },
    { name: '석궁 일제사격대', lead: 'ironXbow', cover: 'ironShield', weight: 25 },
    { name: '중갑 방진', lead: 'ironShield', cover: 'maceman', weight: 15 },
    { name: '혼성 철왕국군', weight: 20 },
  ],
  white: [
    { name: '장창 방진', lead: 'whiteSpear', cover: 'whiteXbow', weight: 40, signature: true },
    { name: '석궁 지원대', lead: 'whiteXbow', cover: 'whiteAxe', weight: 20 },
    { name: '도끼 정규군', lead: 'whiteAxe', cover: 'whiteSpear', weight: 20 },
    { name: '혼성 백십자군', weight: 20 },
  ],
  lion: [
    { name: '기사 돌격대', lead: 'lionSquire', cover: 'lionBow', weight: 55, signature: true },
    { name: '왕실 방패대', lead: 'lionSword', cover: 'lionBow', weight: 12 },
    { name: '왕실 궁병대', lead: 'lionBow', cover: 'lionSword', weight: 13 },
    { name: '혼성 정규군', weight: 20 },
  ],
  wolf: [
    { name: '궁기병 기습대', lead: 'wolfHorseBow', cover: 'wolfLightHorse', weight: 40, signature: true },
    { name: '늑대 측면대', lead: 'wolfLightHorse', cover: 'wolfSaber', weight: 25 },
    { name: '곡도 견제대', lead: 'wolfSaber', cover: 'wolfHorseBow', weight: 15 },
    { name: '혼성 늑대군', weight: 20 },
  ],
};

/** Keep the original waves, tier draws, conscripts, specialists and summon sources.
 * Only reassign line troops to other unlocked jobs of the same faction and tier. */
export function shapeHost(base: Host, realm: Realm, field: Field, stage: number, seed: number): Host {
  const rand = rng(seed * 2909 + 379);
  const roll = rand();
  // 55% of eligible encounters take a faction formation (the 8% single-line
  // lopsided draw stays separate); the first slice of those is concentrated.
  if (base.lopsided || roll >= 0.55) return base;
  const focused = stage >= FOES.lopsidedFrom && roll < (0.2 - FOES.lopsided) / (1 - FOES.lopsided);
  const mix = fieldMix(realm, field);
  const lines = FOE_TREES[realm].lines.filter(([first]) => (WAVES.from[first] ?? 1) <= stage);
  if (lines.length < 2) return base;
  const all = base.waves.flat();
  const slots = base.waves.flatMap((wave, w) => wave.flatMap((k, i) => {
    if (!foeLine(k)) return [];
    const tier = UNITS[k].tier!;
    const choices = lines.map(line => line[tier - 2]).filter(x => stage >= (WAVES.from[x] ?? 1));
    return choices.length ? [{ w, i, k, choices }] : [];
  }));
  if (slots.length < 3) return base;

  // Weight the lead by local terrain and the faction's own field mix.
  const weight = (k: UnitKind) => {
    const r = role(k);
    const favoured = r === 'charge' ? field === 'plain' || field === 'openfield'
      : r === 'pike' || r === 'guard' ? field === 'pass' || field === 'town'
      : r === 'throw' || r === 'flank' ? field === 'forest' || field === 'marsh'
      : r === 'shoot' && (field === 'meadow' || field === 'coast');
    return (favoured ? 2 : 1) * (0.1 + (mix[foeLine(k)![0]] ?? 0));
  };
  const options = [...new Set(slots.flatMap(s => s.choices))];
  const roles = [...new Set(options.map(role))];
  // Draw this encounter's formation from the faction table. A named formation
  // fixes the lead and covering lines; the mixed entry falls back to the
  // generic terrain-weighted role draw below.
  const table = WARBAND_FORMATIONS[realm];
  let draw = rand() * table.reduce((sum, f) => sum + f.weight, 0);
  const formation = table.find(f => (draw -= f.weight) < 0) ?? table[table.length - 1];
  const lineOf = (first?: UnitKind) => lines.find(line => line[0] === first);
  const leadLine = lineOf(formation.lead), coverLine = lineOf(formation.cover);
  type Arm = { test: (k: UnitKind) => boolean; priority: number; signature: boolean };
  const arms: { lead: Arm; covers: Arm[] }[] = [];
  if (leadLine) {
    const covers = [coverLine, ...lines.filter(line => line !== leadLine && line !== coverLine)]
      .filter((line): line is typeof lines[number] => !!line)
      .map(line => ({ test: (k: UnitKind) => foeLine(k)?.[0] === line[0], priority: formation.weight / 100, signature: false }));
    arms.push({ lead: { test: (k: UnitKind) => foeLine(k)?.[0] === leadLine[0], priority: formation.signature ? 1 : formation.weight / 100, signature: !!formation.signature }, covers });
  }
  {
    const leads = roles.map(r => {
      const available = slots.filter(s => s.choices.some(x => role(x) === r)).length;
      const bias = Math.max(...options.filter(k => role(k) === r).map(weight));
      return { r, available, priority: Math.pow(rand(), 1 / bias) };
    }).filter(x => x.available >= slots.length * 0.5).sort((a,b) => b.priority - a.priority);
    for (const { r, priority } of leads) arms.push({
      lead: { test: (k: UnitKind) => role(k) === r, priority, signature: false },
      covers: roles.filter(c => c !== r).map(c => ({ test: (k: UnitKind) => role(k) === c, priority, signature: false })),
    });
  }
  const budgets = base.waves.map((wave, w) => wave.reduce((v,k,i) =>
    v + lineValue(k) * foePower(k, base.tiers[w][i]), 0));
  const budget = budgets.reduce((sum, x) => sum + x, 0);
  const breakers = (k: UnitKind) => Number(foeBreak(k) > 1);
  const spare = Math.max(0, all.filter(breakers).length - Math.round(all.length * FOES.breakers));
  const burst = (k: UnitKind) => Number(!!(UNITS[k].rage || UNITS[k].stunHit || UNITS[k].cleave));
  const shots = (k: UnitKind) => Number(!!UNITS[k].ranged);
  const rush = (k: UnitKind) => Number(!!UNITS[k].charge);
  const original = slots.map(s => s.k);
  const kinds = new Set(original).size;
  const dominant = Math.max(...roles.map(r => original.filter(k => role(k) === r).length));
  const opening = realm === 'dead' || realm === 'bandits' || realm === 'pirates';
  const quotaFor = (signature: boolean) => Math.round(slots.length * (focused ? 0.7 : signature ? 0.65 : 0.5));

  // Try a main arm and a covering arm. Spread the main job over the waves.
  // Keep the old draw if no pair is close enough to the original budget.
  let best: UnitKind[] | undefined, bestCost = Infinity;
  for (const [armIndex, { lead, covers }] of arms.entries()) {
    for (const cover of covers) {
      const priority = lead.priority;
      const quota = quotaFor(lead.signature);
      // In the opening realms a signature formation may move up to four
      // troops into its lead role instead of two, so a representative arm
      // that the base draw rarely fields (assassins, crossbows) can appear.
      const shiftCap = lead.signature ? 4 : 2;
      let used = 0, delta = 0, lost = 0;
      const shifted = new Map<ReturnType<typeof role>, number>();
      const shift = (k: UnitKind) => shifted.get(role(k)) ?? 0;
      const pressure = budgets.map(() => ({ burst: 0, shots: 0, rush: 0, delta: 0 }));
      const pick = slots.map(({ k, choices, w, i }, j) => {
        const primary = used < Math.round((j + 1) * quota / slots.length);
        const p = pressure[w];
        for (const arm of primary ? [lead, cover] : [cover, lead]) {
          const x = choices.find(candidate => arm.test(candidate));
          if (!x) continue;
          if (opening && role(x) !== role(k) && (shift(x) >= shiftCap || shift(k) <= -shiftCap)) continue;
          const diff = (lineValue(x) - lineValue(k)) * foePower(k, base.tiers[w][i]);
          if (Math.abs(p.delta + diff) > budgets[w] * 0.10 || Math.abs(delta + diff) > budget * 0.04) continue;
          // Preserve the breaker floor and limit consecutive stuns, volleys and charges.
          if (lost + breakers(k) - breakers(x) > spare || Math.abs(p.burst + burst(x) - burst(k)) > (lead.signature ? 2 : 1) ||
              Math.abs(p.shots + shots(x) - shots(k)) > 2 || Math.abs(p.rush + rush(x) - rush(k)) > 2) continue;
          if (opening && role(x) !== role(k)) {
            shifted.set(role(x), shift(x) + 1);
            shifted.set(role(k), shift(k) - 1);
          }
          p.burst += burst(x) - burst(k);
          p.shots += shots(x) - shots(k);
          p.rush += rush(x) - rush(k);
          p.delta += diff; delta += diff;
          lost += breakers(k) - breakers(x);
          if (arm === lead) used++;
          return x;
        }
        if (lead.test(k)) used++;
        return k;
      });
      // A wholesale switch between archers and rushers is especially punishing
      // before the player has reserves. Keep cavalry flanks comparable as well.
      if (opening && (Math.abs(pressure.reduce((v,p) => v + p.shots, 0)) > shiftCap ||
                      Math.abs(pressure.reduce((v,p) => v + p.rush, 0)) > shiftCap)) continue;
      const mounted = (k: UnitKind) => !!UNITS[k].mounted;
      // A signature mounted arm (knights, horse archers) may add up to six
      // riders; other shaping keeps the original three-rider guardrail.
      if (Math.abs(pick.filter(mounted).length - original.filter(mounted).length) > (lead.signature ? 6 : 3)) continue;
      const distinct = new Set(pick).size;
      if (used < (lead.signature ? Math.ceil(slots.length * 0.4) : Math.max(Math.ceil(slots.length * 0.4), Math.min(dominant, quota))) || distinct > kinds) continue;
      const cost = Math.abs(delta) / budget + Math.abs(used - quota) / slots.length
        + 0.10 * distinct - 0.15 * priority + (leadLine && armIndex > 0 ? 0.2 : 0);
      if (cost < bestCost) { bestCost = cost; best = pick; }
    }
  }
  if (!best) return base;
  const waves = base.waves.map(w => w.slice());
  for (const [j, s] of slots.entries()) waves[s.w][s.i] = best[j];
  return { waves, tiers: base.tiers };
}
