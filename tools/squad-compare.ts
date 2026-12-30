// S=12 node tools/squad-compare.ts — matched rosters, one awakening, identical seeds. Fallen means incapacitated.
import { newArmy } from '../src/army.ts';
import { startBattle, step } from '../src/battle.ts';
import { makeIsland } from '../src/island.ts';
import { realmsForChapter, type UnitKind } from '../src/data.ts';
import { roleOf } from '../src/doctrine.ts';
const count = Number(process.env.S ?? 12);
const pairs: UnitKind[][] = [['pikeman','hunter'], ['shieldbearer','pikeman'], ['shieldbearer','hunter']];
for (const [a,c] of pairs) for (const mixed of [false,true]) {
  let wins = 0, fallen = 0, rear = 0, elapsed = 0, timeout = 0, awakened = 0;
  for (let i = 1; i <= count; i++) {
    const seed = 131*i + 18, kinds = Array.from({length:12}, (_,j) => j < 6 ? a : c);
    const army = newArmy(1,kinds,seed);
    army.soldiers.forEach((s,j) => { s.kind = kinds[j]; s.squad = 1 + (mixed ? j%2 : Number(j>=6)); });
    army.route.chapter = 2; army.route.row = 4;
    const realms = realmsForChapter(2);
    army.route.realm = realms[(i-1)%realms.length];
    army.docSet = ['spearForest','shieldWall','arrowRain'];
    army.doctrines = [roleOf(a) === 'spear' ? 'spearForest' : 'shieldWall'];
    const b = startBattle(makeIsland(seed),army,seed);
    b.hunt = true;
    for (let t = 0; t < 480 && b.phase !== 'over'; t += .05) step(b,.05);
    if (b.phase !== 'over') timeout++;
    if (b.docs?.some(d => d.tier===3)) awakened++;
    if (b.won) wins++;
    elapsed += b.t;
    for (const u of b.units) if (u.side==='ally' && !u.hero && u.fallen) {
      fallen++; if (roleOf(u.kind)==='bow') rear++;
    }
  }
  console.log({a,c,mixed,count,wins,fallen,rear,awakened,timeout,seconds:Math.round(elapsed/count)});
}
