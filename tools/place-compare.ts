// 전투 종류별 난이도 비교: npx tsx tools/place-compare.ts (S=판 수). 같은 대표 부대(장수·승급 포함)가 1·2·3장의
// 일반 전투, 목표 전투(사냥·봉쇄·사수), 정예, 보스를 자동으로 싸운다. 보스는 실제 자리(11칸) 부대와 7칸 부대 둘 다.
import { newArmy, joinHero, promote } from '../src/army.ts';
import { makeIsland } from '../src/island.ts';
import { startBattle, step } from '../src/battle.ts';
import { PROMOTIONS, promoteXp, musterFor, REALMS, REALM_ELITES, realmsForChapter, type GoalKind } from '../src/data.ts';
const S = Number(process.env.S ?? 12);
const recruits = ['conscript', 'highlander', 'woodsman'] as const;
type Kind = 'plain' | GoalKind | 'elite' | 'boss';
function fight(ch: number, kind: Kind, armyRow: number, s: number) {
  const realms = realmsForChapter(ch), realm = realms[s % realms.length], row = kind === 'boss' ? 11 : 7;
  const seed = s * 131 + ch * 7 + row, boss = kind === 'boss', goal = kind === 'hunt' || kind === 'seal' || kind === 'hold' ? kind : undefined;
  const island = makeIsland(seed, 'coast', false, REALMS[realm].landing, undefined, boss ? realm : undefined);
  const army = newArmy(1, Array.from({ length: musterFor(island.field, ch, armyRow) }, (_, i) => recruits[i % 3]) as any, seed);
  const prog = ch === 1 ? armyRow / 11 * 2 : ch === 2 ? 2 + armyRow / 11 : 3 + armyRow / 11;
  for (const id of [2, 3].slice(0, Math.min(3, ch) - 1)) joinHero(army, id);
  const fought = (ch - 1) * 11 + armyRow;
  army.heroes.forEach((h) => { h.history = { battles: fought, kills: 0, survived: fought, falls: 0, bestIsland: 0 }; });
  army.soldiers.forEach((x, i) => { const st = Math.floor(prog + (i % 3 === 0 ? 0.5 : 0)); for (let k = 0; k < st && PROMOTIONS[x.kind]; k++) { const nx = PROMOTIONS[x.kind]!; x.xp = promoteXp(x.kind); promote(x, nx[(i + k) % nx.length]); } if (ch >= 2 && i % 2 === 0 && !PROMOTIONS[x.kind]) x.star = true; });
  army.route.chapter = ch; army.route.row = row; (army.route as any).realm = realm; army.island = (ch - 1) * 12 + row + 1;
  const elite = kind === 'elite' ? REALM_ELITES[realm][s % REALM_ELITES[realm].length] : false;
  const b = startBattle(island, army, seed, boss, elite, goal);
  b.hunt = true;
  for (let t = 0; t < 600 && b.phase !== 'over'; t += 0.05) step(b, 0.05);
  const allies = b.units.filter((u) => u.side === 'ally' && u.armyId > 0);
  return { won: b.won ? 1 : 0, dead: allies.filter((u) => u.fallen).length, total: allies.length };
}
const kinds: [string, Kind, number][] = [['일반 7칸', 'plain', 7], ['사냥 7칸', 'hunt', 7], ['봉쇄 7칸', 'seal', 7], ['사수 7칸', 'hold', 7], ['정예 7칸', 'elite', 7], ['보스 (7칸 부대)', 'boss', 7], ['보스 (11칸 부대)', 'boss', 11]];
for (const ch of (process.env.CH ?? '1,2,3').split(',').map(Number)) for (const [label, kind, ar] of kinds) {
  let w = 0, d = 0, t = 0; for (let s = 1; s <= S; s++) { const r = fight(ch, kind, ar, s); w += r.won; d += r.dead; t += r.total; }
  console.log(`${ch}장 ${label.padEnd(12)} 승률 ${String(Math.round(w / S * 100)).padStart(3)}% · 전사 ${String(Math.round(d / t * 100)).padStart(3)}%`);
}
