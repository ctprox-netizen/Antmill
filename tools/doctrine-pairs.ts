// S=40 T=spear,axe npx tsx tools/doctrine-pairs.ts — 상반 교리 비교 (docs/DOCTRINE_RULES.md 5장): for each subject, seven of its
// soldiers and three to go with them, on the same seeds: no doctrine, one way, the other.
// ARMY=pikeman,hunter … — instead, ten of that kind (or ARMY=a:6+b:4) with every doctrine that counts it on at once, each mix of ways.
// 손실 is the share incapacitated; ± its difference from no doctrine on the same seeds, with one standard error.
// CH chapter (2), ROW (0), TIER 1·2·3 (2), FROM first seed (1; use another range to confirm), REALM the foe (else the chapter's in turn).
import { newArmy } from '../src/army.ts';
import { startBattle, step } from '../src/battle.ts';
import { makeIsland } from '../src/island.ts';
import { realmsForChapter, type Realm, type UnitKind } from '../src/data.ts';
import { DOCTRINES, TARGET_LIST, pairOf, targetsOf, type DocTarget, type DoctrineId } from '../src/doctrine.ts';
const S = Number(process.env.S ?? 40), CH = Number(process.env.CH ?? 2), ROW = Number(process.env.ROW ?? 0), TIER = Number(process.env.TIER ?? 2), FROM = Number(process.env.FROM ?? 1);
const REALM = process.env.REALM as Realm | undefined;
const HOST: Record<DocTarget, [UnitKind[], UnitKind]> = {
  melee: [['axeman', 'spearman', 'forestWarrior'], 'hunter'], ranged: [['hunter', 'crossbow', 'nomadBow'], 'shieldbearer'],
  infantry: [['axeman', 'spearman', 'forestWarrior'], 'hunter'], archer: [['hunter', 'crossbow'], 'shieldbearer'], cavalry: [['lancer'], 'shieldbearer'],
  sword: [['swordsman', 'forestWarrior'], 'hunter'], spear: [['spearman', 'pikeman'], 'hunter'], axe: [['axeman'], 'hunter'], mace: [['marshMace'], 'hunter'], great: [['greatsword', 'warlord'], 'hunter'],
  bow: [['hunter', 'nomadBow'], 'shieldbearer'], xbow: [['crossbow'], 'shieldbearer'], throw: [['nomadJavelin', 'slinger'], 'shieldbearer'], mount: [['lancer'], 'shieldbearer'], shield: [['swordsman', 'shieldbearer'], 'hunter'],
};
const run = (list: UnitKind[], docs: DoctrineId[]) => {
  let wins = 0, hp = 0, time = 0;
  const loss: number[] = [], told = new Map<DoctrineId, number>();
  for (let i = FROM; i < FROM + S; i++) {
    const seed = 131 * i + 18, army = newArmy(1, list as never, seed), realms = realmsForChapter(CH);
    army.developerMode = true; army.route.chapter = CH; army.route.row = ROW; army.route.realm = REALM ?? realms[i % realms.length];
    army.soldiers.forEach((s, j) => { s.kind = list[j]; s.squad = 1 + (j % 2); });
    army.docSet = docs; army.devDocTier = Object.fromEntries(docs.map((d) => [d, TIER]));
    const b = startBattle(makeIsland(seed), army, seed); b.hunt = true;
    for (let k = 0; k < 300 && b.phase !== 'over'; k += 0.05) step(b, 0.05);
    if (b.won) wins++;
    time += b.t;
    const own = b.units.filter((u) => u.side === 'ally' && !u.hero && u.armyId > 0);
    loss.push(own.filter((u) => u.fallen).length / own.length * 100);
    hp += own.reduce((n, u) => n + (u.fallen ? 0 : u.hp / u.maxHp), 0) / own.length;
    for (const d of docs) told.set(d, (told.get(d) ?? 0) + own.reduce((n, u) => n + (u.docEvents?.[d] ?? 0), 0));
  }
  return { win: wins / S * 100, loss, hp: hp / S * 100, t: time / S, told: docs.map((d) => Math.round((told.get(d) ?? 0) / S)) };
};
type Run = ReturnType<typeof run>;
const mean = (l: number[]) => l.reduce((a, x) => a + x, 0) / l.length;
/** The loss against another run's on the same seeds: the mean difference and its standard error. */
const against = (r: Run, o: Run) => { const d = r.loss.map((x, i) => x - o.loss[i]), m = mean(d), se = Math.sqrt(mean(d.map((x) => (x - m) ** 2)) / (S - 1)); return `${m > 0 ? '+' : ''}${m.toFixed(0)}±${se.toFixed(0)}`; };
const say = (r: Run, o?: Run) => `승 ${r.win.toFixed(0)}% 손실 ${mean(r.loss).toFixed(0)}%${o ? ` (${against(r, o)})` : ''} 체력 ${r.hp.toFixed(0)}% ${r.t.toFixed(0)}초${o ? ` 발동 ${r.told.join('·')}` : ''}`;
if (process.env.ARMY) for (const spec of process.env.ARMY.split(',')) {
  const list = spec.includes(':') ? spec.split('+').flatMap((p) => { const [k, n] = p.split(':'); return Array(Number(n)).fill(k) as UnitKind[]; }) : Array(10).fill(spec) as UnitKind[];
  const targets = TARGET_LIST.filter((t) => list.filter((k) => targetsOf(k).includes(t)).length >= 3);
  const none = run(list, []);
  console.log(`${spec} | 없음 ${say(none)}`);
  for (let m = 0; m < 2 ** targets.length; m++) { const docs = targets.map((t, i) => pairOf(t)[(m >> i) & 1]); console.log(`${spec} | ${docs.map((d) => DOCTRINES[d].name).join('+')} ${say(run(list, docs), none)}`); }
} else for (const t of (process.env.T?.split(',') as DocTarget[] | undefined) ?? TARGET_LIST) {
  const [own, mate] = HOST[t], list = Array.from({ length: 10 }, (_, j) => j < 7 ? own[j % own.length] : mate), [a, b] = pairOf(t);
  const none = run(list, []), one = run(list, [a]), two = run(list, [b]);
  console.log(`${t} | 없음 ${say(none)} | ${DOCTRINES[a].name} ${say(one, none)} | ${DOCTRINES[b].name} ${say(two, none)} | 짝 차이 ${against(one, two)}`);
}
