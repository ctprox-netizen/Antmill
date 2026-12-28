// 0.244.4 언어: the frame for translations, Korean only for now. The game's text is written in Korean in place; a translation
// is a file keyed by that Korean text (gettext-style), so nothing in the game needs a name made up for each line. Text built
// with numbers is matched by a pattern ("금 {n}" → "{n} gold"). With Korean chosen none of this runs: the game is as it was.
// How to add a language: see docs/i18n.md (strings to translate: `node tools/i18n-extract.cjs`).
export type Lang = 'ko' | 'en' | 'ja' | 'zh';
export interface LangInfo { id: Lang; name: string; sub: string }
/** A translation: whole lines, and lines with numbers or names in them as patterns ({n}, {name}: any text). */
export interface Dict { exact: Record<string, string>; patterns?: Record<string, string> }
/** The languages on offer. A language is listed once its file is added here. */
const LOADERS: Partial<Record<Lang, () => Promise<Dict>>> = {
  // en: () => import('./locales/en.ts').then((m) => m.default),
};
export const LANGS: LangInfo[] = [
  { id: 'ko', name: '한국어', sub: '기본' },
  ...(LOADERS.en ? [{ id: 'en' as Lang, name: 'English', sub: '영어' }] : []),
  ...(LOADERS.ja ? [{ id: 'ja' as Lang, name: '日本語', sub: '일본어' }] : []),
  ...(LOADERS.zh ? [{ id: 'zh' as Lang, name: '简体中文', sub: '중국어 간체' }] : []),
];
const KEY = 'isles-lang';
const stored = (): Lang => { try { const v = localStorage.getItem(KEY) as Lang | null; return v && LANGS.some((l) => l.id === v) ? v : 'ko'; } catch { return 'ko'; } };
export let lang: Lang = typeof localStorage === 'undefined' ? 'ko' : stored();
let dict: Dict | null = null;
let patterns: [RegExp, string, string[]][] = [];
const fill = (text: string, vars?: Record<string, string | number>) => vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : text;
/** A line in the chosen language: the translation if there is one, else the Korean as written. */
export function t(ko: string, vars?: Record<string, string | number>): string {
  if (!dict) return fill(ko, vars);
  return fill(dict.exact[ko] ?? ko, vars);
}
/** A line as it stands on the screen, translated whole or by pattern; null when there is no translation for it. */
export function translateLine(text: string): string | null {
  if (!dict) return null;
  const key = text.trim();
  if (!key || !/[가-힣]/.test(key)) return null;
  const hit = dict.exact[key];
  if (hit !== undefined) return text.replace(key, hit);
  for (const [re, to, names] of patterns) {
    const m = re.exec(key);
    if (m) { const vars: Record<string, string> = {}; names.forEach((n, i) => { vars[n] = translateLine(m[i + 1]) ?? m[i + 1]; }); return text.replace(key, fill(to, vars)); }
  }
  return null;
}
const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];
function translateTree(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) { const v = root.nodeValue ?? '', to = translateLine(v); if (to !== null && to !== v) root.nodeValue = to; return; }
  if (!(root instanceof Element)) return;
  if (root.closest('[data-no-i18n]')) return; // names the player gave, patch notes, and the like stay as written
  for (const a of ATTRS) { const v = root.getAttribute(a); if (v) { const to = translateLine(v); if (to !== null && to !== v) root.setAttribute(a, to); } }
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) { const v = n.nodeValue ?? '', to = translateLine(v); if (to !== null && to !== v) n.nodeValue = to; }
    else if (n instanceof Element) { if (n.hasAttribute('data-no-i18n')) continue; for (const a of ATTRS) { const v = n.getAttribute(a); if (v) { const to = translateLine(v); if (to !== null && to !== v) n.setAttribute(a, to); } } }
  }
}
/** Puts a translation in use (also for tests): its whole lines, and its patterns made ready. */
export function useDict(d: Dict | null) {
  dict = d;
  if (!d) { patterns = []; return; }
  patterns = Object.entries(d.patterns ?? {}).map(([from, to]) => {
    const names: string[] = [];
    const src = from.trim().split(/(\{\w+\})/).map((part) => { const m = /^\{(\w+)\}$/.exec(part); if (m) { names.push(m[1]); return '(.+?)'; } return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('');
    return [new RegExp('^' + src + '$'), to, names] as [RegExp, string, string[]];
  });
}
/** At start: the page's language, and — for a language other than Korean — its file and the layer that puts it on the screen. */
export async function initI18n() {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  if (lang === 'ko') return;
  const load = LOADERS[lang];
  if (!load) return;
  try { useDict(await load()); } catch { useDict(null); return; }
  translateTree(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach((n) => translateTree(n));
      else translateTree(m.target);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
/** Chooses a language; the game starts again in it. */
export function setLang(next: Lang) {
  if (next === lang) return;
  try { localStorage.setItem(KEY, next); } catch { /* */ }
  location.reload();
}
