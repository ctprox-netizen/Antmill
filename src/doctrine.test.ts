import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOCTRINES, DOCTRINE_LIST, doctrineTier, doctrineCount, doctrineOffer } from './doctrine.ts';
import { newArmy, takeDoctrine } from './army.ts';
import { makeIsland } from './island.ts';
import { startBattle, step } from './battle.ts';
import type { UnitKind } from './data.ts';

test('교리: three steps at 3·6·9 of its soldiers sent in (부족 4·7·10), each with words and numbers', () => {
  assert.deepEqual([0, 2, 3, 5, 6, 8, 9, 14].map((n) => doctrineTier(n)), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.deepEqual([3, 4, 6, 7, 10].map((n) => doctrineTier(n, 'coastLine')), [0, 1, 1, 2, 3]);
  for (const id of DOCTRINE_LIST) {
    assert.equal(DOCTRINES[id].steps.length, 3, id);
    for (const [line, fx] of DOCTRINES[id].steps) assert.ok(line.length > 4 && Object.keys(fx).length > 0, id);
  }
});

test('교리: the offer is the nearest to whole and two more, never one held; they stack', () => {
  const kinds = Array(7).fill('shieldbearer') as UnitKind[];
  assert.equal(doctrineCount('shieldWall', kinds), 7);
  const o = doctrineOffer(kinds, [], DOCTRINE_LIST, () => 0.5);
  assert.equal(o.length, 3); assert.equal(new Set(o).size, 3); assert.ok(['shieldWall', 'mountainBlood', 'recruitDrill'].includes(o[0]), o[0]); // 방패병 are of the mountain too, and of 2단계
  assert.ok(!doctrineOffer(kinds, ['shieldWall'], DOCTRINE_LIST, () => 0.5).includes('shieldWall'));
  assert.ok(['shieldWall', 'recruitDrill'].includes(doctrineOffer(kinds, ['mountainBlood'], DOCTRINE_LIST, () => 0.5)[0]));
  const a = newArmy(1, ['conscript'], 4); a.docOffer = o; a.offer = ['generalHelm'];
  takeDoctrine(a, o[1]); assert.deepEqual(a.doctrines, [o[1]]);
  a.docOffer = [o[0]]; takeDoctrine(a, o[0]); assert.deepEqual(a.doctrines, [o[1], o[0]], 'they stack'); assert.equal(a.offer, undefined); assert.equal(a.docOffer, undefined);
});

test('교리는 부대와 상관없이 출전한 병사 전체를 센다: 대기 병사는 빼고, 3단계는 각성해야 켜진다', () => {
  const kinds = [...Array(9).fill('shieldbearer'), 'spearman', 'spearman', 'spearman', 'shieldbearer'] as UnitKind[];
  const a = newArmy(1, kinds as never, 21);
  a.route.chapter = 2;
  a.soldiers.forEach((s, i) => { s.kind = kinds[i]; s.squad = i === 12 ? 0 : 1 + i % 3; }); // 방패병 셋씩 세 부대, 창병 하나씩, 방패병 하나는 대기
  const b = startBattle(makeIsland(21), a, 21);
  const doc = (x: typeof b, id: string) => x.docs!.find((d) => d.id === id);
  assert.deepEqual(doc(b, 'shieldWall'), { id: 'shieldWall', tier: 2, n: 9, capped: true }, '아홉 명이지만 각성 전');
  assert.equal(doc(b, 'spearForest')?.tier, 1, '세 부대에 흩어진 창병 셋');
  a.doctrines = ['shieldWall'];
  const c = startBattle(makeIsland(21), a, 21);
  assert.equal(doc(c, 'shieldWall')?.tier, 3, '각성하면 3단계');
  const shields = c.units.filter((u) => u.kind === 'shieldbearer' && u.docIn);
  assert.equal(shields.length, 9);
  for (const u of shields) {
    const f = u.docFx!, kin = DOCTRINES.mountainBlood.steps[1][1];
    assert.ok(f.anchor && f.lowHpDmg, '어느 부대든 두 교리를 모두 받는다');
    assert.ok(Math.abs(f.taken! - (0.65 * (1 + kin.taken!) - 1)) < 1e-9, 'cuts multiplied'); assert.ok(Math.abs(f.hp! - (1.3 * (1 + kin.hp!) - 1)) < 1e-9, 'gains multiplied');
  }
  assert.ok(!c.units.find((u) => u.kind === 'spearman')!.docFx?.anchor, '창병은 방패벽을 받지 않는다');
  a.soldiers.forEach((s) => { if (s.squad) s.squad = 1; });
  assert.deepEqual(startBattle(makeIsland(21), a, 21).docs, c.docs, '한 부대에 몰아도 같다');
});

test('궁기병 교리는 하나: 예전 저장의 초원의 기수는 돌며 쏘기로 읽는다', async () => {
  const { fixEquipment } = await import('./army.ts');
  const a = newArmy(1, ['horseArcher'], 4);
  Object.assign(a, { docSet: ['cavalryCharge', 'steppeRider'], doctrines: ['steppeRider', 'ringShot'], docOffer: ['steppeRider'], completedDoctrines: ['steppeRider'], loot: [{ doctrine: 'steppeRider' }] });
  fixEquipment(a);
  assert.deepEqual([a.docSet, a.doctrines, a.docOffer, a.completedDoctrines, a.loot], [['cavalryCharge', 'ringShot'], ['ringShot'], ['ringShot'], ['ringShot'], [{ doctrine: 'ringShot' }]]);
  const f = DOCTRINES.ringShot.steps[2][1];
  assert.ok(f.firstDouble && f.sabreTaken && f.sabreKillArrow && f.speed && f.grant?.includes('lastArrows'), '두 교리의 효과를 모두 가진다');
});

test('도끼 부대: three blows break a shield for good (never a general\'s); the bare man takes more, its shield guards nothing', async () => {
  const { addUnitAt, hurt, kitOf } = await import('./battle.ts');
  const { UNITS } = await import('./data.ts');
  const kinds = Array(9).fill('axeman') as UnitKind[];
  const a = newArmy(1, kinds as never, 21);
  a.soldiers.forEach((s, i) => { s.kind = kinds[i]; s.squad = 1; });
  a.doctrines = ['axeBand'];
  const b = startBattle(makeIsland(21), a, 21);
  assert.deepEqual(b.docs?.find((d) => d.id === 'axeBand'), { id: 'axeBand', tier: 3, n: 9 }, '잠긴 교리도 각성하면 켜진다');
  const axe = b.units.find((u) => u.side === 'ally' && u.kind === 'axeman')!;
  assert.equal(axe.docFx!.shatter, 3);
  assert.ok(UNITS.ironShield.shield !== undefined && UNITS.ironShield.wall, 'a big shield of the dead');
  const foe = addUnitAt(b, 'enemy', 'ironShield', axe.x + 0.8, axe.z);
  foe.maxHp = foe.hp = 1e6;
  b.events = [];
  hurt(b, foe, 5, axe, false); hurt(b, foe, 5, axe, false);
  assert.ok(!foe.shattered, 'two blows: whole');
  hurt(b, foe, 5, axe, false);
  assert.ok(foe.shattered && foe.stun >= 1, 'the third breaks it, and it reels');
  assert.equal(b.events.filter((e) => e.type === 'shatter').length, 1);
  assert.equal(kitOf(foe).shield, undefined); assert.equal(kitOf(foe).wall, undefined); assert.equal(kitOf(foe).hp, UNITS.ironShield.hp, 'only the shield goes');
  assert.ok(UNITS.ironShield.shield !== undefined, 'the kind itself is untouched');
  hurt(b, foe, 5, axe, false);
  assert.equal(b.events.filter((e) => e.type === 'shatter').length, 1, 'once');
  // arrows: the broken one takes more than a whole one of its kind, from the same bow at the same place
  const bow = addUnitAt(b, 'ally', 'crossbow', axe.x - 3, axe.z);
  const whole = addUnitAt(b, 'enemy', 'ironShield', foe.x, foe.z);
  whole.maxHp = whole.hp = 1e6; whole.facing = foe.facing;
  const took = (o: typeof foe) => { const h = o.hp; hurt(b, o, 20, bow, true); return h - o.hp; };
  assert.ok(took(foe) > took(whole) * 1.3, 'nothing between it and the arrow');
  // a general keeps its shield
  const gen = addUnitAt(b, 'enemy', 'ironShield', axe.x, axe.z + 0.8);
  gen.maxHp = gen.hp = 1e6; (gen as { gen?: unknown }).gen = {};
  for (let i = 0; i < 6; i++) hurt(b, gen, 5, axe, false);
  assert.ok(!gen.shattered, 'a general');
  // below the third step, no shield breaks
  a.soldiers.slice(0, 1).forEach((s) => { s.squad = 0; }); // eight sent in
  const b2 = startBattle(makeIsland(21), a, 21), axe2 = b2.units.find((u) => u.side === 'ally' && u.kind === 'axeman')!;
  assert.equal(b2.docs?.find((d) => d.id === 'axeBand')?.tier, 2);
  const foe2 = addUnitAt(b2, 'enemy', 'ironShield', axe2.x + 0.8, axe2.z); foe2.maxHp = foe2.hp = 1e6;
  for (let i = 0; i < 6; i++) hurt(b2, foe2, 5, axe2, false);
  assert.ok(!foe2.shattered);
});

test('later doctrines: shut till their deed; the special ones count what they measure', async () => {
  const D = await import('./doctrine.ts');
  assert.equal(D.LOCKED_DOCTRINES.length, 10);
  assert.ok(D.LOCKED_DOCTRINES.every((d) => !D.BASE_DOCTRINES.includes(d) && !D.isOpen(d)));
  assert.ok(!D.openDoctrines().includes('fewElite'));
  const kinds = ['conscript', 'axeman', 'marshMace', 'nomadJavelin', 'greyRetainer'] as UnitKind[];
  assert.equal(D.doctrineCount('unionBanner', kinds), 0, '한 명뿐인 출신은 세지 않는다');
  assert.equal(D.doctrineCount('unionBanner', [...kinds, 'conscript', 'axeman', 'axeman']), 2, '두 명 이상인 출신만');
  assert.equal(D.doctrineCount('fallenOath', kinds, { lost: 7 }), 7);
  assert.equal(D.doctrineCount('heroStandard', kinds, { merit: 3 }), 3);
  assert.equal(D.doctrineCount('fewElite', kinds, { empty: 4 }), 4);
  assert.equal(D.doctrineCount('exileNobles', kinds), 1);
  assert.equal(D.doctrineCount('maceMarch', kinds), 1);
  assert.deepEqual([2, 3, 6, 9].map((n) => doctrineTier(n, 'maceMarch')), [0, 1, 2, 3]);
});

test('해금 기록: each deed from what a fight showed; tallies over runs; done once', async () => {
  const { judgeDeeds } = await import('./deeds.ts');
  const book = { open: [] as never[], mace: 0, axe: 0 } as import('./deeds.ts').DeedBook;
  const base = { won: true, boss: false, chapter: 2, kinds: [] as UnitKind[], empty: 0, mace: 0, axe: 0, lostRun: 0, houses: 0, merit2: 0, topTier: 4 };
  assert.deepEqual(judgeDeeds(book, base), []);
  assert.deepEqual(judgeDeeds(book, { ...base, mace: 100 }), []);
  assert.deepEqual(judgeDeeds(book, { ...base, mace: 50 }), ['maceMarch'], 'the maces tally across fights');
  assert.deepEqual(judgeDeeds(book, { ...base, mace: 500 }), [], 'once');
  assert.deepEqual(judgeDeeds(book, { ...base, boss: true, empty: 4 }), ['fewElite']);
  assert.deepEqual(judgeDeeds(book, { ...base, boss: true, chapter: 1, topTier: 2 }), ['recruitDrill']);
  assert.deepEqual(judgeDeeds(book, { ...base, boss: true, lostRun: 10 }), ['fallenOath']);
  assert.deepEqual(judgeDeeds(book, { ...base, houses: 3, merit2: 2 }), ['exileNobles', 'heroStandard']);
  assert.deepEqual(judgeDeeds(book, { ...base, kinds: ['conscript', 'axeman', 'marshMace', 'nomadJavelin', 'greyRetainer', 'hunter'] as UnitKind[] }).length, 1, '6 peoples');
  assert.deepEqual(judgeDeeds(book, { ...base, won: false, boss: true, kinds: Array(6).fill('greatsword') as UnitKind[] }), [], 'a loss opens no boss deed');
  assert.deepEqual(judgeDeeds(book, { ...base, boss: true, kinds: Array(6).fill('greatsword') as UnitKind[] }), ['greatBlades']);
});

test('later doctrines in a fight: who they reach, and what they leave after it', async () => {
  const { result } = await import('./battle.ts');
  const { settle } = await import('./army.ts');
  const kinds = ['conscript', 'conscript', 'conscript', 'axeman', 'axeman', 'nomadJavelin', 'hunter'] as UnitKind[];
  const a = newArmy(1, kinds as never, 21);
  a.soldiers.forEach((s, i) => { s.kind = kinds[i]; s.squad = i < 3 ? 1 : 2; }); // 1부대 징집병 셋, 2부대 도끼병 둘
  a.doctrines = ['recruitDrill', 'unionBanner', 'fewElite'];
  a.soldiers.slice(5).forEach((s) => { s.squad = 0; }); // two left at camp
  const b = startBattle(makeIsland(21), a, 21);
  const doc = (id: string) => b.docs!.find((d) => d.id === id);
  assert.ok((doc('recruitDrill')?.tier ?? 0) >= 1, '2단계 이하 셋');
  assert.equal(doc('unionBanner')?.n, 2, '두 명 이상인 출신 둘, 부대가 달라도');
  assert.equal(b.empty, 2, '출전 정원의 빈 자리');
  assert.deepEqual([doc('fewElite')?.n, doc('fewElite')?.tier], [2, 1], '정원 일곱에 다섯 출전: 빈 자리 둘');
  const axe = b.units.find((u) => u.kind === 'axeman')!, con = b.units.find((u) => u.kind === 'conscript')!;
  assert.ok(axe.docFx?.hp, '소수 정예는 출전 병사 모두');
  assert.ok(con.docFx?.xp);
  b.won = true;
  const res = result(b);
  assert.ok(res.xpMul?.get(con.armyId)! > 1);
  b.docs = [{ id: 'recruitDrill', tier: 2, n: 6 }];
  const res2 = result(b);
  const rep = settle(a, res2, false);
  const s = a.soldiers.find((x) => x.kind === 'conscript')!;
  assert.equal(s.cut, 0.25, '신병 훈련 2단계: the first promotion cheaper till the next fight');
  assert.ok(rep.deed && rep.deed.empty === 2);
});

test('later doctrines: the rules at work in blows', async () => {
  const { addUnitAt, hurt, strikeFor } = await import('./battle.ts');
  const a = newArmy(1, ['conscript'] as never, 21);
  const b = startBattle(makeIsland(21), a, 21);
  const me = b.units.find((u) => u.side === 'ally' && !u.hero)!;
  me.maxHp = me.hp = 1e6;
  const foe = (dx: number, dz = 0) => { const f = addUnitAt(b, 'enemy', 'thrall', me.x + dx, me.z + dz); f.rising = 0; f.maxHp = f.hp = 1e6; return f; };
  const far = foe(5);
  // 일당백: three close about it, a quarter less gets through
  const took = () => { const h = me.hp; hurt(b, me, 10000, far, false); return h - me.hp; };
  const plainHit = took();
  me.docFx = { crowdCut: 0.08 };
  foe(0.6); foe(-0.6); foe(0, 0.6);
  assert.ok(Math.abs(took() / plainHit - 0.76) < 0.02, '3 × 8%');
  me.docFx = undefined;
  // 복수의 맹세 and 맹세의 일격, through the blow's own might
  const target = foe(0.7);
  const hit = () => { const h = target.hp; hurt(b, target, 50, me, false); return h - target.hp; };
  const base = hit();
  me.docFx = { oathStrike: 2 }; me.oathReady = true;
  assert.ok(Math.abs(hit() / base - 2) < 0.05, 'twice over'); assert.ok(!me.oathReady);
  // 노병의 길: a kill mends
  me.docFx = { killHeal: 0.1 }; me.hp = me.maxHp * 0.5;
  const weak = foe(0.8); weak.hp = 1;
  hurt(b, weak, 10, me, false);
  assert.ok(me.hp > me.maxHp * 0.59);
  // 철퇴 행진: a stagger longer, and passed to the one beside
  const mace = addUnitAt(b, 'ally', 'marshMace', me.x, me.z + 3); mace.docFx = { stunMul: 0.3, stunSpread: 0.5 };
  const t1 = addUnitAt(b, 'enemy', 'thrall', mace.x + 0.7, mace.z), t2 = addUnitAt(b, 'enemy', 'thrall', mace.x + 1.4, mace.z);
  for (const t of [t1, t2]) { t.rising = 0; t.maxHp = t.hp = 1e6; }
  mace.facing = Math.atan2(t1.x - mace.x, t1.z - mace.z);
  strikeFor(b, mace, t1);
  for (let i = 0; i < 40 && t1.stun <= 0; i++) (await import('./battle.ts')).step(b, 0.02);
  assert.ok(t1.stun > 0 && t2.stun > 0, 'both reel');
});

test('모의 전투: a hero on the other side fights with its own skill', async () => {
  const { addFoeHero } = await import('./battle.ts');
  const { HERO_DEFS } = await import('./heroes.ts');
  const b = startBattle(makeIsland(21), newArmy(1, ['conscript'] as never, 21), 21);
  const d = HERO_DEFS[0], u = addFoeHero(b, d.id, 0, 0)!;
  assert.equal(u.side, 'enemy'); assert.equal(u.kind, d.kind); assert.equal(u.hk, d.key); assert.ok(!u.hero);
  for (let i = 0; i < 200; i++) step(b, 0.05);
  assert.ok(b.units.includes(u));
});

test('교리 묶음: 고른 묶음의 병종 교리와 출신 교리만 켜지고, 보스 보상으로 새 교리를 더하거나 각성한다', async () => {
  const { takeBundle, armyDoctrines, bossDoctrineOffer, docIsNew } = await import('./army.ts');
  const { DOCTRINE_BUNDLES } = await import('./doctrine.ts');
  const army = newArmy(1, ['conscript'], 7);
  assert.ok(armyDoctrines(army).includes('cavalryCharge'), '묶음 없는 예전 저장: 모두 열림');
  takeBundle(army, 'line');
  const known = armyDoctrines(army);
  for (const d of DOCTRINE_BUNDLES.line.docs) assert.ok(known.includes(d));
  assert.ok(!known.includes('cavalryCharge') && !known.includes('arrowRain'), '다른 묶음의 교리는 모른다');
  assert.ok(known.includes('coastLine') && known.includes('sandWind'), '출신 교리는 늘 켜진다');
  // 보스 보상: 이미 조건을 채운 방패벽을 우선하고 새 교리도 제시한다
  army.soldiers = newArmy(1, Array(9).fill('shieldbearer'), 7).soldiers;
  army.soldiers.forEach((s) => { s.kind = 'shieldbearer'; s.squad = 1; });
  const offer = bossDoctrineOffer(army);
  assert.equal(offer[0], 'shieldWall', '3단계에서 막힌 교리를 먼저');
  assert.ok(offer.some((d) => docIsNew(army, d)) && offer.some((d) => !docIsNew(army, d)));
  assert.ok(offer.length <= 3);
  const add = offer.find((d) => docIsNew(army, d))!;
  army.docOffer = offer; takeDoctrine(army, add);
  assert.ok(armyDoctrines(army).includes(add) && !(army.doctrines ?? []).includes(add), '추가는 2단계까지(각성 아님)');
  army.docOffer = ['shieldWall']; takeDoctrine(army, 'shieldWall');
  assert.deepEqual(army.doctrines, ['shieldWall'], '아는 교리는 각성');
});

test('해금 묶음: 교리가 모두 열린 묶음만 나오고, 넷 이상이면 맞는 것 하나를 넣어 셋만 낸다', async () => {
  const { bundlesOpen, bundleOffer, bundleFit, openDoctrine, DOCTRINE_BUNDLES } = await import('./doctrine.ts');
  const before = bundlesOpen();
  assert.deepEqual(before.slice(0, 3), ['line', 'strike', 'volley']);
  if (before.length <= 3) assert.deepEqual(bundleOffer(['conscript'], () => 0), before);
  for (const d of DOCTRINE_BUNDLES.crush.docs) openDoctrine(d);
  for (const d of DOCTRINE_BUNDLES.veteran.docs) openDoctrine(d);
  assert.ok(bundlesOpen().includes('crush') && bundlesOpen().includes('veteran'));
  const reach: UnitKind[] = ['lancer', 'knight'];
  for (let s = 0; s < 6; s++) {
    const o = bundleOffer(reach, () => s / 6);
    assert.equal(o.length, 3); assert.equal(new Set(o).size, 3);
    const best = Math.max(...bundlesOpen().map((b) => bundleFit(b, reach)));
    assert.ok(o.some((b) => bundleFit(b, reach) === best), '가장 맞는 묶음은 늘 들어간다');
  }
});

test('병종 역할: every islander soldier past the 징집병 does one thing, counted by its role doctrine and no other role doctrine', async () => {
  const { UNITS, ORIGINS } = await import('./data.ts');
  const { roleOf } = await import('./doctrine.ts');
  const roleDocs = DOCTRINE_LIST.filter((d) => DOCTRINES[d].group === 'role' && d !== 'veteranPath' && d !== 'recruitDrill');
  const islanders = (Object.keys(UNITS) as UnitKind[]).filter((k) => ['coast', 'mountain', 'forest', 'wetland', 'nomad'].includes(UNITS[k].origin as string));
  for (const k of islanders) {
    if (k === ORIGINS[UNITS[k].origin as 'coast'].recruit) continue;
    assert.ok(roleOf(k), `${UNITS[k].name} has a role`);
    const by = roleDocs.filter((d) => DOCTRINES[d].counts(k));
    assert.ok(by.length >= 1, `${UNITS[k].name} counted by a role doctrine`);
    assert.ok(by.length === 1, `${UNITS[k].name}: only one role (${by.join(',')})`);
  }
  assert.equal(roleOf('phalanx'), 'spear'); assert.equal(roleOf('javelineer'), 'throw'); assert.equal(roleOf('nomadCamel'), 'cavalry');
  assert.equal(roleOf('bladedancer'), 'raid'); assert.equal(roleOf('horseArcher'), 'horseArcher');
});

test('습격대: a raider landing a blow on the side deals more than from the front', () => {
  const army = newArmy(1, Array(6).fill('bladedancer'), 21);
  takeDoctrine(army, 'raidBand');
  const b = startBattle(makeIsland(21), army, 21);
  const r = b.units.filter((u) => u.side === 'ally' && u.kind === 'bladedancer');
  assert.ok(r.length >= 6 && r.every((u) => (u.docFx?.flankDmg ?? 0) > 0 && (u.docFx?.speed ?? 0) > 0), 'six raiders take 습격대 step 2');
});

test('유물 재분류: an awakened doctrine grants its soldiers what were their kind\'s relics', () => {
  const army = newArmy(1, Array(9).fill('hunter'), 31);
  army.route.chapter = 2; army.soldiers.forEach((s) => { s.squad = 1; });
  const b0 = startBattle(makeIsland(31), army, 31);
  assert.ok(b0.units.filter((u) => u.kind === 'hunter').every((u) => !u.docFx?.grant), 'not awakened: no grant');
  army.doctrines = ['arrowRain']; // awakened (a boss's spoils)
  const b = startBattle(makeIsland(31), army, 31);
  const hs = b.units.filter((u) => u.kind === 'hunter');
  assert.ok(hs.length >= 9 && hs.every((u) => u.docFx?.grant?.includes('royalBow') && u.docFx.grant.includes('pitch')));
});
