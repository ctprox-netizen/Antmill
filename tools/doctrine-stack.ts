// 교리 중첩 확인: node tools/doctrine-stack.ts. 9 shield-bearers of the mountain (방패벽 and 산의 피 both count them) and three spears:
// what each soldier carries, then the late fights with neither, either one alone, and both.
import { newArmy, joinHero } from '../src/army.ts';
import { makeIsland } from '../src/island.ts';
import { startBattle, step } from '../src/battle.ts';
import { realmsForChapter, type UnitKind } from '../src/data.ts';
import type { DoctrineId } from '../src/doctrine.ts';

const S = Number(process.env.S ?? 8), CH = 2, ROW = 3;
const kinds = [...Array(9).fill('shieldbearer'), 'spearman', 'spearman', 'spearman'] as UnitKind[];
function army(seed: number, docs: DoctrineId[]) {
  const a = newArmy(1, kinds as never, seed);
  a.soldiers.forEach((x, i) => { x.kind = kinds[i]; x.squad = 1 + (i % 3); });
  joinHero(a, 2);
  a.route.chapter = CH; a.route.row = ROW; (a.route as { realm?: string }).realm = realmsForChapter(CH)[seed % 2];
  a.doctrines = docs; return a;
}
const b0 = startBattle(makeIsland(5), army(5, ['shieldWall', 'mountainBlood']), 5);
const u = b0.units.find((x) => x.kind === 'shieldbearer')!, plain = startBattle(makeIsland(5), army(5, []), 5).units.find((x) => x.kind === 'shieldbearer')!;
console.log('교리', JSON.stringify(b0.docs));
console.log('방패병 효과', JSON.stringify(u.docFx), `체력 ${plain.maxHp.toFixed(0)} → ${u.maxHp.toFixed(0)}`);
console.log('창병 효과', JSON.stringify(b0.units.find((x) => x.kind === 'spearman')!.docFx ?? null));
for (const docs of [[], ['shieldWall'], ['mountainBlood'], ['shieldWall', 'mountainBlood']] as DoctrineId[][]) {
  let wins = 0, dead = 0, total = 0, hp = 0;
  for (let s = 1; s <= S; s++) {
    const seed = s * 131 + 17, b = startBattle(makeIsland(seed), army(seed, docs), seed); b.hunt = true;
    for (let t = 0; t < 480 && b.phase !== 'over'; t += 0.05) step(b, 0.05);
    const al = b.units.filter((x) => x.side === 'ally' && x.armyId > 0);
    wins += b.won ? 1 : 0; dead += al.filter((x) => x.fallen).length; total += al.length;
    hp += al.reduce((a, x) => a + (x.fallen ? 0 : x.hp / x.maxHp), 0) / al.length;
  }
  console.log(`${(docs.join('+') || '없음').padEnd(26)} 승 ${Math.round(wins / S * 100)}% 전사 ${Math.round(dead / total * 100)}% 체력 ${Math.round(hp / S * 100)}%`);
}
