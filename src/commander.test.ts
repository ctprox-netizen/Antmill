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
  near(blow('bayar', (b, _u, o) => { o.struck = [{ id: -5, t: b.t }]; }), 1 + COMMAND_FX.focus.gain[0], '집중: 함께 치는 적');
  near(blow('bayar', (_b, u, o) => { u.target = o; }), 1 - COMMAND_FX.focus.cost, '집중: 찍어도 혼자면 아니다');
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

test('강습·교대·뭉치기: 이동과 방어', () => {
  // the pace is read from its own steps to or from the nearest foe, whatever it was ordered
  const walk = (k: HeroKey, dx: number, foeDx: number, hp = 1, amove = false) => {
    const { b, at } = field(k), x = at('swordsman', 0, 2, 'ally'), e = at('conscript', 3, 2); x.hp = x.maxHp * hp; x.stun = e.stun = 1e6;
    if (amove) x.amove = { x: x.x + 3, z: x.z } as never;
    for (let i = 0; i < 12; i++) { x.x += dx; e.x += foeDx; tick(b); }
    return x.hMove ?? 1;
  };
  const br = 1 + COMMAND_FX.breach.speed[0], ro = 1 + COMMAND_FX.rotate.speed[0];
  near(walk('barak', 0.08, 0), br, '강습: 다가간다'); near(walk('barak', -0.08, 0), 1, '강습: 물러난다');
  near(walk('barak', 0, -0.08), 1, '강습: 적이 다가올 뿐'); near(walk('barak', 0, 0, 1, true), 1, '강습: 공격 이동 명령만으로는 아니다');
  near(walk('nico', -0.08, 0, 0.4), ro, '교대: 다쳐서 물러난다'); near(walk('nico', -0.08, -0.12, 0.4), ro, '교대: 쫓겨도 물러나는 것');
  near(walk('nico', -0.08, 0, 0.9), 1, '교대: 멀쩡하면 아니다'); near(walk('nico', 0.08, 0, 0.4), 1, '교대: 다가가면 아니다');
  { const { b, at } = field('urs'), men = [[-1, 2], [0, 2], [1, 2], [0, 3.2]].map(([x, z]) => at('swordsman', x, z, 'ally')); for (const m of men) m.stun = 99;
    const lone = at('swordsman', -3, -2.5, 'ally'); lone.stun = 99; tick(b);
    near(men[1].hTake!, 1 - COMMAND_FX.ranks.cut[0], '셋과 붙음, 진형이 없어도'); { const two = field('urs'), pair = [0, 1, 2].map((i) => two.at('swordsman', i - 1, 2, 'ally')); for (const m of pair) m.stun = 99; tick(two.b); near(pair[1].hTake ?? 1, 1, '둘뿐이면 아니다'); } assert.ok(Math.abs(lone.hTake! - 1.1) < 1e-9); }
});

test('교대의 대가: 아군 최대 체력 감소', () => {
  const hp = (k: HeroKey) => { const a = newArmy(idOf(k), ['swordsman', 'swordsman'], 5); const b = startBattle(makeIsland(5), a, 5); return b.units.find((u) => !u.hero && u.side === 'ally')!.maxHp; };
  near(hp('nico') / hp('gunter'), 1 - COMMAND_FX.rotate.hp, '체력');
});
