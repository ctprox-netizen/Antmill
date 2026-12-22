// 이야기 이벤트 (슬레이 더 스파이어식): a road meeting in scenes. A choice may be locked to what the army holds (a hero's
// weapon, men of a people, a kind of soldier, gold, the hurt), may be a gamble with its odds shown, may mark a soldier with a
// 기질 for good or ill, may lead into a fight with a prize, and may set something going that pays out a few steps later.
import { addRecruit, hasRoom, heal, injure, meritUps, owns, take, wares, type Army, type Soldier } from './army.ts';
import { ORIGINS, PROMOTIONS, RELICS, TRAITS, UNITS, WOUNDS, promoteXp, rewardMul, type EventId, type RelicId, type TraitId, type UnitKind } from './data.ts';
import { routePeoples, type Place } from './route.ts';
import type { Field } from './data.ts';

export type Chip = { t: string; c: 'g' | 'r' | 'f' | 'b' | 'n' };
/** What happens: the words for the screen, and where it goes next (another scene, a fight, or the end). */
export interface Outcome { fx: (a: Army, p: Place) => string; next?: string | ((a: Army, p: Place) => string | undefined); fight?: string }
export interface StoryChoice {
  ic: string; title: string | ((a: Army, p: Place) => string);
  /** a choice only some armies have: shown locked, with the reason, when this one does not */
  need?: { label: string; ok: (a: Army) => boolean };
  gold?: number; // paid up front: locked when short
  chips: (a: Army, p: Place) => Chip[];
  /** a gamble: the chance of win (shown on the card) */
  odds?: (a: Army, p: Place) => number;
  win: Outcome; lose?: Outcome;
}
export interface Scene { line: string; text: string | ((a: Army, p: Place) => string); choices: StoryChoice[] }
export interface Story { start: string; scenes: Record<string, Scene> }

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
export const STORIES: Partial<Record<EventId, Story>> = {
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
export const sceneOf = (p: Place): Scene | null => { const st = p.event ? STORIES[p.event] : undefined; return st ? st.scenes[p.scene ?? st.start] ?? null : null; };
/** Why a choice cannot be taken, or null. */
export function storyBlock(a: Army, c: StoryChoice): string | null {
  if (a.developerMode) return null; // 개발자 모드: every choice open, to try each branch
  if (c.need && !c.need.ok(a)) return `🔒 ${c.need.label} 필요`;
  if (c.gold && a.gold < c.gold) return '금화 부족';
  return null;
}
const sayOf = (r: Pick<StoryResult, 'head' | 'line' | 'roll' | 'gains'>) => `${r.head}${r.roll ? ` (${r.roll.won ? '성공' : '실패'})` : ''}. ${r.line}${r.gains.length ? ` · ${r.gains.map(gainText).join(' · ')}` : ''}`;
/** Take a choice of the scene showing. The result is also kept on the place, to show again after a reload. */
export function storyChoose(a: Army, p: Place, i: number): StoryResult {
  const sc = sceneOf(p); const c = sc?.choices[i];
  if (!sc || !c || storyBlock(a, c)) throw new Error('cannot choose that');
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
