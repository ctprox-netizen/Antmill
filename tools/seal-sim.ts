// 무덤 봉인 저울: S=8 CH=1 node --import tsx tools/seal-sim.ts. The same army on the same row fights an ordinary battle
// (hunting the foe down) and a 무덤 봉인 (walking from grave to grave, fighting what stands near): win rate, the fallen, foes met, time.
import { newArmy, joinHero } from '../src/army.ts';
import { makeIsland } from '../src/island.ts';
import { toWorld } from '../src/hex.ts';
import { startBattle, step, order } from '../src/battle.ts';
import { GOAL, PROMOTIONS, realmsForChapter, type UnitKind } from '../src/data.ts';

const S = Number(process.env.S ?? 8), CH = Number(process.env.CH ?? 1), ROW = Number(process.env.ROW ?? GOAL.row);
const base: UnitKind[] = ['conscript', 'conscript', 'pikeman', 'pikeman', 'hunter', 'crossbow', 'conscript', 'pikeman', 'conscript', 'pikeman', 'hunter', 'conscript'];
const kinds = base.slice(0, Number(process.env.N ?? (CH > 1 ? 12 : 8)));
function run(seal: boolean) {
  let wins = 0, dead = 0, total = 0, foes = 0, time = 0;
  for (let s = 1; s <= S; s++) {
    const realms = realmsForChapter(CH), realm = process.env.REALM ?? realms[s % realms.length];
    const seed = s * 97 + CH * 13, island = makeIsland(seed);
    const army = newArmy(1, kinds as never, seed);
    army.soldiers.forEach((x, i) => { x.squad = 1 + (i % 2); for (let c = 1; c < CH + Number(process.env.UP ?? 0); c++) x.kind = (PROMOTIONS[x.kind]?.[(i + c) % (PROMOTIONS[x.kind]?.length ?? 1)] ?? x.kind) as UnitKind; });
    for (const h of [2, 3].slice(0, CH - 1)) joinHero(army, h);
    army.route.chapter = CH; army.route.row = ROW; (army.route as { realm?: string }).realm = realm;
    const b = startBattle(island, army, seed, false, false, seal ? 'seal' : undefined);
    if (!seal) b.hunt = true;
    for (let t = 0; t < 600 && b.phase !== 'over'; t += 0.05) {
      if (seal && Math.round(t / 0.05) % 20 === 0) { // a player's way: all to the nearest open grave, fighting on the road
        const ids = b.units.filter((u) => u.side === 'ally' && !u.fallen).map((u) => u.id);
        const open = b.island.graves.filter((_, i) => b.seals![i] < GOAL.sealTime).map(toWorld);
        const near = b.units.filter((u) => u.side === 'enemy' && !u.fallen && u.rising <= 0);
        const me = b.units.find((u) => u.side === 'ally' && !u.fallen);
        if (me && open.length) { const g = open.sort((a, c) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(c.x - me.x, c.z - me.z))[0]; order(b, ids, g, false, true); }
        else if (!open.length && near.length) b.hunt = true;
      }
      step(b, 0.05);
    }
    const al = b.units.filter((u) => u.side === 'ally' && u.armyId > 0);
    wins += b.won ? 1 : 0; dead += al.filter((u) => u.fallen).length; total += al.length;
    foes += b.units.filter((u) => u.side === 'enemy').length; time += b.t;
  }
  return `승 ${Math.round(wins / S * 100)}% 전사 ${Math.round(dead / total * 100)}% 적 ${(foes / S).toFixed(1)}명 ${Math.round(time / S)}초`;
}
console.log(`${CH}장 ${ROW + 1}번째 칸 | 일반 ${run(false)} | 봉인 ${run(true)}`);
