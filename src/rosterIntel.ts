import { UNITS, heavyKind, type UnitKind } from './data.ts';
import { squadOf, type Soldier } from './army.ts';
import type { Host } from './battle.ts';
import type { Place } from './route.ts';

type Match = (k: UnitKind) => boolean;
const shield: Match = k => (UNITS[k].shield ?? 1) < 1;
const charge: Match = k => !!UNITS[k].charge;
const brace: Match = k => !!UNITS[k].antiCharge;
const shooter: Match = k => !!UNITS[k].ranged && UNITS[k].ammo === undefined;
const counters: [string, Match, string, Match][] = [
  ['돌격', charge, '돌격 저지', brace],
  ['사격', shooter, '방패', shield],
  ['방패', shield, '방패 깨기', k => (UNITS[k].shieldBreak ?? 1) > 1],
  ['중갑', heavyKind, '관통', k => (UNITS[k].pierce ?? 0) >= 0.3],
  ['돌격 저지', brace, '원거리 사격', shooter],
  ['보병 사수', k => shooter(k) && !UNITS[k].mounted, '돌격', charge],
];

// Capabilities overlap. Count each soldier once per capability, including all deployed squads.
export function matchups(enemies: UnitKind[], soldiers: Soldier[]) {
  return counters.map(([threat, test, answer, fits]) => {
    const n = enemies.filter(test).length;
    const matches = soldiers.filter(s => fits(s.kind));
    const sent = matches.filter(s => squadOf(s) > 0).length;
    return { threat, n, answer, fits, sent, reserve: matches.length - sent };
  }).filter(m => m.n).sort((a,b) => b.n - a.n);
}

export function showsWaves(p: Place, host: Host) {
  return host.waves.length > 1 && p.goal !== 'seal' && p.mode !== 'breach' &&
    !p.coastAssault && !p.clash && !p.convoy && !p.street && !p.throne;
}

export function waveHost(host: Host, index: number): Host {
  return host.waves[index] ? { waves: [host.waves[index]], tiers: [host.tiers[index]] } : host;
}

export function swapReserve(incoming: Soldier, outgoing: Soldier) {
  if (squadOf(incoming) || !squadOf(outgoing)) return false;
  incoming.squad = squadOf(outgoing);
  outgoing.squad = 0;
  return true;
}
