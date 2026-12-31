import { UNITS, REALMS, RELICS, FIELDS, EVENTS, ELITES, GOALS, ORIGINS, PERKS } from './data.ts';
import { EQUIPMENT } from './equipment.ts';
import { unbroken, readHistory, type RunHistory, type Snapshot, type Member, type RunNode } from './runHistory.ts';
const labels: Record<string, string> = { battle:'전투', elite:'정예', village:'마을', camp:'야영지', event:'인카운터', goal:'목표 전투', boss:'보스', clear:'클리어', defeat:'패배', abandoned:'원정 포기' };
const name = (table: object, k: string) => (table as Record<string, {name: string}>)[k]?.name ?? k;
const units = (bag: Record<string, number>) => Object.entries(bag).map(([k,n]) => name(UNITS,k)+' ×'+n).join(' · ') || '없음';
const time = (ms: number) => { const s = Math.floor(ms/1000); return Math.floor(s/3600)+'시간 '+Math.floor(s/60)%60+'분 '+s%60+'초'; };
function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = ''): HTMLElementTagNameMap[K] { const x = document.createElement(tag); x.textContent = text; x.className = cls; return x; }
function button(text: string, act: () => void) { const b = el('button', text); b.type = 'button'; b.onclick = act; return b; }
type Pic = (kind: string, m?: Member) => string;
const killsOf = (r: RunHistory) => r.nodes.flatMap(x => x.attempts).filter(x => x.won).reduce((a, x) => a + x.kills, 0);
function tile(n: string | number, label: string, cls = '') { const t = el('div', '', 'rh-tile ' + cls); t.append(el('b', String(n)), el('small', label)); return t; }
function tiles(r: RunHistory) {
  const attempts = r.nodes.flatMap(x => x.attempts), wins = attempts.filter(x => x.won);
  const g = el('div', '', 'rh-tiles');
  g.append(tile(time(r.elapsedMs).replace(/^0시간 /, ''), '플레이 시간'), tile(wins.length, '승리', 'good'), tile(attempts.length - wins.length, '패배', 'bad'),
    tile(killsOf(r), '처치'), tile(wins.reduce((s, x) => s + x.dead, 0), '전사', 'bad'), tile(wins.reduce((s, x) => s + x.injured, 0), '부상'),
    tile(r.hired, '합류 병사'), tile(r.promoted, '승급'), tile(wins.reduce((s, x) => s + x.gold, 0), '전투 금화', 'gold'), tile(r.current.gold, '남은 금화', 'gold'));
  return g;
}
function chips(bag: Record<string, number>, pic?: Pic) {
  const box = el('div', '', 'rh-chips');
  const list = Object.entries(bag).filter(([, n]) => n > 0);
  if (!list.length) box.append(el('span', '없음', 'rh-chip'));
  for (const [k, n] of list) { const c = el('span', '', 'rh-chip'); if (pic) { const im = el('img'); im.src = pic(k); im.alt = ''; c.append(im); } c.append(el('span', name(UNITS, k)), el('i', '×' + n)); box.append(c); }
  return box;
}
function composition(s: Snapshot, pic?: Pic) {
  const d = el('div', '', 'rh-comp');
  d.append(el('p', s.count + '명 · 부상 ' + s.injured + '명 · 금 ' + s.gold, 'sub'), chips(s.units, pic));
  return d;
}
function member(m: Member, pic?: Pic) {
  const h = m.history, card = el('details', '', 'rh-member' + (m.fallen ? ' fallen' : '') + (m.hero ? ' hero' : '') + (m.dismissed ? ' gone' : ''));
  const sum = el('summary');
  if (pic) { const im = el('img'); im.src = pic(m.kind, m); im.alt = ''; sum.append(im); }
  const who = el('span', '', 'rh-who');
  who.append(el('b', (m.name ?? name(UNITS, m.kind)) + (m.star ? ' ★' : '')), el('small', name(UNITS, m.kind) + (m.nickname ? ' · ' + m.nickname : '')));
  const tags = el('span', '', 'rh-tags');
  if (m.hero) tags.append(el('i', '장수', 'hero')); if (m.fallen) tags.append(el('i', '전사', 'dead')); else if (m.dismissed) tags.append(el('i', '해고', 'gone')); else if (m.hurt) tags.append(el('i', '부상', 'hurt'));
  sum.append(who, tags, el('span', h ? '처치 ' + h.kills : '', 'rh-kills'));
  card.append(sum);
  const body = el('div', '', 'rh-more');
  body.append(el('p', (m.level ? '레벨 ' + m.level + ' · ' : '') + '경험치 ' + (m.xp ?? 0) + (m.squad !== undefined ? ' · ' + (m.squad ? m.squad + '부대' : '대기') : '') + (m.equipment ? ' · ' + name(EQUIPMENT, m.equipment) : '')));
  if (h) body.append(el('p', '참전 ' + h.battles + '회 · 처치 ' + h.kills + '명 · 쓰러짐 ' + h.falls + '회 · 부상 ' + (h.wounds ?? 0) + '회 · 회복 ' + (h.recoveries ?? 0) + '회'));
  if (m.promotions?.length) body.append(el('p', '승급: ' + m.promotions.map(k => name(UNITS, k)).join(' → ')));
  if (m.perks?.length) body.append(el('p', '기술: ' + m.perks.map(k => name(PERKS, k)).join(' · ')));
  card.append(body);
  return card;
}
const ICON: Record<string, string> = { battle: '⚔', elite: '☠', village: '⌂', camp: '⛺', event: '?', goal: '⚑', boss: '♛' };
function node(n: RunNode, pic?: Pic) {
  const d = el('details', '', 'rh-node ' + n.type);
  const table = n.type === 'event' ? EVENTS : n.type === 'elite' ? ELITES : n.type === 'goal' ? GOALS : ORIGINS;
  const last = n.attempts.at(-1), res = n.attempts.length ? (last!.won ? '승리' : '패배') : '';
  const sum = el('summary');
  sum.append(el('span', ICON[n.type] ?? '•', 'rh-ico'), el('span', (n.row + 1) + '. ' + labels[n.type] + (n.detail ? ' · ' + name(table, n.detail) : '') + (n.field ? ' · ' + name(FIELDS, n.field) : ''), 'rh-what'));
  if (res) sum.append(el('i', res + (n.attempts.length > 1 ? ' (' + n.attempts.length + '차)' : ''), last!.won ? 'win' : 'lose'));
  const foes = last ? Object.values(last.enemies).reduce((t, c) => t + c, 0) : 0;
  sum.append(el('small', n.before.count + '명 → ' + n.after.count + '명' + (foes ? ' · 적 ' + foes + '명' : '')));
  d.append(sum);
  const body = el('div', '', 'rh-more');
  for (const [i, a] of n.attempts.entries()) body.append(el('p', (i + 1) + '차 · ' + (a.won ? '승리' : '패배 (복원)') + ' · ' + time(a.seconds * 1000) + ' · 처치 ' + a.kills + ' · 쓰러짐 ' + a.falls + (a.won ? ' · 전사 ' + a.dead + ' · 부상 ' + a.injured + ' · 금 +' + a.gold : '')), el('small', '적 구성'), chips(a.enemies, pic));
  for (const a of n.actions) body.append(el('p', a));
  body.append(el('small', '진행 이후 부대'), composition(n.after, pic));
  d.append(body);
  return d;
}
export function showRunHistory(root: HTMLElement, store: Storage, pic?: Pic, card?: (r: RunHistory) => HTMLElement) {
  let filter: 'all' | 'clear' | 'lost' = 'all'; // 0.244: 클리어 / 패배·원정 포기를 모아 보는 탭
  function list() {
    const all = readHistory(store), records = all.filter((r) => filter === 'all' || (filter === 'clear' ? r.outcome === 'clear' : r.outcome !== 'clear'));
    const tabs = el('div', '', 'rh-tabs rh-filter');
    const kinds: ['all' | 'clear' | 'lost', string][] = [['all', `전체 (${all.length})`], ['clear', `클리어 (${all.filter((r) => r.outcome === 'clear').length})`], ['lost', `패배 · 원정 포기 (${all.filter((r) => r.outcome !== 'clear').length})`]];
    for (const [k, t] of kinds) { const tb = button(t, () => { filter = k; list(); }); tb.setAttribute('role', 'tab'); tb.setAttribute('aria-selected', String(filter === k)); tabs.append(tb); }
    root.replaceChildren(el('p', '이 기기에 저장된 최근 원정 25개 · 일반 원정만 기록됩니다.', 'sub'), tabs);
    if (!records.length) root.append(el('p', all.length ? '이 분류의 기록이 없습니다.' : '아직 완료된 원정 기록이 없습니다. 원정을 클리어하거나 포기하면 기록이 남습니다.', 'rh-empty'));
    const grid = el('div', '', 'rh-runs');
    for (const r of records) {
      const b = button('', () => detail(r)); b.className = 'rh-run ' + (r.outcome ?? 'abandoned');
      const ch = Math.max(...Object.keys(r.chapters).map(Number), 1);
      b.append(el('i', labels[r.outcome ?? 'abandoned']), el('b', `${r.level ?? 1}단계 · ` + ch + '장 · ' + Object.values(r.chapters).map(k => k === 'blackCrown' ? '검은왕관' : name(REALMS, k)).join(' → ')),
        el('small', new Date(r.ended!).toLocaleString('ko-KR') + ' · ' + time(r.elapsedMs) + ' · 처치 ' + killsOf(r) + (unbroken(r) ? ' · 재도전 없이 완수' : '')));
      grid.append(b);
    }
    root.append(grid);
    root.scrollTop = 0;
  }
  function detail(r: RunHistory) {
    const head = el('div', '', 'rh-head');
    head.append(button('← 기록 목록', list), el('b', labels[r.outcome ?? 'abandoned'] + ' · ' + new Date(r.ended!).toLocaleString('ko-KR'), 'rh-title ' + (r.outcome ?? 'abandoned')));
    const tabs = el('div', '', 'rh-tabs'), pane = el('div', '', 'rh-pane');
    const pages: [string, () => Node[]][] = [
      ...(card ? [['요약 카드', () => [card(r)]] as [string, () => Node[]]] : []),
      ['요약', () => {
        const out: Node[] = [];
        if (r.partial) out.push(el('p', '기존 저장에서 이어진 원정입니다. 업데이트 이후 기록만 포함됩니다.', 'sub'));
        out.push(tiles(r), el('h3', '지역'));
        const way = el('div', '', 'rh-way'); for (const [c, k] of Object.entries(r.chapters)) way.append(el('span', c + '장 ' + (k === 'blackCrown' ? '검은왕관' : name(REALMS, k)))); out.push(way);
        out.push(el('h3', '병력 변화'));
        const chart = el('div', '', 'rh-chart'), points = [r.initial, ...r.nodes.map(n => n.after)], max = Math.max(1, ...points.map(s => s.count));
        for (const [i, s] of points.entries()) { const bar = el('div', '', 'rh-bar'); bar.style.height = (s.count / max * 100) + '%'; bar.title = (i === 0 ? '시작' : r.nodes[i - 1].chapter + '장 ' + (r.nodes[i - 1].row + 1) + '번째 거점') + ' · ' + s.count + '명'; bar.append(el('span', String(s.count))); chart.append(bar); }
        out.push(chart, el('h3', '최종 부대'), composition(r.current, pic));
        out.push(el('h3', '유물'), el('p', r.current.relics.map(k => name(RELICS, k)).join(' · ') || '없음'), el('h3', '보관 장비'), el('p', Object.entries(r.current.equipment).filter(([, n]) => n > 0).map(([k, n]) => name(EQUIPMENT, k) + ' ×' + n).join(' · ') || '없음'));
        return out;
      }],
      ['병사 · 장수', () => { const g = el('div', '', 'rh-members'); g.append(...Object.values(r.members).sort((a, b) => Number(b.hero) - Number(a.hero) || Number(!!a.fallen) - Number(!!b.fallen) || (b.history?.kills ?? 0) - (a.history?.kills ?? 0)).map(m => member(m, pic))); return [g]; }],
      ['진행 경로', () => {
        const out: Node[] = [];
        const chs = [...new Set(r.nodes.map(n => n.chapter))];
        for (const c of chs) { out.push(el('h3', c + '장 · ' + (r.chapters[c] === 'blackCrown' ? '검은왕관' : name(REALMS, r.chapters[c] ?? '')))); out.push(...r.nodes.filter(n => n.chapter === c).map(n => node(n, pic))); }
        return out;
      }],
    ];
    const open = (i: number) => { [...tabs.children].forEach((b, j) => b.setAttribute('aria-selected', String(i === j))); pane.replaceChildren(...pages[i][1]()); pane.scrollTop = 0; };
    pages.forEach(([t], i) => { const b = button(t, () => open(i)); b.setAttribute('role', 'tab'); tabs.append(b); });
    root.replaceChildren(head, tabs, pane);
    open(0);
    root.scrollTop = 0;
  }
  list();
}
