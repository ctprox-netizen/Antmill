import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy } from './army.ts';
import { makeIsland } from './island.ts';
import { addFeatures } from './features.ts';
import { startBattle, step, order, setAuto, addUnitAt, holdGround, hurt } from './battle.ts';
import { toWorld } from './hex.ts';

// 망루 수비 (0.246.1): the foe's shooter up the tower, the rest of its wave keeps a square at its foot and does not charge
test('망루 점령: 같은 무리는 망루 밑에 남는다', () => {
  const b = startBattle(addFeatures(makeIsland(7), 7), newArmy(1, ['spearman', 'spearman', 'crossbow'], 7), 7);
  const w = [...b.island.tiles.values()].find((t) => t.watch)!;
  assert.ok(w);
  for (let i = 0; i < 2400 && b.phase !== 'over' && !b.units.some((u) => u.perchedAt); i++) step(b, 0.05);
  const up = b.units.find((u) => u.perchedAt);
  assert.ok(up, 'a shooter holds the tower');
  const mates = b.units.filter((u) => u.towerPost);
  assert.ok(mates.length >= 1 && mates.every((u) => u.wave === up!.wave));
  for (let i = 0; i < 200; i++) step(b, 0.05);
  const tw = toWorld(w);
  for (const u of mates.filter((x) => !x.fallen)) assert.ok(Math.hypot(u.x - tw.x, u.z - tw.z) < 4, `${u.kind} stays by the tower`);
});

test('거점 사수·호송에서는 적이 망루를 노리지 않는다', () => {
  for (const seed of [7, 11]) for (const way of ['hold', 'escort'] as const) {
    const b = startBattle(addFeatures(makeIsland(seed), seed), newArmy(1, ['spearman', 'spearman', 'crossbow'], seed), seed, false, false, way === 'hold' ? 'hold' : undefined, undefined, way === 'escort' ? 'escort' : undefined);
    if (![...b.island.tiles.values()].some((t) => t.watch)) continue;
    for (let i = 0; i < 1200 && b.phase !== 'over'; i++) step(b, 0.05);
    assert.ok(!b.units.some((u) => u.perch), `${way} ${seed}`);
  }
});

// 망루 정원 (0.246.2): six sent up a tower that holds three, the other three wait at its foot instead of pushing at the ladder
test('망루 정원: 넘치는 병사는 망루 밑에서 멈춘다', () => {
  const b = startBattle(addFeatures(makeIsland(7), 7), newArmy(1, ['crossbow', 'crossbow', 'crossbow', 'crossbow', 'crossbow', 'crossbow'], 7), 7);
  const w = [...b.island.tiles.values()].find((t) => t.watch)!;
  const al = b.units.filter((u) => u.side === 'ally');
  order(b, al.map((u) => u.id), toWorld(w));
  for (let i = 0; i < 400; i++) step(b, 0.05);
  const tw = toWorld(w);
  assert.equal(al.filter((u) => u.tile === w).length, 3);
  assert.ok(al.every((u) => !u.march), 'none still pressing to go up');
  assert.ok(al.every((u) => Math.hypot(u.x - tw.x, u.z - tw.z) < 3.5));
});

// 0.246.6: three up, then sent past the tower (or delegated): those on the one ladder came down and went back up into
// each other, stuck on it for good
test('망루 사다리: 위에서 내려오는 병사와 다시 오르는 병사가 엉키지 않는다', () => {
  for (const mode of ['order', 'auto'] as const) for (const seed of [7, 11, 19]) {
    const b = startBattle(addFeatures(makeIsland(seed), seed), newArmy(1, ['crossbow', 'crossbow', 'crossbow', 'spearman', 'spearman', 'swordsman'], seed), seed);
    const w = [...b.island.tiles.values()].find((t) => t.watch);
    if (!w) continue;
    const al = b.units.filter((u) => u.side === 'ally'), tw = toWorld(w), cc = toWorld(b.island.camp);
    const far = [...b.island.tiles.values()].map(toWorld).sort((a, c) => Math.hypot(c.x - cc.x, c.z - cc.z) - Math.hypot(a.x - cc.x, a.z - cc.z))[0];
    const run = (n: number) => { for (let i = 0; i < n; i++) { for (const u of b.units) if (u.side === 'enemy') { u.x = far.x; u.z = far.z; u.stun = 1e9; u.hp = u.maxHp = 1e9; } step(b, 0.05); b.events.length = 0; } };
    order(b, al.map((u) => u.id), tw); run(600);
    assert.ok(al.filter((u) => u.tile === w).length >= 3, `${seed}: three up first`);
    const front = { x: tw.x + (tw.x - cc.x) * 0.4, z: tw.z + (tw.z - cc.z) * 0.4 };
    if (mode === 'order') order(b, al.map((u) => u.id), front); else setAuto(b, al.map((u) => u.id), true);
    run(300);
    assert.equal(b.phase, 'fight');
    const stuck = al.filter((u) => u.tile === w || u.tile.ladder);
    assert.equal(stuck.length, 0, `${mode} ${seed}: ${stuck.length} still on the tower or its ladder`);
  }
});

// 0.246.9: sent up a full tower, nobody is left standing on its rungs (a hero's order and one with no open ground round the foot too)
test('망루 정원 초과: 사다리 중간에 멈춘 병사가 없다', async () => {
  const { DEV_FEATURES } = await import('./features.ts');
  const { siegeLadder } = await import('./ground.ts');
  DEV_FEATURES.tower = true;
  try {
    const seed = 37;
    const b = startBattle(addFeatures(makeIsland(seed), seed), newArmy(1, ['crossbow', 'crossbow', 'spearman', 'spearman', 'crossbow', 'spearman'], seed), seed);
    const w = [...b.island.tiles.values()].find((t) => t.watch)!;
    assert.ok(w);
    const al = b.units.filter((u) => u.side === 'ally');
    for (const u of b.units) if (u.side === 'enemy') { u.stun = 1e9; u.hp = u.maxHp = 1e9; }
    order(b, al.map((u) => u.id), toWorld(w));
    for (let i = 0; i < 700; i++) { for (const u of b.units) if (u.side === 'enemy') u.stun = 1e9; step(b, 0.05); b.events.length = 0; }
    const onRungs = al.filter((u) => {
      if (u.fallen || !u.tile.ladder || u.tile.stair || u.scaling !== u.tile) return false;
      const l = siegeLadder(b.island, u.tile, true)!;
      return ((u.x - l.foot.x) * (l.head.x - l.foot.x) + (u.z - l.foot.z) * (l.head.z - l.foot.z)) / (l.run * l.run) > 0.25;
    });
    assert.equal(onRungs.length, 0);
    assert.ok(al.some((u) => u.tile === w));
  } finally { delete DEV_FEATURES.tower; }
});

test('망루로 향하는 궁수는 가로막은 병사를 사격하고 길이 열리면 다시 이동한다', () => {
  const b = startBattle(addFeatures(makeIsland(7), 7), newArmy(null, ['spearman'], 7), 7);
  Object.assign(b, { waves: [[]], nextWave: Infinity, tactics: [], huts: undefined });
  const man = b.units.find(u => u.side === 'ally')!;
  b.units = [man];
  const archer = addUnitAt(b, 'enemy', 'hunter', man.x + 1, man.z, 1);
  man.rising = archer.rising = 0;
  man.hp = man.maxHp = archer.hp = archer.maxHp = 999;
  holdGround(b, [man.id], true);
  archer.cd = 0;
  step(b, .05);
  assert.ok(archer.perch);
  assert.equal(archer.foe?.id, man.id);
  hurt(b, archer, 10, man, false);
  for (let i = 0; i < 40 && !archer.engagedFoe; i++) step(b, .05);
  assert.equal(archer.engagedFoe?.id, man.id);
  const before = { x: archer.x, z: archer.z };
  Object.assign(man, { x: man.x + 50, z: man.z + 50 });
  for (let i = 0; i < 10; i++) step(b, .05);
  assert.ok(Math.hypot(archer.x - before.x, archer.z - before.z) > .1);
});

test('망루로 가던 사수가 사거리 밖에서 피격되면 공격자에게 대응한다', () => {
  const b = startBattle(addFeatures(makeIsland(7), 7), newArmy(null, ['crossbow'], 7), 7);
  Object.assign(b, { waves: [[]], nextWave: Infinity, tactics: [], huts: undefined });
  const man = b.units.find(u => u.side === 'ally')!;
  b.units = [man];
  const archer = addUnitAt(b, 'enemy', 'hunter', man.x + 1, man.z, 1);
  man.rising = archer.rising = 0;
  man.x += 12;
  holdGround(b, [man.id], true);
  step(b, .05);
  assert.ok(archer.perch);
  hurt(b, archer, 20, man, true);
  step(b, .05);
  assert.equal(archer.foe?.id, man.id);
});

test('망루 가장자리에 함께 또는 따로 보낸 세 명 모두 발판 위에 도착한다', () => {
  for (const separate of [false, true]) {
    const b = startBattle(addFeatures(makeIsland(7), 7), newArmy(1, ['crossbow', 'crossbow', 'crossbow'], 7), 7);
    const tower = [...b.island.tiles.values()].find(t => t.watch)!;
    const c = toWorld(tower), rim = { x: c.x + 1.3, z: c.z };
    const men = b.units.filter(u => u.side === 'ally' && u.kind === 'crossbow');
    assert.equal(men.length, 3);
    if (separate) for (const u of men) order(b, [u.id], rim);
    else order(b, men.map(u => u.id), rim);
    for (let i = 0; i < 400; i++) {
      for (const u of b.units) if (u.side === 'enemy') u.stun = 1e9;
      step(b, 0.05);
    }
    assert.ok(men.every(u => u.tile === tower && !u.march));
  }
});
