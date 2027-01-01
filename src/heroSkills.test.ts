import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sample } from './testScale.ts';
import { joinHero, newArmy, settle } from './army.ts';
import { makeIsland } from './island.ts';
import { addUnitAt, defOf, hitChance, hurt, startBattle, step, tileAt, type Battle, type Unit } from './battle.ts';
import { HERO_BODY, HERO_DEFS, HERO_FX, type HeroKey } from './heroes.ts';
import { UNITS, type UnitKind } from './data.ts';

const idOf = (k: HeroKey) => HERO_DEFS.find((d) => d.key === k)!.id;

/** A quiet field: the hero alone on open, level ground, no waves; foes and friends put down by hand. */
function field(k: HeroKey, merit = 0) {
  for (let seed = 1; seed < 80; seed++) {
    const army = newArmy(idOf(k), ['conscript'], seed);
    const b = startBattle(makeIsland(seed), army, seed);
    b.nextWave = Infinity;
    const h = b.units.find((u) => u.hero)!;
    for (const u of b.units) if (u !== h) u.fallen = true;
    // an open, level patch of 3.5 round the hero's camp
    const c = { x: h.x, z: h.z };
    let ok = true;
    for (let dx = -3.5; dx <= 3.5 && ok; dx += 0.5) for (let dz = -3.5; dz <= 3.5 && ok; dz += 0.5) {
      const t = tileAt(b, c.x + dx, c.z + dz);
      ok = !!t && t.h === h.tile.h && !t.tree && !t.rock && !t.mud && !t.wall && t.ramp < 0;
    }
    if (!ok) continue;
    h.merit = merit; h.hReady = 0; h.post = { ...c };
    const at = (kind: UnitKind, dx: number, dz: number, side: Unit['side'] = 'enemy') => addUnitAt(b, side, kind, c.x + dx, c.z + dz);
    return { b, h, at, c };
  }
  throw new Error('no open field');
}
const used = (b: Battle, h: Unit) => b.events.some((e) => e.type === 'heroSkill' && e.id === h.id && !e.passive);
const tick = (b: Battle, n = 1) => { for (let i = 0; i < n; i++) step(b, 0.05); };

test('장수마다 지휘 방식 하나와 개성 하나: 열둘은 저절로 나가는 동작, 열아홉은 늘 켜진 것', () => {
  assert.equal(HERO_DEFS.filter((d) => d.every).length, 12);
  for (const d of HERO_DEFS) { assert.ok(HERO_FX[d.key] && d.trait.note && d.merit, d.name); assert.ok(!('skill' in d) && !('passive' in d), d.name); }
  const army = newArmy(idOf('ulric'), ['conscript'], 4);
  const b = startBattle(makeIsland(4), army, 4), h = b.units.find((u) => u.hero)!;
  assert.equal(h.hk, 'ulric'); assert.equal(h.merit, 0);
  assert.ok(h.hReady! > 0, 'not on the first step');
});

test('엘린: standing still she takes less, more so at full 공훈; nothing for those around', () => {
  for (const merit of [0, 2]) {
    const { b, h, at } = field('elin', merit);
    const friend = at('conscript', 1, 0, 'ally'); friend.stun = 1e6;
    h.movedAt = b.t - 3; tick(b);
    assert.ok(Math.abs(h.hTake! - (1 - HERO_FX.elin.stillCut[merit ? 1 : 0])) < 1e-9);
    assert.equal(defOf(friend), UNITS.conscript.def ?? 0);
  }
});

test('군터·미라: no stun holds him, no blow shoves either', () => {
  for (const merit of [0, 2]) { const { b, h } = field('gunter', merit); h.stun = 5; tick(b); assert.equal(h.stun, 0);
    assert.equal(defOf(h), (UNITS[h.kind].def ?? 0) + HERO_FX.gunter.def[merit ? 1 : 0] + h.hb!.def); }
  const { b, h, at } = field('mira'), foe = at('armoredSkel', 1, 0); foe.stun = 99; h.stun = 99;
  const x0 = h.x; hurt(b, h, 30, foe, false); tick(b, 5);
  assert.ok(Math.abs(h.x - x0) < 0.3, 'not shoved back');
});




test('울릭: 도발 일격 holds the foes on him and he takes less meanwhile', () => {
  const { b, h, at } = field('ulric');
  const foes = [at('skeleton', 2, 0), at('skeleton', -2, 1), at('skeleton', 0, 2.5)];
  tick(b);
  assert.ok(used(b, h));
  assert.ok(foes.every((f) => f.foe === h && f.tauntUntil! > b.t));
  assert.ok(h.hGuardUntil! > b.t && h.hGuardCut === 0.3);
});

test('로웨나·로탄·라일라: the shooters', () => {
  { // 로웨나: 화염 화살 sets the target and the ones beside it burning
    const { b, h, at } = field('rowena');
    const f = at('armoredSkel', 4, 0), g = at('armoredSkel', 4.6, 0.4); f.stun = g.stun = 99; f.hp = f.maxHp = g.hp = g.maxHp = 1e4; h.foe = f;
    for (let i = 0; i < 100 && !(f.burn && g.burn); i++) tick(b);
    assert.ok(f.burn && g.burn, 'both alight');
  }
  { // 로탄: 첫 발 never misses and hits twice as hard
    const { b, h, at } = field('rothan');
    const f = at('armoredSkel', 4, 0); f.stun = 99; f.hp = f.maxHp = 1e4; h.foe = f;
    for (let i = 0; i < 120 && f.hp === 1e4; i++) tick(b);
    assert.ok(b.events.some((e) => e.type === 'heroSkill' && e.name === '첫 발'));
  }
  { // 라일라: 부채 사격 hits three at once
    const { b, h, at } = field('laila');
    const fs = [at('armoredSkel', 4, 0), at('armoredSkel', 4, 0.8), at('armoredSkel', 4, -0.8)];
    for (const f of fs) { f.stun = 99; f.hp = f.maxHp = 1e4; }
    h.foe = fs[0]; tick(b);
    assert.ok(used(b, h)); assert.ok(fs.every((f) => f.hp < 1e4));
  }
});

test('헤드윅: 수호의 맹세 keeps her up at 1, once in a while', () => {
  const { b, h, at } = field('hedwig');
  b.cmd = undefined; // her own oath alone
  const friend = at('conscript', 1, 0, 'ally'), foe = at('skeleton', 3, 3); foe.stun = 99;
  hurt(b, friend, 1e4, foe, false, true); assert.ok(friend.fallen, 'not for others');
  hurt(b, h, 1e5, foe, false, true); assert.equal(h.hp, 1);
  hurt(b, h, 1e5, foe, false, true); assert.ok(h.fallen, 'not twice in a row');
});

test('시그리드·카심·마르셀·우르스: the fighters\' skills', () => {
  { const { b, h, at } = field('sigrid'); const f = at('armoredSkel', 4, 0); f.stun = 0; f.hp = f.maxHp = 1e4; const d0 = Math.hypot(f.x - h.x, f.z - h.z); tick(b); assert.ok(used(b, h)); assert.ok(Math.hypot(f.x - h.x, f.z - h.z) < d0 - 1.5, 'pulled in'); assert.ok(f.stun > 0); }
  { const { b, h, at } = field('kasim'); const f = at('skeleton', 0.9, 0), g = at('skeleton', 1.2, 0.6); f.stun = g.stun = 99; f.hp = f.maxHp = g.hp = g.maxHp = 1e4; h.foe = f; tick(b); assert.ok(used(b, h)); assert.ok(f.hp < 1e4 && g.hp < 1e4 && f.slowUntil! > b.t); }
  { const { b, h } = field('marcel'); tick(b); assert.equal(defOf(h), (UNITS[h.kind].def ?? 0) + 3 + h.hb!.def); }
  { const { b, h, at } = field('urs'); const f = at('shieldSkel', 2.4, 0); f.stun = 0; f.hp = f.maxHp = 1e4; h.foe = f; tick(b); assert.ok(used(b, h)); assert.ok(f.stun >= 1.5); }
});

test('기욤: a blow splits plate for a while', () => {
  const { b, h, at } = field('guillaume'), f = at('armoredSkel', 1.2, 0); f.stun = 99; f.hp = f.maxHp = 1e4; h.foe = f; tick(b); const d0 = defOf(f);
  for (let i = 0; i < 120 && f.hp === 1e4; i++) tick(b);
  tick(b); assert.equal(defOf(f), d0 - HERO_FX.guillaume.sunder);
});

test('베른: a won battle he fought in pays more gold', () => {
  const plain = newArmy(idOf('elin'), ['conscript'], 3), paid = newArmy(idOf('bern'), ['conscript'], 3);
  const res = (a: typeof plain) => ({ won: true, kills: new Map(), xp: new Map(), heroKills: new Map([[a.heroes[0].id, 0]]), fallen: [], fallenHeroes: [] });
  assert.equal(settle(paid, res(paid), false).gold - settle(plain, res(plain), false).gold, HERO_FX.bern.gold);
});

test('every hero, plain and at full 공훈, through whole battles: they end, nothing breaks', () => {
  for (const d of HERO_DEFS) for (const merit of sample(2, 1) === 2 ? [0, 2] : [2]) { // 평소에는 강화된 쪽만: 기본 기술의 코드도 지난다
    const army = newArmy(d.id, ['spearman', 'hunter', 'conscript', 'swordsman'], d.id * 7 + merit);
    if (d.id !== 6) joinHero(army, 6);
    for (const h of army.heroes) h.history = { battles: merit ? 20 : 0, kills: 0, survived: 0, falls: 0, bestIsland: 0 };
    army.island = 6; army.route.row = 5;
    const b = startBattle(makeIsland(d.id * 3 + merit), army, d.id * 3 + merit);
    for (let i = 0; i < 20 * 60 * 6 && b.phase !== 'over'; i++) step(b, 0.05);
    assert.equal(b.phase, 'over', `${d.name} ${merit}`);
    for (const u of b.units) assert.ok(Number.isFinite(u.x) && Number.isFinite(u.z) && Number.isFinite(u.hp) && u.hp <= u.maxHp + 1e-6, `${d.name}: ${u.kind}`);
  }
});

test('장수마다 몸이 다르다: no two heroes share the same build', async () => {
  const { readyStats } = await import('./battle.ts');
  const seen = new Map<string, string>();
  for (const d of HERO_DEFS) {
    const r = readyStats([], d.kind, { hero: true, heroId: d.id });
    const key = [r.hp, r.dmg, r.cooldown, r.speed, r.def, r.eva, r.range].map((v) => v.toFixed(3)).join('/');
    assert.ok(!seen.has(key), `${d.name} has the same build as ${seen.get(key)}`);
    seen.set(key, d.name);
  }
  const army = newArmy(idOf('gunter'), ['conscript'], 2), b = startBattle(makeIsland(2), army, 2), h = b.units.find((u) => u.hero)!;
  assert.ok(Math.abs(h.maxHp - UNITS[h.kind].hp * HERO_BODY.gunter.hp) < 1e-6, 'the battle uses the build too');
});

test('소르칸: 갈고리 걸기 throws down the rider', () => {
  { const { b, h, at } = field('sorkhan'); const foot = at('skeleton', 1, 0), rider = at('wolfLancer', 2, 0.5); for (const f of [foot, rider]) { f.stun = 0; f.hp = f.maxHp = 1e4; } h.foe = foot; tick(b); assert.ok(used(b, h)); assert.ok(rider.stun >= 1.4 && rider.hp < 1e4 && (rider.run ?? 0) === 0, 'the rider is hooked'); }
});

test('네사·마그다: 방패 꿰기 strips a shield; 덫 사슬 roots a crowd', () => {
  { const { b, h, at } = field('nessa'); const s = at('shieldSkel', 3, 0); s.stun = 99; s.hp = s.maxHp = 1e4; h.foe = s; h.hReady = 99; for (let i = 0; i < 80 && !((s.shieldOffUntil ?? 0) > b.t); i++) tick(b); assert.ok((s.shieldOffUntil ?? 0) > b.t, 'the javelin sticks in the shield'); }
  { const { b, h, at } = field('magda'); const fs = [at('skeleton', 4, 0), at('skeleton', 4.6, 0.4), at('skeleton', 4.4, -0.5), at('skeleton', 1.5, 3)]; for (const f of fs) { f.hp = f.maxHp = 1e4; f.stun = 0; } h.foe = fs[0]; tick(b); assert.ok(used(b, h)); assert.equal(fs.filter((f) => (f.rootUntil ?? 0) > b.t).length, 3); }
});

test('이자벨·토르핀·레오폴트: 응수 turns a blow and answers it; 피의 도약 leaps on the weakest; 창끝 돌파 runs through a line', () => {
  { const { b, h, at } = field('isabel'); h.hReady = 0; const f = at('skeleton', 0.9, 0); f.hp = f.maxHp = 1e4; f.stun = 99; h.foe = f; tick(b, 10); assert.ok(!used(b, h), 'not by itself, with no blow at her');
    f.stun = 0; f.foe = h; f.cd = 0; const hp0 = h.hp;
    for (let i = 0; i < 40 && !used(b, h); i++) tick(b);
    assert.ok(used(b, h), 'the first blow wakes it'); assert.ok((h.parryUntil ?? 0) - b.t > 3, 'lasts over 3 s'); assert.ok(h.hp >= hp0 - 1e-6, 'the first blow itself is turned aside');
    for (let i = 0; i < 50; i++) tick(b); assert.ok(f.hp < 1e4, 'answered'); assert.ok(h.hp >= hp0 - 1e-6, 'no blow landed while parrying'); }
  { const { b, h, at } = field('thorfinn');  h.hReady = 0; h.kills = 0; const weak = at('skeleton', 4, 1), strong = at('skeleton', 3, -1); weak.hp = 5; strong.hp = strong.maxHp = 1e4; weak.stun = strong.stun = 99; h.foe = strong; tick(b); assert.ok(used(b, h)); assert.ok(h.leap, 'in the air'); assert.equal(weak.hp, 5, 'no blow before it lands');
    const t0 = b.t; for (let i = 0; i < 60 && h.leap; i++) tick(b); assert.ok(!h.leap); assert.ok(b.t - t0 > 0.5, 'a jump, not a blink');
    assert.ok(weak.hp <= 0 || weak.fallen, 'the weakest is cut down'); }
  { const { b, h, at } = field('leopold'); const fs = [at('skeleton', 0, 2.5), at('skeleton', 0, 3.5), at('skeleton', 0.1, 4.5)]; for (const f of fs) { f.stun = 99; f.hp = f.maxHp = 1e4; } h.foe = fs[0]; tick(b); assert.ok(used(b, h)); assert.ok(h.lanceDash, 'riding');
    assert.equal(fs.filter((f) => f.hp < 1e4).length, 0, 'nobody struck before the lance reaches them');
    const z0 = h.z; h.commandMove = { x: h.x - 5, z: h.z } as never; // an order mid-ride does not turn him
    for (let i = 0; i < 80 && h.lanceDash; i++) tick(b);
    assert.ok(!h.lanceDash); assert.ok(h.z > z0 + 3, 'rode straight on'); assert.ok(b.t > 0.8, 'at riding pace, not a leap');
    assert.equal(fs.filter((f) => f.hp < 1e4).length, 3); }
});

test('니코: 방패 쳐내기 throws back the one at the sword and the crossbow comes up for a heavy shot', () => {
  const { b, h, at } = field('nico');
  h.hReady = 99;
  const f = at('skeleton', 1.0, 0); f.hp = f.maxHp = 1e4; f.stun = 99;
  for (let i = 0; i < 60 && !h.citadelSword; i++) tick(b);
  h.hReady = 0; f.stun = 0; f.x = h.x + 1.0; f.z = h.z; const d0 = Math.hypot(f.x - h.x, f.z - h.z);
  tick(b);
  assert.ok(used(b, h), '방패 쳐내기');
  tick(b, 10);
  assert.ok(Math.hypot(f.x - h.x, f.z - h.z) > d0 + 0.6, 'thrown back');
  assert.ok(f.stun > 0, 'staggered');
  assert.equal(h.hShot?.mul, HERO_FX.nico.shotMul, 'the next bolt is a heavy one');
});

test('하겐: every blow knocks back and stops', () => {
  { const { b, h, at } = field('hagen'); h.hReady = 99; const f = at('skeleton', 1.1, 0); f.hp = f.maxHp = 1e4; h.foe = f;
    let hit = false; for (let i = 0; i < 60 && !hit; i++) { tick(b); hit = f.hp < f.maxHp; }
    assert.ok(hit, 'a blow landed'); assert.ok(f.stun > 0 || (f.kv && Math.hypot(f.kv.x, f.kv.z) > 0), 'knocked back and stopped'); }
});
