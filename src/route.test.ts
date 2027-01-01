import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRoute, choices, go, finished, isCombatPlace, type Route, type Place } from './route.ts';
import { GOAL, ROUTE, WAVES, wavesFor } from './data.ts';

/** Every path from the start to the general, as lists of place types. */
const paths = (r: Route) => {
  const out: string[][] = [];
  const walk = (row: number, i: number, acc: string[]) => {
    const p = r.rows[row][i], here = [...acc, p.type];
    if (row === r.rows.length - 1) out.push(here);
    else p.next.forEach((j) => walk(row + 1, j, here));
  };
  r.rows[0].forEach((_, i) => walk(0, i, []));
  return out;
};

test('every place can be reached and leads on to the general', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const r = makeRoute(seed, 1);
    assert.equal(r.rows.length, ROUTE.rows, 'chapter has its rows including the general');
    assert.equal(r.rows.length, ROUTE.rows);
    assert.deepEqual(r.rows.at(-1)!.map((p) => p.type), ['boss']);
    assert.equal(r.rows[0].length, 1, 'one landing');
    r.rows.forEach((row, i) => {
      if (i === 0) assert.ok(row.every((p) => p.type === 'battle' && p.field === 'coast'));
      if (i === ROUTE.campRow) assert.ok(row.every((p) => p.type === 'camp'), 'the step before the general is a camp');
      else if (ROUTE.restRows.includes(i)) assert.ok(row.every((p) => p.type === 'village'));
      if (i === ROUTE.campRow - 1) assert.ok(row.every((p) => p.type !== 'camp'), 'no camp right before the sure one');
      if (i === GOAL.row) assert.ok(row.every((p) => p.type === 'goal'));
      if (i === r.rows.length - 1) assert.deepEqual(row.map((p) => p.type), ['boss']);
      if (i < ROUTE.eliteFrom) assert.ok(row.every((p) => p.type !== 'elite'));
      for (const p of row) {
        if (p.type === 'village') assert.ok(p.origin && p.stock > 0);
        else if (p.type === 'camp') assert.equal(p.stock, 1);
        else if (p.type === 'event') assert.ok(p.event && p.stock === 1);
        else assert.ok(p.field);
        if (p.type === 'elite') assert.ok(p.elite); else assert.ok(!p.elite);
        if (i < r.rows.length - 1) assert.ok(p.next.length > 0, `seed ${seed} row ${i} dead end`);
        for (const j of p.next) assert.ok(j >= 0 && j < r.rows[i + 1].length);
      }
      if (i > 0) row.forEach((_, j) => assert.ok(r.rows[i - 1].some((p) => p.next.includes(j)), `seed ${seed} row ${i}:${j} unreachable`));
    });
  }
});

test('the map branches, and no path has two villages or two elites in a row', () => {
  let elites = 0, branches = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const r = makeRoute(seed, 1);
    for (const path of paths(r)) for (let i = 1; i < path.length; i++)
      if (path[i] === path[i - 1]) assert.ok(path[i] === 'battle', `seed ${seed}: ${path.join(' ')}`);
    elites += r.rows.flat().filter((p) => p.type === 'elite').length;
    branches += r.rows.flat().filter((p) => p.next.length > 1).length;
  }
  assert.ok(elites / 200 >= 0.9, `elites per map ${elites / 200}`); // 0.321: nine rows, an elite or more a map
  assert.ok(branches / 200 >= 3, `forks per map ${branches / 200}`);
});

test('walking the route only allows linked places, and keeps the trail', () => {
  const r = makeRoute(3, 1);
  assert.deepEqual(choices(r), r.rows[0].map((_, i) => i));
  while (!finished(r)) {
    const options = choices(r);
    assert.ok(options.length, 'an uncleared encounter blocks the next step');
    go(r, options[0]);
    const current = r.rows[r.row][r.col];
    if (isCombatPlace(current)) current.cleared = true; // simulate winning the encounter
  }
  assert.equal(r.trail.length, ROUTE.rows);
  assert.deepEqual(choices(r), []);
  assert.throws(() => go(r, 0));
});

test('a selected combat place blocks the route until it is won', () => {
  const r = makeRoute(17, 1);
  go(r, 0);
  const current = r.rows[r.row][r.col];
  assert.ok(isCombatPlace(current));
  assert.deepEqual(choices(r), []);
  current.cleared = true;
  assert.deepEqual(choices(r), current.next);
});

test('where the road forks an elite can be avoided, and elites are a real part of the chart', () => {
  let elites = 0, places = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const r = makeRoute(seed, 1);
    r.rows.forEach((row, ri) => row.forEach((p, i) => {
      if (ri >= ROUTE.eliteFrom && ri < r.rows.length - 1 && !['village', 'goal', 'camp'].includes(p.type)) { places++; if (p.type === 'elite') elites++; }
      if (p.next.length > 1 && ri < r.rows.length - 1)
        assert.ok(p.next.some((j) => r.rows[ri + 1][j].type !== 'elite'), `seed ${seed} forced elite after ${i}`);
      if (p.type === 'elite') for (const j of p.next) assert.notEqual(r.rows[ri + 1][j].type, 'elite', 'never two elites in a row');
    }));
  }
  const share = elites / places;
  assert.ok(share > 0.15 && share < 0.4, `elite share ${share}`);
});

test('maps hold camps and meetings too, now and then', () => {
  let camps = 0, events = 0;
  for (let seed = 1; seed <= 200; seed++) for (const p of makeRoute(seed, 1).rows.flat()) { if (p.type === 'camp') camps++; if (p.type === 'event') events++; }
  assert.ok(camps / 200 >= 1 && events / 200 >= 1, `camps ${camps / 200}, events ${events / 200} per map`);
});

test('one step of every chapter holds the three goal islands, one of each, and every way passes one', () => {
  for (let seed = 1; seed <= 200; seed++) for (const ch of [1, 2, 3]) {
    const r = makeRoute(seed, ch);
    const row = r.rows[GOAL.row];
    assert.deepEqual(row.map((p) => p.goal).sort(), ['hold', 'hunt', 'seal'], `seed ${seed}`);
    assert.ok(row.every((p) => p.type === 'goal' && p.field));
    assert.equal(r.rows.flat().filter((p) => p.type === 'goal').length, 3);
    // every place before it leads on to it, and every place after it is reached from it
    assert.ok(r.rows[GOAL.row - 1].every((p) => p.next.length > 0));
    const reached = new Set(row.flatMap((p) => p.next));
    assert.equal(reached.size, r.rows[GOAL.row + 1].length);
  }
});


test('the opening fight already asks for a real line, and enemy numbers climb steadily to island seven', () => {
  assert.deepEqual(WAVES.base, [2, 3, 3]);
  assert.deepEqual(wavesFor(1), [2, 3, 3]);
  assert.deepEqual(wavesFor(7).map((n) => Math.round(n * 10) / 10), [5.6, 6.6, 6.6]);
  assert.deepEqual(ROUTE.restRows, [8], 'ten rows: the camp just before the general is fixed');
  assert.equal(ROUTE.campRow, 8);
  assert.equal(ROUTE.rows, 10);
  assert.deepEqual(ROUTE.fightRows, [2, 4], 'and the third and fifth steps are always fights');
});

test('the eighth step always holds one shop: a village or a peddler', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const row = makeRoute(seed, 1).rows[ROUTE.shopRow];
    const shops = row.filter((p) => p.type === 'village' || (p.type === 'event' && p.event === 'merchant'));
    assert.ok(shops.length >= 1, `seed ${seed}: ${row.map((p) => p.type).join(' ')}`);
  }
});

test('developer mode can jump to any node and cancel a fight without corrupting normal links', async () => {
  const { developerJump, commit, unchoose } = await import('./route.ts');
  const route = makeRoute(333, 1);
  const prior = { row: route.row, col: route.col, trail: [...route.trail] };
  const boss = developerJump(route, route.rows.length - 1, 0);
  assert.equal(boss.type, 'boss');
  assert.equal(unchoose(route), true);
  assert.deepEqual({ row: route.row, col: route.col, trail: route.trail }, prior);
  developerJump(route, route.rows.length - 1, 0);
  commit(route);
  assert.equal(unchoose(route), false);
  developerJump(route, 0, 0);
  assert.equal(route.row, 0);
  assert.equal(unchoose(route), true);
  assert.equal(route.row, route.rows.length - 1);
});
test('developer chapters generate the selected realm goals, encounters and boss while preserving the army', async () => {
  const { newArmy, enableDeveloperArmy, developerChapter, campaignWon } = await import('./army.ts');
  const { developerJump } = await import('./route.ts');
  const { REALM_ELITES, REALM_EVENTS } = await import('./data.ts');
  const a = newArmy(1, ['conscript'], 77);
  assert.throws(() => developerChapter(a, 3, 'west'));
  enableDeveloperArmy(a);
  const s = a.soldiers[0];
  for (const [chapter, realm] of [[2,'north'],[2,'south'],[2,'west'],[3,'white'],[3,'lion'],[3,'wolf']] as const) {
    developerChapter(a, chapter, realm);
    assert.equal(a.route.chapter, chapter);
    assert.equal(a.route.realm, realm);
    assert.equal(a.soldiers[0], s);
    for (const row of a.route.rows) for (const p of row) {
      if (p.elite) assert.ok(REALM_ELITES[realm].includes(p.elite));
      if (p.event && p.event !== 'merchant' && p.event !== 'nobleCompany') assert.ok(REALM_EVENTS[realm].includes(p.event));
    }
    developerJump(a.route, a.route.rows.length - 1, 0).cleared = true;
    assert.equal(campaignWon(a), false);
  }
});

test('the rare noble company is a single campaign-wide draw, not repeated in later chapters or realms', () => {
  let found=0;
  for (let seed=1;seed<=500;seed++) {
    const count=(c:number,r?:Parameters<typeof makeRoute>[2])=>makeRoute(seed,c,r).rows.flat().filter(p=>p.event==='nobleCompany').length;
    const two=count(2), three=count(3);
    assert.ok(two+three<=1);
    assert.equal(count(1),0);
    assert.equal(count(4),0);
    if (two) { assert.equal(count(3,'white'),0); assert.equal(count(3,'lion'),0); assert.equal(count(3,'wolf'),0); }
    if (three) { assert.equal(count(2,'north'),0); assert.equal(count(2,'south'),0); assert.equal(count(2,'west'),0); }
    found+=two+three;
  }
  assert.ok(found>70 && found<190, String(found));
});


test('every road to the general passes at least one village', () => {
  for (let seed = 1; seed <= 60; seed++) for (const ch of [1, 2, 3]) {
    const rows = makeRoute(seed, ch).rows;
    const walk = (r: number, i: number, v: number): void => {
      const p = rows[r][i], n = v + (p.type === 'village' ? 1 : 0);
      if (!p.next.length || r >= rows.length - 2) { assert.ok(n >= ROUTE.villagesPerRoad, `seed ${seed} chapter ${ch}: a road with ${n} village`); return; }
      for (const j of p.next) walk(r + 1, j, n);
    };
    rows[0].forEach((_, i) => walk(0, i, 0));
  }
});

test('원정 길이: a chapter holds five to six ordinary fights on average, and the general', () => {
  for (const ch of [1, 2, 3]) {
    let fights = 0, roads = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const rows = makeRoute(seed, ch).rows;
      const walk = (r: number, i: number, n: number): void => {
        const p = rows[r][i], m = n + (['battle', 'elite', 'goal'].includes(p.type) ? 1 : 0);
        if (p.type === 'boss') { fights += n; roads++; return; }
        for (const j of p.next) walk(r + 1, j, m);
      };
      rows[0].forEach((_, i) => walk(0, i, 0));
    }
    assert.ok(fights / roads > 5 && fights / roads < 6, `chapter ${ch}: ${fights / roads} fights a road`);
  }
});

test('슬더스식 지도: elite hunting roads, forks of two kinds, ambushes under the "?"', () => {
  let maps = 0, hunt = 0, forks = 0, twins = 0, amb = 0;
  for (let seed = 1; seed <= 200; seed++) for (const ch of [1, 2, 3]) {
    const r = makeRoute(seed, ch), steps = r.rows.length - 1; maps++;
    const roads: Place[][] = [];
    const walk = (ri: number, i: number, path: Place[]) => { const n = [...path, r.rows[ri][i]]; if (ri >= steps - 1) { roads.push(n); return; } for (const j of r.rows[ri][i].next) walk(ri + 1, j, n); };
    r.rows[0].forEach((_, i) => walk(0, i, []));
    if (Math.max(...roads.map((x) => x.filter((p) => p.type === 'elite').length)) >= ROUTE.eliteHunt) hunt++;
    r.rows.forEach((row, ri) => row.forEach((p) => {
      if (p.ambush) { amb++; assert.equal(p.type, 'battle'); assert.ok(!p.sig && ri > 0 && ri !== GOAL.row && ri < ROUTE.campRow && !ROUTE.fightRows.includes(ri)); }
      if (p.next.length < 2 || ri + 1 === ROUTE.campRow || ri + 1 >= steps) return;
      forks++;
      const kinds = p.next.map((j) => r.rows[ri + 1][j].type).filter((t) => t !== 'battle' && t !== 'goal');
      if (new Set(kinds).size < kinds.length) twins++;
    }));
  }
  assert.ok(hunt / maps > 0.75, `maps with an elite hunting road ${hunt}/${maps}`);
  assert.ok(twins / forks < 0.12, `forks into two of a kind ${twins}/${forks}`);
  assert.ok(amb / maps > 0.25 && amb / maps < 0.7, `ambushes a map ${amb / maps}`);
});

test('시작 칸은 장마다 왼쪽 가운데 하나이고, 거기서 길이 갈라진다', () => {
  for (const ch of [1, 2, 3]) for (let seed = 1; seed <= 60; seed++) {
    const r = makeRoute(seed, ch);
    assert.equal(r.rows[0].length, 1); assert.equal(r.rows[0][0].lane, (ROUTE.lanes - 1) / 2);
    assert.deepEqual([...r.rows[0][0].next], r.rows[1].map((_, i) => i), 'every road is open from the landing');
    assert.ok(r.rows[1].length >= 2, `seed ${seed}: no choice after the landing`);
  }
});
