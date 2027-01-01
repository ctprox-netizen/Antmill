// 병종 전투력 (docs/UNIT_BALANCE_RULES.md 3·4장), the five peoples' kinds.
//   npx tsx tools/unit-index.ts            the rule formula's 지수 of every kind (no factor for what it misses: skills are for the fights)
//   VS=1 npx tsx tools/unit-index.ts       what the fights say: 100 = the mean tier-4 kind, 110 = as strong as it with 10% more health and damage
// A pair fights at STEPS strengths of the other side, from each side in turn: the share won gives how much stronger one is. (Both sides alike is
// fought evenly, 상성 included, as a 모의 전투 is: Battle.even; the sides are swapped all the same.)
// VS=1: five against five of one kind; VS=3: three of it in a fixed company of eight. OF=a,b only those; TIER=3; PART=0/4 one worker's share;
// FIGHT='phalanx*6/knight*6 …' (a+b*3 mixes; more than five on foot stand two deep): one side's strength over the other's, the same way.
// CAMP=24: that many battles of a run (CH=3, ROW=3, each foe people in turn): five of the kind with five others, and ten of it alone.
// GAP=2: each side that much further off. STEPS=8; SEED=41; SET='{"phalanx":{"hp":160}}' tries numbers. Workers print pairs; SUM=1 reads them all and prints the table.
import { readFileSync } from 'node:fs';
import { startBattle, addUnitAt, step, tileAt } from '../src/battle.ts';
import { newArmy } from '../src/army.ts';
import { makeIsland } from '../src/island.ts';
import { PEOPLES, RAGE, UNITS, realmsForChapter, type UnitKind } from '../src/data.ts';
import { toWorld } from '../src/hex.ts';
const E = process.env, num = (k: string, d: number) => Number(E[k] ?? d);
for (const [k, v] of Object.entries(JSON.parse(E.SET ?? '{}'))) Object.assign(k === 'RAGE' ? RAGE : UNITS[k as UnitKind], v);
const STEPS = num('STEPS', 8), SEED = num('SEED', 41), EVEN = 1, GAP = num('GAP', 0) /* further apart: shooters get their shots in first */, WIDE = num('WIDE', 0.5), ALL = (Object.keys(UNITS) as UnitKind[]).filter((k) => (PEOPLES as string[]).includes(UNITS[k].origin as string));
const KINDS = ALL.filter((k) => UNITS[k].tier === num('TIER', 4)), OF = (E.OF?.split(',') ?? KINDS) as UnitKind[];
const formula = (k: UnitKind) => {
  const u = UNITS[k], p = Math.min(1, Math.max(0.1, ((u.acc ?? 95) - 5) / 100)), hit = (dmg: number) => Math.max(dmg * 0.3, dmg - 3 * (1 - (u.pierce ?? 0)));
  const dps = p * hit(u.dmg) / u.cooldown, pin = Math.min(1, Math.max(0.1, (90 - (u.eva ?? 0)) / 100)), ehp = u.hp * 10 / (pin * Math.max(3, 10 - (u.def ?? 0)) * (u.guard ?? 1));
  return { dps, ehp, idx: 100 * Math.sqrt(dps * ehp) / 17.1499 };
};
/** The spot nearest the middle with room for both lines, on the ground as the battle left it. */
const room = (b: Parameters<typeof tileAt>[0]) => [...b.island.tiles.values()].sort((x, y) => Math.hypot(x.q, x.r) - Math.hypot(y.q, y.r)).map(toWorld)
  .find((p) => [-6.2 - GAP, -3.6, 0, 3.6, 6.2 + GAP].every((x) => [-2.2, -1.1, 0, 1.1, 2.2].every((z) => tileAt(b, p.x + x, p.z + z))));
function allyWins(a: UnitKind[], e: UnitKind[], seed: number, power: number) {
  const start = (ground: number) => startBattle(makeIsland(ground, 'openfield'), newArmy(1, [], seed), seed, false, false, undefined, { waves: [], tiers: [] });
  let g = seed, b = start(g), p = room(b);
  while (!p) { b = start(g += 1000); p = room(b); }
  b.units = []; b.nextWave = Infinity; b.hunt = true; b.even = true;
  for (const t of b.island.tiles.values()) Object.assign(t, { h: 0, ramp: -1, wall: false, tree: false, rock: false, mud: false });
  for (const [side, arr, sign] of [['ally', a, -1], ['enemy', e, 1]] as const) for (const far of [false, true]) {
    const all = arr.filter((k) => !!UNITS[k].ranged === far), wide = all.length > 5 && E.FIGHT ? Math.ceil(all.length / 2) : all.length;
    all.forEach((k, n) => { const i = n % wide, deep = Math.floor(n / wide) * 0.8; const u = addUnitAt(b, side, k, p!.x + sign * ((far ? 5.4 : 3.6) + deep + GAP), p!.z + (i - (wide - 1) / 2) * 0.85, side === 'enemy' ? power : 1); u.post = null; u.foe = null; u.facing = sign === 1 ? -Math.PI / 2 : Math.PI / 2; });
  }
  const live = (s: string) => b.units.filter((u) => u.side === s && !u.fallen), left = (s: string, n: number) => live(s).reduce((x, u) => x + u.hp / u.maxHp, 0) / n;
  for (let t = 0; t < 1200 && live('ally').length && live('enemy').length; t++) { b.phase = 'fight'; b.events.length = 0; step(b, 0.05); }
  return left('ally', a.length) > left('enemy', e.length);
}
/** ln of how much stronger x's company is than y's. */
function edge(x: UnitKind[], y: UnitKind[]) {
  let n = 0;
  for (let i = 0; i < STEPS; i++) {
    const w = WIDE * (2 * (i + 0.5) / STEPS - 1);
    if (allyWins(x, y, SEED + i * 2, EVEN * Math.exp(w))) n++;
    if (!allyWins(y, x, SEED + i * 2 + 1, EVEN * Math.exp(w))) n++;
  }
  return WIDE * (n / STEPS - 1);
}
const company = (x: UnitKind): UnitKind[] => (num('VS', 1) === 3 ? ['guardsman', 'warlord', 'pikeman', 'longbow', 'longbow', x, x, x] : Array(5).fill(x));
if (E.SUM) {
  const got = new Map<string, number>(), of = new Set<string>();
  for (const l of readFileSync(0, 'utf8').split('\n')) { const [x, y, v] = l.split(' '); if (!v) continue; got.set(`${x} ${y}`, Number(v)); got.set(`${y} ${x}`, -Number(v)); of.add(x); }
  const pct = (v: number) => Math.round(100 * Math.exp(v));
  for (const x of KINDS.filter((k) => of.has(k) || [...got.keys()].filter((g) => g.startsWith(`${k} `)).length === KINDS.length - 1)) {
    const vs = KINDS.filter((y) => got.has(`${x} ${y}`)).map((y) => [y, got.get(`${x} ${y}`)!] as const);
    console.log(`${pct(vs.reduce((n, v) => n + v[1], 0) / KINDS.length)} ${UNITS[x].name} ${x} | ${vs.map(([y, v]) => `${y} ${pct(v)}`).join(', ')}`);
  }
} else if (E.CAMP) {
  const n = num('CAMP', 24), ch = num('CH', 3) as 1 | 2 | 3, [me, of] = (E.PART ?? '0/1').split('/').map(Number), realms = realmsForChapter(ch);
  const camp = (list: UnitKind[]) => {
    let wins = 0, down = 0, hp = 0;
    for (let i = 0; i < n; i++) {
      const seed = 131 * (SEED + i) + 18, army = newArmy(1, list, seed);
      army.developerMode = true; army.route.chapter = ch; army.route.row = num('ROW', 3); army.route.realm = realms[i % realms.length];
      army.soldiers.forEach((s, j) => { s.kind = list[j]; s.squad = 1 + (j % 2); });
      const b = startBattle(makeIsland(seed), army, seed); b.hunt = true;
      for (let k = 0; k < 300 && b.phase !== 'over'; k += 0.05) step(b, 0.05);
      const own = b.units.filter((u) => u.side === 'ally' && !u.hero && u.armyId > 0);
      wins += b.won ? 1 : 0; down += own.filter((u) => u.fallen).length / own.length; hp += own.reduce((x, u) => x + (u.fallen ? 0 : u.hp / u.maxHp), 0) / own.length;
    }
    return `승 ${(wins / n * 100).toFixed(0)}% 손실 ${(down / n * 100).toFixed(0)}% 체력 ${(hp / n * 100).toFixed(0)}%`;
  };
  OF.forEach((k, i) => { if (i % of === me) console.log(`${UNITS[k].name} ${k} | 섞은 편성 ${camp(['guardsman', 'warlord', 'pikeman', 'longbow', 'longbow', k, k, k, k, k])} | 한 병종 ${camp(Array(10).fill(k))}`); });
} else if (E.FIGHT) {
  const men = (t: string) => t.split('+').flatMap((x) => { const [k, n] = x.split('*'); return Array(Number(n ?? 1)).fill(k) as UnitKind[]; });
  for (const f of E.FIGHT.split(' ')) { const [x, y] = f.split('/'); console.log(`${Math.round(100 * Math.exp(edge(men(x), men(y))))} ${x} 대 ${y}`); }
} else if (E.VS) {
  const [me, of] = (E.PART ?? '0/1').split('/').map(Number), pairs: [UnitKind, UnitKind][] = [];
  for (const x of OF) for (const y of KINDS) if (x !== y && !pairs.some(([p, q]) => p === y && q === x)) pairs.push([x, y]);
  pairs.forEach(([x, y], i) => { if (i % of === me) console.log(x, y, edge(company(x), company(y)).toFixed(3)); });
} else for (const k of ALL) {
  const u = UNITS[k], x = formula(k);
  console.log(`${u.tier} ${u.name} ${k} | DPS ${x.dps.toFixed(1)} EHP ${x.ehp.toFixed(0)} 지수 ${x.idx.toFixed(0)}${u.melee ? ` (붙으면 ${(x.idx * Math.sqrt(Math.max(u.melee.dmg * 0.3, u.melee.dmg - 3) * 0.9 / u.melee.cooldown / x.dps)).toFixed(0)})` : ''}`);
}
