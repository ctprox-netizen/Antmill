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

/** Keep the original waves, tier draws, conscripts, specialists and summon sources.
 * Only reassign line troops to other unlocked jobs of the same faction and tier. */
export function shapeHost(base: Host, realm: Realm, field: Field, stage: number, seed: number): Host {
  const rand = rng(seed * 2909 + 379);
  const roll = rand();
  // The original 8% single-line draw counts toward the 20% focused encounters.
  if (base.lopsided || roll >= 1 - 0.2 / (1 - FOES.lopsided)) return base;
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
  const leads = roles.map(r => {
    const available = slots.filter(s => s.choices.some(x => role(x) === r)).length;
    const bias = Math.max(...options.filter(k => role(k) === r).map(weight));
    return { r, available, priority: Math.pow(rand(), 1 / bias) };
  }).filter(x => x.available >= slots.length * 0.5).sort((a,b) => b.priority - a.priority);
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
  const quota = Math.round(slots.length * (focused ? 0.87 : 0.68));

  // Try a main arm and a covering arm. Spread the main job over the waves.
  // Keep the old draw if no pair is close enough to the original budget.
  let best: UnitKind[] | undefined, bestCost = Infinity;
  for (const { r: lead, priority } of leads) {
    for (const cover of roles) {
      if (lead === cover) continue;
      let used = 0, delta = 0, lost = 0;
      const shifted = new Map<ReturnType<typeof role>, number>();
      const shift = (k: UnitKind) => shifted.get(role(k)) ?? 0;
      const pressure = budgets.map(() => ({ burst: 0, shots: 0, rush: 0, delta: 0 }));
      const pick = slots.map(({ k, choices, w, i }, j) => {
        const primary = used < Math.round((j + 1) * quota / slots.length);
        const p = pressure[w];
        for (const r of primary ? [lead, cover] : [cover, lead]) {
          const x = choices.find(candidate => role(candidate) === r);
          if (!x) continue;
          if (opening && role(x) !== role(k) && (shift(x) >= 2 || shift(k) <= -2)) continue;
          const diff = (lineValue(x) - lineValue(k)) * foePower(k, base.tiers[w][i]);
          if (Math.abs(p.delta + diff) > budgets[w] * 0.10 || Math.abs(delta + diff) > budget * 0.04) continue;
          // Preserve the breaker floor and limit consecutive stuns, volleys and charges.
          if (lost + breakers(k) - breakers(x) > spare || Math.abs(p.burst + burst(x) - burst(k)) > 1 ||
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
          if (r === lead) used++;
          return x;
        }
        if (role(k) === lead) used++;
        return k;
      });
      // A wholesale switch between archers and rushers is especially punishing
      // before the player has reserves. Keep cavalry flanks comparable as well.
      if (opening && (Math.abs(pressure.reduce((v,p) => v + p.shots, 0)) > 2 ||
                      Math.abs(pressure.reduce((v,p) => v + p.rush, 0)) > 2)) continue;
      const mounted = (k: UnitKind) => !!UNITS[k].mounted;
      if (Math.abs(pick.filter(mounted).length - original.filter(mounted).length) > 3) continue;
      const distinct = new Set(pick).size;
      if (used < Math.max(dominant, Math.ceil(slots.length / 2)) || distinct > kinds) continue;
      const cost = Math.abs(delta) / budget + Math.abs(used - quota) / slots.length
        + 0.10 * distinct - 0.15 * priority;
      if (cost < bestCost) { bestCost = cost; best = pick; }
    }
  }
  if (!best) return base;
  const waves = base.waves.map(w => w.slice());
  for (const [j, s] of slots.entries()) waves[s.w][s.i] = best[j];
  return { waves, tiers: base.tiers };
}
