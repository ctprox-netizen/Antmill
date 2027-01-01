import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { UNITS, SHIELD, shieldSize, shieldHp, shieldMelee, type UnitKind, PEOPLES, counterOf } from './data.ts';
import { newArmy } from './army.ts';
import { HERO_DEFS } from './heroes.ts';
import { startBattle, addUnitAt, hitChance, hurt, kitOf, type Battle, type Unit } from './battle.ts';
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

test('땅에 세운 방패: 앞은 전부, 옆은 절반만 막고 뒤는 막지 못한다. 등에 멘 파비스는 아무것도 막지 못한다', () => {
  const blow = (k: UnitKind, x: number, z: number, ranged: boolean, up: boolean) => {
    const { b, me, by, at } = field(k, 'banditThug'); at(x, z); b.t = 50; me.eva = 0; me.movedAt = up ? 0 : b.t; me.planted = up && !!UNITS[k].pavise;
    const h = me.hp; hurt(b, me, 40, by, ranged); return { took: h - me.hp, worn: worn(me) };
  };
  for (const k of ['marshTowerShield', 'alpineRetainer', 'alpineHalberd', 'alpineGuard'] as const) {
    const [front, side, rear] = [[0, 1], [1, 0], [0, -1]].map(([x, z]) => blow(k, x, z, true, true));
    assert.ok(front.took < side.took && side.took < rear.took && front.worn > side.worn && rear.worn === 0, k);
    assert.ok(Math.abs(rear.took - blow(k, 0, -1, true, false).took) < 1e-6, `${k}: 뒤에서는 세우지 않은 것과 같다`);
  }
  for (const k of ['alpineRetainer', 'alpineHalberd', 'alpineGuard'] as const) {
    assert.equal(blow(k, 0, 1, false, false).worn, 0, `${k}: 메고 있으면`); assert.ok(blow(k, 0, 1, false, true).worn > 0, `${k}: 세우면`);
  }
});

test('모의 전투: 두 편이 같은 수치로 싸운다', () => {
  const b = startBattle(makeIsland(3), newArmy(HERO_DEFS[0].id, ['conscript'], 3), 3), c = b.units[0];
  const pair = () => (['ally', 'enemy'] as const).map((s) => addUnitAt(b, s, 'swordsman', c.x, c.z));
  const [a0, e0] = pair(); assert.ok(e0.maxHp < a0.maxHp, '1장 적은 약하다');
  b.even = true; const [a, e] = pair();
  assert.equal(e.maxHp, a.maxHp); assert.equal(e.power, a.power); assert.equal(hitChance(b, a, e, false), hitChance(b, e, a, false));
});

test('상성: 모든 정규 병종에 약한 상대가 있고, 모의 전투에서만 아군 병종끼리 배율이 붙는다', () => {
  const own = (Object.keys(UNITS) as UnitKind[]).filter((k) => (PEOPLES as string[]).includes(UNITS[k].origin as string) && UNITS[k].tier! > 1);
  for (const k of own) assert.ok(counterOf(k)?.bane, `${k}: no bane`);
  assert.equal(counterOf('swordsman')!.mul, undefined, '도끼는 방패병에게 추가 피해가 없다');
  assert.ok(counterOf('axeman')!.hits('hunter') && counterOf('hammerer')!.hits('arbalest') && counterOf('bladedancer')!.hits('pikeman') && counterOf('lancer')!.hits('pikeman') && counterOf('longbow')!.hits('lancer'));
  const b = startBattle(makeIsland(3), newArmy(HERO_DEFS[0].id, ['conscript'], 3), 3), c = b.units[0];
  const shot = (by: UnitKind, at: UnitKind) => { const a = addUnitAt(b, 'ally', by, c.x, c.z), e = addUnitAt(b, 'enemy', at, c.x + 1, c.z), hp = e.hp; hurt(b, e, 10, a, true); return hp - e.hp; };
  const bow = shot('hunter', 'axeman'), bolt = shot('arbalest', 'hammerer'); b.even = true;
  assert.equal(shot('hunter', 'axeman'), bow, '활은 방패 없는 병사에게도 추가 피해가 없다');
  assert.ok(shot('arbalest', 'hammerer') > bolt * 1.5, '석궁 > 중갑');
});
