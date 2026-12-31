// 병종 수치 규칙(docs/UNIT_BALANCE_RULES.md)을 값이 바뀔 때마다 자동으로 확인한다
import test from 'node:test';
import assert from 'node:assert/strict';
import { UNITS, PROMOTIONS, isHouse, isFoeOrigin } from './data.ts';

// 규칙 지수: 표준 대상(방어3·회피5) 상대 DPS × 표준 공격(피해10·명중90) 상대 유효 체력
const idx=(u:any)=>{ const acc=u.acc??95; const p=Math.min(1,Math.max(.1,(acc-5)/100)); const pr=u.pierce??0; const d=Math.max(u.dmg*.3,u.dmg-3*(1-pr));
  const dps=p*d/u.cooldown; const pin=Math.min(1,Math.max(.1,(90-(u.eva??0))/100)); const din=Math.max(3,10-(u.def??0)); const ehp=u.hp*10/(pin*din);
  let c=1; if((u.cleave??0)>=2) c*=1.15; if(u.pavise) c*=1.10; if(u.ranged&&u.melee) c*=1.10;
  return 100*Math.sqrt(dps*ehp)/17.1499*c; };
const U = UNITS as Record<string, any>;

test('no two units share the exact same combat numbers', () => {
  const keys = ['hp','dmg','cooldown','range','speed','def','acc','eva','pierce','meleePierce','shield','guard','ammo','cleave','antiCharge','pavise'];
  const sig = (u: any) => JSON.stringify([...keys.map((k) => u[k] ?? null), u.melee ? [u.melee.dmg, u.melee.cooldown] : null, !!u.ranged, !!u.mounted]);
  const seen = new Map<string, string>();
  for (const [k, u] of Object.entries(U)) { const s = sig(u); assert.ok(!seen.has(s), `${k} = ${seen.get(s)}`); seen.set(s, k); }
});

test('a house soldier gains health on every promotion', () => {
  for (const [k, nxs] of Object.entries(PROMOTIONS) as [string, string[]][]) {
    if (!isHouse(U[k]?.origin)) continue;
    for (const nx of nxs) if (isHouse(U[nx]?.origin)) assert.ok(U[nx].hp > U[k].hp, `${U[k].name} ${U[k].hp} → ${U[nx].name} ${U[nx].hp}`);
  }
});

// 역할이 바뀌어 지수에 안 잡히는 장점(기동·근접 전환)이 있는 승급만 예외로 둔다
const GROWTH_EXCEPT = new Set<string>([]);
test('an allied promotion grows at least 15% on the rule index', () => {
  for (const [k, nxs] of Object.entries(PROMOTIONS) as [string, string[]][]) {
    const u = U[k]; if (!u?.origin || isFoeOrigin(u.origin) || k.startsWith('p_') || u.tier < 2) continue;
    for (const nx of nxs) { const v = U[nx]; if (!v?.origin || isFoeOrigin(v.origin) || GROWTH_EXCEPT.has(`${k}>${nx}`)) continue;
      assert.ok(idx(v) / idx(u) >= 1.15, `${u.name} → ${v.name} +${((idx(v) / idx(u) - 1) * 100).toFixed(0)}%`); }
  }
});

test('a chapter 2 shield house stands clearly above the chapter 1 shield houses', () => {
  const lines = { greytower: ['greyRetainer','greyOathKnight','greyGuard'], beacon: ['beaconSpear','beaconMarine','beaconGuard'], noble: ['retainer','oathshield','oathguard'] };
  for (let t = 0; t < 3; t++) for (const c1 of ['greytower','beacon'] as const)
    assert.ok(idx(U[lines.noble[t]]) / idx(U[lines[c1][t]]) >= 1.03, `${U[lines.noble[t]].name} vs ${U[lines[c1][t]].name}`);
});

test('귀족 end at tier 3 with no 숙련 ★ and no cheaper climb; those already past it in a kept run stay', async () => {
  const { finalKind, promoteCost, HOUSES, NOBLE_XP } = await import('./data.ts');
  for (const [k, u] of Object.entries(U) as [any, any][]) {
    if (!isHouse(u.origin)) continue;
    assert.equal(finalKind(k), false, k);
    if (u.tier >= 3) assert.equal(PROMOTIONS[k as keyof typeof PROMOTIONS], undefined, k);
    for (const to of PROMOTIONS[k as keyof typeof PROMOTIONS] ?? []) assert.equal(promoteCost(k, to), NOBLE_XP[2], k);
  }
  for (const h of HOUSES) assert.equal(Object.values(U).filter((u: any) => u.origin === h && u.tier === 4).length, 1, `${h} keeps its tier-4 kind for old runs`);
  const { newArmy, nextXp, promotions } = await import('./army.ts'), { save, load } = await import('./save.ts');
  const army = newArmy(1, ['greyGuard', 'greyOathKnight'], 5); army.soldiers[1].star = true; army.soldiers[1].xp = 500;
  const m = new Map<string, string>(), store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  save(store, army, 'map'); const back = load(store)!.army;
  assert.deepEqual(back.soldiers.map((s) => [s.kind, !!s.star]), [['greyGuard', false], ['greyOathKnight', true]]);
  for (const s of back.soldiers) { assert.equal(nextXp(s), 0); assert.deepEqual(promotions(s), []); }
});

test('습지·사막: every kind has its own line, and the numbers in it are its own', () => {
  const kinds = (Object.entries(U) as [string, any][]).filter(([, u]) => u.origin === 'wetland' || u.origin === 'nomad');
  assert.equal(new Set(kinds.map(([, u]) => u.note)).size, kinds.length);
  const pct = (x: number) => Math.round(x * 100);
  for (const [k, u] of kinds) {
    const read = (re: RegExp) => { const m = re.exec(u.note); return m ? Number(m[1]) : null; }, same = (got: number | null, want: number | undefined, what: string) => { if (got !== null) assert.equal(got, want, `${k} ${what}: ${u.note}`); };
    if (!u.bigWall) same(read(/화살·투척 피해 -(\d+)%/), u.shield && pct(1 - u.shield), 'shield');
    same(read(/방어력 (\d+)% ?무시/), u.pierce && pct(u.pierce), 'pierce');
    same(read(/([\d.]+)초 경직/), u.stunHit, 'stun'); same(read(/회피 (\d+)%/), u.eva, 'eva'); same(read(/사거리 ([\d.]+)/), u.range, 'range');
    same(read(/방패 든 적에게 피해 ([\d.]+)배/), u.shieldBreak, 'shield break'); same(read(/적 (\d)명까지/), u.cleave, 'cleave');
    same(read(/(?:투창|돌) (\d)회/), u.ammo, 'ammo'); same(read(/방어력 (\d+)의/), u.def, 'def');
    if (u.antiCharge && !u.bigWall) assert.match(u.note, /돌격 저지/, k);
    if (u.stunHit) assert.match(u.note, /경직/, k);
  }
});

test('병종 트리: 4티어 stays what the documents settled, and a kind no one climbs to any more is still a soldier in a kept run', async () => {
  const { RETIRED_KINDS, PEOPLES } = await import('./data.ts');
  const climbed = new Set(Object.values(PROMOTIONS).flat());
  for (const k of RETIRED_KINDS) { assert.ok(!climbed.has(k), k); assert.ok(U[k].hp > 0, k); }
  for (const o of PEOPLES) assert.ok([...climbed].filter((k) => U[k!].origin === o && U[k!].tier === 4).length <= 3, `${o}: three tier-4 kinds at most`);
  const { newArmy, nextXp, promotions } = await import('./army.ts'), { save, load } = await import('./save.ts');
  const army = newArmy(1, ['nomadGuard', 'nomadEliteBow', 'lancer', 'horseArcher', 'nomadComposite'], 5); // each by the way it climbed before
  for (const s of army.soldiers) s.xp = 300;
  army.soldiers[3].star = true;
  const m = new Map<string, string>(), store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  save(store, army, 'map'); const back = load(store)!.army.soldiers;
  assert.deepEqual(back.map((s) => [s.kind, !!s.star, promotions(s)]), [['nomadGuard', false, []], ['nomadEliteBow', false, []], ['lancer', false, ['knight']], ['horseArcher', true, []], ['nomadComposite', false, []]]);
  assert.deepEqual(back.map(nextXp), [0, 0, 200, 0, 100], '복합궁병 now ends its line: 숙련 ★');
});

test('장병기 수호병: a foe it strikes walks at half pace for a while, a 장수 does not', async () => {
  const { startBattle, addUnitAt, step } = await import('./battle.ts'), { newArmy } = await import('./army.ts'), { makeIsland } = await import('./island.ts');
  const duel = (chief: boolean) => {
    const b = startBattle(makeIsland(3), newArmy(1, ['marshReaper'], 3), 3);
    b.waves = []; b.nextWave = Infinity; b.hunt = true;
    const me = b.units.find((u) => u.kind === 'marshReaper')!; b.units = [me];
    const foe = addUnitAt(b, 'enemy', 'shieldSkel', me.x + 0.9, me.z, 20), full = foe.hp;
    foe.hero = chief;
    let slowed = 0;
    for (let i = 0; i < 200; i++) { step(b, 0.05); slowed = Math.max(slowed, (foe.slowUntil ?? 0) - b.t); }
    assert.ok(foe.hp < full, 'struck');
    return slowed;
  };
  const s = duel(false);
  assert.ok(s > 0.8 && s <= U.marshReaper.slowHit + 1e-6, `${s}`);
  assert.equal(duel(true), 0);
});
