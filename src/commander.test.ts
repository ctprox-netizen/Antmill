import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commanderOf, joinHero, newArmy } from './army.ts';
import { makeIsland } from './island.ts';
import { addUnitAt, defOf, hurt, order, startBattle, step, tileAt, type Battle, type Unit } from './battle.ts';
import { COMMANDS, COMMAND_FX, COMMAND_OF, HERO_DEFS, type CommandId, type HeroKey } from './heroes.ts';
import { UNITS, type UnitKind } from './data.ts';

const idOf = (k: HeroKey) => HERO_DEFS.find((d) => d.key === k)!.id;
const tick = (b: Battle, n = 1) => { for (let i = 0; i < n; i++) step(b, 0.05); };

/** Open level ground with the hero well away, everyone else put down by hand. */
function field(k: HeroKey | null) {
  for (let seed = 1; seed < 80; seed++) {
    const army = newArmy(idOf(k ?? 'elin'), ['conscript'], seed), b = startBattle(makeIsland(seed), army, seed);
    b.nextWave = Infinity;
    const h = b.units.find((u) => u.hero)!, c = { x: h.x, z: h.z };
    for (const u of b.units) if (u !== h) u.fallen = true;
    let ok = true;
    for (let dx = -3.5; dx <= 3.5 && ok; dx += 0.5) for (let dz = -3.5; dz <= 3.5 && ok; dz += 0.5) {
      const t = tileAt(b, c.x + dx, c.z + dz);
      ok = !!t && t.h === h.tile.h && !t.tree && !t.rock && !t.mud && !t.wall && t.ramp < 0;
    }
    if (!ok) continue;
    if (!k) b.cmd = undefined;
    h.stun = 1e6; h.hp = h.maxHp = 1e6; h.hReady = 1e6;
    const at = (kind: UnitKind, dx: number, dz: number, side: Unit['side'] = 'enemy') => { const u = addUnitAt(b, side, kind, c.x + dx, c.z + dz); u.hp = u.maxHp = 1e5; return u; };
    return { b, h, at, c };
  }
  throw new Error('no open field');
}

test('지휘 방식: 장수 31명이 열 가지를 나눠 갖고, 방식마다 이득과 대가가 있다', () => {
  assert.equal(Object.keys(COMMAND_OF).length, HERO_DEFS.length);
  const n = new Map<CommandId, number>();
  for (const d of HERO_DEFS) n.set(COMMAND_OF[d.key], (n.get(COMMAND_OF[d.key]) ?? 0) + 1);
  assert.equal(n.size, 10);
  assert.ok([...n.values()].every((x) => x >= 2 && x <= 4));
  for (const c of Object.values(COMMANDS)) { assert.ok(c.cost); assert.notEqual(c.gain(0), c.gain(1)); }
});

test('총대장: 고른 장수, 없거나 쉬면 출전한 첫 장수', () => {
  const a = newArmy(idOf('elin'), ['conscript'], 3); a.route.chapter = 3; joinHero(a, idOf('mira'));
  const [first, second] = a.heroes;
  assert.equal(commanderOf(a), first);
  a.commander = second.id; second.squad = 1; first.squad = 1;
  assert.equal(commanderOf(a), second);
  assert.equal(startBattle(makeIsland(3), a, 3).cmd!.way, 'ground');
  second.squad = 0; assert.equal(commanderOf(a), first);
  first.squad = 0; assert.equal(commanderOf(a), undefined);
  assert.equal(startBattle(makeIsland(3), a, 3).cmd, undefined);
});

test('총대장이 쓰러지면 그 전투 동안 지휘 방식이 꺼진다', () => {
  const { b, h, at } = field('elin'); const x = at('swordsman', 2, 0, 'ally');
  tick(b); assert.ok(Math.abs(x.hMove! - 0.9) < 1e-9);
  h.fallen = true; tick(b);
  assert.ok(b.cmd!.down && b.events.some((e) => e.type === 'command'));
  tick(b); assert.ok((x.hMove ?? 1) === 1);
});

test('버티기: 다친 아군이 덜 맞고, 강습: 근접 피해를 더 받는다', () => {
  const took = (k: HeroKey | null, hp: number, ranged = false) => {
    const { b, at } = field(k), u = at('axeman', 1, 0, 'ally'), e = at('conscript', 1, 1);
    if (!k) b.cmd = undefined;
    u.maxHp = 1e6; u.hp = 1e6 * hp; u.eva = 0; const was = u.hp; hurt(b, u, 100, e, ranged); return was - u.hp;
  };
  near(took('elin', 0.4) / took(null, 0.4), 1 - COMMAND_FX.hold.cut[0], '절반 아래');
  near(took('elin', 0.9) / took(null, 0.9), 1, '멀쩡하면 그대로');
  near(took('bran', 0.9) / took(null, 0.9), 1 + COMMAND_FX.breach.take, '강습 근접');
  near(took('bran', 0.9, true) / took(null, 0.9, true), 1, '강습 화살');
});

/** What one blow deals under a command, over what it deals without one (same dice). */
function blow(k: HeroKey, set: (b: Battle, u: Unit, o: Unit, at: (kind: UnitKind, dx: number, dz: number, side?: Unit['side']) => Unit) => void, kind: UnitKind = 'swordsman') {
  const run = (key: HeroKey | null) => {
    const { b, at } = field(key), u = at(kind, 1, 2, 'ally'), o = at('conscript', 1, UNITS[kind].ranged ? 5 : 2.7);
    if (!key) b.cmd = undefined;
    u.foe = o; u.acc = 1000 as never; set(b, u, o, at);
    let got = 0;
    for (let i = 0; i < 160 && !got; i++) { o.cd = 99; o.stun = Math.max(o.stun, 0); const hp = o.hp; set(b, u, o, () => u); tick(b); got = hp - o.hp; }
    return got;
  };
  const base = run(null);
  assert.ok(base > 0, `${k}: 맞지 않음`);
  return run(k) / base;
}
const near = (x: number, y: number, say: string) => assert.ok(Math.abs(x - y) < 0.03, `${say}: ${x} vs ${y}`);

test('집중·강적 사냥·저지·구호: 피해가 표시된 만큼 늘고 준다', () => {
  near(blow('bayar', (_b, u, o) => { u.target = o; }), 1 + COMMAND_FX.focus.gain[0], '집중 표적');
  near(blow('bayar', (_b, u) => { u.target = undefined as never; }), 1 - COMMAND_FX.focus.cost, '집중 그 외');
  near(blow('isabel', (_b, _u, o) => { o.captain = true as never; }), 1 + COMMAND_FX.hunt.gain[0], '강적');
  near(blow('isabel', () => {}), 1 - COMMAND_FX.hunt.cost, '강적 아님');
  near(blow('magda', (_b, _u, o) => { o.stun = 5; }), 1 + COMMAND_FX.hamper.gain[0], '기절');
  near(blow('magda', () => {}), 1 - COMMAND_FX.hamper.cost, '멀쩡함');
  near(blow('ulric', () => {}), 1 - COMMAND_FX.mercy.cost, '구호의 대가');
});

test('구호: 전투마다 세 명, 병사마다 한 번 체력 1로 버틴다', () => {
  const { b, h, at } = field('ulric');
  const foe = at('conscript', 3, 3), us = [0, 1, 2, 3].map((i) => at('conscript', i - 2, 1, 'ally'));
  hurt(b, us[0], 1e7, foe, false, true); assert.equal(us[0].hp, 1); assert.ok(!us[0].fallen);
  hurt(b, us[0], 1e7, foe, false, true); assert.ok(!us[0].fallen, '잠깐은 쓰러지지 않는다');
  b.t += COMMAND_FX.mercy.stand + 0.1;
  hurt(b, us[0], 1e7, foe, false, true); assert.ok(us[0].fallen, '두 번은 아니다');
  for (const u of us.slice(1)) hurt(b, u, 1e7, foe, false, true);
  assert.deepEqual(us.slice(1).map((u) => u.fallen), [false, false, true]);
  assert.ok(!h.fallen);
});

test('돌파·교대·대열: 이동과 방어', () => {
  { const { b, at } = field('barak'), x = at('swordsman', 1, 0, 'ally'); x.amove = { x: x.x + 3, z: x.z } as never; tick(b); assert.ok(Math.abs(x.hMove! - 1.15) < 1e-9); }
  { const { b, at, c } = field('nico'), x = at('swordsman', 2, 0, 'ally'); at('conscript', 3, 0).stun = 99;
    order(b, [x.id], { x: c.x - 2, z: c.z }); assert.ok(x.slipUntil! > b.t, '적에게서 떨어진다');
    const y = at('swordsman', 0, 1, 'ally'); x.slipUntil = 0; order(b, [x.id], { x: c.x - 2, z: c.z }); assert.equal(x.slipUntil, 0, '연달아 쓰지 못한다'); assert.equal(y.slipUntil, undefined); }
  { const { b, at } = field('urs'), men = [0, 1, 2].map((i) => at('swordsman', i - 1, 2, 'ally')); for (const m of men) { m.stun = 99; m.form = 'square' as never; }
    const lone = at('swordsman', -3, -2.5, 'ally'); lone.stun = 99; tick(b);
    assert.equal(defOf(men[1]) - defOf(lone), COMMAND_FX.ranks.def[0]); assert.ok(Math.abs(lone.hTake! - 1.1) < 1e-9); }
});

test('교대의 대가: 아군 최대 체력 감소', () => {
  const hp = (k: HeroKey) => { const a = newArmy(idOf(k), ['swordsman', 'swordsman'], 5); const b = startBattle(makeIsland(5), a, 5); return b.units.find((u) => !u.hero && u.side === 'ally')!.maxHp; };
  near(hp('nico') / hp('gunter'), 1 - COMMAND_FX.rotate.hp, '체력');
});
