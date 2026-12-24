// 교리 저울: S=6 node tools/doctrine-sim.ts. Per doctrine, a 12-strong army (N of its soldiers, the rest plain) fights the
// chapter's late battles with no doctrine, with the doctrine held, and with one boss relic instead: win rate, the fallen, hp left.
import { newArmy, joinHero, take } from '../src/army.ts';
import { makeIsland } from '../src/island.ts';
import { startBattle, step } from '../src/battle.ts';
import { UNITS, PROMOTIONS, realmsForChapter, bossRelics, type UnitKind } from '../src/data.ts';
import { DOCTRINES, DOCTRINE_LIST, type DoctrineId } from '../src/doctrine.ts';

const S = Number(process.env.S ?? 6), CH = Number(process.env.CH ?? 2), N = Number(process.env.N ?? 9), ROW = Number(process.env.ROW ?? 8);
const only = process.env.D ? process.env.D.split(',') : DOCTRINE_LIST;
const allyKinds = [...new Set(Object.entries(PROMOTIONS).flatMap(([k, v]) => [k, ...(v ?? [])]))] as UnitKind[];
const tierOf = (k: UnitKind) => UNITS[k].tier ?? 1;
function run(id: DoctrineId, mode: 'none' | 'doc' | 'relic') {
  const D = DOCTRINES[id];
  const pool = allyKinds.filter((k) => D.counts(k) && tierOf(k) === 2);
  const plain = allyKinds.filter((k) => !D.counts(k) && tierOf(k) === 2 && !UNITS[k].ranged).slice(0, 6);
  let wins = 0, dead = 0, total = 0, hp = 0;
  for (let s = 1; s <= S; s++) {
    const seed = s * 131 + CH * 7 + ROW, island = makeIsland(seed);
    const kinds = [...Array.from({ length: N }, (_, i) => pool[(i + s) % pool.length]), ...Array.from({ length: 12 - N }, (_, i) => plain[(i + s) % plain.length])];
    const army = newArmy(1, kinds as never, seed);
    army.soldiers.forEach((x, i) => { x.kind = kinds[i]; x.squad = 1 + (i % 3); });
    for (const h of [2, 3].slice(0, CH - 1)) joinHero(army, h);
    army.route.chapter = CH; army.route.row = ROW; (army.route as { realm?: string }).realm = realmsForChapter(CH)[s % realmsForChapter(CH).length];
    if (mode === 'doc') army.doctrines = [id];
    if (mode === 'relic') take(army, bossRelics(realmsForChapter(CH - 1 || 1)[s % realmsForChapter(CH - 1 || 1).length])[s % 2]);
    const b = startBattle(island, army, seed); b.hunt = true; if (process.env.DBG) console.log(army.soldiers.map(x=>x.kind).join(","), b.units.filter(u=>u.side==="ally").length, b.units.filter(u=>u.side==="enemy").length, b.doc);
    for (let t = 0; t < 480 && b.phase !== 'over'; t += 0.05) step(b, 0.05);
    if (process.env.DBG) console.log(b.phase, b.won, b.t.toFixed(0), b.units.filter(u=>u.side==="ally"&&!u.fallen).length);
    const al = b.units.filter((u) => u.side === 'ally' && u.armyId > 0);
    wins += b.won ? 1 : 0; dead += al.filter((u) => u.fallen).length; total += al.length;
    hp += al.reduce((a, u) => a + (u.fallen ? 0 : u.hp / u.maxHp), 0) / al.length;
  }
  return `승 ${String(Math.round(wins / S * 100)).padStart(3)}% 전사 ${String(Math.round(dead / total * 100)).padStart(2)}% 체력 ${String(Math.round(hp / S * 100)).padStart(2)}%`;
}
for (const id of only as DoctrineId[]) console.log(`${DOCTRINES[id].name.padEnd(6)} | 없음 ${run(id, 'none')} | 교리 ${run(id, 'doc')} | 유물 ${run(id, 'relic')}`);
