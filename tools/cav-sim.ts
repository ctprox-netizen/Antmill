// 창기병 저울: S=10 npx tsx tools/cav-sim.ts. The same armies fight with the old and the new lancer numbers: wins, the fallen, the riders' blows, charges and damage.
import { newArmy, joinHero } from '../src/army.ts';
import { makeIsland } from '../src/island.ts';
import { startBattle, step } from '../src/battle.ts';
import { UNITS, realmsForChapter, type UnitKind } from '../src/data.ts';
const S = Number(process.env.S ?? 10);
const OLD = { lancer: [13, 1.4], knight: [17, 1.4] }, NEW = { lancer: [18, 1.95], knight: [24, 2.0] };
function set(v: typeof OLD) { for (const [k, [d, c]] of Object.entries(v)) { (UNITS as any)[k].dmg = d; (UNITS as any)[k].cooldown = c; } }
function run(CH: number, ROW: number, kinds: UnitKind[], boss = false) {
  let wins = 0, dead = 0, total = 0, time = 0, cavDmg = 0, chargeHits = 0, hits = 0;
  for (let s = 1; s <= S; s++) {
    const realms = realmsForChapter(CH), realm = realms[s % realms.length];
    const seed = s * 131 + CH * 7, island = makeIsland(seed);
    const army = newArmy(1, kinds as never, seed);
    for (const h of [2, 3].slice(0, CH - 1)) joinHero(army, h);
    army.route.chapter = CH; army.route.row = ROW; (army.route as any).realm = realm;
    const b = startBattle(island, army, seed, boss, false);
    b.hunt = true;
    const cav = new Set(b.units.filter((u) => u.side === 'ally' && (u.kind === 'lancer' || u.kind === 'knight')).map((u) => u.id));
    for (let t = 0; t < 600 && b.phase !== 'over'; t += 0.05) {
      step(b, 0.05);
      for (const e of b.events as any[]) {
        if (e.type === 'attack' && cav.has(e.id)) { hits++; if (e.charge) chargeHits++; }
        if (e.type === 'hit' && cav.has(e.by)) cavDmg += e.dmg ?? 0;
      }
      b.events.length = 0;
    }
    const al = b.units.filter((u) => u.side === 'ally' && u.armyId > 0);
    wins += b.won ? 1 : 0; dead += al.filter((u) => u.fallen).length; total += al.length; time += b.t;
  }
  return `승 ${Math.round(wins / S * 100)}% 전사 ${Math.round(dead / total * 100)}% ${Math.round(time / S)}초 | 기병 타격 ${(hits / S).toFixed(1)}회(돌격 ${(chargeHits / S).toFixed(1)}) 피해 ${Math.round(cavDmg / S)}`;
}
const inf = (n: number): UnitKind[] => ['pikeman','swordsman','crossbow','pikeman','hunter','swordsman','crossbow','pikeman'].slice(0, n) as UnitKind[];
const cases: [string, number, number, UnitKind[], boolean][] = [
  ['1장 5칸 창기병3+보병5', 1, 4, ['lancer','lancer','lancer', ...inf(5)], false],
  ['1장 5칸 중기병3+보병5', 1, 4, ['knight','knight','knight', ...inf(5)], false],
  ['1장 5칸 기병6+보병2', 1, 4, ['lancer','lancer','lancer','knight','knight','knight', ...inf(2)], false],
  ['1장 보스 창기병3+보병6', 1, 9, ['lancer','lancer','lancer', ...inf(6)], true],
  ['2장 3칸 기병4+보병8', 2, 2, ['lancer','lancer','knight','knight', ...inf(8)], false],
];
for (const [name, ch, row, k, boss] of cases) {
  set(OLD); const a = run(ch, row, k, boss); set(NEW); const c = run(ch, row, k, boss);
  console.log(`${name}\n  기존: ${a}\n  변경: ${c}`);
}
