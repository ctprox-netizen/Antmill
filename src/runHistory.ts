// A device-local chronicle, separate from the resumable expedition.
import type { Army, BattleResult, Report, Hero, Soldier, FallenVeteran } from './army.ts';

export type Outcome = 'clear' | 'defeat' | 'abandoned';
export type Member = { key: string; hero: boolean; kind: string; name?: string; nickname?: string; xp?: number; level?: number; hurt?: boolean; squad?: number; star?: boolean; equipment?: string; perks?: string[]; history?: Soldier['history']; promotions?: string[]; fallen?: boolean; dismissed?: boolean; look?: number; fell?: { chapter: number; island: number; realm: string; type: string } }; // fell: where it died (런 요약 전사자 명부)
export type Snapshot = { gold: number; count: number; injured: number; units: Record<string, number>; relics: string[]; equipment: Record<string, number> };
export type Attempt = { won: boolean; seconds: number; kills: number; falls: number; dead: number; injured: number; gold: number; enemies: Record<string, number> };
export type RunNode = { key: string; chapter: number; realm: string; row: number; col: number; type: string; field?: string; detail?: string; before: Snapshot; after: Snapshot; attempts: Attempt[]; actions: string[] };
export type RunHistory = { id: string; started: number; elapsedMs: number; partial: boolean; seed: number; chapters: Record<number, string>; initial: Snapshot; current: Snapshot; members: Record<string, Member>; nodes: RunNode[]; hired: number; promoted: number; ended?: number; outcome?: Outcome; level?: number; retries?: number }; // retries: fights taken back (absent: not counted from the start)
/** 재도전 없이 완수: told in the records, worth nothing else. */
export const unbroken = (r: Pick<RunHistory, 'outcome' | 'retries'>) => r.outcome === 'clear' && r.retries === 0;

const KEY = 'isles-run-history-v1';
type Store = Pick<Storage, 'getItem' | 'setItem'>;
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
export function counts(kinds: string[]): Record<string, number> {
  const bag: Record<string, number> = {};
  for (const k of kinds) bag[k] = (bag[k] ?? 0) + 1;
  return bag;
}
export function snapshot(a: Army): Snapshot {
  const members = [...a.heroes, ...a.soldiers];
  return { gold: a.gold, count: members.length, injured: members.filter(x => x.hurt).length, units: counts(members.map(x => x.kind)), relics: [...a.relics], equipment: { ...a.equipmentInventory } };
}
function member(x: Hero | Soldier | FallenVeteran, hero = false, fallen = false): Member {
  return copy({ key: (hero ? 'h:' : 's:') + x.id, hero, kind: x.kind, name: x.name, nickname: 'nickname' in x ? x.nickname : undefined, xp: 'xp' in x ? x.xp : undefined, level: 'level' in x ? x.level : undefined, hurt: 'hurt' in x ? x.hurt : undefined, squad: 'squad' in x ? x.squad ?? 1 : undefined, equipment: 'equipment' in x ? x.equipment : undefined, star: 'star' in x ? x.star : undefined, perks: 'perks' in x ? x.perks : undefined, look: 'look' in x ? x.look : undefined, history: x.history, promotions: 'promotionHistory' in x ? x.promotionHistory : undefined, fallen });
}
export function beginHistory(a: Army, partial = false, now = Date.now()): void {
  if (a.developerMode || a.runHistory) return;
  const s = snapshot(a);
  a.runHistory = { id: now.toString(36) + '-' + a.seed.toString(36), started: now, elapsedMs: 0, partial, seed: a.seed, chapters: {}, initial: s, current: s, members: {}, nodes: [], hired: 0, promoted: 0 };
  syncHistory(a, true);
}
function currentNode(a: Army): RunNode | undefined {
  const h = a.runHistory, r = a.route;
  if (!h || h.ended || r.row < 0 || r.tentative !== undefined) return;
  const p = r.rows[r.row]?.[r.col];
  if (!p) return;
  const key = [r.chapter, r.row, r.col].join(':');
  let n = h.nodes.find(x => x.key === key);
  if (!n) {
    n = { key, chapter: r.chapter, realm: r.chapter===4?'blackCrown':r.realm ?? 'dead', row: r.row, col: r.col, type: p.type, field: p.field ?? undefined, detail: p.event ?? p.goal ?? p.elite ?? p.origin ?? undefined, before: copy(h.current), after: snapshot(a), attempts: [], actions: [] };
    h.nodes.push(n);
  }
  return n;
}
export function syncHistory(a: Army, initial = false): void {
  const h = a.runHistory;
  if (!h || h.ended || a.developerMode) return;
  h.chapters[a.route.chapter] = a.route.chapter===4?'blackCrown':a.route.realm ?? 'dead';
  const n = currentNode(a);
  const live = [...a.heroes.map(x => member(x, true)), ...a.soldiers.map(x => member(x))];
  const keys = new Set(live.map(x => x.key));
  for (const old of Object.values(h.members)) if (!keys.has(old.key) && !old.dismissed) old.fallen = true;
  for (const m of live) {
    const old = h.members[m.key];
    if (!initial && !old && !m.hero) h.hired++;
    if (old && old.kind !== m.kind && !m.hero) h.promoted++;
    h.members[m.key] = m;
  }
  for (const f of a.fallenVeterans ?? []) { const m = member(f, false, true); h.members[m.key] = { ...h.members[m.key], ...m }; }
  h.current = snapshot(a);
  if (n) n.after = copy(h.current);
}
export function noteDismissal(a: Army, id: number): void { const m = a.runHistory?.members['s:'+id]; if(m) {m.dismissed=true; m.fallen=false;} }
export function historyAction(a: Army, action: string): void { currentNode(a)?.actions.push(action); }
export function recordAttempt(a: Army, result: BattleResult, rep: Report, seconds: number, enemies: string[]): void {
  const n = currentNode(a);
  if (!n) return;
  if (result.won) for (const f of rep.fallenSoldiers ?? []) { // every soldier lost, named or not, with its last fight counted
    const m = member(f, false, true), key = m.key;
    a.runHistory!.members[key] = { ...a.runHistory!.members[key], ...m, fell: { chapter: n.chapter, island: f.island, realm: n.realm, type: n.type } };
  }
  n.attempts.push({ won: result.won, seconds: Math.max(0, seconds), kills: [...result.kills.values(), ...result.heroKills.values()].reduce((x,y) => x+y, 0), falls: result.fallen.length + result.fallenHeroes.length, dead: result.won ? rep.dead.length : 0, injured: result.won ? rep.injured.length : 0, gold: result.won ? rep.gold : 0, enemies: counts(enemies) });
  if (result.won) syncHistory(a);
}
export function readHistory(store: Store): RunHistory[] {
  try { const x = JSON.parse(store.getItem(KEY) ?? '[]'); return Array.isArray(x) ? x.filter(r => r && r.ended && r.outcome && Array.isArray(r.nodes) && r.current && r.members) : []; } catch { return []; }
}
export function archiveHistory(store: Store, a: Army, outcome: Outcome, now = Date.now()): boolean {
  if (a.developerMode || !a.runHistory) return true;
  const h = a.runHistory;
  if (h.ended) return true;
  syncHistory(a);
  const entry = { ...h, ended: now, outcome, level: a.level ?? 1, ...(a.retriesUsed !== undefined ? { retries: a.retriesUsed } : {}) };
  const entries = [entry, ...readHistory(store).filter(x => x.id !== h.id)].slice(0, 25);
  try { store.setItem(KEY, JSON.stringify(entries)); h.ended = now; h.outcome = outcome; h.level = entry.level; h.retries = a.retriesUsed; return true; } catch { return false; }
}
