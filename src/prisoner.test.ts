import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, settle, fixEquipment, asSoldierKind, hasRoom, type Army, type BattleResult } from './army.ts';
import { startBattle, step, result, hurt } from './battle.ts';
import { makeIsland } from './island.ts';
import { PRISONER, UNITS, type UnitKind } from './data.ts';

// 포로 부대 정리 (0.312.0): the 포로 부대 is gone; 포로 징집 (a relic now, or an old save's perk) takes a foe as a soldier
const won = (felled: BattleResult['felled']): BattleResult => ({ won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [], fallenHeroes: [], felled });
const many = (n: number, kind: UnitKind = 'skeleton') => Array.from({ length: n }, () => ({ kind, tier: 1 }));
const taker = (seed = 7): Army => { const a = newArmy(1, ['conscript'], seed); a.relics = ['prisoners']; return a; };

test('a captured foe serves as its played-side kind; a foe with none is not taken', () => {
  assert.equal(asSoldierKind('skeleton'), 'p_skeleton');
  assert.equal(asSoldierKind('raider'), 'p_raider');
  assert.equal(asSoldierKind('conscript'), 'conscript', 'one of our own kinds serves as it is');
  assert.equal(asSoldierKind('varkan'), undefined, 'a boss is never taken');
});

test('without 포로 징집 no one is taken; with it one at most a won fight, as a soldier waiting at camp', () => {
  const plain = newArmy(1, ['conscript'], 7), n0 = plain.soldiers.length;
  settle(plain, won(many(500)), false);
  assert.equal(plain.soldiers.length, n0);
  const a = taker(), n1 = a.soldiers.length;
  const rep = settle(a, won(many(500)), false);
  assert.equal(a.soldiers.length, n1 + PRISONER.perBattle);
  assert.deepEqual(rep.captured, ['p_skeleton']);
  const s = a.soldiers.at(-1)!;
  assert.equal(s.kind, 'p_skeleton'); assert.equal(s.squad, 0); assert.ok(UNITS[s.kind]);
  assert.equal(a.prisoners, undefined, 'no 포로 부대');
  const old = newArmy(1, ['conscript'], 7); old.perk = 'prisoners'; const n2 = old.soldiers.length; // an old save's perk works the same
  settle(old, won(many(500)), false);
  assert.equal(old.soldiers.length, n2 + 1);
  let n = 0;
  for (let seed = 1; seed <= 200; seed++) { const b = taker(seed), k = b.soldiers.length; settle(b, won(many(25)), false); n += b.soldiers.length - k; }
  assert.ok(n > 40 && n < 130, `about two fights in five with a full field: ${n} of 200`);
});

test('a lost fight takes no one, nor a full army', () => {
  const a = taker(), n = a.soldiers.length;
  settle(a, { ...won(many(500)), won: false }, false);
  assert.equal(a.soldiers.length, n);
  const full = taker();
  while (hasRoom(full)) full.soldiers.push({ id: full.nextId++, kind: 'conscript', xp: 0 });
  const k = full.soldiers.length;
  settle(full, won(many(500)), false);
  assert.equal(full.soldiers.length, k);
});

test('only foes of the scouted host count as felled: a summoned one, a general and a captain do not', () => {
  const a = taker();
  const b = startBattle(makeIsland(3), a, 3);
  assert.deepEqual(b.felled, []);
  b.nextWave = 0; step(b, 0.05); step(b, 0.05); // the first wave rises
  const foes = b.units.filter((u) => u.side === 'enemy');
  const me = b.units.find((u) => u.side === 'ally')!;
  foes[0].summoned = true;
  for (const o of foes) { o.rising = 0; hurt(b, o, o.hp + 1, me, false, true); }
  assert.equal(b.felled!.length, foes.length - 1);
  assert.equal(result(b).felled!.length, foes.length - 1);
  assert.equal(startBattle(makeIsland(3), newArmy(1, ['conscript'], 7), 3).felled, undefined, 'not kept without 포로 징집');
});

test('an old save\'s 포로 부대 joins as soldiers, waiting at camp, keeping their names and records', () => {
  const a = newArmy(1, ['conscript'], 7); a.perk = 'prisoners';
  a.prisoners = [
    { id: 900, kind: 'raider', tier: 1, xp: 30, squad: 1, name: '붉은수염', history: { battles: 3, kills: 5, survived: 3, falls: 0, bestIsland: 2 } },
    { id: 901, kind: 'crownShield' as UnitKind, tier: 1, xp: 0, squad: 0 },
    { id: 902, kind: 'varkan', tier: 3, xp: 0, squad: 1 },
  ];
  const n = a.soldiers.length;
  fixEquipment(a);
  assert.equal(a.prisoners, undefined);
  const s = a.soldiers.find((x) => x.id === 900)!;
  assert.equal(s.kind, 'p_raider'); assert.equal(s.squad, 0); assert.equal(s.name, '붉은수염'); assert.equal(s.xp, 30); assert.equal(s.history!.kills, 5);
  assert.equal((s as { tier?: number }).tier, undefined);
  assert.ok(!a.soldiers.some((x) => x.id === 902), 'one with no kind to serve as is let go');
  assert.equal(a.soldiers.length, n + (UNITS['crownShield' as UnitKind] && asSoldierKind('crownShield' as UnitKind) ? 2 : 1));
});
