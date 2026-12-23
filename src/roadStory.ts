// 이야기 이벤트 (슬레이 더 스파이어식): a road meeting in scenes. A choice may be locked to what the army holds (a hero's
// weapon, men of a people, a kind of soldier, gold, the hurt), may be a gamble with its odds shown, may mark a soldier with a
// 기질 for good or ill, may lead into a fight with a prize, and may set something going that pays out a few steps later.
import { addRecruit, campHeal, campHealPct, eventHirePrice, gainRep, hasRoom, heal, injure, meritUps, owns, priceFor, take, wares, type Army, type Soldier } from './army.ts';
import { CAMP, NOBLE_COMPANY, ORIGINS, PROMOTIONS, RELICS, RELIC_DROP, TRAITS, UNITS, WOUNDS, houseOf, promoteXp, rewardMul, type EventId, type RelicId, type TraitId, type UnitKind } from './data.ts';
import { realmOf, routePeoples, type Place } from './route.ts';
import type { Field } from './data.ts';

export type Chip = { t: string; c: 'g' | 'r' | 'f' | 'b' | 'n' };
/** What happens: the words for the screen, and where it goes next (another scene, a fight, or the end). */
export interface Outcome { fx: (a: Army, p: Place) => string; next?: string | ((a: Army, p: Place) => string | undefined); fight?: string }
export interface StoryChoice {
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
  | { k: 'merit'; n: number; ups: string } | { k: 'heal'; n: number } | { k: 'later' } | { k: 'none'; what: string };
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
    case 'merit': return `장수 출전 기록 +${g.n}${g.ups}`;
    case 'heal': return `부상자 ${g.n}명 회복`;
    case 'later': return '뒷날 다시 돌아올 일';
    case 'none': return g.what;
  }
}

// ---------- helpers ----------
const shell = (a: Army) => (owns(a, 'shell') ? 1.3 : 1); // 순례자의 조가비: a little more from every meeting
export const goldOf = (a: Army, n: number) => Math.round(n * rewardMul(a.route.chapter) * shell(a));
const gainGold = (a: Army, n: number) => { const v = goldOf(a, n); a.gold += v; put({ k: 'gold', n: v }); };
const pay = (a: Army, n: number) => { a.gold -= n; put({ k: 'gold', n: -n }); };
const xpAll = (a: Army, n: number) => { const v = Math.round(n * shell(a)); for (const s of a.soldiers) s.xp += v; put({ k: 'xp', n: v }); };
const merit = (a: Army, n: number) => put({ k: 'merit', n, ups: meritUps(a, n) });
const relic = (a: Army, p: Place) => { const r = wares(a, p)[0]; if (!r) return gainGold(a, 50); take(a, r); p.wares = undefined; put({ k: 'relic', id: r }); };
const peopleKind = (a: Army) => { const ps = routePeoples(a.route); return ORIGINS[ps[Math.floor(a.rand() * ps.length)]].recruit; };
const recruit = (a: Army, n: number) => { let any = false; for (let i = 0; i < n && hasRoom(a); i++) { const k = peopleKind(a); addRecruit(a, k); put({ k: 'recruit', kind: k }); any = true; } if (!any) put({ k: 'none', what: '정원이 차서 아무도 합류하지 못함' }); };
const hurt = (a: Army) => { const before = new Set(a.soldiers.filter((s) => s.hurt).map((s) => s.id)); injure(a); const s = a.soldiers.find((x) => x.hurt && !before.has(x.id)); if (s?.wound) put({ k: 'hurt', kind: s.kind, what: WOUNDS[s.wound].name }); else put({ k: 'none', what: '다친 이 없음' }); };
const healAll = (a: Army) => put({ k: 'heal', n: heal(a) });
const later = () => put({ k: 'later' });
/** the soldier the meeting falls on: the most seasoned, or one at random */
const veteran = (a: Army) => [...a.soldiers].sort((x, y) => y.xp - x.xp)[0];
const anyone = (a: Army) => a.soldiers[Math.floor(a.rand() * a.soldiers.length)];
/** mark a soldier with a 기질 (not twice the same, three at most) */
export function mark(s: Soldier | undefined, t: TraitId) {
  if (!s) return put({ k: 'none', what: '대상 병사 없음' });
  const have = s.traits ??= [];
  if (have.includes(t) || s.hidden === t) return put({ k: 'none', what: `${UNITS[s.kind].name}: 이미 「${TRAITS[t].name}」` });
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
const fight = (prize: keyof typeof STORY_WINS, say: string): Outcome => ({ fx: () => say, fight: prize });
const end = (fx: Outcome['fx']): Outcome => ({ fx });
const pct = (n: number) => `${Math.round(n * 100)}%`;

// ---------- the stories (each outcome: do its effects, return one line of what happened) ----------
export const STORIES: Partial<Record<EventId | 'camp', Story>> = {
  chapel: { start: 'nave', scenes: {
    nave: { line: '무너진 예배당', text: '헌금함이 남은 폐허. 제단 밑 갈라진 틈으로 찬 바람이 올라온다.', choices: [
      { ic: 'pray', title: '기도한다', chips: () => [{ t: '장수 출전 기록 +2', c: 'g' }], win: end((a) => { merit(a, 2); return '촛불 앞에 무릎을 꿇자 마음이 가라앉는다.'; }) },
      { ic: 'loot', title: '헌금함을 턴다', chips: (a) => [{ t: `금 +${goldOf(a, 70)}`, c: 'g' }, { t: '35%: 병사 1명 「불운」', c: 'r' }],
        odds: () => 0.65, win: end((a) => { gainGold(a, 70); return '헌금함의 은화를 쓸어 담았다. 아무 일도 없었다.'; }),
        lose: end((a) => { gainGold(a, 70); mark(anyone(a), 'unlucky'); return '은화를 챙기는 순간 종이 저절로 울렸다. 누군가 벌을 받았다.'; }) },
      { ic: 'take', title: '제단 밑을 살핀다', chips: () => [{ t: '다음 장면', c: 'n' }], win: { fx: () => '제단을 밀어내자 돌계단이 어둠 속으로 이어진다.', next: 'crypt' } },
      { ic: 'pray', title: '다친 병사를 눕혀 쉬게 한다', need: { label: '부상자', ok: (a) => [...a.soldiers, ...a.heroes].some((s) => s.hurt) },
        chips: () => [{ t: '부상자 모두 회복', c: 'g' }], win: end((a) => { healAll(a); return '고요한 예배당에서 하룻밤을 쉬었다.'; }) },
    ] },
    crypt: { line: '지하 납골당', text: '관이 줄지어 있다. 그중 하나가 안에서 긁히는 소리를 낸다.', choices: [
      { ic: 'loot', title: '조용히 관을 연다', chips: () => [{ t: '50%: 유물 1개', c: 'b' }, { t: '50%: 망자와 전투', c: 'f' }],
        odds: () => 0.5, win: end((a, p) => { relic(a, p); return '잠든 기사의 부장품이 그대로 남아 있었다.'; }), lose: fight('crypt', '뚜껑이 튕겨 나가고 망자들이 일어선다!') },
      { ic: 'escort', title: '횃불을 들고 쓸어버린다', chips: (a) => [{ t: '⚔ 전투 · 이기면', c: 'f' }, ...STORY_WINS.crypt.chips(a)], win: fight('crypt', '병사들이 횃불을 들고 납골당으로 내려간다.') },
      { ic: 'fast', title: '조용히 물러난다', chips: (a) => [{ t: `금 +${goldOf(a, 20)}`, c: 'g' }], win: end((a) => { gainGold(a, 20); return '계단에 떨어진 헌금 몇 닢만 줍고 올라왔다.'; }) },
    ] },
  } },
  refugees: { start: 'road', scenes: {
    road: { line: '싸울 사람을 찾는 무리', text: '굶주린 피난민들이 길을 막고 도움을 청한다. 언덕 너머로 망자 떼의 그림자가 보인다.', choices: [
      { ic: 'recruit', title: '젊은이를 데려간다', gold: 30, chips: () => [{ t: '금 -30', c: 'r' }, { t: '병사 1명 합류', c: 'g' }], win: end((a) => { pay(a, 30); recruit(a, 1); return '가족에게 은화를 쥐여 주고 젊은이 하나를 데려왔다.'; }) },
      { ic: 'food', title: '식량을 나눈다', chips: () => [{ t: '병사 경험치 +10', c: 'g' }, { t: '뒷날 보답이 있을지도', c: 'n' }], win: end((a) => { xpAll(a, 10); flag(a, 'fedRefugees'); later(); return '피난민들이 은혜를 잊지 않겠다고 한다.'; }) },
      { ic: 'escort', title: '쫓아오는 망자를 막아선다', chips: (a) => [{ t: '⚔ 전투 · 이기면', c: 'f' }, ...STORY_WINS.refugees.chips(a)], win: fight('refugees', '부대가 피난민 앞을 막아선다.') },
      { ic: 'escort', title: '창벽을 세워 무사히 호위한다', need: { label: '창병 3명 이상', ok: (a) => count(a, spears) >= 3 },
        chips: () => [{ t: '병사 1명 합류', c: 'g' }, { t: '병사 경험치 +10', c: 'g' }], win: end((a) => { recruit(a, 1); xpAll(a, 10); return '창끝이 늘어서자 망자들이 감히 다가오지 못했다.'; }) },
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
      { ic: 'take', title: '믿지 않고 본보기로 삼는다', chips: () => [{ t: '병사 경험치 +15', c: 'g' }, { t: '고참 「피에 굶주림」', c: 'f' }],
        win: end((a) => { xpAll(a, 15); mark(veteran(a), 'bloodthirsty'); return '병사들이 지켜보는 앞에서 일을 끝냈다. 누군가의 눈빛이 달라졌다.'; }) },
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
      { ic: 'relic', title: '활 솜씨를 보여 상자를 반값에 산다', need: { label: '다치지 않은 활 장수', ok: (a) => heroOf(a, 'heroBow') }, gold: 50,
        chips: () => [{ t: '금 -50', c: 'r' }, { t: '유물 2개', c: 'b' }], win: end((a, p) => { pay(a, 50); relic(a, p); relic(a, p); return '장수의 화살이 돛대 꼭대기 깃발을 꿰뚫자 선장이 반값을 불렀다.'; }) },
      { ic: 'relic', title: '상자째 산다', gold: 100, chips: () => [{ t: '금 -100', c: 'r' }, { t: '유물 2개', c: 'b' }], win: end((a, p) => { pay(a, 100); relic(a, p); relic(a, p); return '선장이 웃으며 상자 열쇠를 넘겼다.'; }) },
      { ic: 'recruit', title: '호위병 하나를 산다', gold: 80, chips: () => [{ t: '금 -80', c: 'r' }, { t: '병사 1명 · 바로 승급 가능', c: 'g' }],
        win: end((a) => { pay(a, 80); recruit(a, 1); const s = a.soldiers.at(-1); if (s && PROMOTIONS[s.kind]) s.xp = Math.max(s.xp, promoteXp(s.kind)); return '노련한 호위병이 짐을 챙겨 내려왔다. 바로 승급할 수 있다.'; }) },
    ] },
  } },
};
const digOdds = (p: Place) => [0.8, 0.6, 0.4][Math.min(2, p.storyDigs ?? 0)];

// ---------- playing a scene ----------
/** What one choice came to: the line of what happened, the gamble's roll, what was gained and lost, and where it goes. */
export interface StoryLast { head: string; line: string; roll?: { p: number; won: boolean }; gains: Gain[] }
export interface StoryResult { head: string; line: string; roll?: { p: number; won: boolean }; gains: Gain[]; next?: string; fight?: string; say: string }
export const sceneOf = (p: Place): Scene | null => { const k = storyKey(p); const st = k ? STORIES[k as EventId] : undefined; return st ? st.scenes[p.scene ?? st.start] ?? null : null; };
/** Why a choice cannot be taken, or null. */
export const costOf = (a: Army, p: Place, c: StoryChoice) => (typeof c.gold === 'function' ? c.gold(a, p) : c.gold ?? 0);
export function storyBlock(a: Army, c: StoryChoice, p?: Place): string | null {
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
  if (!sc || !c || storyBlock(a, c, p)) throw new Error('cannot choose that');
  const odds = c.odds?.(a, p);
  const won = odds === undefined ? true : a.rand() < odds;
  const o = won ? c.win : c.lose ?? c.win;
  const head = typeof c.title === 'string' ? c.title : c.title(a, p);
  got = [];
  const line = o.fx(a, p);
  const r: StoryResult = { head, line, roll: odds === undefined ? undefined : { p: odds, won }, gains: got, say: '' };
  got = [];
  r.say = sayOf(r);
  p.storyLast = { head: r.head, line: r.line, roll: r.roll, gains: r.gains };
  if (o.fight) { p.storyWin = o.fight; p.stock = 0; r.fight = o.fight; return r; }
  const next = typeof o.next === 'function' ? o.next(a, p) : o.next;
  if (next) { p.scene = next; r.next = next; return r; }
  p.stock = 0;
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
const hire = (a: Army, kind: import('./data.ts').UnitKind, n = 1) => { let any = false; for (let i = 0; i < n && hasRoom(a); i++) { addRecruit(a, kind); put({ k: 'recruit', kind }); any = true; } if (!any) put({ k: 'none', what: '정원이 차서 합류하지 못함' }); };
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
const xpChip = (n: number): Chip => ({ t: `병사 경험치 +${n}`, c: 'g' });
const fightChips = (prize: string) => (a: Army): Chip[] => [{ t: '⚔ 전투 · 이기면', c: 'f' }, ...STORY_WINS[prize].chips(a)];

Object.assign(STORY_WINS, {
  castle: { chips: () => [{ t: '은고개 종사 2명 합류', c: 'g' }], give: (a: Army) => hire(a, 'alpineRetainer', 2) },
  levy: { chips: () => [{ t: '병사 3명 합류', c: 'g' }], give: (a: Army) => recruit(a, 3) },
  caravan: { chips: (a: Army) => [{ t: `금 +${goldOf(a, 110)}`, c: 'g' }, { t: '유물 1개', c: 'b' }], give: (a: Army, p: Place) => { gainGold(a, 110); relic(a, p); } },
  spy: { chips: (a: Army) => [{ t: `금 +${goldOf(a, 90)}`, c: 'g' }, { t: '왕궁 정보', c: 'b' }], give: (a: Army) => { gainGold(a, 90); a.route.ch4 = { ...a.route.ch4, spy: true }; put({ k: 'none', what: '왕궁 정보 확보' }); } },
  raiders: { chips: (a: Army) => [{ t: `금 +${goldOf(a, 90)}`, c: 'g' }, { t: '병사 1명 합류', c: 'g' }], give: (a: Army) => { gainGold(a, 90); recruit(a, 1); } },
  abbey: { chips: (a: Army) => [{ t: '유물 1개', c: 'b' }, { t: `금 +${goldOf(a, 50)}`, c: 'g' }], give: (a: Army, p: Place) => { relic(a, p); gainGold(a, 50); } },
  outpost: { chips: (a: Army) => [{ t: '유물 1개', c: 'b' }, { t: `금 +${goldOf(a, 70)}`, c: 'g' }], give: (a: Army, p: Place) => { relic(a, p); gainGold(a, 70); } },
});
Object.assign(ECHOES, {
  passMerchant: { after: 2, line: '낙석에서 구해 준 상인이 사례금을 보내왔다.', give: (a: Army) => gainGold(a, 60) },
  fedDeserters: { after: 2, line: '먹을 것을 나눠 준 패잔병 하나가 뒤따라와 합류했다.', give: (a: Army) => hire(a, 'alpineRetainer') },
  manorDeed: { after: 2, line: '기사 영지의 땅문서를 왕령 관리에게 되팔았다.', give: (a: Army) => gainGold(a, 80) },
  nomadFriends: { after: 2, line: '말젖술을 함께 마신 흰매 기수가 무리를 떠나 합류했다.', give: (a: Army) => hire(a, 'hawkRider') },
  caravanMap: { after: 2, line: '상인이 알려 준 우물가에서 숨겨진 짐을 찾았다.', give: (a: Army) => gainGold(a, 90) },
  fedVillage: { after: 2, line: '불탄 어촌의 생존자들이 고기잡이로 번 돈을 보내왔다.', give: (a: Army) => gainGold(a, 45) },
  monkBlessing: { after: 1, line: '수도사의 기도 덕인지 부상자 하나가 몰라보게 나았다.', give: (a: Army) => { const s = [...a.soldiers, ...a.heroes].find((x) => x.hurt); if (s) { heal(a); put({ k: 'heal', n: 1 }); } else xpAll(a, 10); } },
});

const MORE_STORIES: Partial<Record<EventId | 'camp', Story>> = {
  nobleCompany: { start: 'camp', scenes: {
    camp: { line: '섬길 주군을 잃은 종사들', text: '함께 싸워 온 정예병들이 새 주군을 찾는다. 대장이 우리 실력부터 보자고 한다.', choices: [
      { ic: 'recruit', title: `전원 영입 (${NOBLE_COMPANY.bulk}명)`, gold: NOBLE_COMPANY.bulkCost, chips: () => [{ t: `금 -${NOBLE_COMPANY.bulkCost}`, c: 'r' }, { t: `귀족병 ${NOBLE_COMPANY.bulk}명`, c: 'g' }],
        win: end((a) => { pay(a, NOBLE_COMPANY.bulkCost); const h = houseOf(realmOf(a.route)); hire(a, ORIGINS[h].recruit, NOBLE_COMPANY.bulk); gainRep(a, h, NOBLE_COMPANY.bulk); return '종사들이 무릎을 꿇고 새 주군께 검을 바쳤다.'; }) },
      { ic: 'recruit', title: `일부 영입 (${NOBLE_COMPANY.partial}명)`, gold: NOBLE_COMPANY.partialCost, chips: () => [{ t: `금 -${NOBLE_COMPANY.partialCost}`, c: 'r' }, { t: `귀족병 ${NOBLE_COMPANY.partial}명`, c: 'g' }],
        win: end((a) => { pay(a, NOBLE_COMPANY.partialCost); const h = houseOf(realmOf(a.route)); hire(a, ORIGINS[h].recruit, NOBLE_COMPANY.partial); gainRep(a, h, NOBLE_COMPANY.partial); return '가장 젊은 둘이 앞으로 나섰다.'; }) },
      { ic: 'escort', title: '대장과 대련한다', chips: () => [{ t: '55%: 귀족병 1명 무료', c: 'g' }, { t: '45%: 고참 부상', c: 'r' }], odds: () => 0.55,
        win: end((a) => { const h = houseOf(realmOf(a.route)); hire(a, ORIGINS[h].recruit); gainRep(a, h, 1); return '우리 고참이 대장의 검을 떨어뜨렸다. 하나가 웃으며 따라나섰다.'; }),
        lose: end((a) => { hurt(a); return '대장의 칼등이 고참의 어깨를 내리쳤다. 종사들은 고개를 젓고 떠났다.'; }) },
      { ic: 'pray', title: '장수들이 함께 맹세를 받는다', need: { label: '장수 2명 이상', ok: (a) => a.heroes.length >= 2 }, gold: Math.round(NOBLE_COMPANY.bulkCost * 0.6),
        chips: () => [{ t: `금 -${Math.round(NOBLE_COMPANY.bulkCost * 0.6)}`, c: 'r' }, { t: `귀족병 ${NOBLE_COMPANY.bulk}명`, c: 'g' }],
        win: end((a) => { pay(a, Math.round(NOBLE_COMPANY.bulkCost * 0.6)); const h = houseOf(realmOf(a.route)); hire(a, ORIGINS[h].recruit, NOBLE_COMPANY.bulk); gainRep(a, h, NOBLE_COMPANY.bulk); return '장수들의 이름을 들은 종사들이 값을 깎아 주었다.'; }) },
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
      { ic: 'escort', title: '짐을 지고 강행한다', chips: () => [xpChip(25), { t: '30%: 병사 부상', c: 'r' }], odds: () => 0.7,
        win: end((a) => { xpAll(a, 25); return '숨을 헐떡이며 고개를 넘었다.'; }), lose: end((a) => { xpAll(a, 25); hurt(a); return '고개는 넘었지만 미끄러진 이가 있었다.'; }) },
      { ic: 'fast', title: '돌아간다', chips: (a) => [{ t: `금 +${goldOf(a, 20)}`, c: 'g' }], win: end((a) => { gainGold(a, 20); return '돌아가는 길에 버려진 짐 꾸러미를 주웠다.'; }) },
      { ic: 'take', title: '깔린 이를 구한다', chips: () => [{ t: '다음 장면', c: 'n' }], win: { fx: () => '돌을 치우자 다리가 깔린 상인이 신음한다. 위쪽 바위가 흔들린다.', next: 'cart' } },
      { ic: 'escort', title: '산사람의 지름길로 간다', need: { label: '산악 출신 병사 2명 이상', ok: (a) => count(a, ofPeople('mountain')) >= 2 },
        chips: () => [xpChip(25), { t: '부상 없음', c: 'g' }], win: end((a) => { xpAll(a, 25); return '산사람들이 염소 길을 찾아 모두를 이끌었다.'; }) },
    ] },
    cart: { line: '깔린 상인', text: '빼내려면 위쪽 바위가 무너질 위험을 감수해야 한다.', choices: [
      { ic: 'escort', title: '서둘러 끌어낸다', chips: () => [{ t: '60%: 무사 · 뒷날 사례', c: 'g' }, { t: '40%: 병사 부상 · 뒷날 사례', c: 'r' }], odds: () => 0.6,
        win: end((a) => { flag(a, 'passMerchant'); later(); return '바위가 무너지기 직전에 상인을 끌어냈다.'; }), lose: end((a) => { hurt(a); flag(a, 'passMerchant'); later(); return '상인은 구했지만 떨어진 돌에 한 명이 다쳤다.'; }) },
      { ic: 'sell', title: '짐만 챙기고 떠난다', chips: (a) => [{ t: `금 +${goldOf(a, 50)}`, c: 'g' }, { t: '고참 1명 「피에 굶주림」', c: 'f' }],
        win: end((a) => { gainGold(a, 50); mark(veteran(a), 'bloodthirsty'); return '신음하는 상인을 두고 짐만 챙겼다. 누군가는 그게 편했다.'; }) },
    ] },
  } },
  whiteDeserters: { start: 'road', scenes: {
    road: { line: '빼앗긴 성에서 탈출한 종사들', text: '은고개 가문의 종사들이 먹을 것과 일자리를 구한다. 성을 되찾을 사람을 기다린다고도 한다.', choices: [
      { ic: 'recruit', title: '한 명을 영입한다', gold: hirePrice('whiteDeserters'), chips: (a) => [{ t: `금 -${eventHirePrice(a, 'whiteDeserters')}`, c: 'r' }, { t: '은고개 종사 1명', c: 'g' }],
        win: end((a) => { pay(a, eventHirePrice(a, 'whiteDeserters')); hire(a, 'alpineRetainer'); return '미늘창을 멘 종사가 따라나섰다.'; }) },
      { ic: 'food', title: '식량을 나눈다', chips: () => [xpChip(15), { t: '뒷날 하나가 따라올지도', c: 'n' }], win: end((a) => { xpAll(a, 15); flag(a, 'fedDeserters'); later(); return '종사들이 빵을 나누며 우리 깃발을 오래 바라보았다.'; }) },
      { ic: 'escort', title: '성을 되찾아 준다', chips: fightChips('castle'), win: fight('castle', '종사들과 함께 빼앗긴 성으로 진군한다.') },
    ] },
  } },
  whiteSmith: { start: 'forge', scenes: {
    forge: { line: '대장장이가 부서진 장비를 살핀다', text: '남은 강철이 조금 있다. 돈을 더 내면 제대로 된 칼을 벼려 주겠다고 한다.', choices: [
      { ic: 'take', title: '장비를 정비한다', chips: () => [{ t: '고참 1명 승급 가능', c: 'g' }], win: end((a) => { readyOne(a); return '날을 세우고 끈을 갈았다.'; }) },
      { ic: 'sell', title: '고철을 판다', chips: (a) => [{ t: `금 +${goldOf(a, 45)}`, c: 'g' }], win: end((a) => { gainGold(a, 45); return '대장장이가 고철을 저울에 달았다.'; }) },
      { ic: 'relic', title: '명검을 주문한다', gold: 60, chips: () => [{ t: '금 -60', c: 'r' }, { t: '다음 장면', c: 'n' }], win: { fx: (a) => { pay(a, 60); return '대장장이가 풀무질을 시작한다. 담금질 방식을 정하라고 한다.'; }, next: 'quench' } },
    ] },
    quench: { line: '담금질', text: '한 번에 식히면 단단하지만 갈라질 수 있다. 천천히 식히면 무난하다.', choices: [
      { ic: 'loot', title: '단번에 식힌다', chips: () => [{ t: '50%: 고참 「장사」', c: 'g' }, { t: '50%: 고참 「서툰 손」', c: 'r' }], odds: () => 0.5,
        win: end((a) => { mark(veteran(a), 'strong'); return '쨍 하는 소리와 함께 푸른 날이 섰다.'; }), lose: end((a) => { mark(veteran(a), 'clumsy'); return '칼이 갈라졌다. 손에 맞지 않는 칼을 억지로 쥐었다.'; }) },
      { ic: 'pray', title: '천천히 식힌다', chips: () => [{ t: '고참 「맷집」', c: 'g' }], win: end((a) => { mark(veteran(a), 'tough'); return '묵직하고 튼튼한 칼이 나왔다.'; }) },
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
      { ic: 'take', title: '밤에 몰래 밧줄을 끊는다', chips: () => [{ t: '55%: 병사 2명 합류', c: 'g' }, { t: '45%: 1명 합류 · 병사 부상', c: 'r' }], odds: () => 0.55,
        win: end((a) => { recruit(a, 2); return '보초가 조는 사이 장정 둘을 빼냈다.'; }), lose: end((a) => { recruit(a, 1); hurt(a); return '보초에게 들켰다. 한 명만 겨우 데려왔다.'; }) },
      { ic: 'food', title: '식량을 나눈다', chips: () => [xpChip(15)], win: end((a) => { xpAll(a, 15); return '끌려가는 이들에게 빵을 던져 주었다.'; }) },
      { ic: 'escort', title: '위세로 징발관을 물러나게 한다', need: { label: '병사 10명 이상', ok: (a) => a.soldiers.length >= 10 },
        chips: () => [{ t: '병사 2명 합류', c: 'g' }, { t: '싸움 없음', c: 'g' }], win: end((a) => { recruit(a, 2); return '우리 대열을 본 징발관이 장정들을 놓고 물러났다.'; }) },
    ] },
  } },
  lionKnights: { start: 'bridge', scenes: {
    bridge: { line: '문장을 긁어 지운 기사들', text: '말도 땅도 잃었지만 폴액스는 남았다. 대장이 결투로 실력을 보이라 한다.', choices: [
      { ic: 'recruit', title: '한 명을 영입한다', gold: hirePrice('lionKnights'), chips: (a) => [{ t: `금 -${eventHirePrice(a, 'lionKnights')}`, c: 'r' }, { t: '잿빛 장원 종사 1명', c: 'g' }],
        win: end((a) => { pay(a, eventHirePrice(a, 'lionKnights')); hire(a, 'ashenRetainer'); return '기사 하나가 폴액스를 어깨에 메고 따라왔다.'; }) },
      { ic: 'food', title: '식량을 나눈다', chips: () => [xpChip(15)], win: end((a) => { xpAll(a, 15); return '기사들이 고개 숙여 감사했다.'; }) },
      { ic: 'escort', title: '결투를 받아들인다', chips: () => [{ t: '50%: 종사 무료 · 고참 「침착함」', c: 'g' }, { t: '50%: 고참 부상', c: 'r' }], odds: () => 0.5,
        win: end((a) => { const v = veteran(a); hire(a, 'ashenRetainer'); mark(v, 'steady'); return '고참이 기사의 투구를 날렸다. 기사가 웃으며 무릎을 꿇었다.'; }),
        lose: end((a) => { hurt(a); return '폴액스 자루가 고참의 갈비를 쳤다.'; }) },
      { ic: 'pray', title: '검 장수가 기사도를 논한다', need: { label: '다치지 않은 검 장수', ok: (a) => heroOf(a, 'heroSword') },
        chips: () => [{ t: '종사 1명 무료', c: 'g' }], win: end((a) => { hire(a, 'ashenRetainer'); return '장수의 맹세를 들은 기사가 칼을 바쳤다.'; }) },
    ] },
  } },
  wolfNomads: { start: 'tents', scenes: {
    tents: { line: '칸에게 등을 돌린 흰매 부족', text: '쫓기는 신세지만 활과 말은 남았다. 말 몇 필을 팔 생각도 있는 듯하다.', choices: [
      { ic: 'recruit', title: '한 명을 영입한다', gold: hirePrice('wolfNomads'), chips: (a) => [{ t: `금 -${eventHirePrice(a, 'wolfNomads')}`, c: 'r' }, { t: '흰매 종사 1명', c: 'g' }],
        win: end((a) => { pay(a, eventHirePrice(a, 'wolfNomads')); hire(a, 'hawkRider'); return '기수 하나가 천막을 걷고 따라왔다.'; }) },
      { ic: 'food', title: '말젖술을 나눈다', chips: () => [xpChip(15), { t: '뒷날 하나가 따라올지도', c: 'n' }], win: end((a) => { xpAll(a, 15); flag(a, 'nomadFriends'); later(); return '밤새 노래를 불렀다. 젊은 기수 하나가 우리 깃발을 오래 보았다.'; }) },
      { ic: 'sell', title: '날랜 말을 산다', gold: 40, chips: () => [{ t: '금 -40', c: 'r' }, { t: '병사 1명 「날랜 발」', c: 'g' }], win: end((a) => { pay(a, 40); mark(anyone(a), 'swift'); return '초원의 말이 병사 하나를 태웠다.'; }) },
      { ic: 'escort', title: '활 시합을 연다', need: { label: '다치지 않은 활 장수', ok: (a) => heroOf(a, 'heroBow') }, chips: () => [{ t: '흰매 종사 1명 무료', c: 'g' }, xpChip(10)],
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
      { ic: 'escort', title: '길들인다', chips: () => [{ t: '65%: 병사 「날랜 발」 · 경험치 +25', c: 'g' }, { t: '35%: 병사 부상', c: 'r' }], odds: () => 0.65,
        win: end((a) => { xpAll(a, 25); mark(anyone(a), 'swift'); return '날뛰던 말이 마침내 고개를 숙였다.'; }), lose: end((a) => { xpAll(a, 10); hurt(a); return '말발굽에 한 명이 나가떨어졌다.'; }) },
      { ic: 'sell', title: '몰아다 판다', chips: (a) => [{ t: `금 +${goldOf(a, 40)}`, c: 'g' }], win: end((a) => { gainGold(a, 40); return '근처 마을에 말을 넘겼다.'; }) },
      { ic: 'escort', title: '기병들이 몰아온다', need: { label: '기병 2명 이상', ok: (a) => riders(a) >= 2 }, chips: (a) => [{ t: `금 +${goldOf(a, 70)}`, c: 'g' }, xpChip(10)],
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
      { ic: 'fast', title: '돌려보낸다', chips: () => [xpChip(15)], win: end((a) => { xpAll(a, 15); return '시종은 고개를 숙이고 어둠 속으로 사라졌다.'; }) },
      { ic: 'take', title: '몰래 뒤를 밟는다', chips: () => [{ t: '50%: 정보 무료', c: 'g' }, { t: '50%: 매복 · 전투', c: 'f' }], odds: () => 0.5,
        win: end((a) => { a.route.ch4 = { ...a.route.ch4, spy: true }; put({ k: 'none', what: '왕궁 정보 확보' }); return '시종이 만난 자들의 대화를 엿들었다.'; }), lose: fight('spy', '함정이었다! 왕궁 자객들이 뛰쳐나온다.') },
    ] },
  } },
  burnt: { start: 'smoke', scenes: {
    smoke: { line: '연기 속에 생존자가 모였다', text: '싸울 수 있는 자도 몇 있다. 침략자들의 발자국이 아직 선명하다.', choices: [
      { ic: 'recruit', title: '생존자를 거둔다', gold: 30, chips: () => [{ t: '금 -30', c: 'r' }, { t: '병사 2명 합류', c: 'g' }], win: end((a) => { pay(a, 30); recruit(a, 2); return '살아남은 장정 둘이 창을 들었다.'; }) },
      { ic: 'food', title: '식량을 나눈다', chips: () => [xpChip(15), { t: '뒷날 보답이 있을지도', c: 'n' }], win: end((a) => { xpAll(a, 15); flag(a, 'fedVillage'); later(); return '아이들이 빵을 받아 들고 울었다.'; }) },
      { ic: 'escort', title: '침략자를 쫓는다', chips: fightChips('raiders'), win: fight('raiders', '발자국을 따라 침략자들의 야영지를 덮친다.') },
    ] },
  } },
  ice: { start: 'lake', scenes: {
    lake: { line: '얇은 얼음 위로 판자 길', text: '건너면 빠르나 얼음이 운다. 얼음 밑에 가라앉은 썰매가 비친다.', choices: [
      { ic: 'escort', title: '건넌다', chips: () => [xpChip(25), { t: '30%: 병사 부상', c: 'r' }], odds: () => 0.7,
        win: end((a) => { xpAll(a, 25); return '얼음이 울었지만 모두 건넜다.'; }), lose: end((a) => { xpAll(a, 25); hurt(a); return '얼음이 갈라져 한 명이 빠졌다.'; }) },
      { ic: 'fast', title: '둘러간다', chips: (a) => [{ t: `금 +${goldOf(a, 20)}`, c: 'g' }], win: end((a) => { gainGold(a, 20); return '호숫가 오두막에서 마른 생선을 팔았다.'; }) },
      { ic: 'loot', title: '썰매를 건져 올린다', chips: () => [{ t: '50%: 유물 1개', c: 'b' }, { t: '50%: 병사 부상', c: 'r' }], odds: () => 0.5,
        win: end((a, p) => { relic(a, p); return '얼음을 깨고 썰매의 궤짝을 끌어올렸다.'; }), lose: end((a) => { hurt(a); return '궤짝을 끌다 얼음이 꺼졌다.'; }) },
      { ic: 'escort', title: '바다 사람답게 얼음을 읽는다', need: { label: '해안 출신 병사 2명 이상', ok: (a) => count(a, ofPeople('coast')) >= 2 },
        chips: () => [xpChip(25), { t: '부상 없음', c: 'g' }], win: end((a) => { xpAll(a, 25); return '해안 사내들이 두꺼운 얼음만 골라 디뎠다.'; }) },
    ] },
  } },
  whalers: { start: 'shore', scenes: {
    shore: { line: '작살 든 사내들이 일을 찾는다', text: '바다에 익은 손이다. 먼바다에 고래가 떴다며 함께 나가자고도 한다.', choices: [
      { ic: 'recruit', title: '한 명을 고용한다', gold: hirePrice('whalers'), chips: (a) => [{ t: `금 -${eventHirePrice(a, 'whalers')}`, c: 'r' }, { t: '병사 1명 · 바로 승급 가능', c: 'g' }],
        win: end((a) => { pay(a, eventHirePrice(a, 'whalers')); const from = routePeoples(a.route).includes('coast') ? 'coast' : routePeoples(a.route)[0]; const k = ORIGINS[from].recruit; hire(a, k); const s = a.soldiers.at(-1); if (s && s.kind === k) s.xp = Math.max(s.xp, promoteXp(k)); gainRep(a, from, 1); return '작살잡이가 배에서 내려 우리 줄에 섰다.'; }) },
      { ic: 'sell', title: '고래기름을 사서 판다', chips: (a) => [{ t: `금 +${goldOf(a, 55)}`, c: 'g' }], win: end((a) => { gainGold(a, 55); return '기름통을 다음 마을에 넘겼다.'; }) },
      { ic: 'loot', title: '함께 고래를 잡으러 나간다', chips: (a) => [{ t: `55%: 금 +${goldOf(a, 120)}`, c: 'g' }, { t: '45%: 병사 부상 · 금 소량', c: 'r' }], odds: () => 0.55,
        win: end((a) => { gainGold(a, 120); xpAll(a, 10); return '작살이 꽂히고 고래가 지쳐 떠올랐다. 마을이 잔치를 벌였다.'; }), lose: end((a) => { hurt(a); gainGold(a, 25); return '꼬리에 배가 뒤집혔다. 건진 것은 기름 몇 통뿐.'; }) },
    ] },
  } },
  abbey: { start: 'door', scenes: {
    door: { line: '문이 부서지고 다친 이들이 누웠다', text: '수도사 하나가 홀로 돌본다. 제단의 성물은 아직 남아 있다.', choices: [
      { ic: 'pray', title: '다친 이들을 돌본다', chips: () => [{ t: '부상자 모두 회복', c: 'g' }, { t: '장수 출전 기록 +1', c: 'g' }], win: end((a) => { healAll(a); merit(a, 1); return '수도사와 함께 밤새 붕대를 갈았다.'; }) },
      { ic: 'loot', title: '성물을 챙긴다', chips: () => [{ t: '유물 1개', c: 'b' }, { t: '50%: 병사 「불운」', c: 'r' }], odds: () => 0.5,
        win: end((a, p) => { relic(a, p); return '수도사는 말없이 등을 돌렸다.'; }), lose: end((a, p) => { relic(a, p); mark(anyone(a), 'unlucky'); return '성물을 집는 순간 수도사가 저주를 읊조렸다.'; }) },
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
      { ic: 'escort', title: '곰을 사냥한다', chips: (a) => [{ t: `55%: 금 +${goldOf(a, 50)} · 경험치 +20`, c: 'g' }, { t: '45%: 병사 부상', c: 'r' }], odds: () => 0.55,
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
    fire: { line: '불가에 모여 숨을 고른다', text: (a) => `다음 여정을 준비할 시간. 어느 쪽이든 부상자마다 ${campHealPct(a)}% 확률로 회복한다.`, choices: [
      { ic: 'promote', title: '모닥불 곁에서 훈련', chips: (a) => [xpChip(Math.round(CAMP.drillXp * (owns(a, 'marchMap') ? 1.5 : 1))), { t: `회복 ${campHealPct(a)}%`, c: 'g' }],
        win: end((a) => { const v = Math.round(CAMP.drillXp * (owns(a, 'marchMap') ? 1.5 : 1)); for (const s of a.soldiers) s.xp += v; put({ k: 'xp', n: v }); rest(a); return '창 부딪히는 소리가 밤늦게까지 이어졌다.'; }) },
      { ic: 'sack', title: '주변 보급품 정리', chips: (a) => [{ t: `금 +${Math.round(CAMP.forageGold * (owns(a, 'marchMap') ? 1.5 : 1) * rewardMul(a.route.chapter))}`, c: 'g' }, { t: `회복 ${campHealPct(a)}%`, c: 'g' }],
        win: end((a) => { const v = Math.round(CAMP.forageGold * (owns(a, 'marchMap') ? 1.5 : 1) * rewardMul(a.route.chapter)); a.gold += v; put({ k: 'gold', n: v }); rest(a); return '쓸 만한 것을 추려 짐을 꾸렸다.'; }) },
      { ic: 'pray', title: '보초를 세우고 푹 쉰다', need: { label: '부상자', ok: anyHurt }, chips: (a) => [{ t: `회복 ${campHealPct(a, 2)}%`, c: 'g' }],
        win: end((a) => { rest(a, 2); return '모두 깊이 잠들었다.'; }) },
      { ic: 'take', title: '고참의 옛이야기를 듣는다', chips: (a) => [{ t: '50%: 병사 「눈썰미」', c: 'g' }, { t: '50%: 병사 「다혈질」(양날)', c: 'f' }, { t: `회복 ${campHealPct(a)}%`, c: 'g' }], odds: () => 0.5,
        win: end((a) => { mark(anyone(a), 'learner'); rest(a); return '젊은 병사 하나가 이야기를 하나도 놓치지 않았다.'; }),
        lose: end((a) => { mark(anyone(a), 'hothead'); rest(a); return '복수 이야기에 젊은 병사 하나가 피가 끓었다.'; }) },
    ] },
  } },
};
Object.assign(STORIES, MORE_STORIES);

// ---------- 지도에 보이는 뒷이야기: what is still coming, and from which step ----------
const ECHO_TITLES: Record<string, { title: string; bad?: true }> = {
  freedCaptive: { title: '풀어준 침략자의 귀환' }, fedRefugees: { title: '피난민의 보답' }, traderMap: { title: '상인의 보물 지도' },
  robbedTrader: { title: '상인선을 턴 소문', bad: true }, passMerchant: { title: '구해 준 상인의 사례' }, fedDeserters: { title: '패잔병의 합류' },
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
