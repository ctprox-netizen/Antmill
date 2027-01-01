// 0.244.3 저장 파일 · 내보내기 · 불러오기. The Windows app also keeps everything in Documents\ISLES\save.json (a real file
// the player can find, back up or carry, and Steam Cloud can sync); the web game offers the same as a download.
const tauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
export const hasSaveFile = tauri;
const call = async <T>(cmd: string, args?: Record<string, unknown>) => (await import('@tauri-apps/api/core')).invoke<T>(cmd, args);
const ours = (k: string) => /^isles[-.:]/.test(k) && !/:bak\d$/.test(k) && k !== 'isles:perm-bak';
/** Everything of the game's in this storage (settings, progress, the run, a spoilt save kept aside), less the backups. */
export function collect(store: Storage): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k && ours(k)) { const v = store.getItem(k); if (v !== null) out[k] = v; } }
  return out;
}
export const packSave = (store: Storage, version: string) => JSON.stringify({ game: 'isles', version, saved: Date.now(), data: collect(store) });
/** A save file read back: its data, or why it is not one. */
export function unpackSave(text: string): { data: Record<string, string>; saved?: number; version?: string } | string {
  let s: any;
  try { s = JSON.parse(text); } catch { return '저장 파일을 읽을 수 없습니다 (손상되었거나 다른 파일)'; }
  if (!s || s.game !== 'isles' || !s.data || typeof s.data !== 'object') return '이 게임의 저장 파일이 아닙니다';
  const data: Record<string, string> = {};
  for (const [k, v] of Object.entries(s.data)) if (ours(k) && typeof v === 'string') data[k] = v;
  if (!Object.keys(data).length) return '저장 파일이 비어 있습니다';
  return { data, saved: typeof s.saved === 'number' ? s.saved : undefined, version: typeof s.version === 'string' ? s.version : undefined };
}
/** Puts a save's data in place of the game's own (settings it does not carry are left as they are). */
export function applySave(store: Storage, data: Record<string, string>, clear: string[]) {
  for (const k of clear) store.removeItem(k);
  for (const [k, v] of Object.entries(data)) store.setItem(k, v);
}

let timer: ReturnType<typeof setTimeout> | undefined;
let failing = false;
/** Writes the save file now (the Windows app only); false when it could not. */
export async function mirrorNow(store: Storage, version: string): Promise<boolean> {
  if (!tauri) return true;
  clearTimeout(timer);
  try { await call<string>('save_put', { name: 'save.json', data: packSave(store, version) }); failing = false; return true; }
  catch { failing = true; return false; }
}
/** Writes the save file shortly (several saves close together write once). */
export function mirrorSoon(store: Storage, version: string, onFail?: () => void) {
  if (!tauri) return;
  clearTimeout(timer);
  timer = setTimeout(() => { void mirrorNow(store, version).then((ok) => { if (!ok) onFail?.(); }); }, 700);
}
export const mirrorFailing = () => failing;
/** On a start where this storage has lost everything (a new PC, a wiped webview) but the save file has it: puts it back and
 *  says so (the page is then reloaded). Also brings back the run from the file when the run here cannot be read at all. */
export async function restoreFromFile(store: Storage, core: string[], runBroken: boolean): Promise<'all' | 'run' | null> {
  if (!tauri) return null;
  let text: string | null = null;
  try { text = await call<string | null>('save_get', { name: 'save.json' }); } catch { return null; }
  if (!text) return null;
  const got = unpackSave(text);
  if (typeof got === 'string') return null;
  const empty = !core.some((k) => store.getItem(k) !== null) && store.getItem('isles-run') === null;
  if (empty && core.some((k) => k in got.data)) { applySave(store, got.data, []); return 'all'; }
  if (runBroken && got.data['isles-run'] && got.data['isles-run'] !== store.getItem('isles-run')) { store.setItem('isles-run', got.data['isles-run']); return 'run'; }
  return null;
}
/** The save the 개편 시험판 left, when this storage has no progress and no run of its own; else nothing. */
export function trialData(store: Storage, text: string | null, core: string[]): Record<string, string> | null {
  const marks = [...core, 'isles-run'];
  if (!text || marks.some((k) => store.getItem(k) !== null)) return null;
  const got = unpackSave(text);
  return typeof got === 'string' || !marks.some((k) => k in got.data) ? null : got.data;
}
export async function trialSave(): Promise<string | null> { if (!tauri) return null; try { return await call<string | null>('trial_save_get'); } catch { return null; } }
const stamp = (d = new Date()) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
/** 저장 내보내기: a download on the web; in the Windows app a file in the save folder, which is then opened. Returns where it went. */
export async function exportSave(store: Storage, version: string): Promise<string> {
  const name = `isles-save-${stamp()}.json`, text = packSave(store, version);
  if (tauri) { const at = await call<string>('save_put', { name, data: text }); void call('open_save_folder').catch(() => {}); return at; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return name;
}
/** 버그 제보 파일: 저장 내보내기와 같은 곳으로 (웹은 내려받기, Windows 앱은 저장 폴더). */
export async function exportBugFile(text: string): Promise<string> {
  const name = `isles-bug-${stamp()}.json`;
  if (tauri) { const at = await call<string>('save_put', { name, data: text }); void call('open_save_folder').catch(() => {}); return at; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return name;
}
export async function openSaveFolder(): Promise<string | null> { if (!tauri) return null; try { return await call<string>('open_save_folder'); } catch { return null; } }
/** 마지막 저장: how long ago, in words. */
export function ago(t: number | undefined, now = Date.now()): string {
  if (!t) return '아직 저장 없음';
  const m = Math.floor((now - t) / 60000);
  if (m < 1) return '방금 저장됨';
  if (m < 60) return `${m}분 전 저장`;
  if (m < 60 * 24) return `${Math.floor(m / 60)}시간 전 저장`;
  const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일 저장`;
}
