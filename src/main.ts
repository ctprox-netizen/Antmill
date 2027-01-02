import { matchups, showsWaves, waveHost, swapReserve } from './rosterIntel.ts';
import './doctrineFeedback.css';
import { doctrineReport, firstCompletions, previewChange } from './doctrineFeedback.ts';
// Screens, input and the game loop.
import qrcode from 'qrcode-generator';
import { registerSW } from 'virtual:pwa-register';
import { LORE } from './lore.ts';
import { coastStatus, coastFor, coastHost, startCoastBattle, stepCoastBattle, COAST_ENEMY_TYPES, COAST_ENEMY_FACTION } from './chapter4Enemies.ts';
import { CHAPTER4_COAST_RULES } from './chapter4Coast.ts';
import { setupSig, stepSig, sigLine, SIGS } from './signature.ts';
import { streetFor, streetHost, startStreetBattle, stepStreetBattle, frontDistrict, freedSoldiers } from './chapter4Street.ts';
import { throneFor, throneHost, startThroneBattle, stepThroneBattle, throneStatus } from './chapter4Throne.ts';
import { convoyFor, convoyHost, convoyCarts, convoyProgress, startConvoyBattle, stepConvoyBattle } from './chapter4Convoy.ts';
import { clashFor, clashHost, startClashBattle, stepClashBattle, armyAlong, legionPeople, COMMANDER_NAME } from './chapter4Clash.ts';
import { PATCH_NOTES } from './patchnotes';
import { foeBreak, foeKinds, weakTo, strongTo, CH1_EXTRA_LIVE, CHAPTER_ONE_ALL, liveFoePeoples, isFoeOrigin, playKind, PLAY_TREES, foePeopleOf, foeOrigin, FOE_PEOPLES, type FoeOrigin, type FoePeople, MEETING, CONVOY, CLASH, STREET, THRONE, rewardMul, RELIC_TIER_NAME, bossRelics, PERK_FX, RUN_PERKS, RUN_PERK_LIST, PRISONER, type RunPerk, codexOriginOrder, codexRealmOrder, realmsForChapter, inlandRealm, BOSS_MOVES, BOSS_TIP, BOSS_TIP_SHORT, BOSS_OWN, isHouse, houseOf, bossKit, FOE_KIT, FOE_TREES, foePower, treeKind, foeRealm as kindRealm, type Realm, GENERAL, JARL, HERO_LOOKS, BATTLE, SHORT, type GoalKind, type EliteKind, type BattleMode, CAMP, CAMPAIGN, HUTS, ELITES, EVENTS, FORMATIONS, FORMATION_LIST, FORMATION_KEYS, GOALS, GOAL, MODES, type Formation, type Origin, FIELDS, FIELD_LIST, musterFor, foeTiers, lineup, HERO_LEVEL, FOES, ORIGINS, PEOPLES, capsAt, growthStep, PERKS, PERK_LEVELS, HERO_PERKS, PROMOTIONS, REALMS, RELICS, RELIC_DROP, RELIC_LIST, RELIC_POOL, ROUTE, UNITS, MASTERY, finalKind, nobleFinal, promoteCost, type Field, type Perk, type RelicId, type UnitKind, BANDITS, PIRATES } from './data.ts';
import { makeContinentalBattlefield, makeIsland, northGround, type Island } from './island.ts';
import {
  commanderOf, startHeroes, HERO_POOL, campaignWon, canHire, heroPower, heroesLeft, hire, joinHero, armyMerit, meritKills, hasOp, meritOf, heroOffer, hireHero, heroCapOf, heroCostOf, newArmy, nextChapter, promote, promotions, nextXp, planTraining, xpText, trainingText, costOf, meetXpText, meetGoldText, randomBand, soldierLabel, rosterLabel,
  heroFace, settle, takeLoot, type Loot, capsOf, canChoose, eventChoiceBlock, makeCamp, drillPick, nursePick, meet, type Army, type Hero, armyCap, choose, fits, hireCost, price, priceFor, wares, EVENT_HIRE, eventHirePrice,
  SQUADS, armyDoctrines, musterDoctrines, takeSwap, docAhead, doctrinePreview, docIsNew, squadOf, heroSquadOf, nextSquad, nextHeroSquad, fitSquads, gearUsers, gearPromotion, doctrineOfferMul, docOverlap, igniteRate, DOC_IGNITE, gearSlot, offeredFace, mustered, type Soldier, dismissSoldier, buyEquipment, equipEquipment, canWear, sellEquipment, unequipEquipment, gearTaker, campHealPct,
  hireBoard, isSpecialist, hireSlot, slotBlock, slotCost, menOf, enableDeveloperArmy, restoreDeveloperGold, goldText, developerChapter,
  startPerk, fillDeveloperXp, developerAdd, developerRemove,
  type Face,
  hirePeoples,
  campMul,
  placeAt, hasRoom, hireLegend, guideOpen, guideDue, GUIDE_STEPS, takeDoctrine, takeGrant, takeMen, grantable, docSkipAmount, takeDocSkip, type DocSkipKind, docRerollsLeft, rerollDoctrineOffer, docFlipLeft, flipDoctrine, type GuideStep,
  peoplesOf,
  battleMercs, asSoldierKind, retriesLeft, spendRetry } from './army.ts';
import { RELIC_ART } from './relicArt.ts';
import { STORIES, gainText, storyKey, storyPending, storyPrizeChips, type Pending, sceneOf, storyOffers, costOf as storyCost, duelist, storyBlock, storyChoose, storyEchoes, storyPrize, storyToFight, type Gain, type StoryLast } from './roadStory.ts';
import { COMMANDS, COMMAND_FX, COMMAND_OF, COMMON_HEROES, HERO_DEFS, MERIT, heroDef, heroLook, lookColor, type HeroDef } from './heroes.ts';
import { equipmentArtId, EQUIPMENT, EQUIP_CLEAVE, EQUIPMENT_LIST, EQUIPMENT_ON_SALE, EQUIPMENT_TIER_NAME, EQUIPMENT_FIT_NAME, gearFit, GEAR_TIER, sellPrice, equipmentTierForRow, type EquipmentStats, type EquipmentId } from './equipment.ts';
import { ICONS, PRIZE_ART, icon, iconAt, type IconName } from './icons.ts';
import { rng, toWorld } from './hex.ts';
import { LEGEND, legendWins, readLegends, keepLegend, loseLegend, legendAt, legendSoldier, legendStart, canBeLegend, type Legend } from './legends.ts';
import { skillsOf, skillValue, SKILL_INFO, SKILL_LIST, SKILL_RANGE, type SkillKey } from './skills.ts';
import { soldierMods, shownTraits } from './traits.ts';
import { DOCTRINES, DOCTRINE_LIST, DOCTRINE, DOC_GROUP_NAME, TARGETS, TARGET_LIST, pairOf, opposite, stepLine, scaledLine, docRollName, doctrineCount, doctrineTier, stepsAt, type DoctrineId, type Doctrine } from './doctrine.ts';
import { STANCE, SWORD_BOWS, HIRE, nobleExtraAt, ASC, asc, ASCENSION, MAX_LEVEL, TRAIT, TRAITS, WOUNDS, type TraitId, type WoundId, type RelicFit } from './data.ts';
import { hardenRoute, makeRoute, routePeoples, choices, commit, finished, go, unchoose, developerJump, drawRealm, hostStage, isCombatPlace, realmOf, routeStage, type Place, type HireSlot, type Route } from './route.ts';
import { loadKeys, saveKeys, defaultKeys, bindKey, actionOf, keysOf, keyName, KEY_ACTIONS, type KeyAction, type KeyMap } from './keymap.ts';
import { holdsLine, idleTask, type IdleTask, meleeClass, defOf, setAuto as setAuto0, silentWave, hireMercs as hireMercs0, addFoeHero as addFoeHero0, attack as attack0, terrainAt, forceWin as forceWin0, selfSteered, clearQueue as clearQueue0, queueOrder as queueOrder0, lineOrder as lineOrder0, goalState, modeState, cartProgress, escortWaveAt, holdGround as holdGround0, stop as stop0, hostFor, hasSwordSwap, type Host, order as order0, readyStats, result, setFormation as setFormation0, startBattle, startSkirmish, step, type Battle, type Unit } from './battle.ts';
/** The title skirmish: how much more the dead host is worth than the band, for about even odds (found by simulation). */
const SKIRMISH_EDGE = 1.2; // the tree's T3–T4 kinds carry more than their health and blows show (armour, volleys, charges), so a little less of them
import { FIELD_KEY, drawFieldMap, fieldIcon, fieldTex, fieldSteps, openingYaw, GEAR_TAG, Preview, View, setTerrainDetail, kindColor, loadAssets, portrait, woundSpot, terrainPortrait, type PreviewMotion } from './view.ts';
import { forget, load, loadReport, PERM_CORE, guardPermanent, snapshotPermanent, noteRelic, save, seenRelics, noteEquipment, seenEquipment, type At } from './save.ts';
import { Sound, type UiSound, type VolumeKey } from './sound.ts';
import { HIT_GLOW } from './figure.ts';
import { addFeatures } from './features.ts';
import { LANGS, lang, setLang, initI18n } from './i18n.ts';
import { hasSaveFile, mirrorNow, mirrorSoon, restoreFromFile, exportSave, exportBugFile, unpackSave, applySave, openSaveFolder, trialSave, trialData, ago } from './saveFile.ts';
import { FOE_UNLOCK, foeBossKills, foeSlots, forgetFoeBosses, noteFoeBoss, openPeoples, unlockedFoes, poolStage, notePool, opensAt, relicOpen, doctrineOpen, igniteDry, noteIgniteRun, RELIC_OPEN_AT, DOCTRINE_OPEN_AT } from './unlocks.ts';
import { playStory } from './story.ts';
import { escapeHost, escapeIsland, escapeMap, escapeMapHint, escapeRoute, type EscapeBattle } from './escapeTutorial.ts';
import { guidePoint, guideTarget, TutorialPointer, type GuideGesture } from './tutorialPointer.ts';
import { sail, type Isle } from './voyage.ts';
import { groundClickOf, groundFights, type GroundClick, lineBounce, mouseReleaseAction, primaryPress, unitDoubleClick, type UnitClick } from './battleInput.ts';
import { wholeMapViewBox, visibleRoutePaths } from './mapLayout.ts';
import { beginHistory, syncHistory, recordAttempt, archiveHistory, historyAction, noteDismissal, readHistory, type Member } from './runHistory.ts';
import { showRunHistory } from './runHistoryView.ts';
import { runSummaryCard } from './runSummary.ts';
import { roleOf } from './roles.ts';
import { lossFacts, nextMove, newTally, type LossContext } from './battleWhy.ts';
import { TIPS, tipsSeen, markTip, resetTips, tipsOff, setTipsOff, type TipId } from './firstTips.ts';
import { openUnitHistory } from './unitHistory.ts';
import { RosterDrag } from './rosterDrag.ts';
import { openDevPanel, devAct } from './devPanel.ts';
import { recStart, recStop, recFrame, recCmd, snapshot, parseBug, battleHash, decode, Player, type BugRec } from './replay.ts';
import { DEV_FEATURES } from './features.ts';
import { resolveCursor, CURSOR_HOTSPOTS, cursorImageSource, nativeCursor, type GameCursor, type CursorSize, type CursorUI, type CursorState } from './cursorState.ts';
const KEEP_KEYS = new Set(['isles-lang', 'isles-always-confine', 'isles-cursor-size', 'isles-bgmute', 'isles-hand', 'isles-hitglow', 'isles-gear-tag', 'isles-minimap', 'isles-mute', 'isles-pan', 'isles-perf',
  'isles-quality', 'isles-text-size', 'isles-show-info', 'isles-terrain-aid', 'isles-vol', 'isles-window', 'isles-windowed', 'isles.settingsTab', 'isles.exe', 'isles.tipsOff']);
// 0.244.3 영구 데이터 보호: anything of lasting progress found garbled or wiped is put back from its backup, then a fresh copy is taken
const permRestored = (() => { try { return guardPermanent(localStorage, Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? ''), KEEP_KEYS); } catch { return 0; } })();
if (permRestored) { sessionStorage.setItem('isles-restored', 'perm:' + permRestored); location.reload(); } // read again from the start, so nothing that read the lost values first writes them back
{ const note = sessionStorage.getItem('isles-restored'); if (note) { sessionStorage.removeItem('isles-restored'); setTimeout(() => toast(note === 'all' ? '저장 파일(문서\\ISLES)에서 진행 데이터를 불러왔습니다' : note === 'run' ? '손상된 원정 저장을 저장 파일에서 복구했습니다' : `손상된 해금·기록 데이터 ${note.slice(5)}개를 백업에서 복구했습니다`), 1800); } }
// the Windows app: a storage that has lost everything (a new PC, a wiped webview) or a run that cannot be read is taken back from the save file
if (hasSaveFile) void (async () => {
  load(localStorage);
  const r = await restoreFromFile(localStorage, PERM_CORE, loadReport.problem === 'corrupt');
  if (r) { sessionStorage.setItem('isles-restored', r); location.reload(); return; }
  // the 개편 시험판's save, taken only when this game has none of its own
  const trial = trialData(localStorage, await trialSave(), PERM_CORE);
  if (trial) { applySave(localStorage, trial, []); await mirrorNow(localStorage, __VERSION__); location.reload(); return; }
  void mirrorNow(localStorage, __VERSION__);
})();

// No native hover tooltips (the white browser box): every title attribute becomes the aria-label, and SVG <title> children go the same way.
function stripTips(root: ParentNode | Element) {
  const one = (el: Element) => {
    const t = el.getAttribute('title');
    if (t !== null) { if (!el.hasAttribute('aria-label') && t) el.setAttribute('aria-label', t); el.removeAttribute('title'); }
  };
  if (root instanceof Element) one(root);
  root.querySelectorAll('[title]').forEach(one);
  const titles = [...root.querySelectorAll('svg title')];
  if (root instanceof SVGTitleElement) titles.push(root);
  titles.forEach((t) => {
    const host = t.parentElement;
    if (host && !host.hasAttribute('aria-label') && t.textContent) host.setAttribute('aria-label', t.textContent);
    t.remove();
  });
}
stripTips(document);
new MutationObserver((ms) => {
  for (const m of ms) {
    if (m.type === 'attributes') { if (m.target instanceof Element) stripTips(m.target); }
    else m.addedNodes.forEach((n) => { if (n instanceof Element) stripTips(n); });
  }
}).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });

const sfx = new Sound();
// 백그라운드 음소거 (on by default): silent while the game's window is not the one in front
const away = () => sfx.setAway(document.hidden || !document.hasFocus());
addEventListener('blur', away); addEventListener('focus', away); document.addEventListener('visibilitychange', away);
// Menu sounds. Hiring, buying and refusals call theirs where they happen; every other press is sorted here by what it is
// and by what it did: a tab, a step back, a menu that opened or closed, a choice made, a thing picked, or a plain press.
const MENUS = '#settings, #share, #test, #codex, #run-history, #tree, #retreat-menu, .equipment-dialog, [role="dialog"]';
const openMenus = () => [...document.querySelectorAll<HTMLElement>(MENUS)].filter((m) => !m.hidden && m.getClientRects().length > 0).length;
// read the press as it starts (before its handler redraws it), then hear what it did once the handler is done
document.addEventListener('click', (e) => {
  const t = (e.target as Element | null)?.closest?.('button, [role="button"], [role="tab"], .tap, a, .card-draw, .b-item, .slot, .foe, .place');
  if (!t || (t as HTMLButtonElement).disabled) return;
  const text = (t.textContent ?? '').trim();
  const kind: UiSound | null =
    t.closest('.tabs, .sq-tabs, #codex-tabs, #tree-tabs, #codex-sub, [role="tablist"]') ? 'tab'
    : t.matches('#begin-back, .retreat-cancel, [data-sfx="cancel"]') || /^(취소|뒤로|아니|계속 싸우기)/.test(text) ? 'cancel'
    : t.matches('.card-draw, .b-item, .slot, .foe, .hero-face, .tier, .equipment-item, .hire-cell, .stall-item') ? 'item'
    : null;
  const ok = t.matches('.primary, #go, #start') || (t.tagName === 'BUTTON' && /^(확정|구매|고용|출발|전투 시작)/.test(text));
  const closer = /(-close|-back)$/.test(t.id) || /^(닫기|떠나기)/.test(text);
  const before = openMenus(), at = performance.now();
  setTimeout(() => {
    if (sfx.uiAt >= at) return; // the press already made its own sound
    const now = openMenus();
    sfx.ui(kind ?? (now > before ? 'open' : now < before || closer ? 'close' : ok ? 'ok' : 'click'));
  }, 0);
}, true);

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('game');
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};

const newRunSeed = () => Math.floor(Math.random() * 524288); // independent from clock; bounded to keep legacy terrain seed arithmetic precise
let runSeed = newRunSeed();
let army: Army;
// 버그 제보 기록: 전투 명령은 모두 여기를 지나 기록된다; 재생 중에는 기록된 명령만 들어간다 (손 입력은 막힘)
let player: Player | null = null, playerApplying = false;
const rc = <A extends unknown[], R>(name: string, fn: (b: Battle, ...a: A) => R) => (b: Battle, ...a: A): R => {
  if (b === battle && fighting) { if (player && !playerApplying) return undefined as R; recCmd(name, a); }
  return fn(b, ...a);
};
const marchDone = (b: Battle) => { for (const u of b.units) if (u.side === 'ally' && u.rising >= 1e4) u.rising = 0; if (b.clash) b.clash.marching = false; };
const CMD_FNS: Record<string, (b: Battle, ...a: never[]) => unknown> = { setAuto: setAuto0, hireMercs: hireMercs0, addFoeHero: addFoeHero0, attack: attack0, forceWin: forceWin0, clearQueue: clearQueue0, queueOrder: queueOrder0, lineOrder: lineOrder0, holdGround: holdGround0, stop: stop0, order: order0, setFormation: setFormation0, dev: devAct, marchDone };
const setAuto = rc('setAuto', setAuto0);
const hireMercs = rc('hireMercs', hireMercs0);
const addFoeHero = rc('addFoeHero', addFoeHero0);
const attack = rc('attack', attack0);
const forceWin = rc('forceWin', forceWin0);
const clearQueue = rc('clearQueue', clearQueue0);
const queueOrder = rc('queueOrder', queueOrder0);
const lineOrder = rc('lineOrder', lineOrder0);
const holdGround = rc('holdGround', holdGround0);
const stop = rc('stop', stop0);
const order = rc('order', order0);
const setFormation = rc('setFormation', setFormation0);
const devCmd = rc('dev', devAct), marchCmd = rc('marchDone', marchDone);
// The PIN unlocks only this session; campaign identity is fixed in each separate save.
let developerUnlocked = false;
let battle: Battle;
let paused = false;
const keyMap: KeyMap = loadKeys(localStorage); // 전투 단축키 (설정 → 단축키)
let fighting = false;
let toastTimer = 0;
const islandSeed = () => runSeed * 97 + army.island;
let at: At = 'map';
let runScreen = '', lastRunCheckpoint = 0, attemptStart = 0;
let musicHeld = false; // 항해 중: no music till the story begins
const tracking = () => !!army?.runHistory && !army.runHistory.ended && !army.developerMode && !tutorial && !practiceStage && !testing;
const archive = (a: Army, outcome: import('./runHistory.ts').Outcome) => { if (!a.developerMode && !a.docIgniteCounted) { a.docIgniteCounted = true; noteIgniteRun(localStorage, !!a.docIgnitedRun); } if (!archiveHistory(localStorage, a, outcome)) toast('저장 공간 부족: 원정 기록을 저장하지 못했습니다.'); };
/** 원정 훈련, five steps over a five-place road: 1 부대 편성 (the roster), 2 마을, 3 이벤트, 4 야영지, 5 승급·최종 편성 (the roster again) then the battle. */
let practiceStage: 'village' | 'event' | 'camp' | 'battle' | 'roster' | null = null;
let escapeBattle: EscapeBattle = 'gate';
let escapePhase: 'select' | 'move' | 'attack' | 'fight' = 'select';
let escapePromotion: { id: number; kind: UnitKind } | undefined;
let escapeHarborAt = 0;
/** 훈련 걸음: a lesson done (escapeDone) is praised a moment before the next is given (escapeNextAt), and none passes before it could be read. */
let escapeShownAt = 0, escapeDone = false, escapeNextAt = 0, escapeEarly = false, escapeHold = false, escapeLost = false;
let escapeStill = { at: 0, x: 0, z: 0, since: 0 };
let skipEscapePrologue = false;
let practicePointer: TutorialPointer | undefined;
let practiceBase = 0; // soldiers before the practice village: 고용 단계가 끝났는지
const keep = (where: At = at) => { at = where; if (tutorial || practiceStage || testing || player || (!army?.heroes.length && !army?.soldiers.length)) return; try { if (army.runHistory?.ended) return; syncHistory(army); lastSaved = save(localStorage, army, at); saveWorked(); } catch (e) { saveFailed(e); } }
// 0.244.3 저장 보호: a save that fails is told at once (and stays told until one works); the time of the last good one is shown
let lastSaved: number | undefined, permSnapAt = 0;
const storageKeys = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '');
function saveWarn(text: string | null) {
  let w = document.getElementById('save-warn');
  if (!text) { if (w) w.hidden = true; return; }
  if (!w) { w = document.createElement('div'); w.id = 'save-warn'; w.setAttribute('role', 'alert'); document.body.append(w); }
  w.textContent = text; w.hidden = false;
}
function saveWorked() {
  saveWarn(null);
  if (Date.now() - permSnapAt > 20000) { permSnapAt = Date.now(); try { snapshotPermanent(localStorage, storageKeys(), KEEP_KEYS); } catch { /* */ } }
  mirrorSoon(localStorage, __VERSION__, () => saveWarn('⚠ 저장 파일(문서\\ISLES)을 쓰지 못했습니다. 게임 안 저장은 되어 있으니, 설정 › 기타에서 저장 내보내기를 해 두세요.'));
}
function saveFailed(e: unknown) {
  const full = e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22);
  saveWarn(`⚠ 자동 저장 실패${full ? ' (저장 공간 부족)' : ''} · 지금 진행이 저장되지 않았습니다. 설정 › 기타 › 저장 내보내기로 백업해 두세요. 마지막 정상 저장: ${ago(lastSaved)}`);
};
const drop = (developer = !!army?.developerMode) => { try { forget(localStorage, developer); } catch { /* nothing to drop */ } lastSaved = undefined; try { snapshotPermanent(localStorage, storageKeys(), KEEP_KEYS); } catch { /* */ } mirrorSoon(localStorage, __VERSION__); };
/** The army as it marched into a fight, to fight it again after a loss. */
let beforeFight: string | null = null;
const freeze = (a: Army) => { const { rand: _, runHistory: __, ...rest } = a; return JSON.stringify(rest); };
const thaw = (s: string): Army => { const a = JSON.parse(s); return restoreDeveloperGold({ ...a, runHistory: army?.runHistory ?? a.runHistory, retriesUsed: army ? army.retriesUsed : a.retriesUsed, rand: rng(a.seed * 31 + a.nextId) }); };

// Install the loading cursor before awaiting models, not only after initialization.
if (matchMedia('(any-pointer: fine)').matches || '__TAURI_INTERNALS__' in window) {
  document.documentElement.dataset.gameCursor = 'hourglass';
  document.documentElement.style.setProperty('--game-cursor', nativeCursor(new URL(import.meta.env.BASE_URL, document.baseURI).href, 'hourglass'));
}
const assets = await loadAssets((d, n) => ($('load-pct').textContent = `${Math.round((d / n) * 100)}%`));
const view = new View(canvas, assets, $('bars'));
view.audioOut = () => sfx.battleOut;
view.onRopeSwing = () => sfx.ropeSwing();
const preview = new Preview($<HTMLCanvasElement>('preview'));
let codexDetailClose: (() => void) | null = null;
$('loading').hidden = true;
addEventListener('resize', () => view.resize());
view.resize();
if (import.meta.env.DEV) Object.assign(window, { game: { get battle() { return battle; }, begin: (col = 0) => { pendingStartCol = col; pendingStartRow = 0; showBegin(); }, get army() { return army; }, replay: (text: string) => { const r = parseBug(text); if (typeof r !== 'string') startReplay(r); return typeof r === 'string' ? r : 'ok'; }, get player() { return player; }, view, step, order, stop: (p: Place) => showStop(p), map: () => showMap(), village: (p: Place) => showVillage(p), spoils: () => showSpoils(), enter: (c: number, row?: number) => enter(c, row), firstName: (s: Soldier) => showFirstName(s), guideCard: (g: GuideStep) => showGuide(g), tutBattle: () => startTutorialBattle(), runSummary: (h: import('./runHistory.ts').RunHistory) => showRunSummary(h), setup: (beforeBattle = true) => showSetup(beforeBattle), promote: (s: Soldier) => openPromotion(s), shop: (p: Place) => openEquipmentShop(p), finish: (w: boolean) => finish(w), guide: (inVillage = false) => guideCheck(inVillage), nextChapter: () => enterNextChapter(), sfx, toast: (t: string) => toast(t), fakeLock: (on: boolean) => { fakeLock = on; document.dispatchEvent(new Event('pointerlockchange')); } } });

let briefingTimer = 0;
const SCREENS = ['title', 'settings', 'notes', 'share', 'test', 'codex', 'run-history', 'begin', 'map', 'village', 'setup', 'tree', 'hud', 'end'] as const;
/** 전투 진입: soft sepia ink spreads over the chart, the field is set up underneath, then the ink thins away. No flash, no pure black. */
function inkLayer() {
  let ink = document.getElementById('ink-wipe');
  if (!ink) { ink = el('div', { id: 'ink-wipe', ariaHidden: 'true' }); document.body.append(ink); }
  return ink;
}
function inkCover(then: () => void) {
  const ink = inkLayer();
  ink.className = 'cover';
  let done = false;
  const go = () => { if (done) return; done = true; requestAnimationFrame(() => then()); };
  ink.addEventListener('animationend', go, { once: true });
  setTimeout(go, 900); // never left waiting
}
function inkReveal() {
  const ink = inkLayer();
  setTimeout(() => {
    ink.className = 'reveal';
    ink.addEventListener('animationend', () => { ink.className = ''; }, { once: true });
    setTimeout(() => { if (ink.className === 'reveal') ink.className = ''; }, 1400);
  }, 120);
}
/** The pictures the style sheet gives a window, loaded before it first opens (else its frames and icons blink in one by one). Held, so they stay ready. */
const warmed = new Map<string, HTMLImageElement[]>();
function warmArt(key: '#end' | '#village') {
  let pics = warmed.get(key);
  if (!pics) {
    const urls = new Set<string>();
    const walk = (rules: CSSRuleList, base: string) => { for (const r of rules) {
      if (r instanceof CSSStyleRule) { if (r.selectorText.includes(key)) for (const m of r.style.cssText.matchAll(/url\("?([^")]+)"?\)/g)) if (!m[1].startsWith('data:')) urls.add(new URL(m[1], base).href); }
      else if (r instanceof CSSGroupingRule) walk(r.cssRules, base);
    } };
    for (const sheet of document.styleSheets) try { walk(sheet.cssRules, sheet.href ?? document.baseURI); } catch { /* another site's sheet */ }
    warmed.set(key, pics = [...urls].map((src) => Object.assign(new Image(), { src })));
  }
  for (const im of pics) void im.decode().catch(() => {});
}
function show(id: (typeof SCREENS)[number]) {
  if (id === 'hud' || id === 'end') warmArt('#end'); else if (id === 'map') warmArt('#village');
  if (id !== 'hud') document.querySelector('.doc-burst')?.remove();
  runScreen = id;
  if (id === 'map' || id === 'village' || id === 'setup' || id === 'begin') setTimeout(() => { tipsFromArmy(); flushTips(); }, 0);
  $('village').style.minHeight = ''; // set again only by a stop answering its own choice
  $('village').classList.remove('kept-height');
  codexDetailClose?.();
  // Map unit details are anchored to a map model, so never carry them across screens.
  document.querySelectorAll('.map-unit-tooltip-wrap, .gear-pop').forEach((node) => node.remove());
  const fresh = id === 'hud' && $('hud').hidden; // a fight just starting (not a return from a pause)
  // a stop on the road is told over the chart, not over the last field
  const overChart = (id === 'village' || id === 'begin') && !!army?.route;
  const chartUp = overChart && !$('map').hidden && $('map').classList.contains('backdrop'); // already behind this stop: leave it be, so its glow does not restart on every hire
  for (const s of SCREENS) if (!(chartUp && s === 'map')) $(s).hidden = s !== id;
  clearTimeout(briefingTimer); $('enemy-tactics').hidden = true; // 적 전술은 표시하지 않음 (전술 자체는 그대로)
  $('map').classList.toggle('backdrop', overChart);
  if (overChart && !chartUp) { $('map').hidden = false; closePop(); drawMap(); }
  $('relic-tip').hidden = true;
  // the island's ribbon shows as the fight begins, then fades away like the chapter's on the chart
  if (fresh) { const isle = $('isle'); isle.onanimationend = (e) => { if (e.target === isle && /isle-ribbon/.test(e.animationName)) isle.classList.remove('announce'); }; isle.classList.remove('announce'); /* told once: a boss bar coming or going (another animation) must not play it again */ requestAnimationFrame(() => requestAnimationFrame(() => isle.classList.add('announce'))); } // after the field's first heavy frames, so none of it is lost to them
  if (id !== 'title' && id !== 'settings' && id !== 'notes' && id !== 'share' && id !== 'test' && id !== 'codex' && id !== 'run-history' && !(id === 'tree' && treeFromTitle)) demo = false;
  if (id !== 'title' && id !== 'settings' && id !== 'notes' && id !== 'share' && id !== 'codex' && id !== 'run-history' && id !== 'tree') view.setShift(0);
  const menuScreen = id === 'title' || id === 'settings' || id === 'notes' || id === 'share' || id === 'test' || id === 'codex' || id === 'run-history' || (id === 'tree' && treeFromTitle && !treeBack) || testing || tutorial || !!practiceStage;
  // Menu music is determined by the current screen, never the existence of a saved expedition.
  // During an expedition, keep the current realm's map theme through villages,
  // encounters, setup, battles and results until a dedicated battle/encounter theme exists.
  if (musicHeld) {
    sfx.musicOut();
    sfx.mapMusicOut();
  } else if (menuScreen) {
    sfx.mapMusicOut();
    sfx.musicIn();
  } else if (army?.route) {
    sfx.musicOut();
    const isl = battle?.island, fieldTrack = isl?.coastAssault ? 'crownCoast' : isl?.convoy ? 'crownConvoy' : isl?.clash ? 'crownClash' : isl?.street ? 'crownStreet' : isl?.throne ? 'crownThrone' : 'crownSiege';
    sfx.mapMusicIn(id === 'end' && endingTrack ? endingTrack : army.route.chapter === 4 ? (id === 'hud' ? fieldTrack : 'crown') : realmOf(army.route)); // 4장: its crossing theme on the map, each field its own in battle; the endings theirs
  } else {
    sfx.musicOut();
    sfx.mapMusicOut();
  }
  syncAppCursorGrab();
}

// ---------- title screen: a battle plays itself behind it while the camera drifts round ----------
let demo = false;
let demoEnd = 0;
let treeFromTitle = false;
let treeBack: (() => void) | null = null; // where 닫기 goes when the tree was opened from somewhere other than the title or the roster
function startTitleDemoBattle() {
  const seed = Date.now() % 100000, r = rng(seed);
  // Decorative title-screen skirmish only. It never changes the active campaign or screen.
  const field = FIELD_LIST[Math.floor(r() * FIELD_LIST.length)];
  battle = startSkirmish(makeIsland(seed, field), randomBand(seed), seed, SKIRMISH_EDGE);
  view.show(battle);
  view.zoom(1.15);
  demo = true;
  demoEnd = 0;
}
function showTitle() {
  if (!foeSlots(clearedLevel())) forgetFoeBosses(localStorage); // 적 세력: bosses count toward it only once 승천 3 is won (those beaten before, in earlier versions, too)
  { const best = clearedLevel(); if (best >= 1) $('new-run').dataset.best = `최고 ${best}단계`; else delete $('new-run').dataset.best; } // 승천 기록
  if (tracking() && ['map','village','setup','hud'].includes(runScreen)) keep();
  fighting = false;
  tutorial = false;
  practiceStage = null;
  hidePracticeGuide();
  tutFocus(null);
  $('leave').textContent = '떠나기';
  $('coach').hidden = true;
  $('leave').hidden = false;
  $<HTMLButtonElement>('leave').disabled = false;
  treeFromTitle = false; treeBack = null;
  startTitleDemoBattle();
  updateTitleCampaignButtons();
  show('title');
  // the battle plays in the open space right of the menu
  const menu = document.querySelector('.title-card')!.getBoundingClientRect();
  view.setShift(Math.min(0.25, menu.right / innerWidth / 2));
}
$('version').textContent = `v${__VERSION__} · ${__BUILT__}`;
/** 야영지 휴식: who of the wounded got back on their feet, and who is still hurt. */
function campHealNotice(recovered: string[], still: string[]) {
  const overlay = el('div', { className: 'game-confirm-overlay' });
  const ok = el('button', { type: 'button', className: 'primary game-confirm-accept' }, '확인');
  const list = (names: string[]) => el('p', { className: 'camp-heal-names' }, names.join(', '));
  overlay.append(el('section', { className: 'game-confirm-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '야영지 휴식' },
    el('div', { className: 'game-confirm-crest', ariaHidden: 'true' }, '✚'),
    el('small', { className: 'game-confirm-kicker' }, '야영지 휴식'),
    el('h2', {}, recovered.length ? `부상자 ${recovered.length}명 회복` : '회복한 부상자 없음'),
    ...(recovered.length ? [el('p', {}, '회복:'), list(recovered)] : []),
    ...(still.length ? [el('p', {}, '아직 부상:'), list(still)] : []),
    el('div', { className: 'game-confirm-actions' }, ok)));
  const close = () => { overlay.remove(); flushTips(); };
  ok.onclick = close;
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  document.body.append(overlay);
  ok.focus();
}
// ---------- 처음 마주칠 때 안내 ----------
// Asked for where a system first shows up; shown only on a calm screen (the chart, a village, the roster), one at a time,
// never over a fight, the battle report or another window.
const tipQueue: TipId[] = [];
function wantTip(id: TipId) {
  if (tipsOff(localStorage) || practiceStage || tutorial || army?.developerMode || tipQueue.includes(id) || tipsSeen(localStorage).has(id)) return;
  tipQueue.push(id);
  flushTips();
}
/** What the army itself shows: a wound, a relic, a piece of gear, a soldier ready to promote. */
function tipsFromArmy() {
  if (!army) return;
  if (army.soldiers.some((x) => x.hurt)) wantTip('wound');
  if (army.relics.length) wantTip('relic');
  if (guideOpen(army, 'delegate') && (army.island ?? 0) > 1) wantTip('delegate'); // after a first fight: the hands can be spared
  if (EQUIPMENT_LIST.some((id) => (army.equipmentInventory?.[id] ?? 0) > 0)) wantTip('gear');
  if (runScreen === 'setup' && army.soldiers.some((x) => promotions(x).length)) wantTip('promote');
}
// ---------- 입문 해금 (0단계) ----------
const GUIDE_INFO: Record<GuideStep, { title: string; line: string; where: string; tips: TipId[]; pics?: () => [string, string, string][] }> = {
  hire: { title: '병사 모집', where: '첫 마을', tips: ['village'], line: '마을에서 세 민족의 병사를 고용한다. 칸을 한 번 누르면 강점과 기질이 보이고, 한 번 더 누르면 고용한다. 마우스를 올려도 보인다.' },
  delegate: { title: '위임', where: '1장 세 번째 칸', tips: ['delegate'], line: '전투 중 숫자 키(1~9)로 부대 전체를 고르고 R이나 오른쪽 「위임」 버튼을 누르면 그 부대에게 전투를 맡긴다(부대 일부만은 안 된다). Alt+숫자나 부대 카드 우클릭이면 한 번에 된다. 위임 중에도 병사를 골라 명령할 수 있고, 마치면 다시 부대로 돌아간다. 진형 위임은 대열을 갖춰 발맞춰 전진하고 다가온 적만 상대하며, 한 번 더 누르면 돌진 위임으로 각자 가까운 적에게 간다. 싸울 적이 없으면 제자리를 지키므로 깃발·무덤 같은 목표 지점에는 직접 보내야 한다. 위임해도 이동·공격 명령은 그대로 먹히고, 부대째 맡기면 다음 전투에도 이어진다.' },
  relic: { title: '유물', where: '첫 정예 전투', tips: ['relic'], line: '유물은 정예 전투의 전리품이나 길 위의 이벤트·행상인에게서 얻는다. 얻은 유물은 이번 원정이 끝날 때까지 부대 전체에 효과를 준다.' },
  gear: { title: '장비와 여관', where: '1장 일곱 번째 칸 이후 마을', tips: ['gear', 'shop'], line: '마을에 장비 상점과 여관이 열린다. 장비는 편성 화면에서 병사 카드에 끌어다 입히고, 여관에서는 장수를 고용한다.' },
  formation: { title: '진형', where: '1장 중간 목표', tips: [], line: '전투 중 화면 위 진형 단추(PC는 F1~F3)로 고른 병사의 대형을 바꾼다. 산개가 새로 열린다. 능력치는 그대로이고 싸우는 움직임이 달라진다.',
    pics: () => [['square', '밀집', '한데 붙어 다가온 적과만 싸우고 쫓아가지 않는다'], ['loose', '산개', '간격을 벌린 채 저마다 제자리 근처의 적과 싸운다']].map(([f, n, t]) => [formArt(f as Formation), n, t] as [string, string, string]) },
  doctrine: { title: '교리', where: '1장 중간 목표', tips: [], line: `교리는 저절로 켜진다. 부대와 상관없이 출전한 병사 중 그 교리에 맞는 병사를 센다. 근접·원거리·보병·방패는 ${DOCTRINE.wideAt.join('·')}명, 나머지는 ${DOCTRINE.at.join('·')}명이면 1·2·3단계가 켜진다. 3단계는 보스를 이기고 그 교리를 각성해야 켜진다. 대상마다 서로 반대인 교리가 둘 있어, 하나를 고르면 다른 하나는 이번 원정에 나오지 않는다. 장마다 중간 목표 전투에서 셋 중 하나를 고르고, 보스에서도 얻는다.` },
  house: { title: '귀족 가문', where: '2장', tips: ['noble'], line: '이제 마을에 그 땅을 다스리는 가문의 병사가 나온다. 처음부터 높은 계급이라 강하지만 값이 비싸다.' },
  perk: { title: '원정 준비', where: '3장', tips: [], line: '출발할 때 병사 넷을 고르고, 첫 전투에서 이기면 장수 셋 중 하나가 합류한다.' },
};
const guideQueue: GuideStep[] = [];
/** 입문 해금 progress kept on this device across runs (none: never begun). */
const GUIDE_SEEN = 'isles.guideSeen';
function guideSeen(): GuideStep[] | null { try { const v = JSON.parse(localStorage.getItem(GUIDE_SEEN) ?? 'null'); return Array.isArray(v) ? v.filter((x) => GUIDE_STEPS.includes(x)) : null; } catch { return null; } }
function saveGuideSeen(steps: GuideStep[]) { try { localStorage.setItem(GUIDE_SEEN, JSON.stringify([...new Set([...(guideSeen() ?? []), ...steps])])); } catch { /* this visit only */ } }
/** Opens what the army has reached (where it stands, or the village it walked into): each step once, its card on the next calm screen. */
function guideCheck(inVillage = false) {
  if (!army?.guide || army.developerMode || practiceStage || tutorial) return;
  const due = guideDue(army, inVillage);
  if (!due.length) return;
  army.guide.push(...due); guideQueue.push(...due); saveGuideSeen(army.guide);
  for (const d of due) for (const t of GUIDE_INFO[d].tips) { markTip(localStorage, t); const i = tipQueue.indexOf(t); if (i >= 0) tipQueue.splice(i, 1); } // the step's own card tells it
  flushTips();
}
/** 입문 해금: the picture each step opens with, as the 교리 해금 window shows a doctrine. */
function guideArt(step: GuideStep): Node {
  const B = import.meta.env.BASE_URL, img = (src: string, cls = '') => el('img', { src, alt: '', className: cls });
  switch (step) {
    case 'hire': { const k = ORIGINS[routePeoples(army.route)[0]]?.recruit ?? 'conscript'; return img(portrait(k, UNITS[k].tier ?? 1, 3.0, 0, 256), 'face'); }
    case 'delegate': return img(`${B}assets/ui/i-cog.webp`);
    case 'relic': return img(`${B}assets/relics/${army.relics[0] ?? army.offer?.find((x) => x in RELICS) ?? 'bell'}.webp`);
    case 'gear': return img(`${B}assets/equipment/armorPiercer.webp`);
    case 'formation': return img(formArt('loose'));
    case 'doctrine': { const d = army.docOffer?.[0] ?? DOCTRINE_LIST[0], box = el('div', { className: 'svg' }); box.innerHTML = DOCTRINE_ART[d]; return box; }
    case 'house': { const o = houseOf(realmOf(army.route)); return img((CRESTS as readonly string[]).includes(o) ? crestSrc(o as (typeof CRESTS)[number]) : `${B}assets/crests/crown.webp`); }
    case 'perk': return img(`${B}assets/${RUN_PERKS.renown.art}`);
  }
}
function showGuide(step: GuideStep) {
  const g = GUIDE_INFO[step], n = (army.guide?.indexOf(step) ?? 0) + 1, next = GUIDE_STEPS.find((x) => !army.guide?.includes(x)); // counted as opened; next, the first still shut
  const overlay = el('div', { className: 'game-confirm-overlay tip-overlay guide-overlay' });
  const ok = el('button', { type: 'button', className: 'primary game-confirm-accept' }, '알겠다');
  const pics = g.pics?.() ?? [];
  overlay.append(el('section', { className: 'game-confirm-dialog run-perk-dialog guide-dialog deed-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: g.title },
    el('small', { className: 'game-confirm-kicker' }, `새 기능 열림 · ${g.where}`),
    el('div', { className: 'deed-stage' }, el('i', { className: 'deed-rays', ariaHidden: 'true' }), el('div', { className: `deed-art guide-art ${step}` }, guideArt(step)), el('i', { className: 'deed-lock', ariaHidden: 'true' }, '🔓')),
    el('h2', {}, g.title), el('p', { className: 'guide-line' }, g.line),
    ...(pics.length ? [el('div', { className: 'run-perk-cards guide-cards' }, ...pics.map(([src, name, note]) => el('div', { className: 'run-perk-card' }, el('img', { className: 'run-perk-art', src, alt: '' }), el('strong', {}, name), el('small', {}, note))))] : []),
    el('p', { className: 'guide-step' }, `입문 해금 ${n} / ${GUIDE_STEPS.length}`, ...(next ? [' · 다음: ', el('b', {}, GUIDE_INFO[next].where), `에서 ${GUIDE_INFO[next].title}`] : [' · 모든 기능이 열렸다'])),
    el('div', { className: 'game-confirm-actions' }, ok)));
  const shown = performance.now(), settled = () => performance.now() - shown > TIP_HOLD_MS; // a click meant for the screen beneath does not close it unread
  const close = () => { if (!settled()) return; overlay.remove(); flushTips(); };
  ok.onclick = close;
  document.body.append(overlay);
  sfx.ui('item'); ok.focus();
}
/** 해금: the chapter whose boss has just fallen for the first time; its window comes up on the next calm screen. */
let poolNews = 0;
function showPool(stage: number) {
  const { relics, doctrines } = opensAt(stage);
  const overlay = el('div', { className: 'game-confirm-overlay tip-overlay guide-overlay' });
  const ok = el('button', { type: 'button', className: 'primary game-confirm-accept' }, '확인');
  const card = (svg: string, name: string, note: string, cls: string) => { const art = el('i', { className: 'art' }); art.innerHTML = svg; return el('div', { className: `pool-card ${cls}`, title: note }, art, el('b', {}, name)); };
  const row = (name: string, cards: HTMLElement[]) => cards.length ? [el('h3', { className: 'pool-head' }, name), el('div', { className: 'pool-cards' }, ...cards)] : [];
  overlay.append(el('section', { className: 'game-confirm-dialog run-perk-dialog pool-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '새로 열림' },
    el('small', { className: 'game-confirm-kicker' }, `${stage}장 보스 첫 처치`), el('h2', {}, '🔓 새로 열림'),
    ...row('교리', doctrines.map((d) => card(DOCTRINE_ART[d], DOCTRINES[d].name, DOCTRINES[d].who, 'doc'))),
    ...row('유물', relics.map((r) => card(RELIC_ART[r], RELICS[r].name, RELICS[r].note, 'rel'))),
    el('div', { className: 'game-confirm-actions' }, ok)));
  const shown = performance.now();
  ok.onclick = () => { if (performance.now() - shown <= TIP_HOLD_MS) return; overlay.remove(); flushTips(); };
  document.body.append(overlay);
  sfx.learned(); ok.focus();
}
/** The same on a run's closing page, where no calm screen follows. */
const poolLine = () => { const at = poolNews; poolNews = 0; if (!at) return []; const { relics, doctrines } = opensAt(at); return [el('div', { className: 'run-clear-message' }, el('b', {}, `🔓 ${[...doctrines.map((d) => DOCTRINES[d].name), ...relics.map((r) => RELICS[r].name)].join(' · ')} 해금`))]; };
const TIP_HOLD_MS = 600; // 첫 안내·해금 안내: 뜬 직후 이만큼은 버튼도 받지 않는다
let tipTimer = 0;
function flushTips() {
  clearTimeout(tipTimer);
  tipTimer = window.setTimeout(() => {
    if ((!tipQueue.length && !guideQueue.length && !poolNews) || fighting || !['map', 'village', 'setup', 'begin'].includes(runScreen)) return;
    if (document.querySelector('.game-confirm-overlay, .tip-overlay, .story') || !$('end').hidden) return;
    if (poolNews) { const at = poolNews; poolNews = 0; showPool(at); return; }
    if (guideQueue.length) { showGuide(guideQueue.shift()!); return; }
    const id = tipQueue.shift()!, t = TIPS[id];
    markTip(localStorage, id);
    const overlay = el('div', { className: 'game-confirm-overlay tip-overlay' });
    const ok = el('button', { type: 'button', className: 'primary game-confirm-accept' }, '알겠다');
    const off = el('button', { type: 'button', className: 'game-confirm-cancel tip-off' }, '안내 끄기');
    overlay.append(el('section', { className: 'game-confirm-dialog tip-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: t.title },
      tipCrest(id, t.crest),
      el('small', { className: 'game-confirm-kicker' }, t.kicker),
      el('h2', {}, t.title),
      el('ul', { className: 'tip-lines' }, ...t.lines.map((x) => el('li', {}, x))),
      el('div', { className: 'game-confirm-actions' }, off, ok)));
    // only its own buttons close it, and not in its first moment: a burst of clicks on the screen beneath must not wave it away unread
    const shown = performance.now(), settled = () => performance.now() - shown > TIP_HOLD_MS;
    const close = () => { if (!settled()) return; overlay.remove(); flushTips(); };
    ok.onclick = close;
    off.onclick = () => { if (!settled()) return; setTipsOff(localStorage, true); tipsInput.checked = false; tipQueue.length = 0; overlay.remove(); };
    document.body.append(overlay);
    sfx.ui('item');
    ok.focus();
  }, 450);
}
function confirmAbandonExpedition(): Promise<boolean> {
  return new Promise((resolve) => {
    const overlay = el('div', { className: 'game-confirm-overlay' });
    const dialog = el('section', { className: 'game-confirm-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '원정 포기 확인' });
    const crest = confirmCrest('flag', '⚑');
    const kicker = el('small', { className: 'game-confirm-kicker' }, 'RETREAT ORDERS');
    const title = el('h2', {}, '원정을 포기할까요?');
    const message = el('p', {}, '지금까지의 원정 기록과 진행 상황이 사라집니다. 정말 물러나시겠습니까?');
    const actions = el('div', { className: 'game-confirm-actions' });
    const cancel = el('button', { type: 'button', className: 'game-confirm-cancel' }, '계속 원정하기');
    const accept = el('button', { type: 'button', className: 'primary game-confirm-accept' }, '원정 포기');
    let settled = false;
    const finish = (answer: boolean) => {
      if (settled) return;
      settled = true;
      overlay.remove();
      resolve(answer);
    };
    cancel.onclick = () => finish(false);
    accept.onclick = () => finish(true);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) finish(false); });
    dialog.append(crest, kicker, title, message, actions);
    actions.append(cancel, accept);
    overlay.append(dialog);
    document.body.append(overlay);
    cancel.focus();
  });
}

/** 데이터 초기화: every stored key of the game but the settings (sound, graphics, controls), after a confirmation; then a fresh start. */
function resetKeys(keys: string[]) { return keys.filter((k) => /^isles[-.:]/.test(k) && !KEEP_KEYS.has(k)); }
function confirmResetData() {
  const overlay = el('div', { className: 'game-confirm-overlay' });
  const cancel = el('button', { type: 'button', className: 'game-confirm-cancel' }, '취소');
  const accept = el('button', { type: 'button', className: 'primary game-confirm-accept' }, '모두 지우기');
  const close = () => overlay.remove();
  cancel.onclick = close;
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  accept.onclick = () => {
    const keys = resetKeys(Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? ''));
    for (const k of keys) localStorage.removeItem(k);
    void mirrorNow(localStorage, __VERSION__).finally(() => location.reload()); // the save file too, or it would bring everything back
  };
  overlay.append(el('section', { className: 'game-confirm-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '데이터 초기화 확인' },
    confirmCrest('flag', '⚑'), el('small', { className: 'game-confirm-kicker' }, '되돌릴 수 없음'), el('h2', {}, '진행 데이터를 모두 지울까요?'),
    el('p', {}, '진행 중인 원정, 전역 기록, 난이도 해금, 도감, 전설의 용사, 안내 기록이 사라집니다. 소리·그래픽·조작 설정은 남습니다.'),
    el('div', { className: 'game-confirm-actions' }, cancel, accept)));
  document.body.append(overlay);
  cancel.focus();
}
$('reset-data').onclick = () => { sfx.ui('click'); confirmResetData(); };
// 0.244.3 저장 관리: export, import, the save folder, and when the run was last saved
function saveInfo() {
  const info = document.getElementById('save-info'); if (!info) return;
  if (lastSaved === undefined) { load(localStorage); if (loadReport.t) lastSaved = loadReport.t; }
  info.textContent = `원정 ${ago(lastSaved)}${hasSaveFile ? ' · 저장 파일: 문서\\ISLES\\save.json' : ''}`;
}
$('save-folder').hidden = !hasSaveFile;
$('save-folder').onclick = async () => { sfx.ui('click'); const at = await openSaveFolder(); if (at) toast('저장 폴더: ' + at); };
$('save-export').onclick = async () => {
  sfx.ui('click');
  try { keep(); const at = await exportSave(localStorage, __VERSION__); toast(hasSaveFile ? '저장을 내보냈습니다: ' + at : '저장 파일을 내려받았습니다: ' + at); }
  catch { toast('저장 내보내기에 실패했습니다'); }
};
$('save-import').onclick = () => { sfx.ui('click'); $<HTMLInputElement>('save-import-file').click(); };
$<HTMLInputElement>('save-import-file').onchange = async (ev) => {
  const input = ev.target as HTMLInputElement, file = input.files?.[0]; input.value = '';
  if (!file) return;
  const got = unpackSave(await file.text());
  if (typeof got === 'string') { toast(got); return; }
  const overlay = el('div', { className: 'game-confirm-overlay' });
  const cancel = el('button', { type: 'button', className: 'game-confirm-cancel' }, '취소');
  const accept = el('button', { type: 'button', className: 'primary game-confirm-accept' }, '불러오기');
  cancel.onclick = () => overlay.remove();
  accept.onclick = () => {
    try { applySave(localStorage, got.data, resetKeys(storageKeys())); } catch { overlay.remove(); toast('저장 공간이 부족해 불러오지 못했습니다'); return; }
    void mirrorNow(localStorage, __VERSION__).finally(() => location.reload());
  };
  const when = got.saved ? new Date(got.saved).toLocaleString('ko-KR') : '알 수 없음';
  overlay.append(el('section', { className: 'game-confirm-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '저장 불러오기 확인' },
    confirmCrest('flag', '⚑'), el('small', { className: 'game-confirm-kicker' }, '저장 불러오기'), el('h2', {}, '이 저장으로 바꿀까요?'),
    el('p', {}, `${when}에 내보낸 저장${got.version ? ` (v${got.version})` : ''}입니다. 지금의 원정·기록·해금은 이 저장의 내용으로 바뀝니다.`),
    el('div', { className: 'game-confirm-actions' }, cancel, accept)));
  document.body.append(overlay);
  cancel.focus();
};

/** 항해: the sea chart, the ship to this chapter's island, then the chapter's story over it. 4장: to the old capital, under 검은왕관's story and crossing theme. */
async function voyageInto(realm: Realm) {
  const ch = army.route.chapter, crown = ch === 4;
  const past: Isle[] = Array.from({ length: ch - 1 }, (_, i) => (i === 0 ? army.ch1Realm ?? 'dead' : drawRealm(army.seed, i + 1)));
  const names: Partial<Record<Isle, string>> = { ...Object.fromEntries(Object.entries(REALMS).map(([k, d]) => [k, d.name])), lion: '황금사자 왕가', wolf: '푸른늑대 칸국', capital: '옛 왕도' };
  musicHeld = true; sfx.musicOut(); sfx.mapMusicOut(); // the realm's theme would tell where the ship is going
  if (ch === 1) {
    const fled = skipEscapePrologue;
    skipEscapePrologue = false;
    if (!fled) await playStory('prologue');
  }
  let close: () => void;
  try { close = await sail(ch, crown ? 'capital' : realm, past, names); } finally { musicHeld = false; }
  const story = playStory(crown ? 'crown' : realm); // the story's black screen is up at once, so the chart can go
  close();
  sfx.mapMusicIn(crown ? 'crown' : realm); // the theme begins with the story
  await story;
}
/** The chapter's general is down and another chapter waits (개발자 모드 too, short of the last). */
const nextChapterDue = () => finished(army.route) && !!here()?.cleared && !(army.route.chapter === 3 && army.endAt3) && army.route.chapter < (army.developerMode ? CAMPAIGN.chapters : CAMPAIGN.released);
/** Past a chapter's general: the next chapter's map, and a word on where the army has come to. */
async function enterNextChapter() {
  if (army.route.chapter === 3 && !army.developerMode && army.endAt3 === undefined) { // 3장의 끝 (the results read, the reward taken): on to the old capital, or home
    const on = await askOldCapital();
    if (!on) return endVoyageAt3();
    army.endAt3 = false;
  }
  const nextCh = army.route.chapter + 1;
  army.ally = nextCh <= 3 && peoplesDrawn() ? await chooseAlly(nextCh) : undefined; // 2장·3장 each begin with a people chosen to march with; 4장 goes by whose men serve in the army
  nextChapter(army, army.ally);
  if (army.ally) await revealPeoples(nextCh, army.ally, routePeoples(army.route).filter((o) => o !== army.ally));
  keep('map');
  holdRibbon = true;
  const realm = realmOf(army.route), d = REALMS[realm];
  const sailing = voyageInto(realm); // the chart covers the screen first, the map is set up under it
  showMap();
  await sailing;
  const overlay = el('div', { className: 'game-confirm-overlay chapter-intro' });
  const go = el('button', { type: 'button', className: 'primary game-confirm-accept' }, '출정');
  overlay.append(el('section', { className: `game-confirm-dialog realm-${realm}`, role: 'dialog', ariaModal: 'true', ariaLabel: `${army.route.chapter}장` },
    ...(realm === 'dead' || army.route.chapter === 4 ? [] : [el('img', { className: 'chapter-scene', src: `${import.meta.env.BASE_URL}assets/${realm === 'north' ? 'ui/scene-north' : realm === 'white' ? 'story/white-1' : `story/${realm}-2`}.webp`, alt: '' })]),
    confirmCrest('anchor', '⚓'),
    el('small', { className: 'game-confirm-kicker' }, `${army.route.chapter}장`),
    el('h2', {}, army.route.chapter === 4 ? '검은왕관의 해안' : d.name),
    el('p', {}, army.route.chapter === 4 ? '옛 왕도로 가는 마지막 해안을 검은왕관 수비군이 막고 있다. 두 방어선을 돌파하고 고지의 거점을 점령하라.' : d.intro),
    el('p', { className: 'chapter-gift' }, `금화 +${CAMPAIGN.chapterGold} · 부상자 회복`),
    el('p', { className: 'chapter-gift' }, `부대 정원 ${capsOf(army).army}명 · 출전 ${capsOf(army).muster}명`),
    el('div', { className: 'game-confirm-actions' }, go)));
  go.onclick = () => { overlay.remove(); holdRibbon = false; announceChapter(); };
  document.body.append(overlay);
  go.focus();
}

/** The ending's theme, once a run is won (played over the results and the ending's scenes). */
let endingTrack: 'crownEnding' | 'crownHome' | null = null;
/** 3장 보스를 쓰러뜨린 뒤: into the old capital (4장, the true ending), or the voyage ends here. */
function askOldCapital(): Promise<boolean> {
  return new Promise((resolve) => {
    const overlay = el('div', { className: 'game-confirm-overlay chapter-intro' });
    const open = CAMPAIGN.ch4Open;
    const way = (cls: string, name: string, note: string, shut = false) => el('button', { type: 'button', className: cls, disabled: shut }, el('b', {}, name), el('small', {}, note));
    const end = way(open ? 'game-confirm-cancel' : 'primary game-confirm-accept', '여정 종료', '원정 클리어로 기록');
    const on = way(open ? 'primary game-confirm-accept' : 'game-confirm-cancel', '4장 · 옛 왕도', open ? '마지막 원정으로 진입' : '🔒 현재 진입 불가', !open);
    overlay.append(el('section', { className: 'game-confirm-dialog realm-crown ask-3', role: 'dialog', ariaModal: 'true', ariaLabel: '3장 돌파' },
      confirmCrest('anchor', '⚓'),
      el('h2', {}, '3장 돌파!'),
      el('p', {}, '여기서 여정을 마칠까요?'),
      el('div', { className: 'game-confirm-actions' }, end, on)));
    const pick = (v: boolean) => { overlay.remove(); resolve(v); };
    on.onclick = () => { if (open) pick(true); }; end.onclick = () => pick(false);
    document.body.append(overlay);
    (open ? on : end).focus();
  });
}
/** 여정을 마무리 (3장의 끝): the run is cleared and kept, a legend may be named, and the plain ending's scenes play; then the closing page. */
async function endVoyageAt3() {
  army.endAt3 = true;
  if (!campaignWon(army)) { showMap(); return; }
  endingTrack = 'crownHome';
  if (!army.developerMode) noteCleared(army.level ?? 1); // 승천: the next level opens
  const legendPick = !army.developerMode ? army.soldiers.filter(canBeLegend) : [];
  if (tracking()) { archive(army, 'clear'); army.runHistory!.ended ??= Date.now(); }
  drop();
  await playStory('home');
  const next = $<HTMLButtonElement>('next'), again = $<HTMLButtonElement>('again');
  $('end-title').textContent = '여정을 마무리했습니다';
  $('end-body').replaceChildren(el('div', { className: 'run-clear-message' }, el('b', {}, '원정 클리어'), el('p', {}, '정착할 땅을 찾아 긴 여정을 마무리했다.')), ...newPeoplesLine(), ...poolLine(),
    el('p', { className: 'sub' }, `섬 ${army.island - 1}곳 · 장수 ${army.heroes.length}명 · 병사 ${army.soldiers.length}명`));
  next.hidden = true; again.hidden = false; again.innerHTML = '새로 시작';
  show('end');
  if (legendPick.length) setTimeout(() => pickLegend(legendPick, army.level ?? 1), 900);
}
function confirmNewExpedition(): Promise<boolean> {
  return new Promise((resolve) => {
    const overlay = el('div', { className: 'game-confirm-overlay' });
    const dialog = el('section', { className: 'game-confirm-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '새 원정 확인' });
    const crest = el('div', { className: 'game-confirm-crest', ariaHidden: 'true' }, '⚔');
    const kicker = el('small', { className: 'game-confirm-kicker' }, 'EXPEDITION ORDERS');
    const title = el('h2', {}, '새 원정을 시작할까요?');
    const message = el('p', {}, developerUnlocked ? '기존 개발 원정만 삭제됩니다. 일반 원정은 유지됩니다.' : '진행 중인 원정은 사라집니다. 지금까지의 여정은 되돌릴 수 없습니다.');
    const actions = el('div', { className: 'game-confirm-actions' });
    const cancel = el('button', { type: 'button', className: 'game-confirm-cancel' }, '돌아가기');
    const accept = el('button', { type: 'button', className: 'primary game-confirm-accept' }, '새 원정 시작');
    let settled = false;
    const finish = (answer: boolean) => {
      if (settled) return;
      settled = true;
      overlay.remove();
      resolve(answer);
    };
    cancel.onclick = () => finish(false);
    accept.onclick = () => finish(true);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) finish(false); });
    dialog.append(crest, kicker, title, message, actions);
    actions.append(cancel, accept);
    overlay.append(dialog);
    document.body.append(overlay);
    accept.focus();
  });
}
/** Windows app, title screen, Esc: 게임을 종료할까요? Yes closes the game (the run is already saved at the title). */
function confirmQuit() {
  if (document.querySelector('.game-confirm-overlay')) return;
  const overlay = el('div', { className: 'game-confirm-overlay' });
  const dialog = el('section', { className: 'game-confirm-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '게임 종료 확인' });
  const no = el('button', { type: 'button', className: 'game-confirm-cancel' }, '아니요');
  const yes = el('button', { type: 'button', className: 'primary game-confirm-accept' }, '예');
  no.onclick = () => overlay.remove();
  yes.onclick = async () => {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    await getCurrentWindow().close();
  };
  overlay.addEventListener('click', (event) => { if (event.target === overlay) overlay.remove(); });
  dialog.append(confirmCrest('anchor', '⚓'), el('h2', {}, '종료하시겠습니까?'),
    el('p', {}, '진행 상황은 저장되어 있습니다.'), el('div', { className: 'game-confirm-actions' }, no, yes));
  overlay.append(dialog);
  document.body.append(overlay);
  yes.focus();
}
$('title-quit').hidden = !('__TAURI_INTERNALS__' in window); // a web page cannot close its own tab
$('title-quit').onclick = () => confirmQuit();
const loadTold = new Set<string>();
/** What loading found, told once a session: recovered from a backup, or a save that cannot be read (kept aside). */
function reportLoad() {
  if (loadReport.t) lastSaved = loadReport.t;
  const say = (k: string, text: string) => { if (!loadTold.has(k)) { loadTold.add(k); setTimeout(() => toast(text), 600); } };
  if (loadReport.recovered) say('rec', '저장 파일이 손상되어 직전 정상 저장에서 복구했습니다');
  if (loadReport.problem === 'future') say('future', '이 원정 저장은 더 새로운 버전에서 만들어져 불러올 수 없습니다. 원본은 따로 보관해 두었습니다');
  if (loadReport.problem === 'corrupt') say('bad', '원정 저장이 손상되어 불러올 수 없습니다. 원본은 따로 보관해 두었습니다 (설정 › 기타 › 저장 내보내기에 포함)');
}
function updateTitleCampaignButtons() {
  const saved = load(localStorage, developerUnlocked);
  reportLoad();
  $('continue').hidden = !saved;
  $('continue').textContent = developerUnlocked ? '개발 원정 이어하기' : '이어하기';
  if (saved && loadReport.t) $('continue').append(el('small', { className: 'continue-stamp' }, ago(loadReport.t))); // 마지막 저장, on the same line
  $('new-run').textContent = developerUnlocked ? '개발 원정 시작' : '새로 시작';
}
$('new-run').onclick = () => beginExpedition(false);
async function beginExpedition(fromEscape: boolean) {
  const saved = load(localStorage, developerUnlocked);
  if (!saved || await confirmNewExpedition()) { if (saved && !saved.army.developerMode) { beginHistory(saved.army, true); const attempts = saved.army.runHistory?.nodes.flatMap(n => n.attempts) ?? []; archive(saved.army, attempts.at(-1)?.won === false ? 'defeat' : 'abandoned'); } drop(developerUnlocked); const lv = await pickDifficulty(); if (lv === null) return; const peoples = developerUnlocked || foeSlots(clearedLevel()) ? await pickPeoples() : openPeoples(clearedLevel()); if (peoples) { skipEscapePrologue = fromEscape; startNewMap(lv, peoples); } }
}
$('continue').onclick = async () => {
  const saved = load(localStorage, developerUnlocked);
  if (!saved) return showTitle();
  army = saved.army;
  beginHistory(army, true);
  if (!army.developerMode) for (const id of EQUIPMENT_LIST) if ((army.equipmentInventory?.[id] ?? 0) > 0 || [...army.soldiers,...army.heroes].some((x) => x.equipment === id)) noteEquipment(localStorage, id);
  runSeed = army.seed;
  if (army.docSwap) { takeSwap(army); keep(saved.at); }
  const p = here();
  if (spoilsDue()) showSpoils();
  else if (saved.at === 'here' && p) p.type === 'village' ? showVillage(p) : p.type === 'camp' || p.type === 'event' ? showStop(p) : showSetup(true);
  else if (nextChapterDue()) void enterNextChapter();
  else showMap();
};
// settings: which side the 부대 cards and the 명령 buttons stand on in a fight (a phone held in both hands)
type Hand = 'left' | 'right';
const handOf = (): Hand => { try { return localStorage.getItem('isles-hand') === 'right' ? 'right' : 'left'; } catch { return 'left'; } };
document.documentElement.dataset.hand = handOf();
document.documentElement.dataset.minimap = (() => { try { return localStorage.getItem('isles-minimap') === 'left' ? 'left' : 'right'; } catch { return 'right'; } })(); // 0.197: which corner the battle minimap sits in
// 소리: four sliders, kept between visits (the music's waits for music)
for (const r of $('vol-pick').querySelectorAll<HTMLInputElement>('input[data-vol]')) {
  const k = r.dataset.vol as VolumeKey, out = r.nextElementSibling as HTMLOutputElement;
  const show = () => { out.textContent = r.value; r.style.setProperty('--v', `${r.value}%`); };
  r.value = String(Math.round(sfx.vol[k] * 100)); show();
  r.oninput = () => { sfx.setVolume(k, Number(r.value) / 100); show(); };
  r.onchange = () => { if (k === 'ui' || k === 'master') sfx.ui('click'); };
}
// 화면 이동 속도 (Windows 설정): the edge and arrow-key scroll, 30–250% of the usual 700 px/s
let panSpeed = Math.min(2.5, Math.max(0.3, Number(localStorage.getItem('isles-pan')) || 1));
{
  const bg = $<HTMLInputElement>('bg-mute');
  bg.checked = sfx.bgMute;
  bg.onchange = () => sfx.setBgMute(bg.checked);
  const r = $<HTMLInputElement>('pan-speed'), out = r.nextElementSibling as HTMLOutputElement;
  const show = () => { out.textContent = `${r.value}%`; r.style.setProperty('--v', `${((Number(r.value) - 30) / 220) * 100}%`); };
  r.value = String(Math.round(panSpeed * 100)); show();
  r.oninput = () => { panSpeed = Number(r.value) / 100; show(); try { localStorage.setItem('isles-pan', String(panSpeed)); } catch { /* this visit only */ } };
}
// 보스 패턴 안내: by default only for a boss not yet beaten on this device; ticked, every time
const bossTipsInput = $<HTMLInputElement>('boss-tips');
bossTipsInput.checked = localStorage.getItem('isles-boss-tips') === '1';
bossTipsInput.onchange = () => { try { localStorage.setItem('isles-boss-tips', bossTipsInput.checked ? '1' : '0'); } catch { /* this visit only */ } };
const bossBeaten = new Set<string>((() => { try { return JSON.parse(localStorage.getItem('isles-boss-beaten') ?? '[]') as string[]; } catch { return []; } })());
const beatBosses = (kinds: string[]) => { for (const k of kinds) bossBeaten.add(k); try { localStorage.setItem('isles-boss-beaten', JSON.stringify([...bossBeaten])); } catch { /* this visit only */ } };
const bossTipFor = (kind: string) => bossTipsInput.checked || !bossBeaten.has(kind);
// 처음 안내: on unless turned off; turned on again, every tip shows again from the start
const tipsInput = $<HTMLInputElement>('first-tips');
tipsInput.checked = !tipsOff(localStorage);
tipsInput.onchange = () => { setTipsOff(localStorage, !tipsInput.checked); if (tipsInput.checked) resetTips(localStorage); };
const orderNoteInput = $<HTMLInputElement>('order-note'); // 명령 지점 지형 안내: on unless turned off
orderNoteInput.checked = localStorage.getItem('isles-order-note') !== '0';
orderNoteInput.onchange = () => { try { localStorage.setItem('isles-order-note', orderNoteInput.checked ? '1' : '0'); } catch { /* this visit only */ } };
const gearTagInput = $<HTMLInputElement>('gear-tag'); // 머리 위 장비 표시: on unless turned off
gearTagInput.checked = GEAR_TAG.on;
gearTagInput.onchange = () => { GEAR_TAG.on = gearTagInput.checked; try { localStorage.setItem('isles-gear-tag', GEAR_TAG.on ? '1' : '0'); } catch { /* this visit only */ } };
const terrainAidInput = $<HTMLInputElement>('terrain-aid');
terrainAidInput.checked = localStorage.getItem('isles-terrain-aid') === '1';
view.setTerrainAid(terrainAidInput.checked);
terrainAidInput.onchange = () => {
  view.setTerrainAid(terrainAidInput.checked);
  try { localStorage.setItem('isles-terrain-aid', terrainAidInput.checked ? '1' : '0'); } catch { /* this visit only */ }
};
const alwaysConfineInput = $<HTMLInputElement>('always-confine');
let alwaysConfine = localStorage.getItem('isles-always-confine') === '1';
alwaysConfineInput.checked = alwaysConfine;
alwaysConfineInput.onchange = () => {
  alwaysConfine = alwaysConfineInput.checked;
  try { localStorage.setItem('isles-always-confine', alwaysConfine ? '1' : '0'); } catch { /* this visit only */ }
  if (!alwaysConfine && !fighting) releasePointerLock();
  syncAppCursorGrab();
};
const handPick = () => { for (const b of $('hand-pick').querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-checked', String(b.dataset.hand === document.documentElement.dataset.hand)); };
for (const b of $('hand-pick').querySelectorAll<HTMLElement>('button')) b.onclick = () => {
  document.documentElement.dataset.hand = b.dataset.hand!;
  try { localStorage.setItem('isles-hand', b.dataset.hand!); } catch { /* storage blocked: this visit only */ }
  handPick();
};
const minimapPick = () => { for (const b of $('minimap-pick').querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-checked', String(b.dataset.side === document.documentElement.dataset.minimap)); };
for (const b of $('minimap-pick').querySelectorAll<HTMLElement>('button')) b.onclick = () => {
  document.documentElement.dataset.minimap = b.dataset.side!;
  try { localStorage.setItem('isles-minimap', b.dataset.side!); } catch { /* this visit only */ }
  minimapPick();
};
/** 글자 크기: every font size the stylesheets give in px, scaled (the layout itself stays as it is). 보통 (1.1) is the default. */
const TEXT_SIZES = [1, 1.1, 1.2]; // 1.35 broke the codex's cards and tabs into two lines
let textSize = 1.1;
try { const v = Number(localStorage.getItem('isles-text-size')); if (TEXT_SIZES.includes(v)) textSize = v; } catch { /* private mode */ }
const baseFont = new WeakMap<CSSStyleRule, number>();
function applyTextSize() {
  const walk = (rules: CSSRuleList) => {
    for (const r of Array.from(rules)) {
      if (r instanceof CSSStyleRule) {
        let px = baseFont.get(r);
        if (px === undefined) { const m = /^([\d.]+)px$/.exec(r.style.fontSize); if (!m) continue; px = Number(m[1]); baseFont.set(r, px); }
        r.style.fontSize = `${+(px * textSize).toFixed(2)}px`;
      } else if ('cssRules' in r) walk((r as CSSGroupingRule).cssRules);
    }
  };
  for (const sheet of Array.from(document.styleSheets)) { try { walk(sheet.cssRules); } catch { /* a sheet from another site (the fonts) */ } }
  for (const b of $('text-size-pick').querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-checked', String(Number(b.dataset.text) === textSize));
}
// 0.244.4 언어: the languages on offer (Korean for now); choosing one starts the game again in it
for (const l of LANGS) {
  const b = el('button', { type: 'button', role: 'radio' }, el('b', {}, l.name), el('small', {}, l.sub));
  b.setAttribute('aria-checked', String(l.id === lang));
  b.onclick = () => { sfx.ui('click'); setLang(l.id); };
  $('lang-pick').append(b);
}
void initI18n();
for (const b of $('text-size-pick').querySelectorAll<HTMLElement>('button')) b.onclick = () => {
  textSize = Number(b.dataset.text);
  try { localStorage.setItem('isles-text-size', String(textSize)); } catch { /* visit only */ }
  applyTextSize();
};
applyTextSize();
const cursorSizePick = () => { for (const b of $('cursor-size-pick').querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-checked', String(Number(b.dataset.size) === cursorSize)); };
for (const b of $('cursor-size-pick').querySelectorAll<HTMLElement>('button')) b.onclick = () => {
  const size = Number(b.dataset.size) as CursorSize;
  try { localStorage.setItem('isles-cursor-size', String(size)); } catch { /* this visit only */ }
  applyCursorSize(size); cursorSizePick();
};
let groundClick: GroundClick = groundClickOf(localStorage.getItem('isles-ground-click')); // 땅 우클릭
const groundPick = () => {
  for (const b of $('ground-pick').querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-checked', String(b.dataset.ground === groundClick));
  for (const n of document.querySelectorAll<HTMLElement>('[data-ground-help]')) n.hidden = n.dataset.groundHelp !== groundClick;
};
for (const b of $('ground-pick').querySelectorAll<HTMLElement>('button')) b.onclick = () => {
  groundClick = groundClickOf(b.dataset.ground ?? null);
  try { localStorage.setItem('isles-ground-click', groundClick); } catch { /* this visit only */ }
  groundPick();
};
groundPick();
const glowPick = () => { for (const b of $('glow-pick').querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-checked', String((b.dataset.glow === 'on') === HIT_GLOW.on)); };
for (const b of $('glow-pick').querySelectorAll<HTMLElement>('button')) b.onclick = () => {
  HIT_GLOW.on = b.dataset.glow === 'on';
  try { localStorage.setItem('isles-hitglow', HIT_GLOW.on ? '1' : '0'); } catch { /* storage blocked: this visit only */ }
  glowPick();
};
// 자동 is the default (0.216.5): resolution follows the frame rate; a saved pick stays.
type GraphicsQuality = 'auto' | 'low' | 'standard' | 'high';
const qualityValues: GraphicsQuality[] = ['auto', 'low', 'standard', 'high'];
const savedQuality = localStorage.getItem('isles-quality') as GraphicsQuality;
let quality: GraphicsQuality = qualityValues.includes(savedQuality) ? savedQuality : 'auto'; // never picked: 자동 (resolution follows the frame rate), on a phone or a PC
let autoCap = 1, autoChangedAt = 0;
let idleQuality = false; // 배경(idle) 렌더 전용 저품질: 전투·데모로 돌아가면 qualityPick()으로 복원
/** 자동: a big screen (fullscreen on a 1440p or 4K monitor) starts no heavier than about a 1080p window's worth of pixels;
 *  the frame rate can raise it from there (전체화면 버벅임) */
const AUTO_PIXELS = 1920 * 1200;
const autoBudget = () => Math.max(.6, Math.sqrt(AUTO_PIXELS / Math.max(1, innerWidth * innerHeight)));
const phone = matchMedia('(pointer: coarse)').matches;
const autoStart = () => { autoCap = Math.min(devicePixelRatio, phone ? 1.25 : 2, autoBudget()); autoChangedAt = performance.now(); }; // 폰: a small screen held close needs far fewer pixels, and its GPU is the bottleneck
autoStart();
let autoSize = innerWidth * innerHeight;
addEventListener('resize', () => { const px = innerWidth * innerHeight; if (quality === 'auto' && Math.abs(px - autoSize) > autoSize * .2) { autoSize = px; autoStart(); qualityPick(); } });
const perfEnabled = $<HTMLInputElement>('perf-enabled');
perfEnabled.checked = localStorage.getItem('isles-perf') === '1';
const qualityPick = () => {
  for (const b of $('quality-pick').querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-checked', String(b.dataset.quality === quality));
  setTerrainDetail(quality === 'low' || (quality === 'auto' && phone) ? .7 : 1);
  if (idleQuality) { view.setQuality(1, 1024, false); return; } // 배경 렌더 중에는 낮은 해상도·그림자로 (복귀 시 다시 호출돼 복원)
  view.setQuality(quality === 'low' ? 1 : quality === 'standard' ? 1.5 : quality === 'auto' ? autoCap : 2, quality === 'low' || (quality === 'auto' && (matchMedia('(pointer: coarse)').matches || autoCap < 1)) ? 1024 : 2048, quality === 'high'); // 그림자: every part of a soldier only on 고품질
};
for (const b of $('quality-pick').querySelectorAll<HTMLElement>('button')) b.onclick = () => {
  quality = b.dataset.quality as GraphicsQuality; autoStart();
  try { localStorage.setItem('isles-quality', quality); } catch { /* visit only */ }
  qualityPick();
};
perfEnabled.onchange = () => {
  try { localStorage.setItem('isles-perf', perfEnabled.checked ? '1' : '0'); } catch { /* visit only */ }
  if (!perfEnabled.checked) $('perf-stats').hidden = true;
};
qualityPick();
/** 배경 렌더 품질 전환: 메뉴·보상·결과 화면 뒤 전장은 pixelRatio 1·그림자 1024로, 전투 화면은 설정 그대로. */
const setIdleQuality = (idle: boolean) => { if (idle === idleQuality) return; idleQuality = idle; qualityPick(); };
// The Windows app's screen: fullscreen, or a window of one of three sizes (설정 화면 모드); the pointer is always held
// inside the game. A size is in screen pixels, kept within the monitor, and the window is centred on it
const WIN_MODES = ['full', '1280x720', '1600x900', '1920x1080'] as const;
type WinMode = typeof WIN_MODES[number];
const savedWin = localStorage.getItem('isles-window');
let winMode: WinMode = (WIN_MODES as readonly string[]).includes(savedWin ?? '') ? savedWin as WinMode : savedWin === 'window' ? '1280x720' : 'full';
const savedWindowed = localStorage.getItem('isles-windowed');
let lastWindowMode: Exclude<WinMode, 'full'> =
  (WIN_MODES as readonly string[]).includes(savedWindowed ?? '') && savedWindowed !== 'full'
    ? savedWindowed as Exclude<WinMode, 'full'>
    : winMode === 'full' ? '1600x900' : winMode;
const winPick = () => { for (const b of $('win-pick').querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-checked', String(b.dataset.win === winMode)); };
let appGrabState: boolean | null = null;
// 알트탭: the window out of front lets the mouse go at once (Windows keeps a grab across a focus change otherwise), takes it back on return
let appFocused = document.hasFocus();
addEventListener('blur', () => { appFocused = false; syncAppCursorGrab(); });
addEventListener('focus', () => { appFocused = true; syncAppCursorGrab(); });
document.addEventListener('visibilitychange', () => { appFocused = !document.hidden && document.hasFocus(); syncAppCursorGrab(); });
if ('__TAURI_INTERNALS__' in window) void import('@tauri-apps/api/window').then(({ getCurrentWindow }) => getCurrentWindow().onFocusChanged(({ payload }) => { appFocused = payload; syncAppCursorGrab(); })).catch(() => {}); // the window's own word, where the page's blur comes late
function syncAppCursorGrab() {
  if (!('__TAURI_INTERNALS__' in window)) return;
  const wanted = (fighting || alwaysConfine) && appFocused;
  if (appGrabState === wanted) return;
  appGrabState = wanted;
  void import('@tauri-apps/api/window').then(({ getCurrentWindow }) => getCurrentWindow().setCursorGrab(wanted)).catch(() => {});
}
async function appScreen(resize: boolean) {
  const { getCurrentWindow, currentMonitor, PhysicalSize } = await import('@tauri-apps/api/window');
  const w = getCurrentWindow();
  if (resize) {
    await w.setFullscreen(winMode === 'full').catch(() => {});
    if (winMode !== 'full') {
      const [wd, ht] = winMode.split('x').map(Number);
      const m = await currentMonitor().catch(() => null);
      const k = m ? Math.min(1, (m.size.width * 0.96) / wd, (m.size.height * 0.9) / ht) : 1; // a size bigger than the screen shrinks to fit
      await w.unmaximize().catch(() => {});
      await w.setSize(new PhysicalSize(Math.round(wd * k), Math.round(ht * k))).catch(() => {});
      await w.center().catch(() => {});
    }
  }
  const grab = (fighting || alwaysConfine) && appFocused;
  await w.setCursorGrab(grab).catch(() => {});
  appGrabState = grab;
  if (resize && !(await w.isVisible().catch(() => true))) { await w.show().catch(() => {}); await w.setFocus().catch(() => {}); } // opened hidden: shown once sized
}
if ('__TAURI_INTERNALS__' in window) {
  document.documentElement.classList.add('app');
  for (const el of document.querySelectorAll<HTMLElement>('.app-only')) el.hidden = false;
  for (const b of $('win-pick').querySelectorAll<HTMLElement>('button')) b.onclick = () => {
    winMode = b.dataset.win as WinMode;
    if (winMode !== 'full') {
      lastWindowMode = winMode;
      localStorage.setItem('isles-windowed', lastWindowMode);
    }
    localStorage.setItem('isles-window', winMode);
    winPick();
    void appScreen(true);
  };
  void appScreen(true);
  addEventListener('focus', () => void appScreen(false)); // back from another program: hold the pointer again
}
// F11 toggles the game's own fullscreen mode. In the Windows app this uses Tauri's
// native window API; in a browser it requests page fullscreen when the browser permits it.
async function toggleGameFullscreen() {
  if ('__TAURI_INTERNALS__' in window) {
    if (winMode === 'full') winMode = lastWindowMode;
    else {
      lastWindowMode = winMode;
      localStorage.setItem('isles-windowed', lastWindowMode);
      winMode = 'full';
    }
    localStorage.setItem('isles-window', winMode);
    winPick();
    await appScreen(true);
    return;
  }
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
  else await document.documentElement.requestFullscreen?.().catch(() => {});
}
// 버그 제보 파일: 전투 중 F8 또는 퇴각 메뉴로 저장 (누구나), 개발자 패널 '기록'으로 열어 그대로 재생
let replayRush = 0; // 재생 빨리 감기: 한 화면에 더 돌릴 진행 호출 수
async function saveBugFile() {
  if (!fighting || !battle) { toast('전투 중에만 저장할 수 있습니다'); return; }
  const r = snapshot(battle, `${army.route.chapter}장 ${army.route.row + 1}번째 칸`);
  if (!r) { toast('이 전투는 기록되지 않았습니다 (연습·튜토리얼 전투)'); return; }
  try { const at = await exportBugFile(JSON.stringify(r)); toast(hasSaveFile ? '버그 제보 파일 저장: ' + at : '버그 제보 파일을 내려받았습니다: ' + at); }
  catch (e) { toast('버그 제보 파일 저장 실패: ' + String(e)); }
}
function startReplay(r: BugRec) {
  if (r.v !== __VERSION__) toast(`기록한 버전 ${r.v} · 지금 ${__VERSION__}: 다르면 장면이 어긋날 수 있습니다`);
  recStop();
  for (const k of ['wall', 'tower', 'stream'] as const) { if (r.dev?.[k] !== undefined) DEV_FEATURES[k] = r.dev[k]; else delete DEV_FEATURES[k]; }
  player = new Player(r); replayRush = 0;
  beforeFight = r.before;
  army = thaw(r.before); runSeed = army.seed;
  document.querySelectorAll('.game-confirm-overlay').forEach((o) => o.remove());
  for (const id of ['title', 'map', 'setup', 'village', 'end']) { const e = document.getElementById(id); if (e) e.hidden = true; }
  const go = player; player = null; // 시작 절차(용병 배치 등)는 평소처럼, 그다음부터 기록대로
  inkCover(() => {
    chargeTold = false; throwTold = false; bossTold.clear();
    attemptStart = army.runHistory?.elapsedMs ?? 0;
    $('retreat-flag').hidden = false;
    battle = fieldBattle(army);
    armMercs();
    view.show(battle);
    show('hud'); devWinButton();
    hudRelics(); doctrineBanner();
    fighting = true; paused = false; setPaused(false);
    select([]); renderCards();
    if (battle.island.coastAssault) landingIntro(battle);
    if (battle.island.clash) marchIntro(battle);
    if (battle.island.throne) throneTour(battle, () => view.playThroneIntro());
    if (battle.island.convoy || battle.island.street) throneTour(battle, () => view.playRoadIntro());
    recStop(); player = go;
    if (r.h0 && battleHash(battle) !== r.h0) toast('주의: 시작 장면이 기록과 다릅니다 (버전 차이일 수 있음)');
    toast(`버그 제보 재생 시작 · ${r.note ?? ''} · 저장 시점 ${Math.round(r.t ?? 0)}초`);
    inkReveal();
  });
}
function replayEnded() {
  const r = player!.r, same = r.hash && battleHash(battle) === r.hash;
  setPaused(true); replayRush = 0;
  toast(r.hash ? (same ? '재생 끝: 저장한 순간과 똑같은 장면입니다' : '재생 끝: 저장한 순간과 장면이 다릅니다 (버전 차이일 수 있음)') : '재생 끝');
}
const replayStatus = () => (player ? { calls: player.calls, total: player.total, rush: replayRush } : null);
addEventListener('keydown', (e) => {
  if (e.key !== 'F8' || e.repeat || !fighting) return;
  e.preventDefault(); e.stopImmediatePropagation(); void saveBugFile();
}, true);
/** 개발자 패널: 개발 원정이면 어디서든 F10 (편성 화면에는 단추도). */
function openDeveloperPanel() {
  let wasPaused = false;
  openDevPanel({
    allowed: () => !!(army?.developerMode || developerUnlocked || player),
    opened: () => { wasPaused = paused; if (fighting) setPaused(true); }, closed: () => { if (fighting && !wasPaused) setPaused(false); },
    army: () => army ?? null, battle: () => (fighting ? battle : null), save: () => keep(),
    refresh: () => { if (!$('setup').hidden) renderSetup(); else if (!fighting && !$('map').hidden) drawMap(); }, // 다시 그리기만: 지도 진입 처리(showMap)는 다시 하지 않는다
    label: (s) => ('name' in s ? s.name ?? '장수' : `${UNITS[s.kind].name} #${s.id}`), groups: TEST_GROUPS, realm: () => realmOf(army.route),
    act: (name, arg) => { if (fighting) devCmd(battle, name, arg); },
    replay: { open: (text) => { const r = parseBug(text); if (typeof r === 'string') return r; startReplay(r); return null; }, status: replayStatus, rush: (n) => { replayRush = n; }, save: () => { void saveBugFile(); } },
  });
}
addEventListener('keydown', (e) => {
  if (e.key !== 'F10' || e.repeat || !(army?.developerMode || developerUnlocked || player)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const open = document.querySelector<HTMLButtonElement>('.dev-panel .dev-units-head .primary');
  if (open) open.click(); else openDeveloperPanel(); // F10 다시 누르면 닫기
}, true);
addEventListener('keydown', (e) => {
  if (e.key !== 'F11' || e.repeat) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  void toggleGameFullscreen();
}, true);
let settingsPaused = false;
function openSettings() {
  saveInfo();
  if (!$('settings').hidden) return;
  handPick(); minimapPick(); cursorSizePick(); groundPick(); glowPick(); winPick(); alwaysConfineInput.checked = alwaysConfine;
  keyCapture = null; renderKeyBinds();
  renderDeveloperSetting();
  settingsPaused = paused;
  if (fighting) { setPaused(true); releasePointerLock(); held.clear(); }
  $('settings').hidden = false;
  document.body.classList.add('settings-open');
}
function renderDeveloperSetting() {
  const inTitle = !$('title').hidden;
  const enabled = inTitle ? developerUnlocked : !!army?.developerMode;
  const button = $<HTMLButtonElement>('developer-toggle');
  button.textContent = enabled ? '켜짐 · 끄기' : '켜기';
  button.disabled = !inTitle;
  button.setAttribute('aria-pressed', String(enabled));
  $('developer-pin-form').hidden = true;
  $<HTMLInputElement>('developer-pin').value = '';
  $('developer-status').textContent = !inTitle ? '메인 화면에서 변경 가능' : enabled ? '개발 원정 전용 저장 사용 중' : '일반 원정과 별도 저장';
}
$('developer-toggle').onclick = () => {
  if ($('title').hidden) return;
  if (developerUnlocked) {
    developerUnlocked = false; renderDeveloperSetting(); updateTitleCampaignButtons();
  } else {
    $('developer-pin-form').hidden = false;
    $<HTMLInputElement>('developer-pin').focus();
  }
};
$<HTMLFormElement>('developer-pin-form').onsubmit = e => {
  e.preventDefault();
  if ($('title').hidden) return;
  const input = $<HTMLInputElement>('developer-pin');
  if (input.value !== '6709') { $('developer-status').textContent = '비밀번호가 틀렸습니다.'; input.select(); return; }
  developerUnlocked = true; renderDeveloperSetting(); updateTitleCampaignButtons();
};
$('settings-btn').onclick = openSettings;
// 설정 탭: 조작 · 단축키 · 게임 · 그래픽 · 소리 · 기타; the last one picked is kept for next time
{
  const tabs = [...document.querySelectorAll<HTMLButtonElement>('#settings-tabs [data-tab]')];
  const pick = (t: string) => { $('settings').dataset.tab = t; for (const b of tabs) b.setAttribute('aria-selected', String(b.dataset.tab === t)); try { localStorage.setItem('isles.settingsTab', t); } catch { /* private mode */ } };
  for (const b of tabs) b.onclick = () => { pick(b.dataset.tab!); };
  let first = 'control'; try { first = localStorage.getItem('isles.settingsTab') ?? first; } catch { /* private mode */ }
  pick(tabs.some((b) => b.dataset.tab === first) ? first : 'control');
}
$('map-settings').onclick = openSettings;
$('battle-settings').onclick = () => { $<HTMLInputElement>('mute-all').checked = sfx.muted; openSettings(); };
$('map-home').onclick = () => showTitle(); // the run is saved: 이어하기 brings it back
/** The map's menu, on Esc or the ☰ plate: back to the title, settings, or giving the run up. */
$('map-menu').onclick = () => {
  if (document.querySelector('.game-confirm-overlay.map-menu')) return;
  const overlay = el('div', { className: 'game-confirm-overlay map-menu' });
  const close = () => overlay.remove();
  const go = (id: string) => () => { close(); $(id).click(); };
  const resume = el('button', { type: 'button', className: 'primary game-confirm-cancel' }, '원정 계속하기');
  resume.onclick = close;
  overlay.append(el('section', { className: 'game-confirm-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '메뉴' },
    el('small', { className: 'game-confirm-kicker' }, 'MENU'), el('h2', {}, '메뉴'), el('small', { className: 'save-stamp' }, ago(lastSaved)),
    el('div', { className: 'map-menu-list' }, resume,
      el('button', { type: 'button', onclick: go('map-home') }, '메인 화면으로'),
      el('button', { type: 'button', onclick: go('map-settings') }, '설정'),
      el('button', { type: 'button', className: 'danger', onclick: go('map-give-up') }, '원정 포기'))));
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  document.body.append(overlay);
  resume.focus();
};
// 원정 포기: from the map, after a confirmation; the run is recorded as abandoned and the save dropped
$('map-give-up').onclick = async () => {
  if (!(await confirmAbandonExpedition())) return;
  if (tutorial || practiceStage || testing) return showTitle(); // 연습 중에는 실제 저장 원정을 지우지 않음
  if (tracking()) { archive(army, 'abandoned'); army.runHistory!.ended ??= Date.now(); }
  const h = army.runHistory; drop(); await showRunSummary(h); showTitle();
};
// Reliable manual PWA updates: explicitly activate the waiting worker, then reload on controller change.
let swRegistration: ServiceWorkerRegistration | undefined;
let updateAvailable = false;
let updateBusy = false;
const updateButton = $<HTMLButtonElement>('update-check');
const updateStatus = $('update-status');
document.body.appendChild(updateStatus); // its own layer: centred on the screen, whatever the title card's layout does to the boxes inside it
updateButton.hidden = '__TAURI_INTERNALS__' in window; // the Windows app updates by installing the new version
// The Windows app looks at the game's latest GitHub release on every start: a newer installer is fetched and run
// quietly, and the game opens again on the new version (the save stays, it lives in the app's own storage)
const newer = (a: string, b: string) => {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};
/** Why an update failed, in words: the app's own side answers with a plain string (Tauri), the page's with an Error. */
function updateWhy(error: unknown): string {
  const msg = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  if (!msg) return '알 수 없는 오류';
  if (/denied|access|권한|os error 5\b/i.test(msg)) return `게임 파일을 바꿀 권한이 없습니다. 쓰기 가능한 폴더(바탕화면 등)로 옮긴 뒤 다시 시도하세요. (${msg})`;
  if (/os error 32\b|being used|사용 중/i.test(msg)) return `다른 프로그램(백신 등)이 게임 파일을 쓰고 있습니다. 잠시 후 다시 시도하세요. (${msg})`;
  if (/dns|connect|timed out|network|resolve/i.test(msg)) return `다운로드 중 연결이 끊겼습니다. 인터넷 연결을 확인하고 다시 시도하세요. (${msg})`;
  return msg;
}
async function appUpdate(manual = false) {
  if (updateBusy) return;
  updateBusy = true;
  try {
    if (manual) updateStatus.textContent = '최신 버전을 확인하고 있습니다…';
    type Release = { tag_name: string; assets: { name: string; browser_download_url: string }[] };
    const r = await fetch('https://api.github.com/repos/ctprox-netizen/Antmill/releases/latest', { cache: 'no-store' }).catch(() => null);
    if (!r?.ok) throw new Error(r?.status === 403 ? 'GitHub 확인 횟수 초과. 잠시 후 다시 시도하세요.' : `GitHub 응답 오류 (${r?.status ?? '연결 실패'})`);
    const rel = await r.json() as Release;
    const v = rel.tag_name.replace(/^app-v/, '');
    if (!newer(v, __VERSION__)) {
      if (manual) updateStatusText(`현재 최신 버전입니다. (v${__VERSION__})`);
      return;
    }
    const { invoke } = await import('@tauri-apps/api/core');
    const portable = await invoke<boolean>('is_portable'); // the single exe replaces itself, the installed game reinstalls
    const setup = rel.assets.find(a => (portable ? a.name === 'Isles_portable.exe' : a.name.endsWith('-setup.exe')));
    if (!setup) throw new Error('새 버전 실행 파일을 찾지 못했습니다.');
    updateStatus.textContent = `새 버전 v${v} 다운로드 중… 완료되면 게임이 다시 열립니다.`;
    await invoke('install_update', { url: setup.browser_download_url });
  } catch (error) {
    updateStatus.textContent = manual
      ? `업데이트 실패: ${updateWhy(error)}`
      : '';
  } finally {
    updateBusy = false;
  }
}
if ('__TAURI_INTERNALS__' in window) {
  void appUpdate();
  // F5 checks GitHub Releases in the Windows app; prevent WebView's default page refresh.
  addEventListener('keydown', (e) => {
    if (e.key !== 'F5') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    void appUpdate(true);
  }, true);
}
let updateStatusTimer: number | undefined;
const updateStatusText = (message: string) => {
  if (updateStatusTimer !== undefined) window.clearTimeout(updateStatusTimer);
  updateStatus.textContent = message;
  updateStatusTimer = undefined;
  if (message) {
    updateStatusTimer = window.setTimeout(() => {
      updateStatus.textContent = '';
      updateStatusTimer = undefined;
    }, 2500);
  }
};
const offerUpdate = () => {
  updateAvailable = true;
  updateStatusText('새 버전이 준비됐습니다. 진행 상황은 자동 저장 후 적용됩니다.');
  updateButton.textContent = '새 버전 적용하기';
  updateButton.disabled = false;
};
if (!('__TAURI_INTERNALS__' in window)) registerSW({
  immediate: true,
  onNeedRefresh: offerUpdate,
  onOfflineReady: () => updateStatusText('오프라인에서도 실행할 수 있도록 준비됐습니다.'),
  onRegisteredSW: (_url, registration) => {
    if (registration) {
      swRegistration = registration;
      if (registration.waiting) offerUpdate();
    }
    if (!updateAvailable) updateStatusText('');
  },
  onRegisterError: () => updateStatusText('업데이트 확인 기능을 시작하지 못했습니다. 브라우저를 다시 열어 주세요.'),
});

function activateWaitingWorker(registration: ServiceWorkerRegistration) {
  const waiting = registration.waiting;
  if (!waiting) return false;
  updateStatusText('새 버전을 적용하고 게임을 다시 시작합니다…');
  updateButton.disabled = true;
  let reloading = false;
  const reload = () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  };
  navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true });
  // Fallback for browsers that do not dispatch controllerchange as expected.
  window.setTimeout(reload, 8000);
  waiting.postMessage({ type: 'SKIP_WAITING' });
  return true;
}

async function checkOrApplyGameUpdate() {
  if (updateBusy) return;
  updateBusy = true;
  updateButton.disabled = true;
  try {
    let registration = swRegistration;
    if (!registration) {
      updateStatusText('업데이트 기능을 준비하고 있습니다…');
      await new Promise((resolve) => window.setTimeout(resolve, 1200));
      registration = swRegistration;
    }
    if (!registration) {
      updateStatusText('업데이트 확인 준비 중입니다. 잠시 후 다시 눌러 주세요.');
      return;
    }

    // A worker already waiting means the button is the explicit apply action.
    if (registration.waiting && activateWaitingWorker(registration)) return;

    updateAvailable = false;
    updateStatusText('최신 버전을 확인하고 있습니다…');
    await registration.update();

    let installing = registration.installing;
    if (registration.waiting) {
      offerUpdate();
      if (activateWaitingWorker(registration)) return;
    }
    if (installing) {
      await new Promise<void>((resolve) => {
        let done = false;
        const finish = () => { if (!done) { done = true; window.clearTimeout(timer); resolve(); } };
        const timer = window.setTimeout(finish, 20000);
        installing!.addEventListener('statechange', () => {
          if (installing!.state === 'installed' || installing!.state === 'redundant') finish();
        });
        if (installing!.state === 'installed' || installing!.state === 'redundant') finish();
      });
    }
    if (registration.waiting) {
      offerUpdate();
      if (activateWaitingWorker(registration)) return;
    }
    updateStatusText('현재 최신 버전입니다.');
    updateButton.textContent = '업데이트 다시 확인';
  } catch {
    updateStatusText('업데이트 확인에 실패했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.');
    updateButton.textContent = '업데이트 다시 확인';
  } finally {
    updateBusy = false;
    if (!updateAvailable && document.visibilityState === 'visible') updateButton.disabled = false;
  }
}
updateButton.onclick = () => { void checkOrApplyGameUpdate(); };

$('settings-close').onclick = () => {
  $('settings').hidden = true;
  keyCapture = null; // a key asked for and the sheet shut: the next key is a key again, not a new binding
  document.body.classList.remove('settings-open');
  if (fighting) setPaused(settingsPaused);
};
// share: a QR code of this page's address, to open the game on another phone
const shareUrl = location.origin + location.pathname;
$('share-btn').onclick = () => {
  if (!$('share-qr').firstChild) {
    const qr = qrcode(0, 'M');
    qr.addData(shareUrl);
    qr.make();
    $('share-qr').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
    $('share-url').textContent = shareUrl;
  }
  show('share');
};
$('share-copy').onclick = async () => {
  try {
    if (navigator.share) await navigator.share({ title: 'ISLES', url: shareUrl });
    else { await navigator.clipboard.writeText(shareUrl); toast('링크 복사됨'); }
  } catch { /* cancelled */ }
};
$('share-close').onclick = () => show('title');
$('title-history').onclick = () => { show('run-history'); showRunHistory($('run-history-body'), localStorage, (k, m) => portrait(k as UnitKind, m?.hero ? 0 : UNITS[k as UnitKind]?.tier ?? 1, UNITS[k as UnitKind]?.mounted || m?.hero ? 2.4 : 3.0, memberLook(m), 96), (r) => runSummaryCard(r, summaryPic)); };
$('run-history-close').onclick = () => showTitle();
$('title-codex').onclick = () => { show('codex'); codexFold = true; renderCodex(); warmCodex(); };
/** Every picture the codex shows is drawn the first time it is needed (a model built and rendered for each card), so
 *  the first look at a people or host stalled while a dozen were drawn at once. Draw them all ahead, one at a time in
 *  the browser's idle moments, from a little after the game starts; a people or host the pointer rests on goes first. */
const codexJobs = new Map<string, (() => void)[]>();
let codexWarm = false, codexWarming = false;
function codexQueue() {
  if (codexJobs.size) return;
  const tree = (into: (() => void)[], k: UnitKind) => { into.push(() => portrait(k)); for (const c of PROMOTIONS[k] ?? []) tree(into, c); };
  for (const o of codexOriginOrder()) { const jobs: (() => void)[] = []; tree(jobs, ORIGINS[o].recruit); codexJobs.set(`o:${o}`, jobs); }
  for (const r of codexRealmOrder()) {
    const T = FOE_TREES[r], big = (k: UnitKind) => (k === T.boss ? 2.2 : UNITS[k].mounted ? 2.4 : 3), jobs: (() => void)[] = [];
    const at = (k: UnitKind, t: number) => jobs.push(() => portrait(k, t, big(k)));
    at(T.boss, 1); at(T.zero, 1); at(T.root, 1);
    for (const l of T.lines) l.forEach((k) => at(k, 1));
    for (const k of T.specials) for (const t of [1, 2, 3]) at(k, t);
    codexJobs.set(`r:${r}`, jobs);
  }
  codexJobs.set('heroes', HERO_DEFS.map((d) => () => portrait(d.kind, 0, heroZoom(d.kind), heroLook(d.id), 256)));
}
const idleCall = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 250 }) : setTimeout(f, 16));
function warmCodex(first?: string) {
  if (codexWarm) return;
  codexQueue();
  if (first && codexJobs.has(first)) { const jobs = codexJobs.get(first)!; codexJobs.delete(first); codexJobs.set(first, jobs); codexFirst = first; }
  if (codexWarming) return;
  codexWarming = true;
  const next = () => {
    const t0 = performance.now();
    while (performance.now() - t0 < 8) {
      const key = codexFirst && codexJobs.has(codexFirst) ? codexFirst : codexJobs.keys().next().value;
      if (key === undefined) { codexWarm = true; codexWarming = false; return; }
      const jobs = codexJobs.get(key)!, job = jobs.shift();
      if (!jobs.length) codexJobs.delete(key);
      job?.();
    }
    if ($('codex').hidden) setTimeout(() => idleCall(next), 120); else setTimeout(next, 0); // the title's battle: a picture now and then, never a stutter; the codex open: on at once
  };
  idleCall(next);
}
let codexFirst: string | undefined;
setTimeout(() => warmCodex(), 4000);
$('codex-close').onclick = () => { document.querySelector('.holder-pop')?.remove(); show('title'); };
// 패치 노트: a tab for each day (newest first); a day's tab holds every version shipped that day
const noteDay = (d: string) => { const [, m, day] = d.split('-').map(Number); return `${m}월 ${day}일`; };
function showNotesDay(d: string) {
  for (const t of $('notes-days').querySelectorAll<HTMLElement>('button')) t.setAttribute('aria-selected', String(t.dataset.d === d));
  $('notes-list').replaceChildren(...PATCH_NOTES.filter((n) => n.d === d).map((n) => el('article', { className: 'note' },
    el('h2', {}, `v${n.v}`), el('ul', {}, ...n.items.map((t) => el('li', {}, t))))));
  $('notes-list').scrollTop = 0;
}
$('notes-btn').onclick = () => {
  const days = [...new Set(PATCH_NOTES.map((n) => n.d))].sort().reverse();
  $('notes-days').replaceChildren(...days.map((d) => {
    const n = PATCH_NOTES.filter((x) => x.d === d).length;
    const t = el('button', { type: 'button', role: 'tab', onclick: () => { sfx.ui('tab'); showNotesDay(d); } }, el('b', {}, noteDay(d)), el('small', {}, `${n}건`));
    t.dataset.d = d;
    return t;
  }));
  showNotesDay(days[0]);
  show('notes');
};
$('notes-close').onclick = () => show('title');

// ---------- the codex: every hero with its skill choices, every kind of the dead by tier ----------
/** One piece of equipment's picture (public/assets/equipment/<id>.webp). */
const equipArt = (id: string) => `url("${import.meta.env.BASE_URL}assets/equipment/${equipmentArtId(id)}.webp")`;
/** What a piece of equipment does, one line each (codex, the 장비 popup). */
const signPct = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`;
const equipEffects = (s: EquipmentStats) => [
  ...(s.hpFlat !== undefined ? [`체력 ${s.hpFlat > 0 ? '+' : ''}${s.hpFlat}`] : []),
  ...(s.dmgFlat !== undefined ? [`공격력 ${s.dmgFlat > 0 ? '+' : ''}${s.dmgFlat}`] : []),
  ...(s.speedFlat !== undefined ? [`이동 속도 ${s.speedFlat > 0 ? '+' : ''}${s.speedFlat}`] : []),
  ...(s.cooldownFlat !== undefined ? [`공격 간격 ${s.cooldownFlat > 0 ? '-' : '+'}${Math.abs(s.cooldownFlat).toFixed(2)}초`] : []),
  ...(s.hp !== undefined ? [`체력 ${signPct(s.hp)}`] : []),
  ...(s.dmg !== undefined ? [`공격력 ${signPct(s.dmg)}`] : []),
  ...(s.speed !== undefined ? [`이동 속도 ${signPct(s.speed)}`] : []),
  ...(s.cooldown !== undefined ? [`공격 간격 ${signPct(-s.cooldown)}`] : []),
  ...(s.def !== undefined ? [`방어력 +${s.def}`] : []),
  ...(s.pierce !== undefined ? [`방어력 관통 +${Math.round(s.pierce * 100)}%`] : []),
  ...(s.eva !== undefined ? [`회피 +${s.eva}%`] : []),
  ...(s.shield !== undefined ? [`원거리 피해 ${Math.round((1 - s.shield) * 100)}% 감소`] : []),
  ...(s.fx?.fire ? [`화살 ${Math.round(s.fx.fire * 100)}% 확률로 불`] : []),
  ...(s.fx?.bolt ? [`뒤의 적까지 꿰뚫음 (피해 ${Math.round(s.fx.bolt * 100)}%)`] : []),
  ...(s.fx?.antiHorse ? [`기병에게 피해 +${Math.round(s.fx.antiHorse * 100)}%`] : []),
  ...(s.fx?.horseStun ? [`맞은 기병 ${s.fx.horseStun}초 기절`] : []),
  ...(s.fx?.thorns ? [`받은 근접 피해 ${Math.round(s.fx.thorns * 100)}% 되돌림`] : []),
  ...(s.fx?.cleave ? [`옆의 적 ${EQUIP_CLEAVE.max}명까지 휩쓸기 (피해 ${Math.round(EQUIP_CLEAVE.dmg * 100)}%)`] : []),
  ...(s.fx?.charge ? [`돌격 피해 +${Math.round(s.fx.charge * 100)}%`] : []),
  ...(s.fx?.ammo ? [`투척 +${s.fx.ammo}자루`] : []),
  ...(s.fx?.throwStun ? [`투척 비틀거림 ×${s.fx.throwStun}`] : []),
  ...(s.fx?.range ? [`사거리 +${s.fx.range}`] : []),
];
/** Standing in a village (where spare gear can be sold). */
const atVillage = () => army.route.rows[army.route.row]?.[army.route.col]?.type === 'village';
/** A piece's lines: who it is made for first, then what it does. */
const gearLines = (id: EquipmentId) => { const f = gearFit(id), fx = equipEffects(EQUIPMENT[id].stats); return [...(f ? [`${EQUIPMENT_FIT_NAME[f]} 전용`] : []), ...(fx.length ? fx : [EQUIPMENT[id].note])]; };
let codexTab: 'units' | 'foes' | 'heroes' | 'relics' | 'doctrines' | 'equipment' | 'skills' | 'traits' | 'rules' = 'units';
let crownCodex = false;
let foeRealm: Realm = 'dead'; // 적군 병종: whose tree is shown
/** 적군 병종: the switch between a realm's host as met and as the army would raise it, plain to see above the tree */
function foeViewToggle(): HTMLElement {
  const pick = (ally: boolean) => el('button', { type: 'button', className: foeAsAlly === ally ? 'on' : '', onclick: () => { if (foeAsAlly !== ally) { foeAsAlly = ally; sfx.ui('tab'); renderCodex(); } } },
    ally ? '아군으로 쓸 때' : '적으로 만날 때');
  return el('div', { className: 'foe-view-toggle' }, el('small', {}, '병종 트리 보기'), el('div', { className: 'seg' }, pick(false), pick(true)));
}
/** 도감 in 개발자 모드: everything laid open. Only what is shown: the record of what was really found is not touched. */
const codexSeen = <T extends Record<string, number>>(seen: T, all: readonly string[]) =>
  developerUnlocked ? { ...Object.fromEntries(all.map((k) => [k, 1])), ...seen } as Record<string, number> : seen;
/** 적 세력 플레이어블 shown at all: 승천 3 won once (or 개발자 모드); before it nothing tells of it. */
const foesShown = () => developerUnlocked || foeSlots(clearedLevel()) > 0;
let foeAsAlly = false; // 적군 병종: the same realm's button pressed again shows its host as the army would raise it (적 세력 플레이어블)
const treeKinds = foeKinds;
const DEAD: UnitKind[] = treeKinds('dead');
const RAIDERS: UnitKind[] = treeKinds('north');
/** Every foe kind. */
const FOE_KINDS = (Object.keys(FOE_TREES) as Realm[]).flatMap(treeKinds);
/** The whole promotion tree on one page: scaled to the space it has, shrunk on a phone, grown (to a point) on a wide screen. */
function fitTree(box: HTMLElement | null, space: HTMLElement | null = box, fill = 1, cap = Infinity) {
  const root = box?.querySelector<HTMLElement>(':scope > .br');
  if (!box || !space || !root || !space.clientWidth) return;
  root.style.zoom = '1';
  const size = (e: HTMLElement) => { const cs = getComputedStyle(e); return [e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), e.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)]; };
  const [sw, sh] = size(space), [bw, bh] = size(box), w = Math.min(sw, bw), h = Math.min(sh, bh);
  if (w <= 12 || h <= 12) return;
  // a tall tree leaves the sides empty: spread its steps wider (up to 56px apart) while the height still sets the size
  root.style.removeProperty('--step');
  // sized as if every line had all four tiers: a shorter line (the fjord lord's house starts at 2티어) is not blown up larger
  let depth = 0;
  for (let b: Element | null = root; b; b = b.querySelector(':scope > .kids > .br')) depth++;
  const wide = () => Math.max(root.scrollWidth, root.getBoundingClientRect().width);
  const tall = () => Math.max(root.scrollHeight, root.getBoundingClientRect().height) * Math.max(1, 4 / Math.max(1, depth));
  const fit = () => Math.min(1.8, (w * fill - 12) / wide(), (h - 12) / tall());
  const byHeight = (h - 12) / tall();
  // the widest steps that still let the cards come out as large as they may; failing that, whichever lets them come out largest
  let pick = 0, most = -1;
  for (const step of [56, 46, 36, 28, 22, 18]) {
    root.style.setProperty('--step', `${step}px`);
    const k = Math.min(cap, fit());
    if ((w * fill - 12) / wide() >= Math.min(1.8, byHeight, cap)) { pick = step; break; }
    if (k > most + .001) { most = k; pick = step; }
  }
  root.style.setProperty('--step', `${pick}px`);
  const floor = innerHeight <= 500 ? .85 : .05; // a phone on its side: readable cards, the tree scrolls instead
  const k = Math.max(floor, Math.min(cap, fit()));
  root.style.zoom = (Math.floor(k * 1000) / 1000).toFixed(3);
}
/** One size for every people's tree in a space: the zoom the largest of them gets, so no tree's cards come out bigger than another's. */
const sharedZoom = new Map<string, number>();
function originCap(box: HTMLElement, space: HTMLElement, fill: number) {
  const key = `${box.id || box.className}:${space.clientWidth}x${space.clientHeight}:${box.clientWidth}x${box.clientHeight}:${fill}`;
  if (!space.clientWidth) return Infinity;
  let cap = sharedZoom.get(key);
  if (cap === undefined) {
    const kept = [...box.childNodes];
    cap = Infinity;
    for (const o of Object.keys(ORIGINS) as (keyof typeof ORIGINS)[]) {
      box.replaceChildren(treeOf(o, !!box.closest('#codex')));
      fitTree(box, space, fill);
      cap = Math.min(cap, Number(box.querySelector<HTMLElement>(':scope > .br')?.style.zoom || 1));
    }
    box.replaceChildren(...kept);
    sharedZoom.set(key, cap);
  }
  return cap;
}
/** Keep the enemy commander and troop tree at exactly the same scale. */
/** 적군 병종: the card size a realm's host is shown at as met, kept so its tree as the army would raise it reads the same */
const foeZoom = new Map<string, number>();
const foeZoomKey = (body: HTMLElement) => `${foeRealm}:${body.clientWidth}x${body.clientHeight}`;
function fitFoeBoard(body: HTMLElement) {
  const board = body.querySelector<HTMLElement>('.foe-board');
  if (!board || !body.clientWidth || !body.clientHeight) return;
  board.style.zoom = '1';
  const cs = getComputedStyle(body);
  const w = body.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 12;
  const h = body.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 12;
  if (w <= 0 || h <= 0) return;
  const fit = () => Math.min(1.8, w / board.offsetWidth, h / board.offsetHeight);
  // Prefer breathing room between columns, but close the gaps before shrinking the plaques.
  board.style.setProperty('--step', '22px');
  let best = fit(), step = 22;
  for (const candidate of [18, 26, 32]) {
    board.style.setProperty('--step', `${candidate}px`);
    const k = fit();
    if (k > best + .001 || (Math.abs(k - best) <= .001 && candidate > step)) { best = k; step = candidate; }
  }
  board.style.setProperty('--step', `${step}px`);
  board.style.zoom = (Math.floor(Math.max(.05, best) * 1000) / 1000).toFixed(3);
  foeZoom.set(foeZoomKey(body), Number(board.style.zoom));
}
function fitCodexTree() {
  if (!$('codex').hidden) {
    const body = $('codex-body');
    if (codexTab === 'foes' && !foeAsAlly) fitFoeBoard(body);
    else {
      const box = body.querySelector<HTMLElement>('.tree');
      // 아군으로 쓸 때: as large as the same host's cards as met (a short tree is not shrunk to the largest people's size)
      const cap = !box ? Infinity : codexTab === 'foes' && foeAsAlly ? (foeZoom.get(foeZoomKey(body)) ?? Math.max(1, originCap(box, body, .9))) : codexTab === 'units' ? originCap(box, body, .9) : Infinity;
      fitTree(box, body, .9, cap);
    }
  }
  if (!$('tree').hidden) fitTree($('tree-body'), $('tree-body'), 1, originCap($('tree-body'), $('tree-body'), 1));
}
window.addEventListener('resize', () => requestAnimationFrame(fitCodexTree));
/** 아군·적군 병종: the peoples (or hosts) unfold under the tab itself; the same tab again, or another, folds them. */
let codexFold = true;
function renderCodex() {
  document.querySelector('.holder-pop')?.remove(); $('codex-body').onscroll = null;
  const fold = el('div', { className: 'codex-fold' });
  $('codex-tabs').replaceChildren(...([['units', '아군 병종'], ['foes', '적군 병종'], ['heroes', '장수'], ['skills', '특수 기술'], ['traits', '기질'], ['relics', '유물'], ['doctrines', '교리'], ['equipment', '장비'], ['rules', '공격 규칙']] as const).flatMap(([t, name]) => {
    const tab = el('button', { onpointerenter: () => warmCodex(t === 'foes' ? `r:${foeRealm}` : t === 'heroes' ? 'heroes' : t === 'units' ? `o:${treeOrigin}` : undefined), className: `${t === codexTab ? 'on' : ''}${(t === 'units' || t === 'foes') ? ` has-fold${t === codexTab && codexFold ? ' open' : ''}` : ''}`, onclick: () => { codexFold = t === codexTab ? !codexFold : true; codexTab = t; renderCodex(); } }, name);
    return t === codexTab && codexFold && (t === 'units' || t === 'foes') ? [tab, fold] : [tab];
  }));
  const stat = (st: (typeof UNITS)[UnitKind], p = 1) =>
    `체력 ${Math.round(st.hp * p)} · 공격 ${Math.round(st.dmg * p * 10) / 10} · ${st.ranged ? `사거리 ${st.range}` : '근접'}${st.def ? ` · 방어 ${st.def}` : ''}${st.eva ? ` · 회피 ${st.eva}` : ''}`;
  $('codex-body').className = codexTab === 'relics' ? 'codex relic-book' : codexTab === 'equipment' ? 'codex equipment-book' : 'codex';
  $('codex-sub').hidden = true;
  $('codex-hint').hidden = true; // 도감: nothing written above the board
  if (codexTab === 'units') {
    treeFromTitle = true;
    // the peoples sit in the head and the hint in the foot, so the tree gets the height between
    $('codex-hint').textContent = '병종을 눌러 자세히 보기';
    $('codex-body').className = 'codex units';
    fold.replaceChildren(...originTabs(renderCodex));
    fold.querySelectorAll<HTMLElement>('button').forEach((b, i) => b.addEventListener('pointerenter', () => warmCodex(`o:${codexOriginOrder()[i]}`)));
    $('codex-body').replaceChildren(el('div', { className: 'tree' }, treeOf(treeOrigin, true)));
    codexWatermark(treeOrigin);
    fitCodexTree(); requestAnimationFrame(fitCodexTree); // at once (no frame drawn at the wrong size), and again once shown
  } else if (codexTab === 'skills') {
    // every 특수 기술: what it does, the range of its numbers, and a button that shows who has it
    $('codex-body').className = 'codex skill-book';
    const kinds = (Object.keys(UNITS) as UnitKind[]).filter((k) => !UNITS[k].base); // a played foe kind's gifts are its foe's
    const holders = (key: SkillKey) => kinds.filter((k) => skillsOf(k).some((x) => x.key === key));
    const range = (key: SkillKey, list: UnitKind[]) => {
      const vals = list.map((k) => skillValue(k, key)).filter((v): v is number => v !== undefined);
      return vals.length && SKILL_RANGE[key] ? SKILL_RANGE[key]!(Math.min(...vals), Math.max(...vals)) : '';
    };
    const card = (key: SkillKey) => {
      const all = holders(key), ours = all.filter((k) => UNITS[k].origin), foes = all.filter((k) => !UNITS[k].origin && !HERO_KINDS.has(k)); // a hero's 바탕 병종 is no foe
      const heroes = HERO_DEFS.filter((d) => all.includes(d.kind));
      const line = (who: string, cls: string, list: UnitKind[]) => { const r = range(key, list); return list.length && r ? [el('div', { className: `skill-range ${cls}` }, el('span', {}, who), el('b', {}, r))] : []; };
      const fixed = !SKILL_RANGE[key];
      return el('article', { className: 'skill-entry' },
        el('header', {}, el('b', {}, SKILL_INFO[key].name), el('small', {}, [ours.length ? `아군 ${ours.length}` : '', heroes.length ? `장수 ${heroes.length}` : '', foes.length ? `적 ${foes.length}` : ''].filter(Boolean).join(' · '))),
        el('p', {}, SKILL_INFO[key].about),
        ...(fixed ? [el('div', { className: 'skill-range fixed' }, el('span', {}, '수치'), el('b', {}, '모든 병종 동일'))] : [...line('아군', 'ally', ours), ...line('적군', 'foe', foes)]),
        el('button', { type: 'button', className: 'holder-btn', onclick: (e: Event) => { e.stopPropagation(); holderPop(e.currentTarget as HTMLElement, key, ours, foes, heroes); } }, `보유 ${ours.length + foes.length + heroes.length}`, el('i', {}, '▸')));
    };
    const ally = SKILL_LIST.filter((key) => holders(key).some((k) => UNITS[k].origin || HERO_KINDS.has(k))), foe = SKILL_LIST.filter((key) => !ally.includes(key) && holders(key).length);
    const head = (title: string, note: string) => el('h3', { className: 'book-head' }, el('span', {}, title), el('small', {}, note));
    $('codex-body').replaceChildren(head('아군 병종 기술', `${ally.length}종 · 병종 화면에서 기술 이름을 누르면 그 병종의 수치`), el('div', { className: 'skill-grid' }, ...ally.map(card)),
      head('적 전용 기술', `${foe.length}종`), el('div', { className: 'skill-grid' }, ...foe.map(card)));
    $('codex-body').onscroll = () => document.querySelector('.holder-pop')?.remove();
  } else if (codexTab === 'rules') {
    // 근접·원거리·투척: which bonus reaches which blow
    $('codex-hint').textContent = '';
    $('codex-body').className = 'codex skill-book trait-book';
    $('codex-body').replaceChildren(
      el('p', { className: 'trait-book-lead' }, '장비·유물·교리는 적힌 공격에만, 승급·숙련·기질은 모든 공격에 적용 · 장수도 같은 규칙'),
      el('div', { className: 'skill-grid' }, ...([
        ['근접 공격', '근접 공격력 보정만 적용. 활·석궁 병사가 칼을 들어도 같음'],
        ['활·쇠뇌 사격', '원거리 공격력·사격 속도 보정만 적용'],
        ['투척', '투척 피해 보정만 적용. 던질 무기를 다 쓰면 근접 공격'],
      ]).map(([b, x]) => el('div', { className: 'skill-entry trait-entry' }, el('b', {}, b), el('p', {}, x)))));
  } else if (codexTab === 'traits') {
    // every 기질 a soldier can be born with, the scars wounds leave, and the wounds themselves
    $('codex-body').className = 'codex skill-book trait-book';
    const ids = Object.keys(TRAITS) as TraitId[];
    const group = (title: string, note: string, list: TraitId[]) => [el('h3', { className: 'book-head' }, el('span', {}, title), el('small', {}, `${list.length}종 · ${note}`)),
      el('div', { className: 'skill-grid' }, ...list.map((id) => el('div', { className: `skill-entry trait-entry ${traitClass(id)}` }, el('b', {}, TRAITS[id].name), el('p', {}, TRAITS[id].note))))];
    const wounds = (Object.keys(WOUNDS) as WoundId[]);
    $('codex-body').replaceChildren(
      el('p', { className: 'trait-book-lead' }, '흉터는 부상이 나을 때 남을 수 있음'),
      ...group('희귀', `모집 병사의 ${Math.round(TRAIT.born * 100)}%`, ids.filter((id) => !TRAITS[id].scar && TRAITS[id].rare)),
      ...group('흉터', '부상이 나은 뒤 남음', ids.filter((id) => TRAITS[id].scar)),
      el('h3', { className: 'book-head' }, el('span', {}, '부상'), el('small', {}, `${wounds.length}종 · 회복될 때까지`)),
      el('div', { className: 'skill-grid' }, ...wounds.map((w) => el('div', { className: 'skill-entry trait-entry wound' }, el('b', {}, WOUNDS[w].name), el('p', {}, WOUNDS[w].note), el('p', { className: 'who' }, el('em', {}, '흉터'), TRAITS[WOUNDS[w].scar].name)))));
  } else if (codexTab === 'relics') {
    // every relic: those ever taken on this device show what they are, the rest only their shape
    const seen = codexSeen(seenRelics(localStorage), RELIC_POOL);
    const found = RELIC_POOL.filter((r) => seen[r]).length;
    $('codex-hint').textContent = `발견 ${found}/${RELIC_POOL.length}`;
    $('codex-body').replaceChildren(...([1, 2, 3, 4] as const).flatMap((t) => {
      const list = RELIC_POOL.filter((r) => RELICS[r].tier === t);
      return [el('h3', {}, el('span', { className: `rar rar-${t}` }, `${RELIC_TIER_NAME[t]}${t === 4 ? '' : ' 유물'} `), el('small', {}, `${list.filter((r) => seen[r]).length}/${list.length}`)),
        ...list.map((r) => {
          const n = seen[r] ?? 0, d = RELICS[r];
          const art = el('div', { className: 'art' }); art.innerHTML = RELIC_ART[r];
          return el('div', { className: `book t${t}${n ? '' : ' unseen'}` }, art, el('div', {},
            el('b', {}, n ? d.name : '???'), el('p', {}, n ? d.note : !developerUnlocked && !relicOpen(r, poolNow()) ? `🔒 ${RELIC_OPEN_AT[r]}장 보스` : '미발견'), ...(n ? termNote(d.note) : []),
            ...(n && d.cost ? [el('p', { className: 'cost' }, `대신 ${d.cost}`)] : [])));
        })];
    }));
  } else if (codexTab === 'doctrines') {
    // 교리: every subject with its two opposite ways side by side, each step with the number of the mustered it opens at
    $('codex-hint').textContent = '대상마다 반대되는 교리 둘 중 하나만 · 출전한 병사 전체를 세어 단계가 오름 · 효과는 해당 병사에게만 적용';
    $('codex-body').className = 'codex relic-book doctrine-book';
    const pool = poolNow();
    const about = { stance: '언제 강한가', body: '어떻게 움직이고 버티나', weapon: '맞히면 무슨 일이 생기나', shield: '정면에서 맞으면 무슨 일이 생기나' };
    $('codex-body').replaceChildren(...(['stance', 'body', 'weapon', 'shield'] as const).flatMap((g) => [
      el('h3', {}, el('span', { className: 'rar rar-doc' }, `${DOC_GROUP_NAME[g]} 교리 `), el('small', {}, `${about[g]} · 3단계는 각성 필요`)),
      ...TARGET_LIST.filter((t) => TARGETS[t].group === g).flatMap(pairOf).map((d) => {
        const D = DOCTRINES[d], at = stepsAt(d), art = el('div', { className: 'art' }); art.innerHTML = DOCTRINE_ART[d];
        return el('div', { className: 'book t4 doc-book' }, art, el('div', {},
          el('b', {}, D.name), ...(!developerUnlocked && !doctrineOpen(d, pool) ? [el('span', { className: 'doc-lock' }, `🔒 ${DOCTRINE_OPEN_AT[D.target]}장 보스`)] : []), el('span', { className: 'fit-tag' }, D.who), el('small', { className: 'doc-versus' }, `↔ ${DOCTRINES[opposite(d)].name}`),
          el('ol', { className: 'doc-steps' }, ...D.steps.map(([line], i) => el('li', {}, el('em', {}, `${i + 1}단계 · ${at[i]}명`), ' ', line)))));
      })]));
  } else if (codexTab === 'equipment') {
    const old = load(localStorage)?.army;
    if (old) for (const id of EQUIPMENT_LIST) if ((old.equipmentInventory?.[id] ?? 0) > 0 || [...old.soldiers,...old.heroes].some((x) => x.equipment === id)) noteEquipment(localStorage, id);
    const seen = codexSeen(seenEquipment(localStorage), EQUIPMENT_ON_SALE);
    $('codex-hint').textContent = `발견 ${EQUIPMENT_ON_SALE.filter((id) => seen[id]).length}/${EQUIPMENT_ON_SALE.length}`;
    $('codex-body').className = 'codex relic-book gear-codex';
    $('codex-body').replaceChildren(...([1, 2, 3, 4] as const).flatMap((t) => {
      const list = EQUIPMENT_ON_SALE.filter((id) => EQUIPMENT[id].tier === t);
      if (!list.length) return [];
      return [el('h3', {}, el('span', { className: `rar gear-rar-${t}` }, `${EQUIPMENT_TIER_NAME[t]} 장비 `), el('small', {}, `${list.filter((id) => seen[id]).length}/${list.length}`)),
        ...list.map((id) => {
          const item = EQUIPMENT[id];
          const art = el('div', { className: `art gear-art tier-${t}` }); art.style.backgroundImage = equipArt(id);
          return el('div', { className: `book t${Math.min(3, t)} gear-book${seen[id] ? '' : ' unseen'}` }, art, el('div', {},
            el('b', {}, seen[id] ? item.name : '???'), ...(seen[id] && gearFit(id) ? [el('span', { className: 'fit-tag' }, `${EQUIPMENT_FIT_NAME[gearFit(id)!]} 전용`)] : []), el('p', {}, seen[id] ? item.note : '미발견')));
        })];
    }));
  } else if (codexTab === 'heroes') {
    $('codex-hint').textContent = `공용 장수는 어느 마을에서든, 지역 장수는 그 지역 마을에서만 고용 · 공훈: 출전 ${MERIT.battles.join('/')}회 또는 처치 ${MERIT.kills.join('/')}`;
    // a gallery of faces and names; a tap opens the hero's page (story, passive, skill)
    const group = (title: string, ds: HeroDef[]) => [el('h3', { className: 'hero-gallery-h' }, title), el('div', { className: 'hero-gallery' }, ...ds.map((d) =>
      el('button', { type: 'button', className: 'hero-card-c', title: `${d.name} · ${d.weapon}`, onclick: () => { sfx.ui('open'); heroPage(d); } },
        el('img', { src: portrait(d.kind, 0, heroZoom(d.kind), heroLook(d.id), 256), alt: '' }), el('b', {}, d.name))))];
    $('codex-body').replaceChildren(
      ...group('공용 장수', HERO_DEFS.filter((d) => !d.region)),
      ...(['dead', 'bandits', 'pirates', 'north', 'south', 'west', 'white', 'lion', 'wolf'] as const).filter((r) => HERO_DEFS.some((d) => d.region === r)).flatMap((r) => group(`지역 장수 · ${REALMS[r].name}`, HERO_DEFS.filter((d) => d.region === r))));
  } else {
    // 적군 병종: each foe on one tree, like the army's: the leader at the root, every kind beside it in the order they come,
    // each running on through its three tiers
    const north = foeRealm !== 'dead', T = FOE_TREES[foeRealm], boss = T.boss, who = REALMS[foeRealm].foe;
    $('codex-hint').textContent = '';
    $('codex-body').className = 'codex units foes';
    fold.replaceChildren(...codexRealmOrder().map((r) =>
      el('button', { className: !crownCodex && r === foeRealm ? (foeAsAlly ? 'on ally-view' : 'on') : '', onpointerenter: () => warmCodex(`r:${r}`), onclick: () => { foeAsAlly = foesShown() && !crownCodex && foeRealm === r && (FOE_PEOPLES as readonly string[]).includes(r) ? !foeAsAlly : false; crownCodex = false; foeRealm = r; renderCodex(); }, title: foesShown() && (FOE_PEOPLES as readonly string[]).includes(r) ? '한 번 더 누르면 아군 기준 병종 트리' : '' }, crest(r, 'tab-crest'), REALMS[r].foe, ...(!crownCodex && r === foeRealm && foeAsAlly ? [el('em', { className: 'as-ally' }, '아군')] : []))), ...(developerUnlocked ? [el('button', { className: crownCodex ? 'on' : '', onclick: () => { crownCodex = true; renderCodex(); } }, crest('crown', 'tab-crest'), COAST_ENEMY_FACTION.name)] : []));
    if (crownCodex && developerUnlocked) {
      $('codex-body').replaceChildren(el('div',{className:'foe-board'},el('div',{className:'tree'},el('div',{className:'kids'},...Object.values(COAST_ENEMY_TYPES).map(({kind,power})=>el('div',{className:'br'},el('button',{className:'tnode own foe-node',type:'button',onclick:()=>unitCard(kind,power,COAST_ENEMY_FACTION.name,portrait(kind,0,2.4),$('codex'))},el('img',{src:portrait(kind,0,2.4),alt:''}),el('b',{},UNITS[kind].name),el('small',{},`${UNITS[kind].tier}티어`))))))));
      fitCodexTree(); requestAnimationFrame(fitCodexTree); return;
    }
    if (foeAsAlly && (FOE_PEOPLES as readonly string[]).includes(foeRealm)) { // 적 세력 플레이어블: its tree, its numbers, as one of the army's peoples
      const o = foeOrigin(foeRealm as FoePeople);
      $('codex-hint').hidden = false;
      $('codex-hint').replaceChildren(foeViewToggle()); // the same switch in the same place in both views: nothing beside it to push it about
      treeFromTitle = true;
      const tree = el('div', { className: 'tree' }, treeOf(o, true));
      tree.style.width = '100%'; // the whole page across: sized to the space, not shrunk to its own cards and then fitted to that
      $('codex-body').replaceChildren(tree);
      codexWatermark(foeRealm);
      fitCodexTree(); requestAnimationFrame(fitCodexTree); return;
    }
    if ((FOE_PEOPLES as readonly string[]).includes(foeRealm)) { $('codex-hint').hidden = false; $('codex-hint').replaceChildren(foeViewToggle()); }
    codexWatermark(foeRealm);
    const power = (k: UnitKind, t: number) => (k === boss ? (t === 1 ? FOES.generalFirst : 1 + FOES.generalPerTier * (t - 1)) : foePower(k, t)) * (north ? FOES.laterMight : 1);
    const node = (k: UnitKind, t: number, kids: HTMLElement[] = []) => {
      const st = UNITS[k], big = k === boss ? 2.2 : st.mounted ? 2.4 : 3, pw = power(k, t), tree = treeKind(k);
      const grade = tree ? `${st.tier}티어` : `${t}등급`;
      const card = el('button', { className: `tnode t${tree ? Math.max(1, Math.min(3, (st.tier ?? 1))) : t} own foe-node${k === boss ? ' boss' : ''}`, type: 'button',
        onclick: () => unitCard(k, pw, `${who} · ${grade}`, portrait(k, t, big), $('codex'), undefined, undefined, [], t) },
        el('img', { src: portrait(k, t, big), alt: '' }),
        el('b', {}, st.name),
        el('small', {}, grade));
      return el('div', { className: 'br' }, card, ...(kids.length ? [el('div', { className: 'kids' }, ...kids)] : []));
    };
    // the root and its lines, T2 → T3 → T4; the specials beside it, growing by 등급
    const line = (l: UnitKind[]) => node(l[0], 1, [node(l[1], 1, [node(l[2], 1)])]);
    const special = (k: UnitKind) => node(k, 1, [node(k, 2, [node(k, 3)])]);
    // 0티어 grows into every 1티어 of its realm: the root (and its lines) and each special; the boss stands apart, above
    $('codex-body').replaceChildren(el('div', { className: 'foe-board' }, el('div', { className: 'foe-boss' }, node(boss, 1)), el('div', { className: 'tree' }, node(T.zero, 1, [node(T.root, 1, T.lines.map(line)), ...T.specials.map(special)]))));
    fitCodexTree(); requestAnimationFrame(fitCodexTree); // at once (no frame drawn at the wrong size), and again once shown
  }
  $('codex-body').scrollTop = 0;
}
const here = (): Place | null => (army.route.row < 0 ? null : army.route.rows[army.route.row][army.route.col]);
/** This stop's battle, for the army given: the field and who stands on it at the start, the same each time for the same stop. */
function fieldBattle(a: Army): Battle {
  return here()?.coastAssault ? startCoastBattle(a,islandSeed()).battle : here()?.clash ? startClashBattle(a,islandSeed()).battle : here()?.convoy ? startConvoyBattle(a,islandSeed()).battle : here()?.street ? startStreetBattle(a,islandSeed()).battle : here()?.throne ? startThroneBattle(a,islandSeed()).battle : sigBattle(startBattle(campaignIsland(), a, islandSeed(), here()?.type === 'boss', here()?.elite ?? here()?.type === 'elite', here()?.goal, hostHere() ?? undefined, here()?.mode));
}
/** 세력 고유 전투: the stop's own fight set out on the battle just begun. */
function sigBattle(b: Battle): Battle { const s = here()?.sig; if (s) setupSig(b, s, islandSeed()); return b; }
/** 전장 미리보기: the coming field drawn whole (from a copy of the army: looking changes nothing), with what each mark means. */
/** The wooden frame round the preview map, its border in pixels (a percentage would be of the whole dialog's width). */
const frameWrap = (cv: HTMLCanvasElement, size: number) => { const w = el('div', { className: 'field-map-wrap' }, cv); w.style.padding = `${Math.round(size * 0.045)}px`; return w; };
function fieldPreview() {
  let b: Battle;
  try { b = fieldBattle({ ...(JSON.parse(freeze(army)) as Army), rand: () => 0.5 }); } catch { sfx.ui('error'); return; }
  sfx.ui('open');
  const size = Math.round(Math.max(240, Math.min((innerHeight - 200) / 1.09, (innerWidth - 470) / 1.09, 760))); // 1.09: the wooden frame round it
  const cv = el('canvas', { className: 'field-map' }) as HTMLCanvasElement;
  drawFieldMap(cv, b, openingYaw(b, view.heading), size);
  const K = FIELD_KEY, cold = b.realm === 'north' || b.realm === 'white';
  const lv = b.realm === 'south' ? ['#a88a5c', '#c4a572', '#dcc08e'] : cold ? ['#7f8a7a', '#a2ad9c', '#c4ccbf'] : ['#4f6b38', '#78924f', '#a3b56f'];
  const ts = [...b.island.tiles.values()], steps = fieldSteps(b.island);
  const key = (mark: HTMLElement, text: string) => el('li', {}, mark, el('span', {}, text));
  const pic = (n: Parameters<typeof fieldIcon>[0]) => el('img', { className: 'fk-img', src: fieldIcon(n), alt: '' });
  const swatch = (n: Parameters<typeof fieldTex>[0]) => { const m = el('i', { className: 'fk tex' }); m.style.backgroundImage = `url(${fieldTex(n)})`; return m; };
  const land = b.realm === 'south' ? 'sand' : cold ? 'snow' : 'grass';
  const sig = b.sig;
  const items = [
    key(pic('ally_start'), '아군 시작'),
    key(pic(b.mode === 'breach' ? 'enemy_camp' : 'enemy_spawn'), b.mode === 'breach' ? '적 진지' : '적 출현 지점'),
    ...(b.shrine ? [key(pic('shrine'), '지킬 거점')] : []),
    ...(sig?.stones?.length ? [key(pic('gravestone'), '비석 (부수면 망자가 약해짐)')] : []),
    ...(sig?.carts?.length ? [key(pic('cart'), '약탈 수레 (붙으면 멈춤)')] : []),
    ...(sig?.battery ? [key(pic('battery'), '해안 포대 (점령하면 포격 정지)')] : []),
    key(el('i', { className: 'fk steps' }, ...lv.map((c, i) => { const m = el('b'); m.style.backgroundImage = `linear-gradient(rgba(255,248,226,${(0.13 * (i + 1)).toFixed(2)}), rgba(255,248,226,${(0.13 * (i + 1)).toFixed(2)})), url(${fieldTex(land)})`; void c; return m; })), '지형 높이 (밝을수록 높음)'),
    ...(steps.cliff ? [key(el('i', { className: 'fk cliff' }), '절벽 (못 지나감)')] : []),
    ...(steps.slope ? [key(el('i', { className: 'fk dash' }), '비탈 (오르내릴 수 있음)')] : []),
    ...(ts.some((t) => t.ramp >= 0 && !t.ladder) ? [key(el('i', { className: 'fk arrow' }, '↑'), '비탈길 (화살표 쪽이 오르막)')] : []),
    ...(ts.some((t) => t.mud) ? [key(swatch('mud'), '늪 (느려짐)')] : []),
    ...(b.island.water?.size ? [key(swatch('water'), '물 (못 지나감)')] : []),
    ...(b.island.massif?.size ? [key(swatch('rock'), '바위산 (못 지나감)')] : []),
    ...(ts.some((t) => t.wall && !t.low && !t.rampart && !t.tower && !t.gate) ? [key(pic('house'), '건물 (못 지나감)')] : []),
    ...(ts.some((t) => t.low) ? [key(pic('wall'), '돌담 (틈으로 통과, 뒤에 서면 엄폐)')] : []),
    ...(ts.some((t) => t.watch) ? [key(pic('tower'), '망루 (사다리로 오름, 최대 3명)')] : []),
    ...(ts.some((t) => t.stream) ? [key(swatch('water'), '개울 (건너면 느려짐)')] : []),
    ...(ts.some((t) => t.bridge) ? [key(pic('bridge'), '다리')] : []),
  ];
  const close = () => { removeEventListener('keydown', onKey, true); overlay.remove(); sfx.ui('click'); };
  const onKey = (e: KeyboardEvent) => { if (e.code === 'Escape' || e.code === 'KeyM') { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
  const overlay = el('div', { className: 'game-confirm-overlay field-preview-overlay', onclick: (e: Event) => { if (e.target === overlay) close(); } },
    el('div', { className: 'field-preview', role: 'dialog', 'aria-label': '전장 미리보기' },
      el('h2', {}, '전장 미리보기'),
      el('div', { className: 'field-preview-body' }, frameWrap(cv, size), el('ul', { className: 'field-key' }, ...items)),
      el('div', { className: 'field-preview-foot' }, el('small', {}, '전투가 시작될 때의 화면 방향 그대로입니다'), el('button', { type: 'button', className: 'primary', onclick: close }, '닫기'))));
  document.body.append(overlay);
  addEventListener('keydown', onKey, true);
}
function campaignIsland() {
  const realm = realmOf(army.route), field = here()?.field ?? 'coast', mode = here()?.mode, boss = here()?.type === 'boss';
  // The simulation previously discarded a generated coastal map in non-boss inland battles.
  const isl = inlandRealm(realm) ? makeContinentalBattlefield(islandSeed(), field, mode, boss, realm)
    : northOwn(makeIsland(islandSeed(), field, army.developerMode ? routeStage(army.route) <= 3 : army.island <= 3, REALMS[realm].landing, mode, boss ? realm : undefined)); // 해적단: 붉은돛 포구 (its own cove arena)
  return !boss && !mode && army.route.chapter <= 3 ? addFeatures(isl, islandSeed()) : isl; // 1~3장의 구조물: an ordinary field's low wall, watchtower, stream
  function northOwn(isl: Island) { return realm === 'north' && !boss && mode !== 'breach' && mode !== 'height' ? northGround(isl, islandSeed()) : isl; }
}
/** The dead a place on the map will send, fixed from the start: scouted at the fork, met in the fight. */
const hostAt = (row: number, col: number): Host | null => {
  const p = army.route.rows[row]?.[col];
  if (p?.coastAssault) return coastHost();
  if (p?.clash) return clashHost();
  if (p?.convoy) return convoyHost();
  if (p?.street) return streetHost();
  if (p?.throne) return throneHost();
  if (!p?.field || !['battle', 'elite', 'goal', 'boss'].includes(p.type)) return null;
  return hostFor(p.field, hostStage({ chapter: army.route.chapter, row }), runSeed * 97 + 1009 * (row + 1) + 31 * col + army.route.chapter * 7, p.type === 'boss', p.elite ?? p.type === 'elite', p.goal, realmOf(army.route), growthStep(army.route.chapter, row), p.mode, { chapter: army.route.chapter, row, scripted: !!(p.sig || p.ambush) });
};
const hostHere = () => (army.route.row < 0 ? null : hostAt(army.route.row, army.route.col));
/** Every kind in it, most first: "돌격 4·방패 2·병사 3". */
const hostCount = (h: Host) => {
  const n = new Map<UnitKind, number>();
  for (const k of h.waves.flat()) n.set(k, (n.get(k) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]);
};
const hostTiers = (h: Host) => { const t = h.tiers.flat(); const lo = Math.min(...t), hi = Math.max(...t); return `${lo === hi ? lo : `${lo}~${hi}`}티어`; };
const deadName = (k: UnitKind) => SHORT[k] ?? UNITS[k].name;
const hostShort = (h: Host) => `${hostCount(h).map(([k, c]) => `${deadName(k)} ${c}`).join('·')} · ${hostTiers(h)}`;
/** What beats a foe and what it beats, a word or two each, for its card. */
const foeMatch = (k: UnitKind): [string, string][] => {
  const weak = weakTo(k), strong = strongTo(k);
  return [...(weak.length ? [['약점', weak.join('·')] as [string, string]] : []), ...(strong.length ? [['강함', strong.join('·')] as [string, string]] : [])];
};

/** 도감 · 특수 기술: the kinds that have a skill, as a bubble by its button: each one's model, name and its own number.
 *  A tap on one opens its full page. */
function holderPop(btn: HTMLElement, key: SkillKey, ours: UnitKind[], foes: UnitKind[], heroes: HeroDef[] = []) {
  const was = document.querySelector<HTMLElement>('.holder-pop');
  was?.remove();
  if (was?.dataset.of === key) return; // the same button again: just close
  const fmt = SKILL_RANGE[key];
  const tile = (k: UnitKind, foe: boolean) => {
    const v = skillValue(k, key);
    return el('button', { type: 'button', className: `holder-tile${foe ? ' foe' : ''}`, onclick: (e: Event) => { e.stopPropagation(); pop.remove(); unitCard(k, 1, undefined, portrait(k), $('codex')); } },
      el('img', { src: portrait(k, 0, UNITS[k].mounted ? 2.4 : 2.8), alt: '' }), el('b', {}, UNITS[k].name),
      ...(v !== undefined && fmt ? [el('small', {}, fmt(v, v))] : UNITS[k].origin ? [el('small', {}, `${ORIGINS[UNITS[k].origin!].name} · ${UNITS[k].tier}티어`)] : []));
  };
  const part = (title: string, list: UnitKind[], foe: boolean) => list.length ? [el('h4', {}, title, el('small', {}, `${list.length}`)), el('div', { className: 'holder-grid' }, ...list.map((k) => tile(k, foe)))] : [];
  const pop = el('div', { className: 'holder-pop', role: 'dialog', ariaLabel: `${SKILL_INFO[key].name} 보유 병종` },
    el('header', {}, el('b', {}, SKILL_INFO[key].name), el('span', {}, '보유 병종 · 눌러서 자세히'),
      el('button', { type: 'button', className: 'holder-x', ariaLabel: '닫기', onclick: (e: Event) => { e.stopPropagation(); pop.remove(); } }, '✕')),
    el('div', { className: 'holder-body' }, ...part('아군', ours, false),
      ...(heroes.length ? [el('h4', {}, '장수', el('small', {}, `${heroes.length}`)), el('div', { className: 'holder-grid' }, ...heroes.map((d) => el('button', { type: 'button', className: 'holder-tile hero', onclick: (e: Event) => { e.stopPropagation(); pop.remove(); heroPage(d); } },
        el('img', { src: portrait(d.kind, 0, heroZoom(d.kind), heroLook(d.id), 256), alt: '' }), el('b', {}, d.name), el('small', {}, d.weapon))))] : []),
      ...part('적군', foes, true)));
  pop.dataset.of = key;
  document.body.append(pop);
  // under the button when it fits, else above; its tail points at the button
  const r = btn.getBoundingClientRect(), p = pop.getBoundingClientRect(), m = 8, vw = innerWidth, vh = innerHeight;
  const left = Math.max(m, Math.min(vw - p.width - m, r.left + r.width / 2 - p.width / 2));
  const below = r.bottom + 10, above = r.top - p.height - 10;
  const top = below + p.height <= vh - m ? below : above >= m ? above : Math.max(m, vh - p.height - m);
  pop.style.left = `${left}px`; pop.style.top = `${top}px`;
  pop.classList.toggle('above', top < r.top);
  pop.style.setProperty('--tail', `${Math.max(14, Math.min(p.width - 26, r.left + r.width / 2 - left - 6))}px`);
  sfx.ui('open');
  closeOnOutside(pop, btn, '.holder-btn');
}
/** The 바탕 병종 of the heroes: in the codex's lists they are told as the heroes, never as foes. */
const HERO_KINDS = new Set<UnitKind>(HERO_DEFS.map((d) => d.kind as UnitKind));
/** What a kind's stats do, one short line each. */
const traitsOf = (k: UnitKind): string[] => skillsOf(k).map((x) => `${x.name}: ${x.text}`);
/** 특수 기술 chips: the names in a row, a click opens the exact numbers in a bubble. */
const skillChips = (k: UnitKind): Node[] => { const list = skillsOf(k); return [el('div', { className: 'traits skills' }, ...list.map((x) => tipChip('skill', x.name, x.text)))]; }; // its 특수 기술

/** A unit's full card over the codex: stats, what they do, where it comes from and leads to. Tap anywhere to close. */
/** One kind of the dead waiting on an island: the strength its strongest member fights at. */
function foeStrength(host: NonNullable<ReturnType<typeof hostHere>>, kind: UnitKind) {
  if (Object.values(COAST_ENEMY_TYPES).some(d=>d.kind===kind)) return {tier:UNITS[kind].tier??1,power:1,tierLabel:`${UNITS[kind].tier??1}티어`};
  const members = host.waves.flatMap((wave, wi) => wave.map((k, i) => k === kind ? host.tiers[wi][i] : 0).filter((t) => t > 0));
  const tier = Math.max(1, ...members);
  const boss = BOSS_KINDS.has(kind);
  const power = boss
    ? (tier === 1 ? FOES.generalFirst : 1 + FOES.generalPerTier * (tier - 1))
    : foePower(kind, tier) * FOES.might;
  const tierLabel = treeKind(kind) ? `${UNITS[kind].tier}티어` : members.every((t) => t === tier) ? `${tier}등급` : `${Math.min(...members)}~${tier}등급`;
  return { tier, power, tierLabel };
}
/** The small card over one of the dead, as on the map and the 편성 screen. */
function foeCard(host: NonNullable<ReturnType<typeof hostHere>>, kind: UnitKind, count: number, from: HTMLElement) {
  document.querySelector('.map-unit-tooltip-wrap')?.remove();
  const { tier, power, tierLabel } = foeStrength(host, kind);
  const rect = from.getBoundingClientRect();
  unitCard(kind, power, `${realmNow().foe} · ${count}명 · ${tierLabel}`, portrait(kind, tier, 2.4), document.body, { x: rect.left + rect.width / 2, y: rect.top, y2: rect.bottom }, from);
}
/** Close a small popup on the next tap anywhere outside it. That tap does nothing else,
 *  unless it lands on another opener (keep), which then opens its own popup at once. */
function closeOnOutside(pop: HTMLElement, from?: HTMLElement, keep = '.map-host-model, .foe') {
  const down = (e: Event) => {
    const t = e.target as HTMLElement;
    if (!pop.isConnected) { document.removeEventListener('pointerdown', down, true); return; }
    if (pop.contains(t)) return;
    document.removeEventListener('pointerdown', down, true);
    pop.remove();
    if (t.closest(keep) && !(from && from.contains(t))) return;
    const eat = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
    document.addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => document.removeEventListener('click', eat, true), 600);
  };
  setTimeout(() => document.addEventListener('pointerdown', down, true));
}
/** 보스 기술: what each boss does in its fight, for the codex card (numbers from GENERAL / JARL). */
const O = BOSS_OWN;
const BOSS_SKILLS: Partial<Record<UnitKind, [string, string][]>> = {
  general: [
    ['반월 베기', `${GENERAL.sweepEvery}초마다 도끼를 들어 올린 뒤(${GENERAL.windup}초, 바닥에 붉은 부채꼴) 앞쪽 120° 반경 ${GENERAL.sweepRadius}를 벰. 공격력 ×${GENERAL.sweepDmg}, 방패병은 절반`],
    ['망자 돌진', `${GENERAL.chargeEvery}초마다 ${GENERAL.chargeFrom}~${GENERAL.chargeRange} 거리의 가장 먼 사수에게 돌진. 공격력 ×${GENERAL.chargeDmg}. 창병이 앞을 막으면 저지되어 기절. 주변 호위병 최대 ${GENERAL.escort}명이 함께 뛰어듦.`],
    ['방패를 버림', `체력 ${GENERAL.rageAt * 100}% 이하: 방패를 버리고 공격이 빨라짐(받는 피해 증가). 반월 베기 ${GENERAL.sweepEveryRaged}초마다`],
    ['뿔나팔', '방패를 버린 뒤 가장 가까운 무덤에서 친위대(중갑·방패 해골) 소환'],
  ],
  jarl: [
    ['도끼 회전베기', `${O.jarl.spinEvery}초마다 주변에 병사가 둘 이상이면 붉은 원(반경 ${O.jarl.spinRadius})을 표시하고 ${O.jarl.spinWind}초 뒤 ${O.jarl.spinTime}초간 회전하며 전진. ${O.jarl.spinTick}초마다 원 안 전원 공격력 ×${O.jarl.spinDmg}. 끝나면 ${O.jarl.spinDaze}초 비틀거림: 반격 기회`],
    ['방패 돌진', `${JARL.rushEvery}초마다 ${JARL.rushFrom}~${JARL.rushRange} 거리의 가장 가까운 병사에게 돌진. 공격력 ×${JARL.rushDmg}, 주변 병사 ${JARL.rushStun}초 기절. 창병이 막으면 저지. 주변 호위병 최대 ${GENERAL.escort}명이 함께 뛰어듦.`],
    ['광전사의 고함', `체력 ${O.jarl.frenzyAt * 100}% 이하부터 ${O.jarl.frenzyEvery}초마다 반경 ${O.jarl.frenzyReach} 안의 침략자가 ${O.jarl.frenzyTime}초간 공격력 ×${O.jarl.frenzyDmg}, 받는 피해 ×${O.jarl.frenzyTake}. 물러나 사격`],
    ['증원 선단', `체력 ${JARL.shipsAt.map((x) => Math.round(x * 100) + '%').join('·')}에서 배가 상륙해 정예 침략자가 대열을 짜고 진군`],
  ],
  sandLord: [
    ['선회 돌격', `${O.sandLord.wheelEvery}초마다 말을 일으켜(${O.sandLord.wheelRear}초, 바닥에 붉은 길) 적진을 꿰뚫고 지나간 뒤 돌아서(${O.sandLord.wheelTurn}초) 다시 달림. 모두 ${O.sandLord.wheelPasses}번. 지나는 병사 공격력 ×${O.sandLord.wheelHit}, ${O.sandLord.wheelStun}초 기절. 창병에 막히면 멈춤`],
    ['흙먼지', `달린 자리에 ${O.sandLord.dustTime}초간 흙먼지(반경 ${O.sandLord.dustRadius}). 그 안의 아군 사수는 사거리 ×${O.sandLord.dustRange}`],
    ['투창 세례', `${bossKit('sandLord').throwEvery}초마다 사수 쪽에 붉은 원(반경 ${bossKit('sandLord').throwRadius})을 표시하고 ${bossKit('sandLord').throwWind}초 뒤 착탄. 공격력 ×${bossKit('sandLord').throwDmg}`],
    ['육상 증원', `체력 ${bossKit('sandLord').shipsAt.map((x) => Math.round(x * 100) + '%').join('·')}에서 호위대와 기병 합류`],
  ],
  ironMarshal: [
    ['처형', `${O.ironMarshal.execEvery}초마다 반경 ${O.ironMarshal.execReach} 안에서 체력 ${O.ironMarshal.execBelow * 100}% 미만인 병사를 골라(노란 원) 걸어감. 닿으면 붉은 원 ${O.ironMarshal.execWind}초 뒤 내려찍어 즉사(장수는 최대 체력 ${O.ironMarshal.execHero * 100}% 피해). 그 전에 물리면 빗나감`],
    ['일제사격 명령', `${O.ironMarshal.volleyEvery}초마다 쇠뇌병 ${O.ironMarshal.volleyMin}명 이상이 노릴 수 있는 병사 발밑에 붉은 원(반경 ${O.ironMarshal.volleyRadius}). ${O.ironMarshal.volleyWind}초 뒤 사거리 안 쇠뇌병 전원이 그 자리로 사격(각 공격력 ×${O.ironMarshal.volleyDmg}). 원 밖으로 나가면 피함`],
    ['강철 방패벽', `체력 ${Math.round(bossKit('ironMarshal').wallAt * 100)}% 이하부터 ${bossKit('ironMarshal').wallEvery}초마다 반경 ${bossKit('ironMarshal').wallReach} 안의 적이 ${bossKit('ironMarshal').wallTime}초간 화살 피해 ${Math.round(JARL.wallCut * 100)}%만 받음`],
    ['육상 증원', `체력 ${bossKit('ironMarshal').shipsAt.map((x) => Math.round(x * 100) + '%').join('·')}에서 방패병과 석궁병 합류`],
  ],
  whiteCaptain: [
    ['장창 방진', `주변 창·미늘창병 최대 ${O.whiteCaptain.squareSize}명이 용병대장 앞에 방진을 짜고 천천히 전진. 방진 병사는 정면 근접 피해 ×${O.whiteCaptain.squareFront}. 측면·후방은 보통`],
    ['갈고리', `${O.whiteCaptain.hookEvery}초마다 반경 ${O.whiteCaptain.hookReach} 안의 기병·장수 발밑에 붉은 원, ${O.whiteCaptain.hookWind}초 뒤 끌어당겨 ${O.whiteCaptain.hookStun}초 넘어뜨림. 원 밖으로 나가면 빗나감`],
    ['대검 근위', `체력 ${O.whiteCaptain.swordsAt * 100}% 이하에서 대검병 ${O.whiteCaptain.swords.length}명이 앞으로 나섬`],
    ['육상 증원', `체력 ${bossKit('whiteCaptain').shipsAt.map((x) => Math.round(x * 100) + '%').join('·')}에서 장창·미늘창·쇠뇌병 합류`],
  ],
  lionCommander: [
    ['기사 횡대 돌격', `${O.lionCommander.lineEvery}초마다 기사 최대 ${O.lionCommander.lineRiders}명과 횡대를 짜고 바닥에 붉은 띠(길이 ${O.lionCommander.lineLen}) 표시, ${O.lionCommander.lineWind}초 뒤 일제 돌격. 띠 안 병사 공격력 ×${O.lionCommander.lineHit}, ${O.lionCommander.lineStun}초 기절. 창병에 막히면 낙마`],
    ['결투 지목', `${O.lionCommander.duelEvery}초마다 가장 강한 장수(금색 원)를 ${O.lionCommander.duelTime}초간 집중 공격. 그 장수에게 피해 ×${O.lionCommander.duelDmg}`],
    ['사자 군기 함성', `${bossKit('lionCommander').cryEvery}초마다 반경 ${bossKit('lionCommander').cryReach} 안의 왕가군이 ${bossKit('lionCommander').cryTime}초간 빨리 공격`],
    ['육상 증원', `체력 ${bossKit('lionCommander').shipsAt.map((x) => Math.round(x * 100) + '%').join('·')}에서 기사·중갑 보병·장궁병 합류`],
  ],
  wolfKhan: [
    ['뒤돌아 쏘기', `거리 ${O.wolfKhan.kiteNear}~${O.wolfKhan.kiteFar}를 유지하며 ${O.wolfKhan.shotEvery}초마다 활을 쏨(공격력 ×${O.wolfKhan.shotDmg}). 가까이 오면 빠짐`],
    ['위장 후퇴', `${O.wolfKhan.feignEvery}초마다 기병과 함께 물러남. ${O.wolfKhan.ambushCheck}초 뒤 병사 둘 이상이 쫓아와 있으면 측면에서 매복 기병 등장(최대 ${O.wolfKhan.ambushes}번)`],
    ['늑대 올가미', `${O.wolfKhan.lassoEvery}초마다 반경 ${O.wolfKhan.lassoReach} 안의 장수 발밑에 붉은 원, ${O.wolfKhan.lassoWind}초 뒤 ${O.wolfKhan.lassoPull}만큼 끌고 와 공격력 ×${O.wolfKhan.lassoDmg}, ${O.wolfKhan.lassoStun}초 넘어뜨림. 원 밖으로 나가면 빗나감`],
    ['화살비', `${bossKit('wolfKhan').throwEvery}초마다 붉은 원(반경 ${bossKit('wolfKhan').throwRadius})을 표시하고 ${bossKit('wolfKhan').throwWind}초 뒤 착탄`],
    ['말 고르기', `${O.wolfKhan.restEvery}초마다 ${O.wolfKhan.restTime}초간 말을 세우고 제자리에서 싸움(금색 원). 근접으로 붙을 기회`],
    ['직접 돌격', `체력 ${O.wolfKhan.chargeAt * 100}% 이하: 활을 거두고 직접 돌격해 근접전. 창병으로 받아치기`],
  ],
};
function unitCard(k: UnitKind, power = 1, sub?: string, pic = portrait(k), target: HTMLElement = $('codex'), anchor?: { x: number; y: number; y2?: number }, opener?: HTMLElement, actions: HTMLElement[] = [], modelTier = 0) {
  const st = UNITS[k];
  const row = (name: string, v: string) => el('div', { className: 'stat' }, el('span', {}, name), el('b', {}, v));
  const r1 = (n: number) => String(Math.round(n * 10) / 10);
  const from = (Object.keys(PROMOTIONS) as UnitKind[]).find((f) => PROMOTIONS[f]!.includes(k));
  const path = [
    ...(from ? [`승급 전: ${UNITS[from].name} (경험 ${promoteCost(from, k)})`] : []),
    ...(PROMOTIONS[k] ? [`승급: ${PROMOTIONS[k]!.map((t) => `${UNITS[t].name} ${promoteCost(k, t)}`).join(' / ')}`] : []),
  ];
  const wrap = el('div', { className: 'unit-card-wrap', onclick: () => wrap.remove() },
    el('div', { className: 'unit-card' },
      el('div', { className: 'head' }, el('img', { src: pic, alt: '' }), el('div', {}, el('b', {}, st.name),
        el('small', {}, sub ?? (st.origin ? `${ORIGINS[st.origin].name} · ${st.tier}티어${finalKind(k) ? ' · 완성' : ''}` : '')))),
      el('p', { className: target === $('codex') && LORE[k] ? 'note lore' : 'note' }, target === $('codex') ? LORE[k] ?? st.note : st.note),
      el('div', { className: 'grid' },
        row('체력', String(Math.round(st.hp * power))), row('공격력', r1(st.dmg * power)),
        row('공격 간격', `${st.cooldown}초`), row('초당 피해', r1((st.dmg * power) / st.cooldown)),
        row('사거리', st.ranged ? String(st.range) : '근접'), row('이동', String(st.speed)),
        row('방어력', String(st.def ?? 0)), row('명중률', `${st.acc ?? (FOE_KINDS.includes(k) ? 90 : 95)}%`),
        row('회피', `${st.eva ?? 0}%`)),
      ...(FOE_KINDS.includes(k) && foeMatch(k).length ? [el('div', { className: 'foe-match' }, ...foeMatch(k).map(([n, v]) => el('span', { className: n === '약점' ? 'weak' : 'strong' }, el('small', {}, n), ` ${v}`)))] : []),
      ...skillChips(k),
      ...(BOSS_SKILLS[k] ? [el('div', { className: 'boss-skills' }, el('b', {}, '보스 기술'), ...BOSS_SKILLS[k]!.map(([n, d]) => el('p', { className: 'trait boss-skill' }, el('strong', {}, n), ` · ${d}`)))] : []),
      ...(finalKind(k) ? [el('p', { className: 'trait star' }, `숙련 ★ (경험 ${MASTERY.xp}): 체력·공격 +${Math.round((MASTERY.power - 1) * 100)}%, 방어 +${MASTERY.def}`)] : []),
      ...path.map((t) => el('p', { className: 'path' }, t)),
      ...(actions.length ? [el('div', { className: 'card-actions' }, ...actions)] : []),
      el('small', { className: 'close' }, '눌러서 닫기')));
  if (target === $('codex')) {
    openCodexDetail(k, modelTier, wrap.querySelector<HTMLElement>('.unit-card')!);
    return;
  }
  if (target === document.body && anchor) {
    wrap.classList.add('map-unit-tooltip-wrap');
    wrap.style.position = 'fixed';
    wrap.style.inset = 'auto';
    const card = wrap.querySelector<HTMLElement>('.unit-card')!;
    // A tap anywhere on the compact card closes it; the wrapper also closes on outside taps.
    card.addEventListener('click', () => wrap.remove());
    wrap.addEventListener('click', () => wrap.remove());
    target.append(wrap);
    // Measure only after insertion so mobile layout has produced the real card dimensions.
    const r = card.getBoundingClientRect();
    const margin = 8;
    const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
    const viewportHeight = document.documentElement.clientHeight || window.innerHeight;
    // Always place the information card above the clicked model, using the model's top edge.
    const left = Math.max(margin, Math.min(viewportWidth - r.width - margin, anchor.x - r.width / 2));
    // Above the model when it fits; otherwise below it (anchor.y2), so the card is never cut off at the top.
    const above = anchor.y - r.height - 10, below = (anchor.y2 ?? anchor.y) + 10;
    const top = above >= margin ? above : Math.max(margin, Math.min(viewportHeight - r.height - margin, below));
    if (above < margin) wrap.classList.add('map-unit-tooltip-below');
    if (above >= margin) wrap.classList.add('map-unit-tooltip-above');
    wrap.style.left = `${left}px`;
    wrap.style.top = `${top}px`;
    closeOnOutside(wrap, opener);
  } else {
    if (target === document.body) wrap.style.position = 'fixed';
    target.append(wrap);
  }
}

/** Full-size animated unit inspection. The map and promotion tooltips keep their compact behavior. */
function openCodexDetail(k: UnitKind, tier: number, stats: HTMLElement, look = 0, name = UNITS[k].name) {
  codexDetailClose?.();
  const st = UNITS[k], previousFocus = document.activeElement as HTMLElement | null;
  const head = stats.querySelector<HTMLElement>('.head')!;
  const subtitle = head.querySelector('small')?.textContent ?? '';
  head.remove(); stats.querySelector('.close')?.remove();
  stats.classList.add('codex-detail-stats');
  const moves: [PreviewMotion, string][] = [['idle', '대기'], ['run', st.mounted ? '질주' : '이동']];
  // a shooter or thrower with a hand weapon fights with that one, drawn first, as in battle: never with the bow or the javelin in its hand
  if (!st.ranged || st.melee) moves.push(st.origin === 'citadel' ? ['sword', '양손검 공격'] : SWORD_BOWS.has(k) ? ['sword', '검 공격'] : st.ranged && hasSwordSwap(k) ? ['sword', '근접 공격'] : ['attack', '근접 공격']);
  if (st.ranged || st.ammo) moves.push(['shoot', st.ammo ? '투척' : '사격']);
  if (st.pavise) moves.push(['plant', '파비스 세우기']);
  else if (st.bigWall) moves.push(['plant', '방패 박기']);
  if (k === 'heroBuckler') moves.push(['skill', '방패 쳐내기']);
  if (k === 'heroStaff') moves.push(['skill', '회전 휩쓸기']);
  if (st.charge || BOSS_SKILLS[k]) moves.push(['charge', '돌격']);
  if (hasSwordSwap(k)) moves.push(['draw', '발검'], ['sheathe', SWORD_BOWS.has(k) ? '납도' : '납검']);
  if (st.shield !== undefined || st.guard) moves.push(['guard', '방패 방어']);
  if (st.herald || BOSS_SKILLS[k] || k.startsWith('hero')) moves.push(['cheer', '함성']);
  moves.push(['hit', '피격'], ['fall', '전투불능']);
  const stage = el('div', { className: 'codex-detail-model', ariaLabel: '3D 전신 모델 · 드래그하여 회전' });
  const controls = el('div', { className: 'codex-detail-motions', ariaLabel: '동작 보기' });
  for (const [motion, name] of moves) {
    const button = el('button', { type: 'button', className: motion === 'idle' ? 'on' : '', onclick: () => {
      preview.motion(motion);
      controls.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b === button); b.setAttribute('aria-pressed', String(b === button)); });
    } }, name);
    button.setAttribute('aria-pressed', String(motion === 'idle'));
    controls.append(button);
  }
  let drag: { id: number; x: number } | null = null;
  stage.onpointerdown = e => { if (e.button !== 0) return; drag = { id: e.pointerId, x: e.clientX }; stage.setPointerCapture(e.pointerId); };
  stage.onpointermove = e => { if (!drag || drag.id !== e.pointerId) return; preview.rotateDetail(e.clientX - drag.x); drag.x = e.clientX; };
  stage.onlostpointercapture = stage.onpointerup = stage.onpointercancel = () => { drag = null; };
  const close = el('button', { className: 'primary codex-detail-close', type: 'button', onclick: () => codexDetailClose?.() }, '닫기');
  const dialog = el('div', { className: 'codex-detail-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: name },
    el('header', { className: 'codex-detail-head' }, el('div', {}, el('h2', {}, name), ...(subtitle ? [el('small', {}, subtitle)] : [])), close),
    el('div', { className: 'codex-detail-body' },
      el('div', { className: 'codex-detail-left' }, stage, controls),
      stats));
  const overlay = el('div', { className: 'codex-detail-overlay' }, dialog);
  // a press and release both outside the window close it, as Esc does (a model turned past the window's edge does not)
  let downOutside = false;
  overlay.addEventListener('pointerdown', (e) => { downOutside = e.target === overlay; });
  overlay.addEventListener('click', (e) => { if (downOutside && e.target === overlay) codexDetailClose?.(); downOutside = false; });
  document.body.append(overlay);
  $('codex').inert = true;
  codexDetailClose = () => {
    codexDetailClose = null;
    preview.endDetail();
    overlay.remove();
    $('codex').inert = false;
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
  };
  preview.beginDetail(stage, k, tier, look);
  close.focus({ preventScroll: true });
}

// ---------- a unit's card: turning model on the left, stats beside it (begin and roster screens) ----------
type Pick = { hero: Hero } | { kind: UnitKind; count?: number; stars?: number; soldier?: number }; // stars: how many of them are 숙련 ★; soldier: the one picked in 편성

function stage(into: string, p: Pick | null, extra: Node[] = []) {
  $(into).querySelector('.model')!.append(preview.canvas);
  preview.refresh();
  const box = $(into).querySelector<HTMLElement>('.stats')!;
  if (!p) return box.replaceChildren(el('p', { className: 'hint' }, '목록에서 병사를 고르세요'));
  const h = 'hero' in p ? p.hero : null;
  const kind = h ? h.kind : (p as { kind: UnitKind }).kind;
  preview.show(kind, h?.look ?? 0);
  const st = UNITS[kind], pow = h ? heroPower(h, army?.route.chapter ?? 1) : 1;
  const STAT_KEY: Record<string, string> = { '체력': 'hp', '공격력': 'atk', '공격 간격': 'cd', '사거리': 'range', '이동 속도': 'speed', '방어력': 'def', '명중률': 'acc', '회피': 'eva' };
  const row = (k: string, v: string | Node, pic?: IconName) => el('div', { className: `stat st-${STAT_KEY[k] ?? 'x'}` }, el('span', { innerHTML: (pic ? icon(pic, `ic ${pic}`) : '') + k }), el('b', {}, v));
  // the plain number, then what gear, 부상, 숙련 and relics make of it for the next fight: 60 (+8)
  const one = 'soldier' in p && p.soldier !== undefined ? army?.soldiers.find((x) => x.id === p.soldier) : undefined;
  const base = readyStats([], kind, { hero: !!h, heroId: h?.id, power: pow });
  const now = readyStats(army?.relics ?? [], kind, { hero: !!h, heroId: h?.id, power: pow, star: one?.star, hurt: h?.hurt, gear: (h ?? one)?.equipment, mods: one && army ? soldierMods(army.seed, one) : undefined });
  const num = (v: number, dp: number) => Math.round(v * 10 ** dp) / 10 ** dp;
  const shown = (k: keyof typeof base, dp: number, unit = '', lowBetter = false, tail = '') => {
    const a = num(base[k], dp), d = num(now[k] - base[k], dp);
    return el('span', {}, `${a}${unit}`, ...(d ? [el('em', { className: `stat-delta ${(d > 0) !== lowBetter ? 'up' : 'down'}` }, ` (${d > 0 ? '+' : ''}${d}${unit})`)] : []), tail);
  };
  // 숙련 ★ soldiers among them: their stronger numbers beside the plain ones
  const stars = 'stars' in p ? p.stars ?? 0 : 0, sp = MASTERY.power;
  // a hero: its kind beside its name, and how far to the next level under the model
  const model = $(into).querySelector('.model')!;
  model.querySelector('.model-xp')?.remove();
  // the gear this soldier wears: its picture in the bottom-left of the model, its card on hover
  model.querySelector('.model-gear')?.remove();
  model.querySelector('.model-gear-off')?.remove();
  const equipped = h ?? one;
  if (equipped?.equipment) {
    const id = equipped.equipment, who = equipped;
    const g = el('div', { className: 'model-gear', ariaLabel: `장비: ${EQUIPMENT[id].name}` }, el('i', { style: `background-image:${equipArt(id)}` }));
    model.append(tipped(g, () => gearTipBody(id)));
    // 장비 해제: in 편성, the piece goes back to the shelf
    if (into === 'setup-stage') model.append(el('button', { type: 'button', className: 'model-gear-off', onclick: (e: Event) => {
      e.stopPropagation(); unequipEquipment(army, who.id); $('relic-tip').hidden = true; sfx.ui('close'); keep(); renderSetup();
    } }, '장비 해제'));
  }
  if (h) {
    const m = army ? armyMerit(army, h) : meritOf(h), hi = h.history;
    const goal = m < 2 ? `다음 단계: 출전 ${hi?.battles ?? 0}/${MERIT.battles[m]} 또는 처치 ${meritKills(h)}/${MERIT.kills[m]}` : '공훈 최고 단계';
    model.append(el('div', { className: 'model-xp' }, el('div', { className: 'xp-row' }, el('span', {}, `공훈 ${m}단계`), el('span', {}, goal)),
      el('div', { className: 'xp' }, el('i', { style: `width:${meritShare(h) * 100}%` }))));
  } else if (one) {
    const { mastery, costs, need, done, share } = xpOf(one);
    const label = mastery ? (done ? '숙련 완료' : '숙련') : (done ? '최종 승급 완료' : '승급');
    const ticks = done ? [] : costs.slice(0, -1).map((c) => el('b', { className: 'xp-tick', title: `${c} XP: 승급 가능`, style: `left:${c / need * 100}%` }));
    model.append(el('div', { className: 'model-xp' }, el('div', { className: 'xp-row' },
      el('span', {}, label), el('span', {}, done ? (mastery ? '완료' : `누적 ${xpText(one.xp)} XP`) : `${xpText(one.xp)} / ${need} XP`)),
      el('div', { className: 'xp' }, el('i', { style: `width:${share * 100}%` }), ...ticks)));
  }
  const label = h ? h.name : one && army ? rosterLabel(army, one) : st.name;
  const historyButton = el('button', { type: 'button', className: 'unit-history-open', onclick: () => {
    sfx.ui('tab'); openUnitHistory(label,h,one,historyButton,$(into).closest<HTMLElement>('.panel')!);
  } }, '전투 이력');
  historyButton.setAttribute('aria-haspopup','dialog');
  const identity = el('div', { className: 'stage-identity' },
    el('div', { className: 'stage-identity-title' }, el('h2', { className: h ? 'hero-heading' : '' }, label), historyButton),
    el('p', { className: 'sub' }, h ? st.name : `${one?.name ? st.name + ' · ' : ''}${ORIGINS[st.origin!].name} ${st.tier}티어`));
  box.replaceChildren(
    identity,
    // every card keeps the chips' row, so the numbers below start at the same height for a hero or a soldier
    ...(one && army ? traitChips(one) : h?.hurt ? [el('div', { className: 'traits' }, tipChip('wound', '부상', '다음 전투에서 약해짐: 야영지·전투 후 회복'))] : []),
    ...extra, // promotions and 숙련 first: on a phone the stats below may run off the card
    // a group with 숙련 ★ among them (none picked out): their stronger numbers after a ★
    row('체력', shown('hp', 0, '', false, one || !stars ? '' : ` · ★${Math.round(now.hp * sp)}`), 'heart'),
    row('공격력', shown('dmg', 1, '', false, one || !stars ? '' : ` · ★${num(now.dmg * sp, 1)}`), 'sword'),
    row('공격 간격', shown('cooldown', 2, '초', true), 'clock'),
    row('사거리', st.ranged ? `${num(base.range, 1)} (원거리)` : base.range > st.range ? `근접 (${num(base.range, 1)})` : '근접', st.ranged ? 'bow' : 'target'),
    row('이동 속도', shown('speed', 2), 'boot'),
    row('방어력', shown('def', 0, '', false, one || !stars ? '' : ` · ★${now.def + MASTERY.def}`), 'shield'),
    row('명중률', `${st.acc ?? 95}%${st.trueAim ? ' (회피 무시)' : ''}`, 'eye'),
    row('회피', shown('eva', 0, '%'), 'dodge'),
    ...skillChips(kind),
    el('p', { className: 'note' }, st.note),
    ...(h ? heroSkills(h) : []),
    ...(into === 'setup-stage' && one && !practiceStage ? [el('div', { className: 'dismiss-row' }, el('button', { type: 'button', className: 'dismiss-soldier', onclick: () => {
      const overlay=el('div',{className:'game-confirm-overlay'});
      const dialog=el('section',{className:'game-confirm-dialog',role:'dialog',ariaModal:'true',ariaLabel:'병사 해고 확인'});
      const close=()=>overlay.remove();
      dialog.append(el('h2',{},'병사를 해고하시겠습니까?'),el('p',{},soldierLabel(one)+' · 해고하면 되돌릴 수 없습니다. 착용 장비는 보관함으로 돌려받습니다.'),
        el('div',{className:'game-confirm-actions'},el('button',{onclick:close},'취소'),el('button',{className:'primary',onclick:()=>{if(dismissSoldier(army,one.id)){noteDismissal(army,one.id);historyAction(army,'해고: '+soldierLabel(one));picked=null;keep();renderSetup();}close();}},'해고')));
      overlay.append(dialog);document.body.append(overlay);
    } }, '해고'))] : []),
  );
}

/** A chip with a name; a click opens its note in a small bubble under the row (기질, 흉터, 부상, 특수 기술). */
function tipChip(cls: string, name: string, note: string) {
  const c = el('button', { type: 'button', className: `trait ${cls}`, ariaLabel: `${name}: ${note}` }, name);
  const shown = () => [...(c.parentElement?.querySelectorAll<HTMLElement>('.trait-tip') ?? [])].some((n) => n.dataset.of === name);
  const hide = () => document.querySelectorAll('.traits .trait-tip').forEach((n) => n.remove());
  const show = (sound: boolean) => { // the bubble spans the chips' row (never past the panel); its tail points at the chip
    hide();
    const tip = el('span', { className: 'trait-tip', role: 'tooltip' }, note);
    tip.style.setProperty('--tail', `${c.offsetLeft + Math.min(c.offsetWidth / 2, 18) - 6}px`);
    c.parentElement!.append(tip); tip.dataset.of = name; if (sound) sfx.ui('tab');
  };
  // 0.199: a mouse shows the note while it rests on the chip and takes it away when it leaves; a tap still opens and closes it
  c.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(false); });
  c.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && shown()) hide(); });
  c.onclick = (e: Event) => {
    e.stopPropagation();
    if ((e as PointerEvent).pointerType === 'mouse') return; // the hover already shows it
    if (shown()) hide(); else show(true);
  };
  return c;
}
/** A 기질's colour: a scar, a rare one, a two-edged one, a strength or a weakness. */
const traitClass = (id: TraitId) => { const d = TRAITS[id]; return d.scar ? 'scar' : d.rare ? 'rare' : d.good ? 'good' : 'bad'; };
/** 기질 · 흉터 · 부상: a soldier's chips under its name, the names alone; a click opens its note in a small bubble. */
function traitChips(s: Soldier): Node[] {
  const t = shownTraits(army.seed, s);
  const chip = tipChip;
  const named = (id: TraitId) => chip(traitClass(id), TRAITS[id].name, TRAITS[id].note);
  const chips = [...t.traits.map(named),
    ...t.scars.map(named),
    ...(s.hurt ? [chip('wound', WOUNDS[s.wound ?? 'body'].name, WOUNDS[s.wound ?? 'body'].note)] : [])];
  return chips.length ? [el('div', { className: 'traits' }, ...chips)] : [];
}
document.addEventListener('click', () => document.querySelectorAll('.traits .trait-tip').forEach((n) => n.remove())); // a click elsewhere closes the bubble
/** A way of command's medallion (public/assets/commands). */
const cmdArt = (d: HeroDef) => el('img', { className: 'cmd-art', src: `${import.meta.env.BASE_URL}assets/commands/${COMMAND_OF[d.key]}.webp`, alt: '' });
/** What the first 공훈 changes in a way's words: only the numbers that differ, each with its word ("전투마다 4명"). */
const meritGain = (c: (typeof COMMANDS)[keyof typeof COMMANDS]) => { const a = c.gain(0).split(' '), b = c.gain(1).split(' '), bare = (w: string) => w.replace(/,$/, '');
  return b.flatMap((w, i) => (w === a[i] ? [] : [`${i ? `${b[i - 1]} ` : ''}${bare(w)}`])).join(', '); };
/** A number stays on the line of the word it belongs to. */
const whole = (t: string) => t.replace(/ (?=[+-]?\d)/g, '\u00a0');
/** 총대장일 때: the hero's way of fighting, what it gives (as his 공훈 stands) and what it costs, a line to each. */
function commandLine(d: HeroDef, merit = -1): Node {
  const c = COMMANDS[COMMAND_OF[d.key]], on = merit >= 1;
  return el('div', { className: 'command-card' }, cmdArt(d),
    el('div', { className: 'cc-head' }, el('b', {}, c.name), el('small', {}, '총대장 효과')),
    el('p', { className: 'gain' }, whole(c.gain(on ? 1 : 0))), el('p', { className: 'cost' }, whole(c.cost)),
    ...(on ? [] : [el('p', { className: 'next' }, whole(`공훈 1단계: ${meritGain(c)}`))]));
}
/** A hero's two: his way of command, and his 개성, with what his merits add (lit up as they are earned). */
const everyOf = (d: HeroDef) => (d.every ? ` (${d.every}초마다)` : '');
function heroTraits(d: HeroDef, merit = -1): Node[] {
  return [commandLine(d, merit), el('p', { className: 'perk' }, el('b', {}, `${d.trait.name}${everyOf(d)}`), ` ${d.trait.note}`,
    el('small', { className: `merit${merit >= 2 ? ' on' : ''}` }, ` 공훈 2단계: ${d.merit}`))];
}
/** 도감: one hero's page, its figure large, who it is, its story, its passive and skill. */
/** 장수 도감: the same window as a kind's — the turning model and its motions on the left, the hero's page beside it. */
function heroPage(d: HeroDef) {
  const r = readyStats([], d.kind, { hero: true, heroId: d.id }), st = UNITS[d.kind], n = (v: number) => String(Math.round(v * 10) / 10);
  const row = (name: string, v: string) => el('div', { className: 'stat' }, el('span', {}, name), el('b', {}, v));
  const card = el('div', { className: 'unit-card' },
    el('div', { className: 'head' }, el('small', {}, `${d.weapon} · ${d.origin} · ${d.region ? `지역 장수 · ${REALMS[d.region].name}` : '공용 장수'}`)),
    el('p', { className: 'note' }, d.short),
    el('div', { className: 'grid' },
      row('체력', String(Math.round(r.hp))), row('공격력', n(r.dmg)),
      row('공격 간격', `${n(r.cooldown)}초`), row('초당 피해', n(r.dmg / r.cooldown)),
      row('사거리', st.ranged ? n(r.range) : '근접'), row('이동', n(r.speed)),
      row('방어력', String(r.def ?? 0)), row('회피', `${r.eva ?? 0}%`)),
    ...skillChips(d.kind), // 방패, 돌격 저지, ...: a hero's kind has them as a soldier's does (and wears the gear and takes the relics they go by)
    el('p', { className: 'trait hero-bio' }, d.bio),
    ...heroTraits(d));
  openCodexDetail(d.kind, 0, card, heroLook(d.id), d.name);
}
function heroSkills(h: Hero): Node[] {
  const d = heroDef(h.id);
  return d ? heroTraits(d, army ? armyMerit(army, h) : meritOf(h)) : [];
}

let hornedWave = -1, hornedIn: object | null = null; // the wave (and fight) the warning horn last sounded for
/** Choose by tapping a card, then a confirm button: nothing is taken on the first tap. */
function confirmPick(cards: HTMLElement[], label: string, done: (i: number) => void) {
  const ok = el('button', { className: 'primary confirm', disabled: true }, label);
  let pick = -1;
  cards.forEach((c, i) => c.addEventListener('click', () => {
    if (ok.dataset.done) return;
    pick = i;
    cards.forEach((o, j) => { o.classList.toggle('picked', j === i); o.setAttribute('aria-pressed', String(j === i)); });
    ok.disabled = false;
  }));
  ok.onclick = () => { if (pick < 0 || ok.dataset.done) return; ok.dataset.done = '1'; ok.disabled = true; done(pick); };
  return el('div', { className: 'confirm-row' }, ok);
}

/** A find still wrapped: a ? to tap, which opens with a flash into the relic itself. */
/** 결과창: what the fight brought, as pictures — gear found, who may be promoted, 숙련 ★, who joined, new names. */
function gainStrip(rep: ReturnType<typeof settle>, newlyReady: Set<Soldier>): Node[] {
  const fresh = new Map<UnitKind, number>();
  for (const s of newlyReady) fresh.set(s.kind, (fresh.get(s.kind) ?? 0) + 1);
  const cards: Node[] = [];
  const card = (pic: Node, label: string, cls: string, title: string, badge?: string) => {
    const c = el('div', { className: `gain ${cls}`, title }, pic, ...(badge ? [el('i', {}, badge)] : []), el('small', {}, label));
    c.onclick = () => { // tap a picture: its name shows above it, tap again to hide
      const open = c.querySelector('.gain-name');
      document.querySelectorAll('#end .gain-name').forEach((n) => n.remove());
      if (!open) c.append(el('b', { className: 'gain-name' }, title));
    };
    cards.push(c); return c;
  };
  const face = (k: UnitKind, tier?: number) => el('img', { src: portrait(k, tier ?? UNITS[k].tier ?? 1, UNITS[k].mounted ? 2.4 : 3.0), alt: '' });
  const count = (ks: UnitKind[]) => [...ks.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<UnitKind, number>())];
  if (rep.foundEquipment) {
    const id = rep.foundEquipment, item = EQUIPMENT[id], ic = el('span', { className: 'equipment-icon' });
    ic.style.backgroundImage = `${equipArt(id)}, radial-gradient(circle at 50% 40%, #5d4a32, #1d140b)`;
    card(ic, '장비 획득', `gear tier-${item.tier}`, `${item.name} · ${EQUIPMENT_TIER_NAME[item.tier]}`);
  }
  for (const [k, n] of fresh) card(face(k), '승급 가능', 'promo', `${UNITS[k].name} 승급 가능`, n > 1 ? `×${n}` : '▲');
  for (const [k, n] of count(rep.mastered)) card(face(k), '숙련', 'star', `${UNITS[k].name} 숙련 ★`, n > 1 ? `★×${n}` : '★');
  for (const [k, n] of count(rep.captured ?? [])) card(face(k), '포로 합류', 'join', `${deadName(k)} 포로 합류`, n > 1 ? `×${n}` : undefined);
  if (rep.rescued) card(face(rep.rescued), '구출 합류', 'join', `${UNITS[rep.rescued].name} 합류`);
  if (rep.noble && rep.noble !== 'full') card(face(rep.noble), '합류', 'join', `${UNITS[rep.noble].name} 합류`);
  for (const x of rep.named) card(face(x.kind), x.name ?? '', 'named', `이름 획득: ${UNITS[x.kind].name} → ${x.name}`);
  if (rep.mercs?.joined) card(face(rep.mercs.joined.kind), rep.mercs.joined.name ?? '', 'join', `용병 합류: ${UNITS[rep.mercs.joined.kind].name} ${rep.mercs.joined.name ?? ''}`);
  const who = (f: Face) => f.hero ? el('img', { src: portrait(f.kind, 0, 2.4, f.look), alt: '' }) : face(f.kind);
  for (const f of rep.faces?.dead ?? []) card(who(f), '전사', 'fallen', `전사: ${f.name}`, '✝');
  for (const f of rep.faces?.injured ?? []) { // the bandaged picture; tapped, the wounded place glows on it
    const src = portrait(f.kind, f.hero ? 0 : UNITS[f.kind].tier ?? 1, f.hero ? 2.4 : UNITS[f.kind].mounted ? 2.4 : 3.0, f.look ?? 0, 128, f.wound ?? 'head');
    const pic = el('span', { className: 'gain-pic' }, el('img', { src, alt: '' }));
    const spot = woundSpot.get(src);
    if (spot) { const m = el('em', { className: 'wound-spot' }); m.style.left = `${spot.x * 100}%`; m.style.top = `${spot.y * 100}%`; pic.append(m); }
    card(pic, f.wound ? WOUNDS[f.wound].name : '부상', 'hurt', `${f.name} · ${f.wound ? WOUNDS[f.wound].name : '부상'}`, '✚');
  }
  for (const f of rep.faces?.recovered ?? []) card(who(f), '부상 회복', 'healed', `부상 회복: ${f.name}`, '♥');
  return cards.length ? [el('div', { className: 'gains' }, ...cards)] : [];
}
function sealedLoot(r: RelicId, opened: () => void = () => {}) {
  const tier = RELICS[r].tier;
  const wrap = el('div', { className: 'loot' });
  const box = el('button', { className: `loot-box t${tier}`, ariaLabel: '전리품 열기' }, el('span', { className: 'q' }, '?'), el('small', {}, '눌러서 열기'));
  // the pictures the opening shows, fetched and decoded now, so the tap does not wait on them
  for (const src of [`${UI_ART}chest-open.webp`, `${UI_ART}loot-rays.webp`, `${import.meta.env.BASE_URL}assets/relics/${r}.webp`]) { const im = new Image(); im.src = src; void im.decode?.().catch(() => {}); }
  box.onclick = () => {
    if (box.classList.contains('opening')) return;
    box.classList.add('opening');
    sfx.reveal(tier);
    setTimeout(() => { const card = relicCard(r); card.classList.add('revealed'); wrap.replaceChildren(el('div', { className: `burst t${tier}` }), card); const body = wrap.closest<HTMLElement>('#end-body'); if (body) body.scrollTop = 0; opened(); }, 560);
  };
  wrap.append(box);
  return wrap;
}

// ---------- a new run begins on the map; the first chosen landing site opens recruitment ----------
let pendingStartCol = -1;
let pendingStartRow = 0;
/** 난이도 단계, asked as a run begins (the last choice offered first): 0 for a first run, 1 the standard; 승천 단계 will follow. Null: they went back. */
const LEVELS = [
  { name: '입문', line: '처음 하는 분께 추천 · 처음엔 기능이 원정을 따라 하나씩 열린다', chips: () => [`적 체력·공격 -${Math.round((1 - FOES.levelMight[0] / FOES.levelMight[1]) * 100)}%`, `보스 -${Math.round((1 - FOES.levelBossMight[0] / FOES.levelBossMight[1]) * 100)}%`] },
  { name: '기본', line: '원래 난이도 · 모든 기능', chips: () => [] as string[] },
  ...ASCENSION.map((A) => ({ name: A.name, line: A.chip, chips: () => ASCENSION.filter((x) => x.lv < A.lv).map((x) => x.name) })),
];
/** 승천: the highest level won (3장 boss beaten); the next one is open. 0 and 1 always are. */
/** 승천 기록: the highest level finished. Runs cleared before the record was kept (before 0.219.0) count too, read from the run history: one with no level was a 1단계 run. */
const clearedLevel = () => {
  try {
    const kept = localStorage.getItem('isles.cleared');
    const past = readHistory(localStorage).filter((r) => r.outcome === 'clear').map((r) => (r as { level?: number }).level ?? 1);
    const best = Math.max(kept === null ? -1 : Number(kept) || 0, ...past);
    if (best >= 0 && String(best) !== kept) localStorage.setItem('isles.cleared', String(best)); // written down, so the picker and the title agree
    return best;
  } catch { return 0; }
};
/** 해금: how many chapter bosses have fallen on this device; runs played before this was kept count by the chapter they reached. */
const poolNow = () => { let far = 0; try { for (const h of readHistory(localStorage)) far = Math.max(far, ...Object.keys(h.chapters).map(Number)); } catch { /* none kept */ } return poolStage(localStorage, clearedLevel(), far); };
const openLevel = () => Math.min(MAX_LEVEL, Math.max(1, clearedLevel() + 1));
let newPeoples: Origin[] = []; // opened by the run just cleared, told on its closing page
const newPeoplesLine = () => newPeoples.map((o) => el('div', { className: 'run-clear-message' }, el('b', {}, `🔓 ${ORIGINS[o].name} 해금`)));
function noteCleared(level: number) {
  const had = openPeoples(clearedLevel()); noteLevel(level);
  newPeoples = openPeoples(clearedLevel()).filter((o) => !had.includes(o));
}
function noteLevel(level: number) { try { if (level > clearedLevel() || localStorage.getItem('isles.cleared') === null) localStorage.setItem('isles.cleared', String(Math.max(level, clearedLevel()))); } catch { /* private mode */ } }
const levelRules = (level: number) => ASCENSION.filter((A) => A.lv <= level);
/** 한 번이라도 원정을 한 기기: 0단계의 입문 해금을 다시 할지 고를 수 있다 (처음이면 늘 입문 해금). */
const hasPlayed = () => { try { return readHistory(localStorage).length > 0 || localStorage.getItem('isles.cleared') !== null; } catch { return false; } };
const guideReplay = () => { try { return localStorage.getItem('isles.guideReplay') === '1'; } catch { return false; } };
const setGuideReplay = (on: boolean) => { try { localStorage.setItem('isles.guideReplay', on ? '1' : '0'); } catch { /* this visit only */ } };
function pickDifficulty(): Promise<number | null> {
  return new Promise((resolve) => {
    const overlay = el('div', { className: 'game-confirm-overlay' });
    const open = openLevel();
    let sel = 1; try { const v = localStorage.getItem('isles.level'); sel = v === null ? (hasPlayed() ? 1 : 0) : Math.max(0, Math.min(open, Number(v) || 0)); } catch { /* private mode */ }
    const done = (d: number | null) => { overlay.remove(); if (d !== null) { sfx.ui('ok'); try { localStorage.setItem('isles.level', String(d)); } catch { /* this visit only */ } } resolve(d); };
    const track = el('div', { className: 'lv-track' });
    const meds = LEVELS.map((L, i) => i <= open
      ? el('button', { type: 'button', className: `lv-med${i >= 2 ? ' asc' : ''}`, style: i >= 2 ? `--asc:${(i - 2) / (MAX_LEVEL - 2)}` : '', ariaLabel: `${i}단계 ${L.name}`, onclick: () => { sel = i; mark(); } }, el('b', {}, String(i)), el('small', {}, i >= 2 ? '승천' : L.name))
      : el('button', { type: 'button', className: 'lv-med lock', title: `${i - 1}단계를 깨면 열림`, ariaLabel: `${i}단계 ${L.name} (잠김)`, onclick: () => { sel = i; mark(); } }, '🔒')); // locked, yet its rules can be read
    meds.forEach((m, i) => { if (i) track.append(el('i', { className: `lv-link${i > open ? ' lock' : ''}` })); track.append(m); });
    const title = el('b', {}), line = el('p', {}), chips = el('div', { className: 'lv-chips' });
    const go = el('button', { type: 'button', className: 'primary game-confirm-accept lv-go', onclick: () => { if (sel <= open) done(sel); } }, '출발') as HTMLButtonElement;
    const replayBox = el('input', { type: 'checkbox', checked: guideReplay(), onchange: () => setGuideReplay(replayBox.checked) }) as HTMLInputElement;
    const replay = el('label', { className: 'lv-guide' }, replayBox, ' 입문 해금 다시 체험 ', el('small', {}, '(기능이 원정을 따라 하나씩 열린다)'));
    const mark = () => {
      replay.style.visibility = sel !== 0 || !hasPlayed() ? 'hidden' : ''; // its room kept on every step, so the window never grows or shrinks
      meds.forEach((m, i) => { m.classList.toggle('on', i === sel); m.setAttribute('aria-pressed', String(i === sel)); });
      title.textContent = `${sel}단계 · ${LEVELS[sel].name}${sel > open ? ' 🔒' : ''}`; line.textContent = LEVELS[sel].line;
      go.disabled = sel > open;
      const cs = LEVELS[sel].chips();
      chips.className = `lv-chips${sel >= 2 ? ' prev' : ''}`;
      const opens = openPeoples(sel).filter((o) => !openPeoples(Math.max(sel - 1, clearedLevel())).includes(o)); // a people still shut that this step opens
      const told = new Map(levelRules(sel).map((A) => [A.name, A.chip])); // a mouse on a rule's name tells what it does
      chips.replaceChildren(...(sel >= 2 ? [] : cs.map((t) => el('span', { title: told.get(t) ?? '' }, t))), ...opens.map((o) => el('span', { className: 'lv-opens' }, `🔓 승리하면 ${ORIGINS[o].name} 해금`))); // an ascension step tells its own rule alone (the ones before it carry on, unsaid)
    };
    const detail = el('div', { className: 'lv-detail' }, title, line, chips);
    mark();
    const best = clearedLevel();
    overlay.append(el('section', { className: 'game-confirm-dialog lv-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '난이도 단계' },
      el('small', { className: 'game-confirm-kicker' }, 'DIFFICULTY'), el('h2', {}, '난이도 단계'),
      track, detail, replay,
      el('p', { className: 'lv-best' }, localStorage.getItem('isles.cleared') === null ? '원정을 끝까지 마치면 다음 단계가 열립니다' : `최고 기록: ${best}단계 승리`),
      el('div', { className: 'lv-actions' },
        el('button', { type: 'button', className: 'game-confirm-cancel', onclick: () => done(null) }, '돌아가기'),
        go)));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) done(null); });
    document.body.append(overlay);
    // one height for every step: the tallest step's text, measured once, so the window stays put as the steps are looked through
    const keep = sel; let tall = 0;
    for (let i = 0; i < LEVELS.length; i++) { sel = i; mark(); tall = Math.max(tall, detail.offsetHeight); }
    sel = keep; mark(); detail.style.height = `${tall}px`;
  });
}
$('map-title').addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('.diff-tag')) showLevelRules(); });
/** The level tag by the map's title: tap it for the rules in force. */
function showLevelRules() {
  const lv = army.level ?? 1, rules = levelRules(lv);
  const overlay = el('div', { className: 'game-confirm-overlay' }), close = () => overlay.remove();
  overlay.append(el('section', { className: 'game-confirm-dialog lv-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '적용 중인 규칙' },
    el('small', { className: 'game-confirm-kicker' }, 'DIFFICULTY'), el('h2', {}, `${lv}단계 · ${LEVELS[lv]?.name ?? ''}`),
    el('ul', { className: 'lv-rules' }, ...(rules.length ? rules.map((A) => el('li', {}, el('b', {}, `${A.lv} ${A.name}`), el('span', {}, A.chip))) : [el('li', {}, el('span', {}, LEVELS[lv]?.line ?? ''), ...LEVELS[lv]?.chips().map((t) => el('span', {}, t)) ?? [])])),
    el('div', { className: 'lv-actions' }, el('button', { type: 'button', className: 'primary game-confirm-accept', onclick: close }, '확인'))));
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  document.body.append(overlay);
}
/** A played foe people's own pictures: until its map coin and village scene are drawn, the nearest islanders' stand in. */
const FOE_ART_READY = new Set<string>([...FOE_PEOPLES.map((r) => `village-f_${r}`), 'scene-f_dead', 'scene-f_bandits', 'scene-f_pirates']); // map icons for all seven; of the village scenes only the dead's is its own (the rest stand in a realm's)
const FOE_COIN_STAND_IN: Record<FoeOrigin, Origin> = { f_dead: 'wetland', f_bandits: 'forest', f_pirates: 'coast', f_north: 'forest', f_south: 'nomad', f_west: 'mountain', f_white: 'mountain', f_lion: 'coast', f_wolf: 'nomad' };
const villageArt = (o?: Origin | null) => !o ? 'village-coast' : isFoeOrigin(o) && !FOE_ART_READY.has(`village-${o}`) ? `village-${FOE_COIN_STAND_IN[o]}` : `village-${o}`;
/** The village scene behind the hire board: a played foe people's from its realm's own villages (the dead's own is still to be drawn). */
const FOE_SCENE: Record<FoeOrigin, string> = { f_dead: 'village-coast', f_bandits: 'village-forest', f_pirates: 'village-coast', f_north: 'village-mountain-north', f_south: 'village-forest-south', f_west: 'village-forest-west', f_white: 'village-white', f_lion: 'village-lion', f_wolf: 'village-wolf' };
/** More peoples in the run than a chapter's three: one is chosen and the rest drawn. */
const peoplesDrawn = () => peoplesOf(army).length > 3;
function startNewMap(level = 1, peoples: Origin[] = PEOPLES) {
  fighting = false;
  runSeed = newRunSeed();
  army = newArmy(1, [], runSeed, undefined, peoples);
  army.level = level;
  if (!developerUnlocked && poolNow() < 3) army.pool = poolNow(); // 해금: only what the bosses beaten so far have opened
  // 입문 해금: a first run, or one asked to again; a run that ended before every system was open goes on from there next time
  if (level === 0 && !developerUnlocked) { const seen = guideSeen(); if (guideReplay()) army.guide = []; else if (!hasPlayed() || (seen && seen.length < GUIDE_STEPS.length)) army.guide = seen ?? []; }
  if (asc(level, 3)) army.gold = ASC.startGold; // 빈 주머니
  hardenRoute(army.route, level); // 마지막 관문
  if (developerUnlocked) enableDeveloperArmy(army);
  // The commander and recruits are deliberately not chosen until a landing site is selected.
  army.heroes = [];
  army.soldiers = [];
  pendingStartCol = -1; pendingStartRow = 0;
  holdRibbon = true; // the ribbon waits for the voyage and the story
  const sailing = voyageInto(realmOf(army.route)); // the chart covers the screen first, the map is set up under it
  showMap();
  void sailing.then(async () => { // 1장: the 주력 민족 chosen from the run's peoples, the other two drawn by the reels
    if (!peoplesDrawn()) { holdRibbon = false; announceChapter(); return; } // three peoples open: nothing to choose or draw
    const lead = await chooseAlly(1, peoplesOf(army));
    army.ally = lead;
    army.route = hardenRoute(makeRoute(army.seed, 1, army.route.realm, lead, undefined, [], peoplesOf(army)), level);
    showMap();
    await revealPeoples(1, lead, routePeoples(army.route).filter((o) => o !== lead)); holdRibbon = false; announceChapter();
  }); // 1장: all three peoples drawn by the reels; 개발자 모드도 항해·스토리를 보고 리본을 본다
}
/** 원정 준비: the first soldiers, picked from the run's peoples' recruits. The leader comes after the first fight is won (joining), once
 *  the player has seen his men and the foe; only 개발자 모드, which may begin anywhere, picks him here. 교리 are not picked here but at each chapter's goal. Offers are seeded by the run, so going back to the map and in again shows the same. */
let prep: { heroes: number[]; hero: number; kinds: UnitKind[]; step: number; joining: boolean } = { heroes: [], hero: 0, kinds: [], step: 0, joining: false };
const prepRecruits = () => [...new Set(routePeoples(army.route).map((o) => ORIGINS[o].recruit))];
const prepReady = () => prep.kinds.length === CAMPAIGN.startSoldiers;
function showBegin() {
  fighting = false;
  const heroes = startHeroes(runSeed);
  prep = { heroes, hero: heroes[0], kinds: Array.from({ length: CAMPAIGN.startSoldiers }, (_, i) => prepRecruits()[i % prepRecruits().length]), step: 0, joining: false };
  $('begin-hint').textContent = '';
  $('reroll').hidden = true;
  renderPrep();
  show('begin');
}
/** 첫 장수: the first fight's spoils, one of three to lead the army (not to be passed over). */
function showFirstHero() {
  const heroes = (army.loot ?? []).flatMap((l) => 'hero' in l ? [l.hero] : []);
  prep = { heroes, hero: heroes[0], kinds: [], step: 0, joining: true };
  $('begin-hint').textContent = ''; $('reroll').hidden = true;
  renderPrep();
  show('begin');
}
const prepHero = (id: number): Hero => ({ ...HERO_POOL.find((x) => x.id === id)!, ...heroFace(id), perks: [] });
const pressed = (b: HTMLElement, on: boolean) => { b.setAttribute('aria-pressed', String(on)); return b; };
const tipLine = (cls: string, name: string, t: string) => el('div', { className: 'tb-ln' }, el('span', { className: `tb-k ${cls}` }, name), el('span', {}, t));
/** A kind in a word or two: what it is, what it beats, what beats it. */
function kindTip(k: UnitKind) {
  const u = UNITS[k], role = roleOf(k);
  return el('div', { className: 'tb-card kind-tip' },
    el('div', { className: 'tb-head' }, el('img', { src: portrait(k, 0, u.mounted ? 2.4 : 3.3, 0, 512), alt: '' }),
      el('div', {}, el('strong', {}, u.name), el('span', { className: 'tb-tier' }, `${u.tier ?? 1}티어`), ...(u.note ? [el('p', {}, u.note)] : []))),
    el('div', { className: 'tb-lines' }, tipLine('good', '강함', role.strong), tipLine('bad', '약함', role.weak)));
}
/** The questions in turn. */
const prepSteps = (): readonly ('hero' | 'men')[] => prep.joining ? ['hero'] : army.developerMode ? ['hero', 'men'] : ['men'];
function renderPrep() {
  $('relic-tip').hidden = true; // the card under the mouse is drawn anew
  const steps = prepSteps(), step = steps[prep.step], face = (k: UnitKind) => portrait(k, 0, UNITS[k].mounted ? 2.4 : 3.3, 0, 512);
  const pick = (set: () => void) => () => { set(); sfx.ui('ok'); renderPrep(); };
  const card = (cls: string, on: boolean, onclick: () => void, ...kids: Node[]) => pressed(el('button', { type: 'button', className: `prep-card ${cls}`, onclick }, ...kids), on);
  let title = '', cards: Node[] = [], above: Node[] = [], say: Node[] = []; // say: the words of the one picked, and of no other
  if (step === 'hero') {
    title = prep.joining ? '함께할 장수를 고르세요' : '장수를 고르세요';
    cards = prep.heroes.map((id) => { const d = heroDef(id)!;
      return card('prep-hero', prep.hero === id, pick(() => { prep.hero = id; }), el('img', { src: portrait(d.kind, 0, heroZoom(d.kind), heroLook(id), 512), alt: '' }), el('b', {}, d.name), el('em', {}, cmdArt(d), COMMANDS[COMMAND_OF[d.key]].name)); });
    const c = COMMANDS[COMMAND_OF[heroDef(prep.hero)!.key]];
    say = [el('b', {}, `총대장 효과 · ${c.name}`), el('p', {}, c.gain(0)), el('p', { className: 'cost' }, c.cost)];
  } else {
    title = `병사 ${CAMPAIGN.startSoldiers}명을 고르세요`;
    // a card pressed puts one in a seat (all full: in place of another kind), a seat pressed empties it
    above = [el('div', { className: 'prep-seats' }, ...Array.from({ length: CAMPAIGN.startSoldiers }, (_, i) => { const k = prep.kinds[i];
      return k ? el('button', { type: 'button', className: 'prep-seat', title: '빼기', ariaLabel: `${UNITS[k].name} 빼기`, onclick: pick(() => { prep.kinds.splice(i, 1); }) }, el('img', { src: face(k), alt: '' })) : el('span', { className: 'prep-seat empty' }); }))];
    cards = prepRecruits().map((k) => { const n = prep.kinds.filter((x) => x === k).length;
      const c = card('prep-soldier', n > 0, pick(() => {
        if (prep.kinds.length >= CAMPAIGN.startSoldiers) { const at = prep.kinds.findIndex((x) => x !== k); if (at < 0) return; prep.kinds.splice(at, 1); }
        prep.kinds.push(k); prep.kinds.sort((a, b) => prepRecruits().indexOf(a) - prepRecruits().indexOf(b));
      }), el('img', { src: face(k), alt: '' }), el('b', {}, UNITS[k].name),
        el('span', { className: 'pc-next' }, el('i', {}, '▲'), ...(PROMOTIONS[k] ?? []).map((x) => tipped(el('img', { src: face(x), alt: UNITS[x].name }), () => [kindTip(x)]))),
        ...(n ? [el('strong', { className: 'pc-n' }, `×${n}`)] : []));
      c.oncontextmenu = (e) => { e.preventDefault(); const at = prep.kinds.lastIndexOf(k); if (at >= 0) pick(() => { prep.kinds.splice(at, 1); })(); }; // 우클릭: 한 명 빼기
      return c; });
  }
  $('begin-title').textContent = title;
  $('draw').className = `draw prep step-${step}`;
  $('draw').replaceChildren(...above, el('div', { className: 'prep-row' }, ...cards), el('div', { className: 'prep-say' }, ...say),
    ...(steps.length > 1 ? [el('div', { className: 'prep-dots', ariaLabel: `${prep.step + 1}/${steps.length}` }, ...steps.map((_, i) => el('i', { className: i === prep.step ? 'on' : '' })))] : []));
  const go = $<HTMLButtonElement>('go'), last = prep.step === steps.length - 1;
  go.disabled = last && !prep.joining && !prepReady();
  $('begin-back').hidden = prep.joining;
  go.textContent = prep.joining ? '합류' : !last ? '다음' : army.developerMode ? '부대 확정 · 이동' : '출발';
  $('begin-back').textContent = prep.step ? '이전' : '지도로';
}
$('begin-back').onclick = () => { if (prep.step) { prep.step--; renderPrep(); return; } pendingStartCol = -1; showMap(); };
/** A dot for each soldier a doctrine's first step asks for: ● there now, ◆ one of these men once promoted that way, ○ still to be found. */
function docPips(d: DoctrineId, a: ReturnType<typeof docAhead>) {
  return el('span', { className: 'doc-pips', ariaLabel: `지금 ${a.now}명, 승급하면 ${a.now + a.later}명` }, ...Array.from({ length: stepsAt(d)[0] }, (_, i) => el('i', { className: i < a.now ? 'now' : i < a.now + a.later ? 'later' : '' })));
}
const docAheadLine = (a: ReturnType<typeof docAhead>) => a.later ? [el('p', { className: 'tip-ahead' }, `◆ 승급 +${a.later}명: ${a.by.map((k) => UNITS[k].name).join(', ')}`)] : [];
/** 입문: the run's first name, as a moment of its own — the soldier the army now calls by name. */
function showFirstName(s: Soldier): Promise<void> {
  return new Promise((resolve) => {
    const u = UNITS[s.kind], h = s.history;
    const overlay = el('div', { className: 'game-confirm-overlay run-perk-pick deed-unlock first-name' });
    const close = () => { overlay.remove(); sfx.ui('ok'); resolve(); };
    overlay.append(el('section', { className: 'game-confirm-dialog run-perk-dialog deed-dialog first-name-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '부대의 첫 이름' },
      el('small', { className: 'game-confirm-kicker' }, '부대의 첫 이름'),
      el('div', { className: 'deed-stage' }, el('i', { className: 'deed-rays', ariaHidden: 'true' }), el('div', { className: 'deed-art first-name-art' }, el('img', { src: portrait(s.kind, u.tier ?? 1, u.mounted ? 2.4 : 3.0, 0, 256), alt: '' }))),
      el('h2', {}, s.name ?? u.name),
      el('p', { className: 'deed-done' }, `${u.name} · 참전 ${h?.battles ?? 0}회 · 처치 ${h?.kills ?? 0}`),
      el('p', { className: 'guide-line' }, '함께 살아남은 병사를 부대가 이름으로 부르기 시작했다. 오래 버틴 병사는 별명도 얻는다. 이름이 있는 병사가 쓰러지면 전사자 명부에 그 이름이 남는다.'),
      el('div', { className: 'game-confirm-actions' }, el('button', { type: 'button', className: 'primary game-confirm-accept', onclick: close }, '기억하겠다'))));
    document.body.append(overlay);
    sfx.ui('ok');
  });
}
/** 우호 부족: at the end of 1장 and 2장, the one people sure to recruit in the next chapter (the other two are drawn). */
/** 원정 세력 선택: before a run, five of the islanders and the foe peoples unlocked (a realm's boss fallen three times).
 *  With none unlocked there is nothing to choose: the five islanders, at once. Null: turned back. */
function pickPeoples(): Promise<Origin[] | null> {
  const open = (developerUnlocked ? [...FOE_PEOPLES] : unlockedFoes(localStorage)).filter((r) => liveFoePeoples().includes(r)), kills = foeBossKills(localStorage), slots = developerUnlocked ? 2 : Math.max(1, foeSlots(clearedLevel()));
  // each people's faces: the islanders' own signature, a foe people's face and its other 4티어
  const SIGNATURE: Partial<Record<Origin, UnitKind>> = { coast: 'phalanx', mountain: 'berserker', forest: 'marksman', wetland: 'marshReaper', nomad: 'nomadEliteJav' };
  const fours = (o: Origin) => { const out: UnitKind[] = [], walk = (k: UnitKind) => { if (UNITS[k].tier === 4) out.push(k); (PROMOTIONS[k] ?? []).forEach(walk); }; walk(ORIGINS[o].recruit); return out; };
  const reps = (o: Origin): UnitKind[] => {
    const first = isFoeOrigin(o) ? playKind(PLAY_TREES[foePeopleOf(o as FoeOrigin) as FoePeople].face) : SIGNATURE[o];
    const rest = fours(o).filter((k) => k !== first);
    return [...(first ? [first] : []), ...rest].slice(0, 2);
  };
  return new Promise((resolve) => {
    const overlay = el('div', { className: 'game-confirm-overlay run-perk-pick ally-pick people-pick' });
    const dialog = el('section', { className: 'game-confirm-dialog run-perk-dialog ally-dialog people-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '원정 세력 선택' });
    let chosen: Origin[] = [...PEOPLES];
    const count = el('small', { className: 'people-count' });
    const go = el('button', { type: 'button', className: 'primary game-confirm-accept', onclick: () => { if (chosen.length !== 5) return; overlay.remove(); sfx.ui('ok'); resolve(chosen); } }, '이 세력으로 출항');
    const back = el('button', { type: 'button', className: 'game-confirm-cancel', onclick: () => { overlay.remove(); resolve(null); } }, '돌아가기');
    const detail = el('div', { className: 'people-detail' });
    let sayTimer = 0;
    const say = (msg: string) => { sfx.ui('error'); count.textContent = msg; count.classList.add('warn'); clearTimeout(sayTimer); sayTimer = window.setTimeout(() => { count.classList.remove('warn'); sync(); }, 2000); };
    const isLocked = (o: Origin) => isFoeOrigin(o) && !open.includes(foePeopleOf(o as FoeOrigin) as FoePeople);
    const showDetail = (o: Origin) => {
      const foe = isFoeOrigin(o) ? foePeopleOf(o as FoeOrigin) as FoePeople : null, locked = isLocked(o);
      detail.replaceChildren(
        el('div', { className: 'people-detail-text' },
          el('div', { className: 'people-detail-head' }, crest(o, 'tab-crest'), el('strong', {}, ORIGINS[o].name), el('small', { className: foe ? 'tag foe' : 'tag' }, foe ? '적 세력' : '기본 세력')),
          el('p', {}, ORIGINS[o].blurb),
          ...(foe ? [el('p', { className: locked ? 'people-lock' : 'people-open' }, locked ? `🔒 해금 조건: ${REALMS[foe].foe} 보스 ${FOE_UNLOCK}회 처치 · 진행 ${Math.min(kills[foe] ?? 0, FOE_UNLOCK)}/${FOE_UNLOCK}` : `해금됨 · 한 원정에 적 세력은 ${slots > 1 ? '둘까지' : '하나만'}`)] : [])),
        el('div', { className: 'people-reps' }, ...reps(o).map((k) => el('div', { className: 'people-rep' },
          el('img', { src: portrait(k, UNITS[k].tier ?? 1, UNITS[k].mounted ? 2.4 : 3.0, 0, 256), alt: '' }),
          el('b', {}, UNITS[k].name), el('small', {}, `${UNITS[k].tier}티어 대표 병종`), el('small', { className: 'note' }, UNITS[k].note.replace(/^[^.]*의 얼굴\. /, '')))))); };
    const tile = (o: Origin) => {
      const locked = isLocked(o), foe = isFoeOrigin(o);
      const b = el('button', { type: 'button', className: `people-tile ${o}${locked ? ' locked' : ''}${foe ? ' foe-people' : ''}`, 'aria-disabled': String(locked),
        onpointerenter: () => showDetail(o), onfocus: () => showDetail(o),
        onclick: () => {
          showDetail(o);
          if (locked) return void say(`잠김 · ${REALMS[foePeopleOf(o as FoeOrigin) as FoePeople].foe} 보스 ${FOE_UNLOCK}회 처치로 해금`); // told in the dialog's own line: a toast sits under the dimmed backdrop
          if (chosen.includes(o)) chosen = chosen.filter((x) => x !== o);
          else if (foe && chosen.filter(isFoeOrigin).length >= slots) { const out = chosen.find(isFoeOrigin)!; chosen = [...chosen.filter((x) => x !== out), o]; } // one foe people a run (two from 승천 6): another pressed takes the first one's place
          else if (chosen.length < 5) chosen = [...chosen, o]; else return void say('다섯 세력이 다 찼습니다. 하나를 빼고 고르세요');
          sfx.ui('tab'); sync();
        } },
        crest(o, 'people-crest'), el('span', {}, ORIGINS[o].name), ...(locked ? [el('i', { className: 'people-lock-mark' }, '🔒')] : []));
      return b;
    };
    const tiles = new Map<Origin, HTMLElement>();
    const row = (label: string, os: Origin[], spare = 0, extra = '') => el('div', { className: `people-row ${extra}` }, el('div', { className: 'people-row-label' }, label),
      el('div', { className: 'people-row-cells' }, ...os.map((o) => { const t = tile(o); tiles.set(o, t); return t; }),
        ...[...Array(spare)].map(() => el('div', { className: 'people-tile empty' }, el('span', {}, '추후 공개')))));
    const sync = () => {
      tiles.forEach((t, o) => t.classList.toggle('on', chosen.includes(o)));
      count.textContent = `${chosen.length}/5 선택 · 적 세력 ${chosen.filter(isFoeOrigin).length}/${slots}`; go.disabled = chosen.length !== 5;
    };
    dialog.append(el('small', { className: 'game-confirm-kicker' }, '원정 준비'),
      el('h2', {}, '이번 원정의 세력'), el('p', {}, '다섯 세력을 고르세요. 각 장마다 이 중 세 세력이 마을과 영입에 나옵니다. 적 세력은 하나까지, 보스를 3번 쓰러뜨리면 열립니다.'),
      count,
      el('div', { className: 'people-table' }, row('기본', [...PEOPLES]), row('적', liveFoePeoples().map(foeOrigin), 2, 'two-lines')),
      detail,
      el('div', { className: 'game-confirm-actions' }, back, go));
    overlay.append(dialog); document.body.append(overlay);
    // one height for the told people, the tallest of them at this 글자 크기: the dialog never moves as the pointer goes from one to the next, and nothing is cut
    let tallest = 0;
    for (const o of [...PEOPLES, ...liveFoePeoples().map(foeOrigin)]) { showDetail(o); tallest = Math.max(tallest, detail.scrollHeight); }
    detail.style.height = `${tallest + 2}px`;
    showDetail(PEOPLES[0]); sync();
  });
}
/** A people to march with: at the start of the voyage one of the run's peoples (the 주력 민족), from 2장 one of the last chapter's three. */
function chooseAlly(chapter: number, list: Origin[] = routePeoples(army.route)): Promise<Origin> {
  const first = chapter === 1;
  return new Promise((resolve) => {
    const overlay = el('div', { className: 'game-confirm-overlay run-perk-pick ally-pick' });
    const dialog = el('section', { className: 'game-confirm-dialog run-perk-dialog ally-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '우호 부족 선택' });
    let chosen: Origin | null = null;
    const go = el('button', { type: 'button', className: 'primary game-confirm-accept', disabled: true, onclick: () => { if (!chosen) return; overlay.remove(); sfx.ui('ok'); toast(first ? `${ORIGINS[chosen].name} · 주력 민족` : `${ORIGINS[chosen].name} · ${chapter}장 우호 부족`); resolve(chosen); } }, '함께 가기');
    const line = (o: Origin) => { const k = ORIGINS[o].recruit, ns = [k, ...(PROMOTIONS[k] ?? [])].map((x) => UNITS[x].name); return ns.flatMap((n, i) => [el('span', { className: 'nw' }, i < ns.length - 1 ? `${n} ·` : n), ' ']); }; // a name and its dot stay together: no line starts with a dot
    const cards = list.map((o) => {
      const k = ORIGINS[o].recruit;
      const c = el('button', { type: 'button', className: `run-perk-card ally-card ${o}`, 'aria-pressed': 'false', onclick: () => {
        chosen = o; go.disabled = false; sfx.ui('tab');
        for (const x of cards) x.setAttribute('aria-pressed', String(x === c));
      } },
        el('img', { className: 'run-perk-art ally-fig', src: portrait(k, UNITS[k].tier ?? 1, UNITS[k].mounted ? 2.4 : 3.0, 0, 256), alt: '' }),
        el('strong', {}, ORIGINS[o].name),
        el('small', { className: 'ally-rep' }, first ? '주력 후보' : `우리 병사 ${menOf(army, o)}명`),
        el('small', {}, ORIGINS[o].blurb),
        el('small', { className: 'ally-line' }, ...line(o)));
      return c;
    });
    dialog.append(confirmCrest('star', '✦'), el('small', { className: 'game-confirm-kicker' }, first ? '원정 시작' : `${chapter - 1}장 돌파`),
      el('h2', {}, first ? '주력 민족' : '앞으로 함께할 부족'), el('p', {}, first ? '고른 민족은 1장 마을에서 늘 병사를 내줍니다. 나머지 두 민족은 무작위로 정해집니다.' : `고른 부족은 ${chapter}장에도 병사를 내줍니다. 나머지 두 민족은 무작위로 정해집니다.`),
      el('div', { className: `run-perk-cards ally-cards${list.length > 3 ? ' many' : ''}` }, ...cards),
      el('div', { className: 'game-confirm-actions' }, go));
    overlay.append(dialog); document.body.append(overlay);
  });
}
/** The chosen people is set; the other two of the new chapter spin through the rest and land on the drawn ones. */
function revealPeoples(chapter: number, ally: Origin | null, drawn: Origin[]): Promise<void> {
  return new Promise((resolve) => {
    const face = (o: Origin) => { const k = ORIGINS[o].recruit; return portrait(k, UNITS[k].tier ?? 1, UNITS[k].mounted ? 2.4 : 3.0, 0, 256); };
    const pics = Object.fromEntries(peoplesOf(army).map((o) => [o, face(o)])) as Record<Origin, string>;
    const overlay = el('div', { className: 'game-confirm-overlay run-perk-pick ally-pick ally-reveal' });
    const go = el('button', { type: 'button', className: 'primary game-confirm-accept', disabled: true, onclick: () => { overlay.remove(); sfx.ui('ok'); resolve(); } }, ally && chapter > 1 ? '출항' : '원정 시작');
    const slot = (o: Origin, fixed: boolean) => {
      // Reuse decoded portraits instead of requesting another image on every tick.
      const faces = new Map((fixed ? [o] : pool).map(x => [x, el('img', { className: 'run-perk-art ally-fig', src: pics[x], alt: '' })]));
      const name = el('strong', {}, ORIGINS[o].name);
      let img = faces.get(o)!;
      const card = el('div', { className: `run-perk-card ally-card ${fixed ? 'locked' : 'spinning'}` }, img, name, el('small', { className: 'ally-rep' }, fixed ? (chapter === 1 ? '주력 민족' : '우호 부족') : '추첨 중…'));
      return { card, faces, set: (x: Origin) => {
        const next = faces.get(x)!;
        if (next !== img) { img.replaceWith(next); img = next; }
        name.textContent = ORIGINS[x].name;
        card.className = `run-perk-card ally-card spinning ${x}`;
      } };
    };
    const pool = peoplesOf(army).filter((o) => o !== ally), spins = drawn.map((_, i) => slot(pool[(i * 2) % pool.length], false));
    overlay.append(el('section', { className: 'game-confirm-dialog run-perk-dialog ally-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: `${chapter}장 민족` },
      confirmCrest('star', '✦'), el('small', { className: 'game-confirm-kicker' }, `${chapter}장`), el('h2', {}, '이번 장의 민족'),
      el('p', {}, ally ? '나머지 두 민족은 무작위로 정해집니다.' : '이번 원정에서 병사를 내줄 세 민족을 뽑습니다.'),
      el('div', { className: 'run-perk-cards ally-cards' }, ...(ally ? [slot(ally, true).card] : []), ...spins.map((s) => s.card)),
      el('div', { className: 'game-confirm-actions' }, go)));
    document.body.append(overlay);
    const quick = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = () => spins.forEach((s, i) => {
      let n = 0; const stops = quick ? 0 : 14 + i * 6;
      const tick = () => {
        if (n >= stops) {
          s.set(drawn[i]); s.card.classList.replace('spinning', 'landed');
          (s.card.querySelector('.ally-rep') as HTMLElement).textContent = '무작위';
          sfx.ui('tab'); if (i === spins.length - 1) go.disabled = false; return;
        }
        s.set(pool[(n + i * 2) % pool.length]); n++;
        setTimeout(tick, 40 + n * n * 0.5); // slows to a stop
      };
      tick();
    });
    if (quick) start();
    else {
      // Let the initial cards paint before the first short timer starts.
      const portraits = spins.flatMap(s => Array.from(s.faces.values()));
      void Promise.allSettled(portraits.map(img => img.decode())).then(() =>
        requestAnimationFrame(() => requestAnimationFrame(start)));
    }
  });
}
$('go').onclick = () => {
  if (prep.joining) {
    const i = (army.loot ?? []).findIndex((l) => 'hero' in l && l.hero === prep.hero); if (i < 0) return;
    takeLoot(army, i); prep.joining = false; keep('map'); toast(`${heroDef(prep.hero)!.name} 합류`); showMap(); return;
  }
  if (pendingStartCol < 0) return;
  if (prep.step < prepSteps().length - 1) { prep.step++; renderPrep(); return; }
  if (!prepReady()) return;
  const dev = !!army.developerMode, route = army.route;
  const level = army.level ?? 1, guide = army.guide, peoples = army.peoples, pool = army.pool;
  army = newArmy(dev ? prep.hero : null, prep.kinds, runSeed, heroFace(prep.hero), peoples); // the five peoples picked before the voyage (a foe people among them) stay the run's
  army.level = level; army.route = route; // the level chosen and its route (마지막 관문) carry over to the army made here
  if (guide) army.guide = guide; // 입문 해금
  if (pool !== undefined && !dev) army.pool = pool;
  if (!dev) army.docIgniteDry = igniteDry(localStorage); // 점화 천장: dry runs so far
  if (asc(level, 3)) army.gold = ASC.startGold; // 빈 주머니
  if (dev) enableDeveloperArmy(army);
  else beginHistory(army);
  const first = pendingStartCol, row = pendingStartRow;
  pendingStartCol = -1; pendingStartRow = 0;
  enter(first, dev ? row : undefined);
};

// ---------- the route map ----------
const MAP_ART = `${import.meta.env.BASE_URL}assets/map/`;
/** 지도 칸 그림 중 세력 전용본이 있는 것 (assets/map/<그림>-<세력>.webp). 없는 칸은 1장 그림을 쓴다. */
const REALM_MAP_ART: Partial<Record<Realm, Set<string>>> = {
  north: new Set(['landing', 'battle', 'elite', 'boss', 'event', 'goal-seal', 'goal-hunt', 'goal-hold']),
  south: new Set(['battle', 'elite', 'boss', 'event', 'goal-seal', 'goal-hunt', 'goal-hold']),
  west: new Set(['battle', 'elite', 'boss', 'event', 'goal-seal', 'goal-hunt', 'goal-hold']),
  white: new Set(['battle', 'elite', 'boss', 'event', 'goal-seal', 'goal-hunt', 'goal-hold']),
  lion: new Set(['battle', 'elite', 'boss', 'event', 'goal-seal', 'goal-hunt', 'goal-hold']),
  wolf: new Set(['battle', 'elite', 'boss', 'event', 'goal-seal', 'goal-hunt', 'goal-hold']),
  bandits: new Set(['battle', 'elite', 'boss', 'event', 'goal-seal', 'goal-hunt', 'goal-hold']),
  pirates: new Set(['landing', 'battle', 'elite', 'boss', 'event', 'goal-seal', 'goal-hunt', 'goal-hold']),
};
/** 전투 유형·목표·진형 아이콘 (assets/ui): 예전의 글자 기호(⚑ ⛟ ▣ …) 대신 그린 그림 */
const UI_ART = `${import.meta.env.BASE_URL}assets/ui/`;
/** The round medal at the top of a confirm window: a painted one (assets/ui/crest-*), its old symbol kept for the paper theme. */
/** 처음 보는 것 안내: each card's painted picture (an icon without its own round frame sits in the brass ring); the glyph only when pictures are off. */
const TIP_ART: Record<TipId, [string, boolean]> = {
  village: ['i-hut', true], shop: ['i-anvil', true], noble: ['i-rank', true], wound: ['i-shield', false],
  death: ['i-skull', false], recover: ['i-pouch', false], scar: ['i-swords', false], promote: ['i-promote', true], relic: ['p-relic', true],
  gear: ['i-anvil', true], hero: ['i-banner', false], perk: ['crest-star', false], delegate: ['i-cog', false],
};
function tipCrest(id: TipId, glyph: string) {
  const [art, ring] = TIP_ART[id];
  return el('div', { className: `game-confirm-crest has-art tip-crest${ring ? ' ringed' : ''}`, ariaHidden: 'true' },
    el('img', { className: 'crest-art', src: `${UI_ART}${art}.webp`, alt: '' }), el('span', { className: 'crest-glyph' }, glyph));
}
function confirmCrest(art: 'flag' | 'anchor' | 'star' | 'chain', glyph: string) {
  return el('div', { className: 'game-confirm-crest has-art', ariaHidden: 'true' }, el('img', { className: 'crest-art', src: `${UI_ART}crest-${art}.webp`, alt: '' }), el('span', { className: 'crest-glyph' }, glyph));
}
/** A command card's painted picture (assets/ui/cmd-*). */
const cmdPic = (art: 'hold') => el('img', { className: 'cmd-pic', src: `${UI_ART}cmd-${art}.webp`, alt: '', draggable: false });
const modeArt = (m: BattleMode) => `${UI_ART}mode-${m}.webp`;
const goalArt = (g: GoalKind) => `${UI_ART}goal-${g}.webp`;
const formArt = (f: Formation) => `${UI_ART}form-${f}.webp`;
const formPic = (f: Formation) => el('img', { className: 'form-pic', src: formArt(f), alt: FORMATIONS[f].name, draggable: false });
/** A formation picture in place of its old symbol; kept as is while the formation does not change (redrawn every frame). */
function showForm(node: Element, f: Formation | null, fallback = '') {
  const key = f ?? `-${fallback}`;
  if ((node as HTMLElement).dataset.form === key) return;
  (node as HTMLElement).dataset.form = key;
  node.replaceChildren(...(f ? [formPic(f)] : fallback ? [fallback] : []));
}
// the chapter's realm names its ground, its goals, its elites and its chief
/** Every realm's boss. */
const BOSS_KINDS = new Set<UnitKind>(Object.values(FOE_TREES).map((t) => t.boss));
const crownRealm = {...REALMS.west,name:'검은왕관',foe:COAST_ENEMY_FACTION.name,fields:{...REALMS.west.fields,coast:'해안 상륙지'}};
const realmNow = () => (tutorial || practiceStage) ? { ...REALMS.bandits, foe: '약탈병' } : army.route.chapter === 4 ? crownRealm : REALMS[realmOf(army.route)]; // 훈련: the looters at the gate and the pier, never 망자
/** 보스 전용 전장: its own name and note on the muster screen instead of the drawn field's. */
const LAIR_INFO: Partial<Record<Realm, { name: string; note: string }>> = {
  pirates: { name: '붉은돛 포구', note: '두 곶 사이 만으로 상륙. 부두 위 해적왕 진영' },
};
const fieldName = (f: Field) => realmNow().fields?.[f] ?? FIELDS[f].name;
const goalName = (g: GoalKind) => realmNow().goals?.[g]?.name ?? GOALS[g].name;
const goalNote = (g: GoalKind) => realmNow().goals?.[g]?.note ?? GOALS[g].note;
/** Road meetings that have their own picture (assets/ui/ev-<id>.webp); the rest draw a plain scene. */
const ART_READY = new Set<string>(['armory', 'refugees', 'chapel', 'wreck', 'burnt', 'captive', 'ice', 'whalers', 'abbey', 'storm', 'trader', 'whitePass', 'whiteDeserters', 'greyKnights', 'whiteSmith', 'lionManor', 'lionLevy', 'lionKnights', 'wolfNomads', 'wolfCaravan', 'wolfHorses', 'nobleCompany']);
// a later realm's own pictures (snowbound north, desert south, grey west); a picture it lacks yet falls back as listed, else to the first chapter's
const REALM_ART: Partial<Record<Realm, Record<string, string>>> = {
  north: { 'village-coast': '-north', 'village-mountain': '-north', 'village-forest': '-north', 'camp-night': '-north', 'trader-stall': '-north' },
  south: { 'village-coast': 'village-forest-south', 'village-mountain': '-south', 'village-forest': '-south', 'camp-night': '-south', 'trader-stall': '-south' },
  white: { 'village-coast': 'village-white', 'village-mountain': 'village-white', 'village-forest': 'village-white', 'camp-night': '-white', 'trader-stall': '-white' }, // 백십자: 알프스 산간 마을·야영·행상인
  lion: { 'village-coast': 'village-lion', 'village-mountain': 'village-lion', 'village-forest': 'village-lion', 'camp-night': '-lion', 'trader-stall': '-lion' }, // 황금사자: 왕령 농경 마을·야영·행상인
  wolf: { 'village-coast': 'village-wolf', 'village-mountain': 'village-wolf', 'village-forest': 'village-wolf', 'camp-night': '-wolf', 'trader-stall': '-wolf' }, // 푸른늑대: 목책 유목 마을·초원 야영·대상 천막
  pirates: { 'camp-night': '-pirates', 'trader-stall': '-pirates' }, // 해적단: 밤 해변 야영·부두 밀수 노점
  bandits: { 'camp-night': '-bandits', 'trader-stall': '-bandits' }, // 도적단: 숲속 야영·장물 노점 (마을은 1장 그림 그대로)
  west: { 'village-coast': '-west', 'village-mountain': 'village-coast-west', 'village-forest': '-west', 'camp-night': '-west', 'trader-stall': '-west' },
};
const realmArt = (base: string) => { if (army.route.chapter === 4 && base === 'camp-night') return 'camp-night-crown'; const v = REALM_ART[realmOf(army.route)]?.[base] ?? ''; return v.startsWith('-') || !v ? base + v : v; };
const eliteName = (e: EliteKind) => ELITES[e].name;
const bossName = () => UNITS[realmNow().boss].name;
/** Gold, soldiers and relics on a small plate: a coin, a helmet, a medal. */
const purse = () => `<span>${icon('coin')}${goldText(army)}</span><span>${icon('helmet')}${army.soldiers.length}/${armyCap(army)}명</span><span>${icon('relic')}${army.relics.length}개</span>`;
/** The purse at the foot of a stop (village, road meeting, spoils): the same plaque and icons as the map's top bar. */
function stopPurse(extra = '') {
  const g = $('village-gold');
  g.className = 'purse stop-purse';
  g.innerHTML = purse() + (extra ? `<span class="stop-extra">${extra}</span>` : '');
}
/** The map's coin faces and its glow. */
const MAP_DEFS = `<defs>${Object.entries({ battle: ['#6a4a2e', '#3a2616'], elite: ['#a8323a', '#5a1418'], village: ['#4f9a68', '#23573a'], camp: ['#8a6a34', '#4a3618'],
  event: ['#6a5a9a', '#352a5a'], shop: ['#9a7424', '#4a3410'], goal: ['#5a3e22', '#2e1e10'], boss: ['#7a1e26', '#36090e'], been: ['#5a4632', '#30241a'], rim: ['#f6dc8a', '#a8742a'] })
  .map(([k, [a, b]]) => `<radialGradient id="mf-${k}" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`).join('')}
  <filter id="mglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5" result="b"/><feFlood flood-color="#ffd45c" flood-opacity=".8"/><feComposite in2="b" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;

let announced = 0; // the chapter whose ribbon was last shown
let holdRibbon = false; // while the chapter's cutscene (and its word) is up, the ribbon waits to be seen
function announceChapter() {
  announced = army.route.chapter;
  const head = $('map').querySelector('header')!;
  head.classList.remove('announce'); void head.offsetWidth; head.classList.add('announce');
  head.onanimationend = () => head.classList.remove('announce');
}
/** 4장's chart title: the fight the army stands at or goes to next. */
const streetNews = new WeakMap<object, { bars: number; freed: number; ours: number; counter: boolean }>();
const throneNews = new WeakMap<object, { phase: number; shield: boolean; priests: number; half: boolean }>();
const convoyNews = new WeakMap<object, { ambush: number; raid: number; lost: number; hit?: boolean; down?: boolean }>();
function ch4Stage(r: typeof army.route) {
  const row = r.rows.slice(Math.max(0, r.row)).find((x) => x[0] && isCombatPlace(x[0]) && !x[0].cleared)?.[0] ?? r.rows[Math.max(0, r.row)]?.[0];
  return row?.coastAssault ? '해안 관문' : row?.convoy ? '숲길 호송' : row?.clash ? '성벽 공성전' : row?.street ? '왕도 시가전' : '왕궁 결전';
}
/** 4장's coalition villages are of the people the army stands best with, settled as the army comes to them. */
function settleAllyVillages() {
  const r = army.route;
  if (r.chapter !== 4) return;
  r.rows.forEach((row, ri) => row.forEach((p) => { if (p.allyVillage && ri > r.row) p.origin = legionPeople(army, () => 0); }));
}
function showMap() {
  guideCheck();
  fillDeveloperXp(army);
  settleAllyVillages();
  fighting = false;
  keep('map');
  show('map');
  drawMap();
}
/** The chapter's chart, drawn: on its own screen, or behind a stop on the road (a camp, a meeting, a village). */
let pawnAt: { key: string; row: number; col: number; chapter: number } | null = null; // where the map's banner stood when last drawn
function drawMap() {
  const r = army.route;
  const realm = realmOf(r);
  $('map').dataset.realm = realm;
  $('map').dataset.chapter = String(r.chapter); // 4장: its own chart of the coast
  $('dev-chapters').hidden = !army.developerMode;
  $('map').classList.toggle('developer-map', !!army.developerMode);
  $('map').classList.toggle('escape-map', !!practiceStage);
  if (practiceStage) $('map-title').innerHTML = '<b>프롤로그 · 왕국 탈출</b>'; else $('map-title').innerHTML = `<b>제 ${r.chapter}장 · ${r.chapter === 4 ? `검은왕관 · ${ch4Stage(r)}` : REALMS[realm].name}</b>`;
  $('map-bar-title').textContent = $('map-title').textContent;
  // the chapter's ribbon shows once, the first time its chart opens, then fades away
  if (announced !== r.chapter && !holdRibbon) announceChapter(); // a redraw while it plays leaves it playing
  $('map-stats').innerHTML = purse();
  $('map-gold').hidden = true; // a tapped place is told in a small card beside it
  $('map-gold').onmouseleave = (e) => { if (document.querySelector('#route .chosen')) return; const to = e.relatedTarget as Element | null; if (!to?.closest?.('#route g[role=button]')) $('map-gold').hidden = true; };
  relicRow($('map-relics'));
  document.getElementById('map-doctrine')?.remove();
  mapDoctrines($('map-relics')); // 교리: icons first in the relic row, as in a fight (a hover or tap shows the card)
  fitMapCorner();
  // 뒷이야기: what an earlier choice will bring back, and how many steps on
  const pending = practiceStage ? [] : storyPending(army);
  document.getElementById('map-echoes')?.remove();
  if (pending.length) {
    const box = el('div', { id: 'map-echoes', className: 'map-echoes' }, el('b', {}, '📜 뒷이야기'),
      ...pending.map((e) => el('span', { className: `map-echo${e.bad ? ' bad' : ''}` }, el('i', {}, e.title), el('small', {}, e.left ? `${e.left}칸 뒤 쉼터` : '다음 쉼터'))));
    hoverTip(box, () => ['지난 선택의 결과가 돌아옵니다. 표시된 칸 이후, 전투가 아닌 칸(이벤트·마을·야영지·상점)에 처음 들어갈 때 나타납니다.']);
    $('map').append(box);
  }
  const W = 128, cols = r.rows.length;
  // Spread the route across the available landscape width. Keep lane spacing just large enough
  // for the alternating labels, so the SVG uses the panel instead of floating in its centre.
  // The chart fills the screen top to bottom: lanes spread as far as its height allows.
  const route = $('route'), cs = getComputedStyle(route);
  const boxW = route.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), boxH = route.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const VW = 40 * 2 + (cols - 1) * W + 52;
  const H = boxH > 0 && boxW > 0 ? Math.max(54, Math.min(150, (VW * boxH / boxW - 128) / (ROUTE.lanes - 1))) : 64;
  const big = 1.35; // 0.315: the shorter chart has room, so its places read at a glance
  // Larger node artwork and hit targets on touch screens; desktop keeps the original scale.
  const touchScale = matchMedia('(pointer: coarse)').matches ? 1.6 : 1.3;
  const open = new Set(choices(r));
  const visiblePaths = visibleRoutePaths(r);
  const dev = !!army.developerMode;
  // the coins it will come back at: from its row on, the first row with a stop that is no fight
  const echoAt = new Map<string, Pending[]>();
  for (const e of pending) {
    for (let ri = Math.max(e.due, r.row + 1); ri < r.rows.length; ri++) {
      const stops = r.rows[ri].map((p, i) => [p, i] as const).filter(([p, i]) => !isCombatPlace(p) && !p.locked && (dev || visiblePaths.nodes[ri]?.has(i)));
      if (!stops.length) continue;
      for (const [, i] of stops) { const k = `${ri}:${i}`; echoAt.set(k, [...(echoAt.get(k) ?? []), e]); }
      break;
    }
  }
  const radOf = (row: number, p: Place) => (p.type === 'boss' ? 34 : !practiceStage && r.row < 0 && row === 0 ? 27 : p.type === 'elite' || p.goal ? 25 : 23) * big * touchScale;
  // Each column keeps its lane order, but places in it never overlap: a neighbour too close is pushed
  // apart, within the chart's height; a column too full for that is spread evenly and staggered sideways.
  const lo = 44, hi = 48 + (ROUTE.lanes - 1) * H + 36;
  const spot = r.rows.map((row, ri) => {
    const want = row.map((p) => 48 + p.lane * H + (ri % 2 ? 7 : -7));
    const gap = row.map((p, i) => i ? radOf(ri, row[i - 1]) + radOf(ri, p) + 4 : 0);
    const need = gap.reduce((a, b) => a + b, 0);
    const x0 = 40 + ri * W + (ri === cols - 1 ? 24 : 0);
    if (row.length > 1 && need > hi - lo) {
      const step = (hi - lo) / (row.length - 1);
      return row.map((_, i) => ({ x: x0 + (i % 2 ? 20 : -20), y: lo + i * step }));
    }
    const y = [...want];
    for (let i = 1; i < y.length; i++) y[i] = Math.max(y[i], y[i - 1] + gap[i]);
    for (let i = y.length - 1; i >= 0; i--) y[i] = Math.min(y[i], i === y.length - 1 ? Math.max(hi, want[i]) : y[i + 1] - gap[i + 1]);
    for (let i = 0; i < y.length; i++) y[i] = Math.max(y[i], i ? y[i - 1] + gap[i] : Math.min(lo, want[i]));
    return y.map((v) => ({ x: x0, y: v }));
  });
  const pos = (row: number, i: number) => {
    if (!practiceStage) return spot[row][i];
    const [x, y] = escapeMap.stops[row];
    return { x, y };
  };
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const VH = 104 + (ROUTE.lanes - 1) * H + 24;
  const bounds = r.rows.flatMap((row, ri) => row.map((p, i) => ({ ...pos(ri, i), extent: radOf(ri, p) * (p.type === 'boss' ? 1.42 : 1.12) + 12 })));
  { // keep the coins off the chart's frame: a margin all round, so the road sits on the painted land, not its border
    const [vx, vy, vw, vh] = wholeMapViewBox(VW, VH, bounds).split(' ').map(Number), mx = vw * 0.05, my = vh * 0.09;
    svg.setAttribute('viewBox', [vx - mx, vy - my, vw + mx * 2, vh + my * 2].map((n) => n.toFixed(1)).join(' '));
  }
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.innerHTML = MAP_DEFS;
  if (practiceStage) {
    svg.setAttribute('viewBox', `0 0 ${escapeMap.width} ${escapeMap.height}`);
    const art = document.createElementNS(ns, 'image');
    art.setAttribute('width', String(escapeMap.width));
    art.setAttribute('height', String(escapeMap.height));
    art.setAttribute('preserveAspectRatio', 'none');
    art.setAttribute('href', `${MAP_ART}background-escape.webp`);
    svg.append(art);
  }
  svg.classList.toggle('big', big > 1); // room for the general's name
  const walked = (ri: number, i: number, j: number) => ri < r.row && r.trail[ri] === i && r.trail[ri + 1] === j;
  // a pale parchment band under every road, so the roads read on any painted chart (a dark forest, a busy coast)
  const casing = document.createElementNS(ns, 'g'); casing.setAttribute('class', 'route-casing'); casing.setAttribute('aria-hidden', 'true');
  svg.append(casing);
  r.rows.forEach((row, ri) => row.forEach((p, i) => p.next.forEach((j) => {
    const a = pos(ri, i), b = pos(ri + 1, j);
    const line = document.createElementNS(ns, 'path');
    const bend = (b.x - a.x) * 0.48;
    line.setAttribute('d', `M${a.x},${a.y} C${a.x + bend},${a.y} ${b.x - bend},${b.y} ${b.x},${b.y}`);
    if (walked(ri, i, j)) line.classList.add('walked');
    else if (!dev && !visiblePaths.edge(ri, i, j)) line.classList.add('unreachable');
    else if (ri === r.row && i === r.col) line.classList.add('ahead');
    else line.classList.add('possible-route');
    if (practiceStage) line.setAttribute('d', escapeMap.bends[ri]);
    const band = line.cloneNode() as SVGPathElement; casing.append(band);
    svg.append(line);
  })));
  r.rows.forEach((row, ri) => row.forEach((p, i) => {
    const { x, y } = pos(ri, i);
    const g = document.createElementNS(ns, 'g');
    g.classList.add('place', p.type);
    if (p.type === 'village' && p.origin) g.classList.add(`origin-${p.origin}`);
    const reachable = !p.locked && (dev || (ri === r.row + 1 && open.has(i))); // 4장's later places are shut for now
    if (reachable) g.classList.add('open');
    else if (p.locked) g.classList.add('unreachable', 'locked');
    else if (!visiblePaths.nodes[ri].has(i)) g.classList.add('unreachable', 'locked');
    else if (ri > r.row) g.classList.add('future-route');
    const current = ri === r.row && i === r.col;
    if (current) g.classList.add('here');
    if (!dev && (ri < r.row || (ri === r.row && i !== r.col))) g.classList.add('past');
    if (ri < r.row && r.trail[ri] === i) g.classList.add('been');
    // 랜덤 이벤트: a meeting on the road is not known till the army walks into it
    const veiled = !dev && !hasOp(army, 'mapmaker') && (p.type === 'event' || !!p.ambush) && !p.revealed && !current && !(ri < r.row && r.trail[ri] === i);
    const name = veiled ? '알 수 없는 사건' : p.coastAssault ? '해안 관문 돌파' : p.clash ? '성벽 공성전' : p.convoy ? '공성 자재 호위' : p.street ? '왕도 시가전' : p.throne ? '왕궁 결전' : p.title ? p.title : p.stub ? (p.type === 'boss' ? '왕궁 결전 · 준비 중' : '준비 중인 전장') : !practiceStage && r.row < 0 && ri === 0 ? `${fieldName(p.field!)} ${inlandRealm(realmOf(r))?'진입로':'상륙지'}` : p.type === 'village' ? `${ORIGINS[p.origin!].name} 마을` : p.type === 'boss' ? `${bossName()} · ${fieldName(p.field!)}`
      : p.type === 'elite' ? `정예 · ${eliteName(p.elite!)}` : p.type === 'camp' ? '야영지' : p.goal ? goalName(p.goal)
      : p.event === 'merchant' ? '행상인' : p.event === 'ruins' ? '버려진 진지' : p.type === 'event' ? '갈림길' : fieldName(p.field!);
    const firstLanding = !practiceStage && r.row < 0 && ri === 0;
    if (firstLanding) g.classList.add('landing');
    const rad = radOf(ri, p);
    const shop = !veiled && (p.event === 'merchant' || p.event === 'ruins'); // the meetings that deal in relics are marked in gold, with a picture
    if (shop) g.classList.add('shop');
    if (p.goal) g.classList.add('goal');
    const been = ri < r.row && r.trail[ri] === i || (current && (!isCombatPlace(p) || !!p.cleared));
    // a coin: a gold rim round a face of the place's colour, the picture on it; where the army has been, a tick
    const face = been ? 'been' : p.goal ? 'goal' : shop ? 'shop' : veiled ? 'event' : p.type;
    const corners = Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 3 * k - Math.PI / 2; return `${(x + Math.cos(a) * rad).toFixed(1)},${(y + Math.sin(a) * rad).toFixed(1)}`; }).join(' ');
    const spikes = p.type === 'boss' ? `<path class="spikes" d="${Array.from({ length: 16 }, (_, k) => { const a = (k / 16) * Math.PI * 2 - Math.PI / 2, d = rad * (k % 4 === 0 ? 1.42 : k % 2 ? 1.02 : 1.2); return `${k ? 'L' : 'M'}${(x + Math.cos(a) * d).toFixed(1)} ${(y + Math.sin(a) * d).toFixed(1)}`; }).join('')}z"/>` : '';
    const nodeShape = `<polygon class="node-rim" points="${corners}"/><polygon class="node-face" points="${Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 3 * k - Math.PI / 2; return `${(x + Math.cos(a) * (rad - 4 * big)).toFixed(1)},${(y + Math.sin(a) * (rad - 4 * big)).toFixed(1)}`; }).join(' ')}"/>`;
    const waxSeal = p.type === 'boss' ? `<g class="wax-seal" transform="translate(${x} ${y})"><path d="${Array.from({length:24},(_,k)=>{const a=k*Math.PI/12-Math.PI/2,d=k%2?43:48;return `${k?'L':'M'}${(Math.cos(a)*d).toFixed(1)} ${(Math.sin(a)*d).toFixed(1)}`;}).join('')}z"/><circle r="39"/><circle r="34"/><path d="M-19 -5q19 -25 38 0q-19 25 -38 0z M-13 17h26"/></g>` : '';
    // the painted picture of the place (public/assets/map), on the coin
    const art = veiled ? 'event' : p.coastAssault ? 'landing' : p.clash ? 'clash' : p.convoy ? 'battle' : p.street ? 'elite' : p.stub ? (p.type === 'boss' ? 'boss' : 'event') : firstLanding ? (inlandRealm(realmOf(r))?'battle':'landing') : p.type === 'boss' ? 'boss' : p.goal ? `goal-${p.goal}` : p.type === 'village' ? villageArt(p.origin)
      : p.event === 'merchant' || p.event === 'ruins' ? p.event : p.type === 'event' ? 'event' : p.type === 'goal' ? 'battle' : p.type;
    // 북방: its own pictures for the fights, the meetings and the landing
    const artFile = !p.coastAssault && !p.clash && !p.stub && REALM_MAP_ART[realmOf(r)]?.has(art) ? `${art}-${realmOf(r)}` : art; // a realm's own coin picture where it has one, else the first chapter's
    const side = p.type === 'boss' ? rad * 1.5 : (rad - 4 * big) * 1.44; // inside the coin's face, not over its rim
    const picture = `<image class="map-art" href="${MAP_ART}${artFile}.webp" x="${(x - side / 2).toFixed(1)}" y="${(y - side / 2).toFixed(1)}" width="${side.toFixed(1)}" height="${side.toFixed(1)}"/>`;
    // 전투 유형: a small gold badge with its mark at the coin's upper right
    const badge = ''; // 0.245.5: 일반 전투의 유형(포위망·호송…)은 지도에 표시하지 않음 — 일반·정예만 구분, 유형은 전투에 들어가서 안내
    g.innerHTML = `<title>${name}</title>${waxSeal}${spikes}${current ? `<circle class="here-pulse" cx="${x}" cy="${y}" r="${(rad * 1.05).toFixed(1)}" aria-hidden="true"/><polygon class="current-halo" points="${corners}" aria-hidden="true"/>` : ''}${nodeShape}${picture}${badge}${current ? `<image class="map-piece" href="${MAP_ART}map-piece.webp" x="${(x - rad * 1.55).toFixed(1)}" y="${(y - rad * 1.95).toFixed(1)}" width="${(rad * 1.05).toFixed(1)}" height="${(rad * 1.5).toFixed(1)}" aria-hidden="true"/>` : ''}` + (been && current ? `<g class="been-mark"><circle cx="${(x + rad * 0.62).toFixed(1)}" cy="${(y + rad * 0.58).toFixed(1)}" r="${(rad * 0.34).toFixed(1)}"/>${iconAt('check', x + rad * 0.62, y + rad * 0.58, rad * 0.46)}</g>` : '');
    const echoes = echoAt.get(`${ri}:${i}`);
    if (echoes) { // a scroll at the coin's upper left: an earlier choice comes back here
      const ex = x - rad * 0.7, ey = y - rad * 0.64, er = rad * 0.42;
      g.insertAdjacentHTML('beforeend', `<g class="echo-badge${echoes.every((e) => e.bad) ? ' bad' : ''}"><circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="${er.toFixed(1)}"/><text x="${ex.toFixed(1)}" y="${(ey + er * 0.36).toFixed(1)}" font-size="${(er * 1.1).toFixed(1)}" text-anchor="middle">📜</text><title>뒷이야기: ${echoes.map((e) => e.title).join(', ')}</title></g>`);
    }
    if (reachable && !dev) g.setAttribute('filter', 'url(#mglow)');
    // Node names stay in the selected-place panel; keep the map itself icon-only.
    const nodeLabel = veiled ? '랜덤 이벤트' : p.coastAssault ? '상륙 작전' : p.clash ? '공성전' : p.convoy ? '호송' : p.street ? '시가전' : p.throne ? '최종 보스' : p.stub ? '준비 중' : firstLanding ? (inlandRealm(realmOf(r))?'진입로':'상륙지') : p.type === 'boss' ? REALMS[realmOf(r)].bossTitle : p.goal ? goalName(p.goal)
      : p.type === 'elite' ? '정예' : p.type === 'village' ? '마을' : p.type === 'camp' ? '야영지'
      : p.type === 'event' ? (p.event === 'merchant' ? '행상인' : p.event === 'ruins' ? '폐허' : '사건') : '전투';
    // the next places are scouted: their whole host is known (the island number is certain only for them)
    const scoutAhead = hasOp(army, 'mapmaker') && isCombatPlace(p) && ri > r.row && ri <= r.row + PERK_FX.scoutRows; // 지도 제작자: two rows ahead
    const originalHost = veiled ? null : practiceStage ? (ri === 4 ? escapeHost('harbor') : null) : (!dev && (reachable || scoutAhead)) || (current && isCombatPlace(p) && !p.cleared) ? hostAt(ri, i) : null;
    // The footer is deliberately minimal: place name, enemy unit portraits, and the move action.
    const activate = () => {
      if (current && isCombatPlace(p) && !p.cleared) { showSetup(true); return; }
      // the place the army stands at: a village, a camp, a stop on the road can be gone back into till the army moves on
      if (current && p.stub) return;
      if (current && !isCombatPlace(p) && practiceStage) return;
    if (current && !isCombatPlace(p)) { if (p.type === 'village') showVillage(p); else showStop(p); return; }
      if (!reachable) return;
      if (!army.heroes.length && !army.soldiers.length && r.row < 0) { pendingStartCol = i; pendingStartRow = ri; showBegin(); }
      else enter(i, dev ? ri : undefined);
    };
    const restsHere = p.type === 'event' && !veiled && !p.cleared && hurtCount() > 0; // a meeting rests a few of the hurt (MEETING.heal)
    /** The place told in the small card beside its coin: shown on hover, kept while the coin is chosen. */
    const describe = (full = false) => {
      $('map-gold').hidden = false;
      const host = dev ? hostAt(ri, i) : originalHost;
      const shut = !reachable && !(current && isCombatPlace(p) && !p.cleared);
      $('map-gold').classList.toggle('brief', !full);
      if (!full) { // hover: the name and one line of marks; the whole story waits for a tap
        const marks: string[] = [];
        if (host) marks.push(`⚔ 적 ${hostCount(host).reduce((n, [, c]) => n + c, 0)}명`);
        const men = p.type === 'village' ? mapHires(p) : [];
        if (men.length) marks.push(`모집 ${men.reduce((n, m) => n + m.n, 0)}명${men.some((m) => m.trade) ? ` · 전문 ${men.filter((m) => m.trade).map((m) => UNITS[m.kind].name.split(' ').slice(1).join(' ')).join('·')}` : ''}`);
        if (restsHere) marks.push(meetingRestText());
        if (shut) marks.push(p.coastAssault && p.cleared ? '✓ 점령' : '🔒');
        $('map-gold').replaceChildren(el('div', { className: 'map-place-copy' }, el('b', {}, name), ...(marks.length ? [el('small', { className: 'map-brief' }, marks.join(' · '))] : [])));
        placePop(g);
        return;
      }
      const nameplate = el('div', { className: 'map-place-copy' }, el('b', {}, name), ...(p.coastAssault ? [el('small',{className:'mode-note'},'두 방어선을 돌파하고 수비대장 처치')] : []), ...(p.clash ? [el('small',{className:'mode-note'},'망루 점령 → 성문 파괴 → 기사단장 처치' + (r.ch4?.carts !== undefined ? ` · 호송한 수레 ${r.ch4.carts}대` : ''))] : []), ...(p.convoy ? [el('small',{className:'mode-note'},'수레 호송 · 성벽 앞 수비선 격파')] : []), ...(p.street ? [el('small',{className:'mode-note'},'구역 깃발을 차례로 점령해 왕궁 광장까지')] : []), ...(p.throne ? [el('small',{className:'mode-note'},'최종 보스 · 왕 모르반 처치')] : []), ...(p.stub ? [el('small',{className:'mode-note'},p.locked ? '추후 업데이트 예정. 현재 비활성화' : '추후 업데이트 예정. 지나서 다음 전장으로 이동')] : []), ...(host?.lopsided ? [el('small', { className: 'mode-note' }, `극단 편성: 적 대부분이 ${UNITS[host.lopsided].name}`)] : []));
      const men = p.type === 'village' ? mapHires(p) : [];
      const models = el('div', { className: 'map-host-models' + (men.length ? ' map-hires' : ''), ariaLabel: men.length ? '모집할 수 있는 병사' : '출전 병종' });
      for (const m of men) models.append(hireModel(m));
      if (host) for (const [kind, count] of hostCount(host)) {
        const model = el('button', { type: 'button', className: 'map-host-model', title: `${UNITS[kind].name} 정보 보기`, ariaLabel: `${UNITS[kind].name} ${count}명 정보 보기` },
          el('img', { src: portrait(kind, 0, 2.4), alt: UNITS[kind].name }));
        if (count > 1) model.append(el('small', {}, String(count)));
        model.onclick = (event: MouseEvent) => { event.stopPropagation(); foeCard(host, kind, count, model); };
        models.append(model);
      }
      $('map-gold').replaceChildren(nameplate, models, ...(restsHere ? [el('small', { className: 'mode-note' }, meetingRestText())] : []), ...(veiled ? [] : scouted(p)));
      if (!reachable && !(current && isCombatPlace(p) && !p.cleared)) $('map-gold').append(el('span', { className: 'map-locked-note' }, p.coastAssault && p.cleared ? '점령 완료' : p.locked ? '준비 중 · 비활성화' : '🔒'));
      placePop(g);
    };
    // First click chooses the place; clicking the chosen place again enters it.
    const tell = () => {
      if (practiceStage && reachable) { activate(); return; }
      if (g.classList.contains('chosen')) { activate(); return; }
      for (const o of svg.querySelectorAll('.chosen')) o.classList.remove('chosen');
      g.classList.add('chosen');
      describe(true);
    };
    (g as unknown as { describe: () => void }).describe = () => describe(true);
    // a place clicked keeps its card till another place is clicked: a hover elsewhere neither shuts it nor takes its room
    g.addEventListener('mouseenter', () => { const held = svg.querySelector('.chosen'); if (!held || held === g) describe(held === g); });
    g.addEventListener('mouseleave', (e) => { // a place only hovered over takes its card with it: no earlier place's card stays over the next one
      if (svg.querySelector('.chosen')) return;
      const to = (e as MouseEvent).relatedTarget as Node | null;
      if (to && $('map-gold').contains(to)) return; // ...unless the pointer went into the card, to its unit pictures
      $('map-gold').hidden = true;
    });
    g.addEventListener('click', tell);
    g.setAttribute('tabindex', '0');
    g.setAttribute('role', 'button');
    g.setAttribute('aria-label', current ? `${name} · 현재 위치` : !dev && !visiblePaths.nodes[ri].has(i) ? `${name} · 갈 수 없는 경로` : name);
    if (current) g.setAttribute('aria-current', 'location');
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tell(); } });
    svg.append(g);
  }));
  // 내 위치: the army's banner stands on the place it is at; when it has moved on since the chart was last drawn it walks
  // the road from the last place to this one
  if (r.row >= 0 && r.rows[r.row]?.[r.col]) {
    const here = pos(r.row, r.col), hr = radOf(r.row, r.rows[r.row][r.col]);
    const pawn = document.createElementNS(ns, 'g');
    pawn.classList.add('army-pawn'); pawn.setAttribute('aria-hidden', 'true');
    const k = hr / 25 * 1.45; // drawn round its foot, scaled with the coin (0.246.8: 2.6 stood twice the coin tall)
    pawn.innerHTML = `<g class="pawn-body" transform="scale(${k.toFixed(2)})"><ellipse class="pawn-shadow" cx="0" cy="0" rx="11" ry="3.5"/>`
      + `<path class="pawn-pole" d="M0 0 V-46"/><path class="pawn-flag" d="M1 -45 H25 L19 -37.5 L25 -30 H1 Z"/><path class="pawn-flag-band" d="M1 -40 H22"/>`
      + `<circle class="pawn-knob" cx="0" cy="-47" r="2.4"/><path class="pawn-shield" d="M-9 -22 H3 V-13 Q3 -5 -3 -2 Q-9 -5 -9 -13 Z"/></g>`;
    const foot = { x: here.x - hr * 0.45, y: here.y - hr * 0.35 };
    pawn.setAttribute('transform', `translate(${foot.x.toFixed(1)} ${foot.y.toFixed(1)})`);
    svg.append(pawn);
    const key = `${r.chapter}:${r.row}:${r.col}`, last = pawnAt;
    pawnAt = { key, row: r.row, col: r.col, chapter: r.chapter };
    if (last && last.key !== key && last.chapter === r.chapter && last.row === r.row - 1 && r.rows[last.row]?.[last.col] && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const a = pos(last.row, last.col), ar = radOf(last.row, r.rows[last.row][last.col]), from = { x: a.x - ar * 0.45, y: a.y - ar * 0.35 };
      const bend = (foot.x - from.x) * 0.48, t0 = performance.now(), T = 900;
      const at = (t: number) => { const u = 1 - t; return { x: u * u * u * from.x + 3 * u * u * t * (from.x + bend) + 3 * u * t * t * (foot.x - bend) + t * t * t * foot.x, y: u * u * u * from.y + 3 * u * u * t * from.y + 3 * u * t * t * foot.y + t * t * t * foot.y }; };
      pawn.classList.add('walking');
      const tick = (now: number) => {
        if (!pawn.isConnected) return;
        const t = Math.min(1, (now - t0) / T), e = t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2, q = at(e);
        pawn.setAttribute('transform', `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})`);
        if (t < 1) requestAnimationFrame(tick); else pawn.classList.remove('walking');
      };
      requestAnimationFrame(tick);
    }
  }
  $('route').replaceChildren(svg);
  route.onclick = (e) => { if (!(e.target as Element).closest('.place')) closePop(); };
}
/** 마을 모집 공개: who a village on the chart can spare, kind by kind, with what each will cost on arrival. The 기질 wait for the visit;
 *  a guided first run hears of it once the whole board is open to it. */
interface MapHire { kind: UnitKind; n: number; cost: number; noble: boolean; trade: boolean }
function mapHires(p: Place): MapHire[] {
  if (practiceStage || !guideOpen(army, 'house')) return [];
  const by = new Map<string, MapHire>(), then = { ...army, route: { ...army.route, row: placeAt(army, p).row } }; // the price of the day it gets there: each step of the road asks more
  hireBoard(army, p).forEach((row) => row.forEach((slot) => {
    if (!slot || slot.sold) return;
    const key = slot.kind, at = by.get(key);
    if (at) at.n++; else by.set(key, { kind: slot.kind, n: 1, cost: slotCost(then, slot), noble: isHouse(slot.origin), trade: slot.origin === p.origin && isSpecialist(slot.kind) });
  }));
  return [...by.values()].sort((a, b) => Number(b.trade) - Number(a.trade) || Number(a.noble) - Number(b.noble) || a.cost - b.cost);
}
/** One kind on the village's card: its picture, how many, its price; a tap opens the kind's own card. */
function hireModel(m: MapHire) {
  const u = UNITS[m.kind], told = `${u.name} ${m.n}명 · 금 ${m.cost}${m.trade ? ' · 전문 병종' : ''}${m.noble ? ' · 귀족' : ''}`;
  const b = el('button', { type: 'button', className: `map-host-model map-hire${m.trade ? ' trade' : ''}`, title: told, ariaLabel: told },
    el('img', { src: portrait(m.kind, u.tier ?? 1, u.mounted ? 2.4 : 3), alt: u.name }), ...(m.n > 1 ? [el('small', {}, String(m.n))] : []), el('em', {}, String(m.cost)));
  b.onclick = (event: MouseEvent) => {
    event.stopPropagation(); document.querySelector('.map-unit-tooltip-wrap')?.remove();
    const r = b.getBoundingClientRect();
    unitCard(m.kind, 1, told.slice(u.name.length + 1), portrait(m.kind, u.tier ?? 1, 2.4), document.body, { x: r.left + r.width / 2, y: r.top, y2: r.bottom }, b);
  };
  return b;
}
/** 지도 제작자: what a place off the battle path holds, told before the army goes there. */
function scouted(p: Place): Node[] {
  if (!hasOp(army, 'mapmaker') || p.cleared) return [];
  const line = (label: string, ...rest: (Node | string)[]) => el('div', { className: 'map-scout' }, el('b', {}, label), ...rest);
  if (p.type === 'village') {
    if (!p.equipmentWares) stockWares(p);
    const heroes = heroOffer(army, p), wares = p.equipmentWares ?? [];
    return [
      line('여관', ...(heroes.length ? heroes.map((id) => el('span', { className: 'scout-hero', title: heroDef(id)!.name }, el('img', { src: portrait(heroDef(id)!.kind, 0, 2.4, heroLook(id)), alt: '' }), heroDef(id)!.name)) : ['머무는 장수 없음'])),
      line('장비', wares.length ? wares.map((id) => EQUIPMENT[id].name).join(', ') : '없음'),
    ];
  }
  if (p.type === 'event' && p.event) {
    if (p.event === 'merchant' || p.event === 'ruins') return [line(p.event === 'merchant' ? '유물' : '남은 유물', wares(army, p).map((r) => RELICS[r].name).join(', '))];
    if (sceneOf(p)) {
      const titles = storyOffers(army, p).map(({ c }) => {
        const title = typeof c.title === 'string' ? c.title : c.title(army, p);
        const price = storyCost(army, p, c);
        const kind = c.recruitKind?.(army);
        return [title, kind && UNITS[kind].name, price && `${price}금`, c.need?.label].filter(Boolean).join(' · ');
      });
      return [line(EVENTS[p.event].name, titles.join(' / '))];
    }
    return [line('선택지', meetGoldText(army, meetXpText(EVENTS[p.event].options.join(' / '))))];
  }
  if (p.ambush) return [line('정찰', '사건이 아니라 매복한 적 부대')];
  if (p.type === 'camp') return [line('야영지', storyOffers(army, p).map(({ c }) => typeof c.title === 'string' ? c.title : c.title(army, p)).join(' / '), ` · 휴식 회복 ${campHealPct(army)}%`)];
  return [];
}
/** The tapped place's card sits beside its coin, on the side with more room, kept inside the screen. */
function placePop(g: Element) {
  const pop = $('map-gold'), map = $('map').getBoundingClientRect(), n = g.getBoundingClientRect();
  pop.style.left = '0px'; pop.style.top = '0px';
  const w = pop.offsetWidth, h = pop.offsetHeight, gap = 8;
  const right = n.left + n.width / 2 < map.left + map.width / 2;
  const x = right ? n.right + gap - map.left : n.left - gap - w - map.left;
  const y = n.top + n.height / 2 - h / 2 - map.top;
  pop.style.left = `${Math.round(Math.max(6, Math.min(map.width - w - 6, x)))}px`;
  pop.style.top = `${Math.round(Math.max(6, Math.min(map.height - h - 6, y)))}px`;
}
function closePop() {
  $('map-gold').hidden = true;
  for (const o of document.querySelectorAll('#route .chosen')) o.classList.remove('chosen');
}

const tierText = (n: number, elite = false) => { // foe tier t brings T(t)..T(t+1) of the trees (the root at tier 1, a line one up)
  const [lo, top] = foeTiers(n), hi = Math.min(3, top + (elite ? 1 : 0)); // an elite fight lifts some of its host a tier, not all
  return `${lo === 1 ? 0 : lo}~${hi + 1}티어`; // the 0티어 fodder walks with the tier-1 host
};
const foeLine = (f: Field, n: number, elite = false) => `${lineup(f, n, realmOf(army.route)).join('·') || realmNow().foe} · ${tierText(n, elite)}`;

function enter(col: number, row?: number) {
  const p = army.developerMode && row !== undefined ? developerJump(army.route, row, col) : go(army.route, col);
  guideCheck(p.type === 'village');
  keep('here');
  if (p.stub) { toast('준비 중인 노드입니다. 다음 전장으로 이동하세요.'); showMap(); return; }
  if (practiceStage === 'battle') { startTutorialBattle('harbor'); return; }
  { const id = p.clash ? 'clash' : p.convoy ? 'convoy' : p.street ? 'street' : p.throne ? 'throne' : null; if (id) { void playStory(id).then(() => showSetup(true)); return; } } // 4장's fields: each its scene first
  if (p.type === 'village') { keep('here'); showVillage(p); }
  else if (p.type === 'camp' || p.type === 'event') showStop(p);
  else { if (p.ambush && !p.cleared) toast('매복! 길 위의 사건은 적의 덫이었다'); showSetup(true); }
}

$('squads-btn').onclick = () => {
  if (army.developerMode && !army.heroes.length && !army.soldiers.length) { toast('먼저 지도에서 노드를 선택해 부대를 확정하세요.'); return; }
  // opened from a stop (a village, an event not yet answered, the spoils): the roster's back button returns there, never to the map past it
  const p = here();
  setupFrom = $('village').hidden ? null : spoils ? 'spoils' : p && (p.type === 'village' || p.type === 'camp' || p.type === 'event') ? p : null;
  showSetup(false);
};
let setupFrom: Place | 'spoils' | null = null;
const showInfoInput = $<HTMLInputElement>('show-info'); // 정보 보기: every cell's strength and 기질 at once (off: a cell opens under the mouse or on a tap)
showInfoInput.checked = localStorage.getItem('isles-show-info') === '1';
document.body.classList.toggle('show-info-on', showInfoInput.checked);
showInfoInput.onchange = () => { document.body.classList.toggle('show-info-on', showInfoInput.checked); try { localStorage.setItem('isles-show-info', showInfoInput.checked ? '1' : '0'); } catch { /* this visit only */ } };
addEventListener('keydown', (e) => { // 정보 보기 on and off with R, in the village
  if (e.code !== 'KeyR' || e.repeat || e.ctrlKey || e.altKey || e.metaKey || $('village').hidden || document.querySelector('.game-confirm-overlay')) return;
  const t = e.target as HTMLElement | null; if (t && (t.tagName === 'INPUT' && (t as HTMLInputElement).type === 'text' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  e.preventDefault(); showInfoInput.checked = !showInfoInput.checked; showInfoInput.onchange?.(new Event('change'));
});
$('village-squads').onclick = () => $('squads-btn').click(); // 부대 보기 from any stop: back to the stop afterwards
$('dev-chapters').onclick = () => {
  if (!army.developerMode) return;
  const overlay = el('div', { className: 'game-confirm-overlay' });
  const box = el('section', { className: 'game-confirm-dialog dev-chapter-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '개발자 모드 장 선택' });
  const jump = (chapter: number, realm: Realm) => {
    developerChapter(army, chapter, realm); pendingStartCol = -1; pendingStartRow = 0;
    announced = 0; holdRibbon = true; overlay.remove(); // the ribbon waits for the voyage and the story
    const sailing = voyageInto(realm);
    showMap();
    void sailing.then(() => { holdRibbon = false; announceChapter(); }); // 장을 건너뛰어도 항해·스토리를 본다
  };
  const names = (chapter: number): [Realm,string][] => chapter === 4 ? [['west',COAST_ENEMY_FACTION.name]] : realmsForChapter(chapter).map(r=>[r,r==='north'?'북방 침략자':r==='south'?'붉은 모래 연맹':r==='west'?'철왕국':REALMS[r].foe]);
  const row = (chapter: number) => el('div', { className: 'dev-chapter-row' },
    el('b', {}, `${chapter}장`),
    el('div', { className: 'dev-chapter-options' }, ...(chapter === 1 ? CHAPTER_ONE_ALL.map((r) => el('button', { type: 'button', onclick: () => jump(1, r) }, r === 'dead' ? '망자의 군도' : REALMS[r].foe)) :
      names(chapter).map(([realm, name]) => el('button', { type: 'button', onclick: () => jump(chapter, realm) }, name)))));
  const close = el('button', { type: 'button', className: 'primary', onclick: () => overlay.remove() }, '닫기');
  box.append(el('h2', {}, '장 · 세력 선택'), row(1), row(2), row(3), row(4),
    el('p', { className: 'sub' }, '현재 부대를 유지하고 선택한 장의 지도를 새로 생성합니다. 4장은 해안 관문을 시험할 수 있습니다.'), close);
  overlay.append(box); document.body.append(overlay);
  overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
  close.focus();
};

// ---------- a village: hire its people ----------
const people = (o: Origin) => ORIGINS[o].name.split(' ')[0];
/** The stall's pieces, by where the village stands: the same whether the map tells them first or the army walks in. */
function stockWares(v: Place) {
 const at = placeAt(army, v), dice = rng(army.seed * 67 + army.route.chapter * 1303 + at.row * 41 + at.col * 13 + 29);
 const pool = EQUIPMENT_ON_SALE.filter((id) => EQUIPMENT[id].tier <= equipmentTierForRow(at.row));
 v.equipmentWares = [];
 while (v.equipmentWares.length < Math.min(ROUTE.villageWares, pool.length)) { const id = pool[Math.floor(dice() * pool.length)]; if (!v.equipmentWares.includes(id)) v.equipmentWares.push(id); }
}
function ensureVillageEquipmentStock(v: Place) {
 const pool0 = EQUIPMENT_ON_SALE.filter((id) => EQUIPMENT[id].tier <= equipmentTierForRow(army.route.row));
 if (v.equipmentWares) {
  if (v.equipmentWares.length > ROUTE.villageWares && !v.extraWare) { v.equipmentWares = v.equipmentWares.slice(0, ROUTE.villageWares); keep('here'); }
  // 대장장이 동행: one more piece on the stall, once per village (what is bought is not put back)
  if (hasOp(army, 'smith') && !v.extraWare) {
   v.extraWare = true;
   const left = pool0.filter((id) => !v.equipmentWares!.includes(id));
   if (left.length) v.equipmentWares.push(left[Math.floor(army.rand() * left.length)]);
   keep('here');
  }
  return;
 }
 stockWares(v);
 keep('here');
 if (hasOp(army, 'smith')) ensureVillageEquipmentStock(v); // and the smith's extra piece
}
function showVillage(v: Place) {
  if (spoilsDue()) return showSpoils(); // 전리품(정예·보스·일반 전투)을 고르기 전에는 마을로 돌아가지 않음
  document.getElementById('village-shop-btn')?.remove(); document.getElementById('village-tree-btn')?.remove();
  ensureVillageEquipmentStock(v);
  show('village');
  $('village').classList.remove('ev-book', 'ev-open', 'merchant-shop', 'ruins-encounter', 'camp-encounter', 'event-layout', 'road-event', 'elite-spoils', 'village-theme--forest', 'village-theme--coast', 'village-theme--mountain', 'village-theme--wetland', 'village-theme--nomad'); if (!spoils) $('leave').textContent = '떠나기';
  $('village').classList.add('village-recruit', `village-theme--${v.origin!}`);
  $('village').style.setProperty('--village-bg-image', `url("${import.meta.env.BASE_URL}assets/${isFoeOrigin(v.origin) && !FOE_ART_READY.has(`scene-${v.origin}`) ? FOE_SCENE[v.origin] : realmArt(`village-${v.origin!}`)}.webp")`);
  if (practiceStage === 'village') {
    const hired = army.soldiers.length > practiceBase;
    $<HTMLButtonElement>('leave').disabled = !hired;
    practiceHint(hired ? '대장님, 병력이 보충됐습니다. 마을을 떠나 갈림길로 가시지요.'
      : hireArmedAt === v && hireArmed ? '대장님, 고용 비용을 확인하고 같은 카드를 다시 누르십시오.'
      : '대장님, 전력 손실이 큽니다. 마을에서 우리와 함께 갈 병사를 한 명 고용하십시오.',
    hired ? 'leave' : 'hire', hired ? '#leave' : '.hire-board .hire-cell.armed:not(.blocked), .hire-board:not(:has(.hire-cell.armed:not(.blocked))) .hire-cell:not(.empty,.sold,.blocked,.locked)');
  }
  if (!practiceStage) $<HTMLButtonElement>('leave').disabled = false;
  const o = ORIGINS[v.origin!];
  const board = hireBoard(army, v);
  wantTip('village');
  if (board.some((r) => r.some((x) => x && !x.sold && isHouse(x.origin)))) wantTip('noble');
  if (v.equipmentWares?.length && guideOpen(army, 'gear')) wantTip('shop');
  keep('here');
  $('village-title').textContent = v.title ? `${v.title} · ${o.name}` : `${o.name} 마을`;
  $('village-text').textContent = '';
  stopPurse(`남은 병사 ${v.stock}명`);
  $('village-hire').className = 'hire-layout';
  const rows = board.map((_, ri) => {
    const peoples = hirePeoples(army, v), houseRow = ri === peoples.length;
    // a fourth row: the ruling house's retainers (2장), or another house of the 장 (외지) in their place
    const origin = board[ri].find(slot => slot)?.origin ?? peoples[ri] ?? (houseRow && v.foreignHouse ? v.foreignHouse : houseOf(realmOf(army.route)));
    const foreign = isHouse(origin) && origin !== houseOf(realmOf(army.route));
    // Keep the faction name independent of the foreign-hire marker.
    const head = el('div', { className: `hire-people origin-${origin}` + (isHouse(origin) ? ' origin-noble' : '') + (origin === v.origin ? ' home' : '') + (foreign ? ' hire-foreign' : '') },
      crest(origin),
      el('b', {}, ORIGINS[origin].name.replace(/ 가문$/, '')), // on the board a house goes by its name alone (the crest says it is a house); the full name is in the tip
      ...(foreign ? [el('span', { className: 'hire-foreign-badge', title: '외지 귀족' }, '외지')] : []));
    hoverTip(head, () => [el('b', {}, ORIGINS[origin].name), el('p', {}, ORIGINS[origin].blurb)]);
    const cells = board[ri].map((slot, ci) => {
      if (!slot) return el('div', { className: 'hire-cell empty' });
      const block = slotBlock(army, slot), u = UNITS[slot.kind];
      const cell = el('button', { type: 'button', className: 'hire-cell' + (slot.sold ? ' sold' : block ? ' blocked' : '') + (hireArmedAt === v && hireArmed === `${ri}-${ci}` ? ' armed' : ''),
        ariaLabel: `${u.name} ${slotCost(army, slot)}금${block ? ' · ' + block : ''}` },
        el('img', { src: portrait(slot.kind, u.tier ?? 1, u.mounted ? 2.4 : 3.3), alt: '' }),
        el('span', { className: 'hire-tier' }, el('b', {}, u.name), el('i', { className: 'hire-pips', ariaLabel: `${u.tier ?? 1}티어` }, '●'.repeat(u.tier ?? 1), el('s', {}, '●'.repeat(Math.max(0, 4 - (u.tier ?? 1)))))),
        // 강점 칩(원거리·빠름 등)은 칸에서 빼 어지럽지 않게: 칸을 누르면 카드에서 보임
        el('span', { className: 'hire-cost' }, slot.sold ? '매진' : `${slotCost(army, slot)}`),
        ...(!slot.sold && slot.traits?.length ? [el('span', { className: 'hire-trait' }, ...(slot.traits ?? []).map((t) => el('em', { className: traitClass(t) }, TRAITS[t].name)))] : []),
        );
      if (!slot.sold) cell.onclick = () => tapHire(v, ri, ci);
      hoverTip(cell, () => hireCard(slot.kind, slot, slotCost(army, slot), block));
      // 칸 안의 기질 칩은 따로 반응하지 않음 (마우스가 지나가며 카드가 꺼졌다 켜지던 것): 기질 설명은 카드 안에
      return cell;
    });
    return el('div', { className: 'hire-row' }, head, ...cells);
  });
  // the gear stall stands at the board's right; the tree opens from beside 떠나기
  const codex = el('button', { id: 'village-tree-btn', className: 'plate-btn', type: 'button', onclick: () => { hireArmed = ''; treeFromTitle = true; treeScope = 'village'; treeBack = () => showVillage(v); show('tree'); renderTree(); } }, '병종 트리');
  $('leave').before(codex);
  $('village-hire').replaceChildren(el('div', { className: 'hire-board' + (rows.length > 4 ? ' hire-board-expanded' : '') }, ...rows), ...(!practiceStage && guideOpen(army, 'gear') ? [el('div', { className: 'village-side' }, villageShop(v), heroTavern(v))] : [])); // 입문 해금: the stalls come with 장비
}
/** 전설의 용사: what hiring one costs here (his people's recruit, a house's retainer, and the legend's own surcharge). */
const legendPrice = (l: Legend) => hireCost(army) + (isHouse(l.origin) ? HIRE.veteranExtra + nobleExtraAt(army.route.chapter) : 0) + LEGEND.extra;
/** The legend at this inn, if one stays here (settled once per village, from the run's seed and the place). */
const innLegend = (v: Place) => { const at = placeAt(army, v); return legendAt(army, v, localStorage, rng(army.seed * 7919 + army.route.chapter * 131 + at.row * 17 + at.col * 3)()); };
const legendRecord = (l: Legend) => `원정 ${l.wins.length}회 완수 (${l.wins.map((w) => `${w}단계`).join(' · ')}) · 전투 ${l.battles} · 처치 ${l.kills}`;
/** 전설의 용사 on a 편성 card: a gold mark, so he is not lost among plain recruits of his kind. */
const legendMark = (x: Soldier): Node[] => (x.legend ? [el('em', { className: 'legend-mark', title: '전설의 용사' }, '전설')] : []);
function legendHireDialog(v: Place, l: Legend) {
  const cost = legendPrice(l), poor = army.gold < cost, full = !hasRoom(army);
  const overlay = el('div', { className: 'game-confirm-overlay' }), close = () => overlay.remove();
  const start = legendStart(l), label = l.nickname ? `${l.nickname} ${l.name}` : l.name;
  const take = () => {
    if (!hireLegend(army, v, l, cost, legendSoldier)) { sfx.ui('error'); return; }
    historyAction(army, `전설의 용사 고용: ${label}`);
    const s = army.soldiers.at(-1); sfx.learned(); toast(`전설의 용사 ${label} 합류${s?.squad === 0 ? ' · 출전 자리가 없어 대기 병력에 있음' : ''}`); keep('here'); close(); showVillage(v);
  };
  overlay.append(el('section', { className: 'game-confirm-dialog hero-hire-dialog legend-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: `${label} 고용` },
    el('div', { className: 'hero-hire-top' }, el('img', { src: portrait(l.was, UNITS[l.was].tier ?? 1, UNITS[l.was].mounted ? 2.4 : 3.3), alt: '' }),
      el('div', {}, el('small', { className: 'legend-kicker' }, '전설의 용사'), el('h2', {}, label),
        el('p', {}, `지난 원정: ${UNITS[l.was].name} · ${ORIGINS[l.origin].name}`), el('p', { className: 'sub' }, legendRecord(l)))),
    ...(l.traits?.length || l.scars?.length ? [el('div', { className: 'traits legend-traits' }, ...[...(l.traits ?? []), ...(l.scars ?? [])].filter((t) => TRAITS[t]).map((t) => el('span', { className: `trait ${traitClass(t)}`, title: TRAITS[t].note }, TRAITS[t].name)))] : []),
    ...(!full && !poor ? [docPreview(undefined, start)] : []),
    el('p', { className: 'sub' }, `${UNITS[start].name}(${UNITS[start].tier ?? 1}티어)부터 다시 시작 · 이름·기질·흉터 유지${legendWins(l) ? ` · 원정 완주 ${legendWins(l)}회` : ''} · 전사하면 영영 사라짐`),
    el('div', { className: 'game-confirm-actions' }, el('button', { onclick: close }, '닫기'),
      poor ? el('button', { disabled: true }, `금 부족 (${cost})`) : full ? el('button', { disabled: true }, '부대 정원이 가득 찼다') : el('button', { className: 'primary', onclick: take }, `고용 · 금 ${cost}`))));
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  document.body.append(overlay);
}
/** 특별 승급: whom, then into what. */
function grantDialog(list: Soldier[], done: (s: Soldier, to: UnitKind) => void, cancel: () => void) {
  const overlay = el('div', { className: 'game-confirm-overlay legend-pick-overlay' });
  let sel: Soldier | null = null, to: UnitKind | null = null;
  const ways = el('div', { className: 'legend-picks grant-ways' });
  const go = el('button', { type: 'button', className: 'primary game-confirm-accept', disabled: true, onclick: () => { if (!sel || !to) return; overlay.remove(); done(sel, to); } }, '승급');
  const tile = (k: UnitKind, name: string, sub: string[], onclick: () => void) => el('button', { type: 'button', className: 'legend-pick', onclick },
    el('img', { src: portrait(k, UNITS[k].tier ?? 1, UNITS[k].mounted ? 2.4 : 3.3), alt: '' }), el('b', {}, name), ...sub.map((x) => el('small', {}, x)));
  const only = (tiles: HTMLElement[], on: HTMLElement | null) => tiles.forEach((c) => c.classList.toggle('on', c === on));
  const cards = list.map((s) => {
    const b: HTMLElement = tile(s.kind, soldierLabel(s), [`${s.name ? `${UNITS[s.kind].name} · ` : ''}${UNITS[s.kind].tier ?? 1}티어`], () => {
      sel = s; only(cards, b);
      const kinds = PROMOTIONS[s.kind] ?? [];
      const outs: HTMLElement[] = kinds.map((k) => { const c: HTMLElement = tile(k, UNITS[k].name, [`${UNITS[k].tier ?? 1}티어`, UNITS[k].note ?? ''], () => { to = k; only(outs, c); go.disabled = false; }); return c; });
      to = kinds.length === 1 ? kinds[0] : null; if (to) only(outs, outs[0]);
      go.disabled = !to; ways.replaceChildren(...outs);
    });
    const xp = xpOf(s); // his own is kept: the dearer his step, and the less he has of it, the more this saves
    b.append(el('span', { className: `pick-xp${xp.share >= 1 ? ' full' : ''}` }, el('u', { style: `width:${xp.share * 100}%` })), el('small', {}, `경험치 ${xpText(s.xp)} / ${xp.need}`));
    return b;
  });
  overlay.append(el('section', { className: 'game-confirm-dialog legend-pick-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '특별 승급' },
    el('h2', {}, '승급할 병사를 고르세요'), el('div', { className: 'legend-picks' }, ...cards), ways,
    el('div', { className: 'game-confirm-actions' }, el('button', { type: 'button', className: 'game-confirm-cancel', onclick: () => { overlay.remove(); cancel(); } }, '돌아가기'), go)));
  document.body.append(overlay);
}
/** A finished campaign: one survivor may be kept as a 전설의 용사, to be met at inns in later runs. */
function pickLegend(list: Soldier[], level: number) {
  const overlay = el('div', { className: 'game-confirm-overlay legend-pick-overlay' }), close = () => overlay.remove();
  const kept = readLegends(localStorage);
  let sel: Soldier | null = null;
  // 기질 and 흉터 go with a legend into later runs: what each does is shown for the one picked (a hidden 기질 is known by now)
  const known = (s: Soldier) => [...(s.traits ?? []), ...(s.scars ?? [])].filter((t) => TRAITS[t]);
  const detail = el('div', { className: 'legend-detail' }, '');
  const show = (s: Soldier) => {
    const u = UNITS[s.kind], ts = known(s);
    detail.replaceChildren(
      el('div', { className: 'legend-detail-head' }, el('b', {}, soldierLabel(s)), el('small', {}, `${u.name} · ${u.tier ?? 1}티어`)),
      ...(u.note ? [el('p', { className: 'legend-detail-note' }, u.note)] : []),
      ...skillChips(s.kind),
      ...(ts.length ? ts.map((t) => el('div', { className: 'legend-detail-trait' }, el('span', { className: `trait ${traitClass(t)}` }, TRAITS[t].name), el('span', {}, TRAITS[t].note))) : []),
      el('small', { className: 'sub' }, `전투 ${s.history?.battles ?? 0} · 처치 ${s.history?.kills ?? 0}`));
  };
  const go = el('button', { type: 'button', className: 'primary game-confirm-accept', disabled: true, onclick: () => {
    if (!sel) return; const l = keepLegend(localStorage, sel, level);
    if (l) { sfx.learned(); toast(`${soldierLabel(sel)}, 전설로 남다`); } close();
  } }, '전설로 남기기');
  const cards = list.sort((a, b) => (b.history?.kills ?? 0) - (a.history?.kills ?? 0)).map((s) => {
    const u = UNITS[s.kind], again = s.legend && kept.some((l) => l.key === s.legend);
    const b = el('button', { type: 'button', className: 'legend-pick', onclick: () => { sel = s; cards.forEach((c) => c.classList.toggle('on', c === b)); go.disabled = false; show(s); } },
      el('img', { src: portrait(s.kind, u.tier ?? 1, u.mounted ? 2.4 : 3.3), alt: '' }),
      el('b', {}, soldierLabel(s)), el('small', {}, `${u.name}${again ? ' · 전설' : ''}`), el('small', {}, `전투 ${s.history?.battles ?? 0} · 처치 ${s.history?.kills ?? 0}`),
      ...(known(s).length ? [el('span', { className: 'legend-pick-traits' }, known(s).map((t) => TRAITS[t].name).join(' · '))] : []));
    return b;
  });
  overlay.append(el('section', { className: 'game-confirm-dialog legend-pick-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '전설의 용사' },
    el('small', { className: 'game-confirm-kicker' }, 'LEGEND'), el('h2', {}, '전설로 남길 용사'),
    el('p', { className: 'sub' }, `한 명을 고르면 다음 원정부터 여관에서 가끔 만난다 · 이름·기질·흉터만 유지, 첫 계급부터${kept.length >= LEGEND.max ? ` (최대 ${LEGEND.max}명: 가장 오래된 전설이 떠난다)` : ''}`),
    el('div', { className: 'legend-picks' }, ...cards),
    detail,
    el('div', { className: 'game-confirm-actions' }, el('button', { type: 'button', className: 'game-confirm-cancel', onclick: close }, '남기지 않기'), go)));
  document.body.append(overlay);
}
/** 여관, under the gear stall: the heroes staying in this village (none, one or two), each a fixed person; with the band full one must leave for another to join. */
function heroTavern(v: Place): Node {
  const offer = heroOffer(army, v), cost = heroCostOf(army), cap = heroCapOf(army);
  const list = el('div', { className: 'stall-list inn-cards' });
  const legend = innLegend(v);
  if (!offer.length && !legend) list.append(el('p', { className: 'stall-empty' }, '머무는 장수가 없다'));
  if (legend) {
    const price = legendPrice(legend), u = UNITS[legend.was];
    list.append(tipped(el('button', { type: 'button', className: 'inn-card legend-stay' + (army.gold < price ? ' poor' : ''), onclick: () => { sfx.ui('item'); legendHireDialog(v, legend); } },
      el('img', { className: 'inn-fig', src: portrait(legend.was, u.tier ?? 1, u.mounted ? 2.4 : 3.3), alt: '' }),
      el('span', { className: 'inn-legend-tag' }, '전설'),
      el('span', { className: 'inn-name' }, el('b', {}, legend.nickname ? `${legend.nickname} ${legend.name}` : legend.name), el('small', {}, '전설의 용사 · ', el('em', {}, String(price))))),
      () => [el('b', {}, `전설의 용사 · ${legend.name}`), el('p', {}, `지난 원정: ${u.name}`), el('p', {}, legendRecord(legend))]));
  }
  for (const id of offer) {
    const d = heroDef(id)!;
    // a tall card with the whole figure, two side by side, instead of a small round face in a row
    const fig = el('img', { className: 'inn-fig', src: portrait(d.kind, 0, UNITS[d.kind].mounted ? 2.4 : 3.3, heroLook(d.id), 256), alt: '' });
    list.append(tipped(el('button', { type: 'button', className: 'inn-card hero-stay' + (army.gold < cost ? ' poor' : ''), onclick: () => { sfx.ui('item'); heroHireDialog(v, d); } },
      fig, el('span', { className: 'inn-name' }, el('b', {}, d.name), el('small', {}, cmdArt(d), `${COMMANDS[COMMAND_OF[d.key]].name} · `, el('em', {}, String(cost))))),
      () => [el('b', {}, `${d.name} · ${d.weapon}`), el('p', {}, d.short), ...heroTraits(d)]));
  }
  return el('aside', { className: 'stall inn' }, el('h3', {}, '여관', el('small', {}, ` 장수 ${army.heroes.length}/${cap}`)), list);
}
function heroHireDialog(v: Place, d: HeroDef) {
  const cost = heroCostOf(army), cap = heroCapOf(army), full = army.heroes.length >= cap, poor = army.gold < cost;
  const source = document.activeElement;
  const overlay = el('div', { className: 'game-confirm-overlay' });
  const dialog = el('section', { className: 'game-confirm-dialog inn-profile', role: 'dialog', ariaModal: 'true', ariaLabel: `${d.name} 고용` });
  const close = () => { overlay.remove(); if (source instanceof HTMLElement) source.focus({ preventScroll: true }); };
  const take = (replace?: number) => {
    const gone = replace !== undefined ? army.heroes.find((h) => h.id === replace)?.name : undefined;
    if (!hireHero(army, v, d.id, replace)) return;
    historyAction(army, `장수 고용: ${d.name}${gone ? ` (${gone} 떠남)` : ''}`);
    sfx.learned(); toast(`${d.name} 합류${gone ? ` · ${gone} 떠남` : ''}`); keep('here'); close(); showVillage(v);
  };
  const cancel = el('button', { type: 'button', className: 'game-confirm-cancel', onclick: close }, '닫기');
  const actions = el('div', { className: 'game-confirm-actions' }, cancel);
  if (poor) actions.append(el('button', { disabled: true }, `금 ${cost - army.gold} 부족`));
  else if (!full) actions.append(el('button', { className: 'primary', onclick: () => take() }, `고용 · 금 ${cost}`));

  const cmd = COMMANDS[COMMAND_OF[d.key]];
  const badge = (name: 'coin' | 'helmet' | 'flag') => el('span', { className: 'inn-symbol', innerHTML: icon(name) });
  const upgrade = (level: number, note: string) => el('div', { className: 'inn-upgrade' },
    el('b', {}, `공훈 ${level}단계`), el('span', {}, whole(note)));
  const identity = el('div', { className: 'inn-identity' },
    el('small', {}, d.origin, ...(d.region ? [' · 지역 장수'] : [])),
    el('h2', {}, d.name),
    el('img', { src: portrait(d.kind, 0, heroZoom(d.kind), heroLook(d.id), 512), alt: '' }),
    el('b', {}, d.weapon), el('span', {}, d.short));
  const command = el('section', { className: 'inn-ability' },
    el('h3', {}, cmdArt(d), cmd.name, el('small', {}, '총대장으로 임명 시')),
    el('div', { className: 'inn-benefit' }, el('b', {}, '효과'), el('span', {}, whole(cmd.gain(0)))),
    el('div', { className: 'inn-penalty' }, el('b', {}, '불이익'), el('span', {}, whole(cmd.cost))),
    upgrade(1, meritGain(cmd)));
  const trait = el('section', { className: 'inn-ability' },
    el('h3', {}, badge('helmet'), d.trait.name, el('small', {}, '개인 특성', everyOf(d))),
    el('div', { className: 'inn-trait' }, whole(d.trait.note)), upgrade(2, d.merit));
  dialog.append(el('div', { className: 'inn-summary' }, identity, command, trait));
  if (full && !poor) {
    dialog.append(el('div', { className: 'inn-exchange' },
      el('strong', {}, '교체할 장수 선택'), el('span', {}, '떠나는 장수의 공훈은 사라집니다')),
      el('div', { className: 'inn-roster' }, ...army.heroes.map(h =>
        el('button', { type: 'button', onclick: () => confirmDismiss(h, d.name, cost, () => take(h.id)) },
          el('img', { src: portrait(h.kind, 0, heroZoom(h.kind), h.look), alt: '' }),
          el('b', {}, h.name), el('small', {}, `공훈 ${armyMerit(army, h)}단계`), el('span', {}, '교체 ›')))));
  }
  dialog.append(el('footer', {},
    el('span', {}, badge('flag'), `장수 ${army.heroes.length}/${cap}`),
    el('span', {}, badge('coin'), `보유 ${army.gold}`),
    el('span', {}, poor || full ? `고용 비용 ${cost}` : `고용 후 ${army.gold - cost}`), actions));
  overlay.append(dialog); document.body.append(overlay);
  cancel.focus({ preventScroll: true });
}
/** 여관 교체: 내보내는 장수와 그 공훈은 돌아오지 않으니, 한 번 더 묻는다. */
function confirmDismiss(h: Army['heroes'][number], incoming: string, cost: number, yes: () => void) {
  const overlay = el('div', { className: 'game-confirm-overlay hero-dismiss-confirm' });
  const dialog = el('section', { className: 'game-confirm-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: `${h.name} 내보내기 확인` });
  const close = () => overlay.remove();
  const no = el('button', { type: 'button', className: 'game-confirm-cancel', onclick: close }, '취소');
  const ok = el('button', { type: 'button', className: 'primary game-confirm-accept', onclick: () => { close(); yes(); } }, '내보내기');
  overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
  const merit = armyMerit(army, h);
  dialog.append(el('img', { className: 'hero-dismiss-face', src: portrait(h.kind, 0, 2.4, h.look), alt: '' }), el('h2', {}, `정말 ${h.name}을(를) 내보내시겠습니까?`),
    el('p', {}, `${incoming}을(를) 금 ${cost}에 고용하고 ${h.name}은(는) 떠납니다.${merit ? ` 공훈 ${merit}단계도 사라집니다.` : ''}`),
    el('div', { className: 'game-confirm-actions' }, no, ok));
  overlay.append(dialog); document.body.append(overlay);
  no.focus();
}

/** A people's mark (public/assets/crests): the anchor of the coast towns, the horned peak of the mountain clans, the oak of the forest folk, the cross and mace of the fjord lord's house; and the foes': the bone hand of the dead, the red shield of the raiders. */
const CRESTS = ['coast', 'mountain', 'forest', 'wetland','nomad', 'noble', 'greytower', 'oakhill', 'beacon', 'crescent', 'citadel', 'alpine', 'ashen', 'hawk', 'dead', 'bandits', 'pirates', 'north', 'south', 'west', 'white', 'lion', 'wolf', 'crown'] as const;
const crestReady = new Set<string>(); // the marks whose pictures have loaded: only those are drawn (no broken picture while one is missing)
const CREST_FILE: Partial<Record<(typeof CRESTS)[number], string>> = { south: 'south-sun', west: 'west-sword', crescent: 'south-sand', citadel: 'west-iron', alpine: 'alpine-pavise' }; // renamed so no old cached picture shows
/** 도감: the faction's crest, big and faint behind its tree (cleared on the other tabs). */
function codexWatermark(o: string | null, id = 'codex-body') {
  const body = $(id);
  if (o && isFoeOrigin(o as Origin)) o = foePeopleOf(o as FoeOrigin); // a played foe people wears its realm's mark
  const ok = !!o && (CRESTS as readonly string[]).includes(o);
  body.classList.toggle('crested', ok);
  // an absolute address: a relative url() inside a custom property resolves against the stylesheet (assets/), not the page, in the built game
  body.style.setProperty('--crest', ok ? `url("${new URL(crestSrc(o as (typeof CRESTS)[number]), location.href).href}")` : 'none');
}
const crestSrc = (o: (typeof CRESTS)[number]) => `${import.meta.env.BASE_URL}assets/crests/${CREST_FILE[o] ?? o}.webp`;
for (const o of CRESTS) { const im = new Image(); im.onload = () => crestReady.add(o); im.src = crestSrc(o); }
function crest(who: (typeof CRESTS)[number] | Origin, cls = 'crest'): Node {
  const o = (isFoeOrigin(who as Origin) ? foePeopleOf(who as FoeOrigin) : who) as (typeof CRESTS)[number]; // a played foe people wears its realm's mark
  if (crestReady.has(o)) return el('img', { className: cls, src: crestSrc(o), alt: '' });
  // no mark yet: the hire board shows the people's recruit; elsewhere nothing
  if (o === 'bandits' || o === 'pirates') { const face = FOE_TREES[o].boss; return el('img', { className: `${cls} crest-stand-in`, src: portrait(face, UNITS[face].tier ?? 4, 2.4), alt: '' }); } // 문장 그림이 오기 전: 두목 얼굴로 자리를 지킨다
  return cls === 'crest' && o in ORIGINS ? el('img', { src: portrait(ORIGINS[o as Origin].recruit, UNITS[ORIGINS[o as Origin].recruit].tier ?? 1, 2.4), alt: '' }) : document.createTextNode('');
}
let gearArmed: EquipmentId | null = null, gearArmedAt: Place | null = null; // the ware tapped once: a second tap buys it
/** The gear stall at the right of the hire board: each ware with its own picture; one tap names it, a second buys it. */
function villageShop(v: Place) {
  const wares = v.equipmentWares ?? [];
  const list = el('div', { className: 'stall-list' });
  if (!wares.length) list.append(el('p', { className: 'stall-empty' }, '다 팔렸다'));
  for (const id of wares) {
    const item = EQUIPMENT[id], armed = gearArmedAt === v && gearArmed === id;
    const ic = el('span', { className: 'equipment-icon', ariaHidden: 'true' });
    ic.style.backgroundImage = `${equipArt(id)}, radial-gradient(circle at 50% 40%, #5d4a32, #1d140b)`;
    const poor = !army.developerMode && army.gold < item.price; // 금이 모자라면 흐리게, 값은 붉게: 눌러도 살 수 없다
    list.append(tipped(el('button', { type: 'button', className: `stall-item tier-${item.tier}` + (armed ? ' armed' : '') + (poor ? ' poor' : ''),
      onclick: () => {
        if (!armed) { sfx.ui('item'); gearArmed = id; gearArmedAt = v; showVillage(v); return; }
        gearArmed = null;
        if (!buyEquipment(army, id)) { sfx.ui('error'); showVillage(v); return toast(army.gold < item.price ? '금화가 모자란다' : '이 마을에서는 살 수 없다'); }
        if (!practiceStage && !army.developerMode) noteEquipment(localStorage, id); sfx.ui('ok'); keep('here'); showVillage(v); toast(`${item.name} 구매 · 장비 보관함으로`);
      } },
      ic, el('b', {}, item.name), el('small', {}, `${EQUIPMENT_TIER_NAME[item.tier]} · `, el('em', {}, String(item.price)))), () => gearTipBody(id)));
  }
  // 판매 탭: the spare pieces in the stores, half back; one tap names it, a second sells it
  const spare = EQUIPMENT_LIST.filter((id) => (army.equipmentInventory?.[id] ?? 0) > 0);
  const selling = stallTab === 'sell';
  const sell = el('div', { className: 'stall-list' });
  if (!spare.length) sell.append(el('p', { className: 'stall-empty' }, '팔 장비가 없다'));
  for (const id of spare) {
    const item = EQUIPMENT[id], armed = sellArmedAt === v && sellArmed === id, n = army.equipmentInventory?.[id] ?? 0;
    const ic = el('span', { className: 'equipment-icon', ariaHidden: 'true' });
    ic.style.backgroundImage = `${equipArt(id)}, radial-gradient(circle at 50% 40%, #5d4a32, #1d140b)`;
    sell.append(tipped(el('button', { type: 'button', className: `stall-item tier-${item.tier}` + (armed ? ' armed' : ''),
      onclick: () => {
        if (!armed) { sfx.ui('item'); sellArmed = id; sellArmedAt = v; showVillage(v); return; }
        sellArmed = null;
        if (!sellEquipment(army, id)) { sfx.ui('error'); showVillage(v); return; }
        sfx.ui('ok'); keep('here'); showVillage(v); toast(`${item.name} 판매 · 금 +${sellPrice(id)}`);
      } },
      ic, el('b', {}, item.name), el('small', {}, n > 1 ? `${n}개 · ` : '', el('em', {}, `+${sellPrice(id)}`))), () => gearTipBody(id)));
  }
  const tab = (k: 'buy' | 'sell', label: string) => el('button', { type: 'button', className: 'stall-tab' + (stallTab === k ? ' on' : ''), onclick: () => { if (stallTab === k) return; stallTab = k; sellArmed = null; gearArmed = null; sfx.ui('tab'); showVillage(v); } }, label);
  return el('aside', { className: 'stall' }, el('h3', {}, '장비 상점'), el('div', { className: 'stall-tabs' }, tab('buy', '구매'), tab('sell', `판매${spare.length ? ` ${spare.length}` : ''}`)),
    // both lists stand in one cell, the other one hidden, so the stall keeps its height when the tab changes and the inn below does not jump
    el('div', { className: 'stall-body' }, ...[list, sell].map((x, i) => { x.classList.toggle('off', (i === 1) !== selling); return x; })));
}
let stallTab: 'buy' | 'sell' = 'buy';
let sellArmed: EquipmentId | null = null, sellArmedAt: Place | null = null;
let hireArmed = '', hireArmedAt: Place | null = null; // the cell tapped once (and in which village): a second tap on it hires
/** One tap marks a cell and says what it costs; a second tap on the same cell hires it. */
function tapHire(v: Place, row: number, col: number) {
  if (practiceStage === 'village' && army.soldiers.length > practiceBase) return;
  const slot = hireBoard(army, v)[row][col]!;
  const u = UNITS[slot.kind], cost = slotCost(army, slot), block = slotBlock(army, slot), key = `${row}-${col}`;
  if (block) { sfx.ui('error'); hireArmed = key; hireArmedAt = v; showVillage(v); return toast(`${u.name} · ${block}`); } // still opened: its strength and 기질 show on the cell (C안)
  if (hireArmed !== key || hireArmedAt !== v) { sfx.ui('item'); hireArmed = key; hireArmedAt = v; showVillage(v); return; }
  hireArmed = '';
  if (hireSlot(army, v, row, col)) {
    if (practiceStage === 'village') army.soldiers[army.soldiers.length - 1].squad = 0;
    sfx.ui('ok'); keep('here'); showVillage(v); toast(`${u.name} 고용`);
  }
}
/** A camp or a meeting on the road: two choices, one to take. The village panel shows it. */
let lastStop: Place | null = null;
function showStop(p: Place, said = '') {
  document.getElementById('village-shop-btn')?.remove(); document.getElementById('village-tree-btn')?.remove();
  // the answer to a choice keeps the window as tall as the question was: no jump in height once picked
  const keepH = 0; // every stop now shares the picture-book frame, one size before and after a choice (lastStop kept for later use)
  lastStop = p;
  show('village');
  if (keepH) $('village').style.minHeight = `${keepH}px`;
  $('village').classList.toggle('kept-height', !!keepH);
  $('village').classList.remove('village-recruit', 'merchant-shop', 'ruins-encounter', 'camp-encounter', 'road-event', 'elite-spoils', 'ev-book', 'ev-open'); $('leave').textContent = '떠나기';
  const ev = p.type === 'event' ? EVENTS[p.event!] : null;
  $('village-title').textContent = p.title ?? (ev ? ev.name : '야영지');
  $('village-text').textContent = said || (ev ? ev.text : '휴식: 하나 선택');
  stopPurse();
  if (practiceStage === 'event' || practiceStage === 'camp') { showEscapeStop(p, said); return; } // 훈련: no walking on before a choice, and no 떠나기 shining at it
  const echoes = storyEchoes(army); // 뒷이야기: what an earlier meeting set going pays out here
  if (echoes.length) { for (const e of echoes) historyAction(army, `${e.line} · ${e.gains.map(gainText).join(' · ')}`); keep(); echoPop(echoes); }
  const sk = storyKey(p);
  if ((p.type === 'event' || p.type === 'camp') && sk && STORIES[sk as keyof typeof STORIES]) return storyStop(p, said);
  if (p.event === 'merchant' || p.event === 'ruins') return relicStop(p, said);
  if (p.type === 'camp') {
    $('village-title').textContent = p.title ?? '야영지';
    bookStop({ art: `assets/${realmArt('camp-night')}.webp`, kicker: `${REALMS[realmOf(army.route)].name} · 휴식`, line: '불가에 모여 숨을 고른다', text: '',
      lead: `✚ 부상자마다 ${recoveryPct(CAMP.healChance * campMul(army))} 회복`, go: '진행',
      cards: p.stock <= 0 ? null : (() => {
        const drill = drillPick(army), nurse = nursePick(army);
        return [
          { ic: 'promote', title: '모닥불 곁에서 집중 훈련', chips: [{ t: drill ? `${soldierLabel(drill)} 바로 승급 가능` : '승급할 병사 없음', c: drill ? 'g' : 'n' }], block: drill ? null : '훈련으로 승급시킬 병사가 없습니다' },
          { ic: 'sack', title: '주변 보급품 정리', chips: [{ t: `금 +${Math.round(CAMP.forageGold * campMul(army) * rewardMul(army.route.chapter))}`, c: 'g' }] },
          { ic: 'pray', title: '부상자 간호', chips: [{ t: nurse ? `${'perks' in nurse ? nurse.name : soldierLabel(nurse)} 완치` : '부상자 없음', c: nurse ? 'g' : 'n' }], block: nurse ? null : '간호할 부상자가 없습니다' },
        ] as BookCard[];
      })(),
      onGo: (action) => {
        const healed = { recovered: [] as string[], still: [] as string[] };
        const r = makeCamp(army, p, action as 0 | 1 | 2, healed);
        historyAction(army, (['훈련: ', '보급: ', '간호: '][action] ?? '') + r);
        keep();
        showStop(p, `${['훈련 완료', '물자 정리 완료', '간호 완료'][action] ?? '완료'} · ${r}`);
        if (healed.recovered.length || healed.still.length) campHealNotice(healed.recovered, healed.still);
      }, resultHead: '야영 준비 완료', result: said || '병사들은 휴식을 마치고 다시 행군할 준비를 마쳤습니다.' });
    return;
  }
  const options = ev ? ev.options.map(meetXpText).map((t) => meetGoldText(army, t)).map((t, i) => (i === 0 && EVENT_HIRE[p.event!] !== undefined ? t.replace(`금 ${EVENT_HIRE[p.event!]}`, `금 ${eventHirePrice(army, p.event!)}`) : t)
    .replace(/금 \+(\d+)/g, (_, n) => `금 +${Math.round(Number(n) * rewardMul(army.route.chapter))}`)) : [];
  // 그림책형: the picture and story on the left, choice cards and independent confirmation on the right
  $('village-hire').className = `event-layout evb event-${p.event ?? 'road'}`;
  $('village').classList.add('road-event', 'ev-book');
  $('village').classList.toggle('ev-open', p.stock > 0 && options.some((_, i) => canChoose(army, p, i as 0 | 1 | 2))); // nothing it can take: free to walk on
  const art = p.event && ART_READY.has(p.event) ? `assets/ui/ev-${p.event}.webp` : `assets/${realmArt('camp-night')}.webp`;
  const marks: Record<string, [string, string] | [string, string, string]> = { nobleCompany: ['recruit', 'recruit', 'fast'], armory: ['take', 'sell'], refugees: ['recruit', 'food'], chapel: ['pray', 'loot'],
    wreck: ['loot', 'sell'], burnt: ['recruit', 'food'], captive: ['sell', 'pray'], ice: ['fast', 'pouch'], whalers: ['recruit', 'sell'],
    abbey: ['pray', 'relic'], storm: ['food', 'fast'], trader: ['relic', 'sell'],
    whitePass: ['fast', 'sell'], whiteDeserters: ['recruit', 'food'], whiteSmith: ['promote', 'sell'], lionManor: ['loot', 'food'],
    lionLevy: ['recruit', 'food'], lionKnights: ['recruit', 'food'], wolfNomads: ['recruit', 'food'], wolfCaravan: ['escort', 'relic'], wolfHorses: ['fast', 'sell'] };
  const markOf = (i: number) => (p.event && marks[p.event]?.[i]) ?? (i === 0 ? 'take' : 'sell'); // every choice carries a painted icon, never a bare glyph
  const realmName = p.event === 'nobleCompany' ? ORIGINS[houseOf(realmOf(army.route))].name : REALMS[realmOf(army.route)].name;
  const story = el('div', { className: 'evb-story' },
    el('small', {}, `${realmName} · ${ev?.head ?? '사건'}`),
    el('h2', {}, ev?.line ?? (p.event === 'armory' ? '쓸 만한 장비를 찾아냈다' : p.event === 'refugees' ? '도움이 필요한 이들이 모여 있다' : '오래된 예배당에 작은 흔적이 남아 있다')),
    el('p', {}, ev?.text ?? '길 위에서 뜻밖의 만남이 기다립니다.'));
  const picture = el('div', { className: 'evb-art' }, el('img', { src: `${import.meta.env.BASE_URL}${art}`, alt: '', decoding: 'async' }), story);
  /** Separate costs, benefits, risk and neutral information. */
  const chipClass = (t: string) => /^금\s+-?\d/.test(t) ? 'r' : /^비용 없음$/.test(t) ? 'n' : /부상자 회복/.test(t) ? 'g' : /부상|위험|잃|-\d/.test(t) ? 'r' : /전투/.test(t) ? 'f' : /유물|장비/.test(t) ? 'b' : 'g';
  const chipText = (t: string) => t.replace(/^금 (\d+)/, '금 -$1');
  const heads = options.map((text) => text.split(': ')[0]);
  const go = el('button', { className: 'evb-go', type: 'button', disabled: true }, '결정 ›');
  let pick = -1;
  const cards = p.stock > 0 ? options.map((text, i) => {
    const [head, tail] = text.split(': ');
    const block = eventChoiceBlock(army, p, i as 0 | 1 | 2);
    const ok = block === null;
    const costHead = /^금 \d+$/.test(head);
    const chips = [...(costHead ? [head] : []), ...(tail ?? '').split(' · ').filter(Boolean)];
    const fight = /전투/.test(tail ?? '');
    const card = el('button', { className: `evb-card event-choice${fight ? ' fight' : ''}`, type: 'button', disabled: !ok, ariaPressed: 'false' },
      el('span', { className: `evb-ic event-choice-mark ev-ic-${markOf(i)}` }),
      el('span', { className: 'evb-body' }, el('b', {}, costHead ? '병사 영입' : head),
        el('span', { className: 'evb-chips' }, ...chips.map((t) => rewardChip(chipText(t), chipClass(t)))),
        ...(block ? [el('small', { className: 'evb-block' }, block)] : [])));
    card.addEventListener('click', () => {
      if (go.dataset.done) return;
      pick = i;
      cards.forEach((c, j) => { c.classList.toggle('picked', j === i); c.setAttribute('aria-pressed', String(j === i)); });
      go.disabled = false;
      go.setAttribute('aria-label', `${costHead ? '병사 영입' : head} 결정`);
    });
    return card;
  }) : [];
  go.onclick = (e: MouseEvent) => {
    e.stopPropagation();
    if (pick < 0 || go.dataset.done || !canChoose(army, p, pick as 0 | 1 | 2)) return;
    go.dataset.done = '1';
    go.disabled = true;
    const r = meet(army, p, pick as 0 | 1 | 2); historyAction(army, heads[pick] + ' · ' + r); keep(); showStop(p, `${heads[pick]}. ${r}`);
  };
  const side = el('div', { className: 'evb-side' },
    el('div', { className: 'evb-head' }, el('h1', {}, $('village-title').textContent ?? '')),
    ...(p.stock > 0
      ? [el('div', { className: 'evb-cards' }, ...cards), el('div', { className: 'evb-confirm' }, go)]
      : [resultView(looseResult(said || '이곳에서 할 수 있는 일은 모두 끝났습니다.'))]));
  $('village-text').textContent = '';
  $('leave').textContent = p.stock > 0 ? '떠나기' : '계속';
  $('village-hire').replaceChildren(picture, side);
}
const leaveHandler = () => {
  if (practiceStage === 'village') {
    if (army.soldiers.length <= practiceBase) return;
    practiceStage = 'event';
    return practiceMap();
  }
  if (practiceStage === 'event') {
    if (here()?.stock) return;
    practiceStage = 'camp';
    return practiceMap();
  }
  if (practiceStage === 'camp' || practiceStage === 'roster') return;
  if (spoils) { if (army.loot?.length) takeLoot(army, null); else choose(army, null); spoils = false; $('leave').textContent = '떠나기'; keep('map'); }
  if (nextChapterDue()) return enterNextChapter();
  showMap();
};
$('leave').onclick = leaveHandler;

// ---------- relics ----------
/** A relic as a card: its picture, tier, name, what it does and what it costs. */
function relicCard(r: RelicId, extra: { price?: number; fit?: boolean; onclick?: () => void; disabled?: boolean } = {}) {
  const d = RELICS[r];
  const art = el('div', { className: 'art' }); art.innerHTML = RELIC_ART[r];
  return el(extra.onclick ? 'button' : 'div', { className: `relic t${d.tier}`, onclick: extra.onclick ?? null, disabled: !!extra.disabled },
    art, el('span', { className: `pip rar rar-${d.tier}` }, `(${RELIC_TIER_NAME[d.tier]})`), el('b', {}, d.name), el('p', {}, d.note), ...termNote(d.note),
    ...(d.cost ? [el('p', { className: 'cost' }, `대신 ${d.cost}`)] : []),
    ...(extra.fit ? [el('span', { className: 'fit' }, '지금 부대와 맞음')] : []),
    ...(extra.price !== undefined ? [el('span', { className: 'price' }, `금 ${extra.price}`)] : []));
}
// ---------- 교리 ----------
/** The soldiers going into the next fight (those not left at camp). */
/** 교전 방식 · 병종 · 무기 · 방패, and the subject. */
const docGroup = (D: Doctrine) => D.group === 'shield' ? '방패' : `${DOC_GROUP_NAME[D.group]} · ${TARGETS[D.target].name}`;
/** The places on the field ahead: the island's own once a battle is entered, else the chapter's. */
const fieldCap = () => beforeBattle && (!$('setup').hidden || !$('hud').hidden) ? musterFor(here()?.field ?? 'coast', army.route.chapter, army.route.row) : capsOf(army).muster;
/** The kinds going into the next fight, and the doctrines they turn on now, as the battle will count them. */
const sentKinds = () => mustered(army).map((x) => x.kind);
const docsNow = () => musterDoctrines(army, sentKinds());
/** Each doctrine at work, with its step. */
const activeDocs = () => new Map(docsNow().map((d) => [d.id, d.tier] as const));
const awakened = (d: DoctrineId) => (army?.doctrines ?? []).includes(d);
/** The roster's doctrine line, the same whichever squad is open: each doctrine the muster turns on, its step, and a 각성 that waits. */
/** 총대장: the heroes going, the one in command lit; a press hands it over. His way of fighting beside them. */
function commandRow() {
  const lead = commanderOf(army), d = lead && heroDef(lead.id);
  if (!lead || !d) return '';
  const c = COMMANDS[COMMAND_OF[d.key]], going = army.heroes.filter((h) => heroSquadOf(h) > 0);
  return el('div', { className: 'sq-docs sq-cmd' }, el('small', { className: 'sq-docs-h' }, '총대장'),
    ...going.map((h) => { const x = heroDef(h.id)!; const b = tipped(el('button', { type: 'button', className: 'sq-cmd-pick', innerHTML: h === lead ? icon('flag') : '', onclick: () => { army.commander = h.id; sfx.ui('ok'); keep(); renderSetup(); } }), () => [commandLine(x, armyMerit(army, h))]);
      b.append(el('b', {}, h.name), cmdArt(x), el('em', {}, COMMANDS[COMMAND_OF[x.key]].name)); b.setAttribute('aria-pressed', String(h === lead)); return b; }),
    el('span', { className: 'sq-cmd-note' }, c.gain(armyMerit(army, lead) >= 1 ? 1 : 0), el('i', {}, c.cost)));
}
function musterDocRow() {
  const kinds = sentKinds(), list = docsNow();
  const row = el('div', { className: 'sq-docs' }, el('small', { className: 'sq-docs-h' }, '교리'));
  if (!list.length && !armyDoctrines(army).length) row.append(el('span', { className: 'sq-docs-none', title: `해당 병사 ${DOCTRINE.at[0]}명(근접·원거리·보병·방패는 ${DOCTRINE.wideAt[0]}명)부터 켜짐` }, '없음'));
  for (const d of list) {
    const chip = tipped(el('span', { className: `sq-doc${d.tier === 3 ? ' whole' : ''}${d.capped ? ' capped' : ''}` }), () => [doctrineCard(d.id, kinds)]);
    const art = el('i', {}); art.innerHTML = DOCTRINE_ART[d.id];
    chip.append(art, el('b', {}, DOCTRINES[d.id].name), el('em', {}, (d.capped ? '2단계 · 각성 필요' : `${d.tier}단계`) + mulSaid(heldMul(d.id))));
    row.append(chip);
  }
  // 꺼진 교리: those open but not on, behind one chip; a press shows them, each with how many more it wants
  const off = armyDoctrines(army).filter((d) => !list.some((x) => x.id === d))
    .sort((a, b) => doctrineCount(b, kinds) / stepsAt(b)[0] - doctrineCount(a, kinds) / stepsAt(a)[0]); // the nearest to its first step first
  if (!off.length) return row;
  const few = list.length + off.length <= 4; // few enough to stand on the line itself
  const toggle = el('button', { type: 'button', className: `sq-doc-off-btn${squadDocsOffOpen ? ' on' : ''}`, onclick: () => { squadDocsOffOpen = !squadDocsOffOpen; renderSetup(); } }, `꺼진 교리 ${off.length} ${squadDocsOffOpen ? '▲' : '▼'}`);
  if (!few) { row.append(toggle); if (!squadDocsOffOpen) return row; }
  const want = (d: DoctrineId) => { const n = doctrineCount(d, kinds), need = stepsAt(d)[0]; return `${n}/${need}명`; };
  const chips = off.map((d) => {
    const chip = tipped(el('span', { className: 'sq-doc idle' }), () => [doctrineCard(d, kinds), ...docAheadLine(docAhead(d, kinds))]);
    const art = el('i', {}); art.innerHTML = DOCTRINE_ART[d];
    chip.append(art, el('b', {}, DOCTRINES[d].name), el('em', {}, want(d)), docPips(d, docAhead(d, kinds)));
    return chip;
  });
  if (few) { row.append(...chips); return row; }
  return el('div', { className: 'sq-docs-wrap' }, row, el('div', { className: 'sq-docs-off' }, ...chips));
}
let squadDocsOffOpen = false; // 편성 화면: the 꺼진 교리 shown
/** One plain rule for every relic and doctrine: 원거리 is any blow shot or thrown, 근접 any struck hand to hand, whoever deals it. */
const termNote = (_text: string): Node[] => []; // 원거리·근접 기준 문구는 뺌 (병종 칩이 말해 줌)
/** A doctrine as a banner card: who it counts, how many of them now, its three steps with the reached ones lit. */
function doctrineCard(d: DoctrineId, kinds: UnitKind[], _extra: { held?: boolean } = {}) {
  const D = DOCTRINES[d], n = doctrineCount(d, kinds), awake = awakened(d), tier = Math.min(awake ? 3 : 2, doctrineTier(n, d));
  return el('button', { className: `doctrine-card${tier === 3 ? ' whole' : ''}`, type: 'button' },
    el('span', { className: 'doc-flag', ariaHidden: 'true' }, '⚑'),
    el('small', { className: 'doc-kind' }, `교리 · ${docGroup(D)} · ${awake ? '각성함' : '3단계는 각성 필요'}`),
    el('b', {}, D.name + mulSaid(heldMul(d))),
    el('span', { className: 'doc-count' }, `${D.who} ${n}명`, el('i', {}, tier ? ` · ${tier}단계` : ' · 아직 0단계')),
    el('ol', { className: 'doc-steps' }, ...D.steps.map(([line], i) => el('li', { className: i < tier ? 'on' : i === 2 && !awake ? 'sealed' : '' }, el('em', {}, `${stepsAt(d)[i]}명${i === 2 && !awake ? ' · 각성' : ''}`), scaledLine(line, heldMul(d)))), ...termNote(D.steps.map((x) => x[0]).join(' ')));
}
/** A doctrine's picture: its subject's banner, red for the one way and blue for the other (public/assets/doctrines). */
const DOCTRINE_ART = Object.fromEntries(DOCTRINE_LIST.map((d) =>
  [d, `<svg viewBox="0 0 64 64"><image href="${import.meta.env.BASE_URL}assets/doctrines/${DOCTRINES[d].target}-${pairOf(DOCTRINES[d].target).indexOf(d) + 1}.webp" width="64" height="64"/></svg>`])) as Record<DoctrineId, string>;
/** A doctrine in a boss's spoils, framed as its relics are: the picture, its kind, its name, who it counts and how many now,
 *  its step as pips, what it does now and what it does whole. */
function doctrineSpoilCard(d: DoctrineId, kinds: UnitKind[]) {
  const D = DOCTRINES[d], at = stepsAt(d), n = doctrineCount(d, kinds), tier = doctrineTier(n, d);
  const art = el('div', { className: 'art' }); art.innerHTML = DOCTRINE_ART[d];
  const card = el('button', { className: `relic t4 doc-framed${tier === 3 ? ' whole' : ''}`, type: 'button' },
    art, el('span', { className: 'pip rar-doc' }, `(교리 · ${docGroup(D)})`), el('b', {}, D.name),
    el('span', { className: 'doc-pips', title: `${at.join('·')}명에서 단계가 오른다` }, ...at.map((x, i) => el('i', { className: i < tier ? 'on' : '' }, `${x}`)),
      el('em', {}, tier ? ` ${tier}단계` : ' 0단계')),
    el('p', { className: 'doc-who' }, `${D.who} ${n}명`),
    el('p', { className: 'doc-now' }, tier ? stepLine(d, tier, heldMul(d)) : `${at[0]}명부터: ${scaledLine(D.steps[0][0], heldMul(d))}`),
    ...(tier < 3 ? [el('p', { className: 'doc-whole' }, `완성 ${at[2]}명에 추가: ${scaledLine(D.steps[2][0], heldMul(d))}`)] : []));
  hoverTip(card, () => [el('b', {}, D.name + mulSaid(heldMul(d))), ...D.steps.map(([line], i) => el('p', {}, `${at[i]}명 · ${scaledLine(line, heldMul(d))}`))]);
  return card;
}
/** 지도의 교리: each one's banner as a small icon in the relic row, its step on it, as the battle shows them. */
function mapDoctrines(box: HTMLElement) {
  if (!army) return;
  const best = activeDocs(), held = [...best.keys()];
  if (!held.length) return;
  box.prepend(...held.map((d) => {
    const tier = best.get(d) ?? 0;
    const b = tipped(el('button', { type: 'button', className: `mini doc-mini${tier === 3 ? ' whole' : ''}${tier ? '' : ' idle'}`, ariaLabel: `교리 ${DOCTRINES[d].name} ${tier}단계` }), () => doctrineTipBody(d, false));
    b.innerHTML = DOCTRINE_ART[d]; b.dataset.n = String(tier);
    return b;
  }));
  box.hidden = false;
}
/** The map's top-right corner (doctrines, relics, purse) starts right of the chapter's title, so a narrow window never lays it over the title. */
function fitMapCorner() {
  const corner = document.querySelector<HTMLElement>('#map .map-corner'), title = $('map-bar-title'), map = $('map');
  if (!corner || !title || map.hidden) return;
  corner.style.left = '';
  const t = title.getBoundingClientRect(), m = map.getBoundingClientRect();
  if (t.width) corner.style.left = Math.max(0, t.right - m.left + 14) + 'px';
  foldRelics($('map-relics'));
}
/** 유물이 넘치면: as many as fit, then +N; a hover or tap on it opens the rest beneath it (the very buttons, so their tips still work). */
function foldRelics(box: HTMLElement) {
  document.querySelector('.relic-more-pop')?.remove();
  box.querySelector('.relic-more')?.remove();
  const items = [...box.children] as HTMLElement[];
  items.forEach((x) => x.classList.remove('folded'));
  if (box.hidden || box.scrollWidth <= box.clientWidth + 1) return;
  const gap = parseFloat(getComputedStyle(box).columnGap) || 4, room = box.clientWidth - 40 - gap;
  let used = 0, shown = 0;
  for (const x of items) { const w = x.getBoundingClientRect().width + gap; if (used + w > room) break; used += w; shown++; }
  const hidden = items.slice(shown);
  if (!hidden.length) return;
  hidden.forEach((x) => x.classList.add('folded'));
  const more = el('button', { type: 'button', className: 'mini relic-more', ariaLabel: `유물 ${hidden.length}개 더 보기` }, `+${hidden.length}`);
  box.append(more);
  let pop: HTMLElement | null = null, shut = 0;
  const close = () => { if (!pop) return; for (const x of hidden) { x.classList.add('folded'); more.before(x); } pop.remove(); pop = null; };
  const open = () => {
    clearTimeout(shut); if (pop) return;
    pop = el('div', { className: 'relic-more-pop' }); hidden.forEach((x) => { x.classList.remove('folded'); pop!.append(x); });
    document.body.append(pop);
    const r = more.getBoundingClientRect();
    pop.style.top = `${r.bottom + 6}px`; pop.style.left = `${Math.max(6, Math.min(innerWidth - pop.offsetWidth - 6, r.right - pop.offsetWidth))}px`;
    pop.onmouseenter = () => clearTimeout(shut); pop.onmouseleave = () => { shut = window.setTimeout(close, 250); };
  };
  more.onmouseenter = open; more.onmouseleave = () => { shut = window.setTimeout(close, 250); };
  more.onclick = (e) => { e.stopPropagation(); if (pop) close(); else open(); };
}
addEventListener('resize', () => fitMapCorner());
/** The army's relics as a row of small pictures; a tap tells what one does. */
function relicRow(box: HTMLElement) {
  box.replaceChildren(...army.relics.map((r) => {
    const b = el('button', { className: `mini t${RELICS[r].tier}`, title: RELICS[r].name, ariaLabel: RELICS[r].name, onclick: (e: Event) => { e.stopPropagation(); relicTip(r, b); } });
    b.innerHTML = RELIC_ART[r];
    b.dataset.r = r;
    return b;
  }));
  if (army.perk) { // 특전: the one taken at the start, first in the row, so it is never forgotten what it was
    const d = RUN_PERKS[army.perk], tip = () => [el('b', {}, el('span', { className: 'rar rar-3' }, '(특전)'), ` ${d.name}`), ...d.note.split('\n').map((l) => el('p', {}, l))];
    const b = el('button', { className: 'mini perk-mini', title: `특전 · ${d.name}`, ariaLabel: `특전 ${d.name}` });
    if (d.art) b.append(el('img', { src: `${import.meta.env.BASE_URL}assets/${d.art}`, alt: '' })); else b.textContent = d.icon;
    hoverTip(b, tip); b.addEventListener('click', (e) => { e.stopPropagation(); showTip(b, tip); });
    box.prepend(b);
  }
  box.hidden = !army.relics.length && !army.perk;
}
/** On a touch screen the battle relics fold behind one button in the corner; a tap opens or closes them. */
/** 교리 at the fight's start: its step said over the field, the whole one loud. */
function doctrineBanner(claim = false) {
  const docs = (battle?.docs ?? []).filter(d => d.tier);
  document.querySelector('.doc-burst')?.remove();
  if (!docs.length) return;
  const fresh = claim && !testing && !tutorial && !practiceStage && !player && !army.developerMode
    ? firstCompletions(army, docs) : [];
  if (fresh.length) {
    // Retrying restores the pre-fight roster and RNG but keeps the celebration seen.
    if (beforeFight) beforeFight = JSON.stringify({ ...JSON.parse(beforeFight), completedDoctrines: army.completedDoctrines });
    keep('here');
  }
  const box = el('div', { className: fresh.length ? 'doc-burst whole debut' : 'doc-burst', role: 'status' });
  for (const id of fresh) {
    box.append(el('div', { className: 'doc-line whole' },
      el('i', { innerHTML: DOCTRINE_ART[id] }),
      el('small', {}, '원정 첫 완성'),
      el('b', {}, `${DOCTRINES[id].name} 3단계`), el('span', {}, DOCTRINES[id].steps[2][0])));
  }
  if (!fresh.length) for (const d of docs.slice(0, 6)) {
    box.append(el('div', { className: 'doc-line' }, el('small', {}, `교리 ${d.tier}단계`),
      el('b', {}, `⚑ ${DOCTRINES[d.id].name}`), el('span', {}, stepLine(d.id, d.tier, heldMul(d.id)))));
  }
  const current = battle;
  const reveal = () => {
    if (battle !== current || $('hud').hidden) return;
    if ($('hud').classList.contains('cinematic')) { requestAnimationFrame(reveal); return; }
    document.body.append(box);
    if (fresh.length) sfx.ui('item');
    setTimeout(() => box.remove(), fresh.length ? 3400 : 2400);
  };
  reveal();
}
/** 전투 유물 줄: on a mouse screen it sits right of the wave panel, which grows with its shields and the kill count, so never under it. */
function fitHudRelics() {
  const row = $('hud-relics');
  if (!matchMedia('(pointer: fine)').matches) { row.style.left = ''; row.style.maxWidth = ''; return; }
  const w = $('wave').getBoundingClientRect();
  if (!w.width) return;
  const left = Math.round(w.right + 10);
  row.style.left = `${left}px`; row.style.maxWidth = `max(48px, calc(50vw - ${left}px - 205px))`;
}
new ResizeObserver(() => fitHudRelics()).observe($('wave'));
addEventListener('resize', () => fitHudRelics());
function hudRelics() {
  relicRow($('hud-relics'));
  fitHudRelics();
  // 교리 in force this fight: each one's banner first in the row, its step on it; a tap shows its card
  const docs = battle?.docs ?? [];
  const kinds = battle ? battle.units.filter((u) => u.docIn).map((u) => u.kind) : [];
  $('hud-relics').prepend(...docs.map((d) => {
    const b = el('button', { className: `mini doc-mini${d.tier === 3 ? ' whole' : ''}`, title: `${DOCTRINES[d.id].name} ${d.tier}단계`, ariaLabel: `교리 ${DOCTRINES[d.id].name} ${d.tier}단계` });
    b.innerHTML = DOCTRINE_ART[d.id]; b.dataset.n = String(d.tier);
    b.onclick = (e: Event) => {
      e.stopPropagation();
      const had = document.querySelector('.doc-pop'); had?.remove(); if ((had as HTMLElement | null)?.dataset.id === d.id) return;
      const pop = el('div', { className: 'doc-pop' }, doctrineCard(d.id, kinds, { held: true })); pop.dataset.id = d.id;
      document.body.append(pop);
      const r = b.getBoundingClientRect();
      pop.style.left = `${Math.max(6, Math.min(innerWidth - 300, r.left))}px`;
      pop.style.top = `${r.top - pop.offsetHeight - 6 > 6 ? r.top - pop.offsetHeight - 6 : r.bottom + 6}px`;
      const off = (ev: Event) => { if (ev.target === b || b.contains(ev.target as Node)) return; pop.remove(); removeEventListener('pointerdown', off, true); };
      setTimeout(() => addEventListener('pointerdown', off, true));
    };
    return b;
  }));
  $('hud-relics').hidden = !army.relics.length && !docs.length && !army.perk;
  const t = $('hud-relic-toggle');
  t.hidden = !army.relics.length && !docs.length && !army.perk;
  t.textContent = docs.length ? `유물 ${army.relics.length} · 교리 ${docs.length}` : `유물 ${army.relics.length}`;
}
$('hud-relic-toggle').onclick = (e: Event) => {
  e.stopPropagation();
  const open = !$('hud-relics').classList.toggle('folded');
  $('hud-relic-toggle').setAttribute('aria-expanded', String(open));
  $('hud-relic-toggle').classList.toggle('open', open);
};
function hideHudRelics() { $('hud-relics').hidden = true; $('hud-relic-toggle').hidden = true; document.querySelector('.doc-pop')?.remove(); }
function relicTip(r: RelicId, from: HTMLElement) {
  const tip = $('relic-tip'), d = RELICS[r];
  if (!tip.hidden && tip.dataset.r === r) { tip.hidden = true; return; }
  tip.dataset.r = r;
  tip.replaceChildren(el('b', {}, el('span', { className: `rar rar-${d.tier}` }, `(${RELIC_TIER_NAME[d.tier]})`), ` ${d.name}`), el('p', {}, d.note), ...termNote(d.note), ...(d.cost ? [el('p', { className: 'cost' }, `대신 ${d.cost}`)] : []));
  const at = from.getBoundingClientRect();
  tip.style.left = `${Math.max(8, Math.min(innerWidth - 270, at.left))}px`;
  tip.style.top = 'auto';
  tip.style.bottom = `${innerHeight - at.top + 6}px`;
  tip.hidden = false;
  // no room above (the map's relics sit at the top edge): show it below the relic instead
  if (tip.getBoundingClientRect().top < 6) { tip.style.bottom = 'auto'; tip.style.top = `${at.bottom + 6}px`; }
}
addEventListener('pointerdown', () => { $('relic-tip').hidden = true; });
/** What a thing in a shop or a village is, told in a small card while the mouse rests on it. */
function hoverTip(from: HTMLElement, body: () => (Node | string)[]) {
  from.addEventListener('mouseenter', () => showTip(from, body));
  from.addEventListener('mouseleave', () => { $('relic-tip').hidden = true; $('relic-tip').classList.remove('hover-tip'); });
}
/** The small card of hoverTip, shown now (a tap on a touch screen, where no mouse rests). */
function showTip(from: HTMLElement, body: () => (Node | string)[]) {
  {
    const tip = $('relic-tip');
    tip.dataset.r = '';
    tip.replaceChildren(...body());
    tip.classList.add('hover-tip');
    const at = from.getBoundingClientRect();
    tip.style.top = 'auto'; tip.style.bottom = `${innerHeight - at.top + 6}px`; tip.style.left = '8px';
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight; // 강제 동기 레이아웃은 이 한 번만: 이후는 쓰기만 한다
    tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, at.left + at.width / 2 - w / 2))}px`;
    if (at.top - 6 - h < 6) { tip.style.bottom = 'auto'; tip.style.top = `${at.bottom + 6}px`; } // no room above: below instead
  }
}
/** A boss's spoils as pictures alone: the name and kind under each, what it does in a card on a hover or a tap. */
/** How far a soldier is to the next step. Two ways up (one ending at tier 3, one going on) fill to the dearer; the cheaper is a tick. */
function xpOf(s: Soldier) {
  const mastery = finalKind(s.kind) || nobleFinal(s.kind), costs = mastery ? [nextXp(s)] : [...new Set((PROMOTIONS[s.kind] ?? []).map((to) => costOf(s, to)))].sort((a, b) => a - b);
  const need = costs.at(-1) ?? 0, done = need === 0;
  return { mastery, costs, need, done, share: done ? 1 : Math.min(1, s.xp / need) };
}
function soldierTip(s: Soldier, destination: number | null) {
  const { done, mastery, need } = xpOf(s);
  const action = destination === null ? '출전 정원 가득 참 · 출전 병사 위로 끌어 교환'
    : destination === 0 ? '우클릭하면 대기 병력으로 이동' : `우클릭하면 ${destination}부대에 배치`;
  const xp = done ? `누적 경험치 ${xpText(s.xp)}` : `${mastery ? '숙련' : '승급'} 경험치 ${xpText(s.xp)} / ${need}`;
  return [el('div', { className: 'soldier-tip' },
    el('strong', {}, rosterLabel(army, s)),
    el('span', {}, [s.name && UNITS[s.kind].name, xp].filter(Boolean).join(' · ')),
    el('span', {}, action)), destination === null ? '' : docPreview(s, s.kind, destination)];
}
function meritShare(h: Hero) {
  const m = army ? armyMerit(army, h) : meritOf(h);
  return m < 2 ? Math.min(1, Math.max((h.history?.battles ?? 0) / MERIT.battles[m], meritKills(h) / MERIT.kills[m])) : 1;
}
/** The same bar under the tier on its card in 편성. */
const slotXp = (card: HTMLElement, share: number) => { card.classList.add('has-xp'); card.querySelector('.face')!.append(el('span', { className: `slot-xp${share >= 1 ? ' full' : ''}`, ariaHidden: 'true' }, el('u', { style: `width:${share * 100}%` }))); };
function spoilIcon(art: string, name: string, tag: Node | string, cls: string, body: () => (Node | string)[]) {
  const a = el('div', { className: 'art' }); a.innerHTML = art;
  const b = el('button', { className: `spoil-ico ${cls}`, type: 'button', ariaLabel: name }, a, ...(/\b(fresh|wake|grant|skip)\b/.test(cls) ? [el('i', { className: 'doc-how' }, /\bwake\b/.test(cls) ? '각성' : /\bfresh\b/.test(cls) ? '새 교리' : /\bskip\b/.test(cls) ? '건너뛰기' : '병사 고르기')] : []), el('b', {}, name), ...(tag ? [el('small', {}, tag)] : []));
  hoverTip(b, body); b.addEventListener('click', () => showTip(b, body));
  return b;
}
/** How many of a doctrine's three steps are lit, as dots. */
const stepDots = (n: number) => el('span', { className: 'step-dots', ariaLabel: `${n}단계` }, ...[1, 2, 3].map((k) => el('i', { className: k <= n ? 'on' : '' })));
const spoilRelicTip = (r: RelicId, fit: boolean) => { const d = RELICS[r]; return [el('b', {}, el('span', { className: `rar rar-${d.tier}` }, `(${RELIC_TIER_NAME[d.tier]})`), ` ${d.name}`), el('p', {}, d.note), ...termNote(d.note),
  ...(d.cost ? [el('p', { className: 'cost' }, `대신 ${d.cost}`)] : []), ...(fit ? [el('p', { className: 'tip-fit' }, '지금 부대와 맞음')] : [])]; };
/** A step's line beside the one before it: only the number that grew, when that is all that changed. */
function stepGrew(was: string, now: string) {
  const a = was.split(' '), b = now.split(' ');
  let i = 0; while (i < b.length && a[i] === b[i]) i++;
  let j = 0; while (j < b.length - i - 1 && j < a.length - i - 1 && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const one = b.length - j - i === 1, left = one ? b[i].replace(/[),.]+$/, '') : b.slice(i).join(' ');
  if (!/^[+\u2212-]?\d/.test(left) || left.split('(').length !== left.split(')').length) return now;
  return one && b[i].endsWith(',') && i ? `${b[i - 1]} ${left}` : left; // 수치가 여럿이면 무엇의 수치인지 함께
}
/** A doctrine in a hover: its name, who it counts and how many go out now, and the three steps, the ones it lights bright. */
const offerStrength = (d: DoctrineId) => `${Math.round(doctrineOfferMul(army, d) * 100)}%`;
const heldMul = (d: DoctrineId) => army?.docRolls?.[d] ?? 1;
const mulSaid = (mul: number) => mul === 1 ? '' : ` · ${Math.round(mul * 100)}%`;
function doctrineTipBody(d: DoctrineId, preview: boolean) {
  const D = DOCTRINES[d], at = stepsAt(d), r = doctrinePreview(army, d), fresh = docIsNew(army, d);
  const wake = preview && !fresh && !awakened(d); // what taking it does: its third step opens
  const tier = preview ? r.after : r.before, awake = awakened(d) || wake;
  const mul = preview && fresh ? doctrineOfferMul(army, d) : heldMul(d);
  const lines = D.steps.map(([line]) => scaledLine(line, mul));
  return [el('div', { className: 'doc-tip' },
    el('header', {}, el('b', {}, D.name + mulSaid(mul)), el('small', {}, D.who), el('em', {}, `${r.n}명`)),
    el('ol', { className: 'tip-steps' }, ...lines.map((line, i) => el('li', { className: `${i < tier ? 'on' : ''}${i === 2 && wake ? ' opens' : ''}` },
      el('em', {}, `${at[i]}명`), el('span', {}, i === 1 ? stepGrew(lines[0], line) : line, ...(i === 2 && !awake ? [el('small', {}, '각성')] : i === 2 && wake ? [el('small', {}, '각성으로 열림')] : []))))),
    ...(preview && fresh ? [...(docOverlap(army, d) >= DOC_IGNITE.overlap ? [el('p', { className: 'doc-instead' }, `점화 ${Math.round(igniteRate(army) * 100)}% · 획득 즉시 각성`)] : []), el('p', { className: 'doc-instead' }, `✕ ${DOCTRINES[opposite(d)].name}`)] : []))];
}
const tipped = <T extends HTMLElement>(e: T, body: () => (Node | string)[]): T => { hoverTip(e, body); return e; };
/** 이벤트 그림책 (사건·야영지·행상인·진지): the choice cards always fit beside the picture, never a scroll — measured after
 *  layout, each card made just low enough (its frame art follows --ch) for the cards and the button under them to fit. */
function fitEvbCards() {
  const cards = document.querySelector<HTMLElement>('#village.ev-book .evb-cards');
  if (!cards) return;
  cards.style.removeProperty('--ch');
  const side = cards.closest<HTMLElement>('.evb-side'), first = cards.querySelector<HTMLElement>('.evb-card');
  if (!side || !first) return;
  const need = Math.max(0, cards.scrollHeight - cards.clientHeight) + Math.max(0, side.scrollHeight - side.clientHeight);
  if (need <= 0) return;
  const cols = Math.max(1, getComputedStyle(cards).gridTemplateColumns.split(' ').filter((x) => x && x !== 'none').length);
  const rows = Math.ceil(cards.querySelectorAll('.evb-card').length / (getComputedStyle(cards).display === 'grid' ? cols : 1));
  cards.style.setProperty('--ch', `${Math.max(64, Math.floor(first.offsetHeight - need / rows - 1))}px`, 'important'); // no lower: below this its words could not stay inside the frame
}
{ let queued = false; const fit = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; fitEvbCards(); }); };
  new MutationObserver(fit).observe($('village-hire'), { childList: true }); addEventListener('resize', fit); }
/** A reward chip on a road event or camp card: what a name in 「」 is (기질·유물·장비·병종), on the mouse, as in 편성. */
function rewardChip(text: string, cls: string) {
  const chip = el('span', { className: `chip ${cls}` }, text);
  if (/^금 [+-]?[0-9,]+$/.test(text)) chip.classList.add('evb-price');
  const tips: (Node | string)[] = [];
  for (const [, name] of text.matchAll(/「([^」]+)」/g)) {
    const t = (Object.keys(TRAITS) as TraitId[]).find((id) => TRAITS[id].name === name);
    if (t) { tips.push(el('b', { className: `trait-tip ${traitClass(t)}` }, `기질 · ${TRAITS[t].name}`), el('p', {}, TRAITS[t].note)); continue; }
    const r = (Object.keys(RELICS) as RelicId[]).find((id) => RELICS[id].name === name);
    if (r) { tips.push(el('b', {}, `유물 · ${RELICS[r].name}`), el('p', {}, RELICS[r].note)); continue; }
    const q = (EQUIPMENT_LIST as EquipmentId[]).find((id) => EQUIPMENT[id].name === name);
    if (q) { tips.push(el('b', {}, `장비 · ${EQUIPMENT[q].name}`), el('p', {}, EQUIPMENT[q].note)); continue; }
  }
  if (tips.length) { chip.classList.add('has-tip'); hoverTip(chip, () => tips); }
  return chip;
}
const fmt = (n: number) => Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, '');
/** A kind of soldier, in a few lines: what it is, what it is worth in a fight. */
/** How a kind stands among the army's own kinds of its tier: each number against the best and the average of them. */
const PEER_STATS = ['hp', 'dmg', 'cooldown', 'range', 'speed', 'def'] as const;
type PeerStat = typeof PEER_STATS[number];
const peerCache = new Map<number, Record<PeerStat, { avg: number; max: number; min: number }>>();
function peersOf(tier: number) {
  let got = peerCache.get(tier);
  if (got) return got;
  const kinds = (Object.keys(UNITS) as UnitKind[]).filter((k) => UNITS[k].origin && !isFoeOrigin(UNITS[k].origin) && UNITS[k].origin! in ORIGINS && (UNITS[k].tier ?? 1) === tier);
  got = Object.fromEntries(PEER_STATS.map((s) => { const v = kinds.map((k) => Number(UNITS[k][s] ?? 0)); return [s, { avg: v.reduce((a, b) => a + b, 0) / Math.max(1, v.length), max: Math.max(1e-6, ...v), min: Math.min(...v) }]; })) as Record<PeerStat, { avg: number; max: number; min: number }>;
  peerCache.set(tier, got);
  return got;
}
/** One stat as a line: its picture, its name, a bar against the tier's best, and the number (green above the average, red below). */
function statBar(k: UnitKind, s: PeerStat, label: string, pic: IconName, text?: string) {
  const u = UNITS[k], v = Number(u[s] ?? 0), p = peersOf(u.tier ?? 1)[s], low = s === 'cooldown';
  const melee = s === 'range' && !u.ranged; // a blade's reach does not measure against bows
  const f = melee ? 0.15 : low ? (p.max - v + p.min) / Math.max(1e-6, p.max) : v / p.max, rel = low ? p.avg - v : v - p.avg, near = melee || Math.abs(rel) <= p.avg * 0.06;
  const bar = el('i', { className: 'tb-bar' }, el('i', {}));
  (bar.firstChild as HTMLElement).style.width = `${Math.round(Math.max(0.08, Math.min(1, f)) * 100)}%`;
  return el('div', { className: `tb-stat ${near ? '' : rel > 0 ? 'up' : 'down'}` }, el('span', { innerHTML: icon(pic, `ic ${pic}`) }), el('small', {}, label), bar, el('b', {}, text ?? fmt(v)));
}
/** The hiring board's card for one soldier: who it is, its 기질 first (what tells one from another of its kind), its numbers
 *  as bars against its tier, then what it costs and what it would add to the band. */
/** 세부 수치: folded on the soldier's card while Shift is up (body.stats-open shows them). */
addEventListener('keydown', (e) => { if (e.key === 'Shift') document.body.classList.add('stats-open'); });
addEventListener('keyup', (e) => { if (e.key === 'Shift') document.body.classList.remove('stats-open'); });
addEventListener('blur', () => document.body.classList.remove('stats-open'));
function hireCard(k: UnitKind, slot: HireSlot, cost: number, block: string | null): (Node | string)[] {
  const u = UNITS[k], role = roleOf(k), grow = PROMOTIONS[k] ?? [];
  const docs = block || slot.sold ? '' : docChange(undefined, k); // told only when this soldier changes one
  const poor = !army.developerMode && !slot.sold && army.gold < cost;
  return [el('div', { className: 'tb-card' },
    el('div', { className: 'tb-head' }, el('img', { src: portrait(k, u.tier ?? 1, u.mounted ? 2.4 : 3.3), alt: '' }),
      el('div', {}, el('strong', {}, u.name), el('span', { className: 'tb-tier' }, `${u.tier ?? 1}티어`), ...(u.note ? [el('p', {}, u.note)] : []))),
    el('div', { className: 'tb-lines' }, tipLine('good', '강함', role.strong), tipLine('bad', '약함', role.weak),
      ...(slot.sold ? [] : (slot.traits ?? []).map((t) => tipLine('trait', '기질', `${TRAITS[t].name}: ${TRAITS[t].note}`))),
      ...(docs ? [tipLine('trait', '교리', docs)] : [])),
    ...(grow.length ? [el('div', { className: 'tb-grow' }, el('i', {}, '▲'), ...grow.map((g) => el('span', {}, el('img', { src: portrait(g, 0, UNITS[g].mounted ? 2.4 : 3.3, 0, 512), alt: '' }), UNITS[g].name.replace(/^\S+ /, ''))))] : []),
    el('div', { className: 'tb-stats foldable' },
      statBar(k, 'hp', '체력', 'heart'), statBar(k, 'dmg', '공격', 'sword'), statBar(k, 'cooldown', '간격', 'clock', `${fmt(u.cooldown)}초`),
      statBar(k, 'range', '사거리', u.ranged ? 'bow' : 'target', u.ranged ? fmt(u.range) : '근접'), statBar(k, 'speed', '이동', 'boot'), statBar(k, 'def', '방어', 'shield')),
    el('div', { className: 'tb-foot' },
      ...(coarse ? [] : [el('small', { className: 'tb-more' }, 'Shift: 세부 수치')]),
      el('span', { className: `tb-price${poor ? ' poor' : ''}`, innerHTML: slot.sold ? '매진' : `${icon('coin')} ${cost}` })),
    ...(block ? [el('p', { className: 'tb-block' }, block)] : []))];
}
const relicTipBody = (r: RelicId, extra: (Node | string)[] = []): (Node | string)[] => {
  const d = RELICS[r];
  return [el('b', {}, el('span', { className: `rar rar-${d.tier}` }, `(${RELIC_TIER_NAME[d.tier]})`), ` ${d.name}`), el('p', {}, d.note), ...termNote(d.note), ...(d.cost ? [el('p', { className: 'cost' }, `대신 ${d.cost}`)] : []), ...extra];
};
/** A piece of gear's effects, once each, as chips (the note says the same in words, so it is not shown beside them). */
const gearChips = (id: EquipmentId) => el('div', { className: 'gear-effects' }, ...gearLines(id).map((t, i) => el('span', { className: i === 0 && gearFit(id) ? 'gear-fit' : '' }, t)));
function gearRequirement(id: EquipmentId) {
  const k = gearPromotion(army, id), fit = gearFit(id);
  return k ? `${UNITS[k].name} 승급 시 가능` : `${fit ? EQUIPMENT_FIT_NAME[fit] + ' · ' : ''}${GEAR_TIER}티어 이상 또는 숙련★ 필요`;
}
const gearTipBody = (id: EquipmentId): (Node | string)[] => {
  const item = EQUIPMENT[id];
  return [el('b', {}, `${item.name} · ${EQUIPMENT_TIER_NAME[item.tier]}`), gearChips(id), ...(!gearUsers(army, id).ready ? [el('p', {}, gearRequirement(id))] : []), el('p', { className: 'tip-price' }, `금 ${item.price}`)];
};

/** A relic at work: its picture in the row lights up; the ones that act on the whole army say so (not too often). */
const RELIC_SAYS: Partial<Record<RelicId, string>> = { drum: '5초간 이동 +30%', bloodFlag: '남은 아군 공격력 +10%', contract: '용병 참전' };
const relicSaid = new Map<RelicId, number>();
function relicAtWork(r: RelicId) {
  const b = $('hud-relics').querySelector<HTMLElement>(`[data-r="${r}"]`);
  if (!b) return;
  b.classList.remove('glow'); void b.offsetWidth; b.classList.add('glow');
  const t = $('hud-relic-toggle'), folded = !t.hidden && getComputedStyle(t).display !== 'none' && $('hud-relics').classList.contains('folded');
  if (folded) { t.classList.remove('glow'); void t.offsetWidth; t.classList.add('glow'); }
  if (r === 'bloodFlag') b.dataset.n = `×${Math.min(5, battle.fury)}`;
  const now = performance.now();
  if (!RELIC_SAYS[r] || now - (relicSaid.get(r) ?? -1e9) < 3000) return;
  relicSaid.set(r, now);
  const pop = el('div', { className: 'relic-say' }); pop.innerHTML = RELIC_ART[r];
  pop.append(`${RELICS[r].name} · ${r === 'bloodFlag' ? `남은 아군 공격력 +${10 * Math.min(5, battle.fury)}%` : RELIC_SAYS[r]}`);
  const at = (folded ? t : b).getBoundingClientRect();
  pop.style.left = `${at.left}px`; pop.style.bottom = `${innerHeight - at.top + 8}px`;
  document.body.append(pop);
  window.setTimeout(() => pop.remove(), 2200);
}

/** An elite's spoils (or a plain fight's), still to choose. */
const spoilsDue = () => !!army.offer?.length || !!army.docOffer?.length || !!army.bossGift || !!army.loot?.length;
/** 교리 후보 도구: 리롤(원정당 두 번)과 반대 교리 교체(원정당 한 번), 남은 횟수와 함께. */
function doctrineOfferTools(): HTMLElement {
  const row = el('div', { className: 'doc-tools' });
  const left = docRerollsLeft(army);
  row.append(el('button', { type: 'button', className: 'doc-tool', disabled: !left,
    onclick: () => { if (rerollDoctrineOffer(army)) { keep(); showSpoils(); } } }, `후보 다시 뽑기 (${left}회 남음)`));
  if (docFlipLeft(army)) for (const d of armyDoctrines(army)) {
    row.append(el('button', { type: 'button', className: 'doc-tool',
      onclick: () => { const to = flipDoctrine(army, d); if (to) { keep(); toast(`교리 교체 「${DOCTRINES[d].name}」 → 「${DOCTRINES[to].name}」`); showSpoils(); } } },
      `${DOCTRINES[d].name} → ${DOCTRINES[opposite(d)].name} 교체 (1회)`));
  }
  return row;
}
/** 점화 알림: the toast line for a doctrine that just ignited, told once. */
const igniteSaid = () => { const d = army.docIgnited; army.docIgnited = undefined; return d ? ` · 점화! 「${DOCTRINES[d].name}」 각성한 채 획득` : ''; };
/** 수치 굴림 알림: the roll just made, told once on the pick. */
const rollSaid = () => { const r = army.docRolled; army.docRolled = undefined; return r ? ` · 효과 배율 ${Math.round(r.mul * 100)}% (${docRollName(r.mul)})` : ''; };
/** 교리 없이 가기: 후보 목록에는 하나로만 두고, 누르면 같은 그림책 틀의 다음 화면에서 보급·훈련·승급권 중
 *  하나를 고른다. 뒤로 돌아가면 교리 후보 그대로다. 훈련은 경험치 총량을 만렙을 빼고 나눠 가진다. */
const docSkipKinds: DocSkipKind[] = ['gold', 'xp', 'grant'];
function docSkipCard(k: DocSkipKind, big: boolean): BookCard {
  const canGrant = grantable(army).length > 0;
  return k === 'gold'
    ? { ic: 'sack', title: '보급', chips: [{ t: `금 +${docSkipAmount(army, k, big)}`, c: 'g' }] }
    : k === 'xp' ? { ic: 'promote', title: '훈련', chips: [{ t: `경험치 총 ${docSkipAmount(army, k, big)}`, c: 'g' }] }
    : { ic: 'rank', title: '승급권', chips: [{ t: '병사 한 명 승급', c: 'g' }], ...(canGrant ? {} : { block: '승급할 병사 없음' }) };
}
function takeDocSkipCard(k: DocSkipKind, big: boolean, back: () => void, done: (said: string) => void) {
  if (k === 'grant') {
    const best = [...grantable(army)].sort((a, b) => (UNITS[b.kind].tier ?? 1) - (UNITS[a.kind].tier ?? 1) || (b.history?.kills ?? 0) - (a.history?.kills ?? 0));
    grantDialog(best, (s, to) => { if (takeDocSkip(army, k, big, s, to)) { sfx.learned(); done(`${soldierLabel(s)} · ${UNITS[to].name}(으)로 승급`); } }, back);
    return;
  }
  const paid = takeDocSkip(army, k, big);
  if (paid) done(k === 'gold' ? `금 +${paid}` : `훈련 · 경험치 총 ${paid}을 나눠 가졌다`);
}
/** 교리 없이 가기 보상 고르기: 바로 앞 교리 선택과 같은 그림책 틀·같은 카드로, 뒤로 돌아가기를 명시한다. */
function showDocSkip(big: boolean, back: () => void, done: (said: string) => void) {
  $('village').classList.remove('elite-spoils', 'doc-spoils');
  $('village-title').textContent = '교리 없이 가기';
  const backBtn = el('div', { className: 'doc-tools' },
    el('button', { type: 'button', className: 'doc-tool', onclick: () => back() }, '← 교리 후보로 돌아가기'));
  bookStop({ art: 'assets/ui/scene-doctrine.webp', kicker: `${REALMS[realmOf(army.route)].name} · 교리`, line: '싸우는 법을 하나 익혔다', text: '',
    lead: '', leadNode: backBtn, go: '챙기기',
    cards: docSkipKinds.map((k) => docSkipCard(k, big)),
    onGo: (i) => takeDocSkipCard(docSkipKinds[i], big, () => showDocSkip(big, back, done), done),
    resultHead: '', result: '' });
  $('leave').textContent = '건너뛰기';
}
/** 일반 전투 전리품: three cards in the road's picture-book frame — a relic, a piece of gear, a recruit or gold — one to take, or none. */
function showLoot() {
  const loot = army.loot ?? [];
  const docs = loot.some((l) => 'doctrine' in l); // a goal's spoils
  if (docs) guideCheck(); // 입문 해금
  $('village-title').textContent = docs ? '교리를 고르세요' : '전리품';
  stopPurse();
  const card = (l: Loot): BookCard => {
    if ('hero' in l) return { ic: 'banner', title: heroDef(l.hero)!.name, chips: [] }; // never here: showFirstHero
    if ('doctrine' in l) {
      const id = l.doctrine, d = DOCTRINES[id], { after: tier, n } = doctrinePreview(army, id);
      const reserve = doctrineCount(id, army.soldiers.map(s => s.kind)) - n;
      const status = tier ? `${tier}단계` : '미발동';
      const tag = `${offerStrength(id)} · 출전 ${n}명 · ${status}${reserve ? ` · 예비 ${reserve}명` : ''}`;
      const note = tier ? stepLine(id, tier, doctrineOfferMul(army, id)) : `${d.who} ${stepsAt(id)[0]}명 출전 필요 · ${scaledLine(d.steps[0][0], doctrineOfferMul(army, id))}`;
      return { art: DOCTRINE_ART[id], title: d.name, tag, pips: docPips(id, docAhead(id, sentKinds())), note, chips: [], tip: () => doctrineTipBody(id, true) };
    }
    if ('relic' in l) { const d = RELICS[l.relic]; return { art: RELIC_ART[l.relic], title: d.name, tag: `유물 · ${tierName(d.tier)}`, note: d.note, cost: d.cost, chips: [] }; }
    if ('training' in l) return { ic: 'promote', title: '부대 훈련', chips: [{ t: `병사 전원 경험치 +${l.training}`, c: 'g' }] };
    if ('gear' in l) {
      const e = EQUIPMENT[l.gear], { ready, vacant } = gearUsers(army, l.gear);
      const users = ready ? `착용 가능 ${ready}명 · 미착용 ${vacant}명` : gearRequirement(l.gear);
      return { art: `<span class="equipment-icon loot-gear" style="background-image:${equipArt(l.gear).replace(/"/g, "'")}, radial-gradient(circle at 50% 40%, #5d4a32, #1d140b)"></span>`, title: e.name, tag: `${EQUIPMENT_TIER_NAME[e.tier]} · ${users}`, note: e.note, chips: [] };
    }
    if ('recruit' in l) { const u = UNITS[l.recruit]; return { art: `<img class="loot-face" src="${portrait(l.recruit, u.tier ?? 1, u.mounted ? 2.4 : 3.0)}" alt="">`, title: u.name, tag: `신병 · ${army.soldiers.length + 1}/${armyCap(army)}명`, note: u.note, chips: [] }; }
    return { ic: 'sack', title: '금화 자루', chips: [{ t: `금 +${l.gold}`, c: 'g' }] };
  };
  const said = (l: Loot) => 'training' in l ? `병사 전원 경험치 +${l.training}` : 'hero' in l ? `${heroDef(l.hero)!.name} 합류` : 'doctrine' in l ? `교리 추가 · ${DOCTRINES[l.doctrine].name}` : 'relic' in l ? `${RELICS[l.relic].name} 획득` : 'gear' in l ? `${EQUIPMENT[l.gear].name} 획득` : 'recruit' in l ? `${UNITS[l.recruit].name} 합류` : `금 +${l.gold}`;
  const finish = (text: string) => { spoils = false; $('leave').textContent = '떠나기'; keep('map'); toast(text); if (nextChapterDue()) { void enterNextChapter(); return; } showMap(); };
  bookStop({ art: `assets/ui/scene-${docs ? 'doctrine' : 'spoils'}.webp`, kicker: `${REALMS[realmOf(army.route)].name} · ${docs ? '교리' : '전리품'}`, line: docs ? '싸우는 법을 하나 익혔다' : '싸움이 끝난 들판에 쓸 만한 것이 남았다', text: '',
    lead: '', ...(docs ? { leadNode: doctrineOfferTools() } : {}), go: '챙기기',
    cards: [...loot.map(card), ...(docs ? [{ ic: 'sack', title: '교리 없이 가기', chips: [{ t: '보급 · 훈련 · 승급권', c: 'n' as const }], act: () => showDocSkip(false, showLoot, finish) }] : [])],
    onGo: (i) => {
      const l = loot[i]; takeLoot(army, i); if (!army.developerMode && 'relic' in l) noteRelic(localStorage, l.relic); finish(said(l) + rollSaid() + igniteSaid());
    },
    resultHead: '', result: '' });
  $('leave').textContent = '건너뛰기';
}
let spoils = false;
function showSpoils() {
  if (army.loot?.some((l) => 'hero' in l)) return showFirstHero();
  document.getElementById('village-shop-btn')?.remove(); document.getElementById('village-tree-btn')?.remove(); // 직전 마을의 버튼이 전리품 화면에 남지 않게
  show('village');
  if (!army.offer?.length && army.loot?.length) {
    $('village').classList.remove('ev-book', 'ev-open', 'village-recruit', 'merchant-shop', 'ruins-encounter', 'camp-encounter', 'event-layout', 'road-event', 'elite-spoils', 'doc-spoils');
    spoils = true; showLoot(); return;
  }
  $('village').classList.remove('ev-book', 'ev-open', 'village-recruit', 'merchant-shop', 'ruins-encounter', 'camp-encounter', 'event-layout', 'road-event');
  $('village').classList.add('elite-spoils', 'road-event');
  spoils = true;
  const gift = army.bossGift;
  const bossSpoils = !!army.docOffer?.length || !!gift || (army.offer ?? []).some((r) => RELICS[r].tier === 4);
  guideCheck(); // 입문 해금: the first boss's doctrines
  const docs = army.docOffer ?? [];
  $('village').classList.toggle('doc-spoils', docs.length > 0 || !!gift);
  $('village-title').textContent = bossSpoils ? '보스 전리품' : '정예 전리품';
  $('village-text').textContent = '';
  stopPurse();
  $('village-hire').className = 'spoils-layout';
  const offer = army.offer ?? [];
  const scene = el('div', { className: 'event-scene event-art spoils-art', 'aria-hidden': 'true' },
    el('img', { className: 'event-illustration', src: `${import.meta.env.BASE_URL}assets/ui/scene-spoils.webp`, alt: '', decoding: 'async' }));
  const fit = (r: RelicId) => RELICS[r].fit === 'hero' ? army.heroes.length > 0 : fits(army, r);
  const recommended = docs.find((d) => { const r = doctrinePreview(army, d); return r.after > r.before; });
  const over = (said: string) => { spoils = false; $('leave').textContent = '떠나기'; keep('map'); toast(said); if (nextChapterDue()) { void enterNextChapter(); return; } showMap(); };
  const takeRelic = (r: RelicId) => { choose(army, r); if (!army.developerMode) noteRelic(localStorage, r); over(`${RELICS[r].name} 획득`); };
  if (!docs.length && !gift) { // an elite's: whole cards
    const cards = offer.map((r) => relicCard(r, { fit: fit(r), onclick: () => {} }));
    const cardRow = el('div', { className: 'spoils-cards' }, ...cards);
    cardRow.style.setProperty('--n', String(cards.length)); // 전쟁 상인 연줄: four cards, each made narrower to fit
    $('village-hire').replaceChildren(scene, el('div', { className: 'spoils-pick' }, cardRow, confirmPick(cards, '전리품 챙기기', (i) => takeRelic(offer[i]))));
    $('leave').textContent = '건너뛰기';
    return;
  }
  // 보스의 세 갈래 (0.324.0): the army's way of war, one soldier, or what the boss leaves
  const face = (k: UnitKind) => `<img src="${portrait(k, UNITS[k].tier ?? 1, UNITS[k].mounted ? 2.4 : 3.0)}" alt="">`;
  const picks: { group: string; card: HTMLElement; take: () => void }[] = docs.map((d) => ({ group: '교리',
    card: spoilIcon(DOCTRINE_ART[d], DOCTRINES[d].name, el('span', {}, offerStrength(d), ' · ', stepDots(doctrinePreview(army, d).after)), `doc ${docIsNew(army, d) ? 'fresh' : 'wake'}${d === recommended ? ' best' : ''}`, () => doctrineTipBody(d, true)),
    take: () => { const added = docIsNew(army, d); takeDoctrine(army, d); over((added ? `교리 추가 「${DOCTRINES[d].name}」` : `교리 각성 「${DOCTRINES[d].name}」`) + rollSaid() + igniteSaid()); } }));
  if (docs.length) picks.push({ group: '교리 없이 가기',
    card: spoilIcon(`<img src="${import.meta.env.BASE_URL}assets/ui/i-sack.webp" alt="">`, '교리 없이 가기', '', 'doc skip',
      () => [el('b', {}, '교리 없이 가기'), el('p', {}, '보급 · 훈련 · 승급권')]),
    take: () => showDocSkip(true, showSpoils, over) });
  if (gift?.grant) {
    const best = [...grantable(army)].sort((a, b) => (UNITS[b.kind].tier ?? 1) - (UNITS[a.kind].tier ?? 1) || (b.history?.kills ?? 0) - (a.history?.kills ?? 0));
    // nobody's face on it (it read as already settled on him): a click opens the choice of whom
    const pickOne = () => grantDialog(best, (s, to) => { if (takeGrant(army, s, to)) { sfx.learned(); over(`${soldierLabel(s)} · ${UNITS[to].name}(으)로 특별 승급`); } }, () => showSpoils());
    const card = spoilIcon(`<img src="${import.meta.env.BASE_URL}assets/ui/i-rank.webp" alt="">`, '특별 승급', '', 'grant', () => [el('b', {}, '특별 승급'), el('p', {}, '고른 병사 한 명 바로 승급')]);
    card.addEventListener('click', () => { $('relic-tip').hidden = true; pickOne(); });
    picks.push({ group: '병사', card, take: pickOne });
  }
  for (const r of offer) picks.push({ group: '보스', card: spoilIcon(RELIC_ART[r], RELICS[r].name, '', `t${RELICS[r].tier}`, () => spoilRelicTip(r, fit(r))), take: () => takeRelic(r) });
  if (gift?.men) {
    const { kind, n } = gift.men, u = UNITS[kind];
    picks.push({ group: '보스', card: spoilIcon(face(kind), `${u.name} ${n}명`, `${u.tier ?? 1}티어`, 't4', () => [el('b', {}, `${u.name} ${n}명`), el('p', {}, u.note ?? ''), el('p', {}, '정원이 차 있어도 합류')]),
      take: () => { takeMen(army); over(`${u.name} ${n}명 합류`); } });
  }
  const row = el('div', { className: 'spoils-icons spoils-ways' }, ...['교리', '교리 없이 가기', '병사', '보스'].flatMap((g) => {
    const own = picks.filter((x) => x.group === g);
    return own.length ? [el('section', { className: 'spoils-way' }, el('h3', {}, g), el('div', {}, ...own.map((x) => x.card)))] : [];
  }));
  const confirm = confirmPick(picks.map((x) => x.card), '전리품 챙기기', (i) => picks[i].take());
  $('village-hire').replaceChildren(scene, el('div', { className: 'spoils-pick' }, row, ...(docs.length ? [doctrineOfferTools()] : []), confirm));
  $('leave').textContent = '건너뛰기';
}
/** A merchant (buy one of two) or the ruins (take the one, or sell it). */
/** One choice in the picture-book frame: a painted icon (or a relic's own picture), a name, its chips. */
interface BookCard { ic?: string; art?: string; title: string; /** 누르면 바로 다음 화면으로 (교리 없이 가기) */ act?: () => void; /** what kind, small beside the name */ tag?: string; /** 교리: dots for the men it counts */ pips?: HTMLElement; /** what it does, in plain words large enough to read, two lines at most */ note?: string; cost?: string; chips: { t: string; c: 'g' | 'r' | 'f' | 'b' | 'n' }[]; block?: string | null; tip?: () => (Node | string)[] }
/** The one frame every stop on the road shares (사건·행상인·야영지·진지): the picture and its story on the left; on the right the title,
 *  its kind, one line of guidance, the choice cards and the button that settles it, or, once done, the result. */
/** How many are hurt (soldiers and heroes): a meeting's rest is told only when someone needs it. */
const meetingRestText = () => `✚ 전투 없이 사건 완료 시 기존 부상자 최대 ${Math.min(hurtCount(), MEETING.heal)}명 회복`;
const hurtCount = () => [...army.soldiers, ...army.heroes].filter((s) => s.hurt).length;
function bookStop(o: { art: string; kicker: string; line: string; text: string; lead: string; leadNode?: HTMLElement; resultNode?: HTMLElement; leave?: string; cards: BookCard[] | null; go: string; onGo: (i: number) => void; result?: string; resultHead?: string }) {
  $('village-hire').className = 'event-layout evb';
  $('village').classList.add('road-event', 'ev-book');
  const story = el('div', { className: 'evb-story' }, el('small', {}, o.kicker), el('h2', {}, o.line), ...(o.text ? [el('p', {}, o.text)] : []));
  const picture = el('div', { className: 'evb-art' }, el('img', { src: `${import.meta.env.BASE_URL}${o.art}`, alt: '', decoding: 'async', onerror: (e: Event) => { const im = e.target as HTMLImageElement; if (!im.dataset.fell) { im.dataset.fell = '1'; im.src = `${import.meta.env.BASE_URL}assets/ui/scene-outpost.webp`; } } }), story);
  const go = el('button', { className: 'evb-go', type: 'button', disabled: true }, `${o.go} ›`);
  let pick = -1;
  const cards = (o.cards ?? []).map((c, i) => {
    const ic = el('span', { className: `evb-ic event-choice-mark${c.ic ? ` ev-ic-${c.ic}` : ' evb-relic'}` });
    if (c.art) ic.innerHTML = c.art;
    const card = el('button', { className: 'evb-card event-choice', type: 'button', disabled: !!c.block, ariaPressed: 'false' }, ic,
      el('span', { className: `evb-body${c.note ? ' noted' : ''}` }, el('b', {}, c.title, ...(c.tag ? [el('span', { className: 'evb-tag' }, c.tag)] : []), ...(c.pips ? [c.pips] : [])),
        ...(c.note ? [el('span', { className: 'evb-note' }, c.note, ...(c.cost ? [el('em', {}, ` 대신 ${c.cost}`)] : []))] : []),
        ...(!c.chips.length && !c.block ? [] : [el('span', { className: 'evb-chips' }, ...(c.block ? [el('span', { className: 'chip lock' }, c.block)] : []), ...c.chips.map((x) => rewardChip(x.t, x.c)))])));
    if (c.tip) hoverTip(card, c.tip);
    card.addEventListener('click', () => {
      if (go.dataset.done) return;
      if (c.act) { c.act(); return; }
      pick = i;
      cards.forEach((x, j) => { x.classList.toggle('picked', j === i); x.setAttribute('aria-pressed', String(j === i)); });
      go.disabled = false;
    });
    return card;
  });
  go.onclick = (e: MouseEvent) => { e.stopPropagation(); if (pick < 0 || go.dataset.done) return; go.dataset.done = '1'; go.disabled = true; o.onGo(pick); };
  const side = el('div', { className: 'evb-side' },
    el('div', { className: 'evb-head' }, el('h1', {}, $('village-title').textContent ?? '')),
    ...(o.cards
      ? [...(o.leadNode ? [o.leadNode] : o.lead ? [el('p', { className: 'evb-lead' }, o.lead)] : []), el('div', { className: 'evb-cards' }, ...cards), el('div', { className: 'evb-confirm' }, go)]
      : [o.resultNode ?? resultView(looseResult(o.result ?? ''), o.resultHead ?? '결과')]));
  $('village-text').textContent = '';
  $('leave').textContent = o.leave ?? (o.cards ? '떠나기' : '계속');
  $('village-hire').replaceChildren(picture, side);
}
/** One gained or lost thing as a row: a picture, what it is, and its sign (blue for good, orange for bad: 색약에도 구분되게 기호도 함께). */
function gainRow(g: Gain): HTMLElement {
  const nothing = g.k === 'none' && /없음|(^|\s)0명/.test(g.what);
  const looseBad = g.k === 'none' && !nothing && (/사망|잃|−\d|-\d|도망|불운/.test(g.what) || (/부상/.test(g.what) && !/회복/.test(g.what)));
  const looseGood = g.k === 'none' && !nothing && !looseBad && /\+\d|합류|회복|획득/.test(g.what);
  const bad = looseBad || (g.k === 'gold' && g.n < 0) || g.k === 'hurt' || (g.k === 'trait' && !TRAITS[g.trait].good);
  const ic = el('span', { className: 'evr-ic' });
  const pic = (src: string) => { ic.style.backgroundImage = `url('${src}')`; };
  const ui = (n: string) => pic(`${import.meta.env.BASE_URL}assets/ui/${n}.webp`);
  let name = gainText(g), sub = '', big = '';
  switch (g.k) {
    case 'gold': ui('i-coins'); name = '금화'; big = `${g.n >= 0 ? '+' : '−'}${Math.abs(g.n)}`; break;
    case 'relic': pic(`${import.meta.env.BASE_URL}assets/relics/${g.id}.webp`); ic.classList.add('relic'); name = RELICS[g.id].name; sub = RELICS[g.id].note; big = '유물'; break;
    case 'recruit': pic(portrait(g.kind, UNITS[g.kind].tier ?? 1)); ic.classList.add('face'); name = UNITS[g.kind].name; sub = '부대에 합류'; big = '+1'; break;
    case 'hurt': pic(portrait(g.kind, UNITS[g.kind].tier ?? 1)); ic.classList.add('face', 'hurt'); name = UNITS[g.kind].name; sub = `부상 · ${g.what}`; big = '부상'; break;
    case 'trait': pic(portrait(g.kind, UNITS[g.kind].tier ?? 1)); ic.classList.add('face'); name = UNITS[g.kind].name; sub = TRAITS[g.trait].note; break;
    case 'xp1': pic(portrait(g.kind, UNITS[g.kind].tier ?? 1)); ic.classList.add('face'); name = `${UNITS[g.kind].name} 경험치`; big = `+${g.n}`; break;
    case 'xp': ui('ev-recruit'); name = '병사 모두 경험치'; big = `+${g.n}`; break;
    case 'merit': ui('ev-pray'); name = '장수 출전 기록'; sub = g.ups.replace(/^ · /, ''); big = `+${g.n}`; break;
    case 'heal': ui('ev-pray'); name = '부상자 회복'; big = `${g.n}명`; break;
    case 'later': ui('ev-take'); name = '이 선택은 뒷날 다시 돌아옵니다'; break;
    case 'none': { // an older meeting's line: guess its picture and sign from the words
      const t = g.what;
      ui(/경험치/.test(t) ? 'ev-recruit' : /합류|모집/.test(t) ? 'ev-recruit' : /회복|기도|출전|공훈/.test(t) ? 'ev-pray' : /유물/.test(t) ? 'ev-take' : /식량|보급/.test(t) ? 'ev-food' : 'ev-take');
      const m = t.match(/^(.*?)\s*([+\-−]\d+%?|[1-9]\d*명)(?:\s*\(([^)]*)\))?(\s*회복)?$/); if (m) { name = m[1] + (m[4] ?? ''); big = m[2].replace('-', '−'); if (m[3]) sub = m[3]; }
      break;
    }
  }
  const row = el('div', { className: `evr-row g-${g.k}${bad ? ' bad' : g.k === 'later' || (g.k === 'none' && !looseGood) ? ' plain' : ' good'}` }, ic,
    el('span', { className: 'evr-txt' }, el('b', {}, name), ...(sub ? [el('small', {}, sub)] : [])),
    ...(g.k === 'trait' ? [el('span', { className: `trait ${traitClass(g.trait)}` }, TRAITS[g.trait].name)] : big ? [el('span', { className: 'evr-big' }, big)] : []));
  if (g.k === 'relic') hoverTip(row, () => [RELICS[g.id].note]);
  return row;
}
/** 동전 던지기: a coin tossed up, spinning, landing 앞면 (성공) or 뒷면 (실패); the chance written beside it. */
function rollStamp(roll: { p: number; won: boolean }): HTMLElement {
  return el('div', { className: `evr-roll ${roll.won ? 'won' : 'lost'}` },
    el('div', { className: 'evr-coin' }, el('div', { className: 'coin' }, el('i', { className: 'face head' }), el('i', { className: 'face tail' }))),
    el('div', { className: 'evr-coin-say' }, el('small', {}, `성공 확률 ${Math.round(roll.p * 100)}%`), el('b', {}, roll.won ? '앞면 — 성공' : '뒷면 — 실패')));
}
/** The story page's reading column (슬더스식): which scene of how many, what the last choice came to, then the scene's own words. */
function storyNarr(p: Place, text: string): HTMLElement {
  const last = p.scene ? p.storyLast : undefined; // what the scene before came to: one line and what it gave
  const prev = last ? [el('div', { className: 'evn-prev' },
    el('p', {}, ...(last.roll ? [el('b', { className: last.roll.won ? 'won' : 'lost' }, last.roll.won ? '성공' : '실패')] : []), last.line),
    ...(last.gains.length ? [el('div', { className: 'evr small' }, el('div', { className: 'evr-rows' }, ...last.gains.map(gainRow)))] : []))] : [];
  return el('div', { className: 'evn' }, ...prev, el('p', { className: 'evn-now' }, text));
}
/** 뒷이야기: a card over the screen telling what an earlier choice came to; click or wait to close. */
function echoPop(list: { line: string; gains: Gain[] }[]) {
  document.getElementById('evr-echo')?.remove();
  const pop = el('div', { id: 'evr-echo', className: 'evr-echo' }, ...list.map((e) => resultView({ head: '지난 선택이 돌아왔다', line: e.line, gains: e.gains }, '📜 뒷이야기')),
    el('small', { className: 'evr-close' }, '클릭하여 닫기'));
  pop.onclick = () => pop.remove();
  document.body.append(pop);
  setTimeout(() => pop.remove(), 9000);
}
/** The whole result: stamp, one line of what happened, then each gain as a row (rows come in one by one). */
function resultView(r: StoryLast, head = '결과', small = false): HTMLElement {
  const rows = r.gains.map(gainRow);
  rows.forEach((x, i) => x.style.setProperty('--d', `${(r.roll ? 1.3 : 0.15) + i * 0.12}s`));
  return el('div', { className: `evr${small ? ' small' : ''}` },
    el('div', { className: 'evr-top' }, el('small', {}, head), ...(r.head ? [el('b', {}, r.head)] : [])),
    ...(r.roll ? [rollStamp(r.roll)] : []),
    ...(r.line ? [el('p', { className: 'evr-line' }, r.line)] : []),
    ...(rows.length ? [el('div', { className: 'evr-rows' }, ...rows)] : []));
}
/** An older meeting's plain result text, split into rows the same way (금 +N, 유물, 합류, 부상 ...). */
function looseResult(text: string): StoryLast {
  const m = text.match(/^([^.·]{1,24})\. (.+)$/s); // "고른 것. 일어난 일 · 금 +40 · ..."
  const head = m ? m[1] : ''; const parts = (m ? m[2] : text).split(' · ').map((x) => x.trim()).filter(Boolean);
  let lead = head;
  if (!lead && parts.length > 1 && parts[0].length <= 16 && !/\d/.test(parts[0])) lead = parts.shift()!;
  const gains: Gain[] = []; const words: string[] = [];
  for (const t of parts) {
    const gold = t.match(/^금\s*([+\-−])\s*(\d+)$/);
    if (gold) gains.push({ k: 'gold', n: (gold[1] === '+' ? 1 : -1) * Number(gold[2]) });
    else if (/[+\-−]\d|\d+명|합류|부상|획득|회복|기질|공훈/.test(t)) gains.push({ k: 'none', what: t });
    else words.push(t);
  }
  return { head: lead, line: words.join(' '), gains };
}
/** 이야기 이벤트: the scene's choices as cards (locked ones show why, gambles their odds); a choice may go on to the next
 *  scene, end the meeting, or turn it into a fight whose prize is paid when won. */
function storyStop(p: Place, said: string) {
  const sc = sceneOf(p);
  const camp = p.type === 'camp';
  const ev = camp ? { name: p.title ?? '야영지', head: '휴식', line: '불가에 모여 숨을 고른다', text: '다음 여정을 준비할 시간입니다.' } : p.event === 'merchant' ? { ...EVENTS.merchant, name: '떠돌이 상인', head: '행상' } : p.event === 'ruins' ? { ...EVENTS.ruins, name: p.title ?? '버려진 진지', head: '수색' } : EVENTS[p.event!];
  const realmName = REALMS[realmOf(army.route)].name;
  const gone = p.event === 'sellswords' && (p.stock <= 0 || !sc) && !army.contract?.length; // the company walked off: the empty camp
  const art = camp ? `assets/${realmArt('camp-night')}.webp` : p.event === 'merchant' ? `assets/${realmArt('trader-stall')}.webp` : p.event === 'ruins' ? 'assets/ui/ev-ruins.webp' : `assets/ui/ev-${gone ? 'sellswordsGone' : p.event}.webp`;
  const done = p.stock <= 0 || !sc;
  $('village-title').textContent = ev.name;
  const offers = storyOffers(army, p);
  const cards: BookCard[] | null = done ? null : offers.map(({ c }) => {
    const block = practiceStage && (c.win.fight || c.lose?.fight) ? '훈련에서는 전투로 이어지는 선택 불가' : storyBlock(army, c, p); // 훈련: an event stays an event
    const devOpen = !!army.developerMode && !!c.need && !c.need.ok(army); // shown open, marked so the tester knows
    const title = typeof c.title === 'string' ? c.title : c.title(army, p);
    const chips = [...c.chips(army, p)];
    const volunteer = c.duel && duelist(army);
    const kind = c.recruitKind?.(army);
    const trainee = c.campTarget?.(army);
    const tag = trainee ? `${squadOf(trainee) ? squadOf(trainee) + '부대' : '예비대'}${trainee.name ? ' · ' + UNITS[trainee.kind].name : ''}`
      : volunteer ? `대련 · ${soldierLabel(volunteer)} (경험치 ${xpText(volunteer.xp)})`
      : c.need?.ok(army) ? `${c.need.label} · 해금` : undefined;
    if (c.odds && !chips.some((x) => /%/.test(x.t))) chips.unshift({ t: `성공 ${Math.round(c.odds(army, p) * 100)}%`, c: 'f' });
    if (devOpen) chips.unshift({ t: `개발자: ${c.need!.label} 무시`, c: 'n' });
    // A locked duel has no roll. Keep its reason readable even with long unit names.
    if (block && c.duel) chips.length = 0;
    if (trainee) return {
      art: `<img class="loot-face" src="${portrait(trainee.kind, UNITS[trainee.kind].tier ?? 1, UNITS[trainee.kind].mounted ? 2.4 : 3)}" alt="">`,
      title, tag, chips, block, tip: () => [`${rosterLabel(army, trainee)} · 전투 ${trainee.history?.battles ?? 0}회 · 처치 ${trainee.history?.kills ?? 0}명`, kindTip(trainee.kind)],
    };
    const relicArt = c.art?.(army, p);
    return { ...(relicArt ? { art: RELIC_ART[relicArt] } : { ic: c.ic }), title, tag, chips, block, tip: kind ? () => [kindTip(kind)] : undefined };
  });
  const text = sc && !done ? (typeof sc.text === 'string' ? sc.text : sc.text(army, p)) : ev.text;
  bookStop({ art, kicker: `${realmName} · ${ev.head ?? ev.name}`, line: (!done && sc?.line) || ev.line || ev.name, text: done ? text : '',
    lead: '', leadNode: done ? undefined : !hurtCount() ? storyNarr(p, text) : el('div', {}, storyNarr(p, text), el('small', { className: 'evb-rest' }, camp ? `✚ 부상자마다 ${campHealPct(army)}% 회복` : meetingRestText())),
    resultNode: done && p.storyLast ? resultView(p.storyLast) : undefined, go: '결정', cards,
    onGo: (i) => {
      const had = army.relics.length;
      const r = storyChoose(army, p, offers[i].index);
      if (!practiceStage && !army.developerMode) for (const x of army.relics.slice(had)) noteRelic(localStorage, x); // the codex learns each new relic
      historyAction(army, r.say);
      if (r.fight) { storyToFight(army, p); keep(); toast(r.say); showSetup(true); return; }
      keep();
      // 장면 전환: the page dims and slides away, the next scene turns in (a plain fade when motion is reduced)
      const book = $('village-hire');
      book.classList.add('evb-turn-out');
      setTimeout(() => { showStop(p, r.say); const nb = $('village-hire'); nb.classList.remove('evb-turn-out'); nb.classList.add(r.next ? 'evb-turn-in' : 'evb-end-in'); setTimeout(() => nb.classList.remove('evb-turn-in', 'evb-end-in'), 700); }, 320);
    }, resultHead: '결과', result: said || p.storyNote || '이곳에서 할 수 있는 일은 모두 끝났습니다.' });
}
const tierName = (t: number) => t === 4 ? '보스 전리품' : t === 3 ? '전설' : t === 2 ? '희귀' : '일반';
function relicStop(p: Place, said: string) {
  const ware = wares(army, p);
  keep();
  stopPurse();
  const pick = (i: 0 | 1) => { const had = army.relics.length; const r = meet(army, p, i); historyAction(army, r); if (!practiceStage && !army.developerMode && army.relics.length > had) noteRelic(localStorage, army.relics[had]); keep(); showStop(p, r); };
  const relicCardOf = (r: RelicId, price?: number): BookCard => {
    const d = RELICS[r];
    return { art: RELIC_ART[r], title: d.name, tag: `${tierName(d.tier)}${price === undefined ? '' : ` · 금 ${price}`}`, note: d.note, cost: d.cost, chips: [] };
  };
  const done = p.stock <= 0;
  if (p.event === 'merchant') {
    $('village-title').textContent = '떠돌이 상인';
    bookStop({ art: `assets/${realmArt('trader-stall')}.webp`, kicker: `${REALMS[realmOf(army.route)].name} · 행상`, line: '노점에 귀한 물건이 놓여 있다', text: '먼 길을 오셨군. 쓸 만한 물건을 골라 보시오.',
      lead: '하나만 구매' + (hurtCount() ? ` · ✚ 부상자 ${MEETING.heal}명 회복` : ''), go: '구매',
      cards: done ? null : ware.map((r, i) => ({ ...relicCardOf(r, priceFor(army, r)), block: canChoose(army, p, i as 0 | 1) ? null : '금이 모자랍니다' })),
      onGo: (i) => pick(i as 0 | 1), resultHead: '거래 끝', result: said || '상인은 남은 물건을 정리하고 다음 여정을 떠날 준비를 합니다.' });
  } else {
    $('village-title').textContent = p.title ?? '버려진 진지';
    const r = ware[0];
    bookStop({ art: 'assets/ui/ev-ruins.webp', kicker: `${REALMS[realmOf(army.route)].name} · 수색`, line: '무너진 성벽 안에 물건이 남아 있다', text: '쓸 만한 것을 챙기거나, 남은 물자를 팔아 넘길 수 있다.',
      lead: hurtCount() ? meetingRestText() : '', go: '결정',
      cards: done ? null : [
        r ? { ...relicCardOf(r), title: `유물 챙기기 · ${RELICS[r].name}`, block: canChoose(army, p, 0) ? null : '챙길 수 없습니다' } : { ic: 'relic', title: '유물 챙기기', chips: [{ t: '남은 유물 없음', c: 'n' }], block: '남은 유물 없음' },
        { ic: 'sack', title: '보급품 처분', chips: [{ t: `금 +${RELIC_DROP.ruinsGold}`, c: 'g' }], block: canChoose(army, p, 1) ? null : '처분할 수 없습니다' }],
      onGo: (i) => pick(i as 0 | 1), resultHead: '수색 끝', result: said || '남은 유물과 보급품은 이미 챙겼다.' });
  }
}
function ruinsScene() {
  return el('div', { className: 'event-scene event-art', 'aria-hidden': 'true' },
    el('img', { className: 'event-illustration', src: `${import.meta.env.BASE_URL}assets/ui/scene-outpost.webp`, alt: '', decoding: 'async' }));
}

// ---------- the army roster, promotions; before a battle or from the map ----------
let beforeBattle = false;
function showSetup(battleNext: boolean) {
  fighting = false;
  picked = null;
  beforeBattle = battleNext;
  rosterScroll.clear(); delete $('squads').dataset.squad;
  scoutWave = -1; scoutThreat = ''; markCounters = false;
  // The roster hides the battle canvas; construct the battlefield only when combat actually starts.
  show('setup');
  renderSetup();
}
$('back').onclick = () => {
  if (practiceStage === 'roster') {
    if (!escapeRosterReady()) return;
    practiceStage = 'battle';
    practiceMap();
    return;
  }
  const from = setupFrom; setupFrom = null;
  if (!beforeBattle && from === 'spoils' && spoilsDue()) return showSpoils();
  if (!beforeBattle && from && from !== 'spoils') return from.type === 'village' ? showVillage(from) : showStop(from);
  if (unchoose(army.route)) keep('map'); showMap();
};

// ---------- the promotion tree, one origin at a time ----------
let treeOrigin: keyof typeof ORIGINS = 'coast';
$('tree-btn').onclick = () => {
  treeFromTitle = false; treeBack = null; treeScope = 'roster';
  const k = picked && 'kind' in picked ? picked.kind : army.soldiers[0]?.kind;
  if (k && UNITS[k].origin) treeOrigin = UNITS[k].origin!;
  show('tree');
  renderTree();
};
const backToRoster = () => { show('setup'); renderSetup(); }; // preserve beforeBattle
$('tree-close').onclick = () => { const back = treeBack; treeBack = null; if (back) return back(); if (treeFromTitle) show('title'); else backToRoster(); };
/** Tabs of the run's tree screen. Roster: the peoples of the soldiers on hand (a played foe people too). Village: the run's five peoples and the chapter's houses, beside those on hand. */
let treeScope: 'roster' | 'village' = 'roster';
function treeTabOrigins(): Origin[] {
  const own = new Set(army.soldiers.map((s) => UNITS[s.kind].origin).filter((o): o is Origin => !!o && o in ORIGINS));
  const order = [...new Set([...peoplesOf(army), ...codexOriginOrder(), ...own])];
  const pool = treeScope === 'roster' ? own : new Set([...peoplesOf(army), ...realmsForChapter(army.route.chapter).map(houseOf), ...own]);
  const out = order.filter((o) => pool.has(o));
  return out.length ? out : peoplesOf(army);
}
function renderTree() {
  const tabs = treeTabOrigins();
  if (!tabs.includes(treeOrigin)) treeOrigin = tabs[0];
  $('tree-tabs').replaceChildren(...originTabs(renderTree, tabs));
  $('tree-body').replaceChildren(treeOf(treeOrigin));
  codexWatermark(treeOrigin, 'tree-body');
  fitCodexTree(); requestAnimationFrame(fitCodexTree); // at once (no frame drawn at the wrong size), and again once shown
}
const originTabs = (redo: () => void, list: Origin[] = codexOriginOrder()) => list.map((o) =>
  el('button', { className: o === treeOrigin ? 'on' : '', onclick: () => { treeOrigin = o; redo(); } }, crest(o, 'tab-crest'), ORIGINS[o].name));
/** One origin's promotion tree. From the title (the codex) a tap tells what a kind does; in a run it picks that kind in the roster. */
/** bare (도감): the name and tier alone on the cards, what each does is in its popup. */
function treeOf(origin: keyof typeof ORIGINS, bare = false): HTMLElement {
  const node = (k: UnitKind, from?: UnitKind): HTMLElement => {
    const st = UNITS[k], mine = treeFromTitle ? [] : army.soldiers.filter((s) => s.kind === k);
    const sources = !treeFromTitle && from ? army.soldiers.filter((s) => s.kind === from) : [];
    const cost = from ? promoteCost(from, k) : 0;
    const eligible = sources.filter((s) => s.xp >= cost).sort((a, b) => b.xp - a.xp);
    const ready = mine.some((s) => promotions(s).length);
    const locked = !treeFromTitle && !mine.length && sources.length > 0 && !eligible.length;
    const card = el('button', {
      className: `tnode t${st.tier}${mine.length || treeFromTitle ? ' own' : ''}${ready ? ' ready' : ''}${locked ? ' xp-locked' : ''}${eligible.length ? ' branch-ready' : ''}${!mine.length && !treeFromTitle && !eligible.length ? ' dim' : ''}`,
      onclick: () => { // like the codex: what the kind does; in a run, with what can be done with it beneath
        if (treeFromTitle) return unitCard(k);
        const actions = [
          ...(mine.length ? [el('button', { className: 'primary', type: 'button', onclick: () => { picked = { kind: k, count: mine.length }; backToRoster(); } }, `편성에서 보기 ×${mine.length}`)] : []),
          ...(eligible[0] ? [el('button', { className: 'primary', type: 'button', onclick: () => openPromotion(eligible[0]) }, `${UNITS[from!].name.replace(/^\S+ /, '')}에서 승급 (${eligible.length}명 가능)`)] : []),
        ];
        unitCard(k, 1, undefined, portrait(k), $('tree'), undefined, undefined, actions);
      }
    },
      el('img', { src: portrait(k), alt: '' }),
      el('b', {}, isFoeOrigin(st.origin) ? st.name : st.name.replace(/^\S+ /, '')), // a played foe kind's name has no people word in front to drop ('방패 망자')
      el('small', {}, bare ? `${st.tier}티어` : `${st.tier}티어 · ${finalKind(k) ? '완성 ★' : st.ranged ? '원거리' : '근접'}`),
      ...(mine.length ? [el('i', {}, `×${mine.length}`)] : []),
      ...(locked ? [el('em', { className: 'xp-locked-label' }, `경험치 ${Math.max(0, ...sources.map((s) => s.xp))}/${cost}`)] : []),
      ...(finalKind(k) && !bare ? [el('em', { className: 'fast' }, `승급 ${MASTERY.fastXp}`)] : []));
    if (!bare) card.title = locked ? `${UNITS[from!].name} 경험치 부족: ${Math.max(0, ...sources.map((s) => s.xp))}/${cost}` : st.note;
    const kids = PROMOTIONS[k] ?? [];
    return el('div', { className: 'br' }, card, ...(kids.length ? [el('div', { className: 'kids' }, ...kids.map((child) => node(child, k)))] : []));
  };
  return node(ORIGINS[origin].recruit);
}

let picked: Pick | null = null;
// Individual equipment: one shared item per soldier; effects are personal only.
const equipmentOverlay = el('div', { className: 'promotion-overlay equipment-overlay', hidden: true, role: 'dialog', ariaModal: 'true', ariaLabel: '병사 장비' });
document.body.append(equipmentOverlay);
function openEquipmentShop(v: Place) {
 const render = () => {
  const wares = v.equipmentWares ?? [];
  const list = el('div', { className: 'equipment-list' });
  if (!wares.length) list.append(el('p', { className: 'sub' }, '품절'));
  for (const id of wares) {
   const item = EQUIPMENT[id];
   list.append(el('button', { type: 'button', className: 'equipment-item', style: `--art: ${equipArt(id)}`, onclick: () => {
    if (!buyEquipment(army, id)) { toast(army.gold < item.price ? '금화가 부족합니다.' : '이 장비는 이 마을에서 구매할 수 없습니다.'); return; }
    if (!practiceStage && !army.developerMode) noteEquipment(localStorage, id); keep('here'); stopPurse();
    render();
   } }, el('span', { className: 'tier tier-' + item.tier }, EQUIPMENT_TIER_NAME[item.tier] + ' · 금 ' + item.price), el('b', {}, item.name), el('small', {}, item.note), el('small', {}, '구매하면 공용 장비 보관함에 추가')));
  }
  const close = el('button', { className: 'plate-btn', type: 'button', onclick: () => { equipmentOverlay.hidden = true; } }, '닫기');
  equipmentOverlay.replaceChildren(el('div', { className: 'equipment-dialog' }, el('h2', {}, '마을 장비 상점'), el('p', { className: 'sub' }, `보유 금화 ${goldText(army)}`), list, el('div', { className: 'equipment-actions' }, close)));
 };
 render(); equipmentOverlay.hidden = false;
}
/** The army's gear: a small popup left of the 장비 button with the icons of what it owns.
 *  Tap an icon to choose who wears it; tap a wearer to take it off. */
function openEquipment() {
 const btn = $('equip-btn');
 const old = document.querySelector('.gear-pop');
 if (old) { old.remove(); return; }
 const pop = el('div', { className: 'gear-pop', role: 'dialog', ariaLabel: '장비' });
 let open: EquipmentId | null = null, picking = false; // a tapped icon first tells what it is; 착용 then lists who can wear it
 const place = () => {
  const r = btn.getBoundingClientRect(), p = pop.getBoundingClientRect();
  const vh = document.documentElement.clientHeight || window.innerHeight;
  pop.style.left = `${Math.max(6, r.left - p.width - 8)}px`;
  pop.style.top = `${Math.max(6, Math.min(vh - p.height - 6, r.top + r.height / 2 - p.height / 2))}px`;
 };
 const render = () => {
  const stock = army.equipmentInventory ?? {};
  const worn = (id: EquipmentId) => [...army.soldiers,...army.heroes].filter((x) => x.equipment === id).length;
  if (!open) {
   const owned = EQUIPMENT_LIST.filter((id) => (stock[id] ?? 0) + worn(id) > 0);
   const grid = el('div', { className: 'gear-grid' });
   for (const id of owned) {
    const item = EQUIPMENT[id], on = worn(id), all = on + (stock[id] ?? 0);
    const ic = el('span', { className: 'equipment-icon', ariaHidden: 'true' });
    ic.style.backgroundImage = equipArt(id);
    grid.append(el('button', { type: 'button', className: `gear-tile tier-${item.tier}`, title: item.name, ariaLabel: item.name, onclick: () => { open = id; picking = false; render(); } },
     ic, ...(all > 1 ? [el('small', { className: 'gear-n' }, `×${all}`)] : []), ...(on ? [el('em', { className: 'gear-on' }, '착용중')] : [])));
   }
   pop.replaceChildren(el('h4', {}, '장비'), owned.length ? grid : el('p', { className: 'gear-empty' }, '보유 장비 없음'));
  } else if (!picking) {
   const id = open, item = EQUIPMENT[id], on = worn(id), left = stock[id] ?? 0;
   const ic = el('span', { className: `equipment-icon tier-${item.tier}`, ariaHidden: 'true' });
   ic.style.backgroundImage = equipArt(id);
   pop.replaceChildren(el('h4', {}, el('button', { type: 'button', className: 'gear-back', ariaLabel: '뒤로', onclick: () => { open = null; render(); } }, '‹'), item.name),
    el('div', { className: 'gear-info' },
     el('div', { className: 'gear-info-head' }, ic, el('span', {}, el('b', { className: `tier-${item.tier}` }, EQUIPMENT_TIER_NAME[item.tier]), el('small', {}, `남음 ${left}${on ? ` · 착용 ${on}` : ''}`))),
     gearChips(id),
     el('div', { className: 'gear-acts' },
      el('button', { type: 'button', className: 'plate-btn primary gear-wear', onclick: () => { picking = true; render(); } }, on && !left ? '착용 병사 바꾸기' : '착용'),
      ...(left && atVillage() ? [el('button', { type: 'button', className: 'plate-btn gear-sell', onclick: () => {
       if (!sellEquipment(army, id)) { sfx.ui('error'); return; }
       sfx.ui('ok'); toast(`${item.name}을(를) 팔았다 · 금 +${sellPrice(id)}`); if (!(army.equipmentInventory?.[id]) && !worn(id)) open = null; keep(); renderSetup(); render();
      } }, `팔기 · 금 +${sellPrice(id)}`)] : []))));
  } else {
   const id = open, item = EQUIPMENT[id];
   const list = el('div', { className: 'gear-wearers' });
   if (!army.soldiers.length && !army.heroes.length) list.append(el('p', { className: 'gear-empty' }, '병사 없음'));
   const fitting = army.soldiers.filter((x) => canWear(x.kind, id) && gearSlot(x)); // 장비 칸: GEAR_TIER and up, 숙련
   if ((army.soldiers.length || army.heroes.length) && !fitting.length) list.append(el('p', { className: 'gear-empty' }, gearRequirement(id)));
   for (const x of fitting) {
    const on = x.equipment === id, other = x.equipment && !on ? EQUIPMENT[x.equipment].name : '';
    list.append(el('button', { type: 'button', className: 'gear-wearer' + (on ? ' selected' : ''), onclick: () => {
     if (on) unequipEquipment(army, x.id);
     else if (!equipEquipment(army, x.id, id)) { sfx.ui('error'); toast('남은 것이 없다. 다른 병사에게서 먼저 벗긴다.'); return; }
     keep(); renderSetup(); render();
    } }, el('img', { src: portrait(x.kind, 0, UNITS[x.kind].mounted ? 2.4 : 3.3), alt: '' }),
     el('span', {}, el('b', {}, soldierLabel(x)), el('small', {}, on ? '착용중' : other ? `${other} 착용` : (x.squad ? `${x.squad}부대` : '대기')))));
   }
   pop.replaceChildren(el('h4', {}, el('button', { type: 'button', className: 'gear-back', ariaLabel: '뒤로', onclick: () => { picking = false; render(); } }, '‹'), item.name,
    el('small', {}, `남음 ${stock[id] ?? 0}`)), list);
  }
  place();
 };
 document.body.append(pop);
 render();
 closeOnOutside(pop, btn, '#equip-btn');
}
equipmentOverlay.addEventListener('click', (e) => { if (e.target === equipmentOverlay) equipmentOverlay.hidden = true; });
let scoutWave = -1, scoutThreat = '', markCounters = false;
const rosterScroll = new Map<number, number>();
let squadTab = 1; // the 부대 open in the roster
addEventListener('keydown', (e) => { // 1, 2, 3: that 부대's tab, while the roster is open
  if ($('setup').hidden || e.ctrlKey || e.altKey || e.metaKey || (e.target as HTMLElement)?.closest?.('input, textarea')) return;
  const q = Number(e.key);
  if (!Number.isInteger(q) || q < 1 || q > SQUADS || q === squadTab || document.querySelector('.game-confirm-overlay, .promotion-overlay:not([hidden])')) return;
  squadTab = q; sfx.ui('tab'); renderSetup();
});
// ---------- a proper promotion ceremony: choose a branch, compare it, then confirm ----------
let onPromotionClose: (() => void) | undefined;
const promotionOverlay = el('div', { className: 'promotion-overlay', hidden: true, role: 'dialog', ariaModal: 'true', ariaLabel: '병종 승급' });
document.body.append(promotionOverlay);
function closePromotion() {
  promotionOverlay.hidden = true; promotionOverlay.replaceChildren();
  const back = onPromotionClose; onPromotionClose = undefined; back?.();
  if (practiceStage === 'roster') escapeRosterHint();
}
promotionOverlay.addEventListener('click', (e) => { if (e.target === promotionOverlay) closePromotion(); });
// 승급 화면: one card per choice, the figure big, its stats as bars against the current kind, what it does, and below
// the line it leads on to. A tap picks a card, a tap on the picked card promotes; Esc or the backdrop closes it.
const PROMO_STATS: [string, 'hp' | 'dmg' | 'cooldown' | 'def' | 'eva' | 'speed' | 'range', 1 | -1][] = [
  ['체력', 'hp', 1], ['공격력', 'dmg', 1], ['공격 간격', 'cooldown', -1], ['방어력', 'def', 1], ['회피', 'eva', 1], ['이동 속도', 'speed', 1], ['사거리', 'range', 1],
];
const statTop = (k: typeof PROMO_STATS[number][1]) => Math.max(...(Object.values(UNITS).map((u) => u[k] ?? 0)));
function openPromotion(soldier: Soldier, after?: () => void) {
  const ready = promotions(soldier);
  if (!ready.length) return;
  onPromotionClose = after;
  const options = PROMOTIONS[soldier.kind] ?? ready; // the branches not yet within reach are shown too, locked
  let target = ready[0];
  const current = UNITS[soldier.kind];
  const fmt = (n: number) => Number.isInteger(n) ? String(n) : n.toFixed(1);
  const delta = (k: typeof PROMO_STATS[number][1], good: number, to: UnitKind) => {
    const d = (UNITS[to][k] ?? 0) - (current[k] ?? 0);
    return el('small', { className: Math.abs(d) < 1e-9 ? 'same' : d * good > 0 ? 'up' : 'down' }, Math.abs(d) < 1e-9 ? '—' : `${d > 0 ? '+' : ''}${fmt(d)}`);
  };
  const bar = (k: UnitKind, [name, key, good]: typeof PROMO_STATS[number]) => {
    const v = UNITS[k][key] ?? 0, top = statTop(key);
    const w = Math.max(0, Math.min(1, good > 0 ? v / top : 1 - v / (top * 1.1)));
    const fill = el('i', {}); fill.style.width = `${Math.round(w * 100)}%`;
    return el('div', { className: 'promo2-stat' }, el('span', {}, name), el('i', { className: 'promo2-bar' }, fill), el('span', { className: 'promo2-val' }, el('b', {}, fmt(v)), ' ', delta(key, good, k)));
  };
  /** The kinds a choice leads to, two steps on, as small figures: 창병 → 장창병 → … */
  const lineOf = (k: UnitKind): HTMLElement => {
    const next = PROMOTIONS[k] ?? [];
    if (!next.length) return el('div', { className: 'promo2-line end' }, el('small', {}, '최종 병종'));
    const chip = (t: UnitKind) => el('span', { className: 'promo2-chip' }, el('img', { src: portrait(t, 0, UNITS[t].mounted ? 2.4 : 3.3), alt: '' }), UNITS[t].name);
    return el('div', { className: 'promo2-line' }, el('small', {}, '승급 계통'),
      ...next.map((t) => el('div', { className: 'promo2-branch' }, chip(t), ...((PROMOTIONS[t] ?? []).length ? [el('em', {}, '→'), ...PROMOTIONS[t]!.map(chip)] : []))));
  };
  const promoteTo = (to: UnitKind) => {
    if (!promotions(soldier).includes(to)) return closePromotion();
    const gear = soldier.equipment; if (promote(soldier, to, army) && gear) toast(`${EQUIPMENT[gear].name}: 입을 수 없는 병종이 되어 보관함으로`);
    closePromotion(); sfx.learned();
    if (after) { keep('map'); return; }
    keep(); picked = { kind: to, soldier: soldier.id }; renderSetup(); if (practiceStage === 'roster') escapeRosterHint();
  };
  const render = () => {
    const cards = options.map((k) => {
      const u = UNITS[k], on = k === target, locked = !ready.includes(k), cost = costOf(soldier, k);
      const tags = [u.mounted ? '기병' : '', u.ranged ? '원거리' : '근접', u.antiCharge ? '돌격 저지' : '', u.charge ? '돌격' : '', u.shield !== undefined && u.shield < 1 ? '방패' : ''].filter(Boolean);
      const pick = () => { if (target === k) { if (!locked) promoteTo(k); } else { target = k; sfx.ui('tab'); render(); } };
      // a div, not a button: the 특수 기술 chips inside are buttons of their own (a mouse over one shows what it does)
      const card = el('div', { role: 'button', tabIndex: 0, className: `promo2-card${on ? ' selected' : ''}${u.ranged ? ' ranged' : ''}${locked ? ' locked' : ''}`, 'aria-pressed': String(on),
        onclick: pick, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } } },
        el('div', { className: 'promo2-figure' }, el('img', { src: portrait(k, 0, u.mounted ? 2.4 : 3.3, 0, 512), alt: '' }),
          el('div', { className: 'promo2-name' }, el('b', {}, u.name), el('small', {}, tags.join(' · '))),
          el('span', { className: 'promo2-flag' }, locked ? `경험치 부족 ${xpText(soldier.xp)} / ${cost}` : on ? '한 번 더 누르면 승급' : `경험치 ${cost}`)),
        el('div', { className: 'promo2-stats' }, ...PROMO_STATS.map((s) => bar(k, s))),
        ...skillChips(k), // the row kept, so every card's 승급 계통 starts level
        docPreview(soldier, k), lineOf(k));
      return card;
    });
    const body = el('div', { className: 'promotion-dialog promo2' },
      el('header', { className: 'promo-head' }, el('div', { className: 'promo-kicker' }, '전장의 성장 · 병종 승급'), el('h2', {}, '어떤 병사로 성장시킬까요?'),
        el('p', {}, `${current.name} · 경험치 ${xpText(soldier.xp)} · 병종을 고르고 한 번 더 누르면 승급`),
        el('button', { type: 'button', className: 'promo2-close', ariaLabel: '뒤로', onclick: closePromotion }, '← 뒤로')),
      el('div', { className: `promo2-cards n${options.length}` }, ...cards));
    promotionOverlay.replaceChildren(body);
  };
  render();
  promotionOverlay.hidden = false;
  if (practiceStage === 'roster') practiceHint('대장님, 역할을 고르십시오. 좁은 부두 입구에는 돌격을 저지하는 창병이 도움이 됩니다.', 'roster', '.promo2-card.selected:not(.locked)');
}

/** A card tapped twice in quick succession: the first tap picks it (and the roster is redrawn, so not the browser's dblclick),
 *  the second, on the card now picked, does `second` (to the 부대 or back to camp). */
let lastTap = 0;
function twice(on: boolean, first: () => void, second: () => void) {
  const now = performance.now(), again = on && now - lastTap < 450;
  lastTap = again ? 0 : now;
  if (again) second(); else first();
}
/** 교리: the doctrines held that count this soldier, as their little banners in the card's corner. */
const docMark = (x: Soldier) => {
  const ds = squadOf(x) > 0 ? docsNow().map((d) => d.id).filter((d) => DOCTRINES[d].counts(x.kind)) : [];
  if (!ds.length) return [];
  const m = el('span', { className: 'doc-mark', title: `교리: ${ds.map((d) => DOCTRINES[d].name).join(', ')}` });
  m.innerHTML = ds.map((d) => `<i>${DOCTRINE_ART[d]}</i>`).join('');
  return [m];
};
/** On a soldier's card: the picture of what it wears; a click takes it off, back to the shelf. */
const gearMark = (x: Soldier | Hero) => x.equipment ? [tipped(el('button', { type: 'button', className: 'equipment-mark', style: `background-image:${equipArt(x.equipment)}`, ariaLabel: '장비 벗기기', onclick: (e: Event) => {
  e.stopPropagation(); unequipEquipment(army, x.id); $('relic-tip').hidden = true; keep(); renderSetup(); } }), () => [...gearTipBody(x.equipment!).slice(0, 2), el('p', { className: 'tip-price' }, '누르면 벗긴다')])] : [];
/** Local mouse drags preserve the game's real CSS cursor, not the OS drag cursor. */
/** The cards a piece of gear can be dropped on, each with its man: a 전용 piece lights up those who may wear it while it is dragged. */
const gearCards = new Map<HTMLElement, Soldier | Hero>();
const rosterDrag = new RosterDrag(document, (active, kind, value) => {
  if (active) { $('relic-tip').hidden = true; setGameCursor('grab'); }
  for (const [card, x] of gearCards) {
    if (!card.isConnected) { gearCards.delete(card); continue; }
    card.classList.toggle('gear-fits', active && kind === 'gear' && !!gearFit(value as EquipmentId) && canWear(x.kind, value as EquipmentId));
  }
  scheduleCursorUpdate();
});
/** A right click doubled on the spot: the card it moved is gone and its neighbour has slid in under the cursor, so the second one is not meant for him. */
let lastRight = { t: -1e9, x: 0, y: 0 };
function sameRight(e: MouseEvent) {
  const again = e.timeStamp - lastRight.t < 350 && Math.hypot(e.clientX - lastRight.x, e.clientY - lastRight.y) < 12;
  lastRight = { t: e.timeStamp, x: e.clientX, y: e.clientY };
  return again;
}
function unitDrag(card: HTMLElement, key: string) { rosterDrag.source(card,'unit',key); }
/** What this changes in the army's doctrines, or nothing at all. */
function docChange(s: Soldier | undefined, k: UnitKind, q?: number) { const t = previewChange(army, s, k, q, fieldCap()); return t.includes('변화 없음') ? '' : t; }
function docPreview(s: Soldier | undefined, k: UnitKind, q?: number) {
  const change = docChange(s, k, q);
  return change ? el('div', { className: 'doc-preview' }, change) : ''; // no change, no word
}
function unitDrop(zone: HTMLElement, squad: () => number, cap: number) {
  rosterDrag.target(zone,'unit',key => {
    const q = squad(), id = Number(key.slice(2));
    const hero = key[0] === 'h' ? army.heroes.find((h) => h.id === id) : undefined, soldier = key[0] === 's' ? army.soldiers.find((x) => x.id === id) : undefined;
    const who = hero ?? soldier;
    if (!who || (hero ? heroSquadOf(hero) : squadOf(soldier!)) === q) return;
    if (soldier && !squadOf(soldier) && q && mustered(army).length >= cap) {
      sfx.ui('error'); toast('출전 정원 초과'); return;
    }
    who.squad = q; sfx.ui('tab'); keep(); renderSetup(); if (practiceStage === 'roster') escapeRosterHint();
  }, key => {
    const x = key.startsWith('s:') && army.soldiers.find(s => s.id === Number(key.slice(2)));
    if (!x || squadOf(x) === squad()) return '';
    return !squadOf(x) && squad() && mustered(army).length >= cap ? '출전 정원 초과' : docChange(x, x.kind, squad());
  });
}
function reserveDrop(card: HTMLElement, outgoing: Soldier) {
  const reserve = (key: string) => key.startsWith('s:') ? army.soldiers.find(s => s.id === Number(key.slice(2)) && !squadOf(s)) : undefined;
  rosterDrag.target(card, 'unit', key => {
    const incoming = reserve(key);
    if (!incoming || !swapReserve(incoming, outgoing)) return;
    picked = { kind: incoming.kind, soldier: incoming.id };
    sfx.ui('tab'); keep(); renderSetup();
    if (practiceStage === 'roster') escapeRosterHint();
  }, key => {
    const incoming = reserve(key);
    return incoming ? `교환 · ${rosterLabel(army, outgoing)} → ${rosterLabel(army, incoming)}\n${previewChange(army, outgoing, incoming.kind)}` : '';
  }, key => !!reserve(key));
}
function gearDrop(card: HTMLElement, x: Soldier) {
  gearCards.set(card, x);
  rosterDrag.target(card,'gear',value => {
    const id=value as EquipmentId;
    if (!equipEquipment(army, x.id, id)) { sfx.ui('error'); if (!canWear(x.kind, id)) toast(`${EQUIPMENT_FIT_NAME[gearFit(id)!]} 전용 장비다`); else if (!gearSlot(x)) toast(`${GEAR_TIER}티어 이상 또는 숙련★ 병사만 착용 가능`); return; }
    sfx.ui('ok'); picked = { kind: x.kind, soldier: x.id }; keep(); renderSetup();
  });
}
/** 장비 선반: named rows while they fit; once they would scroll (a phone, a small window, a big stock) an icon grid, so every piece is in reach to drag. */
function fitGearShelf(list: HTMLElement) {
  requestAnimationFrame(() => {
    const shelf = list.closest<HTMLElement>('.gear-shelf'); if (!shelf || !list.isConnected) return;
    shelf.classList.remove('compact');
    if (list.scrollHeight > list.clientHeight + 2) shelf.classList.add('compact');
  });
}
addEventListener('resize', () => { const l = document.querySelector<HTMLElement>('#setup .gear-shelf-list'); if (l) fitGearShelf(l); });
/** The shelf of equipment at the roster's side: each piece kept, with its picture and name; dragged onto a soldier it is worn. */
function renderGearShelf() {
  $('gear-shelf').hidden = !guideOpen(army, 'gear'); // 입문 해금
  const stock = army.equipmentInventory ?? {};
  const owned = EQUIPMENT_LIST.filter((id) => (stock[id] ?? 0) > 0);
  const worn = [...army.soldiers,...army.heroes].filter((x) => x.equipment).length;
  const list = el('div', { className: 'gear-shelf-list' });
  for (const id of owned) {
    const item = EQUIPMENT[id];
    const ic = el('span', { className: `equipment-icon tier-${item.tier}`, ariaHidden: 'true' });
    ic.style.backgroundImage = equipArt(id);
    const it = tipped(el('div', { className: `gear-shelf-item tier-${item.tier}` }, ic, el('b', {}, item.name), ...(stock[id]! > 1 ? [el('small', {}, `×${stock[id]}`)] : [])),
      () => [...gearTipBody(id).slice(0, -1), el('p', { className: 'tip-price' }, '우클릭: 자동 착용 · 끌기: 병사 선택')]);
    rosterDrag.source(it,'gear',id);
    it.oncontextmenu = (e) => { // 우클릭: 맨몸인 병사 가운데 티어가 가장 높은 이가 바로 착용
      e.preventDefault(); $('relic-tip').hidden = true;
      const s = gearTaker(army, id);
      if (!s || !equipEquipment(army, s.id, id)) { sfx.ui('error'); toast('착용할 병사 없음'); return; }
      sfx.ui('item'); toast(`${soldierLabel(s)} 착용`); keep(); renderSetup();
    };
    list.append(it);
  }
  fitGearShelf(list);
  // 유물: what the army carries, below the gear; a hover tells what each does
  const relics = el('div', { className: 'shelf-relics' }, ...army.relics.map((r) => {
    const b = tipped(el('span', { className: `mini t${RELICS[r].tier}`, ariaLabel: RELICS[r].name }), () => relicTipBody(r));
    b.innerHTML = RELIC_ART[r];
    return b;
  }));
  // 교리: the army's own, as relics are shown, each with its step now; a hover or tap shows its card
  const held = army.doctrines ?? [], best = activeDocs(); // 각성한 교리, each at its step now
  const docs = el('div', { className: 'shelf-relics shelf-docs' }, ...held.map((d) => {
    const tier = best.get(d) ?? 0;
    const b = tipped(el('span', { className: `mini doc-mini${tier === 3 ? ' whole' : ''}${tier ? '' : ' idle'}`, ariaLabel: `${DOCTRINES[d].name} ${tier}단계` }), () => doctrineTipBody(d, false));
    b.innerHTML = DOCTRINE_ART[d]; b.dataset.n = String(tier);
    return b;
  }));
  $('gear-shelf').replaceChildren(el('h4', {}, el('span', {}, '장비'), el('small', {}, worn ? `착용 ${worn}` : '')), list,
    el('h4', { className: 'shelf-relics-h' }, el('span', {}, '유물'), el('small', {}, army.relics.length ? `${army.relics.length}개` : '')), relics,
    ...(held.length ? [el('h4', { className: 'shelf-relics-h' }, el('span', {}, '각성 교리'), el('small', {}, `${held.length}개`)), docs] : []));
}
/** Shared recovery explanation in the roster; no extra height in the unit's stats panel. */
const recoveryPct = (n: number) => `${Math.round(n * 100)}%`;
function showReserveGuide(trigger: HTMLElement) {
  const t = planTraining(army, 'reserve').summary;
  const camp = planTraining(army, 'camp').summary;
  const overlay = el('div', { className: 'game-confirm-overlay' });
  const dialog = el('section', { className: 'game-confirm-dialog recovery-guide reserve-guide', role: 'dialog', ariaModal: 'true', ariaLabel: '예비대 훈련 안내' });
  const finish = () => { overlay.remove(); trigger.focus({ preventScroll: true }); };
  const close = el('button', { type: 'button', className: 'primary game-confirm-cancel', onclick: finish }, '닫기');
  const panel = (title: string, rule: string, detail: string, summary: typeof t) =>
    el('section', { className: 'recovery-guide-rows' }, el('h3', {}, title),
      el('strong', {}, summary.count ? trainingText(summary) : '훈련 대상 없음'),
      el('p', {}, rule), el('p', {}, detail));
  dialog.append(el('h2', {}, '예비대 훈련 안내'),
    el('div', { className: 'recovery-panels' },
      panel('전투 승리 시', `대기 병사끼리 경험치 ${CAMPAIGN.reserveTraining}을 나눕니다. 한 명당 최대 ${CAMPAIGN.reserveLimit}까지 받습니다.`,
        '출전 병사의 경험치는 그대로입니다. 남는 훈련량은 다음 전투로 넘어가지 않습니다.', t),
      panel('야영지에서 공동 훈련 선택 시', `출전·대기 병사가 함께 경험치 ${CAMP.groupTraining}을 나눕니다. 개인 상한은 없습니다.`,
        '다른 야영지 활동 대신 선택합니다. 휴식에 따른 부상 회복도 적용됩니다.', camp)),
    el('p', {}, '장수와 성장이 끝난 병사는 제외됩니다. 훈련으로 참전 기록이나 처치 수는 늘지 않습니다.'),
    el('p', {}, '경험치는 소수점 둘째 자리까지 표시하며 그 아래도 누적됩니다.'),
    el('div', { className: 'game-confirm-actions' }, close));
  overlay.onclick = e => { if (e.target === overlay) finish(); };
  overlay.append(dialog); document.body.append(overlay); close.focus();
}

function showRecoveryGuide(trigger: HTMLElement) {
  const overlay = el('div', { className: 'game-confirm-overlay' });
  const dialog = el('section', { className: 'game-confirm-dialog recovery-guide', role: 'dialog', ariaModal: 'true', ariaLabel: '부상 회복 안내' });
  const close = el('button', { type: 'button', className: 'primary game-confirm-cancel' }, '닫기');
  const finish = () => { overlay.remove(); trigger.focus({ preventScroll: true }); };
  close.onclick = finish;
  overlay.onclick = e => { if (e.target === overlay) finish(); };
  const row = (name: string, value: string) => el('div', {}, el('span', {}, name), el('b', {}, value));
  dialog.append(el('h2', {}, '부상 회복 안내'),
    el('div', { className: 'recovery-panels' },
      el('section', { className: 'recovery-guide-rows' }, el('h3', {}, '회복 확률'),
        row('출전 후 쓰러지지 않고 승리', recoveryPct(CAMPAIGN.recoveryFought)),
        row('대기 중 아군 승리', recoveryPct(CAMPAIGN.recoveryReserve)),
        row('야영지 휴식', `${campHealPct(army)}%`),
        row('다음 장 진입', '100%'),
        el('p', {}, '전투 전부터 다친 병사와 장수마다 따로 판정합니다. 병사의 기질에 따라 확률이 달라질 수 있습니다.')),
      el('section', { className: 'recovery-guide-rows' }, el('h3', {}, '부상 중 불이익'),
        ...Object.values(WOUNDS).map(w => row(w.name, w.note)),
        el('p', {}, `장수는 부상 중 체력과 공격력이 평소의 ${recoveryPct(CAMPAIGN.injury)}로 줄어듭니다.`))),
    el('p', { className: 'recovery-risk' }, '부상병이 다시 쓰러지면 전사합니다. 장수는 제외됩니다.'),
    el('p', {}, `병사는 회복할 때 ${recoveryPct(TRAIT.scarChance)} 확률로 흉터가 남습니다. 같은 흉터는 중복되지 않습니다.`),
    el('div', { className: 'game-confirm-actions' }, close));
  overlay.append(dialog); document.body.append(overlay); close.focus();
}
/** 개발자 모드 편성: the practice field's unit catalogue over the roster; left click adds one, right click takes one out. */
function openDeveloperUnits() {
  if (!army.developerMode) return;
  let group = 0;
  const overlay = el('div', { className: 'game-confirm-overlay' });
  const box = el('section', { className: 'game-confirm-dialog dev-units-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '개발자 병종 추가' });
  const tabs = el('div', { className: 'test-groups' }), list = el('div', { className: 'test-catalog' }), count = el('span', { className: 'dev-units-count' });
  const counts = () => {
    count.textContent = `${army.soldiers.length}명`;
    list.querySelectorAll<HTMLButtonElement>('button').forEach((card) => {
      const n = army.soldiers.filter((x) => x.kind === card.dataset.kind).length, badge = card.querySelector<HTMLElement>('.test-added')!;
      badge.hidden = !n; badge.textContent = String(n); card.classList.toggle('on', n > 0);
    });
  };
  const render = () => {
    tabs.replaceChildren(...TEST_GROUPS.map(([name], i) => el('button', { className: i === group ? 'on' : '', onclick: () => { group = i; render(); } }, name)));
    list.replaceChildren(...TEST_GROUPS[group][1].map((k) => {
      const card = el('button', { className: 'test-unit-card', ariaLabel: `${UNITS[k].name} 추가`, onclick: () => { developerAdd(army, k); keep(); counts(); } },
        testPicture(k), el('span', { className: 'test-card-name' }, UNITS[k].name), el('span', { className: 'test-added', hidden: true }));
      card.dataset.kind = k;
      card.oncontextmenu = (e) => { e.preventDefault(); if (developerRemove(army, k)) { keep(); counts(); } };
      return card;
    }));
    list.scrollTop = 0; counts();
  };
  const close = () => { overlay.remove(); renderSetup(); };
  box.append(el('div', { className: 'dev-units-head' }, el('h2', {}, '병종 추가'), count, el('small', {}, '좌클릭 추가 · 우클릭 빼기'), el('button', { type: 'button', className: 'primary', onclick: close }, '편성 완료')), tabs, list);
  overlay.append(box); document.body.append(overlay);
  overlay.onclick = (e) => { if (e.target === overlay) close(); };
  render();
}

function renderSetup() {
  gearCards.clear();
  fitSquads(army); if (squadTab > SQUADS) squadTab = 1; // 부대 칸: only the open squads
  fillDeveloperXp(army); // 개발자 모드: always ready to promote
  { // 개발자 모드: a button to add soldiers of any kind, beside 병종 트리
    let add = document.getElementById('dev-add-units');
    if (army.developerMode && !add) { add = el('button', { id: 'dev-add-units', className: 'plate-btn', type: 'button', onclick: openDeveloperUnits }, '병종 추가'); $('tree-btn').before(add); }
    if (add) add.hidden = !army.developerMode;
    let panel = document.getElementById('dev-panel-btn');
    if (army.developerMode && !panel) { panel = el('button', { id: 'dev-panel-btn', className: 'plate-btn', type: 'button', title: 'F10', onclick: openDeveloperPanel }, '개발자 패널'); $('tree-btn').before(panel); }
    if (panel) panel.hidden = !army.developerMode;
  }
  const boss = here()?.type === 'boss', elite = here()?.type === 'elite', lairHere = boss ? LAIR_INFO[realmOf(army.route)] : undefined;
  const goal = here()?.goal;
  const mode = here()?.mode, sig = here()?.sig;
  const warn = boss ? `${bossName()}이 온다` : elite ? '정예' : goal ? `${GOALS[goal].icon} ${goalName(goal)}` : sig ? `✦ ${SIGS[sig].name}` : mode ? `${MODES[mode].icon} ${MODES[mode].name}` : '';
  const promised = beforeBattle && here()?.storyWin ? storyPrizeChips(army, here()!).map((c) => c.t).join(' · ') : '';
  $('setup-title').innerHTML = beforeBattle
    ? promised ? `<span class="plaque">⚔ 이야기 전투</span><small class="note">이기면 약속된 보상: <b>${promised}</b> · 일반 전투 보상(금·전리품)은 없습니다</small>`
    : here()?.throne ? `<span class="plaque">4장 · 왕궁 결전</span>${mission('대문을 부수고 알현실의 왕 모르반 처치', '', '주황 줄(돌진)·원(샹들리에) 피하기 · 왕의 방벽은 화로 곁 사제를 쓰러뜨리면 깨짐')}`
    : here()?.street ? `<span class="plaque">4장 · 왕도 시가전</span>${mission(`구역 깃발을 차례로 점령(${STREET.capture}초) → 근위대장 처치 후 왕궁 광장 점령`, `보급 지점: 연합군 ${STREET.storeBand}명 · 감옥 해방: 포로 ${STREET.prisoners}명씩`, '마지막 구역은 반격으로 뺏길 수 있음 · 바리케이드는 부숴서 통과')}` : here()?.convoy ? `<span class="plaque">4장 · 공성 자재 호위</span>${mission('수레를 숲길 끝까지 호송 · 성벽 앞 수비선 격파', '수레를 지킬수록 공성전 충차 강화', '수레는 아군이 곁에 있어야 움직임 · 수비선에 닿으면 양쪽에서 기병대')}` : here()?.coastAssault ? `<span class="plaque">4장 · 해안 관문 돌파</span>${mission('두 방어선을 뚫고 고지의 수비대장 처치', '관문 돌파 전에 오른쪽 봉화대 파괴 → 적 지원군이 오지 않음', '왼쪽 능선은 사격 고지')}` : here()?.clash ? `<span class="plaque">4장 · 공성전</span>${mission('망루 2곳 점령 → 충차로 성문 파괴 → 기사단장 처치 → 군기 3초 점령', '', '연합군과 함께 공략')}` : `<span class="plaque isle-plaque"><span>${army.island}번째 섬</span><strong>${lairHere ? lairHere.name : fieldName(here()!.field!)}</strong></span>${warn ? `<span class="isle-tag">${warn}</span>` : ''}<small class="note">${lairHere ? lairHere.note : sig && !goal && !boss && !elite ? SIGS[sig].note : mode && !goal && !boss && !elite ? MODES[mode].note : FIELDS[here()!.field!].note}</small>`
    : `<span class="plaque">부대</span>`;
  $('gold').innerHTML = purse();
  $('start').hidden = !beforeBattle;
  { // 승천 6단계부터: how many fights may still be taken back, told before the fight
    const left = beforeBattle ? retriesLeft(army) : Infinity, tag = $('retry-left');
    tag.hidden = left === Infinity; tag.classList.toggle('none', left <= 0);
    tag.textContent = left > 0 ? `남은 재도전 ${left}회` : '재도전 없음 · 지면 원정 종료';
    tag.title = `이번 원정에서 되돌릴 수 있는 전투 수. 지거나, 전투를 다시 시작하거나, 전투 중에 나가면 1회 씁니다. 다 쓴 뒤 지면 원정이 끝납니다.`;
  }
  const cap = beforeBattle ? musterFor(here()?.field ?? 'coast', army.route.chapter, army.route.row) : capsOf(army).muster, going = mustered(army).length;
  ($('start') as HTMLButtonElement).disabled = beforeBattle && going > cap;
  $('start').innerHTML = beforeBattle && going > cap ? `출전 ${going}/${cap} · 대기로` : `${icon('swords')}전투 시작`;
  $('back').hidden = false;
  $('back').textContent = practiceStage === 'roster' ? '부두로 출발 ▶' : beforeBattle ? '지도 돌아가기' : '지도로';
  $<HTMLButtonElement>('back').disabled = practiceStage === 'roster' && !escapeRosterReady();

  // the roster as cards: a tab for each 부대, its soldiers (and heroes) as cards with a − to send them back,
  // and below, who waits at camp, a kind at a time with 배치 + to put one into the open 부대
  const kinds = new Map<UnitKind, number>();
  for (const x of army.soldiers) kinds.set(x.kind, (kinds.get(x.kind) ?? 0) + 1);
  const pickedId = picked && 'soldier' in picked ? picked.soldier : undefined;
  const pickedHero = picked && 'hero' in picked ? picked.hero.id : undefined;
  const pickedKind = picked && 'kind' in picked ? picked.kind : undefined;
  const short = (k: UnitKind) => UNITS[k].name.replace(/^\S+ /, '');
  const face = (k: UnitKind) => portrait(k, 0, UNITS[k].mounted ? 2.4 : 3.3); // a bust: the foot nearer, the riders whole
  const inSquad = (q: number) => army.soldiers.filter((x) => squadOf(x) === q);
  const tabs = el('div', { className: 'sq-tabs', role: 'tablist' }, ...Array.from({ length: SQUADS }, (_, i) => i + 1).map((q) => {
    const n = inSquad(q).length + army.heroes.filter((h) => heroSquadOf(h) === q).length;
    const b = el('button', { role: 'tab', onclick: () => { squadTab = q; renderSetup(); } }, `${q}부대 (${n})`);
    b.setAttribute('aria-selected', String(squadTab === q));
    unitDrop(b, () => q, cap);
    return b;
  }));
  const card = (img: string, lv: string, name: string, on: boolean, pick: () => void, back: () => void, ...marks: Node[]) => {
    const c = el('div', { className: `slot${on ? ' on' : ''}`, role: 'button', tabIndex: 0, title: name, onclick: () => twice(on, pick, () => { back(); keep(); renderSetup(); }) },
      el('span', { className: 'face' }, el('img', { src: img, alt: '' }), el('i', {}, lv)), el('b', {}, name), ...marks);
    c.addEventListener('keydown', (e) => { if (e.key === 'Enter') pick(); });
    c.oncontextmenu = (e) => { e.preventDefault(); if (sameRight(e)) return; $('relic-tip').hidden = true; back(); keep(); renderSetup(); }; // 우클릭: 바로 대기로
    return c;
  };
  // a hero is formed as a soldier: in this 부대 it has a card (its corner button sends it to camp), at camp a row in 대기
  const heroCard = (h: Hero) => card(portrait(h.kind, 0, 2.4, h.look), `공훈 ${armyMerit(army, h)}`, h.name, pickedHero === h.id,
    () => { picked = { hero: h }; renderSetup(); }, () => { h.squad = 0; picked = { hero: h }; },
    ...(commanderOf(army) === h ? [el('em', { className: 'cmd-mark', title: '총대장', innerHTML: icon('flag') })] : []), ...(h.hurt ? [el('em', { className: 'wound' }, '부상')] : []), ...gearMark(h));
  const heroCards = army.heroes.filter((h) => heroSquadOf(h) === squadTab).map((h) => { const c = heroCard(h); slotXp(c, meritShare(h)); unitDrag(c, `h:${h.id}`); return c; }), heroIn = heroCards.length;
  // 승급 가능한 병사를 부대 카드 맨 앞에 두고, 나머지는 기존 티어 순서를 유지한다.
  const mine = inSquad(squadTab).sort((a, c) =>
    Number(!!promotions(c).length) - Number(!!promotions(a).length) ||
    (UNITS[c.kind].tier ?? 0) - (UNITS[a.kind].tier ?? 0) ||
    a.kind.localeCompare(c.kind) || a.id - c.id);
  const soldierCards = mine.map((x) => { const c = card(face(x.kind), `${UNITS[x.kind].tier ?? ''}티어${x.star ? '★' : ''}`, x.name ?? short(x.kind), pickedId === x.id,
    () => { picked = { kind: x.kind, soldier: x.id }; renderSetup(); }, () => { x.squad = 0; },
    ...(promotions(x).length ? [el('button', { className: 'slot-promote', type: 'button', onclick: (e: Event) => { e.stopPropagation(); openPromotion(x); } }, '승급')] : []),
    ...(x.hurt ? [el('em', { className: 'wound' }, '부상')] : []), ...gearMark(x), ...docMark(x), ...legendMark(x));
    if (promotions(x).length) c.classList.add('can-promote');
    return c; });
  for (const [i, x] of mine.entries()) {
    const card = soldierCards[i];
    slotXp(card, xpOf(x).share);
    card.removeAttribute('title'); card.setAttribute('aria-label', rosterLabel(army, x));
    hoverTip(card, () => soldierTip(x, 0));
    reserveDrop(card, x); gearDrop(card, x); unitDrag(card, `s:${x.id}`);
  }
  const bench = inSquad(0);
  const room = Math.max(0, cap - going);
  // the 편성 cap counts soldiers only: a resting hero may always join, even with every soldier's place taken
  const restingHeroes = army.heroes.filter((h) => heroSquadOf(h) === 0).length;
  const open = heroIn + soldierCards.length >= 10 ? 0 : room > 0 && bench.length ? Math.min(room, Math.max(1, 4 - heroIn - soldierCards.length)) : restingHeroes ? 1 : 0;
  const adds = Array.from({ length: open }, () => el('button', { className: 'slot add', onclick: () => {
    const row = $('squads').querySelector('.bench');
    row?.querySelector<HTMLButtonElement>('.reserve-heading button')?.click();
    row?.classList.remove('flash'); void (row as HTMLElement | null)?.offsetWidth; row?.classList.add('flash');
  } }, el('span', { innerHTML: icon('plus') }), el('small', {}, room > 0 && bench.length ? '병사 추가' : '장수 추가')));
  const n = heroIn + soldierCards.length;
  const seat = () => el('div', { className: 'slot seat', ariaHidden: 'true' }); // a place still free: what the room is for (large screens only)
  const seats = Array.from({ length: Math.max(0, Math.min(room, 10 - n) - adds.length) }, seat);
  const sortie = el('div', { className: 'sortie' }, el('h4', {}, el('span', {}, `${squadTab}부대 출전 (${n})`), el('small', { className: 'sortie-count' }, `장수 ${army.heroes.filter((h) => heroSquadOf(h) > 0).length}/${heroCapOf(army)} · `, el('span', { className: going > cap ? 'over' : '' }, `병사 ${going}/${cap}`))),
    commandRow(),
    musterDocRow(),
    el('div', { className: 'slots' }, ...heroCards, ...soldierCards, ...adds, ...seats, ...(n || adds.length ? [] : [el('p', { className: 'empty' }, bench.length ? '' : '대기 병력이 없다')])));
  // camp: every one waiting as a card, the same as in the 부대: the ready to promote first, then by tier, the hurt last
  const benchCard = (img: string, lv: string, name: string, on: boolean, pick: () => void, join: () => void, ok: boolean, ...marks: Node[]) => {
    const c = el('div', { className: `slot bench-slot${on ? ' on' : ''}`, role: 'button', tabIndex: 0, title: name, onclick: () => twice(on, pick, () => { if (!ok) return; join(); keep(); renderSetup(); if (practiceStage === 'roster') escapeRosterHint(); }) },
      el('span', { className: 'face' }, el('img', { src: img, alt: '' }), el('i', {}, lv)), el('b', {}, name), ...marks);
    c.addEventListener('keydown', (e) => { if (e.key === 'Enter') pick(); });
    c.oncontextmenu = (e) => { // 우클릭: 바로 보고 있는 부대로
      e.preventDefault(); if (sameRight(e)) return; if (!ok) { sfx.ui('error'); return; }
      $('relic-tip').hidden = true; join(); keep(); renderSetup(); if (practiceStage === 'roster') escapeRosterHint();
    };
    return c;
  };
  const restHeroes = army.heroes.filter((h) => heroSquadOf(h) === 0).map((h) => benchCard(portrait(h.kind, 0, 2.4, h.look), `공훈 ${armyMerit(army, h)}`, h.name, pickedHero === h.id,
    () => { picked = { hero: h }; renderSetup(); }, () => { h.squad = squadTab; picked = { hero: h }; }, true,
    ...(h.hurt ? [el('em', { className: 'wound' }, '부상')] : []), ...gearMark(h)));
  restHeroes.forEach((c, i) => { const h=army.heroes.filter((h)=>heroSquadOf(h)===0)[i]; slotXp(c, meritShare(h)); unitDrag(c,`h:${h.id}`); });
  const waitingCards = [...bench].sort((a, c) =>
    Number(!!promotions(c).length) - Number(!!promotions(a).length) ||
    (UNITS[c.kind].tier ?? 0) - (UNITS[a.kind].tier ?? 0) || a.kind.localeCompare(c.kind) ||
    Number(!!a.hurt) - Number(!!c.hurt) || a.id - c.id).map((x) => {
    const c = benchCard(face(x.kind), `${UNITS[x.kind].tier ?? ''}티어${x.star ? '★' : ''}`, x.name ?? short(x.kind), pickedId === x.id,
      () => { picked = { kind: x.kind, soldier: x.id }; renderSetup(); }, () => { x.squad = squadTab; picked = { kind: x.kind, soldier: x.id }; }, room > 0,
      ...(promotions(x).length ? [el('button', { className: 'slot-promote', type: 'button', onclick: (e: Event) => { e.stopPropagation(); openPromotion(x); } }, '승급')] : []),
      ...(x.hurt ? [el('em', { className: 'wound' }, '부상')] : []), ...gearMark(x), ...docMark(x), ...legendMark(x));
    if (promotions(x).length) c.classList.add('can-promote');
    c.removeAttribute('title'); c.setAttribute('aria-label', rosterLabel(army, x));
    hoverTip(c, () => soldierTip(x, room > 0 ? squadTab : null));
    slotXp(c, xpOf(x).share); gearDrop(c, x); unitDrag(c, `s:${x.id}`);
    return c;
  });
  const items = [...restHeroes, ...waitingCards];
  const injuryCount = [...army.soldiers, ...army.heroes].filter(x => x.hurt).length;
  const recoverHelp = el('button', { type: 'button', className: 'recovery-help', ariaLabel: '부상 회복 안내', 'aria-haspopup': 'dialog', title: '부상 회복 안내 보기' },
    el('span', {}, `부상 ${injuryCount}명`),
    el('small', {}, `출전 ${recoveryPct(CAMPAIGN.recoveryFought)} · 대기 ${recoveryPct(CAMPAIGN.recoveryReserve)}`), el('b', { ariaHidden: 'true' }, '?'));
  recoverHelp.onclick = () => showRecoveryGuide(recoverHelp);
  const fallen = army.fallenVeterans ?? [];
  const reserveList = el('div', { className: 'slots bench-slots' }, ...items,
    ...(!items.length ? [el('p', { className: 'empty' }, army.soldiers.length ? '대기 병력이 없습니다' : '마을에서 고용하세요')] : []));
  const camp = el('div', { className: 'bench reserve-panel' });
  const reserveTab = el('button', { type: 'button', ariaPressed: 'true' }, `대기 병력 (${items.length}명)`);
  const memorialTab = el('button', { type: 'button', ariaPressed: 'false' }, `전사자 명부 (${fallen.length}명)`);
  const heading = el('div', { className: 'reserve-heading' }, reserveTab, ...(fallen.length ? [memorialTab] : []),
    el('small', {}, bench.length && mine.length ? '끌어서 교환 · ' : '', `병사 ${army.soldiers.length}/${armyCap(army)}`));
  const training = planTraining(army, 'reserve').summary;
  const reserveHelp = el('button', { type: 'button', className: 'recovery-help reserve-training', 'aria-haspopup': 'dialog', title: '예비대 훈련 안내 보기' },
    el('span', {}, '예비대'), el('small', {}, training.count ? `승리 시 ${training.count}명 · 각 경험치 +${xpText(training.each)}` : '훈련 대상 없음'),
    el('b', { ariaHidden: 'true' }, '?'));
  reserveHelp.onclick = () => showReserveGuide(reserveHelp);
  const help = el('div', { className: 'reserve-help' }, recoverHelp, reserveHelp);
  const memorial = el('div', { className: 'slots memorial-grid', hidden: true });
  const remembrance = el('div', { className: 'reserve-help', hidden: true }, '병사 카드를 누르면 전투 이력을 볼 수 있습니다');
  function showFallen(on: boolean) {
    if (on && !memorial.childElementCount) for (const x of fallen) {
      const label = soldierLabel(x), img = face(x.kind);
      const button = el('button', { type: 'button', className: 'slot memorial-card', title: label, ariaHasPopup: 'dialog' },
        el('span', { className: 'face' }, el('img', { src: img, alt: '' }), el('i', {}, UNITS[x.kind].name)),
        el('b', {}, x.name));
      button.onclick = () => { sfx.ui('tab'); openUnitHistory(label, null, undefined, button, $('setup'), { veteran: x, img }); };
      memorial.append(button);
    }
    reserveList.hidden = help.hidden = on;
    memorial.hidden = remembrance.hidden = !on;
    reserveTab.setAttribute('aria-pressed', String(!on));
    memorialTab.setAttribute('aria-pressed', String(on));
  }
  reserveTab.onclick = () => showFallen(false);
  memorialTab.onclick = () => showFallen(true);
  camp.append(heading, help, reserveList, remembrance, memorial);
  // the host waiting on this island, so the free room under the bench tells what the army will meet
  const plan = hostHere();
  const waves = plan && showsWaves(here()!, plan);
  const host = plan && waveHost(plan, waves ? scoutWave : -1);
  const enemies = host?.waves.flat() ?? [];
  const advice = matchups(enemies, army.soldiers);
  const selected = advice.find(m => m.threat === scoutThreat) ?? advice[0];
  const intel = el('div', { className: 'foe-intel' });
  if (host && plan) {
    const title = `총 ${enemies.length}명`;
    if (waves) {
      const menu = el('select', { ariaLabel: '적 웨이브 선택', title: '예정 병력 · 추가 소환 및 임무 병력 제외' },
        el('option', { value: '-1' }, `전체 · ${plan.waves.flat().length}명`),
        ...plan.waves.map((w,i) => el('option', { value: String(i) }, `${i+1}차 · ${w.length}명`)));
      menu.value = String(scoutWave);
      menu.onchange = () => { scoutWave = Number(menu.value); scoutThreat = ''; renderSetup(); };
      intel.append(menu);
    } else intel.append(el('b', {}, title));
    if (selected) {
      const menu = el('select', { ariaLabel: '적 특성별 대응 병종', title: '적 특성은 중복 집계 · 병사 기본 능력 기준' },
        ...advice.map(m => el('option', { value: m.threat }, `${m.threat} ${m.n}명 → ${m.answer}`)));
      menu.value = selected.threat;
      menu.onchange = () => { scoutThreat = menu.value; markCounters = true; renderSetup(); };
      const toggle = el('button', { type: 'button', ariaPressed: String(markCounters),
        onclick: () => { markCounters = !markCounters; renderSetup(); } },
        `출전 ${selected.sent} · 대기 ${selected.reserve}  ${markCounters ? '강조 끄기' : '강조'}`);
      intel.append(menu, selected.sent + selected.reserve ? toggle : el('span', { className: 'no-counter' }, '대응 병사 없음'));
      if (markCounters) {
        for (const [card, s] of gearCards) if (!('perks' in s) && selected.fits(s.kind)) card.classList.add('counter-fit');
        for (const [i, tab] of Array.from(tabs.children).entries()) {
          const n = inSquad(i+1).filter(s => selected.fits(s.kind)).length;
          if (n) { tab.classList.add('counter-fit'); tab.setAttribute('title', `${selected.answer} ${n}명`); }
        }
      }
    }
  }
  const foes = host ? el('div', { className: 'bench foes-panel' },
    el('div', { className: 'foe-heading' }, el('b', {}, `맞설 ${realmNow().foe} · ${hostTiers(host)}`), intel),
    el('div', { className: 'foe-row' }, ...hostCount(host).map(([k, n]) => {
      const b = el('button', { type: 'button', className: 'foe', title: `${UNITS[k].name} 정보 보기` },
        el('img', { src: face(k), alt: '' }), el('b', {}, deadName(k)), el('small', {}, `×${n}`));
      b.onclick = (e: MouseEvent) => { e.stopPropagation(); foeCard(host, k, n, b); };
      return b;
    }))) : null;
  unitDrop(sortie, () => squadTab, cap); unitDrop(reserveList, () => 0, cap);
  const squads = $('squads');
  const previous = squads.querySelector<HTMLElement>('.sortie .slots');
  if (previous && squads.dataset.squad) {
    rosterScroll.set(Number(squads.dataset.squad), previous.scrollTop);
    const priorBench = squads.querySelector<HTMLElement>('.bench-slots');
    if (priorBench && !priorBench.hidden) rosterScroll.set(0, priorBench.scrollTop);
  }
  squads.dataset.squad = String(squadTab);
  squads.replaceChildren(tabs, sortie, camp, ...(foes ? [foes] : []));
  sortie.querySelector<HTMLElement>('.slots')!.scrollTop = rosterScroll.get(squadTab) ?? 0;
  reserveList.scrollTop = rosterScroll.get(0) ?? 0;
  // the heroes over the model: a face for each, to look at one
  $('setup-stage').querySelector('.hero-row')!.replaceChildren(...army.heroes.map((h) => {
    const b = el('button', { className: 'hero-face', title: h.name, onclick: () => { picked = { hero: h }; renderSetup(); } }, el('img', { src: portrait(h.kind, 0, 2.4, h.look), alt: h.name }));
    b.style.borderColor = HERO_LOOKS[lookColor(h.look)].color;
    b.setAttribute('aria-pressed', String(pickedHero === h.id));
    return b;
  }));

  // keep the selection pointing at something that still exists
  if (picked && 'soldier' in picked && picked.soldier !== undefined) { // a promotion changes its kind; a fall takes it away
    const id = (picked as { soldier: number }).soldier, x = army.soldiers.find((o) => o.id === id);
    picked = x ? { kind: x.kind, soldier: x.id } : null;
  }
  else if (picked && 'kind' in picked) {
    const n = kinds.get(picked.kind) ?? 0;
    picked = n ? { ...picked, count: n, stars: army.soldiers.filter((x) => x.kind === (picked as { kind: UnitKind }).kind && x.star).length } : null;
  }
  if (!picked && army.heroes.length) picked = { hero: army.heroes[0] };
  if (!picked && army.soldiers.length) picked = { kind: army.soldiers[0].kind, soldier: army.soldiers[0].id }; // before the first hero joins
  // the card on the left shows stats only, as for a hero; equipment has its own button in the right column
  renderGearShelf();
  stage('setup-stage', picked);
}

$('field-btn').onclick = fieldPreview;
addEventListener('keydown', (e) => { // M: 전장 미리보기, from the muster
  if (e.code !== 'KeyM' || e.repeat || e.ctrlKey || e.altKey || e.metaKey || $('setup').hidden || document.querySelector('.game-confirm-overlay')) return;
  if ((e.target as HTMLElement)?.closest?.('input, textarea')) return;
  e.preventDefault(); fieldPreview();
});
$('start').onclick = () => {
  if (!mustered(army).length && !army.heroes.some((h) => heroSquadOf(h) > 0)) { sfx.ui('error'); toast('출전할 병력이 없습니다'); return; }
  { const cap = musterFor(here()?.field ?? 'coast', army.route.chapter, army.route.row), going = mustered(army).length; if (going > cap) { sfx.ui('error'); toast(`병사 ${cap}명까지 출전합니다 (현재 ${going}명)`); renderSetup(); return; } }
  requestLock(); // 전투 시작 클릭의 사용자 제스처 안에서 기본 마우스 가두기
  inkCover(() => {
    chargeTold = false; throwTold = false; bossTold.clear();
    commit(army.route); keep('here');
    beforeFight = freeze(army);
    recStop(); player = null;
    attemptStart = army.runHistory?.elapsedMs ?? 0;
    $('retreat-flag').hidden = false;
    battle = fieldBattle(army);
    armMercs();
    view.show(battle);
    show('hud'); devWinButton();
    hudRelics();
    fighting = true;
    paused = false;
    setPaused(false);
    select([]);
    renderCards();
    if (battle.island.coastAssault) landingIntro(battle);
    if (battle.island.clash) marchIntro(battle);
    if (battle.island.throne) throneTour(battle, () => view.playThroneIntro());
    if (battle.island.convoy || battle.island.street) throneTour(battle, () => view.playRoadIntro()); // 숲길 호송·시가전: down the way first
    doctrineBanner(true);
    recStart(beforeFight, __VERSION__, { ...DEV_FEATURES }, battleHash(battle));
    inkReveal();
  });
};

/** 4장 상륙: the fleet sails in and each 부대 comes ashore before the fight starts. The battle waits, the HUD steps aside;
 *  a button (or Esc) skips it. */
let landingPlaying = false, bossCine = false;
/** 왕궁 결전: the camera's way through the palace, the fight held still meanwhile, black bars top and bottom. */
let tourPlaying = false;
function throneTour(b: Battle, play: () => Promise<void>) {
  if (tourPlaying) return;
  tourPlaying = true;
  $('hud').classList.toggle('convoy-tour', !!b.island.convoy);
  setPaused(true); select([]);
  $('hud').classList.add('cinematic'); document.body.classList.add('letterbox');
  const skip = document.createElement('button'); skip.type = 'button'; skip.className = 'story-skip landing-skip'; skip.textContent = 'ESC 건너뛰기';
  skip.onclick = () => view.skipTour();
  document.body.append(skip);
  void play().then(() => {
    skip.remove();
    $('hud').classList.remove('cinematic', 'convoy-tour'); document.body.classList.remove('letterbox');
    tourPlaying = false;
    if (battle === b && fighting) setPaused(false);
  });
}
/** 보스 입장: the way past it (Esc or a click) to where it ends. */
const bossSkip = el('button', { type: 'button', className: 'story-skip landing-skip', textContent: 'ESC 건너뛰기', onclick: () => view.skipShow() });
function landingIntro(b: Battle) {
  landingPlaying = true;
  setPaused(true);
  $('hud').classList.add('cinematic');
  const skip = document.createElement('button'); skip.type = 'button'; skip.className = 'story-skip landing-skip'; skip.textContent = 'ESC 건너뛰기';
  skip.onclick = () => view.skipLanding();
  document.body.append(skip);
  void view.playLanding().then(() => {
    skip.remove();
    $('hud').classList.remove('cinematic');
    landingPlaying = false;
    if (battle === b && fighting) setPaused(false);
  });
}

/** 4장 능선 대회전 진입: the camera comes down the ridge from the gate over the fight already on, the army marching up from
 *  below. The fight goes on meanwhile; the army is out of it (nobody can strike it, no foe comes in near it) and takes no
 *  orders till it is up. A button (or Esc) skips it. */
let marchPlaying = false, marchToken = 0;
function marchIntro(b: Battle) {
  marchPlaying = true;
  const token = ++marchToken;
  const own = b.units.filter((u) => u.side === 'ally' && !u.legion && !u.fallen);
  for (const u of own) u.rising = 1e4; // out of the fight till the column is up
  b.clash!.marching = true;
  select([]);
  $('hud').classList.add('cinematic');
  const skip = document.createElement('button'); skip.type = 'button'; skip.className = 'story-skip landing-skip'; skip.textContent = 'ESC 건너뛰기';
  skip.onclick = () => view.skipMarch();
  document.body.append(skip);
  void view.playMarch().then(() => {
    skip.remove();
    if (token !== marchToken) { for (const u of own) u.rising = 0; return; } // a restart began another: that one has its own
    $('hud').classList.remove('cinematic');
    marchPlaying = false;
    if (battle !== b) { for (const u of own) u.rising = 0; return; }
    if (!player) { if (fighting) marchCmd(b); else marchDone(b); } // 버그 제보: 행군이 끝난 순간도 기록 (재생은 기록대로)
    const cl = clashFor(b); if (cl) toast(`${ORIGINS[cl.people].name} 연합군과 합류!`);
  });
}

// ---------- battle HUD: a card for each hero and each 부대, select all, how many are selected ----------
/** Who a card stands for: a hero by id (#7), or every soldier of one squad (q2). */
const cardUnits = (g: string) => battle.units.filter((u) => u.side === 'ally' && (g.startsWith('#') ? u.id === Number(g.slice(1)) : u.squad === Number(g.slice(1))));
/** 부대 AI (위임): a squad left to fight for itself, for this fight alone: every fight opens in the player's own hands. */
type AutoMode = 'line' | 'charge';
function renderCards() {
  const allies = battle.units.filter((u) => u.side === 'ally');
  const card = (g: string, kind: UnitKind, name: string, lv?: number, look = 0) => {
    const c = el('button', { className: 'uc', onclick: () => select(cardUnits(g).filter((u) => !u.fallen).map((u) => u.id)) },
      el('img', { src: portrait(kind, 0, 2.4, look), alt: '' }), el('span', { className: name.length > 4 ? 'nm long' : 'nm' }, name), el('span', { className: 'hp' }, el('i')));
    c.append(el('span', { className: 'ai-tag', hidden: true }, '진형'));
    if (g.startsWith('q')) { // 위험 병사: how many of this squad are hurt and caught; a press picks just them, to pull them out
      const dg = el('span', { className: 'dg', hidden: true, role: 'button', title: '위험한 병사만 고르기 (고른 뒤 뒤로 빼내세요)' });
      dg.addEventListener('click', (e) => { e.stopPropagation(); select(cardUnits(g).filter((u) => u.danger && !u.fallen).map((u) => u.id)); });
      c.append(dg);
    }
    if (lv) c.append(el('span', { className: 'lv' }, String(lv)));
    else c.append(el('span', { className: 'n' }), el('span', { className: 'fm' }), el('span', { className: 'tr' }));
    c.dataset.g = g;
    return c;
  };
  buildFormBar();
  $('stance').replaceChildren(
    el('button', { className: 'uc form-btn', id: 'form-btn', onclick: () => formMenu() }, el('b', { className: 'fi' }, '◇'), el('span', { className: 'nm' }, '진형'), el('small', {}, '고른 유닛')),
    ...(guideOpen(army, 'delegate') ? [] : [el('i', { id: 'auto-btn', hidden: true }, el('small'))]), // 입문 해금: shut till its step (a stub keeps the HUD's lookups whole)
    ...(!guideOpen(army, 'delegate') ? [] : [el('button', { className: 'uc hold-btn auto-btn', id: 'auto-btn', title: `위임 (${keysOf(keyMap, 'delegate')}, Alt+숫자, 부대 카드 우클릭): 부대 단위로만(숫자 키로 부대 전체 선택). 누를 때마다 꺼짐 → 진형 위임 → 돌진 위임. 위임 중에도 명령할 수 있고, 마치면 다시 부대로 돌아갑니다. 진형 위임은 대열을 갖춘 채 발맞춰 전진하고, 대열에 다가온 적만 상대합니다. 돌진 위임은 각자 가장 가까운 적에게 달려갑니다. 어느 쪽이든 병종에 맞게 싸웁니다. 투창병은 물러섰다 던지고, 궁기병은 돌며 쏘고, 기병은 들이받고 빠졌다 다시 돌격합니다. 이동·공격 명령은 그대로 먹히고, 끝나면 다시 스스로 싸웁니다. 싸울 적이 없으면 제자리를 지키며, 목표 지점(깃발·무덤·수레)에는 스스로 가지 않습니다. 부대 단위로 다음 전투에도 이어집니다`, onclick: () => toggleAuto() }, el('b', { className: 'fi' }, '⚙'), el('span', { className: 'nm' }, '위임'), el('small', {}))]),
    el('button', { className: 'uc hold-btn', id: 'hold-btn', title: `위치 사수 (${keysOf(keyMap, 'hold')}): 제자리에서 싸움`, onclick: (e: MouseEvent) => toggleHold(false, e.shiftKey) }, el('b', { className: 'fi' }, cmdPic('hold')), el('span', { className: 'nm' }, '위치 사수'), el('small', {})));
  // the heroes in this fight, top left: face, name and level, health; a tap picks that hero
  $('hero-panel').replaceChildren(...allies.filter((u) => u.hero).map((u) => {
    const h = army.heroes.find((x) => x.id === u.armyId)!;
    const c = el('button', { type: 'button', className: 'hero-chip', title: `${h.name} 고르기`, onclick: () => select([u.id]) },
      el('img', { src: portrait(u.kind, 0, 2.4, h.look), alt: '' }),
      el('span', { className: 'who' }, el('b', {}, h.name), el('small', {}, `공훈 ${armyMerit(army, h)} · ${u.squad ?? 1}부대`), el('span', { className: 'hp' }, el('i')),
        ...(heroDef(h.id)?.every ? [el('span', { className: 'sk', title: `${heroDef(h.id)!.trait.name}: ${heroDef(h.id)!.trait.note}` }, el('i'), el('em', {}, heroDef(h.id)!.trait.name))] : [])));
    c.dataset.g = `#${u.id}`;
    return c;
  }));
  $('cards').replaceChildren(
    el('button', { className: 'uc all', onclick: () => select(battle.units.filter((u) => u.side === 'ally' && !u.fallen && !selfSteered(u)).map((u) => u.id)) },
      el('span', { className: 'ic' }), el('span', { className: 'nm' }, '전체'), el('small', { id: 'sel-count' })),
    // a card for each squad with anyone in it, showing the kind most of it is
    ...Array.from({ length: 9 }, (_, i) => i + 1).flatMap((q) => { // 1~3 from the roster; Ctrl + 숫자 makes more in the fight
      const us = allies.filter((u) => u.squad === q);
      if (!us.length) return [];
      const n = new Map<UnitKind, number>(); for (const u of us.filter((x) => !x.hero)) n.set(u.kind, (n.get(u.kind) ?? 0) + 1);
      return [card(`q${q}`, n.size ? [...n].sort((a, c) => c[1] - a[1])[0][0] : us[0].kind, `${q}부대`, undefined, n.size ? 0 : us[0].look)];
    }),
  );
}

/** 선택 유닛 정보: the picked man's picture, health, numbers, gear, 기질 and kind's ways, in the corner away from the minimap. */
let unitPanelFor = -1;
/** A chip row that would run past its width keeps what fits and folds the rest into “+N”, whose hover lists them (the panel's height never changes). */
function foldChips(row: HTMLElement) {
  const chips = [...row.children] as HTMLElement[];
  if (row.scrollWidth <= row.clientWidth + 1 || chips.length < 2) return;
  const more = el('span', { className: 'up-chip more' }, '');
  row.append(more);
  const hidden: HTMLElement[] = [];
  while (row.scrollWidth > row.clientWidth + 1 && chips.length > 1) { const c = chips.pop()!; c.remove(); hidden.unshift(c); more.textContent = `+${hidden.length}`; }
  tipped(more, () => hidden.map((c) => el('p', {}, c.textContent ?? '')));
}
function updateUnitPanel() {
  const panel = $('unit-panel');
  const picked = battle.units.filter((u) => view.selected.has(u.id) && !u.fallen);
  const u = picked[0];
  if (!u || $('hud').hidden) { panel.hidden = true; unitPanelFor = -1; return; }
  panel.hidden = false;
  if (unitPanelFor !== u.id) {
    unitPanelFor = u.id;
    const st = UNITS[u.kind];
    const hero = u.hero && u.side === 'ally' ? army?.heroes.find((h) => h.id === u.armyId) : undefined;
    const sold = !u.hero && u.side === 'ally' ? army?.soldiers.find((x) => x.id === u.armyId) : undefined;
    const m: Partial<Record<string, number>> = sold && army ? soldierMods(army.seed, sold) as Partial<Record<string, number>> : {};
    const src = portrait(u.kind, hero ? 0 : u.side === 'ally' ? st.tier ?? 1 : u.tier, st.mounted ? 2.4 : 3.0, hero ? hero.look ?? 0 : 0, 256, u.wounded ? u.woundAt ?? 'head' : undefined);
    const name = hero ? hero.name : sold ? soldierLabel(sold) : st.name;
    const num = (v: number) => (Math.round(v * 10) / 10).toString();
    const stats: [string, string][] = [
      ['공격', num(st.dmg * (u.power ?? 1) * (1 + (m.dmg ?? 0)) + (u.gearDmgFlat ?? 0))],
      ['방어', num(defOf(u))], // what a blow truly meets: gear, traits, doctrine, the heroes' auras (kept fresh below)
      ['간격', `${num(st.cooldown)}초`],
      ['사거리', num(st.range)],
      ['이동', num(st.speed * (1 + (m.speed ?? 0)))],
      ['처치', String(u.kills ?? 0)],
    ];
    // 특성: the kind's own skills (the same names and notes as the roster), a hover tells what each does
    const tipOf = (n: HTMLElement, name: string, note: string) => tipped(n, () => [el('b', {}, name), el('p', {}, note)]);
    const ways = skillsOf(u.kind).map((x) => tipOf(el('span', { className: 'up-chip way' }, x.name), x.name, x.text));
    { // a hero: its passive and its automatic skill come first, each with its note on the mouse
      const d = hero ? heroDef(hero.id) : undefined;
      const c = battle.cmd?.id === u.id && !battle.cmd.down ? COMMANDS[battle.cmd.way] : undefined;
      if (d) ways.unshift(...(c ? [tipped(el('span', { className: 'up-chip way hero-perk' }, cmdArt(d), c.name), () => [commandLine(d, battle!.cmd!.strong ? 1 : 0)])] : []),
        tipOf(el('span', { className: 'up-chip way hero-perk' }, d.trait.name), `${d.trait.name}${everyOf(d)}`, d.trait.note));
    }
    if (!ways.length) ways.push(tipOf(el('span', { className: 'up-chip way' }, st.ranged ? '원거리' : '근접'), st.ranged ? '원거리' : '근접', st.ranged ? `사거리 ${st.range}에서 공격` : '가까이 붙어 싸움'));
    const chips: Node[] = [], hurts: Node[] = [];
    if (sold && army) {
      const t = shownTraits(army.seed, sold);
      for (const id of [...t.traits, ...t.scars]) chips.push(tipOf(el('span', { className: `up-chip ${traitClass(id)}` }, TRAITS[id].name), TRAITS[id].name, TRAITS[id].note));
    }
    if (u.wounded) { const w = sold?.wound ? WOUNDS[sold.wound] : null; hurts.push(tipOf(el('span', { className: 'up-chip wound' }, w ? w.name : '부상'), w ? w.name : '부상', w ? w.note : '다친 채 출전: 약해짐')); }
    const gear = u.equipment ? EQUIPMENT[u.equipment] : null;
    const gi = el('span', { className: 'up-gear-ic' }); if (u.equipment) gi.style.backgroundImage = equipArt(u.equipment);
    panel.replaceChildren(
      el('div', { className: 'up-pic' }, el('img', { src, alt: '' }), ...(picked.length > 1 ? [el('em', {}, `${picked.length}명 선택`)] : [])),
      el('div', { className: 'up-body' },
        el('div', { className: 'up-head' }, el('b', {}, name), el('small', {}, hero ? `장수 · 공훈 ${army ? armyMerit(army, hero) : ''}` : `${u.side === 'enemy' ? '적 · ' : ''}${name !== st.name ? `${st.name} · ` : ''}${st.tier ?? u.tier}티어${u.star ? ' ★' : ''}`)), // a named man: what he is, beside his name
        el('div', { className: 'up-hp' }, el('i'), el('span')),
        ...(u.shieldMax && !u.gen ? [el('div', { className: 'up-hp up-shield' }, el('i'), el('span'))] : []),
        el('div', { className: 'up-stats' }, ...stats.map(([k, v]) => el('span', {}, el('small', {}, k), el('b', {}, v)))),
        el('div', { className: 'up-gear' }, gi, el('span', {}, gear ? gear.name : '–'), ...(st.ammo !== undefined || st.quiver !== undefined ? [el('em', { className: 'up-ammo' })] : [])), // 탄창: what a thrower or a horse archer has left
        // each its own row, named: what the kind does, what the man is, where he is hurt
        ...([['특성', ways], ['기질', chips], ['부상', hurts]] as [string, Node[]][])
          .map(([k, xs]) => el('div', { className: 'up-row' }, el('small', {}, k), el('div', { className: 'up-chips' }, ...(xs.length ? xs : [el('span', { className: 'up-chip none' }, '–')])))))); // all three rows always: the panel keeps one height
    panel.querySelectorAll<HTMLElement>('.up-chips').forEach(foldChips); // many 기질·흉터: what fits, then +N
  }
  const frac = Math.max(0, Math.min(1, u.hp / u.maxHp));
  (panel.querySelector('.up-hp i') as HTMLElement).style.width = `${frac * 100}%`;
  panel.querySelector('.up-hp span')!.textContent = `${Math.ceil(u.hp)} / ${Math.round(u.maxHp)}`;
  const sh = panel.querySelector('.up-shield') as HTMLElement | null;
  if (sh) { (sh.firstChild as HTMLElement).style.width = `${100 * u.shieldHp! / u.shieldMax!}%`; sh.lastChild!.textContent = u.shattered ? '방패 부서짐' : `방패 ${Math.ceil(u.shieldHp!)} / ${u.shieldMax}`; }
  panel.querySelectorAll('.up-stats b')[5].textContent = String(u.kills ?? 0);
  panel.querySelectorAll('.up-stats b')[1].textContent = String(Math.round(defOf(u) * 10) / 10); // 성문지기 and the like come and go as it moves
  const ammo = panel.querySelector<HTMLElement>('.up-ammo');
  if (ammo) {
    const st = UNITS[u.kind], quiver = st.quiver !== undefined, left = Math.max(0, Math.floor(quiver ? u.arrows ?? 0 : u.ammo ?? 0)), most = quiver ? st.quiver! : Math.max(st.ammo!, left);
    const text = `${quiver ? '화살' : '투척'} ${left} / ${most}`;
    if (ammo.textContent !== text) ammo.textContent = text;
    ammo.classList.toggle('empty', left <= 0);
  }
}
/** 4장의 대장: the top bar shows once it has noticed the army (its foe one of ours, hurt, or one of ours this close). */
const bossAware = new WeakSet<Unit>(), BOSS_SPOT = 7;
/** 위임 부대 대기: the delegated squads have nobody to fight and the battle's work still wants a hand — told in the ribbon while it lasts, and once by a notice. */
let idleFrom = -1, idleIn: Battle | null = null, idleTold = false;
const IDLE_LINE: Record<IdleTask, (b: Battle) => string> = {
  seal: (b) => `${goalName('seal')} 남음`, cart: () => '수레 멈춤', banner: () => '깃발 점령 남음', task: () => '목표 지점 남음',
};
function idleTaskLine(b: Battle): string {
  const task = idleTask(b);
  if (idleIn !== b || !task) { idleIn = b; idleFrom = -1; idleTold = false; if (!task) return ''; }
  if (idleFrom < 0) idleFrom = b.t;
  if (b.t - idleFrom < STANCE.idleTell) return '';
  const line = `위임 부대 대기 · ${IDLE_LINE[task](b)}, 직접 보내세요`;
  if (!idleTold) { idleTold = true; toast(line); }
  return line;
}
function updateHud() {
  const b = battle;
  updateUnitPanel();
  { // the next-wave bar hangs just under the ribbon, however many lines the ribbon has (a goal's line makes it taller)
    // the lowest of what is shown up there (the ribbon, a boss's bar): its container has no height of its own, so each is measured
    const hud = $('hud').getBoundingClientRect();
    const low = Math.max(0, ...['isle', 'boss-bar'].map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e && !e.hidden).map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0).map((r) => r.bottom));
    if (low) document.documentElement.style.setProperty('--below-ribbon', `${Math.round(low - hud.top + 6)}px`);
  }
  const coast = coastFor(b), clash = clashFor(b);
  $('escort-focus').hidden = !b.cart;
  const foes = b.units.filter((u) => u.side === 'enemy' && !u.sideshow);
  // still to fall: those up, and those yet to rise (a shaman's or the general's call adds to it)
  const left_ = foes.filter((u) => !u.fallen).length + b.waves.slice(b.wave).reduce((n, w) => n + w.length, 0) + (b.pool?.length ?? 0);
  const wave = $('wave');
  const shields = wave.querySelector('.shields')!;
  if (shields.childElementCount !== b.waves.length) shields.innerHTML = b.waves.map(() => '<svg viewBox="0 0 24 28"><path d="M12 1 22 5v8c0 7-5 11.5-10 14C7 24.5 2 20 2 13V5z"/></svg>').join('');
  [...shields.children].forEach((sh, i) => sh.classList.toggle('done', i < b.wave));
  const left = b.waves.length - b.wave;
  const secs = Math.max(0, b.nextWave - b.t);
  const glass = wave.querySelector<HTMLElement>('.glass')!;
  glass.hidden = !!coast || !left || !Number.isFinite(secs); // 4장's set battles: no wave clock
  (shields as HTMLElement).style.display = coast || b.throne ? 'none' : '';
  const byCart = b.mode === 'escort' && b.nextWave === Infinity && left > 0; // 호송: the next wave waits on the cart, not the clock
  if (left && !byCart && !b.hunt && b.phase === 'fight' && !silentWave(b, b.wave) && secs <= 5 && secs > 0 && (hornedWave !== b.wave || hornedIn !== b)) { hornedWave = b.wave; hornedIn = b; sfx.horn(); } // 0.197: a horn five seconds before each wave
  const cartAt = byCart ? escortWaveAt(b.wave, b.waves.length) : 0, cartNow = byCart ? cartProgress(b) : 0;
  glass.style.setProperty('--p', `${(byCart ? Math.max(0, Math.min(1, (cartAt - cartNow) / (cartAt - escortWaveAt(b.wave - 1, b.waves.length) || 1))) : Math.min(1, secs / BATTLE.waveEvery)) * 100}%`);
  glass.querySelector('b')!.textContent = coast ? '' : byCart ? `${Math.round(cartAt * 100)}%` : String(Math.ceil(secs));
  wave.querySelector('.skull b')!.textContent = String(left_);
  wave.title = coast ? `검은왕관 수비군 · 남은 적 ${left_}` : `웨이브 ${b.wave}/${b.waves.length}` + (left ? (byCart ? ` · 수레 ${Math.round(cartAt * 100)}% 지점에서 다음 웨이브` : ` · 다음 ${Math.ceil(secs)}초`) : '') + ` · 남은 ${realmNow().foe} ${left_}`;
  const gen = foes.find((u) => (u.gen || u.captain) && !u.fallen && u.rising <= 0);
  const ch4 = !!(b.island.coastAssault || b.island.convoy || b.island.clash || b.island.street); // (왕궁 결전: the king's bar comes with the doors, as before)
  if (gen && ch4 && !bossAware.has(gen) && ((gen.foe && !gen.foe.fallen && gen.foe.side === 'ally') || gen.hp < gen.maxHp - 0.5 || b.units.some((o) => o.side === 'ally' && !o.fallen && Math.hypot(o.x - gen.x, o.z - gen.z) <= BOSS_SPOT))) bossAware.add(gen); // 4장: a captain's bar once it has seen the army (once seen, it stays)
  $('boss-bar').hidden = !gen || (ch4 && !bossAware.has(gen)) || (!!b.clash && !b.clash.out) || (!!b.throne && b.throne.phase < 2); // 왕궁 결전: the king's bar once the doors are down // 능선 대회전: the commander's bar once he rides out, the army close by the gate
  if (gen) {
    $('boss-bar').querySelector('b')!.textContent = gen.kind === 'crownKing' ? `검은왕관의 왕 · ${UNITS.crownKing.name}${b.throne?.shield ? ' (방벽)' : ''}` : gen.gen ? UNITS[gen.kind].name : `대장 · ${UNITS[gen.kind].name}`;
    $('boss-bar').classList.toggle('raged', !!gen.gen?.raged);
    $('boss-bar').classList.toggle('captain', !gen.gen && gen.kind !== 'crownKing');
    $('boss-bar').querySelector('span')!.style.width = `${(gen.hp / gen.maxHp) * 100}%`;
  }
  // a goal island shows how the task stands in the banner itself (the small line is hidden on a phone)
  { // 목표·전투 유형: its picture before the line, the old leading symbol dropped from the text
    const art = testing || tutorial ? '' : b.goal ? goalArt(b.goal) : b.mode ? modeArt(b.mode) : '';
    const state = b.goal ? goalState(b).text : b.mode ? modeState(b).text : '';
    const cv = convoyFor(b), sv = streetFor(b), tv = throneFor(b);
    const line = tv ? (() => { const s = throneStatus(tv);
      return s.phase === 1 ? `왕궁 결전 · 계단을 올라 대문을 부숴라 · 대문 ${Math.round(s.door * 100)}%` : s.shield ? `왕궁 결전 · 최후의 왕좌 · 사제를 쓰러뜨려 방벽을 깨라 (${s.priests}명 남음)` : `왕궁 결전 · 검은왕관의 왕을 쓰러뜨려라 · ${Math.round(s.king * 100)}%`; })() : sv ? (() => { const st = b.street!, f = frontDistrict(b), next = st.districts[f + 1], last = st.districts.length - 1;
      const marks = st.districts.map((d) => (d.ours ? '■' : '□')).join('');
      const doing = !next ? '' : f + 1 === last && !sv.captain.fallen ? ' · 근위대장을 쓰러뜨려라' : next.held > 0 ? ` · ${STREET.districts[f + 1].name} 점령 ${next.held.toFixed(0)}/${f + 1 === last ? STREET.finalCapture : STREET.capture}초` : ` · 다음: ${STREET.districts[f + 1].name}`;
      const threat = st.counter ? ` · ⚠ 반격 ${Math.max(0, st.counter.at - b.t).toFixed(0)}초` : f > 0 && st.districts[f].retake > 0 ? ` · ⚠ ${STREET.districts[f].name} 탈환 위기` : '';
      return `왕도 시가전 ${marks}${doing}${threat}${st.prisons.some((p) => p.freed) ? ` · 감옥 ${st.prisons.filter((p) => p.freed).length}/${st.prisons.length}` : ''}`; })() : cv ? `공성 자재 호위 · 수레 ${convoyCarts(b)}/${CONVOY.carts}대 · ${Math.round(convoyProgress(b) * 100)}% · ${cv.lineHit && !cv.lineDown ? `수비선 ${cv.line.filter((u) => !u.fallen).length}명` : modeState(b).text.split(' · ')[0].replace('⛟ ', '')}` : coast ? b.flag!.held > 0 ? `해안 관문 · 거점 점령 ${b.flag!.held.toFixed(1)}/${CHAPTER4_COAST_RULES.captureSeconds}초` : `해안 관문 · ${coastStatus(coast.policy)}` : clash ? (clash.commander.fallen ? `공성전 · 성문 군기 점령 ${b.flag!.held.toFixed(1)}/3초` : b.clash!.out ? `공성전 · ${COMMANDER_NAME} 출진!` : b.clash!.breached ? `공성전 · 성문 돌파! 안뜰의 ${COMMANDER_NAME}에게` : `공성전 · 성문 ${Math.round((b.clash!.gateHp ?? 0) / (b.clash!.gateMax ?? 1) * 100)}% · 망루 ${b.clash!.outposts?.filter((o) => o.taken).length ?? 0}/${b.clash!.outposts?.length ?? 0} 함락`) : testing ? '모의 전투' : tutorial ? (escapeBattle === 'gate' ? '불타는 성문' : '마지막 부두') : `${army.island}번째 섬 · ${state ? state.replace(/^\S+\s/, '') : b.island.bossLair ? REALMS[b.realm].lair : fieldName(b.island.field)}`;
    const head = $('isle').querySelector('b')!;
    let pic = head.querySelector<HTMLImageElement>('img.isle-pic'), words = head.querySelector<HTMLElement>('span.isle-text');
    if (!words) { pic = el('img', { className: 'isle-pic', alt: '' }) as HTMLImageElement; words = el('span', { className: 'isle-text' }); head.replaceChildren(pic, words); }
    if (art && !pic!.src.endsWith(art.split('/').pop()!)) pic!.src = art;
    pic!.hidden = !art;
    if (words.textContent !== line) words.textContent = line;
  }
  const waiting = testing || tutorial ? '' : idleTaskLine(b);
  $('isle').classList.toggle('task-wait', !!waiting);
  $('isle').classList.toggle('keep', !!(waiting || coast || b.goal || b.mode || b.sig) && !testing && !tutorial); // a goal island's ribbon tells how the task stands, so it stays
  // the ribbon carries one short line (its first sentence): a long note stretched the painted band out of shape; the whole note is in the briefing
  $('isle').querySelector('small')!.textContent = waiting ? waiting : coast ? '고지의 수비대장 처치' : b.sig ? sigLine(b) : b.mode === 'escort' ? '수레를 호위해 깃발까지' : b.goal ? goalNote(b.goal).split(/[.(]/)[0].trim() : b.mode ? (b.island.hillFort ? '언덕 위 진지 · ' : '') + MODES[b.mode].note : `웨이브 ${b.wave} / ${b.waves.length}`;
  for (const id of view.selected) if (b.units.find((u) => u.id === id)?.fallen) view.selected.delete(id);
  for (const c of document.querySelectorAll<HTMLElement>('#cards .uc[data-g], #hero-panel [data-g]')) {
    const us = cardUnits(c.dataset.g!);
    const fm = c.querySelector('.fm');
    if (fm) { const fs = new Set(us.filter((u) => !u.fallen).map((u) => u.form)); const f = fs.size === 1 ? [...fs][0] : null; showForm(fm, f && f !== 'base' ? f : null); }
    const up = us.filter((u) => !u.fallen);
    c.classList.toggle('down', !up.length);
    c.setAttribute('aria-pressed', String(up.length > 0 && up.every((u) => view.selected.has(u.id))));
    c.querySelector<HTMLElement>('.hp i')!.style.width = `${(us.reduce((n, u) => n + (u.fallen ? 0 : u.hp), 0) / us.reduce((n, u) => n + u.maxHp, 0)) * 100}%`;
    const n = c.querySelector('.n');
    if (n) n.textContent = String(up.length);
    const dg = c.querySelector<HTMLElement>('.dg');
    if (dg) { const k = up.filter((u) => u.danger).length; dg.hidden = !k; if (k && dg.dataset.k !== String(k)) { dg.dataset.k = String(k); dg.textContent = `위험 ${k}`; } }
    const tr = c.querySelector<HTMLElement>('.tr');
    if (tr) { // 지형 표시: the ground half the squad or more stands on
      const ts = up.map((u) => terrainAt(b, u.x, u.z)), half = (f: (t: ReturnType<typeof terrainAt>) => boolean) => ts.length > 0 && ts.filter(f).length * 2 >= ts.length;
      const marks = [half((t) => t.high > 0) ? '▲' : '', half((t) => t.tree) ? '♣' : '', half((t) => t.mud) ? '≈' : ''].join('');
      if (tr.dataset.m !== marks) {
        tr.dataset.m = marks;
        tr.replaceChildren(...[...marks].map((m) => el('i', { className: m === '▲' ? 'hi' : m === '♣' ? 'wood' : 'mud' }, m)));
        c.title = [marks.includes('▲') ? '고지: 아래 적에게 피해 증가, 사수 사거리 증가' : '', marks.includes('♣') ? '나무 곁: 화살 피해 감소' : '', marks.includes('≈') ? '진흙: 이동 느림' : ''].filter(Boolean).join(' · ');
      }
    }
    const sk = c.querySelector<HTMLElement>('.sk'), hu = us[0];
    if (sk && hu) { // 자동 기술: fills as it comes ready again
      const cd = heroDef(hu.armyId)?.every ?? 1, left = Math.max(0, (hu.hReady ?? 0) - b.t);
      sk.querySelector<HTMLElement>('i')!.style.width = `${(1 - left / cd) * 100}%`;
      sk.classList.toggle('ready', left <= 0);
    }
  }
  const alive = b.units.filter((u) => u.side === 'ally' && !u.fallen && !selfSteered(u)).length;
  $('sel-count').textContent = view.selected.size ? `${view.selected.size}명` : `${alive}명`;
  $('cards').querySelector('.all')?.setAttribute('aria-pressed', String(alive > 0 && view.selected.size === alive));
  { const f = selectedForm(); showForm($('form-btn').querySelector('.fi')!, f, view.selected.size ? '±' : '◇'); $('form-btn').classList.toggle('off', !view.selected.size); }
  { const f = selectedForm(), bar = $('form-bar'); bar.classList.toggle('off', !view.selected.size); for (const b of bar.querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-pressed', String(b.dataset.f === f)); }
  { const a = selectedAuto(); $('auto-btn').classList.toggle('off', !view.selected.size); $('auto-btn').setAttribute('aria-pressed', String(!!a && a !== 'mixed')); $('auto-btn').querySelector('small')!.textContent = a === 'line' ? '진형' : a === 'charge' ? '돌진' : a === 'mixed' ? '일부' : ''; }
  for (const c of $('cards').querySelectorAll<HTMLElement>('.uc[data-g]')) { const us = cardUnits(c.dataset.g!).filter((u) => !u.fallen); const t = c.querySelector<HTMLElement>('.ai-tag'); const m = us[0]?.autoMode; if (t) { t.hidden = !m || !us.every((u) => u.autoMode === m); t.textContent = m === 'charge' ? '돌진' : '진형'; } }
  { const h = selectedHold(); $('hold-btn').classList.toggle('off', !view.selected.size); $('hold-btn').setAttribute('aria-pressed', String(h === true)); $('hold-btn').querySelector('small')!.textContent = h === null && view.selected.size ? '일부' : ''; }
}

function select(ids: number[]) {
  view.selected.clear();
  if (marchPlaying) { updateGameCursor(); return; } // 행군 중: no orders yet
  for (const id of ids) { const u = battle?.units.find((x) => x.id === id); if (!u || !selfSteered(u)) view.selected.add(id); } // the hired company and the legion steer themselves
  updateGameCursor();
}

// 전투 단축키: a sheet in place of a toast, the fight paused while it is read
let keysWasPaused = false;
const keysMenu = $('keys-menu');
function showKeys(on: boolean) {
  if (on === !keysMenu.hidden) return;
  if (on) { keysWasPaused = paused; setPaused(true); keysMenu.hidden = false; }
  else { keysMenu.hidden = true; setPaused(keysWasPaused); }
}
$('keyboard-help').addEventListener('click', () => showKeys(!!keysMenu.hidden));
$('keys-close').addEventListener('click', () => showKeys(false));

const muteLabel = () => { $('mute').setAttribute('aria-label', sfx.muted ? '소리 켜기' : '소리 끄기'); $('mute').classList.toggle('off', sfx.muted); };
muteLabel();
$('mute').onclick = () => { sfx.toggle(); muteLabel(); };
// 소리 끄기 lives in 설정 now (the battle's top row keeps only 퇴각·설정·일시정지)
const muteAll = $<HTMLInputElement>('mute-all');
muteAll.checked = sfx.muted;
muteAll.onchange = () => { if (muteAll.checked !== sfx.muted) { sfx.toggle(); muteLabel(); } };
function setPaused(p: boolean) {
  if (landingPlaying && !p) return; // 상륙 연출 중: the fight starts once everyone is ashore
  paused = p;
  $('pause').classList.toggle('on', p);
  $('pause').setAttribute('aria-label', p ? '이어하기' : '일시정지');
}
$('pause').onclick = () => setPaused(!paused);
$('escort-focus').onclick = () => { const goal = battle.cart?.path.at(-1); if (goal) view.lookAt(goal.x, goal.z); };
$('rot-l').onclick = () => view.rotate(-1);
$('rot-r').onclick = () => view.rotate(1);

// ---------- the tutorial (from the title): a small army on a quiet island, a few steps on how to command ----------
// It has its own army and battle and never touches the saved run.
let tutorial = false;
const coarse = matchMedia('(pointer: coarse)').matches;
/** 부대 번호 두 번: the last number key pressed and when, for a double press. */
const lastSquadKey = { k: '', at: 0 }, SQUAD_FOCUS_MS = 450;
// Desktop uses fixed RTS mouse controls; the drag setting only changes touch controls.
/** Someone who has been here before (a run, a setting, a relic seen, the tutorial): any of the game's own keys in storage. */
const TUTORED = 'isles-tutored';
function firstVisit() {
  try {
    for (let i = 0; i < localStorage.length; i++) if (localStorage.key(i)?.startsWith('isles-')) return false;
    return true;
  } catch { return false; } // storage blocked: never force it on every visit
}
function tutored() { try { localStorage.setItem(TUTORED, '1'); } catch { /* storage blocked: this visit only */ } }
let tutFrozen: string | null = null;
/** 훈련 모드: a gold frame and badge on every screen of the tutorial, and the one thing to touch next glowing. */
function tutFocus(step: string | null) {
  if (step) document.body.dataset.tut = step; else { delete document.body.dataset.tut; delete document.body.dataset.coach; }
  let badge = document.getElementById('tut-badge');
  if (!badge) { badge = el('div', { id: 'tut-badge' }, '훈련 모드 · 저장되지 않음'); document.body.append(badge); }
  badge.hidden = !step;
}
/** A first visit: say what this is, and let them choose the short training or the real thing. */
function welcome() {
  showTitle();
  const overlay = el('div', { className: 'game-confirm-overlay tut-welcome' });
  const flow = ['성문 탈출', '마을에서 보충', '갈림길 선택', '야영지 정비', '부두 사수'];
  const go = (train: boolean) => { overlay.remove(); sfx.ui('ok'); if (train) startTutorial(); else tutored(); };
  overlay.append(el('section', { className: 'game-confirm-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '처음 오셨나요' },
    confirmCrest('star', '✦'), el('small', { className: 'game-confirm-kicker' }, '환영합니다'), el('h2', {}, '처음 오셨나요?'),
    el('p', {}, '용병 부대를 이끌고 섬들을 건너는 전략 게임입니다. 한 판은 이렇게 흘러갑니다.'),
    el('ol', { className: 'tut-flow' }, ...flow.map((t) => el('li', {}, t))),
    el('p', {}, '왕국이 무너지는 날, 부관의 안내를 따라 병사들을 이끌고 항구까지 탈출합니다. 약 5분이 걸립니다.'),
    el('div', { className: 'game-confirm-actions' },
      el('button', { type: 'button', onclick: () => go(false) }, '바로 시작'),
      el('button', { type: 'button', className: 'primary game-confirm-accept', onclick: () => go(true) }, '훈련 시작'))));
  document.body.append(overlay);
}
function startTutorial() {
  tutored();
  demo = false;
  skipEscapePrologue = false;
  army = newArmy(2, ['conscript', 'conscript', 'highlander', 'woodsman'], 4242, undefined, undefined, 'dead');
  army.heroes = [];
  army.soldiers.forEach(soldier => { soldier.squad = 1; });
  army.gold = 120;
  practiceBase = army.soldiers.length;
  army.route = escapeRoute(army.route);
  escapePromotion = undefined;
  go(army.route, 0);
  startTutorialBattle('gate');
}

function startTutorialBattle(place = escapeBattle) {
  escapeBattle = place;
  escapeEnter('select', false);
  escapeHarborAt = 0;
  practiceStage = null;
  demo = false;
  tutorial = true;
  recStop(); player = null;
  battle = startBattle(escapeIsland(place), army, 4242, false, false, undefined, escapeHost(place));
  tutFrozen = freeze(army);
  battle.tactics = [];
  battle.huts = undefined;
  battle.foeMight = place === 'gate' ? .46 : .67;
  battle.nextWave = Infinity;
  view.show(battle);
  show('hud');
  $('coach').hidden = true;
  $('retreat-flag').hidden = true;
  devWinButton();
  hideHudRelics();
  fighting = true;
  chargeTold = false;
  throwTold = false;
  bossTold.clear();
  setPaused(false);
  select([]);
  renderCards();
  escapeBattleHint();
}

function tutorialEnd(won: boolean) {
  practiceGuard(900);
  escapeHold = false;
  fighting = false;
  const harbor = escapeBattle === 'harbor';
  const message = !won ? '대장님, 다시 대열을 갖추고 밀려오는 약탈병을 막읍시다.'
    : harbor ? '모두 배에 올랐습니다, 대장님. 닻을 올리겠습니다.'
      : '성문을 빠져나왔습니다, 대장님. 길을 따라 마을로 가서 병력을 보충하시지요.';
  const next = $('coach-next');
  $('coach').hidden = false;
  $('coach-title').textContent = won ? (harbor ? '왕국 탈출' : '성문 돌파') : '다시 집결';
  const click = coarse ? '터치' : '우클릭';
  $('coach-text').textContent = !won ? '병사가 모두 쓰러지면 전투에서 집니다. 적을 먼저 공격하고 병사들을 흩어 두지 마십시오.'
    : harbor ? '원정에서는 장수를 모으고, 보스를 쓰러뜨려 교리를 얻습니다.'
      : `${coarse ? '부대 카드로 선택' : '드래그로 선택'} · ${click}으로 이동 · 적에게 ${click}하면 공격`;
  $('coach-hint').textContent = '';
  $('coach-step').textContent = won ? (harbor ? '훈련 완료' : '배운 것') : '패배';
  $('coach-skip').hidden = true;
  $('coach-exit').hidden = false;
  $('coach-exit').textContent = '훈련 종료';
  next.hidden = false;
  next.textContent = won ? (harbor ? '출항 ▶' : '지도로 ▶') : '다시 해보기';
  practiceHint(message, 'battle', '#coach-next');
  next.onclick = () => {
    $('coach').hidden = true;
    if (!won && tutFrozen) { army = thaw(tutFrozen); startTutorialBattle(); return; }
    tutorial = false;
    if (harbor) {
      showTitle();
      void beginExpedition(true);
      return;
    }
    here()!.cleared = true;
    delete army.route.tentative;
    // The tutorial guarantees a wounded survivor and a soldier eligible for the later lesson.
    const first = army.soldiers[0];
    first.hurt = true;
    first.wound = 'head';
    const promotion = PROMOTIONS[first.kind]![0];
    first.xp = Math.max(first.xp, promoteCost(first.kind, promotion));
    escapePromotion = { id: first.id, kind: first.kind };
    practiceStage = 'village';
    practiceMap();
  };
}
$('title-tutorial').onclick = startTutorial;

// ---------- 모의 전투: both sides set by hand from every kind in the codex, for trying the balance; nothing is kept but the setup ----------
type TestRow = [UnitKind, number, number, number?]; // kind, tier (the dead only), count, 장수: HERO_DEFS id (one of each)
type TestSetup = { ally: TestRow[]; foe: TestRow[]; field?: Field; auto?: boolean };
const TEST_GROUPS: [string, UnitKind[]][] = [
  ...(Object.keys(ORIGINS) as Origin[]).filter((o) => CH1_EXTRA_LIVE || (o !== 'f_bandits' && o !== 'f_pirates')).map((o): [string, UnitKind[]] => [ORIGINS[o].name, (Object.keys(UNITS) as UnitKind[]).filter((k) => UNITS[k].origin === o)]),
  ['망자', DEAD],
  ...(CH1_EXTRA_LIVE ? [['검은까마귀 도적단', [...BANDITS, 'varkan']], ['붉은돛 해적단', [...PIRATES, 'roque']]] as [string, UnitKind[]][] : []), // 꺼 둔 1장 세력은 모의전투에도 숨김
  ['침략자', RAIDERS],
  ['연맹군', treeKinds('south')],
  ['철왕국군', treeKinds('west')],
  ['백십자 용병연맹', treeKinds('white')],
  ['황금사자 왕가군', [...treeKinds('lion'), 'lionHound']],
  ['푸른늑대 칸국군', treeKinds('wolf')],
];
/** 모의전투: a tab's side, where a people is found as both (a played foe people as the army raises it, every foe host as met); none for the army's own peoples and 장수. */
const testGroupSide = (i: number): 'ally' | 'foe' | null => {
  const g = TEST_GROUPS[i]; if (!g) return null;
  if (i >= TEST_GROUPS.findIndex(([name]) => name === '망자')) return 'foe';
  return g[1].some((k) => isFoeOrigin(UNITS[k].origin)) ? 'ally' : null;
};
const TEST_KEY = 'isles-test';
let testSetup: TestSetup = (() => {
  try {
    const t = JSON.parse(localStorage.getItem(TEST_KEY) ?? '');
    // an older setup kept the allies as [kind, count]
    if (t?.ally && t?.foe) return { ally: t.ally.map((r: (string | number)[]) => (r.length === 2 ? [r[0], 1, r[1]] : r)), foe: t.foe, auto: t.auto === true, field: FIELD_LIST.includes(t.field) ? t.field : 'coast' };
  } catch { /* none yet */ }
  return { ally: [['conscript', 1, 6], ['crossbow', 1, 3]], foe: [['skeleton', 1, 8], ['archerSkel', 1, 3]], field: 'coast' };
})();
/** How strong one of the dead is at a tier: as when it rises on an island (the general by its own rule). */
const deadPower = (k: UnitKind, tier: number) => (BOSS_KINDS.has(k) ? (tier === 1 ? FOES.generalFirst : 1 + FOES.generalPerTier * (tier - 1)) : foePower(k, tier) * FOES.might);
let testing = false;
const testHasGrade = (k: UnitKind) => FOE_KINDS.includes(k) && !treeKind(k);
const testTotal = (list: TestRow[]) => list.reduce((sum, r) => sum + r[2], 0);
const saveTest = () => localStorage.setItem(TEST_KEY, JSON.stringify(testSetup));
/** A hero's picture on its card: a rider and his horse stand back a little so lance and banner stay in the frame. */
const heroZoom = (k: UnitKind) => UNITS[k].mounted ? 2.3 : 3.0;
const testPicture = (k: UnitKind, grade = 1, hero?: number) => el('img', { src: hero ? portrait(k, 0, 2.4, heroLook(hero)) : portrait(k, testHasGrade(k) ? grade : 0), alt: '', draggable: false });
const TEST_HEROES = '장수'; // the picker's tab of today's named heroes (HERO_DEFS), not the five old base kinds
const testRowName = (r: TestRow) => (r[3] ? heroDef(r[3])?.name ?? UNITS[r[0]].name : UNITS[r[0]].name);
let testPickSide: 'ally' | 'foe' | null = null;
let testGroup = 0;
let testTerrainReady = false;
function testRenderTerrain() {
  if (!testTerrainReady) {
    $('test-field').replaceChildren(...FIELD_LIST.map(f => {
      const card = el('button', { className: 'test-terrain-card', onclick: () => { testSetup.field = f; saveTest(); testRenderTerrain(); } },
        el('img', { src: terrainPortrait(makeIsland(4242, f)), alt: '', draggable: false }), el('span', {}, FIELDS[f].name));
      card.dataset.field = f;
      return card;
    }));
    testTerrainReady = true;
  }
  $('test-field').querySelectorAll<HTMLButtonElement>('button').forEach(card => {
    const on = card.dataset.field === testSetup.field;
    card.classList.toggle('on', on); card.setAttribute('aria-pressed', String(on));
  });
  $('test-field-note').textContent = FIELDS[testSetup.field ?? 'coast'].note;
}
function renderTestRoster() {
  saveTest();
  const row = (list: TestRow[], i: number) => {
    const r = list[i], name = testRowName(r), hero = !!r[3];
    const step = (d: number) => () => { r[2] = Math.max(1, Math.min(30, r[2] + d)); renderTestRoster(); };
    const grade = testHasGrade(r[0]) ? el('button', { className: 'test-grade', ariaLabel: `${name} 등급 변경`, onclick: () => { r[1] = r[1] % 3 + 1; renderTestRoster(); } }, `${r[1]}등급`) : null;
    return el('div', { className: 'test-row' }, testPicture(r[0], r[1], r[3]),
      el('div', { className: 'test-unit-copy' }, el('b', {}, name), ...(grade ? [grade] : []), ...(hero ? [el('small', {}, heroDef(r[3]!)?.weapon ?? '')] : [])),
      hero ? el('div', { className: 'test-qty' }, el('button', { className: 'del', ariaLabel: `${name} 삭제`, onclick: () => { list.splice(i, 1); renderTestRoster(); } }, '×')) : el('div', { className: 'test-qty' },
        el('button', { ariaLabel: `${name} 한 명 빼기`, disabled: r[2] <= 1, onclick: step(-1) }, '−'),
        el('b', {}, String(r[2])),
        el('button', { ariaLabel: `${name} 한 명 추가`, disabled: r[2] >= 30, onclick: step(1) }, '+'),
        el('button', { className: 'del', ariaLabel: `${name} 삭제`, onclick: () => { list.splice(i, 1); renderTestRoster(); } }, '×')));
  };
  for (const side of ['ally', 'foe'] as const) {
    const list = testSetup[side];
    $(`test-${side}`).replaceChildren(...list.map((_, i) => row(list, i)));
    $(`test-${side}-count`).textContent = `${testTotal(list)}명`;
  }
  $<HTMLButtonElement>('test-go').disabled = !testSetup.ally.length || !testSetup.foe.length;
}
function testCatalogCounts() {
  if (!testPickSide) return;
  const list = testSetup[testPickSide];
  $('test-picker-count').textContent = `${testTotal(list)}명 편성`;
  $('test-catalog').querySelectorAll<HTMLButtonElement>('button').forEach(card => {
    const count = card.dataset.hero ? list.filter(r => r[3] === Number(card.dataset.hero)).length : list.filter(r => r[0] === card.dataset.kind && !r[3]).reduce((n, r) => n + r[2], 0);
    const badge = card.querySelector<HTMLElement>('.test-added')!;
    badge.hidden = !count; badge.textContent = String(count);
    card.classList.toggle('on', count > 0);
  });
}
function renderTestCatalog() {
  const heroTab = TEST_GROUPS.length; // 장수 sits after the realms' tabs, its own list
  const firstFoe = TEST_GROUPS.findIndex(([name]) => name === '망자');
  const buttons = [...TEST_GROUPS.map(([name]) => name), TEST_HEROES].map((name, i) => {
    const kind = testGroupSide(i);
    const button = el('button', { className: `${i === testGroup ? 'on' : ''} ${kind ? `side-${kind}` : ''}`.trim(), onclick: () => { testGroup = i; renderTestCatalog(); } }, name);
    button.setAttribute('aria-pressed', String(i === testGroup));
    return button;
  });
  // 아군 병종 / 적 병종: a heading over each half, so a people found in both is never mistaken for the other
  $('test-groups').replaceChildren(el('div', { className: 'test-group-head ally' }, '아군 병종'), ...buttons.slice(0, firstFoe),
    el('div', { className: 'test-group-head foe' }, '적 병종'), ...buttons.slice(firstFoe, TEST_GROUPS.length), el('div', { className: 'test-group-head' }, '장수'), ...buttons.slice(TEST_GROUPS.length));
  if (testGroup === heroTab) {
    $('test-catalog').replaceChildren(...HERO_DEFS.map(d => {
      const card = el('button', { className: 'test-unit-card', ariaLabel: `${d.name} 추가`, onclick: () => {
        if (!testPickSide) return;
        const list = testSetup[testPickSide];
        if (!list.some(r => r[3] === d.id)) list.push([d.kind, 1, 1, d.id]);
        saveTest(); testCatalogCounts();
      } }, testPicture(d.kind, 1, d.id), el('span', { className: 'test-card-name' }, d.name), el('span', { className: 'test-added', hidden: true }));
      card.dataset.hero = String(d.id);
      card.oncontextmenu = (e) => { // 우클릭: 장수 빼기
        e.preventDefault();
        if (!testPickSide) return;
        const list = testSetup[testPickSide], i = list.findIndex(r => r[3] === d.id);
        if (i >= 0) { list.splice(i, 1); saveTest(); testCatalogCounts(); }
      };
      return card;
    }));
    $('test-catalog').scrollTop = 0;
    testCatalogCounts();
    return;
  }
  const side = testGroupSide(testGroup);
  $('test-catalog').replaceChildren(...TEST_GROUPS[testGroup][1].map(k => {
    const card = el('button', { className: 'test-unit-card', ariaLabel: `${UNITS[k].name} 추가`, onclick: () => {
      if (!testPickSide) return;
      const list = testSetup[testPickSide];
      const row = list.find(r => r[0] === k && r[1] === 1 && r[2] < 30 && !r[3]);
      if (row) row[2]++;
      else list.push([k, 1, 1]);
      saveTest(); testCatalogCounts();
    } }, testPicture(k), el('span', { className: 'test-card-name' }, UNITS[k].name), el('span', { className: 'test-added', hidden: true }),
      ...(side ? [el('em', { className: 'test-side-tag' }, side === 'ally' ? '아군' : '적')] : []));
    card.dataset.kind = k;
    if (side) card.classList.add(`side-${side}`);
    card.oncontextmenu = (e) => { // 우클릭: 한 명 빼기 (가장 마지막에 넣은 줄부터)
      e.preventDefault();
      if (!testPickSide) return;
      const list = testSetup[testPickSide];
      for (let i = list.length - 1; i >= 0; i--) if (list[i][0] === k && !list[i][3]) {
        if (--list[i][2] <= 0) list.splice(i, 1);
        saveTest(); testCatalogCounts(); return;
      }
    };
    return card;
  }));
  $('test-catalog').scrollTop = 0;
  testCatalogCounts();
}
function openTestPicker(side: 'ally' | 'foe') {
  testPickSide = side;
  testGroup = side === 'ally' ? 0 : TEST_GROUPS.findIndex(([name]) => name === '망자');
  $('test-picker-title').textContent = side === 'ally' ? '아군 병종 추가' : '상대 병종 추가';
  $('test-overview').hidden = true; $('test-footer').hidden = true; $('test-picker').hidden = false;
  renderTestCatalog();
}
function closeTestPicker() {
  testPickSide = null;
  $('test-picker').hidden = true; $('test-overview').hidden = false; $('test-footer').hidden = false;
  renderTestRoster();
}
function renderTest() {
  if (!testSetup.field || !FIELD_LIST.includes(testSetup.field)) testSetup.field = 'coast';
  $<HTMLInputElement>('test-auto').checked = !!testSetup.auto;
  testRenderTerrain();
  closeTestPicker();
}
$('title-test').onclick = () => { $('test-result').textContent = ''; renderTest(); show('test'); };
$('test-close').onclick = () => showTitle();
$('test-add-ally').onclick = () => openTestPicker('ally');
$('test-add-foe').onclick = () => openTestPicker('foe');
$('test-picker-done').onclick = closeTestPicker;
$<HTMLInputElement>('test-auto').onchange = () => { testSetup.auto = $<HTMLInputElement>('test-auto').checked; saveTest(); };
$('test-go').onclick = startTest;
function startTest() {
  demo = false;
  const seed = 1000 + Math.floor(Math.random() * 9000);
  army = newArmy(1, [], seed, undefined, undefined, 'dead');
  army.heroes = [];
  // each row of the allies is its own 부대 (from the third on, all in 3부대); a commander here is a plain soldier of its kind
  const tierOf = new Map<number, number>();
  for (const [, , , hero] of testSetup.ally) if (hero && heroDef(hero) && !army.heroes.some(h => h.id === hero)) joinHero(army, hero); // 장수: with its own passive and skill
  army.soldiers = testSetup.ally.filter(r => !r[3]).flatMap(([kind, tier, n], i) => [...Array(n)].map(() => { const id = army.nextId++; tierOf.set(id, tier); return { id, kind, xp: 0, squad: Math.min(3, i + 1), traits: [] }; })); // 모의 전투: every soldier 평범함, so a kind is tried as it is
  const foeRows = testSetup.foe.filter((r) => !r[3]); // 장수 on their side are added on their own, after
  const testRealm=foeRows.length?kindRealm(foeRows[0][0]):undefined;
  if(testRealm && inlandRealm(testRealm) && foeRows.every(([k])=>kindRealm(k)===testRealm))army.route.realm=testRealm;
  recStop(); player = null;
  battle = startBattle(testRealm && inlandRealm(testRealm) && army.route.realm === testRealm
    ? makeContinentalBattlefield(seed, testSetup.field ?? 'coast', undefined, false, testRealm)
    : makeIsland(seed, testSetup.field ?? 'coast'), army, seed);
  // the dead on our side: as strong as they would rise at that tier
  for (const u of battle.units) if (u.side === 'ally' && FOE_KINDS.includes(u.kind)) {
    u.tier = tierOf.get(u.armyId) ?? 1;
    u.power = deadPower(u.kind, u.tier);
    u.hp = u.maxHp = UNITS[u.kind].hp * u.power;
  }
  const host: UnitKind[] = [], tiers: number[] = [], powers: (number | undefined)[] = [];
  for (const [kind, tier, n] of foeRows) for (let i = 0; i < n; i++) { host.push(kind); tiers.push(FOE_KINDS.includes(kind) ? tier : 1); powers.push(FOE_KINDS.includes(kind) ? deadPower(kind, tier) : 1); }
  Object.assign(battle, { waves: [host], tiers: [tiers], powers: [powers], even: true, captain: -1, nextWave: 1, hunt: !!testSetup.auto, huts: undefined, tactics: [] }); // 모의 전투: no 적 전술 (협공·난타·기습), just the two hosts
  { // 상대 장수: at the first wave's grave, ready from the start
    const g = battle.island.graves[0], at = g ? toWorld(g) : { x: 0, z: 0 };
    testSetup.foe.filter((r) => r[3]).forEach((r, i) => addFoeHero(battle, r[3]!, at.x + (i % 3 - 1) * 0.9, at.z + Math.floor(i / 3) * 0.9));
  }
  view.show(battle);
  testing = true;
  show('hud'); devWinButton();
  hideHudRelics();
  $('test-quit').hidden = false;
  $('retreat-flag').hidden = true;
  fighting = true;
  paused = false;
  chargeTold = false; throwTold = false; bossTold.clear();
  setPaused(false);
  select(testSetup.auto ? [] : battle.units.filter(u => u.side === 'ally' && !u.fallen).map(u => u.id));
  renderCards();
}
/** Back to the setup, with how it went. */
function testEnd(won: boolean | null) {
  fighting = false;
  testing = false;
  $('test-quit').hidden = true;
  const side = (s: 'ally' | 'enemy') => {
    const us = battle.units.filter((u) => u.side === s), yet = s === 'enemy' ? battle.waves.slice(battle.wave).flat().length : 0; // not risen yet: still standing
    return `${us.filter((u) => !u.fallen).length + yet}/${us.length + yet}`;
  };
  $('test-result').textContent = `${won === null ? '중단' : won ? '아군 승리' : '상대 승리'} · 아군 ${side('ally')} · 상대 ${side('enemy')} · ${Math.round(battle.t)}초`;
  renderTest();
  show('test');
}
$('test-quit').onclick = () => testEnd(null);
/** 개발자 모드 전투에만: the battle won at once, to move on quickly. */
function devWinButton() { $('dev-win').hidden = !(army?.developerMode && !tutorial && !testing && !practiceStage); }
$('dev-win').onclick = () => { if (fighting && battle.phase !== 'over') forceWin(battle); };

// Campaign retreat flag: pause first, then choose a safe destination.
let retreatWasPaused = false;
const retreatMenu = $('retreat-menu');
$('retreat-flag').onclick = () => {
  if (!fighting || testing || tutorial) return;
  retreatWasPaused = paused;
  setPaused(true);
  retreatTexts();
  retreatMenu.hidden = false;
};
/** 퇴각 메뉴: what leaving costs. A limited run (승천 6단계부터) spends a 재도전 on it; with none left the only way out is to end the run. */
function retreatTexts() {
  const left = player ? Infinity : retriesLeft(army), none = left <= 0, cost = left < Infinity ? '재도전 1회 사용 · ' : '';
  const set = (id: string, name: string, line: string, off = false) => { const x = $<HTMLButtonElement>(id); x.querySelector('b')!.textContent = name; x.querySelector('small')!.textContent = line; x.disabled = off; };
  retreatMenu.querySelector('p')!.textContent = none ? '남은 재도전이 없습니다. 이 전투에서 지면 원정이 끝납니다.'
    : `이번 전투의 결과는 사라집니다.${cost ? ` 남은 재도전 ${left}회` : ''}`;
  set('retreat-restart', '전투 재시작', none ? '남은 재도전 없음' : cost.replace(/ · $/, ''), none);
  set('retreat-map', '지도 돌아가기', none ? '남은 재도전 없음' : cost.replace(/ · $/, ''), none);
  set('retreat-title', none ? '원정 포기' : '메인 메뉴', none ? '원정을 끝내고 타이틀로' : `${cost}원정은 저장됨`);
}
$('retreat-bug').onclick = () => { void saveBugFile(); };
$('retreat-cancel').onclick = () => {
  retreatMenu.hidden = true;
  setPaused(retreatWasPaused);
};
$('retreat-restart').onclick = () => {
  if (!beforeFight) return;
  if (!player && !spendRetry(army)) return;
  const wasPlayer = player; recStop(); player = null;
  army = thaw(beforeFight);
  if (!wasPlayer) keep('here'); // the 재도전 spent is kept at once
  attemptStart = army.runHistory?.elapsedMs ?? 0;
  chargeTold = false; throwTold = false; bossTold.clear();
  battle = fieldBattle(army);
  armMercs();
  view.show(battle);
  retreatMenu.hidden = true;
  show('hud'); devWinButton();
  hudRelics(); doctrineBanner();
  fighting = true;
  requestLock(); // 재시작 클릭으로도 전투 중 자동 가두기 유지
  setPaused(false);
  select([]);
  renderCards();
  updateHud();
  if (battle.island.coastAssault) landingIntro(battle); // 4장 상륙: the fleet comes in again, lands the army and rows away
  if (battle.island.clash) marchIntro(battle); // 능선 대회전: down from the gate again, the army marching up
  if (battle.island.throne) throneTour(battle, () => view.playThroneIntro());
    if (battle.island.convoy || battle.island.street) throneTour(battle, () => view.playRoadIntro()); // 숲길 호송·시가전: down the way first
  if (wasPlayer) { player = new Player(wasPlayer.r); replayRush = 0; toast('재생을 처음부터 다시 합니다'); } else recStart(beforeFight, __VERSION__, { ...DEV_FEATURES }, battleHash(battle));
};
$('retreat-map').onclick = () => {
  if (player) { location.reload(); return; } // 재생 중이던 남의 원정은 저장하지 않고 버린다
  if (beforeFight && !spendRetry(army)) return;
  if (beforeFight) army = thaw(beforeFight);
  retreatMenu.hidden = true;
  fighting = false;
  setPaused(false);
  showMap();
};
$('retreat-title').onclick = async () => {
  if (player) { location.reload(); return; }
  if (beforeFight && !spendRetry(army)) { // none left: leaving is losing
    if (!await confirmAbandonExpedition()) return;
    army = thaw(beforeFight); retreatMenu.hidden = true; fighting = false; setPaused(false);
    if (tracking()) archive(army, 'defeat');
    const h = army.runHistory; drop(); await showRunSummary(h); showTitle();
    return;
  }
  if (beforeFight) army = thaw(beforeFight);
  retreatMenu.hidden = true;
  fighting = false;
  setPaused(false);
  keep('here');
  showTitle();
};
// All Escape tutorial stages share one portrait and one visual input demonstration.
let practiceSaid = '', practiceGuardUntil = 0;
/** 화면이 막 바뀐 순간의 연타: a click left over from the screen before never presses what has just come up under it. */
const practiceGuard = (ms = 700) => { practiceGuardUntil = performance.now() + ms; };
window.addEventListener('click', (e) => {
  if (performance.now() >= practiceGuardUntil || $('practice-guide').hidden || (e.target as Element | null)?.closest?.('#settings, #practice-skip, #coach-exit')) return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
function practiceHint(message: string, focus: string, target?: string | (() => GuideGesture | undefined)) {
  if (!$('practice-guide').hidden && document.body.dataset.tut !== focus) practiceGuard();
  const again = !$('practice-guide').hidden && practiceSaid === message && typeof target === 'string'; // the same word again: the mark stays as it is
  practiceSaid = message;
  tutFocus(focus);
  $('practice-step').textContent = '부관';
  $('practice-text').textContent = message;
  const face = $<HTMLImageElement>('practice-adjutant');
  if (!face.getAttribute('src')) face.src = portrait('phalanx', 0, 3, 0, 256, undefined, 'head');
  $('practice-guide').hidden = false;
  document.body.classList.add('tut-guide');
  measureGuide();
  requestAnimationFrame(measureGuide);
  practicePointer ??= new TutorialPointer();
  if (again) return;
  if (typeof target === 'function') practicePointer.show(target);
  else if (target) practicePointer.show(() => guideTarget(target));
  else practicePointer.hide();
}

const measureGuide = () => {
  if (!$('practice-guide').hidden) document.body.style.setProperty('--tut-guide-b', `${Math.ceil($('practice-guide').getBoundingClientRect().bottom)}px`);
};
window.addEventListener('resize', measureGuide);

function hidePracticeGuide() {
  escapeHold = false;
  $('practice-guide').hidden = true;
  document.body.classList.remove('tut-guide');
  practicePointer?.hide();
}

function practiceMap() {
  practiceGuard();
  showMap();
  practiceHint(escapeMapHint(army.route.row), 'map', '#route .place.open');
}

function showEscapeStop(place: Place, resultText: string) {
  // 훈련: the same picture-book page a real event and camp use, so what is learnt here is what the campaign shows
  const event = place.type === 'event';
  const message = event
    ? '대장님, 피난민들이 짐을 옮기면 부두로 가는 샛길을 안내하겠답니다. 정찰을 먼저 보낼 수도 있습니다. 하나를 고르고 결정을 누르십시오.'
    : '대장님, 부상당한 병사를 간호할 수 있습니다. 부두에 가기 전에 먼저 상처를 돌보십시오.';
  const choices: { ic: string; title: string; chips: { t: string; c: 'g' | 'n' | 'b' }[]; outcome: string }[] = event ? [
    { ic: 'escort', title: '피난민의 짐을 함께 옮긴다', chips: [{ t: '부두로 가는 샛길', c: 'g' }], outcome: '피난민들이 돌담을 돌아가는 샛길을 안내했습니다.' },
    { ic: 'fast', title: '먼저 정찰을 보낸다', chips: [{ t: '부두 길·빈 야영지 발견', c: 'g' }], outcome: '정찰병이 부두로 이어지는 길과 빈 야영지를 찾아냈습니다.' },
  ] : [{ ic: 'pray', title: '부상자 간호', chips: [{ t: '부상자 모두 회복', c: 'g' }], outcome: '상처를 돌봤습니다. 이제 출전할 병사를 정비합니다.' }];
  $('village-title').textContent = place.title ?? (event ? '갈림길' : '야영지');
  bookStop({
    art: event ? 'assets/ui/ev-refugees.webp' : `assets/${realmArt('camp-night')}.webp`,
    kicker: event ? '무너진 왕국 · 사건' : '무너진 왕국 · 휴식',
    line: event ? '피난민들이 길가에 짐을 내려놓고 있다' : '버려진 야영지에 아직 불씨가 남아 있다',
    text: event ? '부두로 가는 샛길을 아는 피난민들이 도움을 청합니다. 정찰을 먼저 보내 길을 살필 수도 있습니다.' : '부두로 가기 전, 다친 병사들을 돌보고 대열을 정비할 시간입니다.',
    lead: '', go: '결정', leave: '계속',
    cards: place.stock > 0 ? choices.map(({ ic, title, chips }) => ({ ic, title, chips })) as BookCard[] : null,
    onGo: (i) => {
      if (!place.stock) return;
      place.stock = 0;
      const outcome = choices[i]?.outcome ?? '';
      if (event) { showStop(place, outcome); return; }
      for (const soldier of army.soldiers) { soldier.hurt = false; delete soldier.wound; }
      $('leave').hidden = false;
      practiceStage = 'roster';
      squadTab = 1;
      showSetup(false);
      escapeRosterHint();
    },
    resultHead: event ? '길이 열렸다' : '정비 완료', result: resultText,
  });
  $('leave').hidden = !event || place.stock > 0;
  $<HTMLButtonElement>('leave').disabled = false;
  practiceHint(place.stock ? message : `${resultText} 대장님, 계속 가시지요.`, 'stop',
    place.stock ? () => { // a choice first, then its 결정 button
      return guideTarget(document.querySelector('#village-hire .evb-card.picked') ? '#village-hire .evb-go' : '#village-hire .evb-card');
    } : '#leave');
  practiceGuard();
}

function escapeRosterReady() {
  const promoted = army.soldiers.find(soldier => soldier.id === escapePromotion?.id);
  return !!promoted && promoted.kind !== escapePromotion?.kind && army.soldiers.every(soldier => squadOf(soldier) > 0);
}

function escapeRosterHint() {
  const promoted = army.soldiers.find(soldier => soldier.id === escapePromotion?.id);
  $<HTMLButtonElement>('back').disabled = !escapeRosterReady();
  if (promoted?.kind === escapePromotion?.kind) {
    practiceHint('대장님, 성문 전투에서 경험을 쌓은 병사가 있습니다. 병사 카드의 「승급」을 누르십시오.', 'roster-promote', '#setup .slot-promote');
  } else if (!escapeRosterReady()) {
    practiceHint('승급했습니다, 대장님. 대기 중인 병사를 출전 부대로 끌어다 놓으십시오. 카드를 두 번 눌러도 배치할 수 있습니다.', 'roster', () => {
      const from = guidePoint('#setup .reserve .slot, #setup .bench .slot, #setup #reserve .slot');
      const to = guidePoint('#setup .sq-tabs button[aria-selected="true"]');
      return from && to ? { from, to } : (to && { from: to });
    });
  } else practiceHint('전원이 출전할 준비를 마쳤습니다. 대장님, 부두로 가시지요.', 'roster-go', '#back');
}

function escapeBattleHint() {
  const harbor = escapeBattle === 'harbor';
  const actions = {
    select: harbor ? '대장님, 피난선 앞에 병사들을 모으십시오.' : '왕국이 무너졌습니다, 대장님. 화면에서 드래그해 살아남은 병사들을 선택하십시오.',
    move: harbor ? '대장님, 부두 입구의 금색 원을 우클릭해 방어선을 세우십시오.' : '대장님, 성문 앞의 빈 길을 우클릭해 병사들을 이동시키십시오.',
    attack: '대장님, 약탈병입니다. 보이는 적을 우클릭해 공격하십시오.',
    fight: harbor ? '대장님, 피난민들이 승선할 때까지 버티십시오.' : '대장님, 약탈병을 물리치고 성문을 벗어나십시오.',
  };
  const touch = coarse && escapePhase === 'select';
  const text = touch ? '대장님, 아래 부대 카드를 눌러 병사들을 선택하십시오.' : actions[escapePhase].replace('우클릭', coarse ? '터치' : '우클릭');
  practiceHint(escapeLost ? `대장님, 먼저 병사들을 다시 선택하십시오. ${coarse ? '아래 부대 카드를 누르면' : '드래그하면'} 됩니다.` : text, 'battle', escapePhase === 'fight' ? undefined : escapeGesture);
}

/** The next lesson given: what it needs of the field is set going only now. */
function escapeEnter(phase: typeof escapePhase, say = true) {
  escapePhase = phase;
  escapeShownAt = performance.now();
  escapeDone = escapeHold = escapeLost = false;
  escapeNextAt = 0;
  if (!say) { escapeEarly = false; return; }
  if (phase === 'attack' || phase === 'fight' && escapeBattle === 'harbor') battle.nextWave = battle.t + 1.1;
  if (phase === 'fight' && escapeBattle === 'harbor') { escapeHarborAt = battle.t + 28; view.boardStart(battle.t); }
  escapeBattleHint();
  if (phase === 'move' && escapeEarly) { escapeEarly = false; escapeDone = true; } // already sent off while being praised
}
const ESCAPE_READ = 2600, ESCAPE_PRAISE = 1500, ESCAPE_WALK = 6000;
/** The lesson is learnt: said so, and the next comes after a breath. */
function escapeLearnt(said: string) {
  escapeNextAt = Math.max(performance.now() + ESCAPE_PRAISE, escapeShownAt + ESCAPE_READ);
  practiceHint(said, 'battle');
}

function escapeGesture(): GuideGesture | undefined {
  const living = allies();
  if (!living.length) return;
  if (escapePhase === 'select' || escapeLost) {
    if (coarse) {
      const from = guidePoint('#cards .uc:not(.all)');
      return from && { from };
    }
    const points = living.map(u => view.screenOf(u));
    const from = { x: Math.min(...points.map(p => p.x)) - 46, y: Math.min(...points.map(p => p.y)) - 56 };
    const to = { x: Math.max(...points.map(p => p.x)) + 46, y: Math.max(...points.map(p => p.y)) + 34 };
    if (from.x < 0 || from.y < 0 || to.x > innerWidth || to.y > innerHeight) return; // the camera still on its way to them
    return { from, to, box: true };
  }
  if (escapePhase === 'attack') {
    const foe = battle.units.find(u => u.side === 'enemy' && !u.fallen && u.rising <= 0);
    return foe && { from: view.screenOf(foe), secondary: true };
  }
  const home = toWorld(battle.island.camp), enemy = toWorld(battle.island.graves[0]);
  const n = escapeBattle === 'gate' ? .29 : .19;
  return { from: view.screenOf({ x: home.x + (enemy.x - home.x) * n, z: home.z + (enemy.z - home.z) * n }), secondary: true };
}

function escapeBattleTick() {
  if (!tutorial || battle.phase === 'over') return;
  const now = performance.now();
  if (escapeNextAt) {
    if (now >= escapeNextAt) escapeEnter(escapePhase === 'select' ? 'move' : escapePhase === 'move' && escapeBattle === 'gate' ? 'attack' : 'fight');
  } else if (escapePhase === 'select') {
    if (view.selected.size) escapeLearnt('잘하셨습니다, 대장님. 금색 원이 켜진 병사들이 명령을 기다립니다.');
  } else if (escapePhase === 'move' && escapeDone) { // once they have got there (or walked long enough)
    const us = allies(), x = us.reduce((n, u) => n + u.x, 0) / (us.length || 1), z = us.reduce((n, u) => n + u.z, 0) / (us.length || 1);
    if (!escapeStill.since) escapeStill = { at: now, x, z, since: now };
    else if (now - escapeStill.at > 500) {
      const moved = Math.hypot(x - escapeStill.x, z - escapeStill.z);
      if ((moved < 0.12 && now - escapeStill.since > 1200) || now - escapeStill.since > ESCAPE_WALK) escapeLearnt('좋습니다, 대장님. 병사들이 자리를 잡았습니다.');
      else escapeStill = { ...escapeStill, at: now, x, z };
    }
  } else if (escapePhase !== 'fight') {
    if (escapeLost !== !view.selected.size) { escapeLost = !view.selected.size; escapeBattleHint(); } // let go of them: chosen again first
    // 공격을 배우기 전에 싸움이 끝나지 않게: the field holds still once the foe is near, until the order is given
    if (escapePhase === 'attack' && !escapeHold) {
      const us = allies();
      escapeHold = battle.units.some((f) => f.side === 'enemy' && !f.fallen && f.rising <= 0 && us.some((u) => Math.hypot(u.x - f.x, u.z - f.z) < 4.5));
    }
  }
  if (escapeBattle === 'harbor' && escapeHarborAt) {
    const seconds = Math.max(0, Math.ceil(escapeHarborAt - battle.t));
    $('practice-step').textContent = `부관 · 승선까지 ${seconds}초`;
    if (!seconds) forceWin(battle);
  }
}

function escapeOrder(foe: boolean) {
  if (!tutorial || !view.selected.size) return;
  if (escapeNextAt) { if (escapePhase === 'select') { escapeEarly = true; escapeStill.since = 0; } return; }
  if (escapePhase === 'move' && !escapeDone) {
    escapeDone = true; escapeStill.since = 0;
    practicePointer?.hide();
  } else if (escapePhase === 'attack' && foe) {
    escapeHold = false;
    escapeLearnt('바로 그것입니다, 대장님! 병사들이 약탈병에게 달려듭니다.');
  }
}

$('coach-exit').onclick = () => showTitle();
$('practice-skip').onclick = () => showTitle();

function toast(text: string) {
  const notice = $('toast');
  notice.textContent = text;
  notice.classList.toggle('battle-toast', fighting);
  notice.style.removeProperty('top'); notice.style.removeProperty('bottom');
  notice.hidden = false;
  // a battle notice never sits on the 다음 적 countdown or the banners above it: if it would, it moves just under them
  if (fighting) {
    const n = notice.getBoundingClientRect();
    const low = [...document.querySelectorAll<HTMLElement>('.wave-countdown, #isle, #boss-bar')].filter((e) => !e.hidden && e.getClientRects().length > 0)
      .map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0 && r.bottom > n.top && r.top < n.bottom).reduce((m, r) => Math.max(m, r.bottom), 0);
    if (low > 0) { notice.style.setProperty('top', `${Math.round(low + 6)}px`, 'important'); notice.style.setProperty('bottom', 'auto', 'important'); }
  }
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    notice.hidden = true;
    notice.classList.remove('battle-toast');
  }, 2500);
}

// ---------- end of an island ----------
/** 4장 전투 준비 화면: 목표 / 추가 목표 / 참고, a line each (empty ones left out). */
function mission(goal: string, bonus: string, note: string) {
  const row = (label: string, text: string, cls: string) => text ? `<span class="ms-row ${cls}"><b>${label}</b>${text}</span>` : '';
  return `<small class="note mission">${row('목표', goal, 'goal')}${row('추가 목표', bonus, 'bonus')}${row('참고', note, 'tip')}</small>`;
}
/** 결과 화면의 탭 셋: 결과 (what the page always showed), 가한 피해, 받은 피해. Each hero that fought has its own row, the soldiers
 *  one by kind, the hired blades one; the coalition of 4장 is not ours. No damage on record: the page as it was, no tabs. */
function damageTabs(b: Battle, basic: Node[]): Node[] {
  if (!army) return basic;
  const a = army, rows = new Map<string, { name: string; hero: boolean; dealt: number; got: number; n: number }>();
  for (const u of b.units) {
    if (u.side !== 'ally' || u.legion) continue;
    const hero = u.hero ? a.heroes.find((h) => h.id === u.armyId) : undefined;
    const key = u.merc ? 'merc' : u.hero ? `h${u.armyId}` : `k${u.kind}`;
    const name = u.merc ? '계약 용병' : hero ? hero.name : UNITS[u.kind].name;
    const r = rows.get(key) ?? { name, hero: !!u.hero, dealt: 0, got: 0, n: 0 };
    r.dealt += u.dealt ?? 0; r.got += u.got ?? 0; r.n++; rows.set(key, r);
  }
  const all = [...rows.values()].map((r) => ({ ...r, name: !r.hero && r.n > 1 ? `${r.name} ×${r.n}` : r.name }));
  const report = doctrineReport(b);
  if (!report.length && !all.some((r) => r.dealt + r.got > 0)) return basic;
  const home = el('div', { className: 'end-tab-pane' }, ...basic);
  // the pages laid one over another, the window as tall as the tallest: a tab changes what shows, never where the buttons are
  const pane = (k: 'dealt' | 'got') => {
    const sorted = all.filter((r) => r[k] > 0).sort((x, y) => y[k] - x[k]), top = sorted[0]?.[k] || 1, sum = sorted.reduce((n, r) => n + r[k], 0);
    const list = el('div', { className: `meter-list ${k}` }, ...sorted.map((r) => el('div', { className: `meter-row${r.hero ? ' hero' : ''}` },
      el('span', { className: 'meter-name', textContent: r.name }),
      el('span', { className: 'meter-bar' }, el('i', { style: `width:${(100 * r[k] / top).toFixed(1)}%` })),
      el('span', { className: 'meter-num', textContent: `${Math.round(r[k])} · ${Math.round(100 * r[k] / sum)}%` }))));
    if (!sorted.length) list.append(el('p', { className: 'meter-none', textContent: '기록 없음' }));
    return el('div', { className: 'end-tab-pane meter' }, list);
  };
  const panes = [home, pane('dealt'), pane('got')];
  const labels = ['결과', '가한 피해', '받은 피해'];
  if (report.length) {
    labels.push('교리');
    panes.push(el('div', { className: 'end-tab-pane meter' },
      el('div', { className: 'meter-list doc-report' }, ...report.map(d =>
        el('div', {}, el('b', {}, `${DOCTRINES[d.id].name} ${d.tier}단계`),
          el('strong', {}, `적용 ${d.members}명 · ${d.action}`),
          el('small', {}, DOCTRINES[d.id].steps[d.tier - 1][0]))))));
  }
  const tabs = labels.map((t, i) => el('button', { type: 'button', className: 'meter-tab', title: 'Q · E로 탭 이동' }, ...(i === 0 ? [el('kbd', { className: 'tab-key' }, 'Q')] : []), t, ...(i === panes.length - 1 ? [el('kbd', { className: 'tab-key' }, 'E')] : [])));
  const show = (i: number) => { tabs.forEach((t, j) => t.classList.toggle('on', i === j)); panes.forEach((p, j) => p.classList.toggle('off', i !== j)); };
  tabs.forEach((t, i) => { t.onclick = () => { if (!t.classList.contains('on')) { sfx.ui('tab'); show(i); } }; });
  show(0);
  const bar = el('div', { className: 'meter-tabs end-tabs' }, ...tabs);
  // Q 왼쪽 · E 오른쪽: through the tabs from the keyboard, while this page is up (it goes once the bar is off the page)
  const onKey = (e: KeyboardEvent) => {
    if (!bar.isConnected) { removeEventListener('keydown', onKey); return; }
    if ((e.code !== 'KeyQ' && e.code !== 'KeyE') || e.repeat || e.ctrlKey || e.altKey || e.metaKey || !promotionOverlay.hidden || document.querySelector('.game-confirm-overlay')) return;
    const at = tabs.findIndex((t) => t.classList.contains('on')), to = Math.max(0, Math.min(tabs.length - 1, at + (e.code === 'KeyE' ? 1 : -1)));
    e.preventDefault(); if (to !== at) tabs[to].click();
  };
  setTimeout(() => addEventListener('keydown', onKey), 0);
  return [bar, el('div', { className: 'end-tab-stack' }, ...panes)];
}
function finish(won: boolean) {
  fighting = false;
  // A route node is complete only after its encounter is actually won.
  const completedPlace = here();
  if (won && completedPlace && isCombatPlace(completedPlace)) completedPlace.cleared = true;
  if (won && completedPlace?.type === 'boss' && army.route.chapter <= 3 && !army.developerMode) noteFoeBoss(localStorage, realmOf(army.route), clearedLevel()); // 적 세력 해금: its boss down once more
  endingTrack = won && completedPlace?.throne ? 'crownEnding' : null;
  if (won && completedPlace?.throne) void playStory('ending'); // 왕궁 결전: the ending's three scenes, over the results
  const storyFight = !!completedPlace?.storyWin; // a meeting turned fight: only its promised prize, no spoils of its own
  const storyGot = won && completedPlace ? storyPrize(army, completedPlace) : null;
  if (storyGot?.length) historyAction(army, `이야기 전투 승리 · ${storyGot.map(gainText).join(' · ')}`);
  const cartsHome = won && completedPlace?.convoy ? convoyCarts(battle) : null; // 공성 자재 호위: what the siege gets
  if (cartsHome !== null) army.route.ch4 = { ...army.route.ch4, carts: cartsHome };
  const sb = won && completedPlace?.street ? streetFor(battle) : undefined; // 시가전: the freed who lived join as soldiers (room allowing)
  const freedJoin = sb ? (() => { let n = 0; for (const p of freedSoldiers(sb, () => army.nextId++)) { const kind = asSoldierKind(p.kind); if (!kind || !hasRoom(army)) continue; army.soldiers.push({ id: p.id, kind, xp: 0, squad: 0, joinedAt: army.island }); n++; } return n; })() : 0; // 시가전: the freed who lived join as soldiers, waiting at camp (room allowing)
  const res = result(battle);
  const readyBefore = new Set(army.soldiers.filter((x) => promotions(x).length));
  if (won && battle.boss && !practiceStage) beatBosses(battle.units.filter((u) => u.side === 'enemy' && u.gen).map((u) => u.kind)); // 보스 패턴 안내: this one is known now
  const rep = settle(army, res, battle.boss, battle.elite, battle.goal, storyFight);
  if (won && completedPlace?.type === 'boss' && army.route.chapter <= 3 && !army.developerMode && !practiceStage && !tutorial) { // 해금: the next chapter draws on what this boss opens
    const at = army.route.chapter;
    if (poolNow() < at) { notePool(localStorage, at); poolNews = at; }
    if (army.pool !== undefined && army.pool < at) army.pool = at;
  }
  if (practiceStage || tutorial) army.loot = undefined; // the lessons teach the spoils on their own path
  const firstName = rep.firstName;
  if (firstName) setTimeout(() => { void showFirstName(firstName); }, 700); // over the result, once it has come up
  // soldiers that earned a promotion in this fight (the rest still waiting are only counted)
  const ready = army.soldiers.filter((x) => promotions(x).length);
  const fresh = new Set(ready.filter(x => !readyBefore.has(x)));
  const next = $<HTMLButtonElement>('next'), again = $<HTMLButtonElement>('again'), body = $('end-body'), title = $('end-title');
  const finale = won && !!completedPlace?.throne; // 왕궁 결전: the run ends here, nothing more to choose (a developer's run too)
  if (finale) { army.loot = undefined; army.offer = undefined; army.docOffer = undefined; army.bossGift = undefined; }
  const done = won && (campaignWon(army) || finale);
  if (done && army.route.chapter === 3 && army.endAt3) { endingTrack = 'crownHome'; void playStory('home'); } // the plain ending's scenes, over the results
  if (tracking()) recordAttempt(army, res, rep, ((army.runHistory?.elapsedMs ?? 0) - attemptStart) / 1000, enemiesMet(battle, coastFor(battle) ? coastHost().waves.flat() : clashFor(battle) ? clashHost().waves.flat() : convoyFor(battle) ? convoyHost().waves.flat() : streetFor(battle) ? streetHost().waves.flat() : throneFor(battle) ? throneHost().waves.flat() : battle.waves.flat()));
  if (won && !army.developerMode) for (const key of rep.fallenLegends ?? []) loseLegend(localStorage, key); // 전설의 용사: fallen in a won fight, gone for good
  if (done && !army.developerMode) noteCleared(army.level ?? 1); // 승천: the next level opens
  const legendPick = done && !army.developerMode ? army.soldiers.filter(canBeLegend) : [];
  let runOver = false;
  if (done) { if (tracking()) { archive(army, 'clear'); army.runHistory!.ended ??= Date.now(); } drop(); }
  else if (!won) { // a lost fight is fought again from where it began: the army as it marched in, the save at the place
    runOver = !!beforeFight && !player && !spendRetry(army); // 승천 6단계부터: no 재도전 left, so the run ends here
    if (runOver) { army = thaw(beforeFight!); if (tracking()) archive(army, 'defeat'); drop(); }
    else if (beforeFight) { const history = army.runHistory; army = thaw(beforeFight); if ((coastFor(battle) || clashFor(battle) || convoyFor(battle) || streetFor(battle) || throneFor(battle)) && history) army.runHistory = history; keep('here'); } else drop();
  } else keep('map');
  if (won) { // told once the report is closed and the chart is back
    if (rep.dead.length) wantTip('death');
    if (rep.recovered.fought.length || rep.recovered.reserve.length) wantTip('recover');
    if (rep.scarred?.length) wantTip('scar');
    if (rep.newHero) wantTip('hero');
  }
  if (!army.developerMode && rep.found) noteRelic(localStorage, rep.found);
  if (!army.developerMode && rep.foundEquipment) noteEquipment(localStorage, rep.foundEquipment);
  $('recruit').hidden = true;
  // one small window at a time, in the middle of the screen: what happened, then the find, each skill, the new hero
  const steps: (() => void)[] = [];
  const page = (head: string, ...kids: Node[]) => {
    title.textContent = head; body.replaceChildren(...kids);
    body.classList.remove('enter', 'settled'); void body.offsetWidth; body.classList.add('enter');
    // 등장 애니메이션이 가끔 첫 장면(투명)에서 멈춰 보이는 일이 있어, 끝날 시간이 지나면 최종 상태로 고정
    clearTimeout(settleTimer); settleTimer = setTimeout(() => body.classList.add('settled'), 900);
  };
  const fieldAllies = battle.units.filter((u) => u.side === 'ally');
  // 원칙 8: a loss told against this army — who fought, who waited at camp, how many came at them
  const ownField = fieldAllies.filter((u) => !u.hero && !u.legion && !u.merc), outIds = new Set(ownField.map((u) => u.armyId));
  const lossCtx: LossContext | undefined = won || !army ? undefined : { field: ownField.map((u) => u.kind), bench: army.soldiers.filter((s) => !outIds.has(s.id)).map((s) => s.kind),
    cap: musterFor(completedPlace?.field ?? 'coast', army.route.chapter, army.route.row), ready: army.soldiers.filter((s) => outIds.has(s.id) && promotions(s).length).length,
    ours: fieldAllies.filter((u) => !u.legion).length, foes: battle.units.filter((u) => u.side === 'enemy').length };
  const goalLost = !!(battle.shrine && battle.shrine.hp <= 0), lostShare = fieldAllies.length ? fieldAllies.filter((u) => u.fallen).length / fieldAllies.length : 0;
  // a loss alone is explained, in figures; the objective lost with the army standing is its own answer
  const tally = battle.tally ?? newTally(), goalOnly = goalLost && lostShare < 0.5;
  const facts = lossCtx && !goalOnly ? lossFacts(tally, lossCtx) : [], nextLine = won ? null : goalOnly ? '지킬 곳 가까이에 병력 두기' : lossCtx ? nextMove(tally, lossCtx) : null;
  const whyEl: HTMLElement[] = [...(facts.length ? [el('div', { className: 'loss-facts' }, ...facts.map((f) => el('div', {},
      ...(f.foe ? [el('img', { src: portrait(f.foe), alt: '' })] : []), el('small', {}, f.label), el('b', {}, f.n))))] : []),
    ...(nextLine ? [el('p', { className: 'loss-next' }, el('b', {}, '다음엔'), nextLine)] : [])];
  const tabbed = (head: string, ...kids: Node[]) => page(head, ...damageTabs(battle, kids)); // 결과 · 가한 피해 · 받은 피해
  steps.push(() => {
    if (!won) return tabbed(battle.shrine && battle.shrine.hp <= 0 ? (battle.mode === 'escort' ? '수레 파괴' : '성당 함락') : '패배',
      el('p', { className: 'lost' }, runOver ? '재도전을 모두 썼습니다. 원정이 여기서 끝났습니다.' : beforeFight ? `재도전하면 전투 전 부대로 다시 싸웁니다${retriesLeft(army) < Infinity ? ` · 재도전 ${retriesLeft(army)}회 남음${retriesLeft(army) ? '' : ' (다음에 지면 원정 종료)'}` : ''}` : '원정이 끝났다'), ...whyEl);
    const kills = [...res.kills.values(), ...res.heroKills.values()].reduce((a, b) => a + b, 0);
    const prize = (cls: string, art: string, n: string, label: string) =>
      el('div', { className: `prize ${cls}` }, el('span', { className: 'art', innerHTML: art }), el('b', {}, n), el('small', {}, label));
    const line = (cls: string, ...kids: (Node | string)[]) => el('p', { className: cls }, ...kids);
    tabbed(completedPlace?.coastAssault ? '4장 1번 노드 클리어!' : completedPlace?.convoy ? '4장 2번 노드 클리어!' : completedPlace?.clash ? '4장 3번 노드 클리어!' : completedPlace?.street ? '4장 4번 노드 클리어!' : completedPlace?.throne ? '4장 최종 노드 클리어!' : done ? `${army.route.chapter}장 클리어!` : battle.boss ? `${bossName()} 격파` : battle.goal ? `${goalName(battle.goal)} 성공` : battle.mode ? `${MODES[battle.mode].name} 성공` : `승리 · ${army.island - 1}번째 섬`,
      el('div', { className: `prizes${storyFight ? ' two' : ''}` },
        ...(storyFight ? [] : [prize('gold', PRIZE_ART.gold, `+${rep.gold}`, '금화')]),
        prize('kills', PRIZE_ART.kills, String(kills), '처치'),
        prize('xp', PRIZE_ART.xp, `+${[...res.xp.values()].reduce((a, b) => a + b, 0)}`, '경험치')),
      ...gainStrip(rep, fresh),
      el('div', { className: 'scroll' },
        ...(storyGot ? [el('div', { className: 'end-story' }, resultView({ head: '약속된 보상', line: '싸움에서 이겨 약속된 것을 손에 넣었다. 이 싸움에는 따로 전리품이 없다.', gains: storyGot }, '⚔ 이야기 전투'))] : []),
        ...(completedPlace?.coastAssault ? [el('div',{className:'run-clear-message'},el('b',{},'해안 관문을 돌파했습니다.'),el('p',{},'해안 교두보나 연합 마을에서 숨을 고른 뒤 숲길로 공성 자재를 호송하세요.'))] : []),
        ...(completedPlace?.street ? [el('div',{className:'run-clear-message'},el('b',{},'왕궁 광장을 장악했습니다.'),el('p',{},(freedJoin ? `해방한 포로 ${freedJoin}명이 대기 병사로 합류했습니다. ` : '') + '마지막 야영에서 정비한 뒤 왕궁 결전에 나서세요.'))] : []),
        ...(cartsHome !== null ? [el('div',{className:'run-clear-message'},el('b',{},`수레 ${cartsHome}/${CONVOY.carts}대가 성벽 아래에 도착했습니다.`),el('p',{},cartsHome ? `공성전의 첫 충차 ${cartsHome}대가 더 많은 병력으로 출발하고, 충차가 ${cartsHome * CLASH.cartRamSooner}초 더 자주 옵니다.` : '자재는 모두 잃었지만 길은 열렸습니다.'))] : []),
        ...(completedPlace?.throne ? [el('div',{className:'run-clear-message'},el('b',{},'검은왕관의 왕을 쓰러뜨렸습니다.'),el('p',{},'왕좌 없는 바다의 긴 원정이 끝났습니다.')), ...newPeoplesLine(), ...poolLine()] : []),
        ...(completedPlace?.clash ? [el('div',{className:'run-clear-message'},el('b',{},'왕도 성문을 돌파했습니다.'),el('p',{},'성문 안 거점에서 정비한 뒤 왕도 시가전으로 진입하세요.'))] : []),
        ...(army.route.chapter === 3 && completedPlace?.type === 'boss' ? [el('div', { className: 'run-clear-message' }, el('b', {}, '제3장을 돌파했습니다.'), el('p', {}, '전리품을 고른 뒤, 여기서 끝낼지 4장으로 갈지 정합니다.'))] : []),
        ...(done ? [line('up', `섬 ${army.island - 1}곳 · 장수 ${army.heroes.length}명 · 병사 ${army.soldiers.length}명`)] : []),
        ...(rep.training?.count ? [line('up', `예비대 훈련 · ${trainingText(rep.training)}`)] : []),
        ...(rep.survivors ? [line('sub', `생존 병사 ${rep.survivors}명 경험치 +${CAMPAIGN.survivorXp}`)] : []),
        ...(rep.bonus ? [line('up', rep.bonus)] : []),
        ...rep.levelUps.map((h) => el('p', { className: 'lvup' }, el('img', { src: portrait(h.kind, 0, 2.4, h.look), alt: '' }), el('span', {}, `★ ${h.name} 공훈 ${armyMerit(army, h)}단계! ★`), el('i', {}, String(armyMerit(army, h))))),
        ...(rep.huts && !storyFight ? [el('p', { className: rep.huts[0] === rep.huts[1] ? 'hut up' : 'hut', innerHTML: `${icon('house')}오두막 ${rep.huts[0]}/${rep.huts[1]} 지킴 · 보너스 금 +${Math.round(rep.huts[0] * HUTS.gold * rewardMul(army.route.chapter))}` })] : []),
        ...(rep.dead.length ? [line('dead', `전사: ${rep.deadNames.join(', ')}`)] : []),
        ...(rep.mercs?.came ? [line(rep.mercs.joined ? 'up' : 'sub', `계약 용병 ${rep.mercs.n}명 참전 · 전사 ${rep.mercs.lost}명${rep.mercs.routed ? ' · 절반이 계약을 깨고 떠남' : ''}${rep.mercs.joined ? ` · ${rep.mercs.joined.name}이(가) 남아 정식으로 합류` : ''}`)] : []),
        ...rep.nicknamed.map(x => line('up', `별명 획득: ${soldierLabel(x)}`)),
        ...(rep.scarred?.length ? [line('wound-t', `흉터: ${rep.scarred.join(', ')}`)] : []),
        ...(!rep.rescued && battle.elite ? [line('', '포로 구출 · 자리 없어 귀환')] : []),
        ...(rep.grown ? [line('up', `부대 성장: 정원 ${capsAt(army.route.chapter, GOAL.row + 1).army}명 · 출전 ${capsAt(army.route.chapter, GOAL.row + 1).muster}명`)] : []),
        ...(rep.noble === 'full' ? [line('', `${UNITS[ORIGINS[houseOf(realmOf(army.route))].recruit].name} · 자리 없어 합류 못 함`)] : [])));
  });
  if (won && rep.found) steps.push(() => {
    page('전리품', sealedLoot(rep.found!, () => { next.disabled = false; }));
    next.disabled = true; // open it first
  });
  if (won && rep.bossRelic) steps.push(() => {
    page('보스 전리품', sealedLoot(rep.bossRelic!, () => { next.disabled = false; }));
    next.disabled = true;
  });
  let at = 0;
  const finalLabel = army.loot?.some((l) => 'hero' in l) ? '장수 고르기' : spoilsDue() ? '전리품 고르기' : '지도로 돌아가기';
  const label = (t: string) => { next.innerHTML = t === '지도로 돌아가기' ? `${icon('map')}${t}` : t; };
  const crest = (on: boolean) => { $('end').classList.toggle('won', on); $('end-crest').hidden = !on; };
  endStep = () => {
    if (at >= steps.length - 1) return false;
    at++; steps[at]();
    crest(false);
    label(at === steps.length - 1 ? finalLabel : '다음');
    again.hidden = true;
    return true;
  };
  steps[0]();
  crest(won);
  if (won && !$('end-crest').firstChild) $('end-crest').innerHTML = CREST;
  $('end').classList.toggle('lost', !won);
  again.innerHTML = done ? '새로 시작' : `${icon('flag')}메인화면`;
  again.hidden = won && !done;
  $('retry').hidden = won || !beforeFight || runOver;
  $('retry').innerHTML = `${icon('retry')}재도전`;
  $('give-up').hidden = won || runOver;
  next.hidden = !won || done;
  next.disabled = false;
  label(steps.length > 1 ? '다음' : finalLabel);
  show('end');
  if (legendPick.length) setTimeout(() => pickLegend(legendPick, army.level ?? 1), 900);
}

/** 계약 용병단: a plain fight takes the hired company along (a meeting's fight and 4장's set battles wait for the next). */
function armMercs() {
  const p = here();
  if (!battle || p?.storyWin || p?.coastAssault || p?.clash || p?.convoy || p?.street || p?.throne) return;
  const kinds = battleMercs(army); // 떠돌이에게서 산 용병단, 아니면 용병 계약서·용병대장의 금화 자루의 상설 용병단
  if (!kinds.length) return;
  hireMercs(battle, kinds);
  toast(`계약 용병 ${kinds.length}명: 적 2웨이브 때 합류합니다`);
}
let settleTimer: ReturnType<typeof setTimeout> | undefined;
let endStep = () => false;
$('next').onclick = () => { if (endStep()) return; if (spoilsDue()) return showSpoils(); if (nextChapterDue()) return enterNextChapter(); showMap(); };
/** 전역 기록의 적 구성: every foe that came on (those raised mid-fight, a hunt's marked ones, the boss) and those still to come, never fewer of a kind than the planned host. */
function enemiesMet(b: Battle, planned: UnitKind[]): UnitKind[] {
  const n = new Map<UnitKind, number>(), add = (k: UnitKind, m: Map<UnitKind, number>) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const u of b.units) if (u.side === 'enemy' && !u.merc) add(u.kind, n);
  for (const k of b.waves.slice(b.wave).flat()) add(k, n);
  const p = new Map<UnitKind, number>(); for (const k of planned) add(k, p);
  for (const [k, c] of p) if ((n.get(k) ?? 0) < c) n.set(k, c);
  return [...n].flatMap(([k, c]) => Array<UnitKind>(c).fill(k));
}
const summaryPic = (k: string, hero: boolean, m?: Member) => { const u = UNITS[k as UnitKind]; if (!u) return portrait('conscript', 1, 3.0, 0, 128); return portrait(k as UnitKind, hero ? 0 : u.tier ?? 1, u.mounted || hero ? 2.4 : 3.0, hero ? memberLook(m) : 0, 128); };
/** A hero's own face in the run records: its stored look, or (an older record) the look of the hero of that name. */
function memberLook(m?: Member) { if (!m?.hero) return 0; if (m.look != null) return m.look; const d = HERO_DEFS.find((x) => x.name === m.name && x.kind === m.kind); return d ? heroLook(d.id) : 0; } // a kind since removed (an old record) still gets a face
const summarized = new Set<string>();
/** 런 요약 카드: once per expedition, as it ends (완수, or given up); a run kept for 이어하기 has none yet. */
function showRunSummary(h: import('./runHistory.ts').RunHistory | undefined): Promise<void> {
  if (!h?.ended || !h.outcome || summarized.has(h.id)) return Promise.resolve();
  summarized.add(h.id);
  return new Promise((done) => {
    const overlay = el('div', { className: 'game-confirm-overlay run-summary-overlay' });
    const close = () => { overlay.remove(); sfx.ui('ok'); done(); };
    overlay.append(el('section', { className: 'game-confirm-dialog run-summary-dialog', role: 'dialog', ariaModal: 'true', ariaLabel: '원정 기록' },
      runSummaryCard(h, summaryPic),
      el('div', { className: 'game-confirm-actions' }, el('button', { type: 'button', className: 'primary game-confirm-accept', onclick: close }, '확인'))));
    document.body.append(overlay);
  });
}
$('again').onclick = async () => { if (army?.runHistory?.ended) await showRunSummary(army.runHistory); showTitle(); }; // after a loss the run is kept at the place: 이어하기 brings the fight back
$('retry').onclick = () => showSetup(true);
$('give-up').onclick = async () => {
  if (await confirmAbandonExpedition()) { if (tracking()) archive(army, 'defeat'); const h = army.runHistory; drop(); await showRunSummary(h); showTitle(); }
};
/** The banner's crest after a win: a shield between two wings. */
const CREST = `<svg viewBox="0 0 200 90"><g fill="url(#cg)" stroke="#8a5e1a" stroke-width="1.6">
  ${[0, 1].map((m) => `<g transform="${m ? 'translate(200 0) scale(-1 1)' : ''}"><path d="M78 52C58 50 30 40 8 14c10 4 18 5 26 4-4-3-7-6-9-10 12 6 24 8 34 8-3-3-5-6-6-9 12 8 22 12 31 13z"/><path d="M80 60C60 62 38 58 18 44c10 1 18 0 25-2-3-1-6-3-8-5 14 3 28 3 40 0z"/></g>`).join('')}
  <path d="M100 8l26 10v22c0 20-12 32-26 40-14-8-26-20-26-40V18z"/></g>
  <path d="M100 18l16 6v16c0 13-7 21-16 27-9-6-16-14-16-27V24z" fill="#c8902e" opacity=".55"/>
  <defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe39a"/><stop offset="1" stop-color="#d29a34"/></linearGradient></defs></svg>`;

// ---------- input (RTS) ----------
// Desktop: left click/drag selects; right click issues move/attack orders; middle drag pans; wheel zooms.
// Touch: retain the mobile tap/drag settings and two-finger pan/zoom.
const pointers = new Map<number, { x: number; y: number; sx: number; sy: number; button: number; pointerType: string; at?: { x: number; z: number } | null }>();
let twoFinger = false, panning = false, boxing = false, lining = false;
let lineEnd = { x: 0, y: 0, at: -1e9 };
let lastUnitClick: UnitClick | null = null;
let clickBattle: Battle | null = null;
// 선 대형: a right-button drag draws a line on the ground; let go and the chosen allies spread along it
const orderLine = el('div', { id: 'order-line', hidden: true });
document.body.append(orderLine);
function drawLine(x0: number, y0: number, x1: number, y1: number) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  Object.assign(orderLine.style, { left: `${x0}px`, top: `${y0}px`, width: `${len}px`, transform: `rotate(${Math.atan2(y1 - y0, x1 - x0)}rad)` });
  orderLine.hidden = false;
}
let pressTimer = 0;
const LONG_PRESS = 320; // ms a finger rests before its drag boxes allies instead of moving the view
const box = $('select-box');
// A captured pointer still targets the canvas after moving over a HUD control. Hit-test its actual screen position.
const onBattlefield = (x: number, y: number) => document.elementFromPoint(x, y) === canvas;
const isBattleUI = (target: EventTarget | null) => target instanceof Element && !!target.closest('#hud, #form-menu');
// Secondary mouse buttons must never activate HUD controls or open the native browser menu.
for (const type of ['pointerdown', 'pointerup', 'auxclick', 'contextmenu'] as const) {
  document.addEventListener(type, (e) => {
    if (!fighting || !isBattleUI(e.target)) return;
    lastUnitClick = null;
    if (type === 'contextmenu' || (!primaryPress(e.button) && !(e instanceof PointerEvent && e.pointerType !== 'mouse'))) {
      e.preventDefault();
      e.stopPropagation();
    }
    const squad = type === 'contextmenu' && e.target instanceof Element ? e.target.closest<HTMLElement>('#cards .uc[data-g^="q"]') : null;
    if (squad) { select(cardUnits(squad.dataset.g!).filter((u) => !u.fallen && !selfSteered(u)).map((u) => u.id)); toggleAuto(); } // 부대 카드 우클릭: 그 부대 위임
  }, { capture: true });
}
document.addEventListener('contextmenu', (e) => { e.preventDefault(); }, { capture: true });
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && fighting && !onBattlefield(e.clientX, e.clientY)) return;
  capture(canvas, e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, button: e.button, pointerType: e.pointerType,
    at: e.pointerType === 'mouse' && e.button === 2 && fighting ? view.pick(e.clientX, e.clientY) : null }); // the ground the line starts from: the view may slide at the screen's edge meanwhile
  if (pointers.size > 1) { twoFinger = true; boxing = false; box.hidden = true; }
  panning = e.pointerType === 'mouse' && e.button === 1;
  clearTimeout(pressTimer);
  if (e.pointerType !== 'mouse' && pointers.size === 1 && fighting) {
    const id = e.pointerId;
    pressTimer = window.setTimeout(() => { // held still: the drag that follows boxes allies
      const p = pointers.get(id);
      if (!p || panning || twoFinger || Math.hypot(p.x - p.sx, p.y - p.sy) > 10) return;
      boxing = true;
      Object.assign(box.style, { left: `${p.sx - 4}px`, top: `${p.sy - 4}px`, width: '8px', height: '8px' });
      box.hidden = false;
      navigator.vibrate?.(12);
    }, LONG_PRESS);
  }
});
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const before = Math.hypot(a.x - b.x, a.y - b.y);
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    view.zoom(Math.hypot(a.x - b.x, a.y - b.y) / before);
    view.pan(dx / 2, dy / 2);
      return;
  }
  const moved = Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 10;
  if (p.pointerType === 'mouse' && p.button === 2 && fighting && view.selected.size && !aiming && (lining || Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 18)) {
    lining = true; if (p.at) { const s = view.groundOnScreen(p.at); p.sx = s.x; p.sy = s.y; }
    drawLine(p.sx, p.sy, e.clientX, e.clientY); p.x = e.clientX; p.y = e.clientY; return;
  }
  if (p.pointerType === 'mouse' && p.button === 0 && !twoFinger && fighting && moved && !aiming) boxing = true;
  else if (p.pointerType !== 'mouse' && !panning && !twoFinger && !boxing && moved) { panning = true; clearTimeout(pressTimer); } // one finger moves the view
  if (panning) { view.pan(e.clientX - p.x, e.clientY - p.y); }
  else if (!twoFinger && boxing) {
    boxing = true;
    Object.assign(box.style, { left: `${Math.min(p.sx, e.clientX)}px`, top: `${Math.min(p.sy, e.clientY)}px`,
      width: `${Math.abs(e.clientX - p.sx)}px`, height: `${Math.abs(e.clientY - p.sy)}px` });
    box.hidden = false;
  }
  p.x = e.clientX; p.y = e.clientY;
});
canvas.addEventListener('pointerup', (e) => {
  const p = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  clearTimeout(pressTimer);
  const wasTwo = twoFinger, wasPan = panning, wasBox = boxing;
  // let go before a move was told of (a quick flick): the distance says it was a line all the same
  const wasLine = lining || (!!p && p.pointerType === 'mouse' && p.button === 2 && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 18);
  if (!pointers.size) { twoFinger = false; panning = false; boxing = false; box.hidden = true; lining = false; orderLine.hidden = true; }
  if (!p || wasTwo || wasPan) { lastUnitClick = null; return; }
  if (p.pointerType === 'mouse') {
    // Shift: 명령 예약 (the order waits its turn) · 선택 추가/제외; Ctrl: 같은 병종 모두
    const later = e.shiftKey, same = e.ctrlKey || e.metaKey;
    // a box begun on the field still selects when it is let go over the HUD (a panel, the cards, the minimap): only where it started counts
    const action = mouseReleaseAction(p.button, !!aiming, wasBox, wasLine, (wasBox && p.button === 0 && !aiming) || onBattlefield(e.clientX, e.clientY));
    if (action !== 'select' || later || same) lastUnitClick = null;
    switch (action) {
      case 'aim-cancel': if (!later) aim(null); break;
      case 'aim-target':
        if (aiming && fighting && view.selected.size && command(e.clientX, e.clientY, aiming, later) && !later) aim(null);
        break;
      case 'line': // a line is never taken for a walk to where it ended
        if (!fighting || !view.selected.size) break;
        if (p.at) { const s = view.groundOnScreen(p.at); p.sx = s.x; p.sy = s.y; }
        lineCommand(p.sx, p.sy, e.clientX, e.clientY, later); lineEnd = { x: e.clientX, y: e.clientY, at: e.timeStamp };
        break;
      case 'command':
        if (fighting && view.selected.size && !lineBounce(lineEnd, e.clientX, e.clientY, e.timeStamp)) command(e.clientX, e.clientY, undefined, later, e.timeStamp);
        break;
      case 'box': boxSelect(p.sx, p.sy, e.clientX, e.clientY, later); break;
      case 'select': selectAt(e.clientX, e.clientY, later ? 'toggle' : same ? 'kind' : 'one'); break;
    }
    return;
  }
  lastUnitClick = null;
  if (wasBox && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 10) return boxSelect(p.sx, p.sy, e.clientX, e.clientY);
  tap(e.clientX, e.clientY);
});
canvas.addEventListener('pointercancel', (e) => { lastUnitClick = null; clearTimeout(pressTimer); pointers.delete(e.pointerId); if (!pointers.size) { twoFinger = panning = boxing = lining = false; box.hidden = true; orderLine.hidden = true; } });
canvas.addEventListener('lostpointercapture', (e) => { if (pointers.has(e.pointerId)) resetBattleCursorGesture(); });
canvas.addEventListener('wheel', (e) => { lastUnitClick = null; e.preventDefault(); view.zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1); }, { passive: false });

const allies = () => battle.units.filter((u) => u.side === 'ally' && !u.fallen && !selfSteered(u));

/** Pointer capture, when the browser allows it (not while the pointer is locked: the lock already sends everything to the canvas). */
function capture(e: Element, id: number) { try { e.setPointerCapture(id); } catch { /* locked */ } }

function boxSelect(x0: number, y0: number, x1: number, y1: number, add = false) {
  if (!fighting) return;
  const [l, r, t, b] = [Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1)];
  const inside = allies().filter((u) => { const s = view.screenOf(u); return s.x >= l && s.x <= r && s.y >= t && s.y <= b; }).map((u) => u.id);
  select(add ? [...view.selected, ...inside] : inside); // Shift + 드래그: added to those already chosen
}

/** How far a screen point is from a figure: from the line between its feet and its head, so a tap on the head counts. */
function figureDist(u: Unit, x: number, y: number) {
  const { fx, fy, hx, hy } = view.spanOf(u, u.hero ? 1.35 : UNITS[u.kind].mounted ? 1.7 : 1.1);
  const dx = hx - fx, dy = hy - fy, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - fx) * dx + (y - fy) * dy) / l2));
  return Math.hypot(x - (fx + dx * t), y - (fy + dy * t));
}
const pickReach = () => (coarse ? 34 : 24); // beyond the body line: a fingertip is broader than a cursor

function selectAt(x: number, y: number, how: 'one' | 'toggle' | 'kind' = 'one') {
  if (!fighting) return;
  // Left-click is selection only on desktop: clicking an ally selects it, empty ground clears selection.
  let best: number | null = null, bd = pickReach();
  for (const u of allies()) { const d = figureDist(u, x, y); if (d < bd) { bd = d; best = u.id; } }
  if (how === 'one') {
    if (clickBattle !== battle) { lastUnitClick = null; clickBattle = battle; }
    if (best === null) { lastUnitClick = null; return select([]); }
    const click = { id: best, x, y, at: performance.now() };
    const doubled = unitDoubleClick(lastUnitClick, click);
    lastUnitClick = doubled ? null : click;
    if (doubled) {
      const one = battle.units.find((u) => u.id === best)!;
      // Every living ally of this exact troop type, including off-screen troops; heroes remain individual.
      return select(one.hero ? [best] : allies().filter((u) => !u.hero && u.kind === one.kind).map((u) => u.id));
    }
  }
  if (how === 'toggle') { // Shift + 클릭: in or out of the selection, the rest kept
    if (best === null) return;
    const ids = new Set(view.selected);
    if (ids.has(best)) ids.delete(best); else ids.add(best);
    return select([...ids]);
  }
  if (how === 'kind' && best !== null) { // Ctrl + 클릭: every ally of that kind in view (a hero is its own)
    const one = battle.units.find((u) => u.id === best)!;
    if (one.hero) return select([best]);
    return select(allies().filter((u) => !u.hero && u.kind === one.kind && onScreen(u)).map((u) => u.id));
  }
  select(best === null ? [] : [best]);
}
/** In the window's view (with a little margin), as a figure on screen. */
function onScreen(u: Unit) { const p = view.screenOf(u); return p.x >= -20 && p.y >= -20 && p.x <= innerWidth + 20 && p.y <= innerHeight + 20; }

function tap(x: number, y: number) {
  if (!fighting) return;
  let best: number | null = null, bd = pickReach();
  for (const u of allies()) { const d = figureDist(u, x, y); if (d < bd) { bd = d; best = u.id; } }
  if (best !== null) return select([best]);
  if (!view.selected.size) return select([]);
  if (!command(x, y)) select([]);
}

/** A foe near a screen point: a finger-sized reach (44px), so a small figure is easy to hit. */
function foeAt(x: number, y: number, reach = coarse ? 40 : 26) {
  let foe: Unit | null = null, fd = reach;
  for (const u of battle.units) if (u.side === 'enemy' && u.hp > 0 && !u.fallen && u.rising <= 0) { const d = figureDist(u, x, y); if (d < fd) { fd = d; foe = u; } }
  return foe;
}

/** Order the selection to a screen point: attack the foe there, else go there, fighting on the way or not as 설정의 땅 우클릭 says
 *  (`groundFights`). The same spot again straight away is the other kind. False if it is off the island. */
let lastGround = { x: 0, y: 0, t: -1e9 };
type Aim = 'attack' | 'move';
const inApp = '__TAURI_INTERNALS__' in window;
function command(x: number, y: number, mode?: Aim, later = false, now = performance.now()) { // now: when it was pressed, not when a slow frame got to it
  const foe = mode === 'move' ? null : foeAt(x, y);
  if (later) { // Shift: 명령 예약 — taken up once what they are doing now is done
    const ids = [...view.selected];
    if (foe) { queueOrder(battle, ids, { kind: 'attack', foe }); view.showMarker(foe.x, foe.z, foe, false, terrainNote(foe.x, foe.z)); }
    else {
      const hit = view.pick(x, y);
      if (!hit) return false;
      queueOrder(battle, ids, { kind: groundFights(groundClick, false, mode, inApp) ? 'amove' : 'move', at: hit });
      view.showMarker(hit.x, hit.z, undefined, !groundFights(groundClick, false, mode, inApp), terrainNote(hit.x, hit.z));
    }
    lastGround.t = -1e9;
    ripple(x, y, foe ? 'foe' : 'later');
    return true;
  }
  // Invalid terrain is not a new order: keep any existing queued orders intact.
  if (foe) { view.clearOrderPath(); clearQueue(battle, [...view.selected]); attack(battle, [...view.selected], foe); view.showMarker(foe.x, foe.z, foe, false, terrainNote(foe.x, foe.z)); lastGround.t = -1e9; }
  else {
    const hit = view.pick(x, y);
    if (!hit) return false;
    clearQueue(battle, [...view.selected]);
    const again = !mode && now - lastGround.t < 350 && Math.hypot(x - lastGround.x, y - lastGround.y) < 40;
    const fight = groundFights(groundClick, again, mode, inApp);
    lastGround = mode || (again && groundClick === 'move') ? { x, y, t: -1e9 } : { x, y, t: now }; // clicked on and on: it stays 강제 이동
    order(battle, [...view.selected], hit, false, fight);
    view.showMarker(hit.x, hit.z, undefined, !fight, terrainNote(hit.x, hit.z));
    view.showOrderPath();
  }
  escapeOrder(!!foe);
  ripple(x, y, foe ? 'foe' : '');
  return true;
}
/** 지형 한마디: what the ground at an ordered spot gives, shown over the marker (empty on plain ground). */
function terrainNote(x: number, z: number) {
  if (!orderNoteInput.checked) return '';
  const t = terrainAt(battle, x, z), out: string[] = [];
  if (t.high > 0) out.push(`▲ 고지 ${t.high}단 · 아래로 피해 +${Math.round(Math.min(t.high, BATTLE.heightDmgLevels) * BATTLE.heightDmg * 100)}%`);
  if (t.tree) out.push(`♣ 나무 곁 · 화살 피해 -${Math.round((1 - BATTLE.treeCover) * 100)}%`);
  if (t.mud) out.push('≈ 진흙 · 이동 느림');
  return out.join('  ') || '평지 · 지형 효과 없음'; // every order says what its ground gives, plain ground too
}
/** 선 대형: the line's two ends on the ground; the chosen allies spread along it, facing away from it toward the foe. */
function lineCommand(x0: number, y0: number, x1: number, y1: number, later = false) {
  // an end drawn past the shore or a cliff's edge comes in along the line to the first ground there is
  const inward = (xa: number, ya: number, xb: number, yb: number) => { for (let k = 0; k <= 40; k++) { const g = view.pick(xa + ((xb - xa) * k) / 40, ya + ((yb - ya) * k) / 40); if (g) return g; } return null; };
  const a = inward(x0, y0, x1, y1), c = a && inward(x1, y1, x0, y0);
  if (!a || !c) return false;
  if (later) { queueOrder(battle, [...view.selected], { kind: 'line', a, c }); view.showMarker((a.x + c.x) / 2, (a.z + c.z) / 2, undefined, true, terrainNote((a.x + c.x) / 2, (a.z + c.z) / 2)); ripple(x0, y0, 'later'); ripple(x1, y1, 'later'); return true; }
  clearQueue(battle, [...view.selected]);
  lineOrder(battle, [...view.selected], a, c);
  view.showOrderPath();
  view.showMarker((a.x + c.x) / 2, (a.z + c.z) / 2, undefined, true, terrainNote((a.x + c.x) / 2, (a.z + c.z) / 2));
  escapeOrder(false);
  ripple(x0, y0, ''); ripple(x1, y1, '');
  return true;
}
/** A ring that spreads from where an order was given, so the finger knows it landed. */
function ripple(x: number, y: number, kind: string) {
  const r = el('div', { className: `tap-ripple ${kind}` });
  r.style.left = `${x}px`; r.style.top = `${y}px`;
  document.body.append(r);
  window.setTimeout(() => r.remove(), 500);
  if (coarse) navigator.vibrate?.(8);
}

// drag a card onto the island: that group goes there (onto a foe: attacks it). A tap on a card still just selects.
// With a finger, the aim sits a little above the fingertip so the finger never hides it.
let dragging = false, justDragged = false;
const ghost = el('div', { id: 'drag-ghost', hidden: true });
document.body.append(ghost);
const cardGroup = (c: HTMLElement) => (c.classList.contains('all') ? allies() : cardUnits(c.dataset.g!).filter((u) => !u.fallen)).map((u) => u.id);
$('cards').addEventListener('pointerdown', (e) => {
  const c = (e.target as HTMLElement).closest<HTMLElement>('.uc');
  if (!c || !fighting || c.id === 'form-btn' || (e.target as HTMLElement).closest('.dg') || (e.pointerType === 'mouse' && !primaryPress(e.button))) return; // 위험 N: its own press
  capture(c, e.pointerId);
  const sx = e.clientX, sy = e.clientY, lift = e.pointerType === 'mouse' ? 0 : 48;
  const aim = (ev: PointerEvent) => ({ x: ev.clientX, y: ev.clientY - lift });
  const overCards = (ev: PointerEvent) => { const k = $('cards').getBoundingClientRect(); return ev.clientX >= k.left - 4 && ev.clientX <= k.right + 4 && ev.clientY >= k.top - 4 && ev.clientY <= k.bottom + 4; };
  const canDrop = (ev: PointerEvent) => !overCards(ev) && (ev.pointerType !== 'mouse' || onBattlefield(ev.clientX, ev.clientY));
  const move = (ev: PointerEvent) => {
    if (!dragging && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 12) return;
    if (!dragging) {
      dragging = true;
      select(cardGroup(c));
      ghost.replaceChildren(...[...c.querySelectorAll('img, .ic')].slice(0, 1).map((n) => n.cloneNode(true)));
      ghost.hidden = false;
    }
    const a = aim(ev);
    ghost.style.transform = `translate(${a.x}px, ${a.y}px)`;
    const valid = canDrop(ev);
    const foe = valid ? foeAt(a.x, a.y) : null;
    const hit = foe || !valid ? null : view.pick(a.x, a.y);
    ghost.classList.toggle('foe', !!foe);
    ghost.classList.toggle('off', !foe && !hit);
    view.aim(foe ? { x: foe.x, z: foe.z, foe } : hit);
  };
  const up = (ev: PointerEvent) => {
    c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); c.removeEventListener('lostpointercapture', up);
    if (!dragging) return;
    dragging = false; justDragged = true;
    ghost.hidden = true; view.aim(null);
    if (ev.type === 'pointerup' && canDrop(ev)) { const a = aim(ev); command(a.x, a.y, 'attack'); } // a card dropped on the ground: 어택 땅
  };
  c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('lostpointercapture', up);
});
/** 위치 사수 of the selection: true if all hold, false if none, null if some do. */
function selectedHold(): boolean | null {
  const us = battle.units.filter((u) => view.selected.has(u.id) && !u.fallen && u.side === 'ally');
  const n = us.filter((u) => u.hold).length;
  return !us.length ? false : n === us.length ? true : n === 0 ? false : null;
}
/** 위치 사수 on or off for the selection: on, they stand their ground and strike only what comes into reach. */
/** 위임 of the selected allies: the one mode they all share, 'mixed', or null (all off, or none selected). */
function selectedAuto(): AutoMode | 'mixed' | null {
  const us = battle.units.filter((u) => view.selected.has(u.id) && !u.fallen && u.side === 'ally');
  if (!us.length || us.every((u) => !u.autoMode)) return null;
  const m = us[0].autoMode;
  return m && us.every((u) => u.autoMode === m) ? m : 'mixed';
}
function toggleAuto() {
  if (!guideOpen(army, 'delegate')) return; // 입문 해금: not open yet
  const us = allies().filter((u) => view.selected.has(u.id));
  if (!us.length) { sfx.ui('error'); toast('먼저 부대를 고르세요 (1~9번 키)'); return; }
  const squads = [...new Set(us.map((u) => u.squad ?? 1))];
  if (squads.some((q) => allies().some((u) => (u.squad ?? 1) === q && !view.selected.has(u.id)))) { sfx.ui('error'); toast('위임은 부대 단위로만 가능합니다 · 1~9번 키로 부대 전체를 고르세요'); return; } // 위임 is a whole squad's, never part of one
  const cur = selectedAuto(), next: AutoMode | null = cur === null || cur === 'mixed' ? 'line' : cur === 'line' ? 'charge' : null; // 꺼짐 → 진형 → 돌진 → 꺼짐
  const ids = us.map((u) => u.id);
  clearQueue(battle, ids);
  for (const q of squads) setAuto(battle, us.filter((u) => (u.squad ?? 1) === q).map((u) => u.id), !!next, next === 'line'); // each squad its own body
  updateHud();
  const who = squads.map((q) => `${q}부대`).join('·');
  toast(next === 'line' ? `${who} 진형 위임 · 대열을 갖춰 전진` : next === 'charge' ? `${who} 돌진 위임 · 각자 가까운 적에게` : `${who} 위임 해제 · 그 자리에 정지`);
}
function toggleHold(onlyOn = false, later = false) { // onlyOn: the H key only ever sets 위치 사수 (a second press keeps it); the button still toggles
  const ids = battle.units.filter((u) => view.selected.has(u.id) && !u.fallen && u.side === 'ally').map((u) => u.id);
  if (!ids.length) { sfx.ui('error'); toast('먼저 아군을 고르세요'); return; }
  if (later) { queueOrder(battle, ids, { kind: 'hold' }); toast(`${ids.length}명 · 도착 후 위치 사수 예약`); return; } // Shift+H: after what they are doing
  const on = onlyOn || selectedHold() !== true;
  clearQueue(battle, ids); holdGround(battle, ids, on);
  updateHud();
  toast(on ? `${ids.length}명 위치 사수` : `${ids.length}명 사수 해제`);
}
/** The 진형 shared by every selected ally still standing, or null if none is selected or they differ. */
function selectedForm(): Formation | null {
  const fs = new Set(battle.units.filter((u) => view.selected.has(u.id) && !u.fallen).map((u) => u.form ?? 'base'));
  return fs.size === 1 ? [...fs][0] : null;
}
/** 진형: the choices over the 진형 button, for whoever is selected; for this fight only (each fight starts 자유). */
/** Put whoever is selected into a 진형: from the menu, the bar along the top (PC) or F1~F3. */
/** 입문 해금: before the 진형 step only 자유 and 밀집. */
const formOpen = (f: Formation) => guideOpen(army, 'formation') || f === 'base' || f === 'square';
function applyForm(f: Formation) {
  if (!f || !formOpen(f)) { sfx.ui('error'); return; }
  const ids = battle.units.filter((u) => view.selected.has(u.id) && !u.fallen && u.side === 'ally').map((u) => u.id);
  if (!ids.length) { sfx.ui('error'); toast('먼저 아군을 고르세요'); return; }
  document.getElementById('form-menu')?.remove();
  setFormation(battle, ids, f); sfx.order(f); updateHud();
}
/** PC: the 진형 of F1~F3 along the top of the field, as cards like the side buttons; the one the selection holds lit. */
const FORM_BAR: Formation[] = FORMATION_KEYS;
function buildFormBar() {
  $('form-bar').replaceChildren(...FORM_BAR.filter(formOpen).map((f) => { const k = FORM_BAR.indexOf(f);
    const b = el('button', { type: 'button', className: 'uc', title: `${FORMATIONS[f].name} (${keysOf(keyMap, `form${k + 1}` as KeyAction)})`, onclick: (ev: Event) => { ev.stopPropagation(); if (!(ev instanceof MouseEvent) || primaryPress(ev.button)) applyForm(f); } },
      el('b', { className: 'fi' }, formPic(f)), el('span', { className: 'nm' }, FORMATIONS[f].name), el('small', {}, keysOf(keyMap, `form${k + 1}` as KeyAction)));
    b.dataset.f = f;
    return b;
  }));
}
function formMenu() {
  if (document.getElementById('form-menu')) { document.getElementById('form-menu')!.remove(); return; }
  const ids = battle.units.filter((u) => view.selected.has(u.id) && !u.fallen && u.side === 'ally').map((u) => u.id);
  if (!ids.length) { sfx.ui('error'); toast('먼저 아군을 고르세요'); return; }
  const now = selectedForm();
  const menu = el('div', { id: 'form-menu' }, ...FORMATION_LIST.filter(formOpen).map((f: Formation) => {
    const b = el('button', { onclick: (ev: Event) => {
      ev.stopPropagation();
      if (ev instanceof MouseEvent && !primaryPress(ev.button)) return;
      menu.remove(); applyForm(f);
    } }, el('b', {}, formPic(f)), el('span', {}, FORMATIONS[f].name), ...(coarse || !FORMATION_KEYS.includes(f) ? [] : [el('kbd', {}, keysOf(keyMap, `form${FORMATION_KEYS.indexOf(f) + 1}` as KeyAction))]));
    b.setAttribute('aria-pressed', String(f === now));
    return b;
  }));
  const r = $('form-btn').getBoundingClientRect();
  document.body.append(menu);
  const w = menu.offsetWidth, h = menu.offsetHeight; // wider on a short screen, so each choice keeps to two lines
  // beside the button, toward the middle of the screen (the button stands in a column at one edge)
  menu.style.top = `${Math.max(8, Math.min(innerHeight - h - 8, r.top + r.height / 2 - h / 2))}px`;
  menu.style.left = `${r.left > innerWidth / 2 ? Math.max(8, r.left - w - 8) : Math.min(innerWidth - w - 8, r.right + 8)}px`;
  setTimeout(() => addEventListener('pointerdown', (ev) => { if (!menu.contains(ev.target as Node) && ev.target !== $('form-btn') && !$('form-btn').contains(ev.target as Node)) menu.remove(); }, { once: true }), 0);
}
$('cards').addEventListener('dblclick', (e) => { // a squad card twice: the camera goes to it
  const c = (e.target as HTMLElement).closest<HTMLElement>('.uc');
  if (!c || !fighting) return;
  const ids = cardGroup(c), us = battle.units.filter((u) => ids.includes(u.id) && !u.fallen);
  if (us.length) view.lookAt(us.reduce((a, u) => a + u.x, 0) / us.length, us.reduce((a, u) => a + u.z, 0) / us.length);
});
$('cards').addEventListener('click', (e) => { if (justDragged) { justDragged = false; e.stopPropagation(); e.preventDefault(); } }, true);

// Esc, as in most games: it closes the topmost popup, else steps back a screen; in a fight it drops the order being
// aimed, then the selection, then opens the battle menu (the retreat sheet), and Esc again closes it
const visible = (el: Element | null): el is HTMLElement => !!el && !(el as HTMLElement).hidden && el.getClientRects().length > 0;
const lastOf = (sel: string) => { const all = [...document.querySelectorAll(sel)].filter(visible); return all[all.length - 1] as HTMLElement | undefined; };
const BACK: Partial<Record<typeof SCREENS[number], string>> = {
  settings: 'settings-close', notes: 'notes-close', share: 'share-close', test: 'test-close', codex: 'codex-close', 'run-history': 'run-history-close', tree: 'tree-close',
  begin: 'begin-back', setup: 'back', village: 'leave', map: 'map-menu',
};
function escape(): boolean {
  if (rosterDrag.cancel()) return true;
  if (codexDetailClose) { codexDetailClose(); return true; }
  if (!$('test').hidden && testPickSide) { closeTestPicker(); return true; }
  const story = lastOf('.story-skip');
  if (story) { story.click(); return true; }
  if (!$('settings').hidden) { $('settings-close').click(); return true; }
  const form = document.getElementById('form-menu');
  if (form) { form.remove(); return true; }
  const card = lastOf('.unit-card-wrap');
  if (card) { card.remove(); return true; }
  const ask = lastOf('.game-confirm-overlay');
  if (ask) { (ask.querySelector<HTMLElement>('.game-confirm-cancel') ?? ask.querySelector<HTMLElement>('button'))?.click(); return true; }
  const sheet = lastOf('.promotion-overlay');
  if (sheet) { sheet.click(); return true; } // a click on its backdrop closes it
  if (!keysMenu.hidden) { showKeys(false); return true; }
  if (!retreatMenu.hidden) { $('retreat-cancel').click(); return true; }
  if (fighting) {
    if (tutorial) { showTitle(); return true; }
    if (aiming) { aim(null); return true; }
    if (view.selected.size) { select([]); return true; }
    if (testing) { const q = $('test-quit'); if (!q.hidden) q.click(); return true; }
    if (!tutorial) $('retreat-flag').click();
    return true;
  }
  if (practiceStage || tutorial) { showTitle(); return true; }
  if (!$('title').hidden && '__TAURI_INTERNALS__' in window) { confirmQuit(); return true; }
  if (!$('village').hidden && $('village').classList.contains('ev-open')) { toast('선택지를 하나 골라야 떠날 수 있습니다'); return true; } // 사건: no walking away from it unanswered
  if (!$('village').hidden && visible($('leave')) && !($('leave') as HTMLButtonElement).disabled) { $('leave').click(); return true; } // over the map: its own way out first
  for (const id of SCREENS) {
    const b = BACK[id];
    if (b && !$(id).hidden) { const btn = $(b); if (visible(btn) && !(btn as HTMLButtonElement).disabled) btn.click(); return true; }
  }
  return false;
}
// ---------- 전투 단축키 설정 ----------
let keyCapture: KeyAction | null = null; // the action waiting for its new key
function renderKeyBinds() {
  const box = document.getElementById('key-binds');
  if (!box) return;
  box.replaceChildren(
    el('p', { className: 'key-binds-note' }, '동작을 누르고 새 키 입력 (Esc: 취소) · 이미 쓰는 키면 서로 바뀜'),
    el('div', { className: 'key-binds-list' }, ...KEY_ACTIONS.map((a) => {
      const b = el('button', { type: 'button', className: 'key-bind' + (keyCapture === a.id ? ' waiting' : ''), onclick: () => { keyCapture = keyCapture === a.id ? null : a.id; renderKeyBinds(); } },
        el('span', {}, a.name), el('kbd', {}, keyCapture === a.id ? '키를 누르세요…' : keysOf(keyMap, a.id)));
      return b;
    })),
    el('button', { type: 'button', className: 'key-binds-reset', onclick: () => { Object.assign(keyMap, defaultKeys()); saveKeys(localStorage, keyMap); keyCapture = null; renderKeyBinds(); refreshKeyLabels(); toast('전투 단축키를 기본값으로 되돌렸습니다'); } }, '기본값으로'),
  );
}
/** Every key written on screen (the 단축키 sheet, the battle buttons' notes) follows the settings. */
function refreshKeyLabels() {
  for (const n of document.querySelectorAll<HTMLElement>('[data-key]')) n.textContent = keysOf(keyMap, n.dataset.key as KeyAction);
  if (battle && fighting) { buildFormBar(); renderCards(); }
}
queueMicrotask(() => { for (const n of document.querySelectorAll<HTMLElement>('[data-key]')) n.textContent = keysOf(keyMap, n.dataset.key as KeyAction); }); // the sheet as saved
addEventListener('keydown', (e) => { // the new key for the action waiting for one: taken before anything else hears it
  if (!keyCapture) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.code === 'Escape') { keyCapture = null; renderKeyBinds(); return; }
  if (/^(Shift|Control|Alt|Meta)/.test(e.code)) return; // a modifier alone: still waiting
  const a = keyCapture, r = bindKey(keyMap, a, e.code);
  if (r === false) { toast(`${keyName(e.code)} 키는 쓸 수 없습니다`); return; }
  keyCapture = null; saveKeys(localStorage, keyMap); renderKeyBinds(); refreshKeyLabels();
  const name = KEY_ACTIONS.find((x) => x.id === a)!.name;
  toast(r ? `${name}: ${keyName(e.code)} · ${KEY_ACTIONS.find((x) => x.id === r)!.name}은(는) ${keysOf(keyMap, r)}로 바뀜` : `${name}: ${keyName(e.code)}`);
}, true);
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.repeat) return;
  if (document.querySelector('.voyage, .story')) return; // 항해·스토리: their own Esc skips them
  if (view.showing) { e.preventDefault(); e.stopImmediatePropagation(); view.skipShow(); return; } // 보스 입장: to its end
  const t = e.target as HTMLElement | null;
  if (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) { t.blur(); return; }
  if (escape()) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);

// Keyboard controls for desktop RTS play.
const held = new Set<string>();
addEventListener('keydown', (e) => {
  if (!fighting || !$('settings').hidden) return;
  const target = e.target as HTMLElement | null;
  if (target && (target.isContentEditable || ['INPUT','TEXTAREA','SELECT'].includes(target.tagName))) return;
  const k = e.key.toLowerCase();
  if (!keysMenu.hidden) { if (keyMap.help.includes(e.code) || e.key === 'Enter') { e.preventDefault(); showKeys(false); } return; } // the sheet open: keys only close it
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyA') { e.preventDefault(); select(allies().map((u) => u.id)); return; }
  const act = e.ctrlKey || e.metaKey || e.altKey ? null : actionOf(keyMap, e.code); // 설정의 전투 단축키 (Ctrl/Alt 조합은 부대 번호 몫)
  if (act === 'all') { e.preventDefault(); select(allies().map((u) => u.id)); return; }
  if (act === 'panUp' || act === 'panDown' || act === 'panLeft' || act === 'panRight') { e.preventDefault(); held.add(e.code); return; }
  if (act) e.preventDefault(); // held down too: no page scroll (Space) or browser help (F1) from the repeats
  if (e.repeat) return;
  if (act === 'pause') $('pause').click();
  else if (act === 'attack') aim('attack');
  else if (act === 'move') aim('move');
  else if (act === 'stop') stopSelected(e.shiftKey);
  else if (act === 'rotL') view.rotate(-1);
  else if (act === 'rotR') view.rotate(1);
  else if (act === 'terrain') { terrainAidInput.checked = !terrainAidInput.checked; terrainAidInput.onchange?.(e); }
  else if (act === 'hold') toggleHold(true, e.shiftKey);
  else if (act === 'delegate') toggleAuto();
  else if (act === 'lock') { if (!lockBtn.hidden) lockBtn.click(); } // 마우스 가두기 (전체화면 + 잠금) 켜기/끄기
  else if (act === 'zoomIn') view.zoom(1.12);
  else if (act === 'zoomOut') view.zoom(1 / 1.12);
  else if (act === 'help') showKeys(true);
  else if (act === 'form1' || act === 'form2' || act === 'form3') applyForm(FORMATION_KEYS[Number(act.slice(4)) - 1]); // 진형 for whoever is selected, as the bar shows them
  else if (/^Digit[1-9]$/.test(e.code) && e.altKey && !e.ctrlKey && !e.metaKey) { // Alt + 1~9: that squad picked and its 위임 turned on in one go
    e.preventDefault();
    const squad = $('cards').querySelector<HTMLElement>(`.uc[data-g="q${e.code.slice(5)}"]`);
    if (squad) { select(cardGroup(squad)); toggleAuto(); }
  }
  else if (/^[1-9]$/.test(e.code.replace('Digit', '')) && /^Digit[1-9]$/.test(e.code) && (e.ctrlKey || e.metaKey)) { // Ctrl + 1~9: 부대 지정
    e.preventDefault();
    const ids = allies().filter((u) => view.selected.has(u.id));
    if (!ids.length) { sfx.ui('error'); toast('먼저 아군을 고르세요'); return; }
    const q = Number(e.code.slice(5));
    for (const u of ids) u.squad = q;
    renderCards(); updateHud();
    toast(`${q}부대 지정 · ${ids.length}명`);
  }
  else if (/^Digit[1-9]$/.test(e.code) && e.shiftKey) { // Shift + 1~9: 그 부대를 지금 선택에 더한다
    const squad = $('cards').querySelector<HTMLElement>(`.uc[data-g="q${e.code.slice(5)}"]`);
    if (squad) select([...view.selected, ...cardGroup(squad)]);
  }
  else if (/^[1-9]$/.test(k)) {
    // 숫자 1~9는 장수/전체 카드가 아니라 해당 번호의 부대만 선택한다.
    const squad = $('cards').querySelector<HTMLElement>(`.uc[data-g="q${k}"]`);
    if (squad) select(cardGroup(squad));
    else select([]);
    // the same number twice in quick succession: the camera goes to that squad
    const now = performance.now();
    if (squad && lastSquadKey.k === k && now - lastSquadKey.at < SQUAD_FOCUS_MS) {
      const us = battle.units.filter((u) => cardGroup(squad).includes(u.id) && !u.fallen);
      if (us.length) view.lookAt(us.reduce((a, u) => a + u.x, 0) / us.length, us.reduce((a, u) => a + u.z, 0) / us.length);
      lastSquadKey.at = 0;
    } else { lastSquadKey.k = k; lastSquadKey.at = now; }
  }
});
addEventListener('keyup', (e) => { held.delete(e.code); if (e.key === 'Alt' && fighting) e.preventDefault(); }); // Alt+숫자 위임: no browser menu bar from the Alt let go
addEventListener('blur', () => { held.clear(); mouse.in = false; });
/** The mouse on the page: at a screen edge the view slides that way (a mouse only, the pointer in the window). */
const mouse = { x: 0, y: 0, in: false };
const EDGE = 10; // px from the window's edge
// Coalesce raw mouse moves: native pointer motion stays instantaneous, but hit-tests run at most once per frame.
addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || locked()) return; mouse.x = e.clientX; mouse.y = e.clientY; mouse.in = true; edgeCursor(); scheduleCursorUpdate(); });
document.documentElement.addEventListener('mouseleave', () => { mouse.in = false; edgeCursor(); });
addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && !locked()) { mouse.x=e.clientX; mouse.y=e.clientY; mouse.in=true; scheduleCursorUpdate(); } });
function keyPan(real: number) {
  const v = 700 * panSpeed * real; // screen pixels per second (설정 화면 이동 속도)
  const on = (a: KeyAction) => keyMap[a].some((c) => held.has(c));
  let dx = (on('panLeft') ? v : 0) - (on('panRight') ? v : 0), dy = (on('panUp') ? v : 0) - (on('panDown') ? v : 0);
  if (mouse.in && !coarse && !pointers.size && document.hasFocus()) {
    if (mouse.x <= EDGE) dx += v; else if (mouse.x >= innerWidth - 1 - EDGE) dx -= v;
    if (mouse.y <= EDGE) dy += v; else if (mouse.y >= innerHeight - 1 - EDGE) dy -= v;
  }
  if (dx || dy) { view.pan(dx, dy); }
}
// ---------- 마우스 가두기 (전체화면 + 포인터 잠금 + Esc 잠금) ----------
// A browser cannot keep the system pointer in its window, and fullscreen covers one monitor only, so on two monitors the
// pointer still wanders off. Locked, the pointer is hidden and only moves come in: the game keeps its own cursor (vcursor),
// clamped to the screen, and hands every press and move on to whatever is under it as if the real pointer were there.
// navigator.keyboard.lock (Chrome, Edge) keeps a short Esc for the game: holding Esc leaves fullscreen and the lock.
const lockBtn = $<HTMLButtonElement>('lock'), vcursor = $('vcursor'), cursorImage = $<HTMLImageElement>('vcursor-image');
let lockMode = true, fakeLock = false; // 기본은 전투 중 자동 가두기; 설정에서 항상 가두기를 켤 수 있음
const vc = { x: innerWidth / 2, y: innerHeight / 2 };
let vcDown: Element | null = null; // where a press began: its moves and release go there (as a captured pointer would)
const locked = () => fakeLock || document.pointerLockElement === canvas;
let gameCursor: GameCursor | null = null;
let lastCursorUpdate = -Infinity, cursorUpdateQueued = false;
const cursorBase = new URL(import.meta.env.BASE_URL, document.baseURI).href;
const hasMouse = () => matchMedia('(any-pointer: fine)').matches || '__TAURI_INTERNALS__' in window || mouse.in;
// Preload the nine small assets so switching never briefly displays the previous shape.
const cursorImages = Object.keys(CURSOR_HOTSPOTS).map((k) => {
  const image = new Image(); image.src = cursorImageSource(k as GameCursor); return image;
});
void cursorImages;
// The native cursor pictures (.cur and their stand-ins) load only once some element shows them: warm them all now.
{
  const warm = el('div', { id: 'cursor-warm', ariaHidden: 'true' });
  for (const k of Object.keys(CURSOR_HOTSPOTS) as GameCursor[]) { const i = el('i'); i.style.setProperty('cursor', nativeCursor(cursorBase, k), 'important'); i.style.backgroundImage = `url("${cursorBase}assets/cursors/${k}.cur")`; warm.append(i); }
  document.body.append(warm);
  document.documentElement.style.setProperty('--cursor-gauntlet', nativeCursor(cursorBase, 'gauntlet'));
}
function positionVirtualCursor() {
  const [hotX, hotY] = CURSOR_HOTSPOTS[gameCursor ?? 'hourglass'].map((v) => v * cursorSize / 32);
  vcursor.style.transform = `translate(${vc.x - hotX}px, ${vc.y - hotY}px)`;
}
// 화면 가장자리에서는 브라우저가 커서 그림을 그리지 않아 시스템 기본 커서가 보인다. 가짜 커서는 반응이 늦어 쓰지 않는다.
let softCursor = false;
function edgeCursor() {}
let cursorSize: CursorSize = 32;
try { const v = Number(localStorage.getItem('isles-cursor-size')); if (v === 48 || v === 64) cursorSize = v; } catch { /* private mode */ }
/** 마우스 커서 크기: kept, and the cursor in use drawn again at once. */
function applyCursorSize(size: CursorSize) {
  cursorSize = size;
  document.documentElement.style.setProperty('--cursor-size', `${size}px`);
  document.documentElement.style.setProperty('--cursor-gauntlet', nativeCursor(cursorBase, 'gauntlet', size));
  const now = gameCursor; gameCursor = null; if (now) setGameCursor(now);
}
function setGameCursor(cursor: GameCursor) {
  if (gameCursor === cursor) return;
  gameCursor = cursor;
  const root = document.documentElement;
  root.dataset.gameCursor = cursor;
  root.style.setProperty('--game-cursor', nativeCursor(cursorBase, cursor, cursorSize));
  cursorImage.src = cursorImageSource(cursor);
  if (softCursor) edgeCursor();
  if (locked()) positionVirtualCursor(); // different icon hotspots must not shift the effective click point
}
if (cursorSize !== 32) applyCursorSize(cursorSize); // a kept larger size from the first frame
function cursorUI(target: Element | null, selected: boolean): CursorUI {
  if (!target) return 'none';
  if (target.closest(':disabled, [aria-disabled="true"], .place:not(.open):not(.here), .hire-cell.sold, .hire-cell.empty, .hire-cell.blocked, #cards .uc.down')) return 'blocked';
  if (target.closest('#hold-btn')) return 'hold';
  if (!selected && target.closest('#form-btn, #form-bar button, #form-menu button')) return 'blocked';
  if (target.closest('[data-roster-drag-source]') || (dragging && target.closest('#cards .uc'))) return 'drag';
  if (target.closest('button, a[href], input, select, textarea, [role="button"], [role="option"], [role="radio"], [role="checkbox"], [role="tab"], .place, .tap, .slot, .story')) return 'action';
  return 'none';
}
function updateGameCursor(x = locked() ? vc.x : mouse.x, y = locked() ? vc.y : mouse.y) {
  lastCursorUpdate = performance.now();
  if (!hasMouse()) return;
  const loading = !$('loading').hidden;
  if (loading) { setGameCursor('hourglass'); return; }
  const target = document.elementFromPoint(x, y);
  const battleActive = fighting && !$('hud').hidden && $('settings').hidden && keysMenu.hidden && retreatMenu.hidden && battle?.phase !== 'over';
  const field = battleActive && target === canvas;
  const selectedUnits = battleActive ? battle.units.filter(u => u.side === 'ally' && !u.fallen && view.selected.has(u.id)) : [];
  const selected = selectedUnits.length > 0;
  const ui = cursorUI(target, selected);
  const gesture: CursorState['gesture'] = battleActive ? dragging ? 'card' : panning ? 'pan' : boxing ? 'box' : lining ? 'line' : 'none' : 'none';
  const hitTest = field && selected && gesture !== 'pan' && gesture !== 'box';
  const foe = hitTest && gesture !== 'line' && aiming !== 'move' ? foeAt(x, y) : null;
  const ally = field && !foe && !aiming && gesture === 'none' && allies().some(u => figureDist(u, x, y) < pickReach());
  // No terrain pick under UI, during a camera drag, or when a unit already supplies the target —
  // and none at all while merely selected: resolveCursor only reads `ground` for a line/card
  // drag or an aimed order, so picking every cursor frame as the men walk out of the gate
  // (제보 2027-01-02) was pure waste.
  const groundWanted = gesture === 'line' || gesture === 'card' || !!aiming;
  const ground = !!(hitTest && groundWanted && !foe && (!ally || !!aiming || gesture !== 'none') && view.pick(x, y));
  const rangedOnly = selected && selectedUnits.every(u => {
    const stats = UNITS[u.kind];
    return !!stats.ranged && (stats.ammo === undefined || (u.ammo ?? 0) > 0) && (stats.quiver === undefined || (u.arrows ?? 0) > 0)
      && (SWORD_BOWS.has(u.kind) ? !(u.citadelSwap?.toSword ?? u.citadelSword)
        : !foe || !stats.closeIn || Math.hypot(u.x - foe.x, u.z - foe.z) >= stats.closeIn);
  });
  setGameCursor(resolveCursor({ loading, nativeDrag: rosterDrag.active, gesture, ui, field, selected, aim: battleActive ? aiming : null, ground, foe: !!foe, ally, rangedOnly }));
}
function scheduleCursorUpdate() {
  if (cursorUpdateQueued || !hasMouse()) return;
  cursorUpdateQueued = true;
  requestAnimationFrame(() => { cursorUpdateQueued = false; updateGameCursor(); });
}
addEventListener('blur', () => { rosterDrag.cancel(); resetBattleCursorGesture(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { rosterDrag.cancel(); resetBattleCursorGesture(); } });
// Refresh after the actual input handler changes selection, aim, a popup, or drag state.
for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture', 'click', 'keydown', 'wheel'] as const) {
  document.addEventListener(type, scheduleCursorUpdate, true);
}
function resetBattleCursorGesture() {
  clearTimeout(pressTimer); pointers.clear(); twoFinger = panning = boxing = lining = false;
  box.hidden = orderLine.hidden = true;
  if (dragging) { dragging = false; ghost.hidden = true; view.aim(null); }
  vcDown = null;
  scheduleCursorUpdate();
}
type KeyboardLock = { lock?: (keys: string[]) => Promise<void>; unlock?: () => void };
const kb = () => (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard;
lockBtn.hidden = coarse || !('requestPointerLock' in canvas);
if ('__TAURI_INTERNALS__' in window) lockBtn.hidden = true;
function requestLock() {
  // Touch devices keep their direct finger controls; synthetic mouse cursors are desktop-only.
  if (coarse) return;
  // Tauri/Windows uses native setCursorGrab to confine the real system cursor.
  // Never start browser Pointer Lock here: it hides the real pointer and activates
  // the synthetic vcursor/event-forwarding path, which adds latency and cursor drift.
  if ('__TAURI_INTERNALS__' in window) return;
  if (!$('settings').hidden || !lockMode || (!fighting && !alwaysConfine) || locked()) return;
  vc.x = mouse.x || innerWidth / 2; vc.y = mouse.y || innerHeight / 2;
  try { const r = canvas.requestPointerLock() as unknown as Promise<void> | undefined; r?.catch?.(() => {}); } catch { /* too soon after an Esc: the next click tries again */ }
}
async function startLock() {
  lockMode = true;
  requestLock();
  lockBtn.classList.add('on');
  toast('마우스 가두기: Esc를 누르면 풀려요');
}
function releasePointerLock() {
  kb()?.unlock?.();
  if (document.pointerLockElement) document.exitPointerLock();
}
function endLock() {
  lockMode = false;
  lockBtn.classList.remove('on');
  releasePointerLock();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
lockBtn.addEventListener('click', () => (lockMode ? endLock() : startLock()));
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && lockMode) endLock(); });
document.addEventListener('pointerlockchange', () => {
  if (locked() && softCursor) { softCursor = false; document.documentElement.removeAttribute('data-soft-cursor'); }
  vcursor.hidden = !locked();
  if (locked()) { mouse.in = true; placeCursor(); }
  else { resetBattleCursorGesture(); scheduleCursorUpdate(); }
});
function placeCursor() {
  positionVirtualCursor(); // raw motion immediately follows the mouse, even between cursor-type refreshes
  mouse.x = vc.x; mouse.y = vc.y;
  scheduleCursorUpdate();
}
/** The game's cursor follows every raw move as it comes (pointerrawupdate, Chrome and Edge), not once a frame as
 *  pointermove does: a frame less behind the hand. Where there is none, pointermove moves it. */
const RAW = 'onpointerrawupdate' in window;
function moveCursor(dx: number, dy: number) {
  vc.x = Math.max(0, Math.min(innerWidth - 1, vc.x + dx));
  vc.y = Math.max(0, Math.min(innerHeight - 1, vc.y + dy));
  placeCursor();
}
if (RAW) addEventListener('pointerrawupdate' as 'pointermove', (e) => { if (locked()) moveCursor(e.movementX, e.movementY); }, { capture: true, passive: true });
/** Locked: a real pointer event is swallowed here and sent again at the game's cursor, to what is under it. */
for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click', 'contextmenu', 'dblclick', 'mousedown', 'mouseup', 'mousemove'] as const) {
  addEventListener(type, (e) => {
    if (!e.isTrusted) return;
    if (!locked()) {
      if (type === 'pointerdown' && e instanceof PointerEvent && !coarse && e.pointerType === 'mouse' && lockMode && !tutorial && (fighting || alwaysConfine) && e.target === canvas) addEventListener('pointerup', () => setTimeout(requestLock), { once: true, capture: true }); // once let go: taking the lock drops the pointer's capture, and a drag under way with it. Mouse only: touch remains direct
      return;
    }
    e.stopImmediatePropagation();
    if (type === 'contextmenu') { e.preventDefault(); return; }
    if (!type.startsWith('pointer') || !(e instanceof PointerEvent)) return; // mouse* and click (a PointerEvent in Chrome): made again below from the pointer events
    if (type === 'pointermove') {
      if (!RAW) moveCursor(e.movementX, e.movementY);
      if (!vcDown) return; // nothing held: only presses and drags need passing on (the canvas does nothing with a bare move)
    }
    const at = vcDown ?? document.elementFromPoint(vc.x, vc.y) ?? canvas;
    const init = { bubbles: true, cancelable: true, composed: true, clientX: vc.x, clientY: vc.y, screenX: vc.x, screenY: vc.y, button: e.button, buttons: e.buttons,
      pointerId: e.pointerId, pointerType: 'mouse', isPrimary: true, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey };
    if (type === 'pointerdown') vcDown = at;
    at.dispatchEvent(new PointerEvent(type, init));
    if (type === 'pointerup' || type === 'pointercancel') {
      const was = vcDown; vcDown = null;
      const over = document.elementFromPoint(vc.x, vc.y);
      if (type === 'pointerup' && e.button === 0 && was && over && (was === over || was.contains(over) || over.contains(was)) && was !== canvas) over.dispatchEvent(new MouseEvent('click', init));
    }
  }, { capture: true });
}

/** A 공격 이동 · M 이동 · P 순찰: the next left click gives that order; a right click or Esc calls it off.
 *  공격 이동: fight whatever is met on the way (a foe clicked: attack it). 이동: walk there without automatically attacking.
 *  순찰: walk to and fro between where each stands and the point clicked, fighting what is met. */
let aiming: Aim | null = null;
function aim(mode: Aim | null) {
  if (mode && !fighting) return;
  if (mode && !view.selected.size) { sfx.ui('error'); toast('먼저 아군을 고르세요'); return; }
  aiming = mode;
  canvas.classList.toggle('aiming', !!mode);
  updateGameCursor();
  if (mode && !('__TAURI_INTERNALS__' in window)) toast(mode === 'attack' ? '공격 이동: 목표 지점을 클릭' : mode === 'move' ? '이동: 목표 지점을 클릭' : '순찰: 반환 지점을 클릭');
}
requestAnimationFrame(() => updateGameCursor());
/** S: stop selected allies and release hold-ground without a movement order. */
function stopSelected(later = false) {
  const ids = allies().filter((u) => view.selected.has(u.id)).map((u) => u.id);
  if (!ids.length) { sfx.ui('error'); toast('먼저 아군을 고르세요'); return; }
  if (later) { queueOrder(battle, ids, { kind: 'stop' }); toast(`${ids.length}명 · 도착 후 정지 예약`); return; } // Shift+S
  const wasHolding = battle.units.some((u) => ids.includes(u.id) && u.hold);
  clearQueue(battle, ids); stop(battle, ids); view.clearOrderPath();
  updateHud();
  toast(`${ids.length}명 정지${wasHolding ? ' · 사수 해제' : ''}`);
}

// ---------- loop ----------
let last = performance.now();
let hudTick = 0;
/** A fight of its own kind (해안 상륙·대회전·호송·시가전): briefed in battle, not at the muster. */
const special = () => !!(here()?.coastAssault || here()?.clash || here()?.convoy || here()?.street || here()?.throne);
let chargeTold = false, throwTold = false; // the general's first charge of a battle gets a word of advice
const bossTold = new Set<string>(); // 보스 고유 패턴: each move's word of advice, once a battle
document.addEventListener('visibilitychange', () => { if (document.hidden && tracking() && ['map','village','setup','hud'].includes(runScreen)) keep(); });
let perfBattle: Battle | null = null, perfFrames: number[] = [], perfSim = 0, perfView = 0, perfAt = 0, perfSpikes = 0;
let idleView = 0;
function frame(now: number) {
  const collectPerf = fighting && !paused && !document.hidden && (perfEnabled.checked || quality === 'auto');
  if ((!collectPerf && perfBattle !== null) || (collectPerf && perfBattle !== battle)) {
    perfBattle = collectPerf ? battle : null;
    perfFrames = []; perfSim = perfView = perfSpikes = 0; perfAt = now;
    $('perf-stats').hidden = true;
  }
  const frameMs = now - last;
  let simMs = 0;
  if (!fighting && !alwaysConfine && locked()) releasePointerLock();
  syncAppCursorGrab();
  if (tracking() && ['map','village','setup','tree','hud'].includes(runScreen) && !(runScreen === 'tree' && treeFromTitle) && !(fighting && paused) && !document.hidden && document.hasFocus()) {
    army.runHistory!.elapsedMs += Math.max(0, Math.min(2000, now - last));
    if (now - lastRunCheckpoint > 15000 && !$('village').classList.contains('elite-spoils')) { lastRunCheckpoint = now; keep(); } // 보상 선택 중 자동 저장은 미룬다: 선택 완료 시 keep('map')이 저장하고, 건너뛰어도 화면을 떠나면 바로 저장된다
  }
  const real = Math.min(0.05, (now - last) / 1000);
  last = now;
  // time slows while you drag a selection or a card; a battle runs a little under real time throughout (BATTLE.tempo)
  const held = (fighting || demo) && view.stopping(real) ? 0 : 1; // 히트스톱
  view.showBoss = fighting && !demo && !tutorial; // 보스 입장: only in a real fight
  if (view.showing !== bossCine) { // 보스 입장: the whole HUD out of the way, as for the landing
    bossCine = view.showing;
    if (bossCine) { $('hud').classList.add('cinematic'); document.body.classList.add('boss-cine'); document.body.append(bossSkip); }
    else { document.body.classList.remove('boss-cine'); bossSkip.remove(); if (!landingPlaying && !marchPlaying && !tourPlaying) $('hud').classList.remove('cinematic'); }
  }
  const scale = (!fighting || paused || escapeHold || view.showing ? 0 : dragging ? BATTLE.slowMo : 1) * BATTLE.tempo * held * view.finisherScale; // 보스 입장: the fight holds still
  if (demo) { // the title screen's battle: no toasts or results; a fresh one a little after it ends
    step(battle, real * BATTLE.tempo * held);
    view.orbit(real * 0.12);
    // the camera drifts after the fight: the middle of everyone still standing
    const up = battle.units.filter((u) => !u.fallen && u.rising <= 0);
    if (up.length) {
      const cx = up.reduce((a, u) => a + u.x, 0) / up.length, cz = up.reduce((a, u) => a + u.z, 0) / up.length;
      const k = 1 - Math.exp(-real * 1.2);
      view.focus.x += (cx - view.focus.x) * k; view.focus.z += (cz - view.focus.z) * k;
    }
    if (battle.phase === 'over' && (demoEnd += real) > 3) startTitleDemoBattle();
  }
  if (fighting) {
    const simStart = collectPerf ? performance.now() : 0;
    const coast = coastFor(battle);
    const clash = clashFor(battle);
    const convoy = convoyFor(battle);
    const advance = (dt: number) => {
      if (coast) stepCoastBattle(coast, dt); else if (clash) stepClashBattle(clash, dt); else if (convoy) stepConvoyBattle(convoy, dt); else if (streetFor(battle)) stepStreetBattle(streetFor(battle)!, dt); else if (throneFor(battle)) stepThroneBattle(throneFor(battle)!, dt); else step(battle, dt);
      if (battle.sig) stepSig(battle, dt);
    };
    if (player) { // 재생: 멈춰 있지 않으면 기록된 진행 호출을 하나씩 (시간 0인 호출은 몰아서)
      if (scale > 0) for (let n = 0; n < 1 + replayRush; n++) {
        let dt: number | null;
        do {
          playerApplying = true; try { for (const [name, args] of player.due()) CMD_FNS[name]?.(battle, ...(decode(battle, args) as never[])); } finally { playerApplying = false; }
          dt = player.next(); if (dt !== null) advance(dt);
        } while (dt === 0);
        if (player.done) { replayEnded(); break; }
        if (replayRush && player.total - player.calls <= replayRush * 2) replayRush = 0;
      }
    } else { recFrame(real * scale); advance(real * scale); }
    if (battle.sig) while (battle.sig.news.length) toast(battle.sig.news.shift()!);
    while (battle.notes?.length) toast(battle.notes.shift()!);
    if (convoy) { // 공성 자재 호위: the woods break out, a cart goes down
      const seen = convoyNews.get(convoy) ?? { ambush: 0, raid: 0, lost: 0 };
      if (convoy.ambush > seen.ambush) toast(convoy.ambush === 1 ? '매복! 숲에서 왕관군이 수레를 노립니다' : '매복! 양쪽 숲에서 왕관군이 나옵니다');
      if (convoy.raid > seen.raid) toast('왕관 창기병이 뒤에서 수레를 덮칩니다!');
      if (convoy.lost > seen.lost) toast(`수레 한 대 파괴! (${convoyCarts(battle)}/${CONVOY.carts}대 남음)`);
      if (convoy.lineHit && !seen.hit && !convoy.lineDown) toast('목적지 수비선! 수비대를 모두 물리쳐야 수레가 지나갑니다');
      if (convoy.lineDown && !seen.down) toast('수비선 돌파! 수레가 성벽으로 향합니다');
      convoyNews.set(convoy, { ambush: convoy.ambush, raid: convoy.raid, lost: convoy.lost, hit: convoy.lineHit, down: convoy.lineDown });
    }
    const tv = throneFor(battle);
    if (tv && battle.throne) { // 왕궁 결전: the doors down, the king at half, the shield up and its priests falling
      const s = throneStatus(tv), seen = throneNews.get(tv) ?? { phase: 1, shield: false, priests: 0, half: false };
      if (s.phase === 2 && seen.phase === 1) { toast('왕궁 대문 돌파! 알현실로'); const b = battle; inkCover(() => { throneTour(b, () => view.playHallShot()); inkReveal(); }); }
      if (s.phase === 2 && s.king <= THRONE.aweAt && !seen.half) toast('검은왕관의 왕이 분노했다!');
      if (s.shield && !seen.shield) toast(`왕좌의 방벽! 화로 곁 사제 ${s.priests}명을 쓰러뜨리세요`);
      else if (s.shield && s.priests < seen.priests) toast(`사제 쓰러짐 · ${s.priests}명 남음`);
      if (!s.shield && seen.shield) toast('방벽이 깨졌다! 지금 몰아쳐라');
      throneNews.set(tv, { phase: s.phase, shield: s.shield, priests: s.priests, half: s.phase === 2 && s.king <= THRONE.aweAt });
    }
    const sv = streetFor(battle);
    if (sv && battle.street) { // 시가전: a barricade down, the prison opened
      const st = battle.street, seen = streetNews.get(sv) ?? { bars: 0, freed: 0, ours: 1, counter: false }, bars = st.bars.reduce((m, x, i) => m | (x.broken ? 1 << i : 0), 0);
      const ours = st.districts.reduce((m, d, i) => m | (d.ours ? 1 << i : 0), 0);
      st.bars.forEach((x, i) => { if (bars & ~seen.bars & (1 << i)) toast(`${x.lane ? '골목' : '큰길'} 바리케이드 돌파! ${STREET.districts[x.k + 1].name}로`); });
      st.districts.forEach((_, i) => { if (ours & ~seen.ours & (1 << i)) toast(`${STREET.districts[i].name} 점령! 연합군이 들어옵니다`); else if (seen.ours & ~ours & (1 << i)) toast(`${STREET.districts[i].name}를 왕관군에게 빼앗겼습니다`); });
      if (st.counter && !seen.counter) toast(`왕관군 반격 예고! ${STREET.districts[st.counter.district].name}를 지키세요`);
      const freed = st.prisons.filter((p) => p.freed).length;
      if (freed > seen.freed) toast(`감옥 해방! 포로 ${STREET.prisoners}명이 합류합니다 (${freed}/${st.prisons.length})`);
      streetNews.set(sv, { bars, freed, ours, counter: !!st.counter });
    }
    if (collectPerf) simMs = performance.now() - simStart;
    if (scale > 0) sfx.hooves(battle); // riders on the move: their hoofbeats
    if ($('settings').hidden) escapeBattleTick();
    for (const e of battle.events) {
      if (e.type === 'outpost') { const o = battle.clash?.outposts; toast(`망루 함락! (${o?.filter((x) => x.taken).length ?? 0}/${o?.length ?? 0}) 그쪽 성벽의 사격이 멈춥니다`); }
      if (e.type === 'gate' && e.broken) toast('성문 돌파! 안뜰로 진격하세요');
      if (e.type === 'fog' && battle.boss && e.last) toast(`${bossName()} 출현`); // a plain wave is told by the countdown bar; the boss's coming still gets its line
      sfx.event(e, battle);
      if (e.type === 'relic') relicAtWork(e.relic);
      if (e.type === 'command') toast(`총대장이 쓰러졌습니다 · ${COMMANDS[battle.cmd!.way].name} 꺼짐`);
      if (e.type === 'mercsCome') toast(`용병단 도착! ${e.n}명이 대열을 갖춰 진격합니다`);
      if (e.type === 'mercsBreak') toast('용병들이 겁을 먹었다: 절반이 계약을 깨고 전장을 떠납니다');
      if (e.type === 'end') {
        const test = testing; // a test fight never reaches finish(): it would settle (and save) the made-up army
        // Let the finishing-blow close-up play out before the result covers it.
        const endedBattle = battle;
        const end = () => { if (battle !== endedBattle || !fighting) return; if (!$('settings').hidden) { window.setTimeout(end, 120); return; } if (view.finishing) { window.setTimeout(end, 120); return; } if (player) toast(`재생: 전투 종료 (${e.won ? '승리' : '패배'})`); else if (test) { if (testing) testEnd(e.won); } else if (tutorial) tutorialEnd(e.won); else finish(e.won); };
        window.setTimeout(end, 1500);
      }
      if (e.type === 'boss') {
        const bk = battle.units.find((u) => u.id === e.id)?.kind ?? 'general', bm = BOSS_MOVES[bk], who = REALMS[battle.realm].bossTitle, teach = bossTipFor(bk);
        if (e.move === 'charge' && teach) { chargeTold = true; toast(bm ? `${who} ${bm.rush}: 창병으로 저지` : '장군 돌격: 창병으로 저지'); }
        if (e.move === 'stopped') toast('돌격 저지');
        if (e.move === 'rage') toast('장군 광폭: 빠르지만 무방비');
        if (e.move === 'horn') toast(inlandRealm(battle.realm) ? '육상 증원 출현' : '친위대 출현');
        if (e.move === 'cry') toast(`${who} ${bm?.cry ?? '함성'}: 주변 ${REALMS[battle.realm].foe} 분발`);
        if (e.move === 'ships') toast('증원 선단 상륙');
        if (e.move === 'throw' && teach) { throwTold = true; toast(`${who} ${bm?.throw ?? '투척'}: 붉은 원 밖으로`); }
        if (e.move === 'shieldwall') toast(teach ? `${who} ${bm?.wall ?? '강철 방패벽'}: ${bm?.wallTip ?? ''}` : `${who} ${bm?.wall ?? '강철 방패벽'}`);
        const tip = BOSS_TIP_SHORT[e.move], full = BOSS_TIP[e.move] ?? '', name = full.includes('!') ? full.split('!')[0] : '';
        if (tip && teach) { bossTold.add(e.move); toast(name ? `${name}: ${tip}` : tip); } // 매번 짧게: the move's name and what to do, every time it comes
      }
    }
    if ((hudTick -= real) <= 0) { updateHud(); hudTick = 0.1; }
    if ($('settings').hidden) keyPan(real);
  } else {
    if (aiming) aim(null);
    if (!keysMenu.hidden) { keysMenu.hidden = true; }
    if (document.pointerLockElement) document.exitPointerLock(); // off the field the real pointer is back (fullscreen stays)
  }
  // The battle canvas is CSS-hidden during roster setup; render only its visible preview.
  const viewStart = collectPerf ? performance.now() : 0;
  if (fighting || demo) { idleView = 0; setIdleQuality(false); view.frame(real * (fighting ? scale : BATTLE.tempo * held), real); }
  else if ($('setup').hidden) { // 배경 전장: 보상·결과 화면은 30fps(12fps는 끊겨 보였고 60fps는 툴팁을 밀었다), 그 밖의 메뉴는 12fps. 품질도 배경 전용으로 낮춘다
    setIdleQuality(true);
    const spoilsOrEnd = !$('end').hidden || $('village').classList.contains('elite-spoils');
    if ((idleView += real) >= (spoilsOrEnd ? 1 / 30 : 1 / 12)) { view.frame(idleView, idleView); idleView = 0; }
  }
  if (collectPerf && frameMs > 0 && frameMs < 1000) {
    perfFrames.push(frameMs); perfSim += simMs; perfView += performance.now() - viewStart;
    if (frameMs > 50) perfSpikes++;
    if (now - perfAt >= 1000 && perfFrames.length) {
      const n = perfFrames.length, mean = perfFrames.reduce((a, v) => a + v, 0) / n;
      const draws = view.renderer.info.render, memory = view.renderer.info.memory;
      const max = Math.max(...perfFrames);
      const sorted = perfFrames.slice().sort((a, b) => a - b), p90 = sorted[Math.floor((n - 1) * .9)];
      const stats = $('perf-stats');
      stats.hidden = !perfEnabled.checked;
      if (perfEnabled.checked) stats.textContent = `FPS ${Math.round(1000 / mean)} · 최저 ${Math.round(1000 / max)}
전투 ${(perfSim / n).toFixed(1)} ms · 화면 CPU ${(perfView / n).toFixed(1)} ms
병력 ${battle.units.filter(u => !u.fallen).length} · 드로우 ${draws.calls}
삼각형 ${draws.triangles.toLocaleString()} · GPU 객체 G${memory.geometries}/T${memory.textures}
50ms 초과 ${perfSpikes}회 · 해상도 ${view.renderer.getPixelRatio().toFixed(2)}×`;
      // Never chase a single hitch. Auto mode reduces resolution only on sustained slow frames
      // when simulation does not already dominate; it restores quality after stable headroom.
      if (quality === 'auto' && now - autoChangedAt >= 5000) {
        const next = mean > 23 && p90 > 25 && perfSim / n < 10 ? Math.max(.6, autoCap - .25)
          : mean < 16 && p90 < 18 && now - autoChangedAt > 10000 ? Math.min(devicePixelRatio, phone ? 1.5 : 2, autoCap + .25) : autoCap; // above the budget only once frames have room
        if (next !== autoCap) { autoCap = next; autoChangedAt = now; qualityPick(); }
      }
      perfFrames = []; perfSim = perfView = perfSpikes = 0; perfAt = now;
    }
  }
  // Moving units, camera motion and screen changes can change the target without any mouse motion.
  if (!cursorUpdateQueued && hasMouse() && now - lastCursorUpdate >= 90 && (mouse.in || locked())) updateGameCursor();
  if (codexDetailClose || !$('begin').hidden || !$('setup').hidden) preview.frame(real);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// A first visit goes straight into the short tutorial battle; it can be left at any time
if (firstVisit()) welcome(); else showTitle();
