// 장수별 효과 점검: node tools/hero-sim.ts (S=판 수). 장수 한 명이 이끄는 대표 부대가 2장·3장 1단계를 자동 전투로 싸울 때, 장수 효과를 켠 전사율과 끈 전사율.
import { newArmy, promote } from '../src/army.ts';
import { makeIsland } from '../src/island.ts';
import { startBattle, step } from '../src/battle.ts';
import { PROMOTIONS, promoteXp, musterFor } from '../src/data.ts';
import { HERO_DEFS } from '../src/heroes.ts';
const S = Number(process.env.S ?? 10);
const recruits = ['conscript', 'highlander', 'woodsman'] as const;
function run(id: number, ch: number, row: number, realm: string, fxOn: boolean) {
  let dead = 0, total = 0;
  for (let s = 1; s <= S; s++) {
    const seed = s * 101 + ch * 7 + row, island = makeIsland(seed);
    const army = newArmy(id, Array.from({ length: musterFor(island.field, ch, row) }, (_, i) => recruits[i % 3]) as any, seed);
    army.soldiers.forEach((x, i) => { for (let k = 0; k < (ch === 2 ? 2 : 3) && PROMOTIONS[x.kind]; k++) { const nx = PROMOTIONS[x.kind]!; x.xp = promoteXp(x.kind); promote(x, nx[(i + k) % nx.length]); } });
    army.heroes[0].history = { battles: (ch - 1) * 10 + row, kills: 0, survived: 0, falls: 0, bestIsland: 0 };
    army.route.chapter = ch; army.route.row = row; (army.route as any).realm = realm; army.island = (ch - 1) * 12 + row + 1;
    const b = startBattle(island, army, seed);
    b.hunt = true;
    if (!fxOn) for (const u of b.units) u.hk = undefined;
    for (let t = 0; t < 480 && b.phase !== 'over'; t += 0.05) step(b, 0.05);
    const allies = b.units.filter((u) => u.side === 'ally' && u.armyId > 0);
    dead += allies.filter((u) => u.fallen).length; total += allies.length;
  }
  return Math.round(dead / total * 100);
}
const base = [run(2, 2, 0, 'north', false), run(2, 3, 0, 'white', false)];
console.log(`효과 없음: 2장 ${base[0]}% · 3장 ${base[1]}%`);
for (const d of HERO_DEFS) {
  const a = run(d.id, 2, 0, 'north', true), c = run(d.id, 3, 0, 'white', true);
  const off = [run(d.id, 2, 0, 'north', false), run(d.id, 3, 0, 'white', false)];
  console.log(`${d.name.padEnd(4)} 2장 ${off[0]}→${a}% · 3장 ${off[1]}→${c}%`);
}
