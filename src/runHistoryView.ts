import { UNITS, REALMS, RELICS, FIELDS, EVENTS, ELITES, GOALS, ORIGINS, PERKS } from './data.ts';
import { EQUIPMENT } from './equipment.ts';
import { readHistory, type RunHistory, type Snapshot, type Member, type RunNode } from './runHistory.ts';
const labels: Record<string, string> = { battle:'전투', elite:'정예', village:'마을', camp:'야영지', event:'인카운터', goal:'목표 전투', boss:'보스', clear:'클리어', defeat:'패배', abandoned:'원정 포기' };
const name = (table: object, k: string) => (table as Record<string, {name: string}>)[k]?.name ?? k;
const units = (bag: Record<string, number>) => Object.entries(bag).map(([k,n]) => name(UNITS,k)+' ×'+n).join(' · ') || '없음';
const time = (ms: number) => { const s = Math.floor(ms/1000); return Math.floor(s/3600)+'시간 '+Math.floor(s/60)%60+'분 '+s%60+'초'; };
function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = ''): HTMLElementTagNameMap[K] { const x = document.createElement(tag); x.textContent = text; x.className = cls; return x; }
function button(text: string, act: () => void) { const b = el('button', text); b.type = 'button'; b.onclick = act; return b; }
function facts(r: RunHistory) {
  const attempts = r.nodes.flatMap(x => x.attempts), wins = attempts.filter(x=>x.won);
  return [time(r.elapsedMs), '승리 '+wins.length+'회', '패배 '+(attempts.length-wins.length)+'회', '처치 '+wins.reduce((s,x)=>s+x.kills,0)+'명', '전사 '+wins.reduce((s,x)=>s+x.dead,0)+'명', '부상 '+wins.reduce((s,x)=>s+x.injured,0)+'회', '합류 병사 '+r.hired+'명', '승급 '+r.promoted+'회', '획득 전투 금화 '+wins.reduce((s,x)=>s+x.gold,0), '남은 금화 '+r.current.gold];
}
function composition(s: Snapshot) { return el('p', s.count+'명 (부상 '+s.injured+'명) · 금 '+s.gold+' · '+units(s.units), 'sub'); }
function member(m: Member) {
  const d = el('details'), h = m.history;
  d.append(el('summary', (m.dismissed?'[해고] ':m.fallen?'[전사] ':m.hero?'[장수] ':'')+(m.name ?? name(UNITS,m.kind))+(m.nickname?' · '+m.nickname:'')+' · '+name(UNITS,m.kind)+(m.star?' ★':'')+(m.hurt&&!m.fallen?' · 부상':'')));
  d.append(el('p', (m.level?'레벨 '+m.level+' · ':'')+'경험치 '+(m.xp??0)+(m.squad!==undefined?' · '+(m.squad?m.squad+'부대':'대기'):'')+(m.equipment?' · '+name(EQUIPMENT,m.equipment):'')));
  if(h) d.append(el('p', '참전 '+h.battles+'회 · 처치 '+h.kills+'명 · 쓰러짐 '+h.falls+'회 · 부상 '+(h.wounds??0)+'회 · 회복 '+(h.recoveries??0)+'회'));
  if(m.promotions?.length) d.append(el('p', '승급: '+m.promotions.map(k=>name(UNITS,k)).join(' → ')));
  if(m.perks?.length) d.append(el('p', '기술: '+m.perks.map(k=>name(PERKS,k)).join(' · ')));
  return d;
}
function node(n: RunNode) {
  const details = el('details');
  const table = n.type==='event'?EVENTS:n.type==='elite'?ELITES:n.type==='goal'?GOALS:ORIGINS;
  details.append(el('summary', n.chapter+'장 · '+(n.row+1)+'번째 거점 · '+labels[n.type]+(n.detail?' · '+name(table,n.detail):'')+(n.field?' · '+name(FIELDS,n.field):'')));
  details.append(el('b','진입 시'),composition(n.before),el('b','진행 이후'),composition(n.after));
  for(const [i,a] of n.attempts.entries()) details.append(el('p', (i+1)+'차 전투 · '+(a.won?'승리':'패배 (복원)')+' · '+time(a.seconds*1000)+' · 처치 '+a.kills+' · 쓰러짐 '+a.falls+(a.won?' · 전사 '+a.dead+' · 부상 '+a.injured+' · 금 +'+a.gold:'')),el('p','적 구성: '+units(a.enemies),'sub'));
  for(const a of n.actions) details.append(el('p',a));
  return details;
}
export function showRunHistory(root: HTMLElement, store: Storage) {
  function list() {
    const records = readHistory(store);
    root.replaceChildren(el('p','이 기기에 저장된 최근 원정 25개 · 일반 원정만 기록됩니다.','sub'));
    if(!records.length) root.append(el('p','아직 완료된 원정 기록이 없습니다. 원정을 클리어하거나 포기하면 기록이 남습니다.','rh-empty'));
    for(const r of records) root.append(button(labels[r.outcome??'abandoned']+' · '+Math.max(...Object.keys(r.chapters).map(Number),1)+'장 · '+new Date(r.ended!).toLocaleString('ko-KR')+' · '+time(r.elapsedMs),()=>detail(r)));
    root.scrollTop=0;
  }
  function detail(r: RunHistory) {
    root.replaceChildren(button('← 기록 목록',list),el('h2',labels[r.outcome??'abandoned']+' · '+new Date(r.ended!).toLocaleString('ko-KR')));
    if(r.partial)root.append(el('p','기존 저장에서 이어진 원정입니다. 업데이트 이후 기록만 포함됩니다.','sub'));
    const summary=el('div','','rh-facts'); for(const f of facts(r)) summary.append(el('span',f)); root.append(summary);
    root.append(el('h3','지역'),el('p',Object.entries(r.chapters).map(([c,k])=>c+'장 '+(k==='blackCrown'?'검은왕관':name(REALMS,k))).join(' → ')));
    root.append(el('h3','병력 변화'),composition(r.initial));
    const chart=el('div','','rh-chart'), points=[r.initial,...r.nodes.map(n=>n.after)], max=Math.max(1,...points.map(s=>s.count));
    for(const [i,s] of points.entries()) { const bar=el('div','','rh-bar'); bar.style.height=(s.count/max*100)+'%'; bar.setAttribute('aria-label',(i===0?'시작':i+'번째 거점')+' '+s.count+'명'); bar.append(el('span',String(s.count))); chart.append(bar); }
    root.append(chart,el('h3','최종 부대'),composition(r.current),el('p','유물: '+(r.current.relics.map(k=>name(RELICS,k)).join(' · ')||'없음')),el('p','보관 장비: '+(Object.entries(r.current.equipment).filter(([,n])=>n>0).map(([k,n])=>name(EQUIPMENT,k)+' ×'+n).join(' · ')||'없음')));
    root.append(el('h3','병사 · 장수 이력'),...Object.values(r.members).sort((a,b)=>Number(b.hero)-Number(a.hero)||Number(!!a.fallen)-Number(!!b.fallen)).map(member),el('h3','진행 경로'),...r.nodes.map(node));
    root.scrollTop=0;
  }
  list();
}
