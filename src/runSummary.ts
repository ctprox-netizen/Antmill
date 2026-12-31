// 런 요약 카드: one card at the end of an expedition — how it went, its best soldier, who came home, and the roll of the fallen.
import { UNITS, REALMS } from './data.ts';
import { unbroken, type RunHistory, type Member } from './runHistory.ts';

type Pic = (kind: string, hero: boolean, m?: Member) => string;
const OUTCOME: Record<string, [string, string]> = {
  clear: ['원정 완수', '끝까지 함께한 이들과 끝까지 가지 못한 이들, 모두의 원정이었다.'],
  defeat: ['원정 실패', '원정은 여기서 멈췄다. 쓰러진 이들의 이름은 이 명부에 남는다.'],
  abandoned: ['원정 포기', '원정을 접었다. 함께 걸었던 이들을 기억한다.'],
};
const PLACE: Record<string, string> = { battle: '전투', elite: '정예 전투', goal: '목표 전투', boss: '보스전', event: '인카운터' };
const realmName = (k: string) => (k === 'blackCrown' ? '검은왕관' : (REALMS as Record<string, { name: string }>)[k]?.name ?? k);
const unitName = (k: string) => (UNITS as Record<string, { name: string }>)[k]?.name ?? k;
const label = (m: Member) => (m.name ? (m.nickname ? `${m.nickname} ${m.name}` : m.name) : unitName(m.kind));
const clock = (ms: number) => { const m = Math.floor(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`; };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const x = document.createElement(tag); if (cls) x.className = cls; x.append(...kids); return x;
}
function face(m: Member, pic: Pic, cls = 'rc-face') {
  const im = el('img', cls); im.src = pic(m.kind, m.hero, m); im.alt = ''; return im;
}

/** The facts the card shows, apart from the drawing (tested). */
export function summarize(r: RunHistory) {
  const attempts = r.nodes.flatMap((n) => n.attempts), wins = attempts.filter((a) => a.won);
  const all = Object.values(r.members);
  const fallen = all.filter((m) => m.fallen && !m.dismissed && !m.hero)
    .sort((a, b) => (a.fell?.island ?? 999) - (b.fell?.island ?? 999) || (b.history?.battles ?? 0) - (a.history?.battles ?? 0));
  const home = all.filter((m) => !m.fallen && !m.dismissed).sort((a, b) => Number(b.hero) - Number(a.hero) || (b.history?.kills ?? 0) - (a.history?.kills ?? 0));
  const best = [...all].filter((m) => (m.history?.kills ?? 0) > 0)
    .sort((a, b) => (b.history!.kills - a.history!.kills) || (b.history!.battles - a.history!.battles))[0];
  return {
    outcome: r.outcome ?? 'abandoned', level: r.level ?? 1, chapter: Math.max(1, ...Object.keys(r.chapters).map(Number)),
    way: Object.entries(r.chapters).map(([c, k]) => `${c}장 ${realmName(k)}`),
    time: r.elapsedMs, wins: wins.length, kills: attempts.reduce((s, a) => s + a.kills, 0), hired: r.hired, promoted: r.promoted,
    fallen, home, best,
  };
}

export function runSummaryCard(r: RunHistory, pic: Pic): HTMLElement {
  const s = summarize(r), [head, epitaph] = OUTCOME[s.outcome] ?? OUTCOME.abandoned;
  const card = el('div', `run-card ${s.outcome}`);
  const stat = (n: string | number, t: string, cls = '') => el('div', `rc-stat ${cls}`, el('b', '', String(n)), el('small', '', t));
  card.append(
    el('header', 'rc-head', el('small', 'rc-kicker', '원정 기록'), el('h2', '', head),
      el('p', 'rc-way', `${s.level >= 2 ? `승천 ${s.level}단계` : '기본 난이도'}${unbroken(r) ? ' · 재도전 없이 완수' : ''} · ${s.way.join(' → ') || '1장'}`)),
    el('div', 'rc-stats', stat(clock(s.time), '플레이 시간'), stat(s.wins, '승리한 전투', 'good'), stat(s.kills, '처치한 적'),
      stat(s.hired, '합류한 병사'), stat(s.promoted, '승급'), stat(s.fallen.length, '전사', 'bad')),
  );
  const left = el('section', 'rc-left');
  if (s.best) {
    const h = s.best.history!;
    left.append(el('h3', '', '최고의 병사'), el('div', 'rc-best' + (s.best.fallen ? ' fallen' : ''), face(s.best, pic, 'rc-best-face'),
      el('div', 'rc-best-txt', el('b', '', label(s.best)), el('small', '', (s.best.hero ? '장수 · ' : '') + unitName(s.best.kind)),
        el('span', '', `처치 ${h.kills} · 참전 ${h.battles}회`), el('i', s.best.fallen ? 'dead' : 'alive', s.best.fallen ? '✝ 전사' : '생환'))));
  }
  left.append(el('h3', '', `살아 돌아온 이 ${s.home.length}명`));
  const homeBox = el('div', 'rc-home');
  for (const m of s.home) { const f = face(m, pic); f.title = `${label(m)} · ${unitName(m.kind)}${m.history ? ` · 처치 ${m.history.kills}` : ''}`; if (m.hero) f.classList.add('hero'); homeBox.append(f); }
  if (!s.home.length) homeBox.append(el('p', 'rc-none', '아무도 돌아오지 못했다.'));
  left.append(homeBox);
  const roll = el('section', 'rc-fallen', el('h3', '', `전사자 명부 ${s.fallen.length}명`));
  const list = el('ol', 'rc-roll');
  for (const m of s.fallen) {
    const h = m.history, where = m.fell ? `${m.fell.chapter}장 ${realmName(m.fell.realm)} · ${m.fell.island}번째 섬${PLACE[m.fell.type] ? ` ${PLACE[m.fell.type]}` : ''}` : '';
    list.append(el('li', m.name ? 'named' : '', face(m, pic),
      el('span', 'rc-who', el('b', '', label(m)), el('small', '', m.name ? unitName(m.kind) : '이름 없는 병사')),
      el('span', 'rc-rec', h ? `참전 ${h.battles} · 처치 ${h.kills}` : ''),
      el('span', 'rc-where', where)));
  }
  if (!s.fallen.length) roll.append(el('p', 'rc-none', '이번 원정에서 잃은 병사가 없다.'));
  else roll.append(list);
  card.append(el('div', 'rc-body', left, roll), el('p', 'rc-epitaph', epitaph));
  return card;
}
