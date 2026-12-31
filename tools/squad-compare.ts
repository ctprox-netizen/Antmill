// S=24 npx tsx tools/squad-compare.ts — 교리 기준 비교: per chapter, one trade / two trades / mixed hosts of the same size and
// tier on identical seeds, the doctrines off, on, and one of them awakened. Fallen means incapacitated.
import { newArmy } from '../src/army.ts';
import { startBattle, step } from '../src/battle.ts';
import { makeIsland } from '../src/island.ts';
import { realmsForChapter, capsAt, type UnitKind } from '../src/data.ts';
import { DOCTRINE, DOCTRINE_TEST, DOCTRINE_LIST, roleOf, type DoctrineId } from '../src/doctrine.ts';
const S = Number(process.env.S ?? 24), ROW = Number(process.env.ROW ?? 4);
// AT=3,5,8 tries other step counts for the trades (부족 stay)
if (process.env.AT) process.env.AT.split(',').forEach((n, i) => { (DOCTRINE.at as unknown as number[])[i] = Number(n); });
const P: UnitKind = 'pikeman', H: UnitKind = 'hunter', B: UnitKind = 'shieldbearer';
const hosts: [string, UnitKind[], DoctrineId][] = [
  ['창', [P], 'spearForest'], ['궁', [H], 'arrowRain'], ['창+궁', [P, H], 'spearForest'], ['방패+궁', [B, H], 'arrowRain'],
  ['혼성', [P, H, B, 'axeman', 'marshMace', 'nomadJavelin'], 'unionBanner'], ['소수', [P], 'fewElite'],
];
const only = process.env.H?.split(','), chapters = (process.env.CH ?? '1,2,3').split(',').map(Number);
for (const ch of chapters) for (const [name, kinds, wake] of hosts) if (!only || only.includes(name)) for (const mode of ['끔', '켬', '각성']) {
  const cap = capsAt(ch, ROW).muster, n = name === '소수' ? cap - 4 : cap, docs = new Set<string>();
  let wins = 0, fallen = 0, hp = 0, time = 0, sent = 0;
  for (let i = 1; i <= S; i++) {
    const seed = 131 * i + 18, list = Array.from({ length: n }, (_, j) => kinds[j % kinds.length]);
    const army = newArmy(1, list as never, seed);
    army.route.chapter = ch; army.route.row = ROW;
    const realms = realmsForChapter(ch); army.route.realm = realms[(i - 1) % realms.length];
    army.soldiers.forEach((s, j) => { s.kind = list[j]; s.squad = 1 + (j % 2); }); // every squad mixed alike
    army.docSet = DOCTRINE_LIST.filter((d) => !(d === 'fewElite' && name !== '소수') && !(d === 'unionBanner' && name !== '혼성'));
    if (mode === '각성') army.doctrines = [wake];
    DOCTRINE_TEST.off = mode === '끔';
    const b = startBattle(makeIsland(seed), army, seed); b.hunt = true;
    for (let t = 0; t < 480 && b.phase !== 'over'; t += .05) step(b, .05);
    b.docs?.forEach((d) => docs.add(`${d.id}${d.tier}`));
    if (b.won) wins++;
    time += b.t;
    for (const u of b.units) if (u.side === 'ally' && !u.hero && u.armyId > 0) { sent++; if (u.fallen) fallen++; else hp += u.hp / u.maxHp; }
  }
  console.log(`${ch}장 ${name} ${mode} | ${sent / S}명 | 승 ${Math.round(wins / S * 100)}% | 손실 ${Math.round(fallen / sent * 100)}% | 체력 ${Math.round(hp / sent * 100)}% | ${Math.round(time / S)}초 | ${[...docs].join(' ')} | ${kinds.map((k) => roleOf(k)).join('/')}`);
}
