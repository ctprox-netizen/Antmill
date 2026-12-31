import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heroOffer, isSpecialist, nextChapter, canChoose, eventChoiceBlock, armyCap, eventHirePrice, meet, hireBoard, hirePeoples, hireCost, hireSlot, newArmy, slotCost, nextXp } from './army.ts';
import { CAMPAIGN, PROMOTIONS, HIRE, NOBLE_COMPANY, HOUSES, ORIGINS, houseOf, PEOPLES, UNITS, rewardMul, nobleExtraAt, isHouse, realmsForChapter } from './data.ts';
import { makeRoute, type Place } from './route.ts';

const village = (): Place => ({ type: 'village', origin: 'coast', field: null, stock: 4, lane: 0, next: [] });

test('a village keeps its own stock, the same whatever the purse holds', () => {
  const seen = new Set<number>();
  for (let seed = 1; seed < 60; seed++) {
    const totals = [0, 45, 300, 5000].map((gold) => {
      const army = newArmy(1, [], seed);
      army.gold = gold;
      const board = hireBoard(army, village());
      for (const row of board) assert.equal(row.length, HIRE.cols);
      return board.flat().filter((x) => x && !isHouse(x.origin)).length; // the house's own row is counted apart
    });
    assert.ok(totals.every((t) => t === totals[0]), 'the purse does not change the stock');
    assert.ok(totals[0] >= HIRE.stockMin && totals[0] <= HIRE.stockMax);
    seen.add(totals[0]);
  }
  assert.ok(seen.size > 1, 'villages differ');
});

test('each row fills from the left, lowest tier first, and a people may offer none', () => {
  let emptyRow = false;
  for (let seed = 1; seed < 40; seed++) {
    const army = newArmy(1, [], seed);
    army.gold = 140;
    army.route.chapter = 2; // tiers 1 to 3
    for (const row of hireBoard(army, village())) {
      const filled = row.filter(Boolean);
      if (!filled.length) emptyRow = true;
      assert.ok(row.slice(0, filled.length).every(Boolean), 'no gap before the last filled cell');
      const tiers = filled.map((s) => UNITS[s!.kind].tier ?? 1);
      assert.deepEqual(tiers, [...tiers].sort((a, b) => a - b));
    }
  }
  assert.ok(emptyRow, 'some village leaves a people with no one to hire');
});

test('hiring a cell sells it, takes its price and adds the soldier', () => {
  const army = newArmy(1, [], 3);
  army.gold = 300;
  const v = village();
  const board = hireBoard(army, v);
  const r = board.findIndex((row) => row[0]);
  const slot = board[r][0]!, cost = slotCost(army, slot), before = army.soldiers.length, stock = v.stock;
  assert.ok(hireSlot(army, v, r, 0));
  assert.equal(army.gold, 300 - cost);
  assert.equal(army.soldiers.length, before + 1);
  assert.equal(v.stock, stock - 1);
  assert.ok(slot.sold);
  assert.ok(!hireSlot(army, v, r, 0), 'a sold cell cannot be hired again');
});

test("the village's own people always offer the most", () => {
  for (let seed = 1; seed < 60; seed++) for (const origin of PEOPLES) {
    const army = newArmy(1, [], seed);
    army.gold = 45 + seed * 9;
    const v: Place = { ...village(), origin };
    const n = hireBoard(army, v).map((row) => row.filter(Boolean).length);
    const i = hirePeoples(army,v).indexOf(origin);
    for (let j = 0; j < 3; j++) if (j !== i) assert.ok(n[i] > n[j], `${origin} ${n}`);
  }
});

test('hiring costs more the further along the route: 44 on the second step, 68 on the eighth', () => {
  const army = newArmy(1, ['conscript'], 41);
  army.route.row = 1; assert.equal(hireCost(army), 44);
  army.route.row = 7; assert.equal(hireCost(army), 68);
});

test('2장 북방: some villages offer one dear retainer of the fjord lord, in a fourth row; 1장 has the grey tower\'s', async () => {
  const { settle } = await import('./army.ts');
  let offered = 0;
  for (let seed = 1; seed < 60; seed++) {
    const dead = newArmy(1, [], seed);
    const one = hireBoard(dead, village()); assert.equal(one.length, 4, 'chapter one: the grey tower has a row too');
    for (const x of one[3]) if (x) assert.ok(realmsForChapter(1).map(houseOf).includes(x.origin), x.origin); // 망자 가문, 또는 같은 장 다른 가문
    const army = newArmy(1, [], seed);
    army.route.realm = 'north';
    const board = hireBoard(army, village());
    assert.equal(board.length, 4, 'chapter two: the lord\'s retainers always have a row');
    const n = board[3].filter(Boolean).length;
    assert.ok(n >= HIRE.nobleMin && n <= HIRE.nobleMax, `${n} retainers`);
    if (n === 2) offered++;
    const slot = board[3][0];
    if (!slot) continue;
    assert.ok(['retainer', 'oathshield'].includes(slot.kind), slot.kind);
    if (slot.kind === 'retainer') assert.equal(slotCost(army, slot), hireCost(army, 'noble') + HIRE.veteranExtra + nobleExtraAt(army.route.chapter));
    else assert.equal(slotCost(army, slot), hireCost(army, 'noble') + HIRE.veteranExtra + HIRE.eliteExtra + nobleExtraAt(army.route.chapter));
  }
  assert.ok(offered > 0 && offered < 25, `two retainers in ${offered}/59`);
  // a goal won brings the house's retainer: the fjord lord's in the north, the grey tower's in chapter one
  const res = () => ({ won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [], fallenHeroes: [] });
  const north = newArmy(1, [], 3); north.route.realm = 'north';
  assert.equal(settle(north, res(), false, false, 'hold').noble, 'retainer');
  assert.ok(north.soldiers.some((s) => s.kind === 'retainer'));
  const dead = newArmy(1, [], 3); dead.route.realm = 'dead';
  assert.equal(settle(dead, res(), false, false, 'hold').noble, 'greyRetainer'); // 1장: the grey tower's
  assert.equal(settle(north, res(), false).noble, undefined, 'no goal, no retainer');
  assert.equal(UNITS.retainer.tier, 2);
});

test('2장 남방·서방: village retainers and goal rewards belong to the local ruling house', async () => {
  const { settle } = await import('./army.ts');
  const res = () => ({ won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [], fallenHeroes: [] });
  for (const [realm, kind, house] of [['south', 'sandRetainer', 'crescent'], ['west', 'ironRetainer', 'citadel']] as const) {
    let army = newArmy(1, [], 17);
    army.route.realm = realm;
    let board = hireBoard(army, village());
    for (let seed=18; !board[3][0] && seed<50; seed++) { army=newArmy(1,[],seed); army.route.realm=realm; board=hireBoard(army,village()); }
    assert.ok(board[3][0], 'a local noble is eventually offered');
    assert.equal(board.length, 4, `${realm}: dedicated noble row`);
    assert.equal(UNITS[board[3][0]!.kind].origin, house, `${realm}: correct local noble recruit`);
    assert.equal(board[3][0]?.origin, house, `${realm}: the row is the house's own`);
    if (board[3][0]?.kind === kind) assert.equal(slotCost(army, board[3][0]!), hireCost(army, house) + HIRE.veteranExtra + nobleExtraAt(army.route.chapter), `${realm}: a house's retainer is dear`);
    const rep = settle(army, res(), false, false, 'hold');
    assert.equal(rep.noble, kind, `${realm}: goal grants its own noble`);
    assert.ok(army.soldiers.some((s) => s.kind === kind), `${realm}: noble joins the army`);
  }
});

test('성장: from chapter 2 the army and its muster grow, in two steps, and the host grows with them', async () => {
  const { capsAt, growthStep, foeGrowth, GOAL, CAMPAIGN } = await import('./data.ts');
  assert.deepEqual(capsAt(1, 0), { army: CAMPAIGN.armySize, muster: CAMPAIGN.muster });
  assert.deepEqual(capsAt(1, 9), capsAt(1, 0), 'chapter one never grows');
  assert.deepEqual(capsAt(2, 0), { army: 20, muster: 9 });
  assert.deepEqual(capsAt(2, GOAL.row), { army: 20, muster: 9 }, 'still the first step while the goal is ahead');
  assert.deepEqual(capsAt(2, GOAL.row + 1), { army: 24, muster: 11 });
  // 출전 상한: never less than on the ground before, whatever the ground, and by the same step each time
  const { musterFor, FIELD_LIST } = await import('./data.ts');
  let last = 0; const seen = new Set<number>();
  for (const ch of [1, 2, 3, 4]) for (let row = 0; row < 10; row++) for (const f of FIELD_LIST) { const n = musterFor(f, ch, row); assert.ok(n >= last, `${ch}-${row} ${f}`); last = n; seen.add(n); }
  assert.deepEqual([...seen], [7, 9, 11, 13, 15, 20]);
  assert.equal(foeGrowth(growthStep(1, 5)), 1);
  assert.ok(foeGrowth(growthStep(2, 0)) > 1 && foeGrowth(growthStep(2, 9)) > foeGrowth(growthStep(2, 0)));
  const army = newArmy(1, [], 5);
  army.route.chapter = 2; army.route.row = 1;
  const { armyCap } = await import('./army.ts');
  assert.equal(armyCap(army), 20);
});

test('성장: those waiting at camp step into the bigger muster, on landing in chapter 2 and past its goal', async () => {
  const { nextChapter, mustered, settle } = await import('./army.ts');
  const army = newArmy(1, Array(16).fill('conscript'), 11);
  assert.equal(mustered(army).length, 7, 'chapter one: seven go, the rest wait');
  nextChapter(army);
  assert.equal(mustered(army).length, 9);
  army.route.row = 6;
  settle(army, { won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [], fallenHeroes: [] }, false, false, 'seal');
  assert.equal(mustered(army).length, 11, 'a noble joined too, and the muster is full');
});

test('a full army past the chapter-2 goal still takes the retainer: the room grows first', async () => {
  const { nextChapter, settle, armyCap } = await import('./army.ts');
  const army = newArmy(1, Array(20).fill('conscript'), 12);
  nextChapter(army);
  army.route.realm = 'north'; army.route.row = 3; // the step before the goal
  assert.equal(army.soldiers.length, armyCap(army), 'full at 20');
  const rep = settle(army, { won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [], fallenHeroes: [] }, false, false, 'hunt');
  assert.equal(rep.noble, 'retainer');
  assert.equal(army.soldiers.length, 21);
});

test('the tiers on offer: 1장 mostly recruits, 2장 recruits and 2티어 alike with a 3티어 now and then; a house zero to five, a 3티어 rarely', () => {
  const tally = (chapter: number, realm?: 'north' | 'south' | 'west') => {
    const t = [0, 0, 0, 0], house = [0, 0, 0, 0, 0, 0], houseTier = [0, 0, 0, 0];
    for (let seed = 1; seed < 1500; seed++) {
      const army = newArmy(1, [], seed);
      army.route.chapter = chapter;
      if (realm) army.route.realm = realm;
      const board = hireBoard(army, village());
      for (const row of board.slice(0, 3)) for (const s of row) if (s) t[UNITS[s.kind].tier ?? 1]++;
      if (board[3]) { house[board[3].filter(Boolean).length]++; for (const s of board[3]) if (s) houseTier[UNITS[s.kind].tier ?? 1]++; }
    }
    const n = t[1] + t[2] + t[3];
    return { t1: t[1] / n, t2: t[2] / n, t3: t[3] / n, house, houseTier };
  };
  const one = tally(1);
  assert.ok(one.t1 > 0.70 && one.t2 > 0.08 && one.t3 === 0, JSON.stringify(one));
  const two = tally(2, 'south');
  assert.ok(two.t1 > 0.35 && two.t1 < 0.55 && two.t2 > 0.35 && two.t2 < 0.55 && two.t3 > 0.05 && two.t3 < 0.16, JSON.stringify(two));
  const [h0, h1, h2, h3, h4, h5] = two.house;
  const total = two.house.reduce((a,b)=>a+b,0);
  assert.ok(h0 / total > 0.30 && h0 / total < 0.40, `empty noble rows ${h0}/${total}`);
  const mean = two.house.reduce((a,n,i)=>a+n*i,0)/total;
  assert.ok(mean > 0.90 && mean < 1.17, `mean nobles ${mean}`);
  assert.ok(h1 > h2 && h2 > h3 && h3 > h5 && h4 > h5 && h5 > 0, `house counts ${two.house}`);
  assert.ok(two.houseTier[3] > 0 && two.houseTier[3] < two.houseTier[2] / 4, `house tiers ${two.houseTier}`);
});

test('terminal tier-four soldiers have no next promotion, whereas tier-three mastery retains its XP target', () => {
  assert.equal(nextXp({id:1,kind:'forestGuardian',xp:112}),0);
  assert.equal(nextXp({id:2,kind:'greatsword',xp:0}),200);
  const mastery = nextXp({id:3,kind:'guardsman',xp:0});
  assert.ok(Number.isFinite(mastery) && mastery>0);
  assert.equal(nextXp({id:3,kind:'guardsman',xp:0,star:true}),0);
});

test('each later chapter adds a flat surcharge to every hire', () => {
  const army = newArmy(1, ['conscript'], 41);
  army.route.row = 1; army.route.chapter = 2; assert.equal(hireCost(army), 44 + CAMPAIGN.hirePerChapter);
  army.route.chapter = 3; assert.equal(hireCost(army), 44 + 2 * CAMPAIGN.hirePerChapter);
});

test('fixed gold rewards grow by chapter', () => {
  assert.deepEqual([1, 2, 3].map(rewardMul), CAMPAIGN.fixedRewardMul);
  assert.equal(rewardMul(9), CAMPAIGN.fixedRewardMul.at(-1));
});

test('a road meeting that offers men asks more in each later chapter', () => {
  const army = newArmy(1, ['conscript'], 41);
  assert.equal(eventHirePrice(army, 'whalers'), 40);
  army.route.chapter = 3; assert.equal(eventHirePrice(army, 'whalers'), 40 + 2 * CAMPAIGN.hirePerChapter);
  const place = { type: 'event', event: 'burnt', origin: null, field: null, stock: 1, lane: 0, next: [] } as Place;
  army.gold = 30; assert.equal(canChoose(army, place, 0), false);
  army.gold = 30 + 2 * CAMPAIGN.hirePerChapter; assert.equal(canChoose(army, place, 0), true);
  meet(army, place, 0); assert.equal(army.gold, 0);
});


test('rare local fifth noble is hireable after three hires; a foreign house of the same 장 takes the ruling house row, saved, now and then', () => {
  let foreign = 0, five = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const a = newArmy(1, [], seed);
    a.route.chapter = 2; a.route.realm = 'south'; a.gold = 9999;
    const v = village(), board = hireBoard(a,v);
    const count = board[3].filter(Boolean).length;
    if (count === 5) {
      five++;
      assert.equal(hireSlot(a,v,3,4),false);
      for (const i of [0,1,2,3,4]) assert.ok(hireSlot(a,v,3,i));
      assert.equal(a.soldiers.length,5);
    }
    assert.equal(board.length, 4); // never a fifth row: a foreign house takes the ruling house's row
    if (v.foreignHouse) {
      foreign++;
      assert.ok([houseOf('north'), houseOf('west')].includes(v.foreignHouse)); // only another house of the same 장
      assert.ok(board[3].every((x) => !x || x.origin === v.foreignHouse));
      const before = JSON.stringify(board);
      assert.equal(JSON.stringify(hireBoard(a,v)), before);
      const restored = JSON.parse(JSON.stringify(v)) as Place;
      assert.equal(JSON.stringify(hireBoard(a,restored)),before);
    }
  }
  assert.ok(five > 0 && five < 40, String(five));
  assert.ok(foreign > 170 && foreign < 290, String(foreign)); // HIRE.foreignNobleChance 15% of 1500
});

test('noble company hires exact local retainers at the quoted price, with atomic money and capacity checks', async () => {
  const { armyCap } = await import('./army.ts');
  const company = (): Place => ({type:'event',event:'nobleCompany',stock:1,lane:0,next:[],origin:null,field:null});
  for (const realm of ['north','south','west','white','lion','wolf'] as const) for (const choice of [0,1,2] as const) {
    const a = newArmy(1,[],17); a.route.chapter = ['north','south','west'].includes(realm) ? 2 : 3; a.route.realm = realm;
    a.gold = 900;
    const p = company(), count = choice===0?NOBLE_COMPANY.bulk:choice===1?NOBLE_COMPANY.partial:0, cost = choice===0?NOBLE_COMPANY.bulkCost:choice===1?NOBLE_COMPANY.partialCost:0;
    assert.ok(canChoose(a,p,choice));
    assert.ok(meet(a,p,choice));
    assert.equal(a.gold,900-cost); assert.equal(a.soldiers.length,count);
    assert.ok(a.soldiers.every(s=>s.kind===ORIGINS[houseOf(realm)].recruit));
    assert.equal(p.stock,0); assert.throws(()=>meet(a,p,choice));
  }
  const a = newArmy(1,[],42); a.route.chapter=2; a.route.realm='north'; a.gold=899; const p=company();
  assert.equal(canChoose(a,p,0),false); assert.throws(()=>meet(a,p,0)); assert.equal(p.stock,1);
  a.gold=900; a.soldiers=Array.from({length:armyCap(a)-2},(_,i)=>({id:i+1,kind:'conscript',xp:0}));
  assert.equal(canChoose(a,p,0),false); assert.ok(canChoose(a,p,1));
  assert.equal(canChoose(a,{...p,event:'chapel'},2),false);
  a.soldiers.push({id:999,kind:'conscript',xp:0}); assert.equal(canChoose(a,p,1),false); assert.ok(canChoose(a,p,2));
});


test('road choice UI reports the exact blocking reasons without changing the eligibility rule', () => {
  const a = newArmy(1, [], 42);
  a.route.chapter = 2; a.route.realm = 'north';
  const p: Place = { type:'event', event:'nobleCompany', stock:1, lane:0, next:[], origin:null, field:null };
  a.gold = 100;
  assert.equal(eventChoiceBlock(a, p, 0), '금화 부족');
  a.soldiers = Array.from({ length: armyCap(a)-1 }, (_,i)=>({id:i+1,kind:'conscript',xp:0}));
  assert.equal(eventChoiceBlock(a, p, 1), '금화 부족 · 정원 부족');
  a.gold = 1000;
  assert.equal(eventChoiceBlock(a, p, 1), '정원 부족');
  assert.equal(eventChoiceBlock(a, p, 2), null);
  assert.equal(eventChoiceBlock(a, {...p,event:'refugees'}, 0), null);
  a.soldiers.push({id:999,kind:'conscript',xp:0});
  assert.equal(eventChoiceBlock(a, {...p,event:'refugees'}, 0), '정원 부족');
  a.gold = 0;
  assert.equal(eventChoiceBlock(a, {...p,event:'royalSpy'}, 0), '금화 부족');
  assert.equal(eventChoiceBlock(a, {...p,stock:0}, 2), '이미 종료된 사건');
});

test('villages in one row of the map offer different men and never the same hero at two inns', () => {
  let sameTraits = 0, cells = 0;
  for (let seed = 1; seed < 40; seed++) {
    const army = newArmy(1, [], seed);
    const row = [0, 1, 2].map((i) => ({ ...village(), origin: (['coast', 'forest', 'mountain'] as const)[i] }) as Place);
    army.route.rows[3] = row; army.route.row = 0; // looked at from afar, as on the map or in developer mode
    const boards = row.map((v) => hireBoard(army, v));
    // the same cell of the same kind must not carry the same 기질 in every village
    for (let ri = 0; ri < boards[0].length; ri++) for (let ci = 0; ci < HIRE.cols; ci++) {
      const s = boards.map((b) => b[ri]?.[ci]);
      if (s.every((x) => x && x.kind === s[0]!.kind)) { cells++; if (s.every((x) => JSON.stringify(x!.traits) === JSON.stringify(s[0]!.traits) && x!.hidden === s[0]!.hidden)) sameTraits++; }
    }
    const heroes = row.flatMap((v) => heroOffer(army, v));
    assert.equal(new Set(heroes).size, heroes.length, `seed ${seed}: a hero at two inns`);
  }
  assert.ok(cells === 0 || sameTraits / cells < 0.5, `${sameTraits}/${cells} cells alike in all three villages`);
});

test('4장 귀한 손님: both villages draw from all houses without repeats, even after a save',()=>{
  const seen=[new Set(),new Set()];
  let empty=0;
  for(let seed=1;seed<=150;seed++){
    const army=newArmy(1,[],seed);
    army.route=makeRoute(seed,4);
    const houses=[];
    for(const [i,row] of [1,3].entries()){
      const v=army.route.rows[row].find(p=>p.type==='village')!;
      const board=hireBoard(army,v);
      const house=v.foreignHouse??houseOf('west');
      seen[i].add(house);
      houses.push(house);
      assert.equal(board.length,4);
      assert.ok(board[3].every(slot=>!slot||(slot.origin===house&&UNITS[slot.kind].origin===house)));
      if(!board[3].some(Boolean))empty++;
      army.route=JSON.parse(JSON.stringify(army.route));
      const restored=army.route.rows[row].find(p=>p.type==='village')!;
      assert.equal(restored.foreignHouse??houseOf('west'),house);
      assert.deepEqual(hireBoard(army,restored),board);
    }
    assert.notEqual(houses[0],houses[1]);
  }
  for(const pool of seen)assert.deepEqual(pool,new Set(HOUSES));
  assert.ok(empty>0);
});

test('1장 귀한 손님: 망자는 회색 탑, 도적단은 참나무 언덕, 해적단은 등대지기 (목표 보상도 같은 가문)', async () => {
  const { settle } = await import('./army.ts');
  const res = () => ({ won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [], fallenHeroes: [] });
  for (const [realm, house, root] of [['dead', 'greytower', 'greyRetainer'], ['bandits', 'oakhill', 'oakWarden'], ['pirates', 'beacon', 'beaconSpear']] as const) {
    assert.equal(houseOf(realm), house);
    assert.ok(HOUSES.includes(house));
    assert.equal(ORIGINS[house].recruit, root);
    for (let seed = 1; seed < 30; seed++) {
      const army = newArmy(1, [], seed); army.route.realm = realm;
      const board = hireBoard(army, village());
      for (const x of board[3]) if (x) assert.ok(isHouse(x.origin) && UNITS[x.kind].origin === x.origin);
    }
    const won = newArmy(1, [], 5); won.route.realm = realm;
    assert.equal(settle(won, res(), false, false, 'hold').noble, root);
  }
});

test('전문 병종: every people has its own trades, and its villages always show one among the cells anyone may hire', () => {
  const trades = (o: keyof typeof ORIGINS) => (PROMOTIONS[ORIGINS[o].recruit] ?? []).filter(isSpecialist).sort();
  assert.deepEqual(trades('coast'), ['crossbow', 'spearman']);
  assert.deepEqual(trades('mountain'), ['axeman', 'shieldbearer']);
  for (const o of PEOPLES) assert.ok(trades(o).length >= 1, o);
  assert.ok(!isSpecialist('swordsman') && !isSpecialist('conscript') && !isSpecialist('slinger'));
  for (let seed = 1; seed <= 60; seed++) {
    const army = newArmy(1, [], seed);
    for (let ch = 1; ch <= 3; ch++) {
      for (const v of army.route.rows.flat().filter((p) => p.type === 'village')) {
        const row = hireBoard(army, v)[hirePeoples(army, v).indexOf(v.origin!)].slice(0, HIRE.open);
        assert.ok(row.some((s) => s && isSpecialist(s.kind)), `${v.origin} ${seed}/${ch}`);
        const tiers = row.filter(Boolean).map((s) => UNITS[s!.kind].tier ?? 1);
        assert.deepEqual(tiers, [...tiers].sort((a, b) => a - b), 'lowest tier first still');
      }
      if (ch < 3) nextChapter(army);
    }
  }
});

test('마을 모집 공개: a village holds the same men whether the map looks first or the army walks in, in any order', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const a = newArmy(1, [], seed), b = newArmy(1, [], seed), of = (x: typeof a) => x.route.rows.flat().filter((p) => p.type === 'village');
    const va = of(a), vb = of(b), before = a.rand; let rolls = 0;
    a.rand = () => { rolls++; return before(); };
    va.forEach((v) => hireBoard(a, v));
    assert.equal(rolls, 0, 'looking spends none of the run\'s luck');
    for (let i = 0; i < 5; i++) b.rand();
    [...vb].reverse().forEach((v) => hireBoard(b, v));
    assert.deepEqual(va.map((v) => v.slots), vb.map((v) => v.slots));
  }
});
