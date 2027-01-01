import test from 'node:test';
import assert from 'node:assert/strict';
import { FOE_PEOPLES, ORIGINS, PEOPLES, PLAY_BASES, PLAY_TREES, PROMOTIONS, UNITS, foeOrigin, playKind, type UnitKind } from './data.ts';
import { FOE_UNLOCK, foeBossKills, foeSlots, noteFoeBoss, openPeoples, unlockedFoes } from './unlocks.ts';
import { newArmy, nextChapter, peoplesOf } from './army.ts';
import { routePeoples } from './route.ts';

const treeOf = (k: UnitKind): UnitKind[] => [k, ...(PROMOTIONS[k] ?? []).flatMap(treeOf)];

test('적 세력 플레이어블: each foe people is a whole tree of the army\'s, at most two 4티어, no banner or horn', () => {
  for (const r of FOE_PEOPLES) {
    const o = foeOrigin(r), all = treeOf(ORIGINS[o].recruit);
    assert.equal(UNITS[ORIGINS[o].recruit].tier, 1, `${r}: its fodder is the recruit`);
    assert.ok(all.every((k) => UNITS[k].origin === o && UNITS[k].base), `${r}: every kind is a played kind of that people`);
    assert.ok(all.filter((k) => UNITS[k].tier === 4).length <= 2, `${r}: at most two 4티어`);
    assert.ok(all.includes(playKind(PLAY_TREES[r].face)) && UNITS[playKind(PLAY_TREES[r].face)].tier === 4, `${r}: its face is a 4티어`);
    assert.ok(all.every((k) => !UNITS[k].herald && !UNITS[k].flees), `${r}: no buff bearer, nobody runs`);
    for (const k of all) for (const n of PROMOTIONS[k] ?? []) assert.ok(UNITS[n].hp > UNITS[k].hp && UNITS[n].tier === UNITS[k].tier! + 1, `${r}: ${k} → ${n} is a step up`);
  }
  const shapes = new Set(FOE_PEOPLES.map((r) => JSON.stringify(Object.values(PLAY_TREES[r].up).map((l) => l!.length))));
  assert.ok(shapes.size >= 5, 'the trees are not all one shape');
  assert.equal(new Set(PLAY_BASES).size, PLAY_BASES.length);
});

test('적 세력 플레이어블: a little below the five peoples at each tier', () => {
  const avg = (ks: UnitKind[]) => ks.reduce((a, k) => a + UNITS[k].hp, 0) / ks.length;
  const base = (Object.keys(UNITS) as UnitKind[]).filter((k) => (PEOPLES as string[]).includes(UNITS[k].origin!));
  const played = PLAY_BASES.map(playKind);
  for (const t of [1, 2, 3, 4]) {
    const r = avg(played.filter((k) => UNITS[k].tier === t)) / avg(base.filter((k) => UNITS[k].tier === t));
    assert.ok(r > 0.85 && r < 0.98, `tier ${t}: ${r.toFixed(2)}`);
  }
});

test('적 세력 해금: a realm\'s boss down three times opens its people; a run draws its chapters from its five', () => {
  const m = new Map<string, string>(), store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  assert.deepEqual(unlockedFoes(store), []);
  for (let i = 0; i < FOE_UNLOCK; i++) noteFoeBoss(store, 'north', 2);
  assert.deepEqual(foeBossKills(store).north, 0, 'before 승천 3 is won a boss counts for nothing');
  for (let i = 0; i < FOE_UNLOCK; i++) noteFoeBoss(store, 'north', 3);
  noteFoeBoss(store, 'crown', 3); noteFoeBoss(store, 'dead', 5);
  assert.deepEqual(unlockedFoes(store), ['north']);
  assert.equal(foeBossKills(store).dead, 1);
  assert.deepEqual([0, 2, 3, 5, 6, 9].map(foeSlots), [0, 0, 1, 1, 2, 2], 'no foe people before 승천 3, one from it, two from 승천 6');
  const five = ['coast', 'mountain', foeOrigin('north'), foeOrigin('dead'), 'nomad'] as const;
  const army = newArmy(1, [], 77, undefined, [...five]);
  assert.deepEqual(peoplesOf(army), [...five]);
  assert.ok(routePeoples(army.route).every((o) => (five as readonly string[]).includes(o)), 'the first chapter\'s three are of the five');
  assert.deepEqual(peoplesOf(newArmy(1, [], 77)), PEOPLES, 'none chosen: the five islanders');
});

test('부족 해금: 처음엔 해안·산악·숲, 1단계를 깨면 습지, 2단계를 깨면 사막', () => {
  const three = ['coast', 'mountain', 'forest'];
  for (const none of [-1, 0]) assert.deepEqual(openPeoples(none), three); // 입문 승리는 부족을 열지 않는다
  assert.deepEqual(openPeoples(1), [...three, 'wetland']);
  for (const all of [2, 3, 9]) assert.deepEqual(openPeoples(all), [...three, 'wetland', 'nomad']);
  for (let seed = 1; seed < 40; seed++) { // three open: every chapter's road has those three and no other
    const army = newArmy(1, [], seed, undefined, openPeoples(-1));
    for (let c = 1; c <= 3; c++) { if (c > 1) nextChapter(army); assert.deepEqual([...routePeoples(army.route)].sort(), [...three].sort()); }
  }
});
