// 이야기 이벤트 (슬레이 더 스파이어식): a road meeting in scenes. A choice may be locked to what the army holds (a hero's
// weapon, men of a people, a kind of soldier, gold, the hurt), may be a gamble with its odds shown, may mark a soldier with a
// 기질 for good or ill, may lead into a fight with a prize, and may set something going that pays out a few steps later.
import { armyCap, woundSoldier, rewardGear, gearCandidates, drillPick, nursePick, recoverUnit, soldierLabel, rosterLabel, mercCompany, addRecruit, campHeal, campHealPct, eventHirePrice, hasRoom, heal, injure, meetGold, restAtMeeting, meritUps, owns, priceFor, take, wares, type Army, type Soldier } from './army.ts';
import { MEETING, MERCS, CAMP, NOBLE_COMPANY, ORIGINS, PROMOTIONS, RELICS, RELIC_DROP, TRAITS, UNITS, WOUNDS, houseOf, promoteXp, rewardMul, type EventId, type RelicId, type TraitId, type UnitKind } from './data.ts';
import { realmOf, routePeoples, type Place } from './route.ts';
import type { Field } from './data.ts';
import { EQUIPMENT, EQUIPMENT_ON_SALE, EQUIPMENT_TIER_NAME, EQUIPMENT_FIT_NAME, gearFit, type EquipmentId } from './equipment.ts';
import { rng } from './hex.ts';
import { rollWound } from './traits.ts';

export type Chip = { t: string; c: 'g' | 'r' | 'f' | 'b' | 'n' };
/** What happens: the words for the screen, and where it goes next (another scene, a fight, or the end). */
export interface Outcome { fx: (a: Army, p: Place) => string; next?: string | ((a: Army, p: Place) => string | undefined); fight?: string }
export interface StoryChoice {
  slots?: number; // reserve the whole immediate reward before taking payment or rolling
  duel?: boolean;
  campTarget?: (a: Army) => Soldier | null;
  replaces?: number; // original scene index, while the requirement is met
  recruitKind?: (a: Army) => UnitKind;
  ic: string; title: string | ((a: Army, p: Place) => string);
  /** a choice only some armies have: shown locked, with the reason, when this one does not */
  need?: { label: string; ok: (a: Army) => boolean };
  gold?: number | ((a: Army, p: Place) => number); // paid up front: locked when short
  /** a picture of its own in place of the icon (a relic's) */
  art?: (a: Army, p: Place) => RelicId | undefined;
  chips: (a: Army, p: Place) => Chip[];
  /** a gamble: the chance of win (shown on the card) */
  odds?: (a: Army, p: Place) => number;
  win: Outcome; lose?: Outcome;
}
export interface Scene { line: string; text: string | ((a: Army, p: Place) => string); choices: StoryChoice[] }
export interface Story { start: string; scenes: Record<string, Scene> }
/** Which story a place plays: its event's, or the camp's. */
export const storyKey = (p: Place): string | undefined => (p.type === 'camp' ? 'camp' : p.event);

// ---------- what a choice gave and took: kept as items, so the result page can show each one as a card ----------
export type Gain =
  | { k: 'gold'; n: number } | { k: 'relic'; id: RelicId } | { k: 'recruit'; kind: UnitKind }
  | { k: 'hurt'; kind: UnitKind; what: string } | { k: 'trait'; kind: UnitKind; trait: TraitId } | { k: 'xp'; n: number }
  | { k: 'xp1'; kind: UnitKind; n: number } | { k: 'merit'; n: number; ups: string } | { k: 'heal'; n: number } | { k: 'later' } | { k: 'none'; what: string };
let got: Gain[] = [];
const put = (g: Gain) => { got.push(g); };
export function gainText(g: Gain): string {
  switch (g.k) {
    case 'gold': return `금 ${g.n >= 0 ? '+' : '-'}${Math.abs(g.n)}`;
    case 'relic': return `유물 「${RELICS[g.id].name}」`;
    case 'recruit': return `${UNITS[g.kind].name} 합류`;
    case 'hurt': return `${UNITS[g.kind].name} ${g.what}`;
    case 'trait': return `${UNITS[g.kind].name} 기질 「${TRAITS[g.trait].name}」`;
    case 'xp': return `병사 모두 경험치 +${g.n}`;
    case 'xp1': return `${UNITS[g.kind].name} 경험치 +${g.n}`;
    case 'merit': return `장수 출전 기록 +${g.n}${g.ups}`;
    case 'heal': return `부상자 ${g.n}명 회복`;
    case 'later': return '뒷날 다시 돌아올 일';
    case 'none': return g.what;
  }
}

// ---------- helpers ----------
const shell = (a: Army) => (owns(a, 'shell') ? 1.3 : 1); // 순례자의 조가비: a little more from every meeting
const meetingXp = (a: Army, n: number) => Math.round(n * MEETING.xp * shell(a));
export const goldOf = (a: Army, n: number) => meetGold(a, n); // grows with the road (MEETING.goldPerRow)
const gainGold = (a: Army, n: number) => { const v = goldOf(a, n); a.gold += v; put({ k: 'gold', n: v }); };
const pay = (a: Army, n: number) => { a.gold -= n; put({ k: 'gold', n: -n }); };
const xpAll = (a: Army, n: number) => { const v = meetingXp(a, n); for (const s of a.soldiers) s.xp += v; put({ k: 'xp', n: v }); };
const merit = (a: Army, n: number) => put({ k: 'merit', n, ups: meritUps(a, n) });
const relic = (a: Army, p: Place) => { const r = wares(a, p)[0]; if (!r) return gainGold(a, 50); take(a, r); p.wares = undefined; put({ k: 'relic', id: r }); };
const peopleKind = (a: Army) => { const ps = routePeoples(a.route); return ORIGINS[ps[Math.floor(a.rand() * ps.length)]].recruit; };
const join = (a: Army, kind: UnitKind) => {
  const soldier = addRecruit(a, kind);
  put({ k: 'recruit', kind });
  return soldier;
};
const hire = (a: Army, kind: UnitKind | undefined, n = 1) => {
  let last: Soldier | undefined;
  for (let i = 0; i < n && hasRoom(a); i++) last = join(a, kind ?? peopleKind(a));
  if (!last) put({ k: 'none', what: '정원이 차서 합류하지 못함' });
  return last;
};
const recruit = (a: Army, n: number) => hire(a, undefined, n);
const nobleKind = (a: Army) => ORIGINS[houseOf(realmOf(a.route))].recruit;
const hurt = (a: Army) => { const before = new Set(a.soldiers.filter((s) => s.hurt).map((s) => s.id)); injure(a); const s = a.soldiers.find((x) => x.hurt && !before.has(x.id)); if (s?.wound) put({ k: 'hurt', kind: s.kind, what: WOUNDS[s.wound].name }); else put({ k: 'none', what: '다친 이 없음' }); };
const healAll = (a: Army) => put({ k: 'heal', n: heal(a) });
const later = () => put({ k: 'later' });
/** the soldier the meeting falls on: the most seasoned, or one at random */
const veteran = (a: Army) => [...a.soldiers].sort((x, y) => y.xp - x.xp)[0];
export const duelist = (a: Army) => a.soldiers.filter(s => !s.hurt).sort((x, y) => y.xp - x.xp || x.id - y.id)[0];
const hurtDuelist = (a: Army) => {
  const s = duelist(a);
  woundSoldier(a, s);
  put({ k: 'hurt', kind: s.kind, what: WOUNDS[s.wound!].name });
};
const anyone = (a: Army) => a.soldiers[Math.floor(a.rand() * a.soldiers.length)];
/** one soldier learns from it */
const learn = (s: Soldier | undefined, n: number) => { if (!s) return put({ k: 'none', what: '대상 병사 없음' }); s.xp += n; put({ k: 'xp1', kind: s.kind, n }); };
/** mark a soldier with a 기질 (not twice the same, three at most) */
export function mark(s: Soldier | undefined, t: TraitId) {
  if (!s) return put({ k: 'none', what: '대상 병사 없음' });
  const have = s.traits ??= [];
  if (have.includes(t)) return put({ k: 'none', what: `${UNITS[s.kind].name}: 이미 「${TRAITS[t].name}」` });
  if (have.length >= 3) have.shift();
  have.push(t); put({ k: 'trait', kind: s.kind, trait: t });
}
const count = (a: Army, test: (s: Soldier) => boolean) => a.soldiers.filter(test).length;
const ofPeople = (o: string) => (s: Soldier) => UNITS[s.kind].origin === o;
const spears = (s: Soldier) => /창/.test(UNITS[s.kind].name) && !/투창|창기/.test(UNITS[s.kind].name) && !UNITS[s.kind].ranged; // a spear wall: 창병·장창병·미늘창, not throwers or lancers
const heroOf = (a: Army, kind: string) => a.heroes.some((h) => h.kind === kind && !h.hurt);
const flag = (a: Army, id: string) => { (a.storyFlags ??= []).push({ id, row: a.route.row, chapter: a.route.chapter }); };
export const hasFlag = (a: Army, id: string) => !!a.storyFlags?.some((f) => f.id === id);

// ---------- the prizes of fights started from a meeting ----------
export const STORY_WINS: Record<string, { chips: (a: Army) => Chip[]; give: (a: Army, p: Place) => void }> = {
  crypt: { chips: (a) => [{ t: '유물 1개', c: 'b' }, { t: `금 +${goldOf(a, 60)}`, c: 'g' }], give: (a, p) => { relic(a, p); gainGold(a, 60); } },
  refugees: { chips: () => [{ t: '병사 2명 합류', c: 'g' }], give: (a) => recruit(a, 2) },
  stash: { chips: (a) => [{ t: `금 +${goldOf(a, 110)}`, c: 'g' }], give: (a) => gainGold(a, 110) },
  ship: { chips: (a) => [{ t: `금 +${goldOf(a, 120)}`, c: 'g' }, { t: '유물 1개', c: 'b' }], give: (a, p) => { gainGold(a, 120); relic(a, p); } },
};
/** The prize a meeting's fight is for, as chips (shown on the battle setup). */
export const storyPrizeChips = (a: Army, p: Place): Chip[] => (p.storyWin && STORY_WINS[p.storyWin] ? STORY_WINS[p.storyWin].chips(a) : []);
const fight = (prize: keyof typeof STORY_WINS, say: string | ((a: Army, p: Place) => string)): Outcome => ({ fx: typeof say === 'function' ? say : () => say, fight: prize });
/** 공용 사건이 그 지역의 적을 부르는 말 (망자 지역에서만 망자). */
const FOE_WORD: Record<string, string> = { dead: '망자', bandits: '도적', pirates: '해적', north: '침략자', south: '연맹군', west: '철왕국군', white: '용병', lion: '왕가군', wolf: '칸국군' };
const foeWord = (a: Army) => FOE_WORD[realmOf(a.route)] ?? '적';
const isDeadLand = (a: Army) => realmOf(a.route) === 'dead';
const batchim = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 !== 0; };
const wa = (w: string) => w + (batchim(w) ? '과' : '와');
const eul = (w: string) => w + (batchim(w) ? '을' : '를');
const end = (fx: Outcome['fx']): Outcome => ({ fx });
const pct = (n: number) => `${Math.round(n * 100)}%`;

// ---------- the stories (each outcome: do its effects, return one line of what happened) ----------
export const STORIES: Partial<Record<EventId | 'camp', Story>> = {
  chapel: { start: 'nave', scenes: {
    nave: { line: '무너진 예배당', text: '헌금함이 남은 폐허. 제단 밑 갈라진 틈으로 찬 바람이 올라온다.', choices: [
      { ic: 'pray', title: '기도한다', chips: () => [{ t: '장수 출전 기록 +2', c: 'g' }], win: end((a) => { merit(a, 2); return '촛불 앞에 무릎을 꿇자 마음이 가라앉는다.'; }) },
      { ic: 'loot', title: '헌금함을 턴다', chips: (a) => [{ t: `금 +${goldOf(a, 70)}`, c: 'g' }, { t: '35%: 병사 1명 부상', c: 'r' }],
        odds: () => 0.65, win: end((a) => { gainGold(a, 70); return '헌금함의 은화를 쓸어 담았다. 아무 일도 없었다.'; }),
        lose: end((a) => { gainGold(a, 70); hurt(a); return '은화를 챙기는 순간 종이 저절로 울렸다. 누군가 벌을 받았다.'; }) },
      { ic: 'take', title: '제단 밑을 살핀다', chips: () => [{ t: '다음 장면', c: 'n' }], win: { fx: () => '제단을 밀어내자 돌계단이 어둠 속으로 이어진다.', next: 'crypt' } },
      { ic: 'pray', title: '다친 병사를 눕혀 쉬게 한다', need: { label: '부상자', ok: (a) => [...a.soldiers, ...a.heroes].some((s) => s.hurt) },
        chips: () => [{ t: '부상자 모두 회복', c: 'g' }], win: end((a) => { healAll(a); return '고요한 예배당에서 하룻밤을 쉬었다.'; }) },
    ] },
    crypt: { line: '지하 납골당', text: (a) => isDeadLand(a) ? '관이 줄지어 있다. 그중 하나가 안에서 긁히는 소리를 낸다.' : `관이 줄지어 있다. 관 사이로 숨죽인 숨소리가 들린다. ${foeWord(a)} 몇이 이곳에 숨어든 모양이다.`, choices: [
      { ic: 'loot', title: '조용히 관을 연다', chips: (a) => [{ t: '50%: 유물 1개', c: 'b' }, { t: `50%: ${wa(foeWord(a))} 전투`, c: 'f' }],
        odds: () => 0.5, win: end((a, p) => { relic(a, p); return '잠든 기사의 부장품이 그대로 남아 있었다.'; }), lose: fight('crypt', (a) => isDeadLand(a) ? '뚜껑이 튕겨 나가고 망자들이 일어선다!' : `관 뒤에 숨어 있던 ${foeWord(a)}들이 칼을 뽑는다!`) },
      { ic: 'escort', title: '횃불을 들고 쓸어버린다', chips: (a) => [{ t: '⚔ 전투 · 이기면', c: 'f' }, ...STORY_WINS.crypt.chips(a)], win: fight('crypt', '병사들이 횃불을 들고 납골당으로 내려간다.') },
      { ic: 'fast', title: '조용히 물러난다', chips: (a) => [{ t: `금 +${goldOf(a, 20)}`, c: 'g' }], win: end((a) => { gainGold(a, 20); return '계단에 떨어진 헌금 몇 닢만 줍고 올라왔다.'; }) },
    ] },
  } },
  refugees: { start: 'road', scenes: {
    road: { line: '싸울 사람을 찾는 무리', text: (a) => `굶주린 피난민들이 길을 막고 도움을 청한다. 언덕 너머로 ${isDeadLand(a) ? '망자 떼의 그림자가 보인다' : `${foeWord(a)} 무리가 쫓아온다`}.`, choices: [
      { slots: 1, ic: 'recruit', title: '젊은이를 데려간다', gold: 30, chips: () => [{ t: '금 -30', c: 'r' }, { t: '병사 1명 합류', c: 'g' }], win: end((a) => { pay(a, 30); recruit(a, 1); return '가족에게 은화를 쥐여 주고 젊은이 하나를 데려왔다.'; }) },
      { ic: 'food', title: '식량을 나눈다', chips: (a) => [xpChip(a, 10), { t: '뒷날 보답이 있을지도', c: 'n' }], win: end((a) => { xpAll(a, 10); flag(a, 'fedRefugees'); later(); return '피난민들이 은혜를 잊지 않겠다고 한다.'; }) },
      { ic: 'escort', title: (a) => `쫓아오는 ${eul(foeWord(a))} 막아선다`, chips: (a) => [{ t: '⚔ 전투 · 이기면', c: 'f' }, ...STORY_WINS.refugees.chips(a)], win: fight('refugees', '부대가 피난민 앞을 막아선다.') },
      { slots: 1, ic: 'escort', title: '창벽을 세워 무사히 호위한다', need: { label: '창병 3명 이상', ok: (a) => count(a, spears) >= 3 },
        chips: (a) => [{ t: '병사 1명 합류', c: 'g' }, xpChip(a, 10)], win: end((a) => { recruit(a, 1); xpAll(a, 10); return `창끝이 늘어서자 ${foeWord(a)}들이 감히 다가오지 못했다.`; }) },
    ] },
  } },
  wreck: { start: 'beach', scenes: {
    beach: { line: '부서진 배에 짐이 남았다', text: '뒤지려면 차가운 물에 들어가야 한다. 선창 깊은 곳일수록 값진 것이 있다.', choices: [
      { ic: 'sell', title: '겉만 챙긴다', chips: (a) => [{ t: `금 +${goldOf(a, 35)}`, c: 'g' }], win: end((a) => { gainGold(a, 35); return '갑판 위에 흩어진 짐만 챙겼다.'; }) },
      { ic: 'loot', title: '물에 들어가 선창을 뒤진다', chips: () => [{ t: '운 시험 · 멈출 때를 직접', c: 'f' }], win: { fx: (_, p) => { p.storyLoot = 0; p.storyDigs = 0; return '병사들이 이를 악물고 차가운 물로 들어간다.'; }, next: 'hold' } },
      { ic: 'loot', title: '바다 사람답게 잠수한다', need: { label: '해안 출신 병사 2명 이상', ok: (a) => count(a, ofPeople('coast')) >= 2 },
        chips: (a) => [{ t: `금 +${goldOf(a, 90)}`, c: 'g' }, { t: '부상 없음', c: 'g' }], win: end((a) => { gainGold(a, 90); return '해안 사내들이 익숙하게 짐을 건져 올렸다.'; }) },
    ] },
    hold: { line: '선창 안', text: (a, p) => `지금까지 건진 금: ${goldOf(a, p.storyLoot ?? 0)}. 배가 신음하며 기운다.`, choices: [
      { ic: 'loot', title: (_, p) => ((p.storyDigs ?? 0) >= 2 ? '가장 깊은 선실을 연다' : '더 깊이 뒤진다'),
        chips: (a, p) => [{ t: `성공 ${pct(digOdds(p))}: 금 +${goldOf(a, 30)}${(p.storyDigs ?? 0) >= 2 ? ' · 유물' : ''}`, c: 'g' }, { t: '실패: 부상 · 금 절반', c: 'r' }],
        odds: (_, p) => digOdds(p),
        win: { fx: (a, p) => { p.storyLoot = (p.storyLoot ?? 0) + 30; p.storyDigs = (p.storyDigs ?? 0) + 1; if (p.storyDigs >= 3) { gainGold(a, p.storyLoot); p.storyLoot = 0; relic(a, p); return '가장 깊은 곳에서 녹슨 상자를 찾아 끌어올렸다.'; } return '또 한 꾸러미를 건졌다.'; }, next: (_, p) => ((p.storyDigs ?? 0) >= 3 ? undefined : 'hold') },
        lose: end((a, p) => { const half = Math.floor((p.storyLoot ?? 0) / 2); hurt(a); if (half) gainGold(a, half); else put({ k: 'none', what: '건진 것 없음' }); return '선창이 무너져 내렸다. 겨우 빠져나왔다.'; }) },
      { ic: 'sell', title: '이만 나온다', chips: (a, p) => [{ t: `금 +${goldOf(a, p.storyLoot ?? 0)}`, c: 'g' }], win: end((a, p) => { if (p.storyLoot) { gainGold(a, p.storyLoot); return '건진 꾸러미를 안고 물 밖으로 나왔다.'; } put({ k: 'none', what: '건진 것 없음' }); return '빈손으로 나왔다.'; }) },
    ] },
  } },
  captive: { start: 'knees', scenes: {
    knees: { line: '묶인 침략자가 무릎을 꿇었다', text: '몸값을 낼 자가 있다고 한다. 눈빛이 뭔가를 더 알고 있는 듯하다.', choices: [
      { ic: 'sell', title: '몸값을 받는다', chips: (a) => [{ t: `금 +${goldOf(a, 70)}`, c: 'g' }], win: end((a) => { gainGold(a, 70); return '그의 부족이 은화를 보내왔다.'; }) },
      { ic: 'pray', title: '풀어준다', chips: () => [{ t: '장수 출전 기록 +2', c: 'g' }, { t: '뒷날 그가 돌아올지도', c: 'n' }], win: end((a) => { merit(a, 2); flag(a, 'freedCaptive'); later(); return '사내는 고개를 숙이고 안개 속으로 사라졌다.'; }) },
      { ic: 'take', title: '심문한다', chips: () => [{ t: '다음 장면', c: 'n' }], win: { fx: () => '사내가 입을 연다: 근처에 약탈품을 숨겨 둔 곳이 있다고.', next: 'talk' } },
    ] },
    talk: { line: '숨겨 둔 약탈품', text: '그가 말한 곳은 바위 틈의 동굴이다. 함정일 수도 있다.', choices: [
      { ic: 'loot', title: '동굴로 간다', chips: (a) => [{ t: `60%: 금 +${goldOf(a, 90)}`, c: 'g' }, { t: '40%: 매복 · 전투', c: 'f' }],
        odds: () => 0.6, win: end((a) => { gainGold(a, 90); return '정말 있었다. 바위 밑에 자루가 가득하다.'; }), lose: fight('stash', '동굴 입구에서 그의 동료들이 뛰쳐나온다!') },
      { ic: 'take', title: '믿지 않고 본보기로 삼는다', chips: (a) => [xpChip(a, 15), { t: '고참 경험치 +40', c: 'g' }],
        win: end((a) => { xpAll(a, 15); learn(veteran(a), 40); return '병사들이 지켜보는 앞에서 일을 끝냈다. 누군가의 눈빛이 달라졌다.'; }) },
    ] },
  } },
  trader: { start: 'deck', scenes: {
    deck: { line: '모피와 호박을 실은 배', text: '먼 나라 상인이 값을 부른다. 갑판 위 호위병은 몇 되지 않는다.', choices: [
      { ic: 'relic', title: '호박을 산다', gold: 60, chips: () => [{ t: '금 -60', c: 'r' }, { t: '유물 1개', c: 'b' }], win: end((a, p) => { pay(a, 60); relic(a, p); return '상인이 호박을 비단에 싸서 건넸다.'; }) },
      { ic: 'sell', title: '모피를 판다', chips: (a) => [{ t: `금 +${goldOf(a, 40)}`, c: 'g' }], win: end((a) => { gainGold(a, 40); return '쓸모없던 모피가 제값을 받았다.'; }) },
      { ic: 'take', title: '선장실에서 큰 거래를 한다', need: { label: '금 100 이상', ok: (a) => a.gold >= 100 }, chips: () => [{ t: '다음 장면', c: 'n' }], win: { fx: () => '선장이 지도와 작은 상자를 내놓는다.', next: 'cabin' } },
      { ic: 'escort', title: '배를 턴다', chips: (a) => [{ t: '⚔ 전투 · 이기면', c: 'f' }, ...STORY_WINS.ship.chips(a), { t: '소문이 퍼진다', c: 'r' }], win: { fx: (a) => { flag(a, 'robbedTrader'); return '병사들이 갑판으로 뛰어오른다.'; }, fight: 'ship' } },
    ] },
    cabin: { line: '선장실', text: '지도에는 해안의 숨은 보급고가, 상자에는 낯선 물건이 들어 있다.', choices: [
      { ic: 'take', title: '보물 지도를 산다', gold: 50, chips: () => [{ t: '금 -50', c: 'r' }, { t: '몇 걸음 뒤 숨은 보급고', c: 'n' }], win: end((a) => { pay(a, 50); flag(a, 'traderMap'); later(); return '지도를 접어 품에 넣었다.'; }) },
      { replaces: 2, ic: 'relic', title: '활 솜씨를 보여 상자를 반값에 산다', need: { label: '다치지 않은 활 장수', ok: (a) => heroOf(a, 'heroBow') }, gold: 50,
        chips: () => [{ t: '금 -50', c: 'r' }, { t: '유물 2개', c: 'b' }], win: end((a, p) => { pay(a, 50); relic(a, p); relic(a, p); return '장수의 화살이 돛대 꼭대기 깃발을 꿰뚫자 선장이 반값을 불렀다.'; }) },
      { ic: 'relic', title: '상자째 산다', gold: 100, chips: () => [{ t: '금 -100', c: 'r' }, { t: '유물 2개', c: 'b' }], win: end((a, p) => { pay(a, 100); relic(a, p); relic(a, p); return '선장이 웃으며 상자 열쇠를 넘겼다.'; }) },
      { slots: 1, ic: 'recruit', title: '호위병 하나를 산다', gold: 80, chips: () => [{ t: '금 -80', c: 'r' }, { t: '병사 1명 · 바로 승급 가능', c: 'g' }],
        win: end((a) => { pay(a, 80); const s = recruit(a, 1); if (s && PROMOTIONS[s.kind]) s.xp = Math.max(s.xp, promoteXp(s.kind)); return '노련한 호위병이 짐을 챙겨 내려왔다. 바로 승급할 수 있다.'; }) },
    ] },
  } },
};
const digOdds = (p: Place) => [0.8, 0.6, 0.4][Math.min(2, p.storyDigs ?? 0)];

// ---------- playing a scene ----------
/** What one choice came to: the line of what happened, the gamble's roll, what was gained and lost, and where it goes. */
export interface StoryLast { head: string; line: string; roll?: { p: number; won: boolean }; gains: Gain[] }
export interface StoryResult { head: string; line: string; roll?: { p: number; won: boolean }; gains: Gain[]; next?: string; fight?: string; say: string }
export const sceneOf = (p: Place): Scene | null => { const k = storyKey(p); const st = k ? STORIES[k as EventId] : undefined; return st ? st.scenes[p.scene ?? st.start] ?? null : null; };
/** Keep source indices stable for storyChoose even when a better offer replaces a card. */
export function storyOffers(a: Army, p: Place) {
  const choices = sceneOf(p)?.choices ?? [];
  const offers = choices.map((c, index) => ({ c, index }));
  if (a.developerMode) return offers;
  for (const offer of offers.slice()) {
    const { replaces, need } = offer.c;
    if (replaces !== undefined && need?.ok(a)) offers[replaces] = offer;
  }
  return offers.filter(({ c }, i) => c.replaces === undefined || c.replaces === i);
}
/** Why a choice cannot be taken, or null. */
export const costOf = (a: Army, p: Place, c: StoryChoice) => (typeof c.gold === 'function' ? c.gold(a, p) : c.gold ?? 0);
export function storyBlock(a: Army, c: StoryChoice, p?: Place): string | null {
  if (c.campTarget && !c.campTarget(a)) return '훈련할 병사 없음';
  if (c.slots) {
    const short = c.slots - Math.max(0, armyCap(a) - a.soldiers.length);
    if (short > 0) return `정원 ${short}칸 부족`;
  }
  if (c.duel && !duelist(a)) return '대련할 건강한 병사 필요';
  if (a.developerMode) return null; // 개발자 모드: every choice open, to try each branch
  if (c.need && !c.need.ok(a)) return `🔒 ${c.need.label} 필요`;
  if (p && c.gold !== undefined && a.gold < costOf(a, p, c)) return '금화 부족';
  if (!p && typeof c.gold === 'number' && a.gold < c.gold) return '금화 부족';
  return null;
}
const sayOf = (r: Pick<StoryResult, 'head' | 'line' | 'roll' | 'gains'>) => `${r.head}${r.roll ? ` (${r.roll.won ? '성공' : '실패'})` : ''}. ${r.line}${r.gains.length ? ` · ${r.gains.map(gainText).join(' · ')}` : ''}`;
/** Take a choice of the scene showing. The result is also kept on the place, to show again after a reload. */
export function storyChoose(a: Army, p: Place, i: number): StoryResult {
  const sc = sceneOf(p); const c = sc?.choices[i];
  if (!sc || !c || storyBlock(a, c, p) || !storyOffers(a, p).some(o => o.index === i)) throw new Error('cannot choose that');
  const odds = c.odds?.(a, p);
  const won = odds === undefined ? true : a.rand() < odds;
  const o = won ? c.win : c.lose ?? c.win;
  const head = typeof c.title === 'string' ? c.title : c.title(a, p);
  got = [];
  const before = new Set([...a.soldiers, ...a.heroes].filter((u) => u.hurt).map((u) => u.id));
  const line = o.fx(a, p);
  const r: StoryResult = { head, line, roll: odds === undefined ? undefined : { p: odds, won }, gains: got, say: '' };
  got = [];
  r.say = sayOf(r);
  p.storyLast = { head: r.head, line: r.line, roll: r.roll, gains: r.gains };
  if (o.fight) { p.storyWin = o.fight; p.stock = 0; r.fight = o.fight; return r; }
  const next = typeof o.next === 'function' ? o.next(a, p) : o.next;
  if (next) { p.scene = next; r.next = next; return r; }
  p.stock = 0;
  // the meeting done: a few of the hurt rest (not at camp, which has its own rest)
  const rested = storyKey(p) === 'camp' ? 0 : restAtMeeting(a, before);
  if (rested) { r.gains.push({ k: 'heal', n: rested }); r.say = sayOf(r); p.storyLast = { ...p.storyLast, gains: r.gains }; }
  return r;
}
/** A meeting turned fight: the place becomes a battle on the road's own ground; its prize is paid when it is won. */
export function storyToFight(a: Army, p: Place) {
  const ground = a.route.rows.flat().find((x) => x.type === 'battle' && x.field)?.field ?? ('plain' as Field);
  p.type = 'battle'; p.field = ground; p.cleared = false;
}
export function storyPrize(a: Army, p: Place): Gain[] | null {
  const w = p.storyWin && STORY_WINS[p.storyWin]; if (!w) return null;
  p.storyWin = undefined;
  got = []; w.give(a, p); const g = got; got = [];
  return g;
}

// ---------- 뒷이야기: what a meeting set going, a few steps on ----------
const ECHOES: Record<string, { after: number; line: string; give: (a: Army) => void }> = {
  freedCaptive: { after: 2, line: '풀어준 침략자가 동료를 데리고 돌아왔다.', give: (a) => recruit(a, 1) },
  fedRefugees: { after: 2, line: '전에 먹을 것을 나눠 준 피난민들이 모은 돈을 보내왔다.', give: (a) => gainGold(a, 40) },
  traderMap: { after: 2, line: '상인의 지도로 숨은 보급고를 찾았다.', give: (a) => gainGold(a, 100) },
  robbedTrader: { after: 1, line: '상인선을 턴 소문이 퍼져 마을이 값을 올려 받았다.', give: (a) => { const v = Math.min(a.gold, goldOf(a, 30)); pay(a, v); } },
};
export interface Echo { line: string; gains: Gain[] }
/** Pay out what is due (once each). */
export function storyEchoes(a: Army): Echo[] {
  const out: Echo[] = [];
  for (const f of a.storyFlags ?? []) {
    const e = ECHOES[f.id];
    if (f.done || !e) continue;
    if (f.chapter !== a.route.chapter) { f.done = true; continue; } // a new chapter: the old road's debts are forgotten
    if (a.route.row < f.row + e.after) continue;
    f.done = true; got = []; e.give(a); out.push({ line: e.line, gains: got }); got = [];
  }
  return out;
}

// ======================================================================================================================
// 나머지 길 위 만남 · 상점 · 야영지 (이야기 방식)
// ======================================================================================================================

/** the most seasoned soldier who can still be promoted, readied for it */
const readyOne = (a: Army, n = 1) => {
  const list = a.soldiers.filter((x) => PROMOTIONS[x.kind] && x.xp < promoteXp(x.kind)).sort((x, y) => y.xp - x.xp).slice(0, n);
  if (!list.length) return put({ k: 'none', what: '승급할 병사 없음' });
  for (const s of list) { s.xp = Math.max(s.xp, promoteXp(s.kind)); put({ k: 'none', what: `${UNITS[s.kind].name} 승급 가능` }); }
};
const riders = (a: Army) => count(a, (s) => !!UNITS[s.kind].mounted);
const anyHurt = (a: Army) => [...a.soldiers, ...a.heroes].some((s) => s.hurt);
const rest = (a: Army, mult = 1) => { const got = campHeal(a, mult); put({ k: 'none', what: got.length ? `회복: ${got.join(', ')}` : '회복된 부상자 없음' }); };
const ware = (a: Army, p: Place, i: number) => wares(a, p)[i];
const buyWare = (a: Army, p: Place, i: number, price: number) => { const r = ware(a, p, i); if (!r) return put({ k: 'none', what: '남은 물건 없음' }); pay(a, price); take(a, r); put({ k: 'relic', id: r }); };
const relicChips = (a: Army, p: Place, i: number, price?: number): Chip[] => { const r = ware(a, p, i); if (!r) return [{ t: '물건 없음', c: 'n' }]; return [...(price !== undefined ? [{ t: `금 -${price}`, c: 'r' as const }] : []), { t: RELICS[r].note, c: 'b' as const }, ...(RELICS[r].cost ? [{ t: `대신 ${RELICS[r].cost}`, c: 'r' as const }] : [])]; };
const hirePrice = (ev: EventId) => (a: Army) => eventHirePrice(a, ev);
const xpChip = (a: Army, n: number): Chip => ({ t: `병사 경험치 +${meetingXp(a, n)}`, c: 'g' });
const fightChips = (prize: string) => (a: Army): Chip[] => [{ t: '⚔ 전투 · 이기면', c: 'f' }, ...STORY_WINS[prize].chips(a)];

Object.assign(STORY_WINS, {
  castle: { chips: () => [{ t: '은고개 종사 2명 합류', c: 'g' }], give: (a: Army) => hire(a, 'alpineRetainer', 2) },
  greyKeep: { chips: () => [{ t: '회색 탑 종사 2명 합류', c: 'g' }], give: (a: Army) => hire(a, 'greyRetainer', 2) },
  levy: { chips: () => [{ t: '병사 3명 합류', c: 'g' }], give: (a: Army) => recruit(a, 3) },
  caravan: { chips: (a: Army) => [{ t: `금 +${goldOf(a, 110)}`, c: 'g' }, { t: '유물 1개', c: 'b' }], give: (a: Army, p: Place) => { gainGold(a, 110); relic(a, p); } },
  spy: { chips: (a: Army) => [{ t: `금 +${goldOf(a, 90)}`, c: 'g' }, { t: '왕궁 정보', c: 'b' }], give: (a: Army) => { gainGold(a, 90); a.route.ch4 = { ...a.route.ch4, spy: true }; put({ k: 'none', what: '왕궁 정보 확보' }); } },
  raiders: { chips: (a: Army) => [{ t: `금 +${goldOf(a, 90)}`, c: 'g' }, { t: '병사 1명 합류', c: 'g' }], give: (a: Army) => { gainGold(a, 90); recruit(a, 1); } },
  abbey: { chips: (a: Army) => [{ t: '유물 1개', c: 'b' }, { t: `금 +${goldOf(a, 50)}`, c: 'g' }], give: (a: Army, p: Place) => { relic(a, p); gainGold(a, 50); } },
  outpost: { chips: (a: Army) => [{ t: '유물 1개', c: 'b' }, { t: `금 +${goldOf(a, 70)}`, c: 'g' }], give: (a: Army, p: Place) => { relic(a, p); gainGold(a, 70); } },
});
Object.assign(ECHOES, {
  passMerchant: { after: 2, line: '낙석에서 구해 준 상인이 사례금을 보내왔다.', give: (a: Army) => gainGold(a, 60) },
  fedGreyKnights: { after: 2, line: '빵을 나눠 준 회색 탑 종사 하나가 문장 방패를 들고 뒤따라왔다.', give: (a: Army) => hire(a, 'greyRetainer') },
  fedDeserters: { after: 2, line: '먹을 것을 나눠 준 패잔병 하나가 뒤따라와 합류했다.', give: (a: Army) => hire(a, 'alpineRetainer') },
  manorDeed: { after: 2, line: '기사 영지의 땅문서를 왕령 관리에게 되팔았다.', give: (a: Army) => gainGold(a, 80) },
  nomadFriends: { after: 2, line: '말젖술을 함께 마신 흰매 기수가 무리를 떠나 합류했다.', give: (a: Army) => hire(a, 'hawkRider') },
  caravanMap: { after: 2, line: '상인이 알려 준 우물가에서 숨겨진 짐을 찾았다.', give: (a: Army) => gainGold(a, 90) },
  fedVillage: { after: 2, line: '불탄 어촌의 생존자들이 고기잡이로 번 돈을 보내왔다.', give: (a: Army) => gainGold(a, 45) },
  monkBlessing: { after: 1, line: '수도사의 기도 덕인지 부상자 하나가 몰라보게 나았다.', give: (a: Army) => { const s = [...a.soldiers, ...a.heroes].find((x) => x.hurt); if (s) { heal(a); put({ k: 'heal', n: 1 }); } else xpAll(a, 10); } },
});

// A quote uses no campaign RNG. Lock both recipes on payment, even across a save.
export function forgePair(a: Army, p: Place): [EquipmentId, EquipmentId] {
  if (p.forgePair?.every(id => EQUIPMENT_ON_SALE.includes(id))) return p.forgePair;
  const rand = rng(a.seed * 67 + a.route.chapter * 1303 + a.route.row * 41 + a.route.col * 13);
  const candidates = gearCandidates(a, 3);
  const recipe = (tier: 2 | 3) => {
    const pool = candidates.filter(x => EQUIPMENT[x.id].tier === tier);
    const best = Math.max(...pool.map(x => x.weight));
    const top = pool.filter(x => x.weight === best).map(x => x.id);
    // Even a company with no soldiers can order for a future recruit.
    const options = top.length ? top : EQUIPMENT_ON_SALE.filter(id => EQUIPMENT[id].tier === tier);
    return options[Math.floor(rand() * options.length)];
  };
  return [recipe(2), recipe(3)];
}
function forgeText(a: Army, p: Place) {
  const [safe, risky] = forgePair(a, p);
  const describe = (id: EquipmentId) => {
    const fit = gearFit(id);
    return `${EQUIPMENT[id].name}(${EQUIPMENT_TIER_NAME[EQUIPMENT[id].tier]} · ${fit ? EQUIPMENT_FIT_NAME[fit] : '모든 병종'})`;
  };
  return `${describe(safe)} 확정 또는 ${describe(risky)} 50%. 실패하면 장비가 깨지고 병사 1명이 다친다.`;
}

// Draw once per campsite without advancing the run's RNG on each UI redraw.
export function campListener(a: Army): Soldier | null {
  const soldiers = [...a.soldiers].sort((x, y) => x.id - y.id);
  const roll = rng(a.seed * 101 + a.route.chapter * 1303 + a.route.row * 41 + a.route.col * 13)();
  return soldiers[Math.floor(roll * soldiers.length)] ?? null;
}
const campLesson = 40;
function trainingChips(a: Army, s: Soldier | null, lesson: boolean): Chip[] {
  if (!s) return [];
  const after = lesson ? s.xp + campLesson : promoteXp(s.kind);
  return [
    { t: rosterLabel(a, s), c: 'n' },
    { t: `경험치 ${s.xp} → ${after}${lesson ? ` (+${campLesson})` : ' · 승급 가능'}`, c: 'g' },
  ];
}

const MORE_STORIES: Partial<Record<EventId | 'camp', Story>> = {
  nobleCompany: { start: 'camp', scenes: {
    camp: { line: '섬길 주군을 잃은 종사들', text: '함께 싸워 온 정예병들이 새 주군을 찾는다. 대장이 우리 실력부터 보자고 한다.', choices: [
      { slots: NOBLE_COMPANY.bulk, recruitKind: nobleKind, ic: 'recruit', title: `전원 영입 (${NOBLE_COMPANY.bulk}명)`, gold: NOBLE_COMPANY.bulkCost, chips: (a) => [{ t: `금 -${NOBLE_COMPANY.bulkCost}`, c: 'r' }, { t: `${UNITS[nobleKind(a)].name} ${NOBLE_COMPANY.bulk}명`, c: 'g' }],
        win: end((a) => { pay(a, NOBLE_COMPANY.bulkCost); hire(a, nobleKind(a), NOBLE_COMPANY.bulk); return '종사들이 무릎을 꿇고 새 주군께 검을 바쳤다.'; }) },
      { slots: NOBLE_COMPANY.partial, recruitKind: nobleKind, ic: 'recruit', title: `일부 영입 (${NOBLE_COMPANY.partial}명)`, gold: NOBLE_COMPANY.partialCost, chips: (a) => [{ t: `금 -${NOBLE_COMPANY.partialCost}`, c: 'r' }, { t: `${UNITS[nobleKind(a)].name} ${NOBLE_COMPANY.partial}명`, c: 'g' }],
        win: end((a) => { pay(a, NOBLE_COMPANY.partialCost); hire(a, nobleKind(a), NOBLE_COMPANY.partial); return '가장 젊은 둘이 앞으로 나섰다.'; }) },
      { slots: 1, duel: true, recruitKind: nobleKind, ic: 'escort', title: '대장과 대련한다', chips: (a) => [{ t: `55%: ${UNITS[nobleKind(a)].name} 1명 무료`, c: 'g' }, { t: '45%: 고참 부상', c: 'r' }], odds: () => 0.55,
        win: end((a) => { hire(a, nobleKind(a)); return '우리 고참이 대장의 검을 떨어뜨렸다. 하나가 웃으며 따라나섰다.'; }),
        lose: end((a) => { hurtDuelist(a); return '대장의 칼등이 고참의 어깨를 내리쳤다. 종사들은 고개를 젓고 떠났다.'; }) },
      { slots: NOBLE_COMPANY.bulk, replaces: 0, recruitKind: nobleKind, ic: 'pray', title: '장수들이 함께 맹세를 받는다', need: { label: '장수 2명 이상', ok: (a) => a.heroes.length >= 2 }, gold: Math.round(NOBLE_COMPANY.bulkCost * 0.6),
        chips: (a) => [{ t: `금 -${Math.round(NOBLE_COMPANY.bulkCost * 0.6)}`, c: 'r' }, { t: `${UNITS[nobleKind(a)].name} ${NOBLE_COMPANY.bulk}명`, c: 'g' }],
        win: end((a) => { pay(a, Math.round(NOBLE_COMPANY.bulkCost * 0.6)); hire(a, nobleKind(a), NOBLE_COMPANY.bulk); return '장수들의 이름을 들은 종사들이 값을 깎아 주었다.'; }) },
    ] },
  } },
  armory: { start: 'pile', scenes: {
    pile: { line: '녹슨 무기 더미', text: '버려진 무기고. 안쪽에 쇠사슬로 잠긴 문이 하나 있다.', choices: [
      { ic: 'take', title: '쓸 만한 것을 챙긴다', chips: () => [{ t: '고참 1명 승급 가능', c: 'g' }], win: end((a) => { readyOne(a); return '날이 선 무기 몇 자루를 골라 쥐여 주었다.'; }) },
      { ic: 'sell', title: '고철로 판다', chips: (a) => [{ t: `금 +${goldOf(a, 45)}`, c: 'g' }], win: end((a) => { gainGold(a, 45); return '수레 가득 고철을 실어 보냈다.'; }) },
      { ic: 'loot', title: '잠긴 문을 연다', chips: () => [{ t: '다음 장면', c: 'n' }], win: { fx: () => '쇠사슬을 끊자 안쪽 창고가 드러난다. 바닥에 함정 줄이 보인다.', next: 'vault' } },
    ] },
    vault: { line: '봉인된 창고', text: '선반에 기름 먹인 상자가 줄지어 있다. 함정 줄이 여기저기 걸려 있다.', choices: [
      { ic: 'loot', title: '상자를 끌어낸다', chips: () => [{ t: '60%: 유물 1개', c: 'b' }, { t: '40%: 함정 · 병사 부상', c: 'r' }], odds: () => 0.6,
        win: end((a, p) => { relic(a, p); return '함정을 피해 상자 하나를 무사히 꺼냈다.'; }), lose: end((a) => { hurt(a); gainGold(a, 15); return '줄이 당겨지며 창이 튀어나왔다. 겨우 동전 몇 닢만 건졌다.'; }) },
      { ic: 'take', title: '대장장이 솜씨로 함정을 푼다', need: { label: '산악 출신 병사 2명 이상', ok: (a) => count(a, ofPeople('mountain')) >= 2 },
        chips: () => [{ t: '유물 1개', c: 'b' }, { t: '병사 1명 승급 가능', c: 'g' }], win: end((a, p) => { relic(a, p); readyOne(a); return '산사람들이 함정 줄을 하나씩 풀어 냈다.'; }) },
      { ic: 'fast', title: '물러난다', chips: () => [{ t: '고참 1명 승급 가능', c: 'g' }], win: end((a) => { readyOne(a); return '앞방의 무기만 챙겨 나왔다.'; }) },
    ] },
  } },
  whitePass: { start: 'rocks', scenes: {
    rocks: { line: '낙석이 옛길을 막고 있다', text: '돌 더미 아래로 부서진 수레 바퀴가 보인다. 누군가 깔려 있다.', choices: [
      { ic: 'escort', title: '짐을 지고 강행한다', chips: (a) => [xpChip(a, 25), { t: '30%: 병사 부상', c: 'r' }], odds: () => 0.7,
        win: end((a) => { xpAll(a, 25); return '숨을 헐떡이며 고개를 넘었다.'; }), lose: end((a) => { xpAll(a, 25); hurt(a); return '고개는 넘었지만 미끄러진 이가 있었다.'; }) },
      { ic: 'fast', title: '돌아간다', chips: (a) => [{ t: `금 +${goldOf(a, 20)}`, c: 'g' }], win: end((a) => { gainGold(a, 20); return '돌아가는 길에 버려진 짐 꾸러미를 주웠다.'; }) },
      { ic: 'take', title: '깔린 이를 구한다', chips: () => [{ t: '다음 장면', c: 'n' }], win: { fx: () => '돌을 치우자 다리가 깔린 상인이 신음한다. 위쪽 바위가 흔들린다.', next: 'cart' } },
      { ic: 'escort', title: '산사람의 지름길로 간다', need: { label: '산악 출신 병사 2명 이상', ok: (a) => count(a, ofPeople('mountain')) >= 2 },
        chips: (a) => [xpChip(a, 25), { t: '부상 없음', c: 'g' }], win: end((a) => { xpAll(a, 25); return '산사람들이 염소 길을 찾아 모두를 이끌었다.'; }) },
    ] },
    cart: { line: '깔린 상인', text: '빼내려면 위쪽 바위가 무너질 위험을 감수해야 한다.', choices: [
      { ic: 'escort', title: '서둘러 끌어낸다', chips: () => [{ t: '60%: 무사 · 뒷날 사례', c: 'g' }, { t: '40%: 병사 부상 · 뒷날 사례', c: 'r' }], odds: () => 0.6,
        win: end((a) => { flag(a, 'passMerchant'); later(); return '바위가 무너지기 직전에 상인을 끌어냈다.'; }), lose: end((a) => { hurt(a); flag(a, 'passMerchant'); later(); return '상인은 구했지만 떨어진 돌에 한 명이 다쳤다.'; }) },
      { ic: 'sell', title: '짐만 챙기고 떠난다', chips: (a) => [{ t: `금 +${goldOf(a, 50)}`, c: 'g' }],
        win: end((a) => { gainGold(a, 50); return '신음하는 상인을 두고 짐만 챙겼다. 누군가는 그게 편했다.'; }) },
    ] },
  } },
  greyKnights: { start: 'cave', scenes: {
    cave: { line: '무너진 탑의 종사들', text: '회색 탑이 망자에게 무너진 밤, 살아 나온 종사들이 해안 동굴에 숨어 있다. 백작은 잃었지만 문장 방패는 아직 들고 있다.', choices: [
      { slots: 1, ic: 'recruit', title: '한 명을 영입한다', gold: hirePrice('greyKnights'), chips: (a) => [{ t: `금 -${eventHirePrice(a, 'greyKnights')}`, c: 'r' }, { t: '회색 탑 종사 1명', c: 'g' }],
        win: end((a) => { pay(a, eventHirePrice(a, 'greyKnights')); hire(a, 'greyRetainer'); return '장검을 찬 종사가 문장 방패를 메고 따라나섰다.'; }) },
      { ic: 'food', title: '식량을 나눈다', chips: (a) => [xpChip(a, 12), { t: '뒷날 하나가 따라올지도', c: 'n' }], win: end((a) => { xpAll(a, 12); flag(a, 'fedGreyKnights'); later(); return '종사들이 말없이 빵을 나누고, 우리 깃발을 오래 바라보았다.'; }) },
      { ic: 'escort', title: '무너진 탑을 되찾는다', chips: fightChips('greyKeep'), win: fight('greyKeep', '종사들과 함께 망자가 들어찬 회색 탑으로 향한다.') },
    ] },
  } },
  whiteDeserters: { start: 'road', scenes: {
    road: { line: '빼앗긴 성에서 탈출한 종사들', text: '은고개 가문의 종사들이 먹을 것과 일자리를 구한다. 성을 되찾을 사람을 기다린다고도 한다.', choices: [
      { slots: 1, ic: 'recruit', title: '한 명을 영입한다', gold: hirePrice('whiteDeserters'), chips: (a) => [{ t: `금 -${eventHirePrice(a, 'whiteDeserters')}`, c: 'r' }, { t: '은고개 종사 1명', c: 'g' }],
        win: end((a) => { pay(a, eventHirePrice(a, 'whiteDeserters')); hire(a, 'alpineRetainer'); return '큰 방패를 멘 쇠뇌 종사가 따라나섰다.'; }) },
      { ic: 'food', title: '식량을 나눈다', chips: (a) => [xpChip(a, 15), { t: '뒷날 하나가 따라올지도', c: 'n' }], win: end((a) => { xpAll(a, 15); flag(a, 'fedDeserters'); later(); return '종사들이 빵을 나누며 우리 깃발을 오래 바라보았다.'; }) },
      { ic: 'escort', title: '성을 되찾아 준다', chips: fightChips('castle'), win: fight('castle', '종사들과 함께 빼앗긴 성으로 진군한다.') },
    ] },
  } },
  whiteSmith: { start: 'forge', scenes: {
    forge: { line: '대장장이가 부서진 장비를 살핀다', text: forgeText, choices: [
      { ic: 'take', title: '장비를 정비한다', chips: () => [{ t: '고참 1명 승급 가능', c: 'g' }], win: end((a) => { readyOne(a); return '날을 세우고 끈을 갈았다.'; }) },
      { ic: 'sell', title: '고철을 판다', chips: (a) => [{ t: `금 +${goldOf(a, 45)}`, c: 'g' }], win: end((a) => { gainGold(a, 45); return '대장장이가 고철을 저울에 달았다.'; }) },
      { ic: 'relic', title: '장비를 주문한다', gold: 60, chips: () => [{ t: '금 -60', c: 'r' }, { t: '담금질 방식 선택', c: 'n' }],
        win: { fx: (a, p) => { p.forgePair = forgePair(a, p); pay(a, 60); return '대장장이가 풀무질을 시작한다.'; }, next: 'quench' } },
    ] },
    quench: { line: '담금질', text: forgeText, choices: [
      { ic: 'loot', title: '단번에 식힌다', chips: (a, p) => [{ t: `50%: ${EQUIPMENT[forgePair(a, p)[1]].name}`, c: 'g' }, { t: '50%: 파손 · 1명 부상', c: 'r' }], odds: () => 0.5,
        win: end((a, p) => { storeGear(a, forgePair(a, p)[1]); return '쨍 하는 소리와 함께 강철이 푸르게 빛났다.'; }),
        lose: end((a) => { hurt(a); return '강철이 갈라져 파편이 튀었다.'; }) },
      { ic: 'pray', title: '천천히 식힌다', chips: (a, p) => [{ t: `${EQUIPMENT[forgePair(a, p)[0]].name} 확정`, c: 'g' }],
        win: end((a, p) => { storeGear(a, forgePair(a, p)[0]); return '단단한 장비가 완성됐다.'; }) },
    ] },
  } },
  lionManor: { start: 'hall', scenes: {
    hall: { line: '왕가에 땅을 빼앗긴 기사의 집', text: '무너진 지붕 아래 잠긴 지하실 문과 땅문서 상자가 보인다.', choices: [
      { ic: 'loot', title: '지하실로 내려간다', chips: () => [{ t: '다음 장면', c: 'n' }], win: { fx: () => '계단 아래 포도주 통과 쇠 궤짝이 있다. 천장이 위태롭다.', next: 'cellar' } },
      { ic: 'pray', title: '마구간에서 쉰다', chips: () => [{ t: '부상자 모두 회복', c: 'g' }], win: end((a) => { healAll(a); return '마른 짚 위에서 하룻밤을 푹 잤다.'; }) },
      { ic: 'take', title: '땅문서를 챙긴다', chips: () => [{ t: '뒷날 되팔 수 있음', c: 'n' }], win: end((a) => { flag(a, 'manorDeed'); later(); return '문서를 기름종이에 싸서 넣었다.'; }) },
    ] },
    cellar: { line: '지하실', text: '쇠 궤짝은 무겁고, 천장에서 흙이 떨어진다.', choices: [
      { ic: 'loot', title: '궤짝을 끌어낸다', chips: () => [{ t: '60%: 유물 1개', c: 'b' }, { t: '40%: 병사 부상', c: 'r' }], odds: () => 0.6,
        win: end((a, p) => { relic(a, p); return '궤짝 속에 기사의 가보가 들어 있었다.'; }), lose: end((a) => { hurt(a); gainGold(a, 20); return '천장이 무너졌다. 궤짝 대신 동전 몇 닢만 건졌다.'; }) },
      { ic: 'sell', title: '포도주만 챙긴다', chips: (a) => [{ t: `금 +${goldOf(a, 35)}`, c: 'g' }], win: end((a) => { gainGold(a, 35); return '오래된 포도주가 제값을 받았다.'; }) },
    ] },
  } },
  lionLevy: { start: 'road', scenes: {
    road: { line: '기사들이 장정을 묶어 끌고 간다', text: '징발관의 호위는 많지 않다. 묶인 장정들이 우리를 본다.', choices: [
      { ic: 'escort', title: '호위를 덮친다', chips: fightChips('levy'), win: fight('levy', '부대가 징발관의 호위를 향해 달려든다.') },
      { slots: 2, ic: 'take', title: '밤에 몰래 밧줄을 끊는다', chips: () => [{ t: '55%: 병사 2명 합류', c: 'g' }, { t: '45%: 1명 합류 · 병사 부상', c: 'r' }], odds: () => 0.55,
        win: end((a) => { recruit(a, 2); return '보초가 조는 사이 장정 둘을 빼냈다.'; }), lose: end((a) => { recruit(a, 1); hurt(a); return '보초에게 들켰다. 한 명만 겨우 데려왔다.'; }) },
      { ic: 'food', title: '식량을 나눈다', chips: (a) => [xpChip(a, 15)], win: end((a) => { xpAll(a, 15); return '끌려가는 이들에게 빵을 던져 주었다.'; }) },
      { slots: 2, ic: 'escort', title: '위세로 징발관을 물러나게 한다', need: { label: '병사 10명 이상', ok: (a) => a.soldiers.length >= 10 },
        chips: () => [{ t: '병사 2명 합류', c: 'g' }, { t: '싸움 없음', c: 'g' }], win: end((a) => { recruit(a, 2); return '우리 대열을 본 징발관이 장정들을 놓고 물러났다.'; }) },
    ] },
  } },
  lionKnights: { start: 'bridge', scenes: {
    bridge: { line: '문장을 긁어 지운 기사들', text: '말도 땅도 잃었지만 폴액스는 남았다. 대장이 결투로 실력을 보이라 한다.', choices: [
      { slots: 1, ic: 'recruit', title: '한 명을 영입한다', gold: hirePrice('lionKnights'), chips: (a) => [{ t: `금 -${eventHirePrice(a, 'lionKnights')}`, c: 'r' }, { t: '잿빛 장원 종사 1명', c: 'g' }],
        win: end((a) => { pay(a, eventHirePrice(a, 'lionKnights')); hire(a, 'ashenRetainer'); return '기사 하나가 폴액스를 어깨에 메고 따라왔다.'; }) },
      { ic: 'food', title: '식량을 나눈다', chips: (a) => [xpChip(a, 15)], win: end((a) => { xpAll(a, 15); return '기사들이 고개 숙여 감사했다.'; }) },
      { slots: 1, duel: true, ic: 'escort', title: '결투를 받아들인다', chips: () => [{ t: '50%: 종사 무료 · 고참 경험치 +40', c: 'g' }, { t: '50%: 고참 부상', c: 'r' }], odds: () => 0.5,
        win: end((a) => { const v = duelist(a); hire(a, 'ashenRetainer'); learn(v, 40); return '고참이 기사의 투구를 날렸다. 기사가 웃으며 무릎을 꿇었다.'; }),
        lose: end((a) => { hurtDuelist(a); return '폴액스 자루가 고참의 갈비를 쳤다.'; }) },
      { slots: 1, replaces: 0, ic: 'pray', title: '검 장수가 기사도를 논한다', need: { label: '다치지 않은 검 장수', ok: (a) => heroOf(a, 'heroSword') },
        chips: () => [{ t: '종사 1명 무료', c: 'g' }], win: end((a) => { hire(a, 'ashenRetainer'); return '장수의 맹세를 들은 기사가 칼을 바쳤다.'; }) },
    ] },
  } },
  wolfNomads: { start: 'tents', scenes: {
    tents: { line: '칸에게 등을 돌린 흰매 부족', text: '쫓기는 신세지만 활과 말은 남았다. 말 몇 필을 팔 생각도 있는 듯하다.', choices: [
      { slots: 1, ic: 'recruit', title: '한 명을 영입한다', gold: hirePrice('wolfNomads'), chips: (a) => [{ t: `금 -${eventHirePrice(a, 'wolfNomads')}`, c: 'r' }, { t: '흰매 종사 1명', c: 'g' }],
        win: end((a) => { pay(a, eventHirePrice(a, 'wolfNomads')); hire(a, 'hawkRider'); return '기수 하나가 천막을 걷고 따라왔다.'; }) },
      { ic: 'food', title: '말젖술을 나눈다', chips: (a) => [xpChip(a, 15), { t: '뒷날 하나가 따라올지도', c: 'n' }], win: end((a) => { xpAll(a, 15); flag(a, 'nomadFriends'); later(); return '밤새 노래를 불렀다. 젊은 기수 하나가 우리 깃발을 오래 보았다.'; }) },
      { ic: 'sell', title: '날랜 말을 산다', gold: 40, chips: () => [{ t: '금 -40', c: 'r' }, { t: '병사 1명 경험치 +40', c: 'g' }], win: end((a) => { pay(a, 40); learn(anyone(a), 40); return '초원의 말이 병사 하나를 태웠다.'; }) },
      { slots: 1, replaces: 0, ic: 'escort', title: '활 시합을 연다', need: { label: '다치지 않은 활 장수', ok: (a) => heroOf(a, 'heroBow') }, chips: (a) => [{ t: '흰매 종사 1명 무료', c: 'g' }, xpChip(a, 10)],
        win: end((a) => { hire(a, 'hawkRider'); xpAll(a, 10); return '장수의 화살이 매를 떨어뜨리자 기수들이 환호했다.'; }) },
    ] },
  } },
  wolfCaravan: { start: 'carts', scenes: {
    carts: { line: '불탄 수레 사이에 숨은 상인들', text: '칸국 기병이 아직 근처를 맴돈다. 살아남은 상인이 남은 짐을 내민다.', choices: [
      { ic: 'escort', title: '상인들을 호위한다', chips: fightChips('caravan'), win: fight('caravan', '돌아온 기병들 앞을 부대가 막아선다.') },
      { ic: 'relic', title: '남은 짐을 받는다', chips: () => [{ t: '유물 1개', c: 'b' }], win: end((a, p) => { relic(a, p); return '상인이 떨리는 손으로 상자를 건넸다.'; }) },
      { ic: 'take', title: '수레를 고쳐 준다', chips: () => [{ t: '다음 장면', c: 'n' }], win: { fx: () => '바퀴를 갈아 끼우자 상인이 목소리를 낮춘다.', next: 'secret' } },
    ] },
    secret: { line: '상인의 귓속말', text: '"우물가에 짐을 묻어 두었소. 지금 금을 드릴 수도 있고, 그 자리를 알려 드릴 수도 있소."', choices: [
      { ic: 'sell', title: '지금 금을 받는다', chips: (a) => [{ t: `금 +${goldOf(a, 45)}`, c: 'g' }], win: end((a) => { gainGold(a, 45); return '상인이 허리춤의 돈주머니를 풀었다.'; }) },
      { ic: 'take', title: '자리를 듣는다', chips: (a) => [{ t: `몇 걸음 뒤 금 +${goldOf(a, 90)}`, c: 'n' }], win: end((a) => { flag(a, 'caravanMap'); later(); return '상인이 그린 지도를 품에 넣었다.'; }) },
    ] },
  } },
  wolfHorses: { start: 'water', scenes: {
    water: { line: '주인 없는 말 떼가 물가에 모였다', text: '길들이면 쓸모가 있겠지만 발길질이 거칠다.', choices: [
      { ic: 'escort', title: '길들인다', chips: (a) => [{ t: `65%: 병사 1명 경험치 +40 · 전원 +${meetingXp(a, 25)}`, c: 'g' }, { t: `35%: 병사 부상 · 전원 +${meetingXp(a, 10)}`, c: 'r' }], odds: () => 0.65,
        win: end((a) => { xpAll(a, 25); learn(anyone(a), 40); return '날뛰던 말이 마침내 고개를 숙였다.'; }), lose: end((a) => { xpAll(a, 10); hurt(a); return '말발굽에 한 명이 나가떨어졌다.'; }) },
      { ic: 'sell', title: '몰아다 판다', chips: (a) => [{ t: `금 +${goldOf(a, 40)}`, c: 'g' }], win: end((a) => { gainGold(a, 40); return '근처 마을에 말을 넘겼다.'; }) },
      { ic: 'escort', title: '기병들이 몰아온다', need: { label: '기병 2명 이상', ok: (a) => riders(a) >= 2 }, chips: (a) => [{ t: `금 +${goldOf(a, 70)}`, c: 'g' }, xpChip(a, 10)],
        win: end((a) => { gainGold(a, 70); xpAll(a, 10); return '기병들이 말 떼를 한 번에 몰아 우리에 넣었다.'; }) },
    ] },
  } },
  siegePrep: { start: 'camp', scenes: {
    camp: { line: '공병들이 공성 장비를 손본다', text: '성벽 공성전 전에 한 가지만 준비할 시간이 있다.', choices: [
      { ic: 'take', title: '충차를 보강한다', chips: () => [{ t: '충차 승무원 +1 · 성문 수리 절반', c: 'g' }], win: end((a) => { a.route.ch4 = { ...a.route.ch4, prep: 0 }; put({ k: 'none', what: '공성전 충차 강화' }); return '공병들이 충차 지붕에 생가죽을 덧댔다.'; }) },
      { ic: 'fast', title: '망루를 정찰한다', chips: () => [{ t: '큰 쇠뇌 사격 간격 +60%', c: 'g' }], win: end((a) => { a.route.ch4 = { ...a.route.ch4, prep: 1 }; put({ k: 'none', what: '공성전 망루 사격 약화' }); return '정찰대가 망루의 쇠뇌 줄을 몰래 끊어 놓았다.'; }) },
      { ic: 'escort', title: '밤새 둘 다 서두른다', chips: () => [{ t: '40%: 둘 중 하나 + 병사 경험치', c: 'g' }, { t: '60%: 정찰만 · 병사 부상', c: 'r' }], odds: () => 0.4,
        win: end((a) => { a.route.ch4 = { ...a.route.ch4, prep: 0 }; xpAll(a, 20); put({ k: 'none', what: '공성전 충차 강화' }); return '새벽까지 손을 놀려 충차를 끝냈다. 병사들도 많이 배웠다.'; }),
        lose: end((a) => { a.route.ch4 = { ...a.route.ch4, prep: 1 }; hurt(a); put({ k: 'none', what: '공성전 망루 사격 약화' }); return '충차는 못 끝냈고 지친 병사 하나가 다쳤다.'; }) },
    ] },
  } },
  royalSpy: { start: 'tent', scenes: {
    tent: { line: '왕궁 시종 하나가 몰래 찾아왔다', text: '금을 주면 왕궁 안의 사정을 알려 주겠다고 한다. 눈빛이 불안하다.', choices: [
      { ic: 'relic', title: '밀정을 고용한다', gold: 60, chips: () => [{ t: '금 -60', c: 'r' }, { t: '왕궁 정보', c: 'b' }], win: end((a) => { pay(a, 60); a.route.ch4 = { ...a.route.ch4, spy: true }; put({ k: 'none', what: '왕궁 정보 확보' }); return '시종이 왕궁 경비의 교대 시간을 털어놓았다.'; }) },
      { ic: 'fast', title: '돌려보낸다', chips: (a) => [xpChip(a, 15)], win: end((a) => { xpAll(a, 15); return '시종은 고개를 숙이고 어둠 속으로 사라졌다.'; }) },
      { ic: 'take', title: '몰래 뒤를 밟는다', chips: () => [{ t: '50%: 정보 무료', c: 'g' }, { t: '50%: 매복 · 전투', c: 'f' }], odds: () => 0.5,
        win: end((a) => { a.route.ch4 = { ...a.route.ch4, spy: true }; put({ k: 'none', what: '왕궁 정보 확보' }); return '시종이 만난 자들의 대화를 엿들었다.'; }), lose: fight('spy', '함정이었다! 왕궁 자객들이 뛰쳐나온다.') },
    ] },
  } },
  burnt: { start: 'smoke', scenes: {
    smoke: { line: '연기 속에 생존자가 모였다', text: '싸울 수 있는 자도 몇 있다. 침략자들의 발자국이 아직 선명하다.', choices: [
      { slots: 2, ic: 'recruit', title: '생존자를 거둔다', gold: 30, chips: () => [{ t: '금 -30', c: 'r' }, { t: '병사 2명 합류', c: 'g' }], win: end((a) => { pay(a, 30); recruit(a, 2); return '살아남은 장정 둘이 창을 들었다.'; }) },
      { ic: 'food', title: '식량을 나눈다', chips: (a) => [xpChip(a, 15), { t: '뒷날 보답이 있을지도', c: 'n' }], win: end((a) => { xpAll(a, 15); flag(a, 'fedVillage'); later(); return '아이들이 빵을 받아 들고 울었다.'; }) },
      { ic: 'escort', title: '침략자를 쫓는다', chips: fightChips('raiders'), win: fight('raiders', '발자국을 따라 침략자들의 야영지를 덮친다.') },
    ] },
  } },
  ice: { start: 'lake', scenes: {
    lake: { line: '얇은 얼음 위로 판자 길', text: '건너면 빠르나 얼음이 운다. 얼음 밑에 가라앉은 썰매가 비친다.', choices: [
      { ic: 'escort', title: '건넌다', chips: (a) => [xpChip(a, 25), { t: '30%: 병사 부상', c: 'r' }], odds: () => 0.7,
        win: end((a) => { xpAll(a, 25); return '얼음이 울었지만 모두 건넜다.'; }), lose: end((a) => { xpAll(a, 25); hurt(a); return '얼음이 갈라져 한 명이 빠졌다.'; }) },
      { ic: 'fast', title: '둘러간다', chips: (a) => [{ t: `금 +${goldOf(a, 20)}`, c: 'g' }], win: end((a) => { gainGold(a, 20); return '호숫가 오두막에서 마른 생선을 팔았다.'; }) },
      { ic: 'loot', title: '썰매를 건져 올린다', chips: () => [{ t: '50%: 유물 1개', c: 'b' }, { t: '50%: 병사 부상', c: 'r' }], odds: () => 0.5,
        win: end((a, p) => { relic(a, p); return '얼음을 깨고 썰매의 궤짝을 끌어올렸다.'; }), lose: end((a) => { hurt(a); return '궤짝을 끌다 얼음이 꺼졌다.'; }) },
      { ic: 'escort', title: '바다 사람답게 얼음을 읽는다', need: { label: '해안 출신 병사 2명 이상', ok: (a) => count(a, ofPeople('coast')) >= 2 },
        chips: (a) => [xpChip(a, 25), { t: '부상 없음', c: 'g' }], win: end((a) => { xpAll(a, 25); return '해안 사내들이 두꺼운 얼음만 골라 디뎠다.'; }) },
    ] },
  } },
  whalers: { start: 'shore', scenes: {
    shore: { line: '작살 든 사내들이 일을 찾는다', text: '바다에 익은 손이다. 먼바다에 고래가 떴다며 함께 나가자고도 한다.', choices: [
      { slots: 1, ic: 'recruit', title: '한 명을 고용한다', gold: hirePrice('whalers'), chips: (a) => [{ t: `금 -${eventHirePrice(a, 'whalers')}`, c: 'r' }, { t: '병사 1명 · 바로 승급 가능', c: 'g' }],
        win: end((a) => { pay(a, eventHirePrice(a, 'whalers')); const from = routePeoples(a.route).includes('coast') ? 'coast' : routePeoples(a.route)[0]; const k = ORIGINS[from].recruit; const s = hire(a, k); if (s && s.kind === k) s.xp = Math.max(s.xp, promoteXp(k)); return '작살잡이가 배에서 내려 우리 줄에 섰다.'; }) },
      { ic: 'sell', title: '고래기름을 사서 판다', chips: (a) => [{ t: `금 +${goldOf(a, 55)}`, c: 'g' }], win: end((a) => { gainGold(a, 55); return '기름통을 다음 마을에 넘겼다.'; }) },
      { ic: 'loot', title: '함께 고래를 잡으러 나간다', chips: (a) => [{ t: `55%: 금 +${goldOf(a, 120)}`, c: 'g' }, { t: '45%: 병사 부상 · 금 소량', c: 'r' }], odds: () => 0.55,
        win: end((a) => { gainGold(a, 120); xpAll(a, 10); return '작살이 꽂히고 고래가 지쳐 떠올랐다. 마을이 잔치를 벌였다.'; }), lose: end((a) => { hurt(a); gainGold(a, 25); return '꼬리에 배가 뒤집혔다. 건진 것은 기름 몇 통뿐.'; }) },
    ] },
  } },
  abbey: { start: 'door', scenes: {
    door: { line: '문이 부서지고 다친 이들이 누웠다', text: '수도사 하나가 홀로 돌본다. 제단의 성물은 아직 남아 있다.', choices: [
      { ic: 'pray', title: '다친 이들을 돌본다', chips: () => [{ t: '부상자 모두 회복', c: 'g' }, { t: '장수 출전 기록 +1', c: 'g' }], win: end((a) => { healAll(a); merit(a, 1); return '수도사와 함께 밤새 붕대를 갈았다.'; }) },
      { ic: 'loot', title: '성물을 챙긴다', chips: () => [{ t: '유물 1개', c: 'b' }, { t: '50%: 병사 1명 부상', c: 'r' }], odds: () => 0.5,
        win: end((a, p) => { relic(a, p); return '수도사는 말없이 등을 돌렸다.'; }), lose: end((a, p) => { relic(a, p); hurt(a); return '성물을 집는 순간 수도사가 저주를 읊조렸다.'; }) },
      { ic: 'take', title: '약탈자의 행방을 묻는다', chips: () => [{ t: '다음 장면', c: 'n' }], win: { fx: () => '수도사가 북쪽 해안의 불빛을 가리킨다. 그들이 아직 거기 있다.', next: 'trail' } },
    ] },
    trail: { line: '약탈자의 불빛', text: '빼앗긴 성물과 은그릇이 그들 손에 있다.', choices: [
      { ic: 'escort', title: '약탈자를 친다', chips: fightChips('abbey'), win: fight('abbey', '부대가 해안의 약탈자 야영지를 덮친다.') },
      { ic: 'pray', title: '수도사와 함께 기도한다', chips: () => [{ t: '장수 출전 기록 +2', c: 'g' }, { t: '뒷날 축복이 있을지도', c: 'n' }], win: end((a) => { merit(a, 2); flag(a, 'monkBlessing'); later(); return '복수 대신 기도를 택했다. 수도사가 우리를 축복했다.'; }) },
    ] },
  } },
  storm: { start: 'cave', scenes: {
    cave: { line: '바위굴에 몸을 피했다', text: '눈보라가 밤새 그칠 기미가 없다. 굴 안쪽에서 짐승 냄새가 난다.', choices: [
      { ic: 'pray', title: '쉰다', chips: () => [{ t: '부상자 모두 회복', c: 'g' }], win: end((a) => { healAll(a); return '불을 지피고 몸을 녹였다.'; }) },
      { ic: 'fast', title: '강행군한다', chips: (a) => [{ t: `금 +${goldOf(a, 40)}`, c: 'g' }, { t: '50%: 병사 부상', c: 'r' }], odds: () => 0.5,
        win: end((a) => { gainGold(a, 40); return '눈보라를 뚫고 먼저 마을에 닿아 짐삯을 받았다.'; }), lose: end((a) => { gainGold(a, 40); hurt(a); return '마을에는 닿았지만 동상 입은 이가 생겼다.'; }) },
      { ic: 'loot', title: '굴 안쪽을 살핀다', chips: () => [{ t: '다음 장면', c: 'n' }], win: { fx: () => '어둠 속에서 큰 곰이 몸을 일으킨다. 그 뒤로 누군가의 짐 꾸러미가 보인다.', next: 'bear' } },
    ] },
    bear: { line: '굴의 주인', text: '곰은 아직 반쯤 잠들어 있다.', choices: [
      { ic: 'escort', title: '곰을 사냥한다', chips: (a) => [{ t: `55%: 금 +${goldOf(a, 50)} · 경험치 +${meetingXp(a, 20)}`, c: 'g' }, { t: '45%: 병사 부상', c: 'r' }], odds: () => 0.55,
        win: end((a) => { gainGold(a, 50); xpAll(a, 20); return '곰 가죽과 짐 꾸러미를 챙겼다.'; }), lose: end((a) => { xpAll(a, 10); hurt(a); return '곰은 쓰러뜨렸지만 앞발에 한 명이 크게 다쳤다.'; }) },
      { ic: 'fast', title: '조용히 물러난다', chips: () => [{ t: '부상자 모두 회복', c: 'g' }], win: end((a) => { healAll(a); return '입구 쪽에서 숨죽여 밤을 보냈다.'; }) },
    ] },
  } },
  merchant: { start: 'stall', scenes: {
    stall: { line: '노점에 귀한 물건이 놓여 있다', text: '"먼 길을 오셨군. 값은 흥정해도 좋소."', choices: [
      { ic: 'relic', art: (a, p) => ware(a, p, 0), title: (a, p) => (ware(a, p, 0) ? `${RELICS[ware(a, p, 0)!].name}을 산다` : '물건 없음'), gold: (a, p) => (ware(a, p, 0) ? priceFor(a, ware(a, p, 0)!) : 0),
        chips: (a, p) => relicChips(a, p, 0, ware(a, p, 0) ? priceFor(a, ware(a, p, 0)!) : undefined), win: end((a, p) => { buyWare(a, p, 0, priceFor(a, ware(a, p, 0)!)); return '상인이 물건을 천에 싸서 건넸다.'; }) },
      { ic: 'relic', art: (a, p) => ware(a, p, 1), title: (a, p) => (ware(a, p, 1) ? `${RELICS[ware(a, p, 1)!].name}을 산다` : '물건 없음'), gold: (a, p) => (ware(a, p, 1) ? priceFor(a, ware(a, p, 1)!) : 0),
        chips: (a, p) => relicChips(a, p, 1, ware(a, p, 1) ? priceFor(a, ware(a, p, 1)!) : undefined), win: end((a, p) => { buyWare(a, p, 1, priceFor(a, ware(a, p, 1)!)); return '상인이 물건을 천에 싸서 건넸다.'; }) },
      { ic: 'pouch', title: '첫 물건을 흥정한다', gold: (a, p) => (ware(a, p, 0) ? Math.round(priceFor(a, ware(a, p, 0)!) / 2) : 0),
        chips: () => [{ t: '50%: 반값에 산다', c: 'g' }, { t: '50%: 상인이 짐을 싼다', c: 'r' }], odds: () => 0.5,
        win: end((a, p) => { buyWare(a, p, 0, Math.round(priceFor(a, ware(a, p, 0)!) / 2)); return '상인이 혀를 차며 반값을 받아들였다.'; }), lose: end(() => { put({ k: 'none', what: '산 것 없음' }); return '"그런 값이면 안 팔겠소." 상인이 짐을 꾸렸다.'; }) },
    ] },
  } },
  ruins: { start: 'gate', scenes: {
    gate: { line: '무너진 성벽 안에 물건이 남아 있다', text: '버려진 진지. 무너진 망루 꼭대기에 깃발 상자가 매달려 있다.', choices: [
      { ic: 'relic', art: (a, p) => ware(a, p, 0), title: (a, p) => (ware(a, p, 0) ? `${RELICS[ware(a, p, 0)!].name}을 챙긴다` : '남은 유물 없음'), need: undefined,
        chips: (a, p) => relicChips(a, p, 0), win: end((a, p) => { buyWare(a, p, 0, 0); return '먼지를 털어 짐에 넣었다.'; }) },
      { ic: 'sell', title: '보급품을 처분한다', chips: (a) => [{ t: `금 +${goldOf(a, RELIC_DROP.ruinsGold)}`, c: 'g' }], win: end((a) => { gainGold(a, RELIC_DROP.ruinsGold); return '남은 보급품을 근처 마을에 넘겼다.'; }) },
      { ic: 'loot', title: '망루에 오른다', chips: () => [{ t: '60%: 유물 + 금', c: 'b' }, { t: '40%: 병사 부상', c: 'r' }], odds: () => 0.6,
        win: end((a, p) => { relic(a, p); gainGold(a, 30); return '흔들리는 망루 꼭대기에서 깃발 상자를 끌어내렸다.'; }), lose: end((a) => { hurt(a); return '썩은 사다리가 부러졌다.'; }) },
      { ic: 'escort', title: '진지에 숨은 도적을 쓸어낸다', chips: fightChips('outpost'), win: fight('outpost', '무너진 막사에서 도적들이 튀어나온다.') },
    ] },
  } },
  camp: { start: 'fire', scenes: {
    fire: { line: '불가에 모여 숨을 고른다', text: () => '집중 훈련은 승급에 가장 가까운 병사의 경험치를 필요한 만큼 채운다.', choices: [
      // 집중 훈련 (0.244): 전원 경험치 대신 승급에 가장 가까운 한 명을 바로 승급할 수 있게 (전원 경험치는 너무 셌다)
      { ic: 'promote', title: '집중 훈련', campTarget: drillPick, chips: a => trainingChips(a, drillPick(a), false),
        win: end((a) => {
          const d = drillPick(a)!;
          d.xp = promoteXp(d.kind);
          put({ k: 'none', what: `${rosterLabel(a, d)} 승급 준비 완료` });
          rest(a);
          return '집중 훈련을 마쳤다. 부대 편성에서 승급할 수 있다.';
        }) },
      { ic: 'sack', title: '주변 보급품 정리', chips: (a) => [{ t: `금 +${Math.round(CAMP.forageGold * (owns(a, 'marchMap') ? 1.5 : 1) * rewardMul(a.route.chapter))}`, c: 'g' }],
        win: end((a) => { const v = Math.round(CAMP.forageGold * (owns(a, 'marchMap') ? 1.5 : 1) * rewardMul(a.route.chapter)); a.gold += v; put({ k: 'gold', n: v }); rest(a); return '쓸 만한 것을 추려 짐을 꾸렸다.'; }) },
      // 간호 (0.244): 부상자 한 명은 반드시 완치 (나머지는 평소처럼 회복 확률)
      { ic: 'pray', title: '부상자를 밤새 간호한다', need: { label: '부상자', ok: anyHurt }, chips: (a) => { const u = nursePick(a); return u ? [{ t: `${'perks' in u ? u.name : soldierLabel(u)} 완치`, c: 'g' }] : []; },
        win: end((a) => { const u = nursePick(a); if (u) { recoverUnit(u, a); put({ k: 'heal', n: 1 }); } rest(a); return '불가에서 밤새 상처를 돌봤다.'; }) },
      { ic: 'take', title: '고참의 옛이야기', campTarget: campListener, chips: a => trainingChips(a, campListener(a), true),
        win: end((a) => {
          const listener = campListener(a)!;
          learn(listener, campLesson);
          rest(a);
          return `고참의 이야기를 들은 병사 · ${rosterLabel(a, listener)}`;
        }) },
    ] },
  } },
};
Object.assign(STORIES, MORE_STORIES);

// ---------- 지도에 보이는 뒷이야기: what is still coming, and from which step ----------
const ECHO_TITLES: Record<string, { title: string; bad?: true }> = {
  freedCaptive: { title: '풀어준 침략자의 귀환' }, fedRefugees: { title: '피난민의 보답' }, traderMap: { title: '상인의 보물 지도' },
  robbedTrader: { title: '상인선을 턴 소문', bad: true }, passMerchant: { title: '구해 준 상인의 사례' }, fedDeserters: { title: '패잔병의 합류' }, fedGreyKnights: { title: '회색 탑 종사의 합류' },
  manorDeed: { title: '땅문서 되팔기' }, nomadFriends: { title: '흰매 기수의 합류' }, caravanMap: { title: '우물가의 숨긴 짐' },
  fedVillage: { title: '어촌의 보답' }, monkBlessing: { title: '수도사의 축복' },
};
export interface Pending { id: string; title: string; bad: boolean; due: number; left: number }
/** The echoes still to come on this chapter's road: due from row `due` (they arrive at the first stop there that is no fight). */
export function storyPending(a: Army): Pending[] {
  return (a.storyFlags ?? []).filter((f) => !f.done && ECHOES[f.id] && f.chapter === a.route.chapter).map((f) => {
    const due = f.row + ECHOES[f.id].after, t = ECHO_TITLES[f.id] ?? { title: '뒷이야기' };
    return { id: f.id, title: t.title, bad: !!t.bad, due, left: Math.max(0, due - a.route.row) };
  });
}

// ======================================================================================================================
// 새 이벤트 25종 (events-2102에서 옮겨 와 이야기로 다시 씀). 그림 public/assets/ui/ev-<id>.webp 가 들어오면 길에 나온다.
// ======================================================================================================================
const gear = (a: Army) => {
  const id = rewardGear(a, 'event');
  if (id) storeGear(a, id);
  else gainGold(a, 40);
};
const storeGear = (a: Army, id: EquipmentId) => {
  const inv = a.equipmentInventory ??= {};
  inv[id] = (inv[id] ?? 0) + 1;
  put({ k: 'none', what: `장비: ${EQUIPMENT[id].name} (보관함)` });
};
const climbKind = (a: Army, k: UnitKind, steps: number) => { for (let i = 0; i < steps; i++) { const up = PROMOTIONS[k]; if (!up?.length) break; k = up[Math.floor(a.rand() * up.length)]; } return k; };
const hireUp = (a: Army, steps: number) => { if (!hasRoom(a)) return put({ k: 'none', what: '정원이 차서 합류하지 못함' }); const k = climbKind(a, peopleKind(a), steps); addRecruit(a, k); put({ k: 'recruit', kind: k }); };
const healOne = (a: Army) => { const s = [...a.soldiers, ...a.heroes].find((x) => x.hurt); if (!s) return put({ k: 'none', what: '다친 이 없음' }); s.hurt = false; put({ k: 'heal', n: 1 }); };
const fitHero = (a: Army) => a.heroes.find((h) => !h.hurt);
const hurtHero = (a: Army) => { const h = fitHero(a); if (!h) return hurt(a); h.hurt = true; (h as { wound?: unknown }).wound = rollWound(a.seed, h.id, a.island, 1); put({ k: 'hurt', kind: h.kind as UnitKind, what: `${h.name} 부상` }); };
const ranged = (s: Soldier) => !!UNITS[s.kind].ranged;
const xpSome = (a: Army, test: (s: Soldier) => boolean, n: number) => { const v = meetingXp(a, n); let c = 0; for (const s of a.soldiers) if (test(s)) { s.xp += v; c++; } put({ k: 'none', what: c ? `원거리 병사 ${c}명 경험치 +${v}` : '해당 병사 없음' }); };
/** 낡은 지도: the meetings of the next steps show what they are on the map */
const reveal = (a: Army, steps: number) => { let n = 0; for (let r = a.route.row + 1; r <= a.route.row + steps && r < a.route.rows.length; r++) for (const pl of a.route.rows[r]) if ((pl.type === 'event' || pl.ambush) && !pl.revealed) { pl.revealed = true; n++; } put({ k: 'none', what: n ? `앞길 사건 ${n}곳 정체 공개` : '앞길에 숨은 사건 없음' }); };
const desertOdds = (a: Army) => Math.min(0.85, 0.35 + 0.1 * count(a, (s) => s.xp >= 60));

Object.assign(STORY_WINS, {
  ambush: { chips: (a: Army) => [{ t: `금 +${goldOf(a, 120)}`, c: 'g' }], give: (a: Army) => gainGold(a, 120) },
  lantern: { chips: (a: Army) => [{ t: '유물 1개', c: 'b' }, { t: `금 +${goldOf(a, 40)}`, c: 'g' }], give: (a: Army, p: Place) => { relic(a, p); gainGold(a, 40); } },
  taxGuard: { chips: (a: Army) => [{ t: `금 +${goldOf(a, 90)}`, c: 'g' }, { t: '장비 1개', c: 'b' }], give: (a: Army) => { gainGold(a, 90); gear(a); } },
  tomb: { chips: (a: Army) => [{ t: '유물 1개', c: 'b' }, { t: `금 +${goldOf(a, 100)}`, c: 'g' }], give: (a: Army, p: Place) => { relic(a, p); gainGold(a, 100); } },
  slavers: { chips: () => [{ t: '병사 3명 합류', c: 'g' }], give: (a: Army) => { recruit(a, 3); } },
  oldField: { chips: (a: Army) => [{ t: '유물 1개', c: 'b' }, xpChip(a, 15)], give: (a: Army, p: Place) => { relic(a, p); xpAll(a, 15); } },
});
Object.assign(ECHOES, {
  cartDebt: { after: 2, line: '고쳐 준 짐수레의 상인이 약속한 사례금을 보내왔다.', give: (a: Army) => gainGold(a, 70) },
  plagueThanks: { after: 2, line: '역병 마을에서 살아난 이들이 장정 하나를 보내왔다.', give: (a: Army) => recruit(a, 1) },
  deserterTheft: { after: 1, line: '받아 준 탈영병이 밤중에 금주머니를 들고 사라졌다.', give: (a: Army) => { const v = Math.min(a.gold, 40); a.gold -= v; put({ k: 'gold', n: -v }); } },
  runeOath: { after: 1, line: '룬 비석의 맹세가 깨어났다. 맹세한 병사의 눈빛이 달라졌다.', give: (a: Army) => mark(veteran(a), 'bloodthirsty') },
  watchTower: { after: 2, line: '파수꾼이 일러 준 옛 보급고에서 물자를 찾았다.', give: (a: Army) => gainGold(a, 60) },
  oasisWell: { after: 2, line: '오아시스에서 길어 온 물을 비싼 값에 팔았다.', give: (a: Army) => gainGold(a, 55) },
});
const echoNames: Record<string, string> = { cartDebt: '짐수레 상인의 사례', plagueThanks: '역병 마을의 보답', deserterTheft: '탈영병의 손버릇', runeOath: '룬 맹세의 각성', watchTower: '파수꾼의 보급고', oasisWell: '오아시스 물 장사' };
Object.assign(ECHO_TITLES, Object.fromEntries(Object.entries(echoNames).map(([k, title]) => [k, k === 'deserterTheft' ? { title, bad: true } : { title }])));

const NEW_STORIES: Partial<Record<EventId, Story>> = {
  mercs: { start: 'camp', scenes: {
    camp: { line: '값만 맞으면 누구 편에도 서는 자들', text: '우두머리가 손가락 세 개를 펴 보인다. 뒤에 선 용병들은 하나같이 노련해 보인다.', choices: [
      { slots: 1, ic: 'recruit', title: '한 명을 고용한다', gold: 80, chips: () => [{ t: '금 -80', c: 'r' }, { t: '3티어 병사 1명', c: 'g' }], win: end((a) => { pay(a, 80); hireUp(a, 2); return '가장 흉터가 많은 자가 앞으로 나섰다.'; }) },
      { slots: 1, ic: 'pouch', title: '값을 깎는다', gold: 50, chips: () => [{ t: '금 -50', c: 'r' }, { t: '50%: 3티어 병사', c: 'g' }, { t: '50%: 2티어 병사', c: 'n' }], odds: () => 0.5,
        win: end((a) => { pay(a, 50); hireUp(a, 2); return '우두머리가 혀를 차며 손을 맞잡았다.'; }), lose: end((a) => { pay(a, 50); hireUp(a, 1); return '"그 값이면 이 녀석이나 데려가시오." 풋내기가 따라왔다.'; }) },
      { slots: 1, ic: 'escort', title: '우두머리와 팔씨름한다', chips: () => [{ t: '40%: 3티어 병사 무료', c: 'g' }, { t: '60%: 병사 1명 부상', c: 'r' }], odds: () => 0.4,
        win: end((a) => { hireUp(a, 2); return '우두머리의 손등이 탁자에 닿았다. 약속대로 한 명을 내주었다.'; }), lose: end((a) => { hurt(a); return '고참의 팔이 꺾였다. 용병들의 비웃음이 오래 남았다.'; }) },
      { ic: 'fast', title: '거절한다', chips: (a) => [xpChip(a, 5)], win: end((a) => { xpAll(a, 5); return '용병들은 어깨를 으쓱하고 떠났다.'; }) },
    ] },
  } },
  sellswords: { start: 'camp', scenes: {
    camp: { line: '금만 맞으면 두 번째 물결 때 달려가 주지', text: '길가 모닥불 앞에 동전과 칼을 그린 깃발이 꽂혀 있다. 흉터투성이 대장이 일어서서 다음 싸움에 쓸 칼을 판다. 부리는 건 우리 몫이 아니라고 못 박는다.', choices: [
      { ic: 'recruit', title: '계약한다', gold: MERCS.gold,
        chips: () => [{ t: `금 -${MERCS.gold}`, c: 'r' }, { t: `다음 전투 용병 ${MERCS.n}명`, c: 'g' }, { t: '적 2웨이브에 합류 · 조종 불가', c: 'n' }],
        win: end((a) => { pay(a, MERCS.gold); a.contract = mercCompany(a); put({ k: 'none', what: `계약 용병 ${MERCS.n}명 · 다음 전투 2웨이브에 합류` }); return '대장이 동전을 깨물어 보고는 고개를 끄덕였다. "두 번째 물결 때 보세."'; }) },
      { ic: 'pouch', title: '값을 깎는다', gold: MERCS.haggle, odds: () => MERCS.haggleOdds,
        chips: () => [{ t: `금 -${MERCS.haggle}`, c: 'r' }, { t: `${Math.round(MERCS.haggleOdds * 100)}%: 용병 ${MERCS.n}명`, c: 'g' }, { t: `${Math.round((1 - MERCS.haggleOdds) * 100)}%: 그냥 떠남`, c: 'r' }],
        win: end((a) => { pay(a, MERCS.haggle); a.contract = mercCompany(a); put({ k: 'none', what: `계약 용병 ${MERCS.n}명 · 다음 전투 2웨이브에 합류` }); return '대장이 혀를 차며 손을 맞잡았다. "싼 값엔 싼 칼이오."'; }),
        lose: end(() => { put({ k: 'none', what: '용병단이 떠났다' }); return '대장이 모닥불을 걷어차고 침을 뱉었다. 용병들은 깃발을 뽑아 들고 안개 속으로 사라졌다.'; }) },
      { ic: 'fast', title: '보낸다', chips: () => [{ t: '아무 일 없음', c: 'n' }], win: end(() => { put({ k: 'none', what: '용병단이 떠났다' }); return '용병들은 어깨를 으쓱하고 다음 손님을 찾아 떠났다.'; }) },
    ] },
  } },
  fieldHospital: { start: 'tent', scenes: {
    tent: { line: '약초 냄새 나는 천막에 의원이 있다', text: '돈을 내면 모두 돌봐 주겠단다. 일손이 모자라 보인다.', choices: [
      { ic: 'pray', title: '모두 치료받는다', gold: 40, chips: () => [{ t: '금 -40', c: 'r' }, { t: '부상자 모두 회복', c: 'g' }], win: end((a) => { pay(a, 40); healAll(a); return '의원이 밤새 붕대를 감았다.'; }) },
      { ic: 'take', title: '약초만 얻는다', chips: () => [{ t: '부상자 1명 회복', c: 'g' }], win: end((a) => { healOne(a); return '쓴 약초 한 줌으로 한 명을 돌봤다.'; }) },
      { ic: 'food', title: '일손을 거든다', chips: () => [{ t: '부상자 2명 회복', c: 'g' }], win: end((a) => { healOne(a); healOne(a); return '병사들이 거든 덕에 둘이나 자리에서 일어났다.'; }) },
    ] },
  } },
  duel: { start: 'field', scenes: {
    field: { line: '적 용사가 홀로 나와 칼끝을 겨눈다', text: '이기면 그가 가진 것을, 지면 이름을 잃는다.', choices: [
      { ic: 'escort', title: '장수가 결투에 나선다', need: { label: '다치지 않은 장수', ok: (a) => !!fitHero(a) }, chips: () => [{ t: '65%: 유물 + 금', c: 'g' }, { t: '35%: 장수 부상', c: 'r' }], odds: () => 0.65,
        win: end((a, p) => { relic(a, p); gainGold(a, 40); merit(a, 1); return '장수의 칼이 용사의 투구를 갈랐다.'; }), lose: end((a) => { hurtHero(a); return '용사의 칼끝이 장수의 옆구리를 스쳤다.'; }) },
      { duel: true, ic: 'escort', title: '고참이 대신 나선다', chips: () => [{ t: '40%: 금 + 고참 경험치 +40', c: 'g' }, { t: '60%: 고참 부상', c: 'r' }], odds: () => 0.4,
        win: end((a) => { const v = duelist(a); gainGold(a, 60); learn(v, 40); return '고참이 끝까지 물러서지 않았다.'; }), lose: end((a) => { hurtDuelist(a); return '고참이 무릎을 꿇었다. 용사는 침을 뱉고 돌아섰다.'; }) },
      { ic: 'fast', title: '무시한다', chips: (a) => [xpChip(a, 5)], win: end((a) => { xpAll(a, 5); return '용사의 조롱을 뒤로하고 길을 갔다.'; }) },
    ] },
  } },
  gamble: { start: 'table', scenes: {
    table: { line: '주사위 굴러가는 소리', text: '판돈만 걸면 누구든 앉을 수 있다. 딜러의 손놀림이 수상하다.', choices: [
      { ic: 'pouch', title: '판돈 50을 건다', gold: 50, chips: () => [{ t: '50%: 금 +100', c: 'g' }, { t: '50%: 금 -50', c: 'r' }], odds: () => 0.5,
        win: { fx: (a) => { gainGold(a, 50); return '주사위가 여섯을 보였다. 한 판 더?'; }, next: 'again' }, lose: end((a) => { pay(a, 50); return '판돈이 딜러 쪽으로 쓸려 갔다.'; }) },
      { ic: 'take', title: '속임수를 잡아낸다', need: { label: '3티어 병사 1명 이상', ok: (a) => count(a, (s) => (UNITS[s.kind].tier ?? 1) >= 3) >= 1 },
        chips: (a) => [{ t: `금 +${goldOf(a, 70)}`, c: 'g' }], win: end((a) => { gainGold(a, 70); return '소매 속 가짜 주사위를 끄집어냈다. 딜러가 판돈을 두고 달아났다.'; }) },
      { ic: 'fast', title: '구경만 한다', chips: (a) => [xpChip(a, 5)], win: end((a) => { xpAll(a, 5); return '구경꾼 틈에서 웃고 떠들었다.'; }) },
    ] },
    again: { line: '한 판 더', text: '딴 돈을 그대로 걸면 두 배다. 딜러가 웃는다.', choices: [
      { ic: 'pouch', title: '딴 돈을 다 건다', chips: () => [{ t: '40%: 금 +100 더', c: 'g' }, { t: '60%: 딴 돈을 잃는다', c: 'r' }], odds: () => 0.4,
        win: end((a) => { gainGold(a, 100); learn(anyone(a), 40); return '판이 뒤집혔다. 구경하던 병사 하나가 도박에 눈을 떴다.'; }), lose: end((a) => { pay(a, 50); return '마지막 주사위가 하나를 보였다.'; }) },
      { ic: 'fast', title: '일어선다', chips: () => [{ t: '딴 돈을 챙긴다', c: 'g' }], win: end(() => { put({ k: 'none', what: '딴 돈 지킴' }); return '"오늘은 여기까지." 딜러가 아쉬워했다.'; }) },
    ] },
  } },
  oldMap: { start: 'pack', scenes: {
    pack: { line: '빛바랜 지도에 붉은 표시가 남았다', text: '이 근방 길이 적혀 있다. 표시 하나는 근처 바위 밑을 가리킨다.', choices: [
      { ic: 'take', title: '지도를 읽는다', chips: () => [{ t: '앞길 3칸의 사건 정체 공개', c: 'g' }], win: end((a) => { reveal(a, 3); return '앞으로 마주칠 일들이 지도에 적혀 있었다.'; }) },
      { ic: 'sell', title: '지도를 판다', chips: (a) => [{ t: `금 +${goldOf(a, 30)}`, c: 'g' }], win: end((a) => { gainGold(a, 30); return '길잡이 하나가 지도를 사 갔다.'; }) },
      { ic: 'loot', title: '붉은 표시를 판다', chips: () => [{ t: '55%: 유물 1개', c: 'b' }, { t: '45%: 병사 부상', c: 'r' }], odds: () => 0.55,
        win: end((a, p) => { relic(a, p); return '바위 밑에서 기름종이에 싼 상자가 나왔다.'; }), lose: end((a) => { hurt(a); return '바위가 굴러 한 명의 발을 찧었다. 밑에는 아무것도 없었다.'; }) },
    ] },
  } },
  spring: { start: 'rock', scenes: {
    rock: { line: '차갑고 맑은 물이 솟는다', text: '병사들이 앞다퉈 물통을 채운다. 샘 바닥에 동전이 반짝인다.', choices: [
      { ic: 'pray', title: '쉬어 간다', chips: () => [{ t: '부상자 모두 회복', c: 'g' }], win: end((a) => { healAll(a); return '찬물에 상처를 씻고 푹 쉬었다.'; }) },
      { ic: 'sell', title: '물을 길어 판다', chips: (a) => [{ t: `금 +${goldOf(a, 25)}`, c: 'g' }], win: end((a) => { gainGold(a, 25); return '물통을 채워 다음 마을에 팔았다.'; }) },
      { ic: 'loot', title: '샘 바닥의 동전을 줍는다', chips: (a) => [{ t: `금 +${goldOf(a, 45)}`, c: 'g' }, { t: '50%: 병사 1명 부상', c: 'r' }], odds: () => 0.5,
        win: end((a) => { gainGold(a, 45); return '소원을 빌던 동전이 한 주먹이었다.'; }), lose: end((a) => { gainGold(a, 45); hurt(a); return '동전을 주운 병사의 얼굴이 어두워졌다. 남의 소원을 훔친 셈이다.'; }) },
    ] },
  } },
  hunt: { start: 'woods', scenes: {
    woods: { line: '짐승 발자국이 잔뜩 찍혀 있다', text: '사냥은 좋은 훈련이지만 다칠 수도 있다. 큰 멧돼지 발자국도 섞여 있다.', choices: [
      { ic: 'escort', title: '사냥한다', chips: (a) => [xpChip(a, 15), { t: '30%: 병사 부상', c: 'r' }], odds: () => 0.7,
        win: end((a) => { xpAll(a, 15); return '사슴 몇 마리를 잡아 배불리 먹었다.'; }), lose: end((a) => { xpAll(a, 15); hurt(a); return '덤불에서 튀어나온 멧돼지에 한 명이 받혔다.'; }) },
      { ic: 'sell', title: '덫을 놓아 고기를 판다', chips: (a) => [{ t: `금 +${goldOf(a, 35)}`, c: 'g' }], win: end((a) => { gainGold(a, 35); return '덫에 걸린 짐승을 손질해 팔았다.'; }) },
      { ic: 'escort', title: '궁수들이 멧돼지를 몬다', need: { label: '원거리 병사 3명 이상', ok: (a) => count(a, ranged) >= 3 }, chips: (a) => [xpChip(a, 20), { t: `금 +${goldOf(a, 30)}`, c: 'g' }],
        win: end((a) => { xpAll(a, 20); gainGold(a, 30); return '화살이 비처럼 쏟아졌다. 멧돼지 가죽이 제값을 받았다.'; }) },
    ] },
  } },
  deserter: { start: 'bush', scenes: {
    bush: { line: '군복을 벗어 던진 병사가 떨고 있다', text: '받아 주면 싸우겠다고 한다. 손버릇이 나쁘다는 소문도 있다.', choices: [
      { slots: 1, ic: 'recruit', title: '받아 준다', chips: (a) => [{ t: '1티어 병사 1명', c: 'g' }, { t: `${pct(1 - desertOdds(a))}: 뒷날 금을 훔쳐 달아남`, c: 'r' }], odds: (a) => desertOdds(a),
        win: end((a) => { recruit(a, 1); return '고참들의 눈초리에 탈영병이 고개를 숙였다.'; }), lose: end((a) => { recruit(a, 1); flag(a, 'deserterTheft'); later(); return '탈영병이 짐 꾸러미를 힐끔거렸다.'; }) },
      { ic: 'fast', title: '돌려보낸다', chips: () => [{ t: '장수 출전 기록 +1', c: 'g' }], win: end((a) => { merit(a, 1); return '장수가 탈영병에게 빵을 쥐여 주고 돌려보냈다.'; }) },
      { ic: 'take', title: '심문한다', chips: () => [{ t: '앞길 2칸의 사건 정체 공개', c: 'g' }], win: end((a) => { reveal(a, 2); return '탈영병이 아는 길과 숨은 것들을 털어놓았다.'; }) },
    ] },
  } },
  smith: { start: 'cart', scenes: {
    cart: { line: '수레에 모루를 싣고 다니는 장인', text: '쓸 만한 물건을 몇 개 만들어 두었다. 쇠만 있으면 더 만들 수 있다고 한다.', choices: [
      { ic: 'relic', title: '장비를 산다', gold: 40, chips: () => [{ t: '금 -40', c: 'r' }, { t: '장비 1개', c: 'b' }], win: end((a) => { pay(a, 40); gear(a); return '대장장이가 물건을 기름천에 싸 주었다.'; }) },
      { ic: 'sell', title: '고철을 판다', chips: (a) => [{ t: `금 +${goldOf(a, 30)}`, c: 'g' }], win: end((a) => { gainGold(a, 30); return '부서진 무기를 모루 옆에 내려놓았다.'; }) },
      { ic: 'take', title: '장비 손질을 맡긴다', chips: () => [{ t: '고참 경험치 +40', c: 'g' }], win: end((a) => { learn(veteran(a), 40); return '고참의 갑옷 이음매가 새로 조여졌다.'; }) },
    ] },
  } },
  oldField: { start: 'grass', scenes: {
    grass: { line: '녹슨 칼과 뼈가 풀숲에 흩어져 있다', text: '쓸 만한 것이 묻혀 있을지 모른다. 해가 지면 이상한 소리가 난다고 한다.', choices: [
      { ic: 'loot', title: '뒤진다', chips: () => [{ t: '60%: 유물 1개', c: 'b' }, { t: '40%: 병사 부상', c: 'r' }], odds: () => 0.6,
        win: end((a, p) => { relic(a, p); return '갑옷 더미 아래서 장군의 유품이 나왔다.'; }), lose: end((a) => { hurt(a); return '녹슨 창끝에 한 명이 찔렸다.'; }) },
      { ic: 'pray', title: '묻어 준다', chips: (a) => [xpChip(a, 15), { t: '병사 1명 경험치 +40', c: 'g' }], win: end((a) => { xpAll(a, 15); learn(anyone(a), 40); return '흙을 덮으며 병사들이 말이 없어졌다.'; }) },
      { ic: 'escort', title: '밤까지 기다린다', chips: fightChips('oldField'), win: fight('oldField', '해가 지자 뼈들이 일어섰다!') },
    ] },
  } },
  brokenCart: { start: 'road', scenes: {
    road: { line: '바퀴 빠진 수레 옆에서 상인이 한숨을 쉰다', text: '고쳐 주면 사례하겠단다. 짐칸에서 수상한 소리가 난다.', choices: [
      { ic: 'take', title: '고쳐 준다', chips: (a) => [{ t: `금 +${goldOf(a, 40)}`, c: 'g' }, { t: '40%: 병사 부상', c: 'r' }], odds: () => 0.6,
        win: end((a) => { gainGold(a, 40); return '바퀴를 끼우자 상인이 동전을 세어 주었다.'; }), lose: end((a) => { gainGold(a, 40); hurt(a); return '수레가 기울며 한 명의 손을 찧었다.'; }) },
      { ic: 'pouch', title: '외상으로 고쳐 준다', chips: (a) => [{ t: `2칸 뒤 금 +${goldOf(a, 70)}`, c: 'n' }], win: end((a) => { flag(a, 'cartDebt'); later(); return '"다음 마을에서 꼭 갚겠소." 상인이 이름을 적어 주었다.'; }) },
      { ic: 'loot', title: '짐칸을 연다', chips: () => [{ t: '다음 장면', c: 'n' }], win: { fx: () => '짐칸 안에 사슬에 묶인 소년이 있다. 상인의 얼굴이 하얗게 질린다.', next: 'cage' } },
    ] },
    cage: { line: '짐칸 속 소년', text: '상인은 노예를 몰래 나르고 있었다.', choices: [
      { slots: 1, ic: 'escort', title: '소년을 풀어 준다', chips: () => [{ t: '병사 1명 합류', c: 'g' }, { t: '장수 출전 기록 +1', c: 'g' }], win: end((a) => { recruit(a, 1); merit(a, 1); return '사슬을 끊자 소년이 창을 집어 들었다.'; }) },
      { ic: 'sell', title: '입막음 값을 받는다', chips: (a) => [{ t: `금 +${goldOf(a, 80)}`, c: 'g' }], win: end((a) => { gainGold(a, 80); return '상인이 금을 쥐여 주고 서둘러 떠났다.'; }) },
    ] },
  } },
  storyteller: { start: 'tavern', scenes: {
    tavern: { line: '이 땅의 우두머리 이야기를 안다는 노인', text: '술 한 잔이면 무엇이든 말해 준다. 노래도 한 곡 할 줄 안다.', choices: [
      { ic: 'pouch', title: '술을 사고 이야기를 듣는다', gold: 10, chips: (a) => [{ t: '금 -10', c: 'r' }, { t: '병사 1명 경험치 +40', c: 'g' }, xpChip(a, 10)], win: end((a) => { pay(a, 10); xpAll(a, 10); learn(anyone(a), 40); return '젊은 병사 하나가 옛 전투 이야기에 눈을 빛냈다.'; }) },
      { ic: 'food', title: '술만 마신다', chips: (a) => [xpChip(a, 10)], win: end((a) => { xpAll(a, 10); return '모처럼 웃음소리가 났다.'; }) },
      { ic: 'pray', title: '전쟁 노래를 청한다', chips: () => [{ t: '병사 1명 경험치 +40', c: 'g' }],
        win: end((a) => { learn(anyone(a), 40); return '피 끓는 노래에 병사 하나가 탁자를 걷어찼다.'; }) },
    ] },
  } },
  plague: { start: 'gate', scenes: {
    gate: { line: '문마다 흰 천이 걸려 있다', text: '약을 나눠 주면 소문이 퍼질 것이다. 하지만 병이 옮을 수도 있다.', choices: [
      { slots: 1, ic: 'pray', title: '약을 나눠 준다', gold: 30, chips: () => [{ t: '금 -30', c: 'r' }, { t: '병사 1명 합류', c: 'g' }], win: end((a) => { pay(a, 30); recruit(a, 1); return '병이 나은 젊은이 하나가 따라나섰다.'; }) },
      { ic: 'food', title: '직접 들어가 돌본다', chips: () => [{ t: '뒷날 장정 1명', c: 'n' }, { t: '50%: 병사 1명 부상', c: 'r' }], odds: () => 0.5,
        win: end((a) => { flag(a, 'plagueThanks'); later(); return '병사들이 마스크를 쓰고 집집마다 돌았다.'; }), lose: end((a) => { flag(a, 'plagueThanks'); later(); hurt(a); return '마을은 살았지만 병사 하나가 기침을 달고 나왔다.'; }) },
      { ic: 'fast', title: '피해 간다', chips: (a) => [{ t: `금 +${goldOf(a, 10)}`, c: 'g' }], win: end((a) => { gainGold(a, 10); return '멀찍이 돌아가다 버려진 동전을 주웠다.'; }) },
    ] },
  } },
  instructor: { start: 'yard', scenes: {
    yard: { line: '흉터투성이 노병이 장작을 팬다', text: '한 명쯤은 제대로 가르쳐 주겠단다. 다 같이 굴려 줄 수도 있다고.', choices: [
      { ic: 'promote', title: '한 명을 맡긴다', gold: 60, chips: () => [{ t: '금 -60', c: 'r' }, { t: '병사 1명 즉시 승급 가능', c: 'g' }], win: end((a) => { pay(a, 60); readyOne(a); return '노병이 한 명을 데려가 사흘 밤낮을 굴렸다.'; }) },
      { ic: 'escort', title: '모두 혹독하게 굴린다', chips: (a) => [xpChip(a, 25), { t: '35%: 병사 부상', c: 'r' }], odds: () => 0.65,
        win: end((a) => { xpAll(a, 25); return '쓰러질 때까지 뛰고 찔렀다.'; }), lose: end((a) => { xpAll(a, 25); hurt(a); return '훈련 중에 한 명이 쓰러졌다.'; }) },
      { ic: 'take', title: '조언만 듣는다', chips: (a) => [xpChip(a, 10)], win: end((a) => { xpAll(a, 10); return '"방패는 내리지 마라." 노병이 짧게 말했다.'; }) },
    ] },
  } },
  ambush: { start: 'bush', scenes: {
    bush: { line: '덤불 속에 적이 숨었던 자리가 있다', text: '아직 근처에서 쉬고 있을 것이다. 발자국이 계곡 쪽으로 이어진다.', choices: [
      { ic: 'escort', title: '역매복을 건다', chips: fightChips('ambush'), win: fight('ambush', '쉬고 있던 적의 진지를 덮친다!') },
      { ic: 'fast', title: '돌아간다', chips: (a) => [{ t: `금 +${goldOf(a, 15)}`, c: 'g' }], win: end((a) => { gainGold(a, 15); return '우회로에서 떨어진 짐을 주웠다.'; }) },
      { ic: 'take', title: '함정을 놓고 지나간다', chips: (a) => [xpChip(a, 10), { t: '병사 1명 경험치 +40', c: 'g' }], win: end((a) => { xpAll(a, 10); learn(anyone(a), 40); return '덤불마다 올무를 놓고 조용히 떠났다.'; }) },
    ] },
  } },
  tomb: { start: 'crypt', scenes: {
    crypt: { line: '쇠사슬로 감긴 석관이 놓여 있다', text: '봉인 아래서 무언가 긁는 소리가 난다.', choices: [
      { ic: 'pray', title: '봉인을 지킨다', chips: () => [{ t: '유물 1개', c: 'b' }], win: end((a, p) => { relic(a, p); return '봉인 앞에 놓인 공물을 거두었다. 긁는 소리가 잦아들었다.'; }) },
      { ic: 'loot', title: '파헤친다', chips: fightChips('tomb'), win: fight('tomb', '사슬이 끊어지자 석관 속 망자들이 일어선다!') },
      { ic: 'sell', title: '사슬만 떼어 판다', chips: (a) => [{ t: `금 +${goldOf(a, 35)}`, c: 'g' }, { t: '50%: 병사 1명 부상', c: 'r' }], odds: () => 0.5,
        win: end((a) => { gainGold(a, 35); return '쇠사슬은 좋은 값을 받았다.'; }), lose: end((a) => { gainGold(a, 35); hurt(a); return '석관 뚜껑이 미끄러져 사슬을 떼던 병사를 덮쳤다.'; }) },
    ] },
  } },
  lantern: { start: 'mist', scenes: {
    mist: { line: '안개 너머에서 등불 하나가 흔들린다', text: '누가 들고 있는지는 보이지 않는다.', choices: [
      { ic: 'escort', title: '따라간다', chips: () => [{ t: '50%: 숨겨진 보물', c: 'g' }, { t: '50%: 함정 · 전투', c: 'f' }], odds: () => 0.5,
        win: end((a, p) => { relic(a, p); return '등불이 멈춘 곳에 낡은 궤짝이 놓여 있었다.'; }), lose: fight('lantern', '등불이 꺼지고 사방에서 망자들이 다가온다!') },
      { ic: 'fast', title: '무시한다', chips: (a) => [xpChip(a, 5)], win: end((a) => { xpAll(a, 5); return '등불은 한참 따라오다 사라졌다.'; }) },
      { ic: 'take', title: '활로 등불을 쏜다', need: { label: '원거리 병사 2명 이상', ok: (a) => count(a, ranged) >= 2 }, chips: (a) => [{ t: `금 +${goldOf(a, 50)}`, c: 'g' }],
        win: end((a) => { gainGold(a, 50); return '등불이 떨어지며 도둑 하나가 비명을 질렀다. 훔친 돈주머니를 두고 달아났다.'; }) },
    ] },
  } },
  watchman: { start: 'tower', scenes: {
    tower: { line: '무너진 망루에 노병 하나가 남았다', text: '지킬 것이 사라졌으니 함께 가겠단다. 옛 보급고 위치도 안다고 한다.', choices: [
      { slots: 1, ic: 'recruit', title: '합류시킨다', chips: () => [{ t: '2티어 병사 1명', c: 'g' }], win: end((a) => { hireUp(a, 1); return '노병이 녹슨 창을 닦아 들었다.'; }) },
      { ic: 'sell', title: '보급품을 받는다', chips: (a) => [{ t: `금 +${goldOf(a, 40)}`, c: 'g' }], win: end((a) => { gainGold(a, 40); return '망루 창고의 마지막 보급품을 넘겨받았다.'; }) },
      { ic: 'take', title: '보급고 위치를 묻는다', chips: (a) => [{ t: `2칸 뒤 금 +${goldOf(a, 60)}`, c: 'n' }, xpChip(a, 5)], win: end((a) => { xpAll(a, 5); flag(a, 'watchTower'); later(); return '노병이 손가락으로 산등성이를 가리켰다.'; }) },
    ] },
  } },
  runestone: { start: 'stone', scenes: {
    stone: { line: '피로 새긴 룬이 희미하게 빛난다', text: '맹세하면 힘을 주지만 대가를 요구한다고 한다.', choices: [
      { ic: 'pray', title: '피로 맹세한다', chips: () => [{ t: '뒷날 고참 「피에 굶주림」', c: 'g' }, { t: '병사 1명 부상', c: 'r' }], win: end((a) => { hurt(a); flag(a, 'runeOath'); later(); return '손바닥을 그어 비석에 피를 바쳤다.'; }) },
      { ic: 'sell', title: '비석을 깬다', chips: (a) => [{ t: `금 +${goldOf(a, 50)}`, c: 'g' }, { t: '50%: 병사 1명 부상', c: 'r' }], odds: () => 0.5,
        win: end((a) => { gainGold(a, 50); return '비석 속에 은 조각이 박혀 있었다.'; }), lose: end((a) => { gainGold(a, 50); hurt(a); return '비석이 쪼개지는 순간 찬바람이 병사 하나를 스쳤다.'; }) },
      { ic: 'take', title: '북방 병사가 룬을 읽는다', need: { label: '해안 출신 병사 2명 이상', ok: (a) => count(a, ofPeople('coast')) >= 2 }, chips: (a) => [{ t: '병사 1명 경험치 +40', c: 'g' }, xpChip(a, 10)],
        win: end((a) => { learn(anyone(a), 40); xpAll(a, 10); return '룬은 쓰러지지 않는 자의 이름을 새기고 있었다.'; }) },
    ] },
  } },
  oasis: { start: 'palms', scenes: {
    palms: { line: '모래 언덕 사이에 야자수가 서 있다', text: '물도 그늘도 넉넉하다. 대상들이 물을 비싸게 산다.', choices: [
      { ic: 'pray', title: '쉰다', chips: () => [{ t: '부상자 모두 회복', c: 'g' }], win: end((a) => { healAll(a); return '그늘 아래서 이틀을 쉬었다.'; }) },
      { ic: 'sell', title: '물을 판다', chips: (a) => [{ t: `금 +${goldOf(a, 60)}`, c: 'g' }], win: end((a) => { gainGold(a, 60); return '지나던 대상이 물통을 몽땅 사 갔다.'; }) },
      { ic: 'take', title: '물을 길어 간다', chips: () => [{ t: '부상자 1명 회복', c: 'g' }, { t: '뒷날 물 장사', c: 'n' }], win: end((a) => { healOne(a); flag(a, 'oasisWell'); later(); return '가죽 부대마다 물을 가득 채웠다.'; }) },
    ] },
  } },
  sandstorm: { start: 'sky', scenes: {
    sky: { line: '하늘이 누렇게 물든다', text: '버틸 것인가, 돌아갈 것인가.', choices: [
      { ic: 'escort', title: '버틴다', chips: (a) => [xpChip(a, 20), { t: '40%: 병사 부상', c: 'r' }], odds: () => 0.6,
        win: end((a) => { xpAll(a, 20); return '모래에 눈을 감고 서로 등을 맞댔다.'; }), lose: end((a) => { xpAll(a, 20); hurt(a); return '날아온 돌에 한 명이 쓰러졌다.'; }) },
      { ic: 'fast', title: '우회한다', gold: 20, chips: () => [{ t: '금 -20', c: 'r' }], win: end((a) => { pay(a, 20); return '먼 길을 도느라 물과 식량이 들었다.'; }) },
      { ic: 'take', title: '사막 길잡이를 따른다', need: { label: '사막 출신 병사 2명 이상', ok: (a) => count(a, ofPeople('nomad')) >= 2 }, chips: (a) => [xpChip(a, 20), { t: '부상 없음', c: 'g' }],
        win: end((a) => { xpAll(a, 20); return '사막 사내들이 바위 그늘을 찾아 모두를 이끌었다.'; }) },
    ] },
  } },
  slavers: { start: 'chain', scenes: {
    chain: { line: '사슬에 묶인 사막 사람들이 끌려간다', text: '노예상은 값을 부른다. 호위는 몇 안 된다.', choices: [
      { ic: 'escort', title: '노예상을 친다', chips: fightChips('slavers'), win: fight('slavers', '부대가 노예상의 호위를 향해 달려든다.') },
      { slots: 2, ic: 'pouch', title: '몸값을 치르고 풀어 준다', gold: 70, chips: () => [{ t: '금 -70', c: 'r' }, { t: '병사 2명 합류', c: 'g' }],
        win: end((a) => { pay(a, 70); recruit(a, 2); return '사슬이 풀린 이들이 무릎을 꿇었다.'; }) },
      { ic: 'sell', title: '거래한다', chips: (a) => [{ t: `금 +${goldOf(a, 80)}`, c: 'g' }],
        win: end((a) => { gainGold(a, 80); return '노예상과 손을 잡았다. 사막 사람들의 눈길이 차가웠다.'; }) },
    ] },
  } },
  ironMine: { start: 'shaft', scenes: {
    shaft: { line: '갱도 입구에 광석 수레가 남았다', text: '대장간 도구도 그대로다. 갱도 안쪽은 어둡다.', choices: [
      { ic: 'relic', title: '장비를 만든다', chips: () => [{ t: '장비 1개', c: 'b' }], win: end((a) => { gear(a); return '버려진 화로에 불을 지폈다.'; }) },
      { ic: 'sell', title: '광석을 판다', chips: (a) => [{ t: `금 +${goldOf(a, 70)}`, c: 'g' }], win: end((a) => { gainGold(a, 70); return '광석 수레를 끌고 가 팔았다.'; }) },
      { ic: 'loot', title: '갱도 깊이 들어간다', chips: () => [{ t: '55%: 장비 2개', c: 'b' }, { t: '45%: 낙반 · 병사 부상', c: 'r' }], odds: () => 0.55,
        win: end((a) => { gear(a); gear(a); return '갱도 끝에 광부들이 숨겨 둔 물건이 있었다.'; }), lose: end((a) => { hurt(a); return '천장이 무너져 한 명이 깔렸다.'; }) },
    ] },
  } },
  taxman: { start: 'gate', scenes: {
    gate: { line: '징세관이 호위병을 거느리고 길을 막는다', text: '통행세를 내라고 한다.', choices: [
      { ic: 'pouch', title: '세금을 낸다', gold: 40, chips: () => [{ t: '금 -40', c: 'r' }], win: end((a) => { pay(a, 40); return '징세관이 장부에 이름을 적었다.'; }) },
      { ic: 'escort', title: '거부한다', chips: fightChips('taxGuard'), win: fight('taxGuard', '징세관이 호위병들에게 손짓한다.') },
      { ic: 'take', title: '뇌물을 쥐여 준다', gold: 15, chips: () => [{ t: '금 -15', c: 'r' }, { t: '60%: 그대로 통과', c: 'g' }, { t: '40%: 세금도 낸다', c: 'r' }], odds: () => 0.6,
        win: end((a) => { pay(a, 15); return '징세관이 슬쩍 눈을 감았다.'; }), lose: end((a) => { pay(a, 15); pay(a, 40); return '뇌물을 받고도 징세관은 세금을 챙겼다.'; }) },
    ] },
  } },
  boltNest: { start: 'post', scenes: {
    post: { line: '쇠뇌와 화살통이 진지에 남았다', text: '쓸 만한 것이 꽤 있다. 큰 쇠뇌는 아직 작동한다.', choices: [
      { ic: 'relic', title: '쇠뇌를 챙긴다', chips: () => [{ t: '유물 1개', c: 'b' }], win: end((a, p) => { relic(a, p); return '가장 성한 쇠뇌를 짐에 실었다.'; }) },
      { ic: 'take', title: '화살을 챙긴다', chips: (a) => [{ t: `원거리 병사 경험치 +${meetingXp(a, 20)}`, c: 'g' }], win: end((a) => { xpSome(a, ranged, 20); return '궁수들이 화살통을 가득 채우고 과녁을 쐈다.'; }) },
      { ic: 'sell', title: '큰 쇠뇌를 분해해 판다', chips: (a) => [{ t: `금 +${goldOf(a, 55)}`, c: 'g' }, { t: '30%: 병사 부상', c: 'r' }], odds: () => 0.7,
        win: end((a) => { gainGold(a, 55); return '쇠 부품이 좋은 값을 받았다.'; }), lose: end((a) => { gainGold(a, 55); hurt(a); return '시위가 튕겨 한 명이 다쳤다.'; }) },
    ] },
  } },
};
Object.assign(STORIES, NEW_STORIES);

// ---------- 1장 도적단·해적단 전용 사건 (그림 ev-<id>.webp 가 들어오면 길에 나온다) ----------
Object.assign(STORY_WINS, {
  crowToll: { chips: (a: Army) => [{ t: `금 +${goldOf(a, 80)}`, c: 'g' }, { t: '장비 1개', c: 'b' }], give: (a: Army) => { gainGold(a, 80); gear(a); } },
  galley: { chips: (a: Army) => [{ t: '병사 2명 합류', c: 'g' }, { t: `금 +${goldOf(a, 60)}`, c: 'g' }], give: (a: Army) => { recruit(a, 2); gainGold(a, 60); } },
});
Object.assign(ECHOES, {
  crowRevenge: { after: 1, line: '장물을 턴 걸 안 도적들이 밤중에 짐수레를 털어 갔다.', give: (a: Army) => { const v = Math.min(a.gold, 40); a.gold -= v; put({ k: 'gold', n: -v }); } },
  crowReturn: { after: 2, line: '장물을 돌려받은 마을에서 장정 하나가 창을 들고 찾아왔다.', give: (a: Army) => recruit(a, 1) },
  crowPath: { after: 2, line: '탈주자가 일러 준 비밀길 끝에서 도적단의 숨긴 돈궤를 찾았다.', give: (a: Army) => gainGold(a, 70) },
  tideMark: { after: 2, line: '다음 썰물에 표시해 둔 모래톱으로 돌아가 상자를 파냈다.', give: (a: Army) => gainGold(a, 80) },
});
Object.assign(STORY_WINS, {
  oakLodge: { chips: () => [{ t: '참나무 사냥터지기 2명 합류', c: 'g' }], give: (a: Army) => hire(a, 'oakWarden', 2) },
  beaconTower: { chips: () => [{ t: '등대 창병 2명 합류', c: 'g' }], give: (a: Army) => hire(a, 'beaconSpear', 2) },
});
Object.assign(ECHOES, {
  fedOakRangers: { after: 2, line: '빵을 나눠 준 사냥터지기 하나가 장궁을 메고 뒤따라왔다.', give: (a: Army) => hire(a, 'oakWarden') },
  fedBeaconKeepers: { after: 2, line: '식량을 나눠 준 등대 해병 하나가 창과 방패를 들고 뒤따라왔다.', give: (a: Army) => hire(a, 'beaconSpear') },
});
Object.assign(ECHO_TITLES, { fedOakRangers: { title: '사냥터지기의 합류' }, fedBeaconKeepers: { title: '등대 해병의 합류' } });
Object.assign(ECHO_TITLES, { crowRevenge: { title: '도적단의 보복', bad: true }, crowReturn: { title: '마을의 보답' }, crowPath: { title: '산채 비밀길' }, tideMark: { title: '표시해 둔 모래톱' } });
const ISLE_STORIES: Partial<Record<EventId, Story>> = {
  oakRangers: { start: 'woods', scenes: {
    woods: { line: '빼앗긴 사냥터의 사냥터지기들', text: '검은까마귀 도적단이 참나무 언덕을 차지한 뒤, 영주가의 사냥터지기들이 숲 언저리에 숨어 지낸다. 장궁만은 아직 손에 있다.', choices: [
      { slots: 1, ic: 'recruit', title: '한 명을 영입한다', gold: hirePrice('oakRangers'), chips: (a) => [{ t: `금 -${eventHirePrice(a, 'oakRangers')}`, c: 'r' }, { t: '참나무 사냥터지기 1명', c: 'g' }],
        win: end((a) => { pay(a, eventHirePrice(a, 'oakRangers')); hire(a, 'oakWarden'); return '장궁을 멘 사냥터지기가 말없이 대열 끝에 섰다.'; }) },
      { ic: 'food', title: '식량을 나눈다', chips: (a) => [xpChip(a, 12), { t: '뒷날 하나가 따라올지도', c: 'n' }], win: end((a) => { xpAll(a, 12); flag(a, 'fedOakRangers'); later(); return '사냥터지기들이 짐승 길을 알려 주고 숲으로 사라졌다.'; }) },
      { ic: 'escort', title: '사냥터 오두막을 되찾는다', chips: fightChips('oakLodge'), win: fight('oakLodge', '사냥터지기들과 함께 도적이 차지한 오두막으로 향한다.') },
    ] },
  } },
  beaconKeepers: { start: 'cape', scenes: {
    cape: { line: '꺼진 등대 아래의 해병들', text: '붉은돛 해적단이 곶의 등대 성을 빼앗은 뒤, 등대지기 가문의 해병들이 바위 틈에 모여 있다. 창과 방패는 아직 놓지 않았다.', choices: [
      { slots: 1, ic: 'recruit', title: '한 명을 영입한다', gold: hirePrice('beaconKeepers'), chips: (a) => [{ t: `금 -${eventHirePrice(a, 'beaconKeepers')}`, c: 'r' }, { t: '등대 창병 1명', c: 'g' }],
        win: end((a) => { pay(a, eventHirePrice(a, 'beaconKeepers')); hire(a, 'beaconSpear'); return '해병 하나가 원형 방패를 등에 메고 따라나섰다.'; }) },
      { ic: 'food', title: '식량을 나눈다', chips: (a) => [xpChip(a, 12), { t: '뒷날 하나가 따라올지도', c: 'n' }], win: end((a) => { xpAll(a, 12); flag(a, 'fedBeaconKeepers'); later(); return '해병들이 말린 생선을 받아 들고 고개를 숙였다.'; }) },
      { ic: 'escort', title: '등대를 되찾는다', chips: fightChips('beaconTower'), win: fight('beaconTower', '해병들과 함께 해적이 차지한 등대로 향한다.') },
    ] },
  } },
  crowToll: { start: 'logs', scenes: {
    logs: { line: '쓰러진 나무가 숲길을 막았다', text: '까마귀 깃을 꽂은 도적들이 나무 위에서 통행세를 부른다.', choices: [
      { ic: 'pouch', title: '통행세를 낸다', gold: 30, chips: () => [{ t: '금 -30', c: 'r' }], win: end((a) => { pay(a, 30); return '도적들이 낄낄대며 길을 비켰다.'; }) },
      { ic: 'escort', title: '거부한다', chips: fightChips('crowToll'), win: fight('crowToll', '나무 위에서 활시위 당기는 소리가 났다.') },
      { ic: 'take', title: '궁수들이 숲으로 돌아 뒤를 친다', need: { label: '원거리 병사 3명 이상', ok: (a) => count(a, ranged) >= 3 }, chips: (a) => [{ t: `금 +${goldOf(a, 50)}`, c: 'g' }, xpChip(a, 10)],
        win: end((a) => { gainGold(a, 50); xpAll(a, 10); return '뒤에서 날아든 화살에 도적들이 돈주머니를 버리고 달아났다.'; }) },
    ] },
  } },
  crowCache: { start: 'cave', scenes: {
    cave: { line: '덩굴 뒤에 약탈품이 쌓여 있다', text: '마을에서 빼앗은 곡식 자루와 은붙이다. 도적들이 곧 돌아올지도 모른다.', choices: [
      { ic: 'loot', title: '털어 간다', chips: () => [{ t: '유물 1개', c: 'b' }, { t: '뒷날 도적 보복: 금 -40', c: 'r' }], win: end((a, p) => { relic(a, p); flag(a, 'crowRevenge'); later(); return '쓸 만한 것만 골라 서둘러 동굴을 빠져나왔다.'; }) },
      { ic: 'pray', title: '마을에 돌려준다', chips: (a) => [xpChip(a, 10), { t: '뒷날 장정 1명 합류', c: 'n' }], win: end((a) => { xpAll(a, 10); flag(a, 'crowReturn'); later(); return '곡식 자루를 수레에 실어 불탄 마을로 돌려보냈다.'; }) },
      { ic: 'take', title: '함정을 살피며 꺼낸다', chips: (a) => [{ t: `60%: 금 +${goldOf(a, 70)}`, c: 'g' }, { t: '40%: 덫에 걸려 병사 부상', c: 'r' }], odds: () => 0.6,
        win: end((a) => { gainGold(a, 70); return '덫 줄을 끊고 은붙이를 꺼냈다. 도적들은 눈치채지 못했다.'; }), lose: end((a) => { gainGold(a, 30); hurt(a); return '바닥의 쇠덫이 한 명의 발목을 물었다.'; }) },
    ] },
  } },
  crowTurncoat: { start: 'fire', scenes: {
    fire: { line: '젊은 도적이 칼을 내려놓았다', text: '팔뚝의 까마귀 문신을 불로 지우려 한다. 산채로는 돌아갈 수 없다고 한다.', choices: [
      { slots: 1, ic: 'recruit', title: '받아 준다', chips: () => [{ t: '2티어 병사 1명', c: 'g' }], win: end((a) => { hireUp(a, 1); return '사내가 문신 위에 붕대를 감고 대열 끝에 섰다.'; }) },
      { ic: 'sell', title: '현상금을 받는다', chips: (a) => [{ t: `금 +${goldOf(a, 60)}`, c: 'g' }], win: end((a) => { gainGold(a, 60); return '마을 촌장이 현상금을 세어 건넸다.'; }) },
      { ic: 'take', title: '산채 비밀길을 듣는다', chips: (a) => [xpChip(a, 15), { t: `2칸 뒤 금 +${goldOf(a, 70)}`, c: 'n' }], win: end((a) => { xpAll(a, 15); flag(a, 'crowPath'); later(); return '사내가 모닥불 재 위에 산길을 그렸다.'; }) },
    ] },
  } },
  galleyRowers: { start: 'deck', scenes: {
    deck: { line: '노잡이들이 사슬에 묶여 있다', text: '붉은 돛 노예선이 포구에 닿았다. 갑판의 해적은 몇 되지 않는다.', choices: [
      { ic: 'escort', title: '배를 친다', chips: fightChips('galley'), win: fight('galley', '부대가 널빤지를 걸치고 갑판으로 뛰어오른다.') },
      { slots: 2, ic: 'pouch', title: '몸값을 치르고 풀어 준다', gold: 60, chips: () => [{ t: '금 -60', c: 'r' }, { t: '병사 2명 합류', c: 'g' }], win: end((a) => { pay(a, 60); recruit(a, 2); return '사슬이 풀린 노잡이들이 굳은 손으로 창을 받아 들었다.'; }) },
      { slots: 2, ic: 'take', title: '밤에 몰래 사슬을 끊는다', need: { label: '해안 출신 병사 2명 이상', ok: (a) => count(a, ofPeople('coast')) >= 2 }, chips: (a) => [{ t: '병사 2명 합류', c: 'g' }, xpChip(a, 10)],
        win: end((a) => { recruit(a, 2); xpAll(a, 10); return '헤엄쳐 간 해안 사내들이 쇠망치로 사슬을 끊었다.'; }) },
    ] },
  } },
  smugglers: { start: 'cove', scenes: {
    cove: { line: '럼주와 화약통이 쌓여 있다', text: '해적에게 대던 물건을 싸게 넘기겠다고 한다.', choices: [
      { ic: 'food', title: '럼주 잔치를 연다', gold: 25, chips: (a) => [{ t: '금 -25', c: 'r' }, xpChip(a, 25)], win: end((a) => { pay(a, 25); xpAll(a, 25); return '모닥불 둘레로 노래가 밤새 이어졌다.'; }) },
      { ic: 'relic', title: '화약통을 산다', gold: 50, chips: (a, p) => [{ t: '금 -50', c: 'r' }, ...relicChips(a, p, 0)], art: (a, p) => ware(a, p, 0), win: end((a, p) => { pay(a, 50); relic(a, p); return '밀수꾼이 화약통을 기름 먹인 천으로 감쌌다.'; }) },
      { ic: 'sell', title: '해안 경비대에 밀고한다', chips: (a) => [{ t: `금 +${goldOf(a, 55)}`, c: 'g' }], win: end((a) => { gainGold(a, 55); return '경비대장이 포상금을 내밀었다. 밀수꾼은 끝내 우리를 쳐다보지 않았다.'; }) },
    ] },
  } },
  tideChest: { start: 'sand', scenes: {
    sand: { line: '모래톱에 상자 모서리가 보인다', text: '썰물에 드러난 모래톱이다. 밀물이 들기 전에 파내야 한다.', choices: [
      { ic: 'loot', title: '서둘러 판다', chips: (a) => [{ t: `60%: 유물 1개 · 금 +${goldOf(a, 40)}`, c: 'b' }, { t: '40%: 밀물에 휩쓸려 병사 부상', c: 'r' }], odds: () => 0.6,
        win: end((a, p) => { relic(a, p); gainGold(a, 40); return '파도가 발목까지 찰 무렵 상자 뚜껑이 열렸다.'; }), lose: end((a) => { hurt(a); return '밀려든 물살에 한 명이 바위에 부딪혔다.'; }) },
      { ic: 'take', title: '자리만 표시해 둔다', chips: (a) => [{ t: `2칸 뒤 금 +${goldOf(a, 80)}`, c: 'n' }], win: end((a) => { flag(a, 'tideMark'); later(); return '모래톱에 노 한 자루를 꽂아 표시했다.'; }) },
      { ic: 'fast', title: '해안 병사가 물때를 읽고 판다', need: { label: '해안 출신 병사 2명 이상', ok: (a) => count(a, ofPeople('coast')) >= 2 }, chips: (a) => [{ t: '유물 1개', c: 'b' }, { t: `금 +${goldOf(a, 40)}`, c: 'g' }],
        win: end((a, p) => { relic(a, p); gainGold(a, 40); return '해안 사내들이 물때를 셈해 넉넉히 파냈다.'; }) },
    ] },
  } },
};
Object.assign(STORIES, ISLE_STORIES);
