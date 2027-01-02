import { test } from 'node:test';
import assert from 'node:assert/strict';
import { honorTitle, newArmy, recordBattleHistory, settle, promote, promotions, nextChapter, soldierLabel, rosterLabel, VETERAN, awardVeteranNames, recoveryRoll, makeCamp, earnsName, deedMerit, DEEDS } from './army.ts';
import { rng } from './hex.ts';
import { CAMPAIGN } from './data.ts';
import type { BattleResult } from './army.ts';

const result = (won: boolean, xp: number[], kills: [number, number][], fallen: number[]): BattleResult => ({
  won,
  xp: new Map(xp.map((id) => [id, 3])),
  kills: new Map(kills),
  heroKills: new Map(),
  fallen,
  fallenHeroes: [],
});

test('only soldiers who took part in a won battle receive individual records', () => {
  const army = newArmy(1, ['conscript', 'woodsman', 'conscript'], 81);
  const [fighter, fallen, waiting] = army.soldiers;
  waiting.squad = 0;
  recordBattleHistory(army, result(true, [fighter.id, fallen.id], [[fighter.id, 7], [fallen.id, 2]], [fallen.id]));

  assert.deepEqual(fighter.history, { battles: 1, kills: 7, survived: 1, falls: 0, bestIsland: 1 });
  assert.deepEqual(fallen.history, { battles: 1, kills: 2, survived: 0, falls: 1, bestIsland: 1 });
  assert.equal(waiting.history, undefined);
});

test('a failed attempt leaves no lasting record and the highest island is retained', () => {
  const army = newArmy(1, ['conscript'], 82);
  const soldier = army.soldiers[0];
  recordBattleHistory(army, result(false, [soldier.id], [[soldier.id, 99]], []));
  assert.equal(soldier.history, undefined);

  army.island = 6;
  recordBattleHistory(army, result(true, [soldier.id], [[soldier.id, 50]], []));
  army.island = 3;
  recordBattleHistory(army, result(true, [soldier.id], [[soldier.id, 50]], []));
  assert.equal(soldier.history?.bestIsland, 6);
  assert.equal(soldier.history?.kills, 100);
  assert.equal(honorTitle(soldier.history), '전장의 학살자');
});

test('honor titles progress by battlefield service', () => {
  assert.equal(honorTitle(), '신병');
  assert.equal(honorTitle({ battles: 5, kills: 0, survived: 4, falls: 1, bestIsland: 2 }), '숙련병');
  assert.equal(honorTitle({ battles: 7, kills: 0, survived: 6, falls: 1, bestIsland: 4 }), '고참병');
  assert.equal(honorTitle({ battles: 20, kills: 4, survived: 10, falls: 10, bestIsland: 8 }), '백전노장');
});

test('heroes accrue combat records including zero kills and falls, but not while waiting or after defeat', () => {
  const army = newArmy(1, ['conscript'], 11);
  const h = army.heroes[0];
  recordBattleHistory(army, { ...result(true, [], [], []), heroKills: new Map([[h.id, 0]]) });
  recordBattleHistory(army, { ...result(true, [], [], []), heroKills: new Map([[h.id, 4]]), fallenHeroes:[h.id] });
  recordBattleHistory(army, result(true, [], [], []));
  recordBattleHistory(army, { ...result(false, [], [], []), heroKills: new Map([[h.id, 99]]) });
  assert.deepEqual(h.history, { battles:2, kills:4, survived:1, falls:1, bestIsland:1 });
});


test('both name thresholds stay unchanged, and a successful 25% roll awards the name', () => {
  assert.deepEqual([VETERAN.nameBattles, VETERAN.exceptionalBattles, VETERAN.exceptionalKills], [5, 4, 15]); // 0.316: the shorter run
  const a = newArmy(1, ['conscript', 'highlander', 'woodsman'], 30);
  const [front, reserve, ace] = a.soldiers;
  reserve.squad = 0;
  for (let i = 1; i <= VETERAN.nameBattles; i++) {
    const report = settle(a, result(true, [front.id, ace.id], [[ace.id, 4]], []), false);
    assert.equal(!!front.name, i === 5);
    assert.equal(!!ace.name, i >= 4);
    assert.equal(report.named.includes(front), i === 5);
    assert.equal(report.named.includes(ace), i === 4);
  }
  assert.equal(reserve.name, undefined);
  assert.equal(reserve.history, undefined);
  assert.equal(front.namedAt, 5);
  assert.notEqual(front.name, ace.name);
  const name = front.name;
  front.xp = 999;
  promote(front, promotions(front)[0]);
  nextChapter(a);
  assert.equal(front.name, name);
  assert.ok(front.promotionHistory?.length === 2);
  assert.equal(settle(a, result(true, [front.id], [], []), false).named.length, 0);
});

test('names do not alter campaign random state, and defeat grants no name', () => {
  const a = newArmy(1, ['conscript'], 42), b = newArmy(1, ['conscript'], 42);
  const [s] = a.soldiers, [t] = b.soldiers;
  s.history = { battles: 6, kills: 0, survived: 6, falls: 0, bestIsland: 6 };
  settle(a, result(false, [s.id], [[s.id, 60]], []), false);
  assert.equal(s.name, undefined);
  assert.equal(s.history.battles, 6);
  // A failed attempt consumes pre-existing settlement RNG, so reset both to the same stream.
  a.rand = rng(922); b.rand = rng(922);
  settle(a, result(true, [s.id], [], []), false);
  settle(b, result(true, [t.id], [], []), false);
  assert.ok(s.name);
  assert.equal(b.soldiers[0].name, undefined);
  assert.equal(a.rand(), b.rand());
});

test('names remain unique and a nickname is awarded once, then preserved in the memorial', () => {
  const a = newArmy(1, ['conscript', 'conscript'], 14);
  const [s, t] = a.soldiers;
  for (let i = 1; i <= 22; i++) {
    const report = settle(a, result(true, [s.id, t.id], [[s.id, 4]], []), false);
    assert.equal(report.nicknamed.includes(s), i === 12);
    assert.equal(report.nicknamed.includes(t), i === 14);
  }
  assert.notEqual(s.name, t.name);
  const label = soldierLabel(s);
  s.hurt = true;
  const report = settle(a, result(true, [s.id], [], [s.id]), false);
  assert.equal(report.deadNames[0], label);
  assert.equal(a.fallenVeterans?.[0].name, s.name);
  assert.equal(a.fallenVeterans?.[0].nickname, s.nickname);
  assert.equal(a.fallenVeterans?.[0].history?.battles, 23);
  assert.ok(!a.soldiers.includes(s));
});

test('a wounded soldier who dies on the qualifying battle is not given a new name', () => {
  const a = newArmy(1, ['conscript'], 88), s = a.soldiers[0];
  s.history = { battles: 6, kills: 0, survived: 6, falls: 0, bestIsland: 6 };
  s.hurt = true;
  const report = settle(a, result(true, [s.id], [], [s.id]), false);
  assert.equal(report.named.length, 0);
  assert.equal(a.fallenVeterans, undefined);
});

test('a qualifying soldier retries on later won battles if the 25% name roll fails', () => {
  const a = newArmy(1, ['conscript'], 6), s = a.soldiers[0];
  for (let i = 1; i <= 8; i++) {
    const r = settle(a, result(true, [s.id], [], []), false);
    assert.equal(!!s.name, i === 8);
    assert.equal(r.named.length, i === 8 ? 1 : 0);
  }
  assert.equal(s.namedAt, 8);
});

test('first-fall wounded survivors qualify for both awards, and a permanent casualty does not', () => {
  const a = newArmy(1, ['conscript'], 7), s = a.soldiers[0];
  a.island = 7;
  s.history = { battles: 6, kills: 0, survived: 6, falls: 0, bestIsland: 6 };
  // Force the existing 50% injury outcome without influencing the separate identity roll.
  a.rand = () => 0.1;
  const name = settle(a, result(true, [s.id], [], [s.id]), false);
  assert.ok(s.hurt && s.name);
  assert.equal(name.named[0], s);
  delete s.hurt;
  a.island = 18;
  s.history.battles = 17;
  const title = settle(a, result(true, [s.id], [], [s.id]), false);
  assert.ok(s.hurt && s.nickname);
  assert.equal(title.nicknamed[0], s);
  const old = soldierLabel(s);
  const dead = settle(a, result(true, [s.id], [], [s.id]), false);
  assert.equal(dead.named.length + dead.nicknamed.length, 0);
  assert.equal(dead.deadNames[0], old);
});

test('each award is approximately 25% per eligible battle; reserve and defeat never roll', () => {
  const a = newArmy(1, ['conscript'], 1), s = a.soldiers[0];
  a.island = 14;
  s.history = { battles: 14, kills: 40, survived: 14, falls: 0, bestIsland: 14 };
  let names = 0, titles = 0;
  for (let i = 1; i <= 4000; i++) {
    a.seed = i;
    delete s.name; delete s.nickname;
    assert.equal(awardVeteranNames(a, result(false, [s.id], [], [])).named.length, 0);
    assert.equal(awardVeteranNames(a, result(true, [], [], [])).named.length, 0);
    const r = awardVeteranNames(a, result(true, [s.id], [], []));
    names += r.named.length;
    assert.equal(r.nicknamed.length, 0, 'no two awards on the same battle');
    s.name = '시험병';
    titles += awardVeteranNames(a, result(true, [s.id], [], [])).nicknamed.length;
  }
  assert.ok(names >= 920 && names <= 1080, `names: ${names}/4000`);
  assert.ok(titles >= 920 && titles <= 1080, `titles: ${titles}/4000`);
});

test('the same saved battle uses the same roll and another island gets a fresh roll', () => {
  const a = newArmy(1, ['conscript'], 1), s = a.soldiers[0];
  s.history = { battles: 7, kills: 0, survived: 7, falls: 0, bestIsland: 7 };
  a.island = 7;
  const r = result(true, [s.id], [], []);
  assert.equal(awardVeteranNames(a, r).named.length, 0);
  assert.equal(awardVeteranNames(a, r).named.length, 0);
  a.island = 10;
  assert.equal(awardVeteranNames(a, r).named.length, 1);
  assert.equal(awardVeteranNames(a, r).named.length, 0);
});

test('history panel preserves hero and individual soldier records without altering either', async () => {
  const {historyEntries}=await import('./unitHistory.ts');
  const army=newArmy(1,['conscript'],7),hero=army.heroes[0], soldier=army.soldiers[0];
  hero.history={battles:4,kills:9,survived:4,falls:0,bestIsland:4};
  soldier.history={battles:7,kills:20,survived:6,falls:1,bestIsland:5,wounds:1,recoveries:1};
  soldier.name='테스트';soldier.nickname='숙련자';soldier.namedAt=5;soldier.nicknamedAt=6;
  const before=JSON.stringify(army);
  assert.deepEqual(historyEntries(hero).filter(x=>'label' in x).map(x=>x.label),['참전','처치','생환','전투불능','명예','최고 원정']);
  const info=historyEntries(null,soldier).filter(x=>'label' in x);
  assert.ok(info.some(x=>x.label==='이름'&&x.value==='테스트'));
  assert.ok(info.some(x=>x.label==='별명'&&x.value.includes('숙련자')));
  assert.ok(info.some(x=>x.label==='부상 / 회복'&&x.value==='1 / 1회'));
  assert.deepEqual(historyEntries(null),[]);
  assert.equal(JSON.stringify(army),before);
});

test('wounded soldiers and heroes heal after a won battle using their actual participation', () => {
  const a = newArmy(1, ['conscript','conscript','conscript','conscript'], 1);
  const [front, reserve, fresh, fallen] = a.soldiers;
  const hero = a.heroes[0];
  front.hurt = reserve.hurt = fallen.hurt = hero.hurt = true;
  reserve.squad = 0; hero.squad = 0;
  // Find a seed where all of the eligible rolls succeed; a new wound must not immediately heal.
  while (recoveryRoll(a, front.id) >= .1 || recoveryRoll(a, reserve.id) >= .3
      || recoveryRoll(a, hero.id) >= .3 || recoveryRoll(a, fresh.id) >= .1) a.seed++;
  a.rand = () => .01; 
  const r = settle(a, result(true,[front.id, fresh.id, fallen.id],[],[fresh.id,fallen.id]),false);
  assert.equal(front.hurt, undefined);
  assert.equal(reserve.hurt, undefined);
  assert.equal(hero.hurt, undefined);
  assert.equal(fresh.hurt,true);
  assert.ok(!a.soldiers.includes(fallen));
  assert.equal(front.history?.recoveries,1);
  assert.equal(reserve.history?.recoveries,1);
  assert.equal(hero.history?.recoveries,1);
  assert.deepEqual(r.recoveryAttempts,{fought:1,reserve:2});
  assert.equal(r.recovered.fought.length,1);
  assert.equal(r.recovered.reserve.length,2);
});
test('recovery rates are independent, deterministic and do not consume campaign RNG', () => {
  const a = newArmy(1,['conscript'],1), s=a.soldiers[0];
  let fought=0,reserve=0;
  for(let i=1;i<=5000;i++){
    a.seed=i;
    const x=recoveryRoll(a,s.id);
    assert.equal(x,recoveryRoll(a,s.id));
    fought+=Number(x<CAMPAIGN.recoveryFought);
    reserve+=Number(x<CAMPAIGN.recoveryReserve);
  }
  assert.ok(fought>425 && fought<575,`10%: ${fought}`);
  assert.ok(reserve>1375 && reserve<1625,`30%: ${reserve}`);
  const b=newArmy(1,['conscript'],a.seed);
  a.rand=rng(91);b.rand=rng(91);
  s.hurt=true;
  settle(a,result(true,[s.id],[],[]),false);
  settle(b,result(true,[b.soldiers[0].id],[],[]),false);
  assert.equal(a.rand(),b.rand());
});
test('defeat never heals; fallen heroes stay wounded; a failed recovery remains wounded',()=>{
  const a=newArmy(1,['conscript','conscript'],2);
  const [front,reserve]=a.soldiers,hero=a.heroes[0];
  front.hurt=reserve.hurt=hero.hurt=true;reserve.squad=0;
  const loss=settle(a,result(false,[front.id],[],[]),false);
  assert.deepEqual(loss.recoveryAttempts,{fought:0,reserve:0});
  assert.ok(front.hurt && reserve.hurt && hero.hurt);
  while(recoveryRoll(a,front.id)<.1 || recoveryRoll(a,reserve.id)<.3) a.seed++;
  const win=settle(a,{...result(true,[front.id],[],[]),heroKills:new Map([[hero.id,0]]),fallenHeroes:[hero.id]},false);
  assert.deepEqual(win.recovered,{fought:[],reserve:[]});
  assert.ok(front.hurt && reserve.hurt && hero.hurt);
  assert.deepEqual(win.recoveryAttempts,{fought:1,reserve:1});
});
test('camp activity and chapter transition keep their original recovery rates and count in history',()=>{
  const a=newArmy(1,['conscript','conscript'],7),[x,y]=a.soldiers;
  for(const s of a.soldiers){s.traits=[];delete s.hidden;} // no 기질: the plain recovery rates
  x.hurt=y.hurt=true;
  let roll=0;a.rand=()=>[.29,.30][roll++]??.9;
  const camp={type:'camp' as const,stock:1,origin:null,field:null,lane:0,next:[]};
  makeCamp(a,camp,0);
  assert.equal(x.hurt,undefined);
  assert.equal(y.hurt,true);
  assert.equal(x.history?.recoveries,1);
  nextChapter(a);assert.equal(y.hurt,undefined);assert.equal(y.history?.recoveries,1);
});

test('활약: deeds beyond kills are kept, and weigh toward a name and a title', () => {
  const a = newArmy(1, ['spearman', 'conscript', 'woodsman'], 3);
  const [spear, guard, quiet] = a.soldiers;
  const res = result(true, [spear.id, guard.id, quiet.id], [], []);
  res.deeds = new Map([[spear.id, { stops: 2, saves: 0, held: true, clutch: false }], [guard.id, { stops: 0, saves: 1, held: false, clutch: false }]]);
  settle(a, res, false);
  assert.deepEqual(spear.history && [spear.history.stops, spear.history.held, spear.history.saves], [2, 1, undefined]);
  assert.equal(guard.history?.saves, 1);
  assert.equal(quiet.history?.stops, undefined);
  // deeds count as kills toward the exceptional name, and a defeat records none
  assert.equal(deedMerit({ stops: 2, held: 1 }), 2 * DEEDS.weight.stops + DEEDS.weight.held);
  assert.ok(earnsName({ battles: VETERAN.exceptionalBattles, kills: 3, survived: 4, falls: 0, bestIsland: 4, stops: 3, held: 1 }));
  assert.ok(!earnsName({ battles: VETERAN.exceptionalBattles, kills: 3, survived: 4, falls: 0, bestIsland: 4 }));
  assert.equal(honorTitle({ battles: 9, kills: 2, survived: 9, falls: 0, bestIsland: 9, stops: 6 }), '기병 사냥꾼');
  const lost = result(false, [spear.id], [], []); lost.deeds = new Map([[spear.id, { stops: 5, saves: 0, held: false, clutch: false }]]);
  settle(a, lost, false);
  assert.equal(spear.history?.stops, 2);
});

test('같은 병종의 무명 병사만 순번으로 구분하고 부대를 옮겨도 유지한다', () => {
  const army = newArmy(1, ['pikeman', 'hunter', 'pikeman'], 21);
  const [first, lone, second] = army.soldiers;
  second.id = 199;
  assert.equal(rosterLabel(army, lone), soldierLabel(lone));
  assert.equal(rosterLabel(army, first), `${soldierLabel(first)} (1번)`);
  second.squad = 0;
  assert.equal(rosterLabel(army, second), `${soldierLabel(second)} (2번)`);
  second.name = '말릭';
  assert.equal(rosterLabel(army, second), '말릭');
  assert.equal(rosterLabel(army, first), soldierLabel(first));
});
