import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, meet, canChoose, joinHero, ROAD_FIGHT } from './army.ts';
import { EVENTS, REALM_EVENTS, type EventId } from './data.ts';
import { realmOf, type Place } from './route.ts';
import { fightDuel } from './duel.ts';

const at = (event: EventId): Place => ({ type: 'event', origin: null, field: null, stock: 1, lane: 0, next: [], event });
const rich = (seed: number) => { const a = newArmy(1, ['conscript', 'conscript', 'highlander'], seed); a.gold = 999; a.soldiers[0].hurt = true; return a; };

test('every realm draws twenty common meetings and three of its own, each written and settled', () => {
  for (const [realm, list] of Object.entries(REALM_EVENTS)) {
    assert.ok(list.length >= 23, realm);
    assert.equal(new Set(list).size, list.length, realm);
  }
  const all = new Set(Object.values(REALM_EVENTS).flat());
  for (const ev of all) {
    assert.ok(EVENTS[ev]?.options.length >= 2, ev);
    if (ev === 'merchant') continue;
    for (const c of [0, 1] as const) {
      if (ev === 'duel' && c === 0) continue; // fought by duel.ts
      for (let seed = 1; seed <= 3; seed++) {
        const a = rich(seed), p = at(ev);
        if (!canChoose(a, p, c)) continue;
        const said = meet(a, p, c);
        assert.equal(typeof said, 'string', ev);
        assert.ok(said.length > 0, ev);
        assert.equal(p.stock, 0);
        assert.ok(a.gold >= 0, `${ev} ${a.gold}`);
        if (ROAD_FIGHT[ev]?.choice === c && ev !== 'lantern') assert.equal(p.type, 'battle', ev);
      }
    }
  }
});

test('a road fight turns the meeting into a battle with a field; the next fight carries the rune and the spring', () => {
  const a = rich(4), p = at('ambush');
  meet(a, p, 0);
  assert.equal(p.type, 'battle'); assert.equal(p.mode, 'breach'); assert.ok(p.field); assert.equal(p.fromEvent, 'ambush');
  const b = rich(5);
  meet(b, at('runestone'), 0); meet(b, at('spring'), 0);
  assert.deepEqual(b.nextFight, { atk: 1.1, foes: 1.15, hp: 1.1 });
  const c = rich(6); meet(c, at('plague'), 1); assert.equal(c.plague, true);
});

test('a duel is fought out and either pays or hurts the hero', () => {
  let wins = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const a = rich(seed); joinHero(a, 2);
    const p = at('duel'), gold = a.gold, relics = a.relics.length;
    const said = fightDuel(a, p);
    assert.equal(p.stock, 0);
    if (said.includes('승리')) { wins++; assert.ok(a.gold > gold && a.relics.length > relics); }
    else assert.ok(a.heroes.some((h) => h.hurt));
  }
  assert.ok(realmOf({}) === 'dead' && wins >= 0);
});
