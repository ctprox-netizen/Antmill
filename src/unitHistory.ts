import { deedRecord, honorTitle, VETERAN, type FallenVeteran, type Hero, type Soldier } from './army.ts';
import { UNITS } from './data.ts';

type HistoryEntry = { label: string; value: string } | { note: string };

/** Presentation only: never mutate campaign history or name-award state. */
export function historyEntries(hero?: Hero | null, soldier?: Soldier): HistoryEntry[] {
  if (!hero && !soldier) return [];
  const history = (hero ?? soldier)?.history;
  const rows: HistoryEntry[] = [
    { label:'참전', value:`${history?.battles ?? 0}회` },
    { label:'처치', value:`${history?.kills ?? 0}명` },
    { label:'생환', value:`${history?.survived ?? 0}회` },
    { label:'전투불능', value:`${history?.falls ?? 0}회` },
    { label:'명예', value: honorTitle(history) },
  ];
  if (soldier) {
    const prior = soldier.priorHistory;
    if (prior && history) {
      const gained = (k: 'battles' | 'kills' | 'stops' | 'saves' | 'held' | 'clutch') => (history[k] ?? 0) - (prior[k] ?? 0);
      const deeds = deedRecord({ stops: gained('stops'), saves: gained('saves'), held: gained('held'), clutch: gained('clutch') });
      rows.unshift(
        { note: `이전 원정 합계 · 참전 ${prior.battles}회 · 처치 ${prior.kills}명 · ${deedRecord(prior) || '활약 기록 없음'}` },
        { note: `이번 원정 · 참전 ${gained('battles')}회 · 처치 ${gained('kills')}명 · ${deeds || '아직 활약 없음'}` },
        { note: '전체 원정 누적 기록' });
    }
    // 활약: what it did beyond its kills, fight by fight
    rows.splice(rows.length - 1, 0, { label:'돌격 저지', value:`${history?.stops ?? 0}회` }, { label:'아군 보호', value:`${history?.saves ?? 0}회` }, { label:'전열 유지', value:`${history?.held ?? 0}회` }, { label:'위기 생환', value:`${history?.clutch ?? 0}회` });
    rows.push({ label:'이름',value:soldier.name ?? `참전 ${Math.min(VETERAN.nameBattles,history?.battles ?? 0)}/${VETERAN.nameBattles}회` });
    if (!soldier.name) rows.push({note:`조건: 참전 ${VETERAN.nameBattles}회 또는 ${VETERAN.exceptionalBattles}회 및 처치·활약 ${VETERAN.exceptionalKills}점 · 이후 승리 전투 생존 시마다 ${VETERAN.awardChance * 100}%`});
    if (soldier.namedAt) rows.push({label:'이름 획득',value:`${soldier.namedAt}번째 섬`});
    rows.push({label:'별명',value:soldier.nickname ? soldier.nickname + (soldier.nicknamedAt ? ` · ${soldier.nicknamedAt}번째 섬` : '') : '미획득'});
    if (!soldier.nickname) rows.push({note:`조건: 참전 ${VETERAN.epithetBattles}회 또는 ${VETERAN.exceptionalEpithetBattles}회 및 처치·활약 ${VETERAN.exceptionalEpithetKills}점 · 이후 승리 전투 생존 시마다 ${VETERAN.awardChance * 100}%`});
    if (soldier.joinedAt) rows.push({label:'합류',value:`${soldier.joinedAt}번째 섬`});
    rows.push({label:'부상 / 회복',value:`${history?.wounds ?? 0} / ${history?.recoveries ?? 0}회`});
    if (soldier.promotionHistory?.length) rows.push({label:'승급 이력',value:soldier.promotionHistory.map(k=>UNITS[k].name).join(' → ')});
  }
  if (history?.bestIsland) rows.push({label:'최고 원정',value:`${history.bestIsland}번째 섬`});
  return rows;
}

export function memorialEntries(x: FallenVeteran): HistoryEntry[] {
  const h = x.history;
  if (!h) return [{ note: '남아 있는 전투 기록이 없습니다.' }];
  return [
    { label: '참전', value: `${h.battles}회` }, { label: '처치', value: `${h.kills}명` },
    { label: '돌격 저지', value: `${h.stops ?? 0}회` }, { label: '아군 보호', value: `${h.saves ?? 0}회` },
    { label: '전열 유지', value: `${h.held ?? 0}회` }, { label: '위기 생환', value: `${h.clutch ?? 0}회` },
  ];
}

export function openUnitHistory(name: string, hero: Hero | null, soldier: Soldier | undefined, opener: HTMLElement, screen: HTMLElement, memorial?: { veteran: FallenVeteran; img: string }) {
  if (document.querySelector('.unit-history-overlay')) return;
  const make = <K extends keyof HTMLElementTagNameMap>(tag:K, cls:string, value?:string) => {
    const node=document.createElement(tag); node.className=cls;if(value!==undefined)node.textContent=value;return node;
  };
  const overlay=make('div','game-confirm-overlay unit-history-overlay');
  const dialog=make('section','game-confirm-dialog unit-history-dialog');
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',`${name} 전투 이력`);
  const header=make('header','unit-history-header');
  const title=make('div','unit-history-title');title.append(make('h2','', '전투 이력'),make('span','',name));
  const close=make('button','game-confirm-cancel unit-history-close','닫기');close.type='button';
  header.append(title,close);
  const body=make('div','unit-history-body');
  if (memorial) {
    const { veteran, img } = memorial;
    dialog.classList.add('memorial-dialog');
    const portrait = make('img', 'memorial-portrait');
    portrait.src = img; portrait.alt = '';
    title.replaceChildren(make('h2','',name), make('span','',UNITS[veteran.kind].name),
      make('strong','',`${veteran.island}번째 섬에서 전사`));
    header.prepend(portrait);
  }
  const rows = memorial ? memorialEntries(memorial.veteran) : historyEntries(hero,soldier);
  if (!rows.length) body.append(make('p','unit-history-note','아직 부대에 합류하지 않은 병사입니다.'));
  for (const row of rows) {
    if ('note' in row) body.append(make('p','unit-history-note',row.note));
    else {const item=make('div','unit-history-row');item.append(make('span','',row.label),make('b','',row.value));body.append(item);}
  }
  const wasInert=screen.inert;
  const finish=()=>{overlay.remove();screen.inert=wasInert;if(opener.isConnected)opener.focus({preventScroll:true});};
  close.onclick=finish;
  overlay.onclick=e=>{if(e.target===overlay)finish();};
  dialog.append(header,body);overlay.append(dialog);document.body.append(overlay);screen.inert=true;close.focus({preventScroll:true});
}
