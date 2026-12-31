import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hireBoard, heroOffer, makeCamp, meritOf, newArmy, settle, startPerk } from './army.ts';
import { PERK_FX, RELIC_DROP, RUN_PERKS, RUN_PERK_LIST, UNITS, CAMPAIGN, type UnitKind } from './data.ts';
import { EQUIPMENT } from './equipment.ts';
import type { Place } from './route.ts';

const village = (): Place => ({ type: 'village', origin: 'coast', field: null, stock: 0, lane: 0, next: [] });
const won = (kills = 0, xp = new Map<number, number>()) => ({ won: true, kills: new Map([['skeleton' as UnitKind, kills]]), xp, heroKills: new Map(), fallen: [] as number[], fallenHeroes: [] as number[] });

test('특전 11개: all ready, each with a name and a note; three are offered', () => {
  assert.equal(RUN_PERK_LIST.length, 11);
  for (const id of RUN_PERK_LIST) assert.ok(RUN_PERKS[id].ready && RUN_PERKS[id].name && RUN_PERKS[id].note, id);
  assert.equal(PERK_FX.offered, 3);
});

test('노장의 경험: two first-tier recruits start a tier up; 대장장이 동행: a common piece to begin with', () => {
  const army = newArmy(2, ['conscript', 'conscript', 'conscript', 'conscript'], 5);
  startPerk(army, 'veterans');
  assert.equal(army.soldiers.filter((s) => (UNITS[s.kind].tier ?? 1) === 2).length, 2);
  assert.ok(army.soldiers.every((s) => s.xp === 0));
  const b = newArmy(2, ['conscript'], 5);
  startPerk(b, 'smith');
  const gear = Object.entries(b.equipmentInventory ?? {});
  assert.equal(gear.length, 1);
  assert.ok(EQUIPMENT[gear[0][0] as keyof typeof EQUIPMENT].tier <= 2, '장비 정리 뒤 가장 싼 단계 (2티어 이하)');
  const c = newArmy(2, ['conscript'], 5);
  startPerk(c, 'prisoners');
  assert.equal(c.prisoners, undefined, '포로 부대 is gone: the taken join as soldiers');
});

test('명성 높은 용병단: heroes stay at the inn more often', () => {
  const empty = (perk?: 'renown') => {
    let n = 0;
    for (let seed = 1; seed <= 400; seed++) { const a = newArmy(2, ['conscript'], seed); if (perk) a.perk = perk; if (!heroOffer(a, village()).length) n++; }
    return n / 400;
  };
  assert.ok(empty() > 0.32 && empty('renown') < 0.32, `${empty()} → ${empty('renown')}`);
});

test('고향의 지원: one more soldier for each people on the hiring board', () => {
  let plain = 0, home = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const a = newArmy(2, ['conscript'], seed), b = newArmy(2, ['conscript'], seed);
    b.perk = 'homeland';
    plain += hireBoard(a, village()).flat().filter(Boolean).length;
    home += hireBoard(b, village()).flat().filter(Boolean).length;
  }
  assert.ok(home - plain >= 40 * 2, `${plain} → ${home}`);
});

test('숙련된 지휘관: merits come 50% sooner', () => {
  const army = newArmy(2, ['conscript'], 3), h = army.heroes[0];
  h.history = { battles: 3, kills: 0, survived: 0, falls: 0, bestIsland: 0 };
  assert.equal(meritOf(h), 0);
  assert.equal(meritOf(h, false, true), 1, '3 battles × 1.5 reach the first step');
  h.history.battles = 10;
  assert.equal(meritOf(h), 1);
  assert.equal(meritOf(h, false, true), 2, '10 battles × 1.5 reach the second');
});

test('노련한 교관단: more experience; 전리품 사냥꾼 (an old save\'s perk) no longer pays a kill more', () => {
  const a = newArmy(2, ['conscript'], 3), b = newArmy(2, ['conscript'], 3);
  b.perk = 'drill';
  const sa = a.soldiers[0], sb = b.soldiers[0];
  settle(a, won(0, new Map([[sa.id, 50]])), false);
  settle(b, won(0, new Map([[sb.id, 50]])), false);
  assert.ok(sb.xp > sa.xp * 1.15, `${sa.xp} → ${sb.xp}`);
  const c = newArmy(2, ['conscript'], 3), d = newArmy(2, ['conscript'], 3);
  d.perk = 'plunder';
  const gc = settle(c, won(12), false).gold, gd = settle(d, won(12), false).gold;
  assert.equal(gd, gc, '경제 중복 정리: gold comes from economy relics and boss spoils only');
});

test('야전 의무대: the camp heals half the wounded on average; a twice-fallen soldier sometimes lives', () => {
  let healed = 0, total = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const a = newArmy(2, ['conscript', 'conscript', 'conscript'], seed);
    a.perk = 'medics';
    for (const s of a.soldiers) s.hurt = true;
    makeCamp(a, { type: 'camp', origin: null, field: null, stock: 1, lane: 0, next: [] }, 0);
    healed += a.soldiers.filter((s) => !s.hurt).length; total += 3;
  }
  assert.ok(Math.abs(healed / total - PERK_FX.medicsHeal) < 0.07, String(healed / total));
  let lived = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const a = newArmy(2, ['conscript'], seed);
    a.perk = 'medics';
    const s = a.soldiers[0]; s.hurt = true;
    settle(a, { ...won(), fallen: [s.id] }, false);
    if (a.soldiers.includes(s)) lived++;
  }
  assert.ok(lived > 20 && lived < 75, String(lived));
});

test('전쟁 상인 연줄: four spoils to choose from after an elite', () => {
  const army = newArmy(2, Array(6).fill('spearman'), 4);
  army.perk = 'dealer';
  settle(army, won(), false, true);
  assert.equal(army.offer!.length, RELIC_DROP.eliteOffer + PERK_FX.dealerSpoils);
});

test('조정: 노장 새 장마다 1명, 명성 고용비 -20%, 상인 유물 값 -15%', async () => {
  const { nextChapter, heroCostOf, price, priceFor } = await import('./army.ts');
  const a = newArmy(2, ['conscript', 'conscript', 'conscript', 'conscript'], 9);
  startPerk(a, 'veterans');
  nextChapter(a);
  assert.equal(a.soldiers.filter((s) => (UNITS[s.kind].tier ?? 1) === 2).length, 3);
  const b = newArmy(2, ['conscript'], 9), c = newArmy(2, ['conscript'], 9);
  c.perk = 'renown';
  assert.equal(heroCostOf(c), Math.round(heroCostOf(b) * PERK_FX.renownHire));
  c.perk = 'dealer';
  assert.equal(priceFor(c, 'bell'), Math.round(price('bell') * PERK_FX.dealerPrice));
});

test('개발자 모드 전투 승리: every foe falls and the battle ends won', async () => {
  const { startBattle, forceWin, step } = await import('./battle.ts');
  const { makeIsland } = await import('./island.ts');
  const b = startBattle(makeIsland(77), newArmy(1, ['conscript', 'conscript'], 77), 77);
  for (let i = 0; i < 60; i++) step(b, 0.05);
  forceWin(b);
  assert.equal(b.phase, 'over');
  assert.equal(b.won, true);
  assert.ok(b.units.filter((u) => u.side === 'enemy').every((u) => u.fallen));
  assert.ok(b.events.some((e) => e.type === 'end'));
});

test('항해: this run\u2019s island sits in the middle of its column, every course runs from shore to shore', async () => {
  const { chart, WORLD_W, course } = await import('./voyage.ts');
  const isles = chart(['dead', 'south']);
  assert.equal(isles.south.y, 0.5);
  assert.ok(isles.north.y < 0.5 && isles.west.y > 0.5);
  assert.equal(isles.dead.w, isles.south.w);
  assert.equal(isles.capital.w, isles.dead.w);
  for (const d of Object.values(isles)) assert.ok(d.x - d.w / 2 >= 0 && d.x + d.w / 2 < WORLD_W);
  const c = course('dead', 'south', isles);
  assert.ok(c[0][0] > isles.dead.x && c.at(-1)![0] < isles.south.x);
  assert.ok(course(null, 'dead', isles)[0][0] < isles.dead.x - isles.dead.w / 2);
});

test('계약 용병단 하나로: 용병 계약서 and 용병대장의 금화 자루 bring the same company, at the second wave', async () => {
  const { battleMercs, mercCompany } = await import('./army.ts');
  const { MERCS, PROMOTIONS, ORIGINS } = await import('./data.ts');
  const { routePeoples } = await import('./route.ts');
  const poor = newArmy(1, ['conscript'], 5); poor.relics = ['contract']; poor.gold = MERCS.fee - 1;
  assert.deepEqual(battleMercs(poor), [], 'no fee in the purse: none come');
  const rich = newArmy(1, ['conscript'], 5); rich.relics = ['contract']; rich.gold = 100;
  assert.equal(battleMercs(rich).length, MERCS.standing);
  // paid only after a fight the company came to
  const g0 = rich.gold;
  settle(rich, { ...won(), won: false }, false);
  assert.equal(rich.gold, g0, 'not charged when none came');
  settle(rich, { ...won(), won: false, mercs: { n: 3, came: true, lost: 0, routed: false, alive: [] } } as never, false);
  assert.equal(rich.gold, g0 - MERCS.fee);
  // 용병대장의 금화 자루: unpaid, and a step above the road's recruits
  const lord = newArmy(1, ['conscript'], 5); lord.relics = ['captainPurse']; lord.gold = 0;
  const base = new Set(routePeoples(lord.route).flatMap((o) => PROMOTIONS[ORIGINS[o].recruit] ?? []));
  const kinds = battleMercs(lord);
  assert.equal(kinds.length, MERCS.standing);
  assert.ok(kinds.every((k) => !base.has(k)), kinds.join());
  assert.ok(mercCompany(lord).every((k) => !base.has(k)), 'the company hired on the road comes a step higher too');
  // a company bought on the road goes in its place
  rich.contract = ['conscript', 'conscript', 'conscript', 'conscript', 'conscript', 'conscript'];
  assert.equal(battleMercs(rich).length, 6);
  const g1 = rich.gold;
  settle(rich, { ...won(), won: false, mercs: { n: 6, came: true, lost: 0, routed: false, alive: [] } } as never, false);
  assert.equal(rich.gold, g1, 'the road company is paid for already');
});

test('보스 전리품: two per boss, never drawn as ordinary spoils, each with a picture', async () => {
  const { RELICS, RELIC_LIST, bossRelics } = await import('./data.ts');
  const { existsSync } = await import('node:fs');
  const { BOSS_DOCTRINE } = await import('./data.ts'); // 유물 재분류: a boss whose relic became an awakening offers its doctrine first instead
  for (const r of ['dead', 'north', 'south', 'west', 'white', 'lion', 'wolf']) assert.ok(bossRelics(r).length + (BOSS_DOCTRINE[r] ? 1 : 0) >= 1, r);
  for (const r of RELIC_LIST) assert.ok(existsSync(new URL(`../public/assets/relics/${r}.webp`, import.meta.url)), r);
  for (let seed = 1; seed <= 40; seed++) {
    const a = newArmy(2, Array(6).fill('spearman'), seed);
    settle(a, won(), false, true);
    assert.ok(a.offer!.every((r) => RELICS[r].tier < 4));
  }
});

test('보스 전리품 at work: the helm saves the 총대장 once, sail and crescent (the purse: see 계약 용병단 하나로)', async () => {
  const { startBattle, hurt } = await import('./battle.ts');
  const { makeIsland } = await import('./island.ts');
  const { UNITS } = await import('./data.ts');
  const a = newArmy(2, ['conscript'], 8); a.relics = ['generalHelm', 'captainPurse', 'redSail'];
  const b = startBattle(makeIsland(8), a, 8);
  const hero = b.units.find((u) => u.hero && u.side === 'ally')!, foe = b.units.find((u) => u.side === 'enemy') ?? { ...hero, side: 'enemy' as const, id: 999, hero: false };
  assert.equal(b.cmd!.id, hero.id, '총대장'); b.cmd!.way = 'focus';
  hurt(b, hero, hero.maxHp * 5, foe as typeof hero, false, true);
  assert.ok(!hero.fallen && Math.abs(hero.hp - hero.maxHp * 0.5) < 1e-6);
  hurt(b, hero, hero.maxHp * 5, foe as typeof hero, false, true);
  assert.ok(hero.fallen, 'only once a fight');
  const rich = newArmy(2, ['conscript'], 8), plain = newArmy(2, ['conscript'], 8); rich.relics = ['goldCrescent'];
  const res = { ...won(20) };
  assert.equal(settle(rich, res, false).gold, Math.round(settle(plain, res, false).gold * 1.25));
});

test('족장의 철퇴: 도끼병의 세 번째 타격이 기절시키고, 검병은 아니다. 장비로 가진 저장은 유물로 옮긴다', async () => {
  const { startBattle, hurt, addUnitAt } = await import('./battle.ts');
  const { makeIsland } = await import('./island.ts');
  const { fixEquipment } = await import('./army.ts');
  const a = newArmy(2, ['conscript'], 8); a.heroes[0].equipment = 'jarlMace'; a.equipmentInventory = { generalHelm: 1 };
  const gold = a.gold; fixEquipment(a); fixEquipment(a);
  assert.deepEqual([...a.relics].sort(), ['generalHelm', 'jarlMace']); assert.equal(a.heroes[0].equipment, undefined); assert.equal(a.gold, gold);
  const b = startBattle(makeIsland(8), a, 8), h = b.units.find((u) => u.hero)!;
  for (const [kind, stuns] of [['axeman', true], ['swordsman', false]] as const) {
    const by = addUnitAt(b, 'ally', kind, h.x, h.z), foe = addUnitAt(b, 'enemy', 'conscript', h.x + 1, h.z); foe.hp = foe.maxHp = 1e5;
    for (let i = 0; i < 2; i++) hurt(b, foe, 10, by, false);
    assert.equal(foe.stun, 0);
    hurt(b, foe, 10, by, false);
    assert.equal(foe.stun > 0, stuns, kind);
  }
});
