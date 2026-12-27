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
const GROWTH_EXCEPT = new Set(['skirmisher>horseArcher']);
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
