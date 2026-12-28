// 버그 제보 파일 (0.246.8): 전투를 시작 직전 원정 상태 + 매 프레임 진행 시간 + 전투 명령으로 남겨, 같은 장면을 그대로 다시 돌린다.
// 전투 계산은 b.rand(시드) 하나에서만 난수를 뽑으므로, 같은 시작·같은 순서의 명령·같은 프레임 시간이면 결과가 똑같다.
import type { Battle, Unit } from './battle.ts';

export interface BugRec {
  kind: 'isles-bug';
  v: string; // 기록한 게임 버전: 다르면 재생이 어긋날 수 있다
  at: string; // 기록 시각
  before: string; // 전투 시작 직전 원정 (freeze)
  dev?: Record<string, boolean>; // 개발자 패널의 지형 강제
  frames: number[]; // 진행 호출마다의 시간 (음수 -n: 시간 0인 호출 n번)
  cmds: [number, string, unknown[]][]; // [몇 번째 진행 호출 앞에서, 명령 이름, 인자]
  h0?: string; // 시작 순간의 지문: 재생 시작 때 같아야 한다
  hash?: string; // 저장한 순간의 전투 상태 지문: 재생 끝에서 같으면 똑같이 재현된 것
  note?: string;
  t?: number; // 저장한 순간의 전투 시간 (초)
}

let rec: BugRec | null = null, calls = 0;
export const recording = () => rec;
export function recStart(before: string, v: string, dev?: Record<string, boolean>, h0?: string) {
  rec = { kind: 'isles-bug', v, at: new Date().toISOString(), before, h0, frames: [], cmds: [], ...(dev && Object.keys(dev).length ? { dev: { ...dev } } : {}) };
  calls = 0;
}
export function recStop() { rec = null; }
export function recFrame(dt: number) {
  if (!rec) return;
  calls++;
  const f = rec.frames, l = f.length - 1;
  if (dt === 0) { if (l >= 0 && f[l] < 0) f[l]--; else f.push(-1); } else f.push(dt);
}
export function recCmd(name: string, args: unknown[]) { if (rec) rec.cmds.push([calls, name, encode(args) as unknown[]]); }

const isUnit = (x: unknown): x is Unit => !!x && typeof x === 'object' && 'side' in x && 'kind' in x && typeof (x as Unit).id === 'number';
function encode(x: unknown): unknown {
  if (isUnit(x)) return { $u: x.id };
  if (Array.isArray(x)) return x.map(encode);
  if (x instanceof Set) return { $set: [...x].map(encode) };
  if (x && typeof x === 'object') { const o: Record<string, unknown> = {}; for (const [k, v] of Object.entries(x)) if (typeof v !== 'function') o[k] = encode(v); return o; }
  return x;
}
export function decode(b: Battle, x: unknown): unknown {
  if (Array.isArray(x)) return x.map((y) => decode(b, y));
  if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    if (typeof o.$u === 'number') return b.units.find((u) => u.id === o.$u) ?? null;
    if (Array.isArray(o.$set)) return new Set(o.$set.map((y) => decode(b, y)));
    const r: Record<string, unknown> = {}; for (const [k, v] of Object.entries(o)) r[k] = decode(b, v); return r;
  }
  return x;
}

/** 전투 상태의 지문: 시간, 웨이브, 모든 병사의 자리·체력·쓰러짐. */
export function battleHash(b: Battle): string {
  let h = 2166136261;
  const mix = (s: string) => { for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } };
  mix(`${b.t.toFixed(4)}|${b.wave}|${b.units.length}`);
  for (const u of b.units) mix(`${u.id}:${u.x.toFixed(3)},${u.z.toFixed(3)},${u.hp.toFixed(2)},${u.fallen ? 1 : 0}`);
  return (h >>> 0).toString(16);
}

/** 저장할 순간의 기록: 지금까지의 기록에 지문과 메모를 붙인 사본. */
export function snapshot(b: Battle, note = ''): BugRec | null {
  if (!rec) return null;
  return { ...rec, frames: [...rec.frames], cmds: rec.cmds.map((c) => [...c] as [number, string, unknown[]]), hash: battleHash(b), t: b.t, note };
}

export function parseBug(text: string): BugRec | string {
  let o: unknown;
  try { o = JSON.parse(text); } catch { return '파일을 읽을 수 없습니다'; }
  const r = o as BugRec;
  if (!r || r.kind !== 'isles-bug' || typeof r.before !== 'string' || !Array.isArray(r.frames) || !Array.isArray(r.cmds)) return '버그 제보 파일이 아닙니다';
  return r;
}

/** 재생: 기록된 진행 호출을 순서대로 꺼낸다. next()는 이번 호출의 시간, 끝나면 null. */
export class Player {
  private i = 0; private zeros = 0; private ci = 0; calls = 0;
  readonly r: BugRec;
  constructor(r: BugRec) { this.r = r; }
  get total() { return this.r.frames.reduce((n, f) => n + (f < 0 ? -f : 1), 0); }
  get done() { return this.i >= this.r.frames.length && this.zeros === 0; }
  /** 이번 진행 호출 앞에 들어갈 명령들. */
  due(): [string, unknown[]][] {
    const out: [string, unknown[]][] = [];
    while (this.ci < this.r.cmds.length && this.r.cmds[this.ci][0] <= this.calls) { const c = this.r.cmds[this.ci++]; out.push([c[1], c[2]]); }
    return out;
  }
  next(): number | null {
    if (this.zeros > 0) { this.zeros--; this.calls++; return 0; }
    if (this.i >= this.r.frames.length) return null;
    const f = this.r.frames[this.i++];
    this.calls++;
    if (f < 0) { this.zeros = -f - 1; return 0; }
    return f;
  }
}
