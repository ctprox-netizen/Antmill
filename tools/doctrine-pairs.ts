// S=40 T=spear,axe npx tsx tools/doctrine-pairs.ts — 상반 교리 비교 (docs/DOCTRINE_RULES.md 5장): for each subject, seven of its
// soldiers and three to go with them, on the same seeds: no doctrine, one way, the other. 손실 is the share incapacitated.
// CH chapter (2), ROW, TIER 1·2·3 (2), FROM first seed (1; use another range to confirm).
import { newArmy } from '../src/army.ts';
import { startBattle, step } from '../src/battle.ts';
import { makeIsland } from '../src/island.ts';
import { realmsForChapter, type UnitKind } from '../src/data.ts';
import { DOCTRINES, TARGET_LIST, pairOf, type DocTarget, type DoctrineId } from '../src/doctrine.ts';
const S = Number(process.env.S ?? 40), CH = Number(process.env.CH ?? 2), ROW = Number(process.env.ROW ?? 0), TIER = Number(process.env.TIER ?? 2), FROM = Number(process.env.FROM ?? 1);
const HOST: Record<DocTarget, [UnitKind[], UnitKind]> = {
  melee: [['axeman', 'spearman', 'forestWarrior'], 'hunter'], ranged: [['hunter', 'crossbow', 'nomadBow'], 'shieldbearer'],
  infantry: [['axeman', 'spearman', 'forestWarrior'], 'hunter'], archer: [['hunter', 'crossbow'], 'shieldbearer'], cavalry: [['lancer'], 'shieldbearer'],
  sword: [['swordsman', 'forestWarrior'], 'hunter'], spear: [['spearman', 'pikeman'], 'hunter'], axe: [['axeman'], 'hunter'], mace: [['marshMace'], 'hunter'], great: [['greatsword', 'warlord'], 'hunter'],
  bow: [['hunter', 'nomadBow'], 'shieldbearer'], xbow: [['crossbow'], 'shieldbearer'], throw: [['nomadJavelin', 'slinger'], 'shieldbearer'], mount: [['lancer'], 'shieldbearer'], shield: [['swordsman', 'shieldbearer'], 'hunter'],
};
const run = (t: DocTarget, d: DoctrineId | null) => {
  let wins = 0, down = 0, sent = 0, hp = 0, time = 0, told = 0;
  for (let i = FROM; i < FROM + S; i++) {
    const seed = 131 * i + 18, [own, mate] = HOST[t], list = Array.from({ length: 10 }, (_, j) => j < 7 ? own[j % own.length] : mate);
    const army = newArmy(1, list as never, seed), realms = realmsForChapter(CH);
    army.developerMode = true; army.route.chapter = CH; army.route.row = ROW; army.route.realm = realms[i % realms.length];
    army.soldiers.forEach((s, j) => { s.kind = list[j]; s.squad = 1 + (j % 2); });
    if (d) { army.docSet = [d]; army.devDocTier = { [d]: TIER }; }
    const b = startBattle(makeIsland(seed), army, seed); b.hunt = true;
    for (let k = 0; k < 300 && b.phase !== 'over'; k += 0.05) step(b, 0.05);
    if (b.won) wins++;
    time += b.t;
    for (const u of b.units) if (u.side === 'ally' && !u.hero && u.armyId > 0) { sent++; if (u.fallen) down++; else hp += u.hp / u.maxHp; if (d) told += u.docEvents?.[d] ?? 0; }
  }
  return { win: Math.round(wins / S * 100), loss: Math.round(down / sent * 100), hp: Math.round(hp / sent * 100), t: Math.round(time / S), told: Math.round(told / S) };
};
const say = (r: ReturnType<typeof run>) => `승 ${r.win}% 손실 ${r.loss}% 체력 ${r.hp}% ${r.t}초`;
for (const t of (process.env.T?.split(',') as DocTarget[] | undefined) ?? TARGET_LIST) {
  const [a, b] = pairOf(t);
  const none = run(t, null), one = run(t, a), two = run(t, b);
  console.log(`${t} | 없음 ${say(none)} | ${DOCTRINES[a].name} ${say(one)} 발동 ${one.told} | ${DOCTRINES[b].name} ${say(two)} 발동 ${two.told}`);
}
