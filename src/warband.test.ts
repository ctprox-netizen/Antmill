import assert from 'node:assert/strict';
import test from 'node:test';
import { hostFor, rollHost, type Host } from './battle.ts';
import { FOES, FOE_TREES, UNITS, WAVES, foeBreak, foeLine, foePower, growthStep, realmsForChapter, type Field, type UnitKind } from './data.ts';
import { hostStage } from './route.ts';
import { lineValue } from './warband.ts';

const fields: Field[] = ['plain','pass','forest','coast','openfield','marsh','meadow','town'];
const value = (h: Host, i: number) => h.waves[i].reduce((sum,k,j) => sum + lineValue(k) * foePower(k,h.tiers[i][j]),0);
const breakers = (ks: UnitKind[]) => ks.filter(k => foeBreak(k) > 1).length;

for (const chapter of [1,2,3]) for (const realm of realmsForChapter(chapter)) {
  test(`${realm} · 동일 시드 재현, 병종·티어·웨이브·편성 예산 유지`, () => {
    let simplified = 0;
    for (let seed = 1; seed <= 160; seed++) {
      const row = 2 + seed % 8, at = {chapter,row}, n = hostStage(at);
      const args = [fields[Math.floor(seed / 8) % fields.length],n,seed*97+row,false,false,undefined,realm,growthStep(chapter,row),undefined,at] as const;
      const old = rollHost(...args), now = hostFor(...args);
      assert.deepEqual(now, hostFor(...args));
      assert.deepEqual(now.tiers, old.tiers);
      assert.deepEqual(now.waves.map(w=>w.length), old.waves.map(w=>w.length));
      if (old.lopsided) assert.deepEqual(now, old);
      const a = old.waves.flat(), b = now.waves.flat();
      const riders = (ks: UnitKind[]) => ks.filter(k => UNITS[k].mounted).length;
      assert.ok(Math.abs(riders(a) - riders(b)) <= 3);
      if (chapter === 1) for (const trait of ['ranged','charge'] as const) {
        const count = (ks: UnitKind[]) => ks.filter(k => UNITS[k][trait]).length;
        assert.ok(Math.abs(count(a) - count(b)) <= 2);
      }
      assert.ok(breakers(b) >= Math.min(breakers(a), Math.round(b.length * FOES.breakers)));
      assert.ok(new Set(b).size <= new Set(a).size);
      if (new Set(b).size < new Set(a).size) simplified++;
      let total = 0, next = 0;
      for (const [w,wave] of now.waves.entries()) {
        const original = old.waves[w];
        const v = value(old,w), cost = value(now,w);
        total += v; next += cost;
        assert.ok(Math.abs(cost/v - 1) <= 0.100001);
        for (const trait of ['ranged','charge'] as const) {
          const count = (ks: UnitKind[]) => ks.filter(k => UNITS[k][trait]).length;
          assert.ok(Math.abs(count(wave) - count(original)) <= 2);
        }
        const burst = (ks: UnitKind[]) => ks.filter(k => UNITS[k].stunHit || UNITS[k].rage || UNITS[k].cleave).length;
        assert.ok(Math.abs(burst(wave) - burst(original)) <= 1);
        for (const [j,k] of wave.entries()) {
          if (original[j] === k) continue;
          assert.ok(foeLine(original[j]));
          assert.equal(UNITS[k].tier, UNITS[original[j]].tier);
          const line = FOE_TREES[realm].lines.find(l => l.includes(k));
          assert.ok(line && n >= (WAVES.from[line[0]] ?? 1) && n >= (WAVES.from[k] ?? 1));
        }
      }
      assert.ok(Math.abs(next/total - 1) <= 0.040001);
    }
    assert.ok(simplified > 25, `단순화된 편제 ${simplified}/160`);
  });
}

test('첫 두 칸·4장·보스·정예·목표와 특수 모드는 기존 편제 유지', () => {
  for (let s=1;s<=24;s++) {
    const scripted = ['plain',8,s,false,false,undefined,'lion',4,undefined,{chapter:3,row:5,scripted:true}] as const;
    assert.deepEqual(hostFor(...scripted), rollHost(...scripted));
    for (const [chapter,row,boss,elite,goal,mode] of [
      [1,0],[1,1],[4,5],[3,5,true],[3,5,false,true],[3,5,false,false,'seal'],[2,5,false,false,undefined,'escort'],
    ] as const) {
      const args = ['plain',8,s,boss,elite,goal,'west',2,mode,{chapter,row}] as const;
      assert.deepEqual(hostFor(...args), rollHost(...args));
    }
  }
});
