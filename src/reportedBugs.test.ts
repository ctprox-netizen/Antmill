// 제보받은 버그 (2026-12-30): 망루 정원, 신병 훈련 해금, 부상 장수의 공훈.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy } from './army.ts';
import { makeIsland } from './island.ts';
import { addFeatures } from './features.ts';
import { startBattle, step, addUnitAt, holdGround, tileAt } from './battle.ts';
import { toWorld, dist } from './hex.ts';

test('망루: three of the army on top do not shut the foe out; it climbs up and fights them', () => {
  let tried = 0;
  for (let seed = 1; seed < 400 && tried < 6; seed++) {
    const isl = addFeatures(makeIsland(seed, 'plain'), seed);
    const w0 = [...isl.tiles.values()].find((t) => t.watch); if (!w0) continue;
    tried++;
    const a = newArmy(1, ['crossbow', 'crossbow', 'crossbow'], seed); a.heroes = []; a.soldiers.forEach((s) => { s.squad = 1; });
    const b = startBattle(isl, a, seed);
    Object.assign(b, { waves: [[]], tiers: [[]], powers: [[]], nextWave: Infinity, tactics: [], huts: undefined });
    const w = tileAt(b, toWorld(w0).x, toWorld(w0).z)!, W = toWorld(w);
    const mine = b.units.filter((u) => u.side === 'ally');
    mine.forEach((u, i) => { Object.assign(u, { x: W.x + (i - 1) * 0.3, z: W.z, tile: w, post: null, rising: 0 }); u.hp = u.maxHp = 9999; });
    holdGround(b, mine.map((u) => u.id), true);
    const near = [...b.island.tiles.values()].filter((t) => !t.wall && !t.watch && !t.ladder && dist(t, w) >= 2 && dist(t, w) <= 3)[0], P = toWorld(near);
    const foes = [0, 1, 2].map((k) => addUnitAt(b, 'enemy', 'skeleton', P.x + k * 0.4, P.z, 1));
    foes.forEach((f) => { f.rising = 0; f.hp = f.maxHp = 9999; });
    let hits = 0;
    for (let k = 0; k < 20 * 25; k++) { step(b, 0.05); for (const e of b.events) if (e.type === 'hit' && mine.some((m) => m.id === e.id)) hits++; b.events.length = 0; }
    assert.ok(hits > 0, `seed ${seed}: the men on the tower were never reached`);
  }
  assert.ok(tried > 0);
});
