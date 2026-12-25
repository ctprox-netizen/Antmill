// 장수끼리 비교: npx tsx tools/hero-compare.ts (S=판 수). 같은 부대·같은 섬·같은 적을 장수만 바꿔 1장·2장·3장 중반 전투를 자동으로 싸운다.
// 승률, 아군(장수 제외) 전사율, 장수가 준 피해·처치, 장수 쓰러짐을 비교한다.
import { newArmy, promote } from '../src/army.ts';
import { makeIsland } from '../src/island.ts';
import { startBattle, step } from '../src/battle.ts';
import { PROMOTIONS, promoteXp, musterFor, realmsForChapter } from '../src/data.ts';
import { HERO_DEFS } from '../src/heroes.ts';
const S = Number(process.env.S ?? 12), CH = (process.env.CH ?? "1,2,3").split(",").map(Number); const rowOf = (ch: number) => ch === 1 ? 6 : 0;
const recruits = ['conscript', 'highlander', 'woodsman'] as const;
type Acc = { win: number; dead: number; total: number; dealt: number; kills: number; fell: number; n: number };
function fight(id: number, ch: number, s: number, acc: Acc) {
  const realms = realmsForChapter(ch), realm = realms[s % realms.length];
  const seed = s * 101 + ch * 7 + rowOf(ch), island = makeIsland(seed);
  const army = newArmy(id, Array.from({ length: musterFor(island.field, ch, rowOf(ch)) }, (_, i) => recruits[i % 3]) as any, seed);
  army.soldiers.forEach((x, i) => { for (let k = 0; k < (ch === 1 ? 1 : ch) && PROMOTIONS[x.kind]; k++) { const nx = PROMOTIONS[x.kind]!; x.xp = promoteXp(x.kind); promote(x, nx[(i + k) % nx.length]); } });
  army.route.chapter = ch; army.route.row = rowOf(ch); (army.route as any).realm = realm; army.island = (ch - 1) * 12 + rowOf(ch) + 1;
  const b = startBattle(island, army, seed);
  b.hunt = true;
  for (let t = 0; t < 480 && b.phase !== 'over'; t += 0.05) step(b, 0.05);
  const h = b.units.find((u) => u.hero && u.side === 'ally')!;
  const allies = b.units.filter((u) => u.side === 'ally' && u.armyId > 0 && !u.hero);
  acc.win += b.won ? 1 : 0; acc.dead += allies.filter((u) => u.fallen).length; acc.total += allies.length;
  acc.dealt += b.tally?.dealt[`h:${h.hk}`] ?? 0; acc.kills += h.kills; acc.fell += h.fallen ? 1 : 0; acc.n++;
}
const rows: string[] = [];
const ONLY = process.env.ONLY?.split(',');
for (const d of HERO_DEFS.filter((x) => !ONLY || ONLY.includes(x.name))) {
  const per = CH.map((ch) => { const a: Acc = { win: 0, dead: 0, total: 0, dealt: 0, kills: 0, fell: 0, n: 0 }; for (let s = 1; s <= S; s++) fight(d.id, ch, s, a); return a; });
  const cells = per.map((a) => `${String(Math.round(a.win / a.n * 100)).padStart(3)}% ${String(Math.round(a.dead / a.total * 100)).padStart(3)}% ${String(Math.round(a.dealt / a.n)).padStart(4)} ${(a.kills / a.n).toFixed(1).padStart(4)} ${String(Math.round(a.fell / a.n * 100)).padStart(3)}%`);
  rows.push(`${d.region ?? '공용'}\t${d.name}\t${d.kind}\t${cells.join(' | ')}`);
  console.log(rows[rows.length - 1]);
}
