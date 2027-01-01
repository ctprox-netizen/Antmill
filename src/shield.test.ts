import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { UNITS, SHIELD, shieldSize, shieldHp, shieldMelee, type UnitKind } from './data.ts';
import { newArmy } from './army.ts';
import { HERO_DEFS } from './heroes.ts';
import { startBattle, addUnitAt, hurt, kitOf, type Battle, type Unit } from './battle.ts';
import { makeIsland } from './island.ts';

const field = (kind: UnitKind, foe: UnitKind) => {
  const b: Battle = startBattle(makeIsland(3), newArmy(HERO_DEFS[0].id, ['conscript'], 3), 3);
  const c = b.units[0], me = addUnitAt(b, 'ally', kind, c.x, c.z), by = addUnitAt(b, 'enemy', foe, c.x, c.z);
  b.units = [me, by]; me.hp = me.maxHp = by.hp = by.maxHp = 1e5; me.facing = 0; me.shieldHp = me.shieldMax = 1e4;
  const at = (x: number, z: number) => { by.x = me.x + x; by.z = me.z + z; };
  return { b, me, by, at };
};
const worn = (u: Unit) => u.shieldMax! - u.shieldHp!;

test('방패 크기: 그림에 보이는 방패와 성능이 같다', () => {
  const src = readFileSync(new URL('./figure.ts', import.meta.url), 'utf8');
  for (const k of Object.keys(UNITS) as UnitKind[]) {
    const z = shieldSize(k); if (!z) { assert.equal(shieldHp(k), 0); continue; }
    assert.ok(shieldHp(k) > 0 && shieldMelee(k) < 1, k);
    const look = src.match(new RegExp(`\\n  ${k.replace(/^p_/, '')}: \\{[^\\n]*`))?.[0].match(/shield: ?'(\w+)'/)?.[1];
    assert.ok(look, `${k}: 그림에 방패가 없다`); assert.equal(z, look === 'buckler' ? 'small' : look === 'tower' ? 'big' : 'mid', `${k}: ${look}`);
  }
});

test('방패 체력: 막은 만큼만 닳고, 뒤에서 맞으면 닳지 않는다', () => {
  for (const ranged of [false, true]) {
    const { b, me, by, at } = field('swordsman', 'banditThug');
    const hit = (x: number, z: number) => { at(x, z); const h = me.hp, s = me.shieldHp!; hurt(b, me, 40, by, ranged); return [h - me.hp, s - me.shieldHp!]; };
    const [front, kept] = hit(0, 1), [, side] = hit(1, 0), [, rear] = hit(0, -1);
    const mul = ranged ? UNITS.swordsman.shield! : shieldMelee('swordsman');
    assert.ok(Math.abs(kept / (kept + front) - (1 - mul)) < 0.02, `${ranged}: 막은 양 ${kept}, 맞은 양 ${front}`);
    assert.ok(side > 0 && side < kept); assert.equal(rear, 0);
  }
});

test('방패 체력: 다 닳으면 마지막 한 방까지 막고 깨지며, 그 뒤로는 막지 못한다', () => {
  const { b, me, by, at } = field('swordsman', 'banditThug'); at(0, 1);
  me.shieldHp = 1;
  const a = me.hp; hurt(b, me, 40, by, false); const first = a - me.hp;
  assert.ok(me.shattered && me.stun >= SHIELD.stagger); assert.equal(kitOf(me).shield, undefined);
  assert.equal(b.events.filter((e) => e.type === 'shatter').length, 1);
  const c = me.hp; hurt(b, me, 40, by, false); assert.ok(c - me.hp > first * 1.1);
  assert.equal(b.events.filter((e) => e.type === 'shatter').length, 1, '한 번만');
});

test('방패 체력: 도끼는 더 빨리 깎고, 보스의 방패는 닳지 않는다', () => {
  const plain = field('swordsman', 'banditThug'), axe = field('swordsman', 'banditAxe');
  for (const f of [plain, axe]) { f.at(0, 1); hurt(f.b, f.me, 40, f.by, false); }
  assert.ok(Math.abs(worn(axe.me) / worn(plain.me) - UNITS.banditAxe.shieldBreak!) < 1e-6);
  assert.equal(axe.me.hp, plain.me.hp, '든 사람에게는 더 아프지 않다');
  const g = field('swordsman', 'banditThug'); g.at(0, 1); (g.me as { gen?: unknown }).gen = {}; hurt(g.b, g.me, 40, g.by, false);
  assert.equal(worn(g.me), 0);
});

test('땅에 세운 방패: 더 막은 만큼 더 닳고, 깨지면 더는 세우지 못한다', () => {
  const shot = (k: UnitKind, up: boolean) => {
    const { b, me, by, at } = field(k, 'banditThug'); at(0, 1); b.t = 50; me.eva = 0; me.movedAt = up ? 0 : b.t; me.planted = up && !!UNITS[k].pavise;
    const h = me.hp; hurt(b, me, 40, by, true); return { b, me, by, took: h - me.hp, worn: worn(me) };
  };
  for (const k of ['marshTowerShield', 'alpineRetainer', 'alpineHalberd', 'alpineGuard'] as const) {
    const down = shot(k, false), up = shot(k, true);
    assert.ok(up.took < down.took && up.worn > down.worn, k);
    up.me.shieldHp = 1; hurt(up.b, up.me, 40, up.by, true);
    assert.ok(up.me.shattered && !up.me.planted && kitOf(up.me).bigWall === undefined && kitOf(up.me).pavise === undefined, k);
    const h = up.me.hp; hurt(up.b, up.me, 40, up.by, true); assert.ok(h - up.me.hp > up.took * 1.5, `${k}: 깨진 뒤`);
  }
});

test('땅에 세운 방패: 곁의 아군을 가려 준 만큼도 닳고, 깨지면 가려 주지 못한다', () => {
  for (const k of ['marshTowerShield', 'alpineGuard'] as const) {
    const { b, me, by, at } = field(k, 'banditThug'); at(0, 4); b.t = 50; me.movedAt = 0; me.planted = !!UNITS[k].pavise;
    const pal = addUnitAt(b, 'ally', 'hunter', me.x, me.z - 1); pal.hp = pal.maxHp = 1e5;
    const shot = () => { const h = pal.hp; hurt(b, pal, 40, by, true); return h - pal.hp; };
    const lee = shot(); assert.ok(worn(me) > 0, k);
    me.shieldHp = 0.1; shot(); assert.ok(me.shattered, k); assert.ok(shot() > lee * 1.3, k);
  }
});
