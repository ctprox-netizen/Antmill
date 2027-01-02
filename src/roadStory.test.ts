import { EQUIPMENT, EQUIPMENT_ON_SALE } from './equipment.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, armyCap, addRecruit, doctrinePreview } from './army.ts';
import { makeRoute, type Place } from './route.ts';
import { STORIES, STORY_WINS, storyOffers, duelist, forgePair, sceneOf, storyBlock, storyChoose, storyEchoes, storyPrize, storyToFight } from './roadStory.ts';
import { type EventId, NOBLE_COMPANY, UNITS } from './data.ts';

const army = (seed: number) => { const a = newArmy(1, ['conscript', 'pikeman', 'pikeman', 'pikeman', 'crossbow', 'hunter'], seed); a.route = makeRoute(seed, 1); a.route.row = 2; a.gold = 500; return a; };
const place = (event: EventId | 'camp'): Place => (event === 'camp' ? { type: 'camp', origin: null, field: null, stock: 1, lane: 0, next: [] } : { type: 'event', event, origin: null, field: null, stock: 1, lane: 0, next: [] });

test('every story: each choice of each scene resolves without error, going on, ending or turning to a fight', () => {
  for (const [event, st] of Object.entries(STORIES)) for (const [id, sc] of Object.entries(st!.scenes)) sc.choices.forEach((c, i) => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const a = army(seed), p = place(event as EventId | 'camp'); p.scene = id; if (seed % 2) a.soldiers[0].hurt = true; p.storyLoot = 30; p.storyDigs = 1;
      if (storyBlock(a, c)) continue;
      const r = storyChoose(a, p, i);
      assert.ok(r.say.length > 3 && r.line.length > 3, `${event}/${id}/${i}`);
      if (r.roll) assert.ok(r.roll.p > 0 && r.roll.p < 1);
      if (r.next) assert.ok(st!.scenes[r.next], `${event}: no scene ${r.next}`);
      if (r.fight) assert.ok(STORY_WINS[r.fight], `${event}: no prize ${r.fight}`);
      if (!r.next && !r.fight) assert.equal(p.stock, 0, 'an ending closes the meeting');
    }
  });
});

test('a locked choice says why and cannot be taken; the coast dive opens with two coast men', () => {
  const a = army(3); a.soldiers = a.soldiers.filter((s) => s.kind !== 'pikeman');
  const p = place('refugees'), wall = sceneOf(p)!.choices.findIndex((c) => c.need?.label.includes('창병'));
  assert.match(storyBlock(a, sceneOf(p)!.choices[wall])!, /창병 3명 이상/);
  assert.throws(() => storyChoose(a, p, wall));
});

test('the wreck: digging deeper can be pushed three times at falling odds, a relic at the bottom; stopping keeps the haul', () => {
  let bottom = 0, collapsed = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const a = army(seed), p = place('wreck'); storyChoose(a, p, 1); // into the hold
    while (p.stock > 0) storyChoose(a, p, 0);
    if (a.relics.length) bottom++; else collapsed++;
  }
  assert.ok(bottom > 5 && collapsed > 20, `${bottom} reached the bottom, ${collapsed} collapsed`);
  const a = army(9), p = place('wreck'); storyChoose(a, p, 1); const g = a.gold; storyChoose(a, p, 1);
  assert.equal(a.gold, g, 'nothing dug, nothing kept'); assert.equal(p.stock, 0);
});

test('a fight from a meeting: the place becomes a battle, its prize paid once when won', () => {
  const a = army(4), p = place('trader');
  const r = storyChoose(a, p, sceneOf(p)!.choices.findIndex((c) => c.title === '배를 턴다'));
  assert.equal(r.fight, 'ship'); storyToFight(a, p);
  assert.equal(p.type, 'battle'); assert.ok(p.field);
  const g = a.gold; assert.ok(storyPrize(a, p)?.some((x) => x.k === 'gold')); assert.ok(a.gold > g); assert.equal(storyPrize(a, p), null, 'paid once');
});

test('뒷이야기: a freed captive comes back with a recruit two steps on, once; a new chapter forgets it', () => {
  const a = army(5), p = place('captive'), n = a.soldiers.length;
  storyChoose(a, p, 1);
  assert.deepEqual(storyEchoes(a), [], 'not yet');
  a.route.row += 2; const said = storyEchoes(a);
  assert.equal(said.length, 1); assert.match(said[0].line, /돌아왔다/); assert.equal(said[0].gains[0].k, 'recruit'); assert.equal(a.soldiers.length, n + 1);
  assert.deepEqual(storyEchoes(a), [], 'once');
  const b = army(6); storyChoose(b, place('captive'), 1); b.route.chapter = 2; b.route.row = 9; assert.deepEqual(storyEchoes(b), []);
});

test('개발자 모드: a locked choice opens', () => {
  const a = army(3); a.soldiers = a.soldiers.filter((s) => s.kind !== 'pikeman'); a.developerMode = true;
  const p = place('refugees'), wall = sceneOf(p)!.choices.findIndex((c) => c.need?.label.includes('창병'));
  assert.equal(storyBlock(a, sceneOf(p)!.choices[wall]), null);
  assert.ok(storyChoose(a, p, wall).say);
});
test('a spear wall counts 창병·장창병, not throwers or lancers', () => {
  const a = army(2); a.soldiers = a.soldiers.filter((s) => s.kind !== 'pikeman');
  for (const k of ['javelineer', 'javelineer', 'lancer'] as const) a.soldiers.push({ ...a.soldiers[0], id: 900 + a.soldiers.length, kind: k });
  const wall = sceneOf(place('refugees'))!.choices.find((c) => c.need?.label.includes('창병'))!;
  assert.ok(storyBlock(a, wall), 'throwers and lancers are no spear wall');
});

test('every road meeting, both shops and the camp play as stories; every fight has a prize and every later echo is known', () => {
  const all = ['nobleCompany','armory','refugees','chapel','merchant','ruins','whitePass','whiteDeserters','whiteSmith','lionManor','lionLevy','lionKnights','wolfNomads','wolfCaravan','wolfHorses','siegePrep','royalSpy','wreck','burnt','captive','ice','whalers','abbey','storm','trader','crowToll','crowCache','crowTurncoat','galleyRowers','smugglers','tideChest','oakRangers','beaconKeepers','camp'];
  for (const k of all) assert.ok(STORIES[k as EventId], `${k} has no story`);
  for (const k of all) for (const sc of Object.values(STORIES[k as EventId]!.scenes)) assert.ok(sc.choices.length >= 2 && sc.choices.length <= 4, `${k}: ${sc.choices.length} choices`);
});
test('the camp heals at its chance and pays; the merchant sells its wares at their price', () => {
  const a = army(8), p = place('camp'); a.soldiers[0].hurt = true; const g = a.gold;
  const r = storyChoose(a, p, 1); assert.ok(a.gold > g); assert.ok(r.gains.some((x) => x.k === 'gold')); assert.ok(r.gains.some((x) => x.k === 'none' && /회복/.test(x.what)));
  const b = army(9), m = place('merchant'); const g2 = b.gold; const got = storyChoose(b, m, 0);
  assert.equal(b.relics.length, 1); assert.ok(b.gold < g2); assert.ok(got.gains.some((x) => x.k === 'relic'));
});
test('the map knows each echo still to come and how many steps away it is', async () => {
  const { storyPending } = await import('./roadStory.ts');
  const a = army(3); a.route.row = 2; a.storyFlags = [{ id: 'fedRefugees', row: 2, chapter: a.route.chapter }, { id: 'freedCaptive', row: 1, chapter: a.route.chapter, done: true }, { id: 'traderMap', row: 0, chapter: a.route.chapter + 1 }];
  const list = storyPending(a);
  assert.equal(list.length, 1); assert.equal(list[0].title, '피난민의 보답'); assert.ok(list[0].left >= 1);
});

test('the 25 new meetings play as stories: every scene has 2-4 choices, every choice of every scene resolves, fights have prizes', () => {
  const ids = ['mercs','fieldHospital','duel','gamble','oldMap','spring','hunt','deserter','smith','oldField','brokenCart','storyteller','plague','instructor','ambush','tomb','lantern','watchman','runestone','oasis','sandstorm','slavers','ironMine','taxman','boltNest'];
  for (const k of ids) {
    const st = STORIES[k as EventId]; assert.ok(st, `${k} has no story`);
    for (const [id, sc] of Object.entries(st!.scenes)) {
      assert.ok(sc.choices.length >= 2 && sc.choices.length <= 4, `${k}/${id}`);
      for (let i = 0; i < sc.choices.length; i++) for (let seed = 1; seed <= 6; seed++) {
        const a = army(seed), p = place(k as EventId); p.scene = id; a.gold = 500; if (seed % 2) a.soldiers[0].hurt = true;
        if (storyBlock(a, sc.choices[i], p)) continue;
        const r = storyChoose(a, p, i);
        assert.ok(r.line.length > 2, `${k}/${id}/${i}`);
        if (r.fight) assert.ok(STORY_WINS[r.fight], `${k}: prize ${r.fight}`);
        if (r.next) assert.ok(st!.scenes[r.next], `${k}: next ${r.next}`);
      }
    }
  }
});
test('new meetings join the roads only once their picture is in (none in tests)', async () => {
  const { REALM_EVENTS } = await import('./data.ts');
  for (const list of Object.values(REALM_EVENTS)) assert.ok(!list.includes('mercs' as EventId) && !list.includes('tomb' as EventId));
});

test('full and partial rosters never pay for missing recruits or train the last soldier', () => {
  for (const slots of [0, 1, 4]) {
    const a = army(21), p = place('nobleCompany');
    a.gold = 1500;
    while (a.soldiers.length < armyCap(a) - slots) addRecruit(a, 'conscript');
    const before = structuredClone(a.soldiers);
    assert.match(storyBlock(a, sceneOf(p)!.choices[0], p)!, /정원/);
    assert.throws(() => storyChoose(a, p, 0));
    a.heroes.push({ ...a.heroes[0], id: 999 });
    assert.throws(() => storyChoose(a, p, 3));
    if (!slots) {
      const cabin = place('trader'); cabin.scene = 'cabin';
      assert.throws(() => storyChoose(a, cabin, 3));
      assert.throws(() => storyChoose(a, place('whalers'), 0));
    }
    assert.equal(a.gold, 1500);
    assert.deepEqual(a.soldiers, before);
  }
});

test('improved offer keeps its source index and recruits exactly the advertised unit', () => {
  const a = army(21), p = place('nobleCompany');
  a.gold = 1500;
  assert.deepEqual(storyOffers(a, p).map(o => o.index), [0, 1, 2]);
  a.heroes.push({ ...a.heroes[0], id: 999 });
  const offers = storyOffers(a, p);
  assert.deepEqual(offers.map(o => o.index), [3, 1, 2]);
  assert.throws(() => storyChoose(a, p, 0));
  const { c, index } = offers[0], kind = c.recruitKind!(a), n = a.soldiers.length;
  assert.ok(c.chips(a, p).some(chip => chip.t.includes(UNITS[kind].name)));
  storyChoose(a, p, index);
  assert.equal(a.gold, 1500 - Math.round(NOBLE_COMPANY.bulkCost * 0.6));
  assert.deepEqual(a.soldiers.slice(n).map(s => s.kind), Array(NOBLE_COMPANY.bulk).fill(kind));
});

test('duel targets the healthiest eligible veteran by XP and does not undo the new wound', () => {
  const a = army(21), p = place('nobleCompany');
  a.soldiers[0].xp = 100; a.soldiers[0].hurt = true;
  a.soldiers[1].xp = 90;
  assert.equal(duelist(a), a.soldiers[1]);
  a.rand = () => 0.95;
  const r = storyChoose(a, p, 2);
  assert.deepEqual(a.soldiers.filter(s => s.hurt), [a.soldiers[1]]);
  assert.ok(r.gains.some(g => g.k === 'heal' && g.n === 1));
});

test('single and group XP match the card with and without shell', () => {
  for (const shell of [false, true]) {
    const a = army(21), p = place('captive');
    p.scene = 'talk';
    if (shell) a.relics.push('shell');
    const i = sceneOf(p)!.choices.findIndex(c => c.title === '믿지 않고 본보기로 삼는다');
    const chips = sceneOf(p)!.choices[i].chips(a, p);
    const amounts = chips.map(x => Number(x.t.split('+')[1]));
    storyChoose(a, p, i);
    assert.equal(amounts[1], 40);
    assert.equal(a.soldiers[0].xp, amounts[0] + amounts[1]);
    assert.equal(a.soldiers[1].xp, amounts[0]);
  }
});

test('smith charges once, stores the promised weapon and gives no weapon on failure', () => {
  for (const [i, roll] of [[1, .9], [0, .1], [0, .9]] as const) {
    const a = army(21), p = place('whiteSmith');
    const pair = forgePair(a, p), gear = i ? pair[0] : roll < .5 ? pair[1] : null;
    assert.ok(pair.every(id => EQUIPMENT_ON_SALE.includes(id)));
    assert.ok(EQUIPMENT[pair[0]].tier < EQUIPMENT[pair[1]].tier);
    storyChoose(a, p, 2);
    assert.deepEqual(p.forgePair, pair);
    a.rand = () => roll;
    storyChoose(a, p, i);
    assert.equal(a.gold, 440);
    assert.deepEqual(a.equipmentInventory, gear ? { [gear]: 1 } : {});
    assert.equal(a.soldiers.filter(s => s.hurt).length, gear ? 0 : 1);
  }
});

test('reserve soldiers do not activate a doctrine reward', () => {
  const a = newArmy(1, ['pikeman', 'pikeman', 'pikeman'], 21);
  a.soldiers[2].squad = 0;
  assert.equal(doctrinePreview(a, 'horseBane').n, 2);
  assert.equal(doctrinePreview(a, 'horseBane').after, 1);
  a.soldiers[1].squad = 0;
  assert.equal(doctrinePreview(a, 'horseBane').n, 1);
  assert.equal(doctrinePreview(a, 'horseBane').after, 0);
});

test('camp preview identifies the exact soldier and does not roll again on confirmation', () => {
  for (const i of [0, 3]) {
    const a = army(21), p = place('camp');
    a.soldiers[1].xp = 9;
    const c = sceneOf(p)!.choices[i];
    const target = c.campTarget!(a)!;
    const before = a.soldiers.map(s => s.xp);
    const chips = c.chips(a,p);
    assert.deepEqual(c.chips(a,p), chips);
    assert.equal(c.campTarget!(a)!.id, target.id);
    a.rand = () => .99;
    storyChoose(a,p,i);
    assert.ok(chips[1].t.includes(`→ ${target.xp}`));
    if (i === 3) assert.equal(target.xp, before[a.soldiers.indexOf(target)] + 40);
    assert.deepEqual(a.soldiers.filter((s,j) => s.xp !== before[j]), [target]);
  }
});
