// 난이도 점검: node tools/difficulty-sim.ts (S=판 수, 기본 10). 대표 부대가 자동 전투(hunt)로 싸운 승률·전사율·남은 체력.
// 유물·장비·플레이어 조작이 없어 절대값보다 변경 전후 비교와 장별 곡선 확인용.
// Difficulty probe: representative armies per chapter step fight auto (hunt) battles; reports wins, losses, hp left.
import { newArmy, joinHero, promote, startPerk } from '../src/army.ts';
import type { RunPerk } from '../src/data.ts';
import { makeIsland } from '../src/island.ts';
import { startBattle, step, setAuto } from '../src/battle.ts';
import { PROMOTIONS, promoteXp, musterFor, UNITS } from '../src/data.ts';
const cases: [number, number, string][] = [[1,0,'dead'],[1,3,'dead'],[1,6,'dead'],[1,9,'dead'],[2,0,'north'],[2,5,'south'],[2,9,'west'],[3,0,'white'],[3,5,'white'],[3,9,'white']];
const recruits = ['conscript','highlander','woodsman'] as const;
const S = Number(process.env.S ?? 10);
const out: string[] = [];
for (const [ch,row,realm] of cases) {
  let wins=0, dead=0, total=0, hpLeft=0, time=0;
  for (let s=1;s<=S;s++){
    const seed = s*101 + ch*7 + row;
    const island = makeIsland(seed);
    const n = ch === 1 ? Math.min(musterFor(island.field, ch, row), 3 + Math.round(row * 0.6)) : musterFor(island.field, ch, row);
    const kinds = Array.from({length:n},(_,i)=>recruits[i%3]);
    const army = newArmy(1, kinds as any, seed);
    const perk = process.env.PERK as RunPerk | undefined; // 특전 비교: PERK=command|veterans
    if (perk === 'command') army.perk = 'command';
    if (perk === 'veterans' && ch === 1) startPerk(army, 'veterans');
    const prog = ch===1 ? row/10*2 : ch===2 ? 2+row/10 : 3;
    const heroes = Math.min(3, ch); // 장수 상한: 장마다 한 명씩
    for (const id of [2, 3].slice(0, heroes-1)) joinHero(army, id);
    const fought = (ch-1)*10 + row; // 공훈: battles fought so far
    army.heroes.forEach(h=>{ h.history = { battles: fought, kills: 0, survived: fought, falls: 0, bestIsland: 0 }; });
    army.soldiers.forEach((x,i)=>{ const steps = Math.floor(prog + (i%3===0?0.5:0)); for(let k=0;k<steps&&PROMOTIONS[x.kind];k++){const nx=PROMOTIONS[x.kind]!; x.xp=promoteXp(x.kind); promote(x,nx[(i+k)%nx.length]);} if (ch>=2 && i%2===0 && !PROMOTIONS[x.kind]) x.star = true; });
    army.route.chapter = ch; army.route.row = row; (army.route as any).realm = realm; army.island = (ch-1)*12+row+1;
    const b = startBattle(island, army, seed);
    if (process.env.AUTO) setAuto(b, b.units.filter(u=>u.side==='ally').map(u=>u.id), true, process.env.AUTO === 'line'); // 부대 AI 전부 켬
    else b.hunt = true;
    if (process.env.NOFX) for (const u of b.units) if (process.env.NOFX === '1' || u.hk === process.env.NOFX) u.hk = undefined; // 장수 효과 없이 비교
    let t=0; for (; t<480 && b.phase!=='over'; t+=0.05) step(b,0.05);
    const allies = b.units.filter(u=>u.side==='ally' && u.armyId>0);
    wins += b.won ? 1 : 0; time += t;
    dead += allies.filter(u=>u.fallen).length; total += allies.length;
    hpLeft += allies.reduce((a,u)=>a+(u.fallen?0:u.hp/u.maxHp),0)/allies.length;
  }
  out.push(`${ch}장 ${row+1}단계 ${realm.padEnd(5)} 승률 ${(wins/S*100).toFixed(0).padStart(3)}% · 전사 ${(dead/total*100).toFixed(0).padStart(2)}% · 남은체력 ${(hpLeft/S*100).toFixed(0).padStart(2)}% · ${(time/S).toFixed(0)}초`);
}
console.log(out.join('\n'));
