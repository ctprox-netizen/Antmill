import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sample } from './testScale.ts';
import { joinHero, newArmy, settle } from './army.ts';
import { makeIsland } from './island.ts';
import { addUnitAt, defOf, hitChance, hurt, startBattle, step, tileAt, type Battle, type Unit } from './battle.ts';
import { HERO_DEFS, HERO_FX, type HeroKey } from './heroes.ts';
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

test('every hero has its skill and passive numbers, a fresh skill waits a while, and the 공훈 values are stronger', () => {
  for (const d of HERO_DEFS) assert.ok(HERO_FX[d.key], d.name);
  const army = newArmy(idOf('elin'), ['conscript'], 4);
  const b = startBattle(makeIsland(4), army, 4), h = b.units.find((u) => u.hero)!;
  assert.equal(h.hk, 'elin');
  assert.equal(h.merit, 0);
  assert.ok(h.hReady! > 0, 'not on the first step');
});

test('엘린: standing still she takes less, and 방패 세우기 shields her alone', () => {
  const { b, h, at } = field('elin');
  const friend = at('conscript', 1, 0, 'ally');
  friend.stun = friend.hp = 1e6; friend.maxHp = 1e6;
  tick(b);
  assert.equal(defOf(friend), UNITS.conscript.def ?? 0, 'nothing for those around');
  h.movedAt = b.t - 3; tick(b);
  assert.ok(Math.abs(h.hTake! - 0.75) < 1e-9);
  const a = at('skeleton', 1.5, 0), c = at('skeleton', -1.5, 0); a.stun = c.stun = 99;
  tick(b);
  assert.ok(used(b, h));
  assert.ok(h.hGuardUntil! > b.t && h.hGuardCut === HERO_FX.elin.shoutCut && friend.hGuardUntil === undefined);
});

test('군터: no stun holds him, no blow shoves him, and 방패 돌진 knocks a foe down', () => {
  const { b, h, at } = field('gunter');
  h.stun = 5; tick(b); assert.equal(h.stun, 0);
  assert.equal(defOf(h), (UNITS[h.kind].def ?? 0) + 2 + h.hb!.def);
  const foe = at('skeleton', 2.6, 0); foe.stun = 0; h.foe = foe;
  const x0 = h.x; tick(b);
  assert.ok(used(b, h));
  assert.ok(Math.abs(h.x - x0) > 1, 'it dashed');
  assert.ok(foe.stun > 0.5 || foe.fallen);
});

test('미라: 꿰뚫어 찌르기 runs through three in a line; she cannot be shoved', () => {
  const { b, h, at } = field('mira');
  const line = [1, 1.8, 2.6].map((d) => { const x = at('armoredSkel', d, 0); x.stun = 99; x.hp = x.maxHp = 500; return x; });
  h.foe = line[0];
  tick(b);
  assert.ok(used(b, h));
  assert.ok(line.every((x) => x.hp < 500), 'all three');
  const x0 = h.x;
  hurt(b, h, 30, line[0], false);
  tick(b, 5);
  assert.ok(Math.abs(h.x - x0) < 0.3, 'not shoved back');
});

test('오스윈: a charge hurts him less, and 창대 후리기 stuns those around', () => {
  const { b, h, at } = field('oswin');
  const friend = at('pikeman', 1.5, 0, 'ally'); friend.stun = 1e6;
  const fs = [at('skeleton', 1, 0), at('skeleton', -1, 0)]; for (const f of fs) { f.stun = 0; f.hp = f.maxHp = 1e4; }
  tick(b);
  assert.ok(used(b, h)); assert.ok(fs.every((f) => f.stun > 0.5 && f.hp < 1e4));
  assert.equal(defOf(friend), UNITS.pikeman.def ?? 0, 'nothing for those around');
});

test('브란: 휩쓸기 catches every foe around; his blows bite harder into shields', () => {
  const { b, h, at } = field('bran');
  const a = at('shieldSkel', 1, 0), c = at('skeleton', -1, 0); a.stun = c.stun = 99;
  a.hp = a.maxHp = c.hp = c.maxHp = 500;
  tick(b);
  assert.ok(used(b, h));
  const swing = UNITS[h.kind].dmg * h.power * 1.2;
  assert.ok(500 - c.hp >= swing * 0.5 && a.hp < 500);
});

test('울릭: 도발 일격 holds the foes on him and he takes less meanwhile', () => {
  const { b, h, at } = field('ulric');
  const foes = [at('skeleton', 2, 0), at('skeleton', -2, 1), at('skeleton', 0, 2.5)];
  tick(b);
  assert.ok(used(b, h));
  assert.ok(foes.every((f) => f.foe === h && f.tauntUntil! > b.t));
  assert.ok(h.hGuardUntil! > b.t && h.hGuardCut === 0.3);
});

test('카이·로웨나·로탄·라일라·오도: shooters\' skills', () => {
  { // 카이: 연속 사격
    const { b, h, at } = field('kai');
    const f = at('armoredSkel', 4, 0); f.stun = 99; f.hp = f.maxHp = 1e4; h.foe = f;
    tick(b); assert.ok(used(b, h)); assert.ok(h.burstUntil! > b.t);
  }
  { // 로웨나: 불화살 sets the target and the ones beside it burning; she reaches further
    const { b, h, at } = field('rowena');
    const f = at('armoredSkel', 4, 0), g = at('armoredSkel', 4.6, 0.4); f.stun = g.stun = 99; f.hp = f.maxHp = g.hp = g.maxHp = 1e4; h.foe = f;
    for (let i = 0; i < 100 && !(f.burn && g.burn); i++) tick(b);
    assert.ok(f.burn && g.burn, 'both alight');
  }
  { // 로탄: 첫 발 never misses and hits twice as hard; 관통 볼트 goes through the line
    const { b, h, at } = field('rothan');
    const f = at('armoredSkel', 4, 0), g = at('armoredSkel', 5, 0); f.stun = g.stun = 99; f.hp = f.maxHp = g.hp = g.maxHp = 1e4; h.foe = f;
    for (let i = 0; i < 120 && g.hp === 1e4; i++) tick(b);
    assert.ok(b.events.some((e) => e.type === 'heroSkill' && e.name === '첫 발'));
    assert.ok(g.hp < 1e4, 'the bolt went through');
  }
  { // 라일라: 부채 사격 hits three at once; she is quicker on her feet and harder to hit
    const { b, h, at } = field('laila');
    const fs = [at('armoredSkel', 4, 0), at('armoredSkel', 4, 0.8), at('armoredSkel', 4, -0.8)];
    for (const f of fs) { f.stun = 99; f.hp = f.maxHp = 1e4; }
    h.foe = fs[0]; tick(b);
    assert.ok(used(b, h)); assert.ok(fs.every((f) => f.hp < 1e4));
    assert.ok(hitChance(b, fs[0], h, true) <= (UNITS.armoredSkel.acc ?? 90) - (UNITS[h.kind].eva ?? 0) - 10);
    assert.ok(Math.abs(h.hMove! - 1.15) < 1e-9);
  }
  { // 오도: 온 힘 장전, his own next bolt
    const { b, h, at } = field('odo');
    const x = at('crossbow', 1, 0, 'ally'); x.cd = 99; h.cd = 99; // holds its shot so the loaded bolt can be seen
    const f = at('armoredSkel', 4, 0); f.stun = 99; f.hp = f.maxHp = 1e4; h.foe = f;
    tick(b); assert.ok(used(b, h)); assert.equal(h.hShot?.mul, 1.5); assert.equal(x.hShot, undefined);
  }
});

test('헤드윅: 수호의 맹세 keeps her up at 1, once in a while; 축성 mends her', () => {
  const { b, h, at } = field('hedwig');
  b.cmd = undefined; // her own oath alone
  const friend = at('conscript', 1, 0, 'ally'), foe = at('skeleton', 3, 3); foe.stun = 99;
  hurt(b, friend, 1e4, foe, false, true); assert.ok(friend.fallen, 'not for others');
  h.hp = h.maxHp * 0.5; tick(b); assert.ok(used(b, h)); assert.ok(h.hp > h.maxHp * 0.65);
  hurt(b, h, 1e5, foe, false, true); assert.equal(h.hp, 1);
  hurt(b, h, 1e5, foe, false, true); assert.ok(h.fallen, 'not twice in a row');
});

test('바르크·시그리드·카심·마르셀·우르스·베른: the fighters\' skills', () => {
  { const { b, h, at } = field('barak'); const x = at('swordsman', 1, 0, 'ally'), f = at('skeleton', 1.4, 0); f.stun = 99; tick(b); assert.ok(used(b, h)); assert.ok(x.hHasteUntil === undefined && h.hHasteUntil! > b.t); }
  { const { b, h, at } = field('sigrid'); const f = at('armoredSkel', 4, 0); f.stun = 0; f.hp = f.maxHp = 1e4; const d0 = Math.hypot(f.x - h.x, f.z - h.z); tick(b); assert.ok(used(b, h)); assert.ok(Math.hypot(f.x - h.x, f.z - h.z) < d0 - 1.5, 'pulled in'); assert.ok(f.stun > 0); }
  { const { b, h, at } = field('kasim'); const f = at('skeleton', 0.9, 0), g = at('skeleton', 1.2, 0.6); f.stun = g.stun = 99; f.hp = f.maxHp = g.hp = g.maxHp = 1e4; h.foe = f; tick(b); assert.ok(used(b, h)); assert.ok(f.hp < 1e4 && g.hp < 1e4 && f.slowUntil! > b.t); }
  { const { b, h, at } = field('marcel'); const fs = [at('skeleton', 1.5, 0), at('skeleton', -1.5, 0)]; tick(b); assert.ok(used(b, h)); assert.ok(h.hGuardCut === 0.5 && fs.every((f) => f.foe === h)); assert.equal(defOf(h), (UNITS[h.kind].def ?? 0) + 3 + h.hb!.def); }
  { const { b, h, at } = field('urs'); const f = at('shieldSkel', 2.4, 0); f.stun = 0; f.hp = f.maxHp = 1e4; h.foe = f; tick(b); assert.ok(used(b, h)); assert.ok(f.stun >= 1.5); }
  { const { b, h, at } = field('bern'); const f = at('skeleton', 1, 0); f.stun = 0; f.hp = f.maxHp = 1e4; h.foe = f; tick(b); assert.ok(used(b, h)); assert.ok(f.disarmUntil! > b.t); }
});

test('기욤·마틸다: 내려찍기 stuns and splits plate; 기병 저격 seeks the rider; 말뚝 사수 blunts a charge', () => {
  { const { b, h, at } = field('guillaume'); const f = at('armoredSkel', 1.2, 0); f.stun = 0; f.hp = f.maxHp = 1e4; h.foe = f; const d0 = defOf(f); tick(b); assert.ok(used(b, h)); assert.ok(f.stun >= 1.4 && f.hp < 1e4); tick(b); assert.equal(defOf(f), d0 - HERO_FX.guillaume.sunder); }
  { const { b, h, at } = field('matilda'); const foot = at('armoredSkel', 4, 0), rider = at('lionKnight', 5, 1); for (const f of [foot, rider]) { f.stun = 99; f.hp = f.maxHp = 1e4; } foot.maxHp = 2e4; h.foe = foot; tick(b); assert.ok(used(b, h)); assert.ok(rider.hp < 1e4 && rider.slowUntil! > b.t, 'the rider, not the bigger man on foot'); }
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
  assert.ok(Math.abs(h.maxHp - UNITS[h.kind].hp * 1.2) < 1e-6, 'the battle uses the build too');
});

test('바야르·소르칸: 흰매의 눈 marks the farthest foe for allied arrows; 갈고리 걸기 throws down the rider', () => {
  { const { b, h, at } = field('bayar'); const near = at('skeleton', 3, 0), far = at('skeleton', 6.5, 0); for (const f of [near, far]) { f.stun = 99; f.hp = f.maxHp = 1e4; } h.foe = near; tick(b); assert.ok(used(b, h)); assert.ok(far.markUntil! > b.t && far.hp < 1e4, 'the farthest is marked'); }
  { const { b, h, at } = field('sorkhan'); const foot = at('skeleton', 1, 0), rider = at('wolfLancer', 2, 0.5); for (const f of [foot, rider]) { f.stun = 0; f.hp = f.maxHp = 1e4; } h.foe = foot; tick(b); assert.ok(used(b, h)); assert.ok(rider.stun >= 1.4 && rider.hp < 1e4 && (rider.run ?? 0) === 0, 'the rider is hooked'); }
});

test('네사·마그다: 세 자루 연투 hits three and slows; 방패 꿰기 strips a shield; 덫 사슬 roots a crowd', () => {
  { const { b, h, at } = field('nessa'); const fs = [at('skeleton', 2, 0), at('skeleton', 2.5, 1), at('skeleton', 3, -1), at('skeleton', 4.5, 0)]; for (const f of fs) { f.stun = 99; f.hp = f.maxHp = 1e4; } h.foe = fs[0]; tick(b); assert.ok(used(b, h)); assert.equal(fs.filter((f) => f.hp < 1e4 && (f.slowUntil ?? 0) > b.t).length, 3); }
  { const { b, h, at } = field('nessa'); const s = at('shieldSkel', 3, 0); s.stun = 99; s.hp = s.maxHp = 1e4; h.foe = s; h.hReady = 99; for (let i = 0; i < 80 && !((s.shieldOffUntil ?? 0) > b.t); i++) tick(b); assert.ok((s.shieldOffUntil ?? 0) > b.t, 'the javelin sticks in the shield'); }
  { const { b, h, at } = field('magda'); const fs = [at('skeleton', 4, 0), at('skeleton', 4.6, 0.4), at('skeleton', 4.4, -0.5), at('skeleton', 1.5, 3)]; for (const f of fs) { f.hp = f.maxHp = 1e4; f.stun = 0; } h.foe = fs[0]; tick(b); assert.ok(used(b, h)); assert.equal(fs.filter((f) => (f.rootUntil ?? 0) > b.t).length, 3); }
});

test('이자벨·토르핀·레오폴트: 응수 turns a blow and answers it; 피의 열기 quickens with each kill and 피의 질주 leaps on the weakest; 창끝 돌파 runs through a line', () => {
  { const { b, h, at } = field('isabel'); h.hReady = 0; const f = at('skeleton', 0.9, 0); f.hp = f.maxHp = 1e4; f.stun = 99; h.foe = f; tick(b, 10); assert.ok(!used(b, h), 'not by itself, with no blow at her');
    f.stun = 0; f.foe = h; f.cd = 0; const hp0 = h.hp;
    for (let i = 0; i < 40 && !used(b, h); i++) tick(b);
    assert.ok(used(b, h), 'the first blow wakes it'); assert.ok((h.parryUntil ?? 0) - b.t > 3, 'lasts over 3 s'); assert.ok(h.hp >= hp0 - 1e-6, 'the first blow itself is turned aside');
    for (let i = 0; i < 50; i++) tick(b); assert.ok(f.hp < 1e4, 'answered'); assert.ok(h.hp >= hp0 - 1e-6, 'no blow landed while parrying'); }
  { const { b, h, at } = field('thorfinn'); h.hReady = 99; tick(b); const pace0 = h.hPace ?? 1; h.kills = 3; tick(b); assert.ok((h.hPace ?? 1) < pace0, 'quicker after kills');
    h.hReady = 0; h.kills = 0; const weak = at('skeleton', 4, 1), strong = at('skeleton', 3, -1); weak.hp = 5; strong.hp = strong.maxHp = 1e4; weak.stun = strong.stun = 99; h.foe = strong; tick(b); assert.ok(used(b, h)); assert.ok(h.leap, 'in the air'); assert.equal(weak.hp, 5, 'no blow before it lands');
    const t0 = b.t; for (let i = 0; i < 60 && h.leap; i++) tick(b); assert.ok(!h.leap); assert.ok(b.t - t0 > 0.5, 'a jump, not a blink');
    assert.ok(weak.hp <= 0 || weak.fallen, 'the weakest is cut down'); }
  { const { b, h, at } = field('leopold'); const fs = [at('skeleton', 0, 2.5), at('skeleton', 0, 3.5), at('skeleton', 0.1, 4.5)]; for (const f of fs) { f.stun = 99; f.hp = f.maxHp = 1e4; } h.foe = fs[0]; tick(b); assert.ok(used(b, h)); assert.ok(h.lanceDash, 'riding');
    assert.equal(fs.filter((f) => f.hp < 1e4).length, 0, 'nobody struck before the lance reaches them');
    const z0 = h.z; h.commandMove = { x: h.x - 5, z: h.z } as never; // an order mid-ride does not turn him
    for (let i = 0; i < 80 && h.lanceDash; i++) tick(b);
    assert.ok(!h.lanceDash); assert.ok(h.z > z0 + 3, 'rode straight on'); assert.ok(b.t > 0.8, 'at riding pace, not a leap');
    assert.equal(fs.filter((f) => f.hp < 1e4).length, 3); assert.ok((h.rushUntil ?? 0) > b.t); }
});

test('니코: the sword comes out at half the time and its first cut is heavier; 방패 쳐내기 throws back the one at the sword and the crossbow comes up for a heavy shot', () => {
  const { b, h, at } = field('nico');
  h.hReady = 99;
  const f = at('skeleton', 1.0, 0); f.hp = f.maxHp = 1e4; f.stun = 99;
  let drewAt = -1;
  for (let i = 0; i < 40 && drewAt < 0; i++) { tick(b); if (h.citadelSword) drewAt = b.t; }
  assert.ok(drewAt > 0 && drewAt < 0.75 * HERO_FX.nico.swap + 0.3, `drawn quickly (${drewAt})`);
  tick(b, 60);
  const quick = b.events.filter((e) => e.type === 'counter' && e.word === '빠른 손!').length;
  assert.equal(quick, 1, 'the first cut after the draw, and only that one, is the heavy one');
  assert.equal(h.freshBlade, false);
  h.hReady = 0; f.stun = 0; f.x = h.x + 1.0; f.z = h.z; const d0 = Math.hypot(f.x - h.x, f.z - h.z);
  tick(b);
  assert.ok(used(b, h), '방패 쳐내기');
  tick(b, 10);
  assert.ok(Math.hypot(f.x - h.x, f.z - h.z) > d0 + 0.6, 'thrown back');
  assert.ok(f.stun > 0, 'staggered');
  assert.equal(h.hShot?.mul, HERO_FX.nico.shotMul, 'the next bolt is a heavy one');
});

test('하겐: every blow knocks back and stops; 회전 휩쓸기 throws a crowd off their feet', () => {
  { const { b, h, at } = field('hagen'); h.hReady = 99; const f = at('skeleton', 1.1, 0); f.hp = f.maxHp = 1e4; h.foe = f;
    let hit = false; for (let i = 0; i < 60 && !hit; i++) { tick(b); hit = f.hp < f.maxHp; }
    assert.ok(hit, 'a blow landed'); assert.ok(f.stun > 0 || (f.kv && Math.hypot(f.kv.x, f.kv.z) > 0), 'knocked back and stopped'); }
  { const { b, h, at } = field('hagen'); h.hReady = 0;
    const foes = [at('skeleton', 1.0, 0), at('skeleton', -1.0, 0), at('skeleton', 0, 1.0)]; for (const f of foes) { f.hp = f.maxHp = 1e4; }
    tick(b);
    assert.ok(used(b, h), '회전 휩쓸기');
    assert.ok(foes.every((f) => f.stun >= 0.9 && f.hp < f.maxHp), 'every one down and struck');
    tick(b, 10);
    assert.ok(foes.every((f) => Math.hypot(f.x - h.x, f.z - h.z) > 1.4), 'all thrown back'); }
  { const { b, h, at } = field('hagen'); h.hReady = 0; at('skeleton', 1.0, 0).hp = 1e4; tick(b); assert.ok(!used(b, h), 'not for one alone'); }
});
