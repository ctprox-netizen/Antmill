import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOC_ROLL, DOC_RULE, DOCTRINES, rollDoctrineMul, scaleFx, scaledLine, stepLine, DOCTRINE_LIST, TARGET_LIST, TARGETS, activeDoctrines, doctrineCount, doctrineTier, mendDoctrines, opposite, pairOf, stepsAt, targetsOf, weaponOf, type DoctrineId } from './doctrine.ts';
import { doctrineOfferMul, armyDoctrines, docAhead, bossDoctrineOffer, DOC_GUARANTEE, docFlipLeft, docSkipAmount, takeDocSkip, docIsNew, docOverlap, docRerollsLeft, flipDoctrine, fixEquipment, goalDoctrines, igniteRate, lootOffer, newArmy, reachOf, rerollDoctrineOffer, runReach, takeDoctrine, takeLoot, takeSwap } from './army.ts';
import { makeIsland } from './island.ts';
import { addUnitAt, hitChance, hurt, kitOf, startBattle, step, strikeFor, type Battle, type Unit } from './battle.ts';
import { ORIGINS, PEOPLES, PROMOTIONS, UNITS, type UnitKind } from './data.ts';
import { rng } from './hex.ts';

test('상반 교리: 대상 15개에 둘씩, 단계마다 글과 수치가 있고 한 병사가 받는 교리끼리 같은 수치를 올리지 않는다', () => {
  assert.equal(DOCTRINE_LIST.length, 30); assert.equal(TARGET_LIST.length, 15);
  for (const t of TARGET_LIST) { const [a, b] = pairOf(t); assert.equal(pairOf(t).length, 2, t); assert.equal(opposite(a), b); assert.equal(opposite(b), a); }
  for (const id of DOCTRINE_LIST) {
    assert.equal(DOCTRINES[id].steps.length, 3, id);
    assert.deepEqual(stepsAt(id), ['melee', 'ranged', 'infantry', 'shield'].includes(DOCTRINES[id].target) ? [3, 5, 8] : [2, 4, 7]);
    for (const [line, fx] of DOCTRINES[id].steps) assert.ok(line.length > 4 && Object.keys(fx).length > 0, id);
  }
  for (const k of Object.keys(UNITS) as UnitKind[]) {
    const ts = targetsOf(k);
    assert.deepEqual(ts.map((t) => TARGETS[t].group).slice(0, 3), ['stance', 'body', 'weapon'], k); assert.ok(ts.length <= 4);
    for (const a of ts) for (const b of ts) if (a !== b) for (const x of pairOf(a)) for (const y of pairOf(b)) {
      const both = Object.keys(DOCTRINES[x].steps[2][1]).filter((f) => f in DOCTRINES[y].steps[2][1]);
      assert.deepEqual(both, [], `${k}: ${x} · ${y}`);
    }
  }
  assert.deepEqual([2, 3, 5, 8].map((n) => doctrineTier(n, 'brawl')), [0, 1, 2, 3]);
  assert.deepEqual([1, 2, 4, 7].map((n) => doctrineTier(n, 'pikeThrough')), [0, 1, 2, 3]);
});

test('병종 분류: 문서의 무기표와 같다', async () => {
  const { readFileSync } = await import('node:fs');
  const names = { 검: 'sword', 창: 'spear', 도끼: 'axe', 철퇴: 'mace', '양손 무기': 'great', 활: 'bow', 석궁: 'xbow', 투척: 'throw', 기마: 'mount' } as Record<string, string>;
  const table = new Map<string, string>();
  for (const l of readFileSync(new URL('../docs/DOCTRINE_RULES.md', import.meta.url), 'utf8').split('## 3. 병종 분류')[1].split('## 4.')[0].split('\n')) {
    const [, w, body] = l.split('|').map((x) => x.trim());
    if (!names[w]) continue;
    for (const part of body.replace(/\*/g, '').split(', ')) { const [people, ...rest] = part.split(' '); for (const n of rest.join(' ').split('·')) table.set(n.startsWith('숲의') ? n : `${people} ${n}`, names[w]); }
  }
  const own = (Object.keys(UNITS) as UnitKind[]).filter((k) => (PEOPLES as string[]).includes(UNITS[k].origin as string));
  assert.equal(table.size, own.length);
  for (const k of own) assert.equal(weaponOf(k), table.get(UNITS[k].name), UNITS[k].name);
  assert.deepEqual([targetsOf('nomadCamel'), targetsOf('horseArcher'), targetsOf('javelineer'), targetsOf('shieldbearer')],
    [['melee', 'cavalry', 'mount', 'shield'], ['ranged', 'cavalry', 'bow'], ['ranged', 'infantry', 'throw', 'shield'], ['melee', 'infantry', 'axe', 'shield']]);
});

test('출전한 병사 전체를 부대와 상관없이 세고, 대기는 세지 않는다. 3단계는 각성해야 켜진다', () => {
  const a = newArmy(1, Array(10).fill('shieldbearer'), 21);
  a.route.chapter = 2; a.docSet = [...['ironWall', 'brawl', 'pikeThrough']];
  a.soldiers.forEach((s, i) => { s.squad = 1 + (i % 2); });
  const b = startBattle(makeIsland(21), a, 21);
  assert.deepEqual(b.docs, [{ id: 'brawl', tier: 2, n: 10, capped: true }, { id: 'ironWall', tier: 2, n: 10, capped: true }].sort((x, y) => a.docSet!.indexOf(x.id as DoctrineId) - a.docSet!.indexOf(y.id as DoctrineId)));
  a.doctrines = ['ironWall'];
  assert.equal(startBattle(makeIsland(21), a, 21).docs!.find((d) => d.id === 'ironWall')!.tier, 3);
  a.soldiers.slice(0, 4).forEach((s) => { s.squad = 0; });
  assert.deepEqual(activeDoctrines(a.soldiers.filter((s) => s.squad).map((s) => s.kind), armyDoctrines(a), a.doctrines).map((d) => d.tier), [2, 2]);
  assert.equal(doctrineCount('ironWall', ['shieldbearer', 'pikeman', 'hunter']), 1);
});

test('교리의 장래: 지금 세는 병사와, 승급하면 세는 병사를 따로 센다', () => {
  const men = ['conscript', 'conscript', 'conscript'] as UnitKind[];
  const x = docAhead('quickLoad', men); assert.deepEqual([x.now, x.later], [0, 3]);
  assert.ok(x.by.length && x.by.every((k) => DOCTRINES.quickLoad.counts(k)));
  const m = docAhead('firstStrike', men); assert.deepEqual([m.now, m.later, m.by], [3, 0, []]);
  assert.deepEqual(docAhead('quickLoad', ['knight']), { now: 0, later: 0, by: [] }, '갈 수 없는 길은 세지 않는다');
});

test('목표 전투: 어떤 부족 조합에서도 교리 셋이 나오고, 지금 켜지는 것과 승급하면 켜지는 것이 있다', () => {
  for (let i = 0; i < PEOPLES.length; i++) for (let j = i + 1; j < PEOPLES.length; j++) for (let k = j + 1; k < PEOPLES.length; k++) for (let seed = 1; seed <= 20; seed++) {
    const three = [PEOPLES[i], PEOPLES[j], PEOPLES[k]], a = newArmy(1, [0, 1, 2, 3, 4, 5].map((n) => ORIGINS[three[n % 3]].recruit), seed, undefined, three);
    a.soldiers.forEach((s) => { s.squad = 1; });
    assert.ok(!a.docSet?.length, '시작할 때는 교리가 없다');
    const loot = lootOffer(a, 'hunt'), docs = loot.map((l) => 'doctrine' in l ? l.doctrine : null) as DoctrineId[], kinds = a.soldiers.map((s) => s.kind), reach = runReach(a);
    assert.equal(docs.length, 3); assert.ok(docs.every(Boolean));
    assert.equal(new Set(docs.map((d) => DOCTRINES[d].target)).size, 3, '대상이 서로 다르다');
    assert.ok(docs.every((d) => reach.some((u) => DOCTRINES[d].counts(u))));
    assert.ok(docAhead(docs[0], kinds).now >= stepsAt(docs[0])[0], '첫째는 지금 켜진다');
    assert.ok(docAhead(docs[1], kinds).later > 0, '둘째는 승급하면 는다');
  }
});

test('목표 전투의 첫 후보는 공들여 키운 병사를 먼저 본다', () => {
  const firsts = (kinds: UnitKind[]) => Array.from({ length: 60 }, (_, seed) => { const a = newArmy(1, kinds, seed + 1); a.soldiers.forEach((s) => { s.squad = 1; }); return DOCTRINES[(lootOffer(a, 'hold')[0] as { doctrine: DoctrineId }).doctrine]; });
  const four = Object.keys(UNITS).find((k) => k === 'masterArcher' || (UNITS[k as UnitKind].tier === 4 && DOCTRINES.strongBow.counts(k as UnitKind) && !UNITS[k as UnitKind].mounted)) as UnitKind;
  assert.ok(firsts([four, four, 'conscript', 'conscript', 'conscript', 'conscript']).every((d) => d.counts(four)), '4티어 궁수 둘이 징집병 넷보다 먼저');
  assert.ok(firsts([four, 'conscript', 'conscript', 'conscript', 'conscript']).some((d) => d.counts(four)), '기준이 낮아져 혼자서도 가끔 먼저 본다');
});

test('하나를 얻으면 반대 교리는 보상에 나오지 않고, 구할 수 없는 병종의 교리도 나오지 않는다', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const a = newArmy(1, ['conscript', 'conscript', 'conscript'], seed);
    a.docSet = [...['brawl', 'pikeThrough', 'farLine']];
    a.soldiers.forEach((s) => { s.squad = 1; });
    const reach = runReach(a);
    for (let k = 0; k < 6; k++) {
      const offer = bossDoctrineOffer(a, ['south', 'west', 'white', 'lion', 'wolf', 'north'][k]);
      assert.ok(offer.length >= 2 && offer.length <= 3 && new Set(offer).size === offer.length);
      for (const d of offer) {
        assert.ok(!armyDoctrines(a).includes(opposite(d)) && !offer.includes(opposite(d)), d);
        assert.ok(reach.some((u) => DOCTRINES[d].counts(u)), d);
      }
      for (const l of lootOffer(a, 'seal')) if ('doctrine' in l) assert.ok(docIsNew(a, l.doctrine));
      a.docOffer = offer; takeDoctrine(a, offer[k % offer.length]);
    }
    const known = armyDoctrines(a);
    assert.ok(known.every((d) => !known.includes(opposite(d))));
  }
});

test('각성만 기다리는 교리를 보스 보상 맨 앞에 두고, 추가와 각성은 따로다', () => {
  const a = newArmy(1, Array(9).fill('hunter'), 7);
  a.route.chapter = 2; a.soldiers.forEach((s) => { s.kind = 'hunter'; s.squad = 1; });
  a.docSet = [...['strongBow', 'brawl', 'ironWall']];
  const offer = bossDoctrineOffer(a, 'lion');
  assert.equal(offer[0], 'strongBow'); assert.ok(offer.some((d) => docIsNew(a, d)));
  a.docOffer = offer; const add = offer.find((d) => docIsNew(a, d))!; takeDoctrine(a, add);
  assert.ok(a.docSet!.includes(add) && !a.doctrines?.includes(add));
  a.docOffer = ['strongBow']; takeDoctrine(a, 'strongBow');
  assert.deepEqual(a.doctrines, ['strongBow']);
});

test('예전 저장: 옛 교리 대신 지금 병사에 맞는 새 교리를 같은 수만큼 받는다', () => {
  const a = newArmy(1, Array(4).fill('conscript'), 4);
  Object.assign(a, { docSet: ['shieldWall', 'spearForest', 'boltLine', 'arrowRain'], doctrines: ['shieldWall', 'coastLine'], docOffer: ['arrowRain'], completedDoctrines: ['shieldWall'], loot: [{ doctrine: 'axeBand' }, { gold: 5 }] });
  fixEquipment(a);
  assert.deepEqual([a.docSet, a.doctrines, a.docOffer, a.completedDoctrines, a.docSwap], [[], [], undefined, [], { awake: 2, add: 2 }]);
  assert.ok(a.loot!.every((l) => 'gold' in l));
  fixEquipment(a); assert.deepEqual(a.docSwap, { awake: 2, add: 2 }, '다시 읽어도 그대로');
  takeSwap(a);
  assert.ok(!a.docSwap && a.docSet!.length === 5 && a.doctrines!.length === 2 && a.doctrines!.every((d) => a.docSet!.includes(d)), String(a.doctrines));
  const kept = JSON.stringify([a.docSet, a.doctrines]); fixEquipment(a);
  assert.equal(JSON.stringify([a.docSet, a.doctrines]), kept); assert.ok(!a.docSwap);
  assert.deepEqual(mendDoctrines(['brawl', 'firstStrike', 'nope', 'brawl']), ['brawl']);
});

// ---- the rules at work: one soldier with one doctrine, and a foe that does not fall ----
function duel(kind: UnitKind, id: DoctrineId | null, tier = 2, foeKind: UnitKind = 'thrall') {
  const b = startBattle(makeIsland(21), newArmy(1, ['conscript'], 21), 21);
  b.units = b.units.filter((u) => u.side === 'ally' && !u.hero).slice(0, 1);
  const at = b.units[0]; b.units = [];
  const put = (side: 'ally' | 'enemy', k: UnitKind, dx: number, dz = 0) => { const u = addUnitAt(b, side, k, at.x + dx, at.z + dz); u.rising = 0; u.maxHp = u.hp = 1e6; u.facing = side === 'ally' ? Math.PI / 2 : -Math.PI / 2; return u; };
  const me = put('ally', kind, 0), foe = put('enemy', foeKind, UNITS[kind].ranged ? 4 : 0.8);
  if (id) dress(b, me, id, tier);
  b.rand = () => 0;
  return { b, me, foe, put };
}
function dress(b: Battle, u: Unit, id: DoctrineId, tier: number) {
  u.docIn = true; u.docFx = DOCTRINES[id].steps[tier - 1][1];
  u.docSt = { px: u.x, pz: u.z, ax: u.x, az: u.z, postT: b.t, stillT: b.t, walked: 0, ammo0: u.ammo };
}
/** One blow (a shot lands at once), and what it took off the foe. */
function blow(b: Battle, u: Unit, o: Unit) {
  u.cd = 0; u.bowAimAt = b.t; u.facing = Math.atan2(o.x - u.x, o.z - u.z);
  const h = o.hp; strikeFor(b, u, o);
  for (const f of b.flying?.splice(0) ?? []) f.run();
  return h - o.hp;
}
/** A number of a doctrine's own table: tuning it moves the test with it. */
const fx = (id: DoctrineId, tier: number) => DOCTRINES[id].steps[tier - 1][1];
const near = (a: number, b: number, why = '') => assert.ok(Math.abs(a - b) < 0.02 * Math.max(1, Math.abs(b)), `${why} ${a} ≠ ${b}`);
/** Unarmoured and unsheltered foes: a blow's ratio is the doctrine's own. */
const ratio = (kind: UnitKind, id: DoctrineId, tier: number, set: (s: ReturnType<typeof duel>) => void = () => {}, foe: UnitKind = 'thrall') => {
  const out = [null, id].map((d) => { const s = duel(kind, d, tier, foe); s.foe.gearDef = -(UNITS[foe].def ?? 0); set(s); return blow(s.b, s.me, s.foe); });
  return out[1] / out[0];
};

test('교전 방식: 선제 강타와 난전, 조준 사격과 기동 사격', () => {
  const f = duel('axeman', 'firstStrike', 3); f.foe.gearDef = 0;
  const first = blow(f.b, f.me, f.foe), second = blow(f.b, f.me, f.foe);
  near(first / second, 1 + fx('firstStrike', 3).firstHit!, '첫 공격');
  f.b.t += 5.1; near(blow(f.b, f.me, f.foe) / second, 1 + fx('firstStrike', 3).firstHit!, '5초 쉬면 다시');
  f.foe.hp = 1; blow(f.b, f.me, f.foe); assert.ok(f.foe.fallen);
  const next = f.put('enemy', 'thrall', 0.8); near(blow(f.b, f.me, next) / second, 1 + fx('firstStrike', 3).firstHit!, '쓰러뜨리면 다시 첫 공격');
  const g = duel('axeman', 'brawl', 3), hits = Array.from({ length: 7 }, () => blow(g.b, g.me, g.foe));
  const duel1 = fx('brawl', 3).duel!; near(hits[1] / hits[0], 1 + duel1); near(hits[5] / hits[0], 1 + 5 * duel1); near(hits[6] / hits[0], 1 + 5 * duel1, '다섯 번까지');
  g.foe.hp = 1; blow(g.b, g.me, g.foe);
  near(blow(g.b, g.me, g.put('enemy', 'thrall', 0.8)) / hits[0], 1 + 2.5 * duel1, '절반을 다음 적에게');
  near(ratio('hunter', 'aimedShot', 2, ({ b, me }) => { b.t += 3.1; if (me.docSt) me.docSt.stillT = b.t - 3.1; }), 1 + 3 * fx('aimedShot', 2).aim!);
  near(ratio('hunter', 'aimedShot', 2), 1, '막 멈췄으면 없음');
  const s = duel('hunter', 'aimedShot', 3); s.me.docSt!.stillT = s.b.t - 4; s.b.rand = () => 0.999;
  assert.ok(blow(s.b, s.me, s.foe) > 0, '3초 멈추면 빗나가지 않는다');
  const r = duel('hunter', 'runShot', 3); r.foe.x += 8; r.me.cd = 5;
  for (let i = 0; i < 35; i++) { r.me.x += 0.1; r.b.t += 0.05; step(r.b, 0.0001); }
  assert.ok((r.me.docSt!.runUntil ?? 0) > r.b.t && r.me.cd <= 0.001, '옮기면 켜지고 첫 사격이 바로');
  const moving = (s: ReturnType<typeof duel>) => { if (s.me.docSt) s.me.docSt.runUntil = s.b.t + 1; }, run = fx('runShot', 2).runShot!;
  near(ratio('hunter', 'runShot', 2, moving), 1 + run); near(ratio('horseArcher', 'runShot', 2, moving), 1 + run * DOC_RULE.runRider, '늘 달리는 말 위에서는 일부만');
});

test('병종: 강행군과 진지 사수, 배치, 경기병과 중기병', () => {
  const took = (s: ReturnType<typeof duel>, ranged: boolean, by = s.foe) => { const h = s.me.hp; hurt(s.b, s.me, 1000, by, ranged); return h - s.me.hp; };
  const cmp = (kind: UnitKind, id: DoctrineId, tier: number, ranged: boolean, set: (s: ReturnType<typeof duel>) => void = () => {}) => {
    const [p, q] = [null, id].map((d) => { const s = duel(kind, d, tier); set(s); return took(s, ranged); }); return q / p;
  };
  near(cmp('axeman', 'forcedMarch', 2, true, ({ b, me }) => { if (me.docSt) me.docSt.advUntil = b.t + 1; }), 1 - fx('forcedMarch', 2).march!.arrow);
  near(cmp('axeman', 'forcedMarch', 2, true), 1, '다가가지 않으면 없음');
  near(cmp('axeman', 'holdGround', 2, false, ({ b, me }) => { if (me.docSt) me.docSt.postT = b.t - 2.1; }), 1 - fx('holdGround', 2).hold!.cut);
  near(cmp('axeman', 'holdGround', 2, false), 1);
  const h = duel('axeman', 'holdGround', 3); h.foe.x += 30; h.me.docSt!.postT = -5; h.me.stun = 1;
  for (let i = 0; i < 11; i++) step(h.b, 0.05);
  assert.ok(h.me.stun <= 0, '기절이 절반'); 
  near(cmp('hunter', 'nearLine', 2, false), 0.75); near(cmp('hunter', 'nearLine', 2, true), 1);
  near(cmp('hunter', 'farLine', 3, true), 0.7); near(cmp('hunter', 'farLine', 3, true, ({ me, foe }) => { foe.x = me.x + 1; }), 1, '붙은 적이 있으면 없음');
  near(cmp('lancer', 'lightHorse', 1, false), 1 + fx('lightHorse', 1).taken!); near(cmp('lancer', 'heavyHorse', 2, false), 1 + fx('heavyHorse', 2).taken!);
  near(cmp('lancer', 'heavyHorse', 3, false, ({ put }) => { put('enemy', 'thrall', -0.8); put('enemy', 'thrall', 0, 0.8); put('enemy', 'thrall', 0, -0.8); }), 1 + fx('heavyHorse', 3).taken! - fx('heavyHorse', 3).crowdCut!);
  const a = newArmy(1, Array(6).fill('hunter'), 5); a.soldiers.forEach((s) => { s.squad = 1; });
  const speed = (docs: DoctrineId[]) => { a.docSet = [...docs]; return startBattle(makeIsland(5), a, 5).units.find((u) => u.kind === 'hunter')!; };
  assert.equal(speed(['farLine']).relicRange, 2); assert.equal(speed(['nearLine']).relicRange, -0.5);
});

test('무기: 맞히면 생기는 일', () => {
  // 검
  const r = duel('swordsman', 'riposte', 3), before = r.foe.hp;
  hurt(r.b, r.me, 10, r.foe, false); assert.ok(r.foe.hp < before && r.me.docEvents?.riposte === 1);
  const mid = r.foe.hp; hurt(r.b, r.me, 10, r.foe, false); assert.equal(r.foe.hp, mid, '1초에 한 번');
  const soon = hitChance(r.b, r.foe, r.me, false); r.b.t += 1.6; assert.equal(hitChance(r.b, r.foe, r.me, false) - soon, 20, '반격 뒤 회피 +20');
  near(ratio('forestWarrior', 'vitalStrike', 2), 1); near(ratio('forestWarrior', 'vitalStrike', 2, ({ foe }) => { foe.facing = Math.PI / 2; }), 1 + fx('vitalStrike', 2).flank!);
  // 창
  near(ratio('pikeman', 'horseBane', 2, undefined, 'boneRider'), 1 + DOC_RULE.capDmg, '대기병 +80%도 합산 상한 +60%에 걸린다'); near(ratio('pikeman', 'horseBane', 2), 1);
  for (const [tier, n] of [[2, 1], [3, 2]]) { const s = duel('pikeman', 'pikeThrough', tier), back = [1.6, 2.4].map((d) => s.put('enemy', 'thrall', d)); blow(s.b, s.me, s.foe); assert.equal(back.filter((x) => x.hp < 1e6).length, n); }
  // 도끼
  near(ratio('axeman', 'shieldSplit', 2, ({ foe }) => { foe.shattered = true; }, 'ironShield'), 1 + fx('shieldSplit', 2).bareDmg!); near(ratio('axeman', 'shieldSplit', 2, undefined, 'ironShield'), 1); near(ratio('axeman', 'shieldSplit', 2), 1);
  near(ratio('axeman', 'execution', 2, ({ foe }) => { foe.hp = foe.maxHp * 0.39; }), 1 + DOC_RULE.capDmg, '처형 +80%도 합산 상한 +60%에 걸린다'); near(ratio('axeman', 'execution', 2), 1);
  const x = duel('axeman', 'execution', 3); x.foe.maxHp = 100; x.foe.hp = 1; blow(x.b, x.me, x.foe); assert.ok(x.foe.fallen && x.me.cd <= 0.15, '처형하면 바로 다음 공격');
  // 철퇴
  const c = duel('marshMace', 'armorCrush', 2); for (let i = 0; i < 7; i++) blow(c.b, c.me, c.foe); assert.equal(c.foe.sunder?.n, 5);
  const m = duel('marshMace', 'subdue', 3); blow(m.b, m.me, m.foe); const long = m.foe.stun; near(long, UNITS.marshMace.stunHit! + fx('subdue', 3).stunAdd!); assert.ok((m.foe.slowUntil ?? 0) > m.b.t + long);
  m.foe.stun = 0; blow(m.b, m.me, m.foe); near(m.foe.stun, UNITS.marshMace.stunHit!, '3초에 한 번');
  // 양손
  near(ratio('greatsword', 'overhead', 2), 1.55);
  const side = (id: DoctrineId | null) => { const s = duel('greatsword', id, 2), y = s.put('enemy', 'thrall', 0.7, 0.5); y.gearDef = -9; s.foe.gearDef = -9; blow(s.b, s.me, s.foe); return 1e6 - y.hp; };
  near(side('overhead') / side(null), 0.5, '옆 적은 절반'); near(side('wideSwing') / side(null), 1);
  const w = duel('greatsword', 'wideSwing', 3); w.put('enemy', 'thrall', 0.7, 0.5); w.put('enemy', 'thrall', 0.7, -0.5); blow(w.b, w.me, w.foe); assert.ok(w.me.cd <= 0.15);
  // 활·석궁
  const through = (kind: UnitKind, id: DoctrineId) => { const s = duel(kind, id, 3), back = s.put('enemy', 'thrall', 6); s.b.rand = () => 0.5; const d = blow(s.b, s.me, s.foe); return [(1e6 - back.hp) / d, s] as const; };
  const [bow, bs] = through('hunter', 'strongBow'); assert.ok(bow > 0.4 && bow < 0.75 && (bs.foe.slowUntil ?? 0) > bs.b.t); assert.ok(through('crossbow', 'piercingBolt')[0] > 0.25);
  const q = duel('hunter', 'rapidShot', 3); blow(q.b, q.me, q.foe); assert.equal(q.me.docEvents?.rapidShot, 1);
  const l = duel('crossbow', 'quickLoad', 3); l.foe.hp = 1; blow(l.b, l.me, l.foe); assert.ok(l.me.cd <= 0.15);
  // 투척
  const t = duel('nomadJavelin', 'throwAll', 2), th = Array.from({ length: 5 }, () => blow(t.b, t.me, t.foe)); near(th[0] / th[4], 1 + fx('throwAll', 2).opening!.dmg); near(th[3] / th[4], 1 + fx('throwAll', 2).opening!.dmg);
  const k = duel('nomadJavelin', 'sparing', 2), ammo = k.me.ammo; blow(k.b, k.me, k.foe); assert.equal(k.me.ammo, ammo, '줄지 않음');
});

test('방패 부수기: 단계마다 방패를 더 빨리 깎고, 3단계는 부순 적을 1초 멈춘다. 적장의 방패는 깨지지 않는다', () => {
  const s = duel('axeman', 'shieldSplit', 3, 'ironShield');
  const p = duel('axeman', 'shieldSplit', 2, 'ironShield');
  s.foe.shieldHp = p.foe.shieldHp = s.foe.shieldMax = p.foe.shieldMax = 1e3;
  blow(s.b, s.me, s.foe); blow(p.b, p.me, p.foe); near((1e3 - s.foe.shieldHp) / (1e3 - p.foe.shieldHp!), 1.6 / 1.4);
  s.foe.shieldHp = p.foe.shieldHp = 1; blow(p.b, p.me, p.foe); assert.ok(p.foe.shattered && p.foe.stun < 1);
  blow(s.b, s.me, s.foe); assert.ok(s.foe.shattered && s.foe.stun >= 1);
  assert.equal(kitOf(s.foe).shield, undefined); assert.ok(UNITS.ironShield.shield !== undefined);
  const g = duel('axeman', 'shieldSplit', 3, 'ironShield'); (g.foe as { gen?: unknown }).gen = {};
  for (let i = 0; i < 6; i++) blow(g.b, g.me, g.foe); assert.ok(!g.foe.shattered);
});

test('방패: 정면에서 맞을 때만 작동한다', () => {
  for (const [facing, works] of [[Math.PI / 2, true], [-Math.PI / 2, false]] as const) {
    const s = duel('swordsman', 'ironWall', 3); s.me.facing = facing;
    const h = s.foe.hp; hurt(s.b, s.me, 100, s.foe, false); assert.equal(s.foe.hp < h, works);
    const h2 = s.foe.hp; hurt(s.b, s.me, 100, s.foe, true); assert.equal(s.foe.hp < h2, works);
    const c = duel('swordsman', 'shieldBash', 3); c.me.facing = facing;
    hurt(c.b, c.me, 100, c.foe, false); blow(c.b, c.me, c.foe); assert.equal(c.foe.stun > 0, works);
    if (works) { c.foe.stun = 0; hurt(c.b, c.me, 100, c.foe, false); blow(c.b, c.me, c.foe); assert.equal(c.foe.stun, 0, '6초마다'); }
  }
});

test('기마: 짧은 거리로 돌격이 차고, 돌격으로 쓰러뜨리면 이어 달린다', () => {
  const charge = (id: DoctrineId | null, tier = 3, hp = 1e6) => { const s = duel('lancer', id, tier); s.foe.hp = hp; s.me.run = 7.5; s.me.runHeading = Math.PI / 2; const d = blow(s.b, s.me, s.foe); return { ...s, d }; };
  near(charge('shockCharge').d / charge(null).d, 1.5); assert.ok(charge('shockCharge').foe.stun >= 1 && charge('shockCharge', 2).foe.stun === 0);
  const c = charge('chainCharge', 3, 1); assert.ok(c.foe.fallen && c.me.run === 7.5 && c.me.cd <= 0.15); assert.ok((charge('chainCharge', 2, 1).me.run ?? 0) < 7.5);
});

test('더해서 최대 +60%: 여러 조건이 겹쳐도 1.6배를 넘지 않는다', () => {
  const s = duel('axeman', 'execution', 2), n = duel('axeman', null);
  Object.assign(s.me, { docFx: { ...s.me.docFx, firstHit: 0.8 } });
  for (const x of [s, n]) { x.foe.gearDef = -9; x.foe.hp = x.foe.maxHp * 0.3; }
  near(blow(s.b, s.me, s.foe) / blow(n.b, n.me, n.foe), 1.6);
});

test('모든 교리를 켠 전투가 끝까지 돌아간다', () => {
  const kinds = ['shieldbearer', 'pikeman', 'hunter', 'crossbow', 'lancer', 'nomadJavelin', 'marshMace', 'greatsword', 'bladedancer', 'horseArcher'] as UnitKind[];
  for (const side of [0, 1]) {
    const a = newArmy(1, kinds as never, 31); a.developerMode = true; a.route.chapter = 2;
    a.soldiers.forEach((s, i) => { s.kind = kinds[i]; s.squad = 1 + i % 2; });
    a.docSet = TARGET_LIST.map((t) => pairOf(t)[side]); a.devDocTier = Object.fromEntries(a.docSet.map((d) => [d, 3]));
    const b = startBattle(makeIsland(31), a, 31); b.hunt = true;
    assert.equal(b.docs!.length, 15);
    for (let t = 0; t < 120 && b.phase !== 'over'; t += 0.05) step(b, 0.05);
    assert.ok(b.units.every((u) => Number.isFinite(u.x) && Number.isFinite(u.hp)));
    assert.ok(b.units.filter((u) => u.docIn).reduce((n, u) => n + Object.keys(u.docEvents ?? {}).length, 0) > 5);
  }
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

test('켜지는 후보 보장 70%: 대부분은 지금 켜지는 것이 있지만 가끔은 전부 무작위다', () => {
  assert.equal(DOC_GUARANTEE, 0.7);
  let goalLive = 0, bossLive = 0; const N = 200;
  for (let seed = 1; seed <= N; seed++) {
    const a = newArmy(1, ['conscript', 'conscript', 'hunter', 'hunter', 'axeman', 'shieldbearer', 'pikeman'], seed);
    a.route.chapter = 2; a.docSet = ['brawl']; a.soldiers.forEach((s) => { s.squad = 1; });
    const kinds = a.soldiers.map((s) => s.kind);
    const live = (d: DoctrineId) => doctrineTier(doctrineCount(d, kinds), d) >= 1;
    if (goalDoctrines(a).some(live)) goalLive++;
    if (bossDoctrineOffer(a).some((d) => live(d) || armyDoctrines(a).includes(d))) bossLive++;
  }
  assert.ok(goalLive / N > 0.75 && goalLive < N, `goal ${goalLive}/${N}`);
  assert.ok(bossLive / N > 0.75, `boss ${bossLive}/${N}`);
});

test('수치 굴림: 20% 약함 85 · 60% 보통 100 · 20% 강함 120, 미리 보이고 각성은 다시 굴리지 않는다', () => {
  assert.deepEqual([0, 0.19, 0.2, 0.79, 0.8, 0.99].map((r) => rollDoctrineMul(() => r)), [0.85, 0.85, 1, 1, 1.2, 1.2]);
  assert.ok(Math.abs(DOC_ROLL.weakAt + (1 - DOC_ROLL.strongAt) - 0.4) < 1e-9);
  const fx = scaleFx(DOCTRINES.strongBow.steps[1][1], 1.4);
  assert.ok(Math.abs(fx.shotThrough! - 0.7) < 1e-9 && Math.abs(fx.shotPierce! - 0.28) < 1e-9);
  assert.equal(scaleFx(DOCTRINES.sparing.steps[1][1], 1.4).ammo, 1, '개수는 굴림을 받지 않는다');
  const a = newArmy(1, ['hunter', 'hunter', 'hunter', 'conscript'], 4);
  a.route.chapter = 2; a.rand = () => assert.fail('미리보기는 난수를 쓰지 않는다');
  const mul = doctrineOfferMul(a, 'strongBow');
  a.rand = () => 0.9; a.loot = [{ doctrine: 'strongBow' }]; takeLoot(a, 0);
  assert.equal(a.docRolls?.strongBow, mul); assert.deepEqual(a.docRolled, { id: 'strongBow', mul });
  a.rand = () => 0; a.docOffer = ['strongBow']; takeDoctrine(a, 'strongBow'); // 각성
  assert.equal(a.docRolls?.strongBow, mul, '각성 재굴림 없음');
  assert.equal(DOC_RULE.capDmg, 0.6, '조건부 피해 합산 상한 +60%');
});

test('교리 없이 가기: 금 80·경험치 총 150 나눠 가짐·승급권, 보스 자리만 1.5배, 연속 선택 체감, 잠금·리롤 소모 없음', () => {
  const a = newArmy(1, ['conscript', 'hunter', 'axeman'], 6);
  a.route.chapter = 2; a.docSet = ['brawl'];
  const offer = () => { a.loot = [{ doctrine: 'ironWall' }]; };
  offer(); const gold0 = a.gold;
  assert.equal(docSkipAmount(a, 'gold', false), 80); assert.equal(docSkipAmount(a, 'xp', false), 150);
  assert.equal(docSkipAmount(a, 'gold', true), 120); assert.equal(docSkipAmount(a, 'xp', true), 225);
  assert.equal(takeDocSkip(a, 'gold', false), 80); assert.equal(a.gold, gold0 + 80); assert.ok(!a.loot);
  offer(); assert.equal(takeDocSkip(a, 'gold', false), 65, '연속 금 체감');
  offer(); assert.equal(takeDocSkip(a, 'gold', false), 50);
  offer(); assert.equal(takeDocSkip(a, 'gold', false), 50, '하한 50');
  offer(); const xp0 = a.soldiers.map((s) => s.xp);
  assert.equal(takeDocSkip(a, 'xp', false), 150, '다른 보상은 체감 초기화, 총량 풀');
  assert.deepEqual(a.soldiers.map((s) => s.xp - xp0[a.soldiers.indexOf(s)]), [50, 50, 50], '만렙 제외 전원이 총량을 나눠 가짐');
  offer(); assert.equal(takeDocSkip(a, 'xp', true), 180, '연속 경험치 풀 120 × 1.5');
  assert.ok(!armyDoctrines(a).includes('ironWall') && !armyDoctrines(a).includes('shieldBash'), '반대 잠금 없음');
  assert.equal(docRerollsLeft(a), 2, '리롤 소모 없음');
  const s = a.soldiers.find((x) => (PROMOTIONS[x.kind] ?? []).length)!;
  const to = PROMOTIONS[s.kind]![0];
  offer(); assert.equal(takeDocSkip(a, 'grant', true, s, to), 1, '승급권은 1.5배 자리에서도 1명');
  assert.equal(s.kind, to); assert.deepEqual(a.docSkipLast, { kind: 'xp', n: 2 }, '승급권은 체감 기록을 초기화하지 않는다');
});

test('리롤은 원정당 두 번, 반대 교체는 한 번만', () => {
  const a = newArmy(1, ['conscript', 'conscript', 'hunter', 'hunter', 'axeman', 'shieldbearer', 'pikeman'], 5);
  a.route.chapter = 2; a.docSet = ['brawl']; a.soldiers.forEach((s) => { s.squad = 1; });
  a.loot = goalDoctrines(a).map((doctrine) => ({ doctrine }));
  assert.equal(docRerollsLeft(a), 2);
  assert.ok(rerollDoctrineOffer(a)); assert.ok(rerollDoctrineOffer(a));
  assert.equal(docRerollsLeft(a), 0); assert.ok(!rerollDoctrineOffer(a));
  assert.equal(a.loot.filter((l) => 'doctrine' in l).length, 3);
  assert.equal(docFlipLeft(a), 1);
  assert.equal(flipDoctrine(a, 'brawl'), 'firstStrike');
  assert.ok(armyDoctrines(a).includes('firstStrike') && !armyDoctrines(a).includes('brawl'));
  assert.equal(docFlipLeft(a), 0); assert.equal(flipDoctrine(a, 'firstStrike'), null);
});

test('점화: 겹치는 인원 셋 이상에서만, 천장 확률까지', () => {
  const mk = (rand: number, dry = 0) => {
    const a = newArmy(1, ['hunter', 'hunter', 'hunter', 'hunter', 'conscript', 'conscript'], 9);
    a.route.chapter = 2; a.docSet = ['aimedShot']; a.soldiers.forEach((s) => { s.squad = 1; });
    a.rand = () => rand; a.docIgniteDry = dry;
    return a;
  };
  assert.ok(docOverlap(mk(0), 'strongBow') >= 3);
  const boss = mk(0.079); boss.docOffer = ['strongBow'];
  const preview = doctrineOfferMul(boss, 'strongBow');
  takeDoctrine(boss, 'strongBow');
  assert.equal(boss.docRolls?.strongBow, preview);
  assert.equal(boss.docIgnited, 'strongBow');
  const fired = mk(0.01); fired.loot = [{ doctrine: 'strongBow' }]; takeLoot(fired, 0);
  assert.ok(fired.doctrines?.includes('strongBow') && fired.docIgnited === 'strongBow' && fired.docIgnitedRun);
  const plain = mk(0.5); plain.loot = [{ doctrine: 'strongBow' }]; takeLoot(plain, 0);
  assert.ok(!plain.doctrines?.includes('strongBow'));
  assert.equal(igniteRate(mk(0, 2)), 0.08); assert.equal(igniteRate(mk(0, 3)), 0.25);
  const pity = mk(0.2, 3); pity.loot = [{ doctrine: 'strongBow' }]; takeLoot(pity, 0);
  assert.ok(pity.doctrines?.includes('strongBow'), '천장 25%에서는 0.2 굴림도 터진다');
});

test('무기 교리 조기 해금: 편성에 있는 무기만 첫 원정 풀에 들어온다', () => {
  const a = newArmy(1, ['hunter', 'hunter', 'hunter', 'conscript', 'conscript', 'conscript'], 3);
  a.pool = 0; a.soldiers.forEach((s) => { s.squad = 1; });
  const seen = new Set<DoctrineId>();
  for (let i = 0; i < 60; i++) goalDoctrines(a).forEach((d) => seen.add(d));
  assert.ok(seen.has('strongBow') || seen.has('rapidShot'), '활 교리가 나온다');
  assert.ok(!seen.has('piercingBolt') && !seen.has('quickLoad'), '석궁 교리는 아직 안 나온다');
});

test('귀족 3가문: 피오르 guard 특화(경직 유지·스탯 하향), 등대 반격 2배, 회색 탑 호위, 귀족 숙련★', async () => {
  const { nobleFinal } = await import('./data.ts');
  // 피오르: 철퇴 경직은 무기 정체성이라 유지, guard 강화, 상위호환 스탯 하향
  assert.equal(UNITS.oathshield.stunHit, 0.25);
  assert.equal(UNITS.oathshield.guard, 0.7);
  assert.equal(UNITS.oathshield.hp, 140);
  assert.ok(UNITS.oathshield.hp > UNITS.marshVeteranMace.hp, '습지 중철퇴보다 여전히 단단하다');
  assert.ok(!UNITS.marshVeteranMace.guard, '습지 철퇴에는 guard가 없다');
  // 등대: 반격 2배 (해안 3배와 차별), 뒷줄 사거리
  assert.equal(UNITS.beaconMarine.braceMul, 2);
  assert.ok(!UNITS.pikeman.braceMul, '해안 장창은 기본 3배');
  assert.ok(UNITS.beaconMarine.range >= UNITS.pikeman.range);
  // 회색 탑: 호위 기능 이전 (삭제 아님, 세이브 호환 유지)
  assert.equal(UNITS.greyRetainer.escortShare, 0.15);
  assert.equal(UNITS.greyOathKnight.escortShare, 0.2);
  // 후반 가치 보정: 귀족 T3도 숙련★ 가능, 가격 구조는 그대로
  assert.ok(nobleFinal('oathshield') && nobleFinal('greyOathKnight') && nobleFinal('beaconMarine'));
  assert.ok(!nobleFinal('retainer') && !nobleFinal('marshVeteranMace'));
});

test('교리 문구 배율: 퍼센트 수치는 배율 반영, 고정 수치는 그대로', () => {
  assert.equal(stepLine('brawl', 1, 1.2), '같은 적을 이어 때릴 때마다 피해 +6% (최대 +30%)');
  assert.equal(stepLine('brawl', 2, 0.85), '같은 적을 이어 때릴 때마다 피해 +8.5% (최대 +42.5%)');
  assert.equal(scaledLine(DOCTRINES.execution.steps[0][0], 1.2), '체력 40% 이하인 적에게 피해 +48%');
  assert.equal(scaledLine(DOCTRINES.riposte.steps[0][0], 1.2), '근접 공격을 받으면 36% 확률로 반격 (피해 60%)');
  assert.equal(scaledLine(DOCTRINES.shieldSplit.steps[0][0], 1.2), '방패 체력을 1.44배로 깎는다. 방패가 부서진 적에게 피해 +24%');
  assert.equal(stepLine('brawl', 1), DOCTRINES.brawl.steps[0][0]);
});
