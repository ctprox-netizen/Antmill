// 난이도 곡선: CH=1|2|3 S=8 node tools/curve-sim.ts. 한 장의 일반 전투 칸마다(휴식·보스 제외) 대표 부대가 자동 전투로 싸운
// 승률·전사율·남은 체력. 2·3장은 그 장의 민족을 판마다 돌려 섞는다. 유물·장비·조작이 없어 절대값보다 곡선의 모양을 본다.
import { newArmy, joinHero, promote } from '../src/army.ts';
import { makeIsland } from '../src/island.ts';
import { startBattle, step } from '../src/battle.ts';
import { PROMOTIONS, promoteXp, musterFor, realmsForChapter, ROUTE } from '../src/data.ts';
const ch = Number(process.env.CH ?? 1), S = Number(process.env.S ?? 8);
const rows = Array.from({ length: ROUTE.rows - 1 }, (_, r) => r).filter((r) => !ROUTE.restRows.includes(r));
const recruits = ['conscript', 'highlander', 'woodsman'] as const;
const realms = realmsForChapter(ch);
for (const row of rows) {
  let wins = 0, dead = 0, total = 0, hpLeft = 0;
  for (let s = 1; s <= S; s++) {
    const seed = s * 101 + ch * 7 + row, realm = realms[s % realms.length];
    const island = makeIsland(seed);
    const n = ch === 1 ? Math.min(musterFor(island.field, ch, row), 3 + Math.round(row * 0.6)) : musterFor(island.field, ch, row);
    const army = newArmy(1, Array.from({ length: n }, (_, i) => recruits[i % 3]) as any, seed);
    const prog = ch === 1 ? row / 10 * 2 : ch === 2 ? 2 + row / 10 : 3 + row / 10; // 장 안에서도 부대는 자란다
    for (const id of [2, 3].slice(0, Math.min(3, ch) - 1)) joinHero(army, id);
    const fought = (ch - 1) * 10 + row;
    army.heroes.forEach((h) => { h.history = { battles: fought, kills: 0, survived: fought, falls: 0, bestIsland: 0 }; });
    army.soldiers.forEach((x, i) => { const steps = Math.floor(prog + (i % 3 === 0 ? 0.5 : 0)); for (let k = 0; k < steps && PROMOTIONS[x.kind]; k++) { const nx = PROMOTIONS[x.kind]!; x.xp = promoteXp(x.kind); promote(x, nx[(i + k) % nx.length]); } if (ch >= 2 && i % 2 === 0 && !PROMOTIONS[x.kind]) x.star = true; });
    army.route.chapter = ch; army.route.row = row; (army.route as any).realm = realm; army.island = (ch - 1) * 12 + row + 1;
    const b = startBattle(island, army, seed);
    b.hunt = true;
    let t = 0; for (; t < 480 && b.phase !== 'over'; t += 0.05) step(b, 0.05);
    const allies = b.units.filter((u) => u.side === 'ally' && u.armyId > 0);
    wins += b.won ? 1 : 0; dead += allies.filter((u) => u.fallen).length; total += allies.length;
    hpLeft += allies.reduce((a, u) => a + (u.fallen ? 0 : u.hp / u.maxHp), 0) / allies.length;
  }
  console.log(`${ch}장 ${String(row + 1).padStart(2)}칸 승률 ${(wins / S * 100).toFixed(0).padStart(3)}% · 전사 ${(dead / total * 100).toFixed(0).padStart(2)}% · 남은체력 ${(hpLeft / S * 100).toFixed(0).padStart(2)}%`);
}
