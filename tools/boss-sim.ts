// 보스전 점검: S=6 node tools/boss-sim.ts [realm...]. 장마다 대표 부대가 보스(마지막 칸)와 자동 전투. 승률·전사율과 보스가 쓴 기술 횟수.
import { newArmy, joinHero, promote } from '../src/army.ts';
import { makeIsland, makeContinentalBattlefield } from '../src/island.ts';
import { startBattle, step } from '../src/battle.ts';
import { PROMOTIONS, promoteXp, musterFor, ROUTE, REALMS, inlandRealm, type Realm } from '../src/data.ts';
const S = Number(process.env.S ?? 6), OFF = Number(process.env.OFF ?? 0);
const all: [Realm, number][] = [['dead', 1], ['north', 2], ['south', 2], ['west', 2], ['white', 3], ['lion', 3], ['wolf', 3]];
const pick = process.argv.slice(2);
const recruits = ['conscript', 'highlander', 'woodsman'] as const;
for (const [realm, ch] of all.filter(([r]) => !pick.length || pick.includes(r))) {
  const row = ROUTE.rows - 1;
  let wins = 0, dead = 0, total = 0, bossLeft = 0, time = 0;
  const moves = new Map<string, number>();
  for (let s = 1; s <= S; s++) {
    const seed = (s + OFF) * 131 + ch * 7;
    // 게임과 같은 보스 전장 (main.ts campaignIsland)
    const island = inlandRealm(realm) ? makeContinentalBattlefield(seed, 'coast', undefined, true, realm as any) : makeIsland(seed, 'coast', false, REALMS[realm].landing, undefined, realm as any);
    const n = musterFor(island.field, ch, row);
    const army = newArmy(1, Array.from({ length: n }, (_, i) => recruits[i % 3]) as any, seed);
    const prog = ch === 1 ? 2 : ch === 2 ? 3 : 4;
    for (const id of [2, 3].slice(0, Math.min(3, ch) - 1)) joinHero(army, id);
    const fought = ch * 10;
    army.heroes.forEach((h) => { h.history = { battles: fought, kills: 0, survived: fought, falls: 0, bestIsland: 0 }; });
    army.soldiers.forEach((x, i) => { const steps = Math.floor(prog + (i % 3 === 0 ? 0.5 : 0) - 0.5); for (let k = 0; k < steps && PROMOTIONS[x.kind]; k++) { const nx = PROMOTIONS[x.kind]!; x.xp = promoteXp(x.kind); promote(x, nx[(i + k) % nx.length]); } if (ch >= 2 && i % 2 === 0 && !PROMOTIONS[x.kind]) x.star = true; });
    army.route.chapter = ch; army.route.row = row; (army.route as any).realm = realm; army.island = ch * 12;
    const b = startBattle(island, army, seed, true);
    b.hunt = true;
    let t = 0;
    for (; t < 600 && b.phase !== 'over'; t += 0.05) { step(b, 0.05); for (const e of b.events.splice(0)) if (e.type === 'boss') moves.set(e.move, (moves.get(e.move) ?? 0) + 1); }
    const allies = b.units.filter((u) => u.side === 'ally' && u.armyId > 0);
    const boss = b.units.find((u) => u.gen);
    wins += b.won ? 1 : 0; dead += allies.filter((u) => u.fallen).length; total += allies.length; time += t;
    bossLeft += boss && !boss.fallen ? boss.hp / boss.maxHp : 0;
  }
  console.log(`${realm.padEnd(5)} ${ch}장 보스 승률 ${(wins / S * 100).toFixed(0).padStart(3)}% · 전사 ${(dead / total * 100).toFixed(0).padStart(2)}% · 보스 남은체력 ${(bossLeft / S * 100).toFixed(0).padStart(2)}% · ${(time / S).toFixed(0)}초`);
  console.log('   기술: ' + [...moves].map(([k, v]) => `${k} ${(v / S).toFixed(1)}`).join(', '));
}
