// 시험판 2 — 최소 구성판: 꺼 둔 시스템이 원정 어디에서도 다시 나오지 않는다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, settle, guideDue, lootOffer, heroOffer } from './army.ts';
import { makeRoute } from './route.ts';
import { CORE, CORE_OPEN } from './core.ts';

const army = () => { const a = newArmy(1, ['conscript', 'conscript', 'highlander', 'woodsman'], 7); a.guide = [...CORE_OPEN]; a.soldiers.forEach((s) => { s.squad = 1; }); return a; };
const won = (a: ReturnType<typeof army>) => { const ids = a.soldiers.map((s) => s.id); return { won: true, kills: new Map(ids.map((i) => [i, 1])), xp: new Map(ids.map((i) => [i, 5])), heroKills: new Map(), fallen: [], fallenHeroes: [] }; };

const t = CORE ? test : test.skip; // run as the full game (ISLES_CORE=0), these are skipped
t('시험판 2: no road events on any chapter map', () => {
  assert.ok(CORE);
  for (let seed = 1; seed < 60; seed++) for (const ch of [1, 2, 3]) {
    const r = makeRoute(seed, ch);
    assert.ok(r.rows.flat().every((p) => p.type !== 'event'), `seed ${seed} 장 ${ch}`);
  }
});

t('시험판 2: an elite and a boss pay no relic, gear or doctrine; plain spoils are recruits and gold', () => {
  for (let seed = 1; seed < 30; seed++) {
    const a = army(); a.seed = seed;
    a.route.row = 4; a.route.rows[4][0] = { ...a.route.rows[4][0], type: 'elite', elite: a.route.rows[4][0].elite ?? 'raiders' as never };
    a.route.col = 0;
    settle(a, won(a) as never, false, false);
    assert.equal(a.offer, undefined); assert.equal(a.relics.length, 0);
    assert.ok(!Object.values(a.equipmentInventory ?? {}).some((n) => n), 'no gear');
    for (const l of lootOffer(a)) assert.ok('recruit' in l || 'gold' in l, JSON.stringify(l));
    assert.deepEqual(guideDue(a, true), []);
  }
  const b = army(); b.route.row = b.route.rows.length - 1;
  settle(b, won(b) as never, true, false);
  assert.equal(b.offer, undefined); assert.equal(b.docOffer, undefined); assert.equal(b.relics.length, 0);
});

t('시험판 2: villages offer no hero', () => {
  const a = army();
  for (const p of a.route.rows.flat()) if (p.type === 'village') assert.deepEqual(heroOffer(a, p), []);
});

test('시험판 2: every people has ten kinds, three lines each to the fourth step, one arm per kind', async () => {
  if (!CORE) return;
  const { UNITS, PROMOTIONS, ORIGINS, DIRECT_FIRE, MASS, CORE_KINDS, armOf } = await import('./data.ts');
  const { Figure } = await import('./figure.ts');
  for (const o of ['coast', 'mountain', 'forest', 'wetland', 'nomad'] as const) {
    const root = ORIGINS[o].recruit, lines = PROMOTIONS[root]!;
    assert.equal(lines.length, 3, o);
    const all = [root];
    for (const l of lines) {
      let k = l; const chain = [k];
      while (PROMOTIONS[k]?.length) { assert.equal(PROMOTIONS[k]!.length, 1, k); k = PROMOTIONS[k]![0]; chain.push(k); }
      assert.deepEqual(chain.map((x) => UNITS[x].tier), [2, 3, 4], chain.join());
      for (const x of chain) assert.equal(UNITS[x].origin, o, x);
      all.push(...chain);
    }
    assert.equal(all.length, 10, o);
    for (const k of all) assert.ok(['보병', '궁병', '기병'].includes(armOf(k)));
  }
  for (const k of CORE_KINDS) {
    assert.ok(MASS[k]! > 0, k);
    const f = new Figure(k); f.update(.016, true); f.attack(); for (let i = 0; i < 30; i++) f.update(.016, false); f.dispose();
  }
  for (const k of ['marshSlingMaster', 'nomadJavRider', 'nomadJavRiderVet', 'nomadJavRiderElite'] as const) assert.ok(DIRECT_FIRE.has(k), k);
  assert.equal(armOf('nomadJavRider'), '기병'); assert.equal(armOf('coastBallista'), '궁병'); assert.equal(armOf('mountainCrusher'), '보병');
});

test('시험판 2: no 기질 born, shown or felt (wounds stay); one hero for each weapon, none regional', async () => {
  if (!CORE) return;
  const { bornTraits, shownTraits, soldierMods } = await import('./traits.ts');
  const { HERO_ROSTER, COMMON_HEROES } = await import('./heroes.ts');
  for (let k = 1; k < 200; k++) assert.deepEqual(bornTraits(k * 7919).traits, []);
  const s = { id: 3, traits: ['brave'] as never[], scars: ['scarArm'] as never[], hurt: true, wound: 'body' as const };
  assert.deepEqual(shownTraits(1, s).traits, []);
  const m = soldierMods(1, s); assert.ok(Object.keys(m).length > 0, 'the wound still bites');
  assert.equal(HERO_ROSTER.length, 13); assert.ok(HERO_ROSTER.every((d) => d.region === null));
  assert.equal(COMMON_HEROES.length, 13);
  const w = HERO_ROSTER.map((d) => d.weapon.split(' · ')[0]); assert.equal(new Set(w).size, w.length);
});

test('시험판 2: growth is a new way of fighting at each step (1차)', async () => {
  if (!CORE) return;
  const { UNITS, PROMOTIONS, COUNTERS } = await import('./data.ts');
  const { hasSwordSwap } = await import('./battle.ts');
  assert.deepEqual(PROMOTIONS.conscript, ['spearman', 'coastRider', 'crossbow']);
  assert.ok(UNITS.coastRider.mounted && !UNITS.coastRider.charge && UNITS.lancer.charge, '경기병 → 돌격은 3티어부터');
  assert.ok(!UNITS.spearman.pikeRank && UNITS.pikeman.pikeRank, '2열 찌르기는 3티어부터');
  assert.ok(UNITS.arbalest.pierce! > UNITS.crossbow.pierce! && UNITS.coastBallista.pavise, '갑옷 뚫기 → 방패 세우고 쏘기');
  assert.equal(UNITS.warlord.ammo, 1); assert.ok(UNITS.berserker.rage, '도끼 한 자루 → 분노');
  assert.ok(!UNITS.hammerer.stunHit && UNITS.armorBreaker.stunHit, '기절은 3티어부터');
  assert.ok(!UNITS.hunter.volley && UNITS.longbow.volley === 2 && UNITS.marksman.range > UNITS.coastBallista.range, '두 발 → 먼 사격');
  assert.ok(!hasSwordSwap('forestRider') && hasSwordSwap('horseArcher'), '칼 전환은 3티어부터');
  assert.ok(COUNTERS.eliteHorseArcher?.preys?.('knight'), '기병 사냥');
  assert.equal(UNITS.marshBill.cleave, 1); assert.ok(!UNITS.marshBill.antiCharge && !UNITS.marshBill.shieldBreak, '장병기는 여럿 베기만');
  assert.ok(UNITS.marshMace.shield === undefined && UNITS.marshVeteranMace.shield, '방패 들고 버티기는 3티어부터');
  assert.ok(!UNITS.nomadJavelin.volley && UNITS.nomadVeteranJav.volley === 2, '두 자루는 3티어부터');
});
