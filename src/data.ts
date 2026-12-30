// Every balance number lives here. Distances are in world units (a hex tile is 2 across), times in seconds.
import { CORE } from './core.ts';
export type Origin = 'wetland' | 'nomad' | 'coast' | 'mountain' | 'forest' | 'noble' | 'crescent' | 'citadel' | 'alpine' | 'ashen' | 'hawk' | 'greytower' | 'oakhill' | 'beacon' | FoeOrigin;
/** 적 세력 플레이어블: a foe realm's host, played as one of the army's peoples once its boss has fallen three times (PLAY_TREES). */
export const FOE_PEOPLES = ['dead', 'bandits', 'pirates', 'north', 'south', 'west', 'white', 'lion', 'wolf'] as const;
export type FoePeople = (typeof FOE_PEOPLES)[number];
export type FoeOrigin = `f_${FoePeople}`;
export const foeOrigin = (r: FoePeople): FoeOrigin => `f_${r}`;
export const isFoeOrigin = (o?: Origin | null): o is FoeOrigin => !!o && o.startsWith('f_');
export const foePeopleOf = (o: FoeOrigin): FoePeople => o.slice(2) as FoePeople;
/** The foe kinds that have a played-side version (`p_` + the kind): each realm's tree as the army would raise it. */
export const PLAY_BASES = [
  'boneHusk', 'skeleton', 'archerSkel', 'charger', 'armoredSkel', 'pikeSkel', 'boneKnight', 'bowSkel', 'wraithArcher', 'ghoul', 'boneRider',
  'banditThug', 'banditRaider', 'banditKnife', 'banditArcher', 'banditShield', 'banditAxe', 'banditDeserter', 'banditAssassin', 'banditBlade', 'banditHunter',
  'pirateSwab', 'pirateDeckhand', 'pirateHarpoon', 'pirateCutlass', 'pirateShield', 'pirateTwins', 'pirateDuelist', 'pirateBoatswain', 'pirateCrossbow',
  'thrall', 'raider', 'javelinRaider', 'shieldRaider', 'berserkRaider', 'spearRaider', 'bloodBreaker', 'huscarl', 'bowRaider', 'stormJavelin',
  'sandSlave', 'sandLevy', 'javScout', 'horseScout', 'scimitar', 'twinScimitar', 'sandGuard', 'sandJavelin', 'heatJavelin', 'horseRaider', 'desertCavalry',
  'serf', 'ironLevy', 'ironXbow', 'ironShield', 'heavyMace', 'executioner', 'heavyXbow', 'ironPiercer',
  'whiteServant', 'whiteRecruit', 'whitePike', 'whiteHalberd', 'whitePavise', 'whiteVeteranPike', 'whiteGreatsword',
  'lionPeasant', 'lionMilitia', 'lionBow', 'lionSquire', 'lionSword', 'lionManAtArms', 'lionLongbow', 'lionRoyalBow', 'lionKnight', 'lionHeavyHorse',
  'wolfHerder', 'wolfWarrior', 'wolfHorseBow', 'wolfLightHorse', 'wolfSaber', 'wolfVetHorseBow', 'wolfGuardHorseBow', 'wolfLancer', 'wolfHorseSword', 'wolfBladeRider',
] as const;
export type PlayKind = `p_${(typeof PLAY_BASES)[number]}`;
/** The great houses of 2장: one to each realm, a row of its own in the village, its retainer the prize of the chapter's goal. */
export const HOUSES: readonly Origin[] = ['noble', 'crescent', 'citadel', 'alpine', 'ashen', 'hawk', 'greytower', 'oakhill', 'beacon'];
export const isHouse = (o?: Origin | null) => !!o && HOUSES.includes(o);
/** The house whose lands a realm of 2장 is: the fjord lord in the north, the golden crescent in the south, the black-iron citadel in the west. */
export const houseOf = (realm: string): Origin => (realm === 'south' ? 'crescent' : realm === 'west' ? 'citadel' : realm === 'white' ? 'alpine' : realm === 'lion' ? 'ashen' : realm === 'wolf' ? 'hawk' : realm === 'dead' ? 'greytower' : realm === 'bandits' ? 'oakhill' : realm === 'pirates' ? 'beacon' : 'noble');
/** The three peoples who live on the islands: the villages, the starting draw and the prisoners come from these. */
export const PEOPLES: Origin[] = ['coast', 'mountain', 'forest', 'wetland', 'nomad'];
// Chapter 1 prototypes. Keep out of the campaign draw until encounters and save migration are ready.
export const BANDITS = ['banditThug', 'banditKnife', 'banditRaider', 'banditArcher', 'banditShield', 'banditAssassin', 'banditDeserter', 'banditAxe', 'banditHunter', 'banditBlade', 'banditRavenXbow', 'banditBanner'] as const;
export const PIRATES = ['pirateDeckhand', 'pirateCutlass', 'pirateShield', 'pirateHarpoon', 'pirateCrossbow', 'pirateTwins', 'pirateBoatswain', 'pirateSwab', 'pirateDuelist', 'pirateBoarder', 'pirateMarksman', 'pirateDrummer'] as const;
export const ISLE_BOSSES = ['varkan', 'roque'] as const;
export const isIsleBoss = (kind: UnitKind) => kind === 'varkan' || kind === 'roque';
export type UnitKind = BaseKind | PlayKind;
export type BaseKind =
  | typeof ISLE_BOSSES[number]
  | typeof BANDITS[number] | typeof PIRATES[number]
  | 'greyRetainer' | 'greyOathKnight' | 'greyGuard'
  | 'oakWarden' | 'oakLongbow' | 'oakMarksman' | 'beaconSpear' | 'beaconMarine' | 'beaconGuard'
  | 'nomadRecruit' | 'nomadSaber' | 'nomadShield' | 'nomadGuard' | 'nomadJavelin' | 'nomadVeteranJav' | 'nomadEliteJav' | 'nomadBow' | 'nomadComposite' | 'nomadEliteBow' | 'nomadTwin' | 'nomadHorseBow' | 'marshRecruit' | 'marshBill' | 'marshGlaive' | 'marshReaper' | 'marshPike' | 'marshMace' | 'marshVeteranMace' | 'marshGuard' | 'marshSpearShield' | 'marshSling' | 'marshVeteranSling' | 'marshCrossbow' | 'nomadCamel' | 'marshTowerShield'
  | 'conscript' | 'spearman' | 'pikeman' | 'phalanx' | 'swordsman' | 'guardsman' | 'javelineer' | 'crossbow' | 'arbalest' | 'repeater' | 'paviseGuard'
  | 'highlander' | 'axeman' | 'warlord' | 'berserker' | 'axethrower' | 'shieldbearer' | 'ironclad' | 'ironwall' | 'hammerer' | 'armorBreaker' | 'slinger' | 'stoneSlinger'
  | 'woodsman' | 'hunter' | 'longbow' | 'marksman' | 'swordbow' | 'skirmisher' | 'bladedancer' | 'horseArcher' | 'forestWarrior' | 'greatsword' | 'forestGuardian'
  | 'lancer' | 'knight'
  | 'coastRider' | 'coastBallista' | 'mountainCrusher' | 'windBlade' | 'forestRider' | 'eliteHorseArcher' | 'marshSlingMaster' | 'nomadJavRider' | 'nomadJavRiderVet' | 'nomadJavRiderElite' // 시험판 2: the 3·3·3 trees
  | 'retainer' | 'oathshield' | 'oathguard'
  | 'sandRetainer' | 'sandOathguard' | 'sandEmirGuard' | 'ironRetainer' | 'ironOathguard' | 'ironHouseGuard'
  | 'heroSword' | 'heroSpear' | 'heroGreat' | 'heroBow' | 'heroXbow' | 'heroThrow' | 'heroSling' | 'heroLance' | 'heroAxes' | 'heroRapier' | 'heroBuckler' | 'heroStaff'
  | 'skeleton' | 'charger' | 'shieldSkel' | 'archerSkel' | 'armoredSkel' | 'spearSkel' | 'shaman' | 'general'
  | 'boneKnight' | 'pikeSkel' | 'halberdSkel' | 'bowSkel' | 'wraithArcher' | 'ghoul' | 'boneRider'
  | 'raider' | 'shieldRaider' | 'berserkRaider' | 'javelinRaider' | 'bowRaider' | 'spearRaider' | 'huscarl' | 'hornblower' | 'jarl'
  | 'frostShield' | 'warmonger' | 'bloodBreaker' | 'stormJavelin'
  | 'sandLevy' | 'scimitar' | 'twinScimitar' | 'gladiator' | 'javScout' | 'sandJavelin' | 'heatJavelin' | 'horseScout' | 'horseRaider' | 'desertCavalry' | 'sandGuard' | 'warDrummer' | 'sandLord'
  | 'boneHusk' | 'thrall' | 'sandSlave' | 'serf'
  | 'ironLevy' | 'ironShield' | 'heavyShield' | 'royalGuard' | 'maceman' | 'heavyMace' | 'crusher' | 'ironXbow' | 'heavyXbow' | 'ironPiercer' | 'executioner' | 'standardBearer' | 'ironMarshal'
  | 'whiteServant' | 'whiteRecruit' | 'whiteSpear' | 'whitePike' | 'whiteVeteranPike' | 'whiteAxe' | 'whiteHalberd' | 'whiteVeteranHalberd' | 'whiteXbow' | 'whitePavise' | 'whiteVeteranXbow' | 'whiteBanner' | 'whiteGreatsword' | 'whiteCaptain'
  | 'alpineRetainer' | 'alpineHalberd' | 'alpineGuard'
  | 'lionPeasant' | 'lionMilitia' | 'lionSword' | 'lionManAtArms' | 'lionRoyalGuard' | 'lionSquire' | 'lionKnight' | 'lionHeavyHorse' | 'lionBow' | 'lionLongbow' | 'lionRoyalBow' | 'lionBanner' | 'lionHoundmaster' | 'lionHound' | 'lionCommander'
  | 'ashenRetainer' | 'ashenKnight' | 'ashenOathKnight'
  | 'wolfHerder' | 'wolfWarrior' | 'wolfHorseBow' | 'wolfVetHorseBow' | 'wolfGuardHorseBow' | 'wolfLightHorse' | 'wolfLancer' | 'wolfEliteLancer' | 'wolfSaber' | 'wolfHorseSword' | 'wolfBladeRider' | 'wolfCataphract' | 'wolfBanner' | 'wolfLasso' | 'wolfKhan'
  | 'hawkRider' | 'hawkArcher' | 'hawkGuard'
  | 'crownShield' | 'crownPike' | 'crownCrossbow' | 'crownMace' | 'crownHeavy' | 'crownKnight' | 'crownGuard' | 'crownPriest' | 'crownKing';

export interface UnitStats {
  name: string;
  hp: number;
  dmg: number;
  cooldown: number;
  range: number; // melee reach or shooting range
  speed: number;
  ranged?: boolean;
  def?: number; // 방어력: taken off every blow (at least BATTLE.defFloor of it still gets through)
  acc?: number; // 명중률 %: melee 95 (the dead 90), shooters their own
  eva?: number; // 회피 %: taken off the attacker's 명중률
  trueAim?: boolean; // 명궁: its shots ignore 회피
  antiCharge?: boolean;
  highSaddle?: boolean; // 높은 안장: melee on and from foot soldiers
  shieldWall?: boolean; // 산악 방패병 계열: nearby allies receive ranged protection
  throwStun?: number; // optional duration for a thrown projectile
  bigWall?: boolean; // 거목 방벽: planted after standing still a while
  charge?: boolean;
  mounted?: boolean; // on horseback: fast, slowed on slopes; a mounted charge needs a run-up on flat ground
  pavise?: number; // 은고개: plants a great shield after standing a moment (arrows cut by this share, only while it stands), takes it up again before walking
  cover?: number; // 파비스 근위대: arrows at a friend just behind its planted pavise, cut by this share
  shield?: number; // damage taken from arrows and thrown weapons, multiplier
  guard?: number; // 방패 막기: damage taken from melee blows, multiplier (the fjord lord's shield men)
  meleePierce?: number; // optional melee-only override for a hybrid weapon
  pierce?: number; // share of the target's 방어력 it ignores (crossbows, javelins)
  shieldBreak?: number; // axes: damage multiplier against shield bearers
  noSabre?: boolean; // 시험판 2: a 궁기병 that has not yet learned to draw its blade (the next step does)
  cleave?: number; // melee: also hits this many more foes in front, at 60%
  rage?: boolean; // 분노: below half health it strikes faster and dodges more
  flees?: boolean; // the living foe: when its band breaks it runs for its boat
  ammo?: number; // throwers: throws before closing in to fight hand to hand
  quiver?: number; // 적 궁기병: arrows in the quiver; once they are gone it draws its sabre and rides in
  closeIn?: number; // archers with a blade: draw it when a foe is this close
  melee?: { dmg: number; cooldown: number }; // hand-to-hand blow of a thrower or a blade-and-bow
  volley?: number; // shots loosed at once (a second arrow on the same string, two javelins in one throw)
  recharge?: boolean; // a foot charger that charges again after every run-up
  herald?: boolean; // 뿔나팔·전고·군기: its own side close by strikes faster; the 사냥 goal's quarry
  flank?: number; // 곡도: a blow on a foe's side or back counts this many times
  skirt?: boolean; // 치고 빠지기: steps back a moment after each blow
  kite?: boolean; // 견제: a thrower with throws left steps back from a foe on foot that comes close
  pikeRank?: boolean; // 백십자: nearby pikes support one another in frontal melee
  wall?: boolean; // 방패 밀집: +1 방어력 for each such neighbour close by (FOE_KIT.wallMax)
  stunHit?: number; // 철퇴: every blow staggers its target this many seconds
  drill?: number; // 일제사격: with FOE_KIT.drillCount of its kind close by, its shots count this many times
  tier?: 0 | 1 | 2 | 3 | 4; // allies: 1 = recruit, 2 to 4 = promoted; a foe tree's 0 is the weakest fodder below its root
  origin?: Origin;
  base?: UnitKind; // a played foe kind (p_…): the foe kind it is drawn as and whose own gifts (raise, hounds, lasso) it carries
  note: string; // what it is good at, shown in the roster
}

export const MELEE = 0.8;
/** 직선 이동: a unit walks straight wherever nothing blocks the line, not tile centre to tile centre. */
export const PATH = {
  look: 8, // how many tiles ahead along the path it looks for a straight line
  probe: 0.25, // spacing (world units) of the checks along a straight line
  recheck: 0.3, // seconds before it looks again
};
/** 측면 우회: a fighter stuck behind a friend walks round to an open side of its foe. */
export const FLANK = {
  look: 3.5, // only foes this close (world units) are walked round
  spots: 16, // places tried on the ring round the foe
  room: 0.95, // fraction of a body's width a spot must be clear of others
  detour: 3, // at most this much longer than walking straight at the foe
  crowd: 1.2, // extra cost per friend standing in the way of a spot
  hold: 0.6, // seconds a chosen side is kept before choosing again
};
const BASE_UNITS: Record<BaseKind, UnitStats> = {
  nomadRecruit: { name: '사막 징집병', origin:'nomad', tier:1, hp:62, dmg:8, cooldown:1.15, range:MELEE, speed:2.5, def:1, eva:8, note:'기동성 있는 근접 전투' },
  nomadSaber: { name: '사막 곡도병', origin:'nomad', tier:2, hp:100, dmg:12, cooldown:0.95, range:MELEE, speed:2.55, def:2, shield:.65,eva:12, flank:1.15, note:'곡도 측후방 공격 1.15배' },
  nomadShield: { name: '사막 방패병', origin:'nomad', tier:3, hp:126, dmg:13, cooldown:1.1, range:MELEE, speed:2.25, def:4, shield:.52,eva:8, note:'기동성 있는 근접 전투' },
  nomadCamel: { name: '사막 낙타기수', origin:'nomad', tier:4, mounted:true, charge:true, highSaddle:true, hp:168, dmg:16, cooldown:1.3, range:MELEE+.45, speed:3.3, def:5, shield:.45, eva:4, note:'높은 안장: 보병에게 근접 피해 +30%, 보병에게 받는 근접 피해 -20%' },
  nomadGuard: { name: '사막 중갑방패병', origin:'nomad', tier:4, hp:156, dmg:15, cooldown:1.15, range:MELEE, speed:2.05, def:6, shield:.55,eva:5, note:'기동성 있는 근접 전투' },
  nomadJavelin: { name: '사막 투창병', origin:'nomad', tier:2, hp:85, dmg:16, cooldown:2.1, range:4.5, speed:2.55, def:1, ranged:true,ammo:5,closeIn:1.4,pierce:.35,meleePierce:0,acc:79,melee:{dmg:12,cooldown:1.05}, note:'투척 후 근접무기 전환' },
  nomadVeteranJav: { name: '사막 숙련투창병', origin:'nomad', tier:3, hp:100, dmg:21, cooldown:2.1, range:5, speed:2.55, def:2, ranged:true,ammo:6,closeIn:1.4,pierce:.45,meleePierce:0,acc:83,shield:.68,melee:{dmg:14,cooldown:1.0}, note:'투척 후 근접무기 전환' },
  nomadEliteJav: { name: '사막 정예투창병', origin:'nomad', tier:4, hp:132, dmg:25, cooldown:2.1, range:5.5, speed:2.5, def:3, ranged:true,ammo:7,closeIn:1.4,pierce:.5,meleePierce:0,acc:87,shield:.65,melee:{dmg:17,cooldown:1.0}, note:'투척 후 근접무기 전환' },
  nomadBow: { name: '사막 궁병', origin:'nomad', tier:2, hp:55, dmg:10, cooldown:1.35, range:6.5, speed:2.5, def:1, ranged:true,acc:82,eva:10, note:'원거리 견제' },
  nomadComposite: { name: '사막 복합궁병', origin:'nomad', tier:3, hp:64, dmg:15, cooldown:1.5, range:7.5, speed:2.5, def:1, ranged:true,acc:88,eva:10, note:'원거리 견제' },
  nomadEliteBow: { name: '사막 정예궁병', origin:'nomad', tier:4, hp:76, dmg:19, cooldown:1.6, range:8.5, speed:2.4, def:2, ranged:true,acc:92,eva:10,pierce:.2, note:'원거리 견제' },
  nomadTwin: { name: '사막 쌍곡도병', origin:'nomad', tier:3, hp:105, dmg:12, cooldown:0.75, range:MELEE, speed:2.8, def:2, eva:17, flank:1.25, note:'쌍곡도 연타·측후방 공격 1.25배' },
  nomadHorseBow: { name: '사막 기마궁병', origin:'nomad', tier:3, hp:91, dmg:12, cooldown:1.65, range:7, speed:4, def:2, mounted:true,ranged:true,quiver:14,closeIn:1.6,melee:{dmg:12,cooldown:1.1},acc:84,eva:15, note:'기마궁술·화살 소진 후 곡도' },
  marshRecruit: { name: '습지 징집병', origin:'wetland', tier:1, hp:67, dmg:8, cooldown:1.25, range:MELEE+.15, speed:2.15, def:1, eva:5, note:'기동성 있는 근접 전투' },
  marshBill: { name: '습지 갈고리창병', origin:'wetland', tier:2, hp:86, dmg:11, cooldown:1.4, range:MELEE+.4, speed:2.05, def:2, antiCharge:true,shieldBreak:1.2, note:'장병기 돌격 저지' },
  marshGlaive: { name: '습지 언월도병', origin:'wetland', tier:3, hp:116, dmg:17, cooldown:1.65, range:MELEE+.45, speed:1.95, def:3, cleave:1,shieldBreak:1.25, note:'전방 다수 공격' },
  marshReaper: { name: '습지 장병기 수호병', origin:'wetland', tier:4, hp:153, dmg:21, cooldown:1.8, range:MELEE+.55, speed:1.9, def:5, cleave:2,shieldBreak:1.3, note:'전방 다수 공격' },
  marshPike: { name: '습지 장창병', origin:'wetland', tier:3, hp:112, dmg:12, cooldown:1.35, range:MELEE+.65, speed:2, def:2, antiCharge:true, note:'장병기 돌격 저지' },
  marshMace: { stunHit: 0.2, name: '습지 철퇴방패병', origin:'wetland', tier:2, hp:98, dmg:10, cooldown:1.3, range:MELEE, speed:1.95, def:3, shield:.62,pierce:.2, note:'갑옷 관통·방패 방어' },
  marshVeteranMace: { stunHit: 0.25, name: '습지 중철퇴병', origin:'wetland', tier:3, hp:137, dmg:15, cooldown:1.4, range:MELEE, speed:1.85, def:5, shield:.56,pierce:.35, note:'갑옷 관통·방패 방어' },
  marshGuard: { stunHit: 0.35, name: '습지 철갑수호병', origin:'wetland', tier:4, hp:165, dmg:16, cooldown:1.45, range:MELEE, speed:1.75, def:6, shield:.5,pierce:.4, note:'갑옷 관통·방패 방어' },
  marshTowerShield: { name: '습지 거목방패병', origin:'wetland', tier:4, hp:178, dmg:13, cooldown:1.4, range:MELEE+.35, speed:1.45, def:6, shield:.6, antiCharge:true, bigWall:true, note:'거목 방벽: 1초 멈춰 서면 자신 화살 피해 -60%, 가까운 아군 화살 피해 -50%' },
  marshSpearShield: { name: '습지 방패창병', origin:'wetland', tier:3, hp:132, dmg:12, cooldown:1.3, range:MELEE+.35, speed:1.9, def:4, shield:.55,antiCharge:true, note:'장병기 돌격 저지' },
  marshSling: { name: '습지 투석병', origin:'wetland', tier:2, hp:74, dmg:13, cooldown:1.7, range:5.5, speed:2.3, def:1, ranged:true,ammo:6,closeIn:1.4,acc:78,melee:{dmg:10,cooldown:1.15}, note:'투척 후 근접무기 전환' },
  marshVeteranSling: { name: '습지 숙련투석병', origin:'wetland', tier:3, hp:99, dmg:17, cooldown:1.85, range:6.5, speed:2.2, def:2, ranged:true,ammo:8,throwStun:.4,closeIn:1.4,acc:84,melee:{dmg:13,cooldown:1.1}, note:'돌 8발, 지속 견제·경직 0.4초' },
  marshCrossbow: { name: '습지 사냥쇠뇌병', origin:'wetland', tier:3, hp:88, dmg:20.5, cooldown:2.7, range:8, speed:2.1, def:2, ranged:true,acc:88,pierce:.55, note:'원거리 견제' },
  // Chapter 4, Black Crown: enemy-only independent unit definitions (not in the chapter 1–3 pools).
  crownShield: { name: '왕관 방패병', tier: 2, hp: 67, dmg: 7, cooldown: 1.5, range: MELEE, speed: 1.4, def: 3, wall: true, shield: .4, note: '밀집 방패벽. 정면에서 강하고 도끼에 취약' },
  crownPike: { name: '왕관 장창병', tier: 3, hp: 88, dmg: 12, cooldown: 1.45, range: MELEE + .78, speed: 1.72, antiCharge: true, pikeRank: true, def: 3, note: '방패벽 뒤에서 장창으로 보병과 기병을 저지' },
  crownCrossbow: { name: '왕관 쇠뇌병', tier: 3, hp: 46, dmg: 14.5, cooldown: 3, range: 7.5, speed: 1.5, ranged: true, def: 2, acc: 90, drill: 1.1, pierce: .6, shield: .6, note: '직사 쇠뇌와 일제사격. 기병에 취약' },
  crownMace: { name: '왕관 철퇴병', tier: 3, hp: 72, dmg: 12.5, cooldown: 1.45, range: MELEE, speed: 1.5, def: 4, stunHit: .25, pierce: .35, note: '철퇴의 경직과 넉백. 방어선 피격 시 역습' },
  crownHeavy: { name: '왕관 중갑병', tier: 3, hp: 83, dmg: 9, cooldown: 1.5, range: MELEE, speed: 1.35, def: 5, wall: true, shield: .35, note: '두꺼운 판금 및 방패. 예비대 전열' },
  crownKnight: { name: '왕관 창기병', tier: 3, hp: 104, dmg: 14, cooldown: 1.35, range: MELEE + .3, speed: 3.8, mounted: true, charge: true, def: 6, eva: 5, note: '예비대 돌격. 장창에 취약' },
  crownGuard: { name: '왕관 친위병', tier: 4, hp: 108, dmg: 12.1, cooldown: 1.45, range: MELEE + .3, speed: 1.35, def: 6, wall: true, antiCharge: true, shield: .3, note: '최종 거점 수비. 정면 방패벽과 돌격 저지' },
  crownPriest: { name: '왕관 사제', tier: 3, hp: 90, dmg: 6, cooldown: 1.8, range: 6, speed: 1.2, ranged: true, acc: 70, def: 3, note: '최후의 왕좌. 화로를 지키며 왕의 방패를 잇는다. 쓰러지면 빛줄기가 끊긴다' },
  crownKing: { name: '모르반', tier: 4, hp: 1150, dmg: 16, cooldown: 1.7, range: MELEE + 0.45, speed: 1.4, def: 3, cleave: 1, note: '4장 최종 보스. 검은 칙령·근위대 소집·왕관의 위압·최후의 왕좌' },
  // 해안 도시: 창, 검방, 석궁. 갈래가 셋으로 넓게 퍼진다
  conscript: { name: '해안 징집병', shield: 0.8, tier: 1, origin: 'coast', hp: 60, dmg: 8, cooldown: 1.2, range: MELEE, speed: 2.2, def: 1, eva: 5, note: '창·방패 신병. 화살 조금 막음' },
  spearman: { name: '해안 창병', tier: 2, origin: 'coast', hp: 80, dmg: 9, cooldown: 1.3, range: MELEE + 0.3, speed: 2.0, antiCharge: true, def: 2, eva: 5, note: '돌격 저지, 반격 2배' },
  pikeman: { name: '해안 장창병', tier: 3, origin: 'coast', hp: 112, dmg: 12, cooldown: 1.4, range: MELEE + 0.6, speed: 1.9, antiCharge: true, def: 2, note: '최장 창. 뒷줄 공격, 돌격 관통' },
  phalanx: { name: '해안 방진대장', shield: 0.55, tier: 4, origin: 'coast', hp: 150, dmg: 14, cooldown: 1.4, range: MELEE + 0.6, speed: 1.8, antiCharge: true, def: 5, note: '돌격 저지. 높은 방어, 화살 피해 55%' },
  swordsman: { name: '해안 검방병', shield: 0.6, tier: 2, origin: 'coast', hp: 100, dmg: 9, cooldown: 1.0, range: MELEE, speed: 2.1, def: 3, eva: 10, note: '균형형 방패병. 화살 피해 60%' },
  guardsman: { name: '해안 근위병', shield: 0.45, tier: 3, origin: 'coast', hp: 124, dmg: 10, cooldown: 1.0, range: MELEE, speed: 1.9, def: 5, eva: 5, note: '호위: 옆 아군 피해 20% 대신 받음' },
  javelineer: { name: '해안 투창병', shield: 0.6, ammo: 5, closeIn: 1.4, pierce: 0.5, melee: { dmg: 14, cooldown: 1.1 }, tier: 3, origin: 'coast', hp: 116, dmg: 21, cooldown: 2.5, range: 4.5, speed: 2.2, ranged: true, def: 2, acc: 80, eva: 10, note: '투창 5자루: 맞으면 경직. 관통 50%' },
  crossbow: { name: '해안 석궁병', pierce: 0.5, tier: 2, origin: 'coast', hp: 42, dmg: 13, cooldown: 2.7, range: 8, speed: 2.0, ranged: true, acc: 90, eva: 5, note: '한 방이 강함. 관통 50%' },
  arbalest: { name: '해안 중석궁병', pierce: 0.7, tier: 3, origin: 'coast', hp: 46, dmg: 20, cooldown: 3.3, range: 10, speed: 1.9, ranged: true, def: 1, acc: 95, note: '최장 사거리, 관통 70%. 장전 느림' },
  lancer: { name: '해안 창기병', tier: 3, origin: 'coast', mounted: true, charge: true, hp: 112, dmg: 18, cooldown: 1.95, range: MELEE + 0.3, speed: 4.0, def: 3, eva: 10, note: '평지 2.5칸 도움닫기 후 돌격 3배. 직접 이동으로 재돌격. 창병에 막힘' },
  knight: { name: '해안 중기병', tier: 4, origin: 'coast', mounted: true, charge: true, hp: 165, dmg: 24, cooldown: 2.0, range: MELEE + 0.3, speed: 3.6, def: 6, note: '높은 방어. 평지 2.5칸 도움닫기 후 돌격 3배. 직접 이동으로 재돌격' },
  repeater: { name: '해안 연노병', tier: 3, origin: 'coast', hp: 55, dmg: 9, cooldown: 0.95, range: 7, speed: 2.1, ranged: true, acc: 78, eva: 5, note: '연사. 방어력 없는 적에 강함' },
  paviseGuard: { name: '해안 방패 석궁병', tier: 3, origin: 'coast', hp: 82, dmg: 14, cooldown: 2.4, range: 7.5, speed: 1.55, ranged: true, shield: 0.45, def: 3, acc: 86, note: '큰 방패로 화살 피해 감소. 느리지만 잘 버팀' },
  // 산악 부족: 도끼와 갑옷. 두 갈래가 길게 이어진다
  highlander: { name: '산악 징집병', tier: 1, origin: 'mountain', hp: 74, dmg: 7, cooldown: 1.3, range: MELEE, speed: 1.8, def: 2, eva: 5, note: '튼튼한 도끼 신병' },
  axeman: { name: '산악 도끼병', shieldBreak: 1.5, tier: 2, origin: 'mountain', hp: 108, dmg: 15, cooldown: 1.5, range: MELEE, speed: 1.8, def: 2, acc: 90, eva: 5, note: '크게 베기. 방패에 1.5배' },
  warlord: { name: '산악 양손도끼병', shieldBreak: 1.5, cleave: 2, tier: 3, origin: 'mountain', hp: 130, dmg: 19, cooldown: 1.9, range: MELEE + 0.2, speed: 1.8, def: 3, acc: 85, note: '앞의 적 셋 베기. 방패에 1.5배' },
  berserker: { name: '산악 광전사', shieldBreak: 1.5, rage: true, tier: 4, origin: 'mountain', hp: 180, dmg: 17, cooldown: 1.1, range: MELEE, speed: 2.4, def: 3, acc: 90, eva: 15, note: '쌍도끼 연타. 체력 60% 아래: 분노(공격 속도 대폭 상승·회피 상승)' },
  axethrower: { name: '산악 투척도끼병', shieldBreak: 1.5, ammo: 5, closeIn: 1.4, melee: { dmg: 16, cooldown: 1.3 }, tier: 3, origin: 'mountain', hp: 140, dmg: 23, cooldown: 2.4, range: 4, speed: 1.9, ranged: true, def: 2, acc: 80, eva: 10, note: '투척 도끼 5자루: 맞으면 경직. 투척·근접 방패에 1.5배' },
  shieldbearer: { name: '산악 방패병', shieldWall: true, shield: 0.55, tier: 2, origin: 'mountain', hp: 120, dmg: 8, cooldown: 1.4, range: MELEE, speed: 1.6, def: 4, note: '방패벽: 뒤 아군 화살 피해 -25%' },
  ironclad: { name: '산악 중갑병', shieldWall: true, shield: 0.5, tier: 3, origin: 'mountain', hp: 145, dmg: 9, cooldown: 1.4, range: MELEE, speed: 1.5, def: 6, note: '높은 방어력. 주변 아군 화살 피해 -25%' },
  ironwall: { name: '산악 철벽수호병', shieldWall: true, shield: 0.4, tier: 4, origin: 'mountain', hp: 175, dmg: 10, cooldown: 1.4, range: MELEE, speed: 1.5, def: 7, note: '가장 단단한 방패병. 주변 아군 화살 피해 -25%' },
  hammerer: { name: '산악 전투망치병', pierce: 0.4, stunHit: 0.3, tier: 3, origin: 'mountain', hp: 138, dmg: 21, cooldown: 1.8, range: MELEE + 0.15, speed: 1.55, def: 4, note: '느리지만 강한 일격. 방어력 40% 무시, 맞은 적 0.3초 기절' },
  armorBreaker: { name: '산악 갑옷 파쇄병', pierce: 0.7, stunHit: 0.35, tier: 4, origin: 'mountain', hp: 165, dmg: 25, cooldown: 2.2, range: MELEE + 0.2, speed: 1.45, def: 5, note: '중장갑 적 제압. 방어력 70% 무시, 맞은 적 0.35초 기절' },
  slinger: { name: '산악 투석병', ammo: 5, closeIn: 1.5, melee: { dmg: 11, cooldown: 1.4 }, tier: 2, origin: 'mountain', hp: 85, dmg: 14, cooldown: 1.8, range: 5.5, speed: 1.85, ranged: true, def: 1, acc: 78, note: '돌 5발 투척. 원거리 견제 후 근접전' },
  stoneSlinger: { name: '산악 강철 투석병', ammo: 6, throwStun: 0.65, closeIn: 1.5, melee: { dmg: 14, cooldown: 1.3 }, tier: 3, origin: 'mountain', hp: 104, dmg: 19, cooldown: 1.95, range: 6.5, speed: 1.9, ranged: true, def: 2, acc: 84, note: '무거운 돌 6발. 경직 0.65초' },
  // 숲 민족: 활과 칼. 빠르다
  woodsman: { name: '숲 징집병', tier: 1, origin: 'forest', hp: 60, dmg: 7, cooldown: 1.0, range: MELEE, speed: 2.8, eva: 15, note: '빠른 단검 신병' },
  hunter: { name: '숲 단궁병', tier: 2, origin: 'forest', hp: 48, dmg: 9, cooldown: 1.15, range: 6, speed: 2.8, ranged: true, acc: 80, eva: 15, note: '빠른 연사, 빠른 이동' },
  longbow: { name: '숲 장궁병', tier: 3, origin: 'forest', hp: 52, dmg: 14, cooldown: 1.7, range: 9, speed: 2.8, ranged: true, acc: 85, eva: 15, note: '먼 사거리, 빠른 사격. 고지 추천' },
  marksman: { name: '숲 명궁', trueAim: true, pierce: 0.4, tier: 4, origin: 'forest', hp: 58, dmg: 19, cooldown: 1.8, range: 11, speed: 2.9, ranged: true, def: 1, acc: 100, eva: 20, note: '회피 무시, 관통 40%. 최장 사거리' },
  swordbow: { name: '숲 검활병', closeIn: 1.8, melee: { dmg: 11, cooldown: 0.95 }, tier: 3, origin: 'forest', hp: 76, dmg: 12, cooldown: 1.2, range: 6, speed: 3.0, ranged: true, def: 1, acc: 90, eva: 20, note: '원거리는 활, 근접은 칼' },
  skirmisher: { name: '숲 습격병', tier: 2, origin: 'forest', hp: 62, dmg: 8, cooldown: 0.65, range: MELEE, speed: 3.2, eva: 30, note: '최고 회피, 빠름. 방어력에 약함' },
  horseArcher: { name: '숲 궁기병', tier: 3, origin: 'forest', mounted: true, ranged: true, quiver: 14, closeIn: 1.6, melee: { dmg: 10, cooldown: 1.2 }, hp: 80, dmg: 11, cooldown: 1.5, range: 6.5, speed: 4.2, def: 1, acc: 85, eva: 20, note: '달리며 사격. 최고 속도. 화살 14발, 다 쏘면 등의 검을 뽑아 치고 빠짐' },
  bladedancer: { name: '숲 쌍검병', tier: 3, origin: 'forest', hp: 90, dmg: 10, cooldown: 0.58, range: MELEE, speed: 3.4, def: 1, acc: 90, eva: 30, note: '높은 회피, 연타. 방어력에 약함' },
  // 시험판 2 (최소 구성판): each people three lines to the fourth step; in a line one function, the step raises only its numbers
  coastRider: { name: '해안 경기병', tier: 2, origin: 'coast', mounted: true, hp: 96, dmg: 12, cooldown: 1.2, range: MELEE + 0.2, speed: 4, def: 2, eva: 10, note: '말을 타고 빠르게 움직이며 칼로 싸움. 돌격은 아직 못 함' },
  coastBallista: { name: '해안 성벽 쇠뇌수', pierce: 0.85, tier: 4, origin: 'coast', hp: 58, dmg: 28, cooldown: 3.6, range: 11.5, speed: 1.8, ranged: true, def: 2, acc: 97, note: '가장 무거운 쇠뇌. 최장 사거리, 관통 85%' },
  mountainCrusher: { name: '산악 분쇄자', pierce: 1, stunHit: 0.4, tier: 4, origin: 'mountain', hp: 190, dmg: 29, cooldown: 2.3, range: MELEE + 0.2, speed: 1.45, def: 6, note: '방어력을 전부 무시하는 일격, 맞은 적 0.4초 기절' },
  windBlade: { name: '숲 칼바람 검무사', tier: 4, origin: 'forest', hp: 112, dmg: 12, cooldown: 0.52, range: MELEE, speed: 3.5, def: 2, acc: 92, eva: 38, note: '가장 높은 회피, 빠른 연타. 방어력에 약함' },
  forestRider: { name: '숲 기마척후', tier: 2, origin: 'forest', mounted: true, ranged: true, quiver: 10, closeIn: 1.6, melee: { dmg: 8, cooldown: 1.2 }, hp: 62, dmg: 8, cooldown: 1.6, range: 6, speed: 4.2, def: 1, acc: 80, eva: 18, note: '가벼운 궁기병. 달리며 사격, 화살 10발' },
  eliteHorseArcher: { name: '숲 정예 궁기병', tier: 4, origin: 'forest', mounted: true, ranged: true, quiver: 18, closeIn: 1.6, melee: { dmg: 13, cooldown: 1.1 }, hp: 104, dmg: 15, cooldown: 1.4, range: 7.5, speed: 4.3, def: 2, acc: 90, eva: 24, note: '달리며 정확하게 사격. 화살 18발' },
  marshSlingMaster: { name: '습지 늪의 투석대장', origin: 'wetland', tier: 4, hp: 125, dmg: 21, cooldown: 1.8, range: 7, speed: 2.15, def: 3, ranged: true, ammo: 10, throwStun: 0.5, closeIn: 1.4, acc: 88, melee: { dmg: 16, cooldown: 1.1 }, note: '무거운 돌 10발, 경직 0.5초' },
  nomadJavRider: { name: '사막 투척기병', origin: 'nomad', tier: 2, hp: 82, dmg: 15, cooldown: 2, range: 4.5, speed: 4.1, def: 1, mounted: true, ranged: true, quiver: 5, throwStun: 0.4, closeIn: 1.6, melee: { dmg: 10, cooldown: 1.15 }, acc: 80, eva: 15, note: '말 타고 다가가 창을 던지고 빠짐. 맞으면 경직' },
  nomadJavRiderVet: { name: '사막 숙련 투척기병', origin: 'nomad', tier: 3, hp: 104, dmg: 20, cooldown: 1.9, range: 4.8, speed: 4.1, def: 2, mounted: true, ranged: true, quiver: 6, throwStun: 0.45, closeIn: 1.6, melee: { dmg: 13, cooldown: 1.1 }, acc: 84, eva: 15, note: '말 타고 다가가 창을 던지고 빠짐. 창 6자루' },
  nomadJavRiderElite: { name: '사막 정예 투척기병', origin: 'nomad', tier: 4, hp: 128, dmg: 25, cooldown: 1.8, range: 5, speed: 4.1, def: 3, mounted: true, ranged: true, quiver: 7, throwStun: 0.5, closeIn: 1.6, melee: { dmg: 16, cooldown: 1.05 }, acc: 88, eva: 15, note: '말 타고 다가가 창을 던지고 빠짐. 창 7자루' },
  forestWarrior: { name: '숲의 전사', tier: 2, origin: 'forest', hp: 92, dmg: 13, cooldown: 1.15, range: MELEE, speed: 2.8, def: 2, eva: 20, note: '빠른 기동력과 균형 잡힌 근접 전투' },
  greatsword: { name: '숲 대검병', tier: 3, origin: 'forest', hp: 120, dmg: 19, cooldown: 1.8, range: MELEE + 0.25, speed: 2.35, def: 2, cleave: 2, note: '넓게 휘둘러 전방의 적 여럿 공격' },
  forestGuardian: { name: '숲의 수호자', tier: 4, origin: 'forest', hp: 150, dmg: 22, cooldown: 1.75, range: MELEE + 0.3, speed: 2.25, def: 4, cleave: 3, note: '넓은 범위의 강력한 베기. 다수전에 강함' },
  // 북방 피오르 가문: a slow, armoured mace-and-shield household.
  // 회색 탑 가문 (1장): long sword and kite shield, the plainest of the great houses' foot; hired earliest, so about 80% of 2장's fjord retainers rank for rank
  greyRetainer: { name: '회색 탑 종사', shield: 0.5, guard: 0.9, pierce: 0.2, tier: 2, origin: 'greytower', hp: 109, dmg: 11, cooldown: 1.2, range: MELEE, speed: 1.85, def: 3, eva: 5, note: '장검과 카이트 방패. 근접 피해 10% 막음' },
  greyOathKnight: { name: '회색 탑 서약기사', shield: 0.45, guard: 0.8, pierce: 0.3, tier: 3, origin: 'greytower', hp: 133, dmg: 12, cooldown: 1.2, range: MELEE, speed: 1.75, def: 5, eva: 5, note: '사슬과 판금. 근접 피해 20% 막음' },
  oakWarden: { name: '참나무 사냥터지기', tier: 2, origin: 'oakhill', closeIn: 1.8, melee: { dmg: 7, cooldown: 1.0 }, hp: 42, dmg: 12, cooldown: 1.55, range: 7, speed: 2.6, ranged: true, def: 1, acc: 82, eva: 6, note: '장궁과 사냥칼. 붙으면 칼로 싸움' },
  oakLongbow: { name: '참나무 장궁 종사', tier: 3, origin: 'oakhill', closeIn: 1.8, melee: { dmg: 9, cooldown: 1.0 }, hp: 66, dmg: 17.7, cooldown: 1.65, range: 8, speed: 2.5, ranged: true, def: 1, acc: 85, eva: 6, note: '사슬 셔츠와 장궁. 먼 사거리' },
  oakMarksman: { name: '참나무 영주 사수', tier: 4, origin: 'oakhill', closeIn: 1.8, melee: { dmg: 10.5, cooldown: 1.0 }, pierce: 0.25, hp: 74, dmg: 19.8, cooldown: 1.7, range: 9, speed: 2.5, ranged: true, def: 2, acc: 90, eva: 6, note: '영주가의 사수. 관통 25%, 최장 사거리' },
  beaconSpear: { name: '등대 창병', tier: 2, origin: 'beacon', shield: 0.55, guard: 0.9, hp: 111, dmg: 12.5, cooldown: 1.35, range: MELEE + 0.3, speed: 1.9, antiCharge: true, def: 3, eva: 5, note: '창과 원형 방패. 돌격 저지, 반격 2배' },
  beaconMarine: { name: '등대 해병', tier: 3, origin: 'beacon', shield: 0.48, guard: 0.85, pierce: 0.15, hp: 136, dmg: 13.5, cooldown: 1.35, range: MELEE + 0.45, speed: 1.85, antiCharge: true, def: 5, eva: 5, note: '긴 창. 뒷줄에서도 찌름, 돌격 저지' },
  beaconGuard: { name: '등대 근위', tier: 4, origin: 'beacon', shield: 0.45, guard: 0.8, pierce: 0.25, hp: 170, dmg: 14, cooldown: 1.3, range: MELEE + 0.5, speed: 1.8, antiCharge: true, def: 6, eva: 5, note: '등대 성의 마지막 근위. 긴 창과 판금' },
  greyGuard: { name: '회색 탑 근위기사', shield: 0.4, guard: 0.75, pierce: 0.4, tier: 4, origin: 'greytower', hp: 165, dmg: 13, cooldown: 1.2, range: MELEE, speed: 1.7, def: 6, eva: 5, note: '백작가의 마지막 근위. 근접 피해 25% 막음' },
  retainer: { stunHit: 0.2, name: '피오르 철퇴 종사', shield: 0.5, guard: 0.9, pierce: 0.25, tier: 2, origin: 'noble', hp: 120, dmg: 11, cooldown: 1.2, range: MELEE, speed: 1.8, def: 3, eva: 5, note: '철퇴로 갑옷을 뭉갬. 근접 피해 10% 막음' },
  oathshield: { stunHit: 0.25, name: '피오르 서약 철퇴병', shield: 0.45, guard: 0.8, pierce: 0.35, tier: 3, origin: 'noble', hp: 164, dmg: 14, cooldown: 1.25, range: MELEE, speed: 1.7, def: 4, note: '두꺼운 갑옷. 철퇴 관통, 근접 피해 20% 막음' },
  oathguard: { stunHit: 0.35, name: '피오르 맹세의 방패', shield: 0.4, guard: 0.75, pierce: 0.45, tier: 4, origin: 'noble', hp: 173, dmg: 15, cooldown: 1.25, range: MELEE, speed: 1.65, def: 6, note: '판금과 금장 철퇴. 근접 피해 25% 막음' },
  // 남방 황금 초승달 가문: javelin, one-handed curved blade and shield; throws first, then cuts in at the side.
  sandRetainer: { name: '초승달 투창 종사', origin: 'crescent', tier: 2, ranged: true, ammo: 3, closeIn: 1.4, pierce: 0.25, shield: 0.6, flank: 1.2, melee: { dmg: 9, cooldown: 1.0 }, hp: 84, dmg: 18, cooldown: 2.4, range: 4.5, speed: 2.5, def: 2, acc: 80, eva: 9, note: '투창 3자루: 맞으면 경직. 곡도와 방패로 근접, 측면 공격 1.2배' },
  sandOathguard: { name: '초승달 곡도 투창병', origin: 'crescent', tier: 3, ranged: true, ammo: 4, closeIn: 1.4, pierce: 0.3, shield: 0.5, flank: 1.25, melee: { dmg: 13.5, cooldown: 0.95 }, hp: 152, dmg: 22, cooldown: 2.3, range: 4.8, speed: 2.6, def: 2, acc: 82, eva: 10, note: '투창 4자루, 관통 30%. 곡도 연타, 측면 공격 1.25배' },
  sandEmirGuard: { name: '황금 초승달 친위대', origin: 'crescent', tier: 4, ranged: true, ammo: 5, closeIn: 1.4, pierce: 0.35, shield: 0.45, flank: 1.3, melee: { dmg: 14, cooldown: 0.9 }, hp: 163, dmg: 24.5, cooldown: 2.2, range: 5, speed: 2.7, def: 4, acc: 85, eva: 11, note: '가문의 최정예. 투창 5자루, 금장 곡도와 방패, 측면 공격 1.3배' },
  // 서방 흑철 성채 가문: a heavy crossbow to shoot with, a two-handed sword on the back for whoever comes close.
  ironRetainer: { name: '성채 쇠뇌 종사', origin: 'citadel', tier: 2, ranged: true, closeIn: 1.8, pierce: 0.3, meleePierce: 0.1, cleave: 1, melee: { dmg: 10.5, cooldown: 1.6 }, hp: 48, dmg: 16.5, cooldown: 2.8, range: 8, speed: 1.9, def: 1, acc: 90, eva: 5, note: '쇠뇌 관통 40%. 붙으면 양손검으로 옆 적까지 벰' },
  ironOathguard: { name: '성채 강철 쇠뇌병', origin: 'citadel', tier: 3, ranged: true, closeIn: 1.8, pierce: 0.75, meleePierce: 0.15, cleave: 1, melee: { dmg: 12.5, cooldown: 1.6 }, hp: 80, dmg: 24, cooldown: 3, range: 9, speed: 1.8, def: 1, acc: 92, eva: 5, note: '강철 쇠뇌 관통 45%, 긴 사거리. 양손검 휩쓸기' },
  ironHouseGuard: { name: '흑철 성채 쇠뇌기사', origin: 'citadel', tier: 4, ranged: true, closeIn: 1.8, pierce: 0.85, meleePierce: 0.2, cleave: 1, melee: { dmg: 13, cooldown: 1.6 }, hp: 82, dmg: 27, cooldown: 2.6, range: 9.5, speed: 1.75, def: 2, acc: 95, eva: 5, note: '가문의 최정예. 흑철 쇠뇌 관통 50%, 양손검 관통 20%, 휩쓸기' },
  // 장수
  // 장수: 무기 다섯 갈래. 장수마다 정해진 패시브와 자동 기술은 heroes.ts
  heroSword: { name: '검방패 장수', shield: 0.6, hp: 175, dmg: 11, cooldown: 1.15, range: MELEE + 0.1, speed: 2.3, def: 2, eva: 5, note: '버티기. 화살 피해 60%' },
  heroSpear: { name: '창 장수', antiCharge: true, hp: 145, dmg: 11, cooldown: 1.25, range: MELEE + 0.5, speed: 2.3, def: 2, eva: 5, note: '길목 차단. 돌격 저지' },
  heroGreat: { name: '양손검 장수', cleave: 1, hp: 150, dmg: 15, cooldown: 1.5, range: MELEE + 0.2, speed: 2.3, def: 2, eva: 5, note: '광역 베기. 옆 적까지' },
  heroBow: { name: '장궁 장수', ranged: true, hp: 120, dmg: 11, cooldown: 1.45, range: 8, speed: 2.6, acc: 90, eva: 10, note: '원거리 저격. 빠른 이동' },
  heroThrow: { name: '투창 장수', ranged: true, ammo: 10, closeIn: 1.4, pierce: 0.4, meleePierce: 0, hp: 115, dmg: 16, cooldown: 2.0, range: 5, speed: 2.6, def: 1, acc: 88, eva: 10, melee: { dmg: 13, cooldown: 1.0 }, note: '투창을 던지다 다 떨어지면 칼로 싸운다' },
  heroSling: { name: '돌팔매 장수', ranged: true, ammo: 24, closeIn: 1.4, hp: 112, dmg: 12, cooldown: 1.5, range: 6.5, speed: 2.4, def: 1, acc: 86, eva: 12, melee: { dmg: 10, cooldown: 1.1 }, note: '돌을 던져 적을 움찔하게 한다' },
  heroLance: { name: '기마 창 장수', mounted: true, charge: true, hp: 185, dmg: 21, cooldown: 2.0, range: MELEE + 0.3, speed: 3.7, def: 6, eva: 5, note: '돌격 기병. 평지 도움닫기 후 돌격 3배, 직접 이동으로 재돌격' },
  heroAxes: { name: '쌍도끼 장수', flank: 1.25, shieldBreak: 1.5, hp: 140, dmg: 8, cooldown: 0.72, range: MELEE, speed: 2.6, def: 0, eva: 8, note: '빠른 연타. 방패에 1.5배, 옆·뒤를 치면 더 아프다. 갑옷이 없다' },
  heroRapier: { name: '결투검 장수', hp: 125, dmg: 12, cooldown: 0.95, range: MELEE + 0.2, speed: 2.6, def: 1, acc: 98, eva: 20, note: '높은 회피. 한 명씩 정확히 찌른다' },
  heroBuckler: { name: '경쇠뇌 장수', ranged: true, closeIn: 1.6, shield: 0.8, guard: 0.85, pierce: 0.3, meleePierce: 0, melee: { dmg: 11, cooldown: 0.9 }, hp: 135, dmg: 13, cooldown: 1.9, range: 7, speed: 2.5, def: 2, acc: 90, eva: 10, note: '가벼운 쇠뇌로 쏘다가, 적이 붙으면 숏소드와 버클러로 싸운다' },
  heroStaff: { name: '막대 장수', hp: 175, dmg: 8, cooldown: 1.0, range: MELEE + 0.5, speed: 2.4, def: 1, eva: 15, note: '피해는 낮지만 맞힐 때마다 밀쳐내고 멈춰 세운다' },
  heroXbow: { name: '석궁 장수', ranged: true, pierce: 0.5, hp: 120, dmg: 17, cooldown: 2.7, range: 7, speed: 2.2, def: 1, acc: 90, eva: 5, note: '관통 사격. 방어력 절반 무시' },
  // 망자
  // 망자: 승급 트리 (FOE_TREES). 병사(T1)에서 방패·창·궁·돌격 네 갈래가 T4까지 오른다
  boneHusk: { name: '망자 잔해', tier: 0, hp: 28, dmg: 5, cooldown: 1.5, range: MELEE, speed: 1.5, note: '반쯤 부서진 해골. 가장 약한 망자, 앞쪽 섬에 많음' },
  // 검은까마귀 도적단
  varkan: { name: '까마귀왕 바르칸', hp: 490, dmg: 19, cooldown: 1.5, range: MELEE + .25, speed: 1.85, def: 3, note: '쇠뇌로 후열을 겨누고 전방을 두 번 벤다. 체력 절반에 암살자 둘을 부른다.' },
  roque: { name: '해적왕 로크', hp: 470, dmg: 19, cooldown: 1.75, range: MELEE + .3, speed: 1.55, def: 6, note: '갈고리로 당겨 주위를 회전 베기한다. 체력 절반에 함포 세 발을 부른다.' },
  banditThug: { name: '건달', tier: 0, hp: 38, dmg: 7, cooldown: 1.5, range: MELEE, speed: 1.8, note: '갑옷 없이 몽둥이를 들고 달려드는 하급병' },
  banditKnife: { name: '도적', tier: 2, hp: 42, dmg: 6, cooldown: .92, range: MELEE, speed: 2.6, eva: 10, note: '빠르게 접근해 단검으로 연달아 찌름' },
  banditRaider: { name: '도적 약탈병', tier: 1, hp: 48, dmg: 9, cooldown: 1.35, range: MELEE, speed: 2, def: 1, note: '가죽 갑옷과 한손검을 갖춘 주력 보병' },
  banditArcher: { name: '도적 궁수', tier: 2, hp: 28, dmg: 7, cooldown: 1.8, range: 6, speed: 2, ranged: true, acc: 75, note: '단궁으로 빠르게 사격. 근접전에 취약' },
  banditShield: { name: '도적 방패병', tier: 2, hp: 54, dmg: 6, cooldown: 1.45, range: MELEE, speed: 1.65, shield: .45, def: 2, note: '방패로 화살을 막아 궁수 앞에서 버팀' },
  banditAssassin: { name: '암살자', tier: 3, hp: 37, dmg: 7, cooldown: .9, range: MELEE, speed: 3.1, eva: 15, flank: 1.5, note: '쌍단검으로 교전 중인 적을 노림. 측후방 피해 1.5배' },
  banditDeserter: { name: '탈영 기사', tier: 4, hp: 79, dmg: 14, cooldown: 1.75, range: MELEE + .2, speed: 1.45, def: 5, cleave: 1, note: '녹슨 중갑을 입고 대검으로 전방 둘을 벰' },
  // 붉은돛 해적단
  pirateDeckhand: { name: '갑판원', tier: 1, hp: 43, dmg: 7, cooldown: 1.2, range: MELEE, speed: 1.95, note: '짧은 칼을 든 해적선의 선원' },
  pirateCutlass: { name: '해적 검객', tier: 2, hp: 43, dmg: 8, cooldown: 1.15, range: MELEE, speed: 2.65, charge: true, def: 1, note: '커틀러스로 첫 돌격. 창병에게 약함' },
  pirateShield: { name: '해적 방패병', tier: 2, hp: 55, dmg: 7, cooldown: 1.35, range: MELEE, speed: 1.85, shield: .5, def: 2, note: '둥근 방패로 사격을 견디며 전진' },
  pirateHarpoon: { name: '작살잡이', tier: 2, hp: 41, dmg: 11, cooldown: 2.1, range: 4.8, speed: 1.95, ranged: true, ammo: 2, acc: 80, pierce: .25, meleePierce: 0, melee: { dmg: 7, cooldown: 1.35 }, note: '작살 두 자루를 던진 뒤 곡도로 싸움' },
  pirateCrossbow: { name: '해적 석궁병', tier: 3, hp: 31, dmg: 11, cooldown: 2.9, range: 6.5, speed: 1.65, ranged: true, pierce: .35, acc: 78, note: '재장전이 길지만 방어력 35%를 무시' },
  pirateTwins: { name: '쌍검 해적', tier: 3, hp: 51, dmg: 8, cooldown: .85, range: MELEE, speed: 2.3, eva: 8, note: '양손의 커틀러스로 번갈아 베는 근접 공격수' },
  banditAxe: { name: '산채 도끼병', tier: 3, hp: 64, dmg: 11, cooldown: 1.5, range: MELEE, speed: 1.75, def: 2, shieldBreak: 1.3, note: '큰 도끼로 방패째 내려찍는 산채의 행동대' },
  banditHunter: { name: '숲 사냥꾼', tier: 3, hp: 34, dmg: 9, cooldown: 2, range: 7, speed: 2, ranged: true, acc: 80, note: '장궁으로 멀리서 노림. 숲에서 사슴을 잡던 솜씨' },
  banditBlade: { name: '복면 칼잡이', tier: 4, hp: 54, dmg: 9, cooldown: .85, range: MELEE, speed: 3.2, eva: 18, flank: 1.6, note: '쌍단검의 우두머리. 교전 중인 적의 측후방 피해 1.6배' },
  banditRavenXbow: { name: '까마귀 쇠뇌수', tier: 4, hp: 42, dmg: 15, cooldown: 3, range: 7, speed: 1.7, ranged: true, pierce: .35, acc: 80, note: '바르칸이 직접 고른 사수. 쇠뇌가 방어력 35%를 무시' },
  banditBanner: { name: '까마귀 기수', herald: true, flees: true, hp: 44, dmg: 4, cooldown: 1.6, range: MELEE, speed: 1.9, eva: 10, note: '까마귀 깃발. 근처 도적 공격 빨라짐. 쓰러지면 무리가 흔들림' },
  pirateSwab: { name: '사환', tier: 0, hp: 30, dmg: 5, cooldown: 1.4, range: MELEE, speed: 2.05, note: '갑판을 닦다 끌려 나온 어린 선원. 몽둥이 하나뿐' },
  pirateDuelist: { name: '붉은돛 결투가', tier: 4, hp: 72, dmg: 12, cooldown: .95, range: MELEE, speed: 2.4, def: 2, eva: 10, shield: .25, note: '커틀러스와 작은 방패로 맞받아치는 해적단의 검술가' },
  pirateBoarder: { name: '도선 돌격병', tier: 3, hp: 66, dmg: 10, cooldown: 1.4, range: MELEE, speed: 2, def: 3, shield: .45, charge: true, note: '방패를 앞세우고 갈고리 줄을 타고 넘어오는 돌격병' },
  pirateMarksman: { name: '갑판 저격수', tier: 4, hp: 42, dmg: 17, cooldown: 3.2, range: 7.5, speed: 1.6, ranged: true, pierce: .45, acc: 84, note: '돛대 위에서 무거운 쇠뇌로 지휘관을 노림. 방어력 45% 무시' },
  pirateDrummer: { name: '해적 북잡이', herald: true, flees: true, hp: 42, dmg: 4, cooldown: 1.6, range: MELEE, speed: 1.9, eva: 12, note: '갑판 북. 근처 해적 공격 빨라짐. 쓰러지면 무리가 흔들림' },
  pirateBoatswain: { name: '갑판장', tier: 4, hp: 86, dmg: 16, cooldown: 2.1, range: MELEE + .35, speed: 1.35, def: 2, cleave: 2, note: '무거운 닻을 휘둘러 전방 셋을 공격' },
  skeleton: { name: '망자 병사', tier: 1, hp: 40, dmg: 7, cooldown: 1.4, range: MELEE, speed: 1.6, eva: 5, note: '기본 망자. 섬이 깊어지면 네 갈래로 나뉨' },
  shieldSkel: { name: '방패 망자', tier: 2, hp: 45, dmg: 6, cooldown: 1.4, range: MELEE, speed: 1.5, shield: 0.4, def: 2, note: '화살 피해 40%만. 도끼에 약함' },
  armoredSkel: { name: '갑옷 망자', tier: 3, hp: 60, dmg: 9, cooldown: 1.5, range: MELEE, speed: 1.3, def: 5, note: '높은 방어력. 큰 한 방·관통에 약함' },
  boneKnight: { name: '망자 철갑기사', tier: 4, hp: 80, dmg: 12, cooldown: 1.5, range: MELEE + 0.1, speed: 1.3, shield: 0.5, def: 6, note: '녹슨 판금과 큰 방패. 화살 피해 50%, 석궁·투척에 약함' },
  spearSkel: { name: '망자 창병', tier: 2, hp: 40, dmg: 7, cooldown: 1.4, range: MELEE + 0.4, speed: 1.5, antiCharge: true, def: 2, eva: 5, note: '돌격 저지. 기병의 천적' },
  pikeSkel: { name: '망자 장창병', tier: 3, hp: 52, dmg: 9, cooldown: 1.5, range: MELEE + 0.65, speed: 1.45, antiCharge: true, def: 3, note: '긴 창으로 뒷줄에서 찌름. 돌격 저지' },
  halberdSkel: { name: '망자 미늘창병', tier: 4, hp: 64, dmg: 11, cooldown: 1.7, range: MELEE + 0.6, speed: 1.4, antiCharge: true, cleave: 1, def: 3, note: '미늘창으로 앞의 둘을 벰. 돌격 저지' },
  archerSkel: { name: '망자 궁수', tier: 2, hp: 25, dmg: 6, cooldown: 2.0, range: 6, speed: 1.6, ranged: true, acc: 70, eva: 10, note: '사거리 6' },
  bowSkel: { name: '망자 명궁', tier: 3, volley: 2, hp: 32, dmg: 5, cooldown: 2.1, range: 6.5, speed: 1.6, ranged: true, acc: 72, eva: 10, note: '한 시위에 화살 둘. 사거리 6.5' },
  wraithArcher: { name: '망령 궁수', tier: 4, volley: 2, pierce: 0.3, hp: 40, dmg: 8, cooldown: 2.0, range: 7.5, speed: 1.7, ranged: true, acc: 78, eva: 20, note: '화살 둘, 관통 30%. 잘 피함' },
  charger: { name: '망자 돌격병', tier: 2, hp: 35, dmg: 8, cooldown: 1.2, range: MELEE, speed: 4.0, charge: true, def: 1, eva: 15, note: '빠름, 첫 타 2배, 달릴 때 회피. 창병에 막힘' },
  ghoul: { name: '망자 약탈귀', tier: 3, recharge: true, hp: 46, dmg: 10, cooldown: 1.1, range: MELEE, speed: 4.2, charge: true, def: 1, eva: 18, note: '빠지면 다시 돌격. 원거리를 노림, 창병에 막힘' },
  boneRider: { name: '망자 기수', tier: 4, mounted: true, charge: true, hp: 62, dmg: 12, cooldown: 1.3, range: MELEE + 0.3, speed: 4.3, def: 1, eva: 10, note: '해골 말을 탄 기수. 평지 돌격 3배, 창병에 막힘' },
  shaman: { name: '망자 주술사', hp: 30, dmg: 4, cooldown: 1.8, range: 5, speed: 1.5, ranged: true, acc: 70, eva: 25, note: '망자 부활. 맞으면 3초 멈춤, 쓰러지면 되살린 망자도 쓰러짐' },
  general: { name: '망자 장군', hp: 520, dmg: 20, cooldown: 1.8, range: MELEE + 0.3, speed: 1.4, def: 6, note: '장 보스. 격파 시 장수 영입' },
  // 북방 침략자 (2장 얼어붙은 해안): the living, from the sea; a broken band runs for its boats
  thrall: { name: '노예 전사', tier: 0, flees: true, hp: 32, dmg: 5, cooldown: 1.4, range: MELEE, speed: 1.9, note: '끌려온 노예. 몽둥이 하나, 가장 약한 침략자' },
  raider: { name: '약탈병', tier: 1, flees: true, shield: 0.7, hp: 46, dmg: 8, cooldown: 1.3, range: MELEE, speed: 1.9, def: 1, eva: 5, note: '도끼와 둥근 방패. 방패벽·공격·투척 세 갈래로 나뉨' },
  shieldRaider: { name: '방패벽 전사', tier: 2, flees: true, shield: 0.35, hp: 60, dmg: 7, cooldown: 1.5, range: MELEE, speed: 1.5, def: 4, note: '큰 방패. 화살에 강함, 도끼에 약함' },
  spearRaider: { name: '북방 수호자', tier: 3, flees: true, antiCharge: true, shield: 0.35, hp: 78, dmg: 10, cooldown: 1.45, range: MELEE + 0.4, speed: 1.5, def: 5, note: '방패와 창. 돌격 저지, 화살에 강함' },
  frostShield: { name: '서리 방패대장', tier: 4, antiCharge: true, shield: 0.3, hp: 96, dmg: 11, cooldown: 1.45, range: MELEE + 0.4, speed: 1.45, def: 6, note: '서리 문양 큰 방패. 화살에 매우 강함, 돌격 저지' },
  berserkRaider: { name: '분노 전사', tier: 2, rage: true, hp: 52, dmg: 11, cooldown: 0.95, range: MELEE, speed: 2.6, eva: 10, note: '빠름, 체력 절반 아래 분노' },
  warmonger: { name: '전쟁광', tier: 3, rage: true, cleave: 1, hp: 66, dmg: 13, cooldown: 0.95, range: MELEE + 0.1, speed: 2.6, def: 1, eva: 10, note: '쌍도끼로 앞의 둘을 벰. 분노' },
  bloodBreaker: { name: '피의 파쇄자', tier: 4, rage: true, cleave: 2, shieldBreak: 1.5, hp: 86, dmg: 18, cooldown: 1.35, range: MELEE + 0.2, speed: 2.4, def: 2, eva: 5, note: '큰 도끼로 앞의 셋을 벰. 방패에 1.5배, 분노' },
  javelinRaider: { name: '투창수', tier: 2, flees: true, ammo: 3, closeIn: 1.4, pierce: 0.4, melee: { dmg: 8, cooldown: 1.3 }, hp: 42, dmg: 13, cooldown: 2.4, range: 4.5, speed: 2.0, ranged: true, acc: 75, eva: 5, note: '창 3자루 투척 후 근접' },
  bowRaider: { name: '북방 사냥꾼', tier: 3, flees: true, ammo: 5, closeIn: 1.4, pierce: 0.4, melee: { dmg: 10, cooldown: 1.3 }, hp: 54, dmg: 14, cooldown: 2.3, range: 5.5, speed: 2.1, ranged: true, def: 1, acc: 80, eva: 10, note: '사냥창 5자루. 더 멀리, 더 많이 던짐' },
  stormJavelin: { name: '폭풍 투창수', tier: 4, volley: 2, ammo: 5, closeIn: 1.4, pierce: 0.5, melee: { dmg: 12, cooldown: 1.3 }, hp: 68, dmg: 11, cooldown: 2.6, range: 5.5, speed: 2.1, ranged: true, def: 2, acc: 80, eva: 10, note: '한 번에 창 두 자루. 관통 50%' },
  huscarl: { name: '족장 호위병', cleave: 1, shield: 0.5, hp: 88, dmg: 14, cooldown: 1.8, range: MELEE + 0.2, speed: 1.4, def: 5, note: '중갑 정예. 끝까지 싸움. 관통에 약함' },
  hornblower: { name: '뿔나팔수', herald: true, flees: true, hp: 40, dmg: 4, cooldown: 1.6, range: MELEE, speed: 1.7, eva: 10, note: '근처 침략자 공격 빨라짐. 쓰러지면 무리가 흔들림' },
  jarl: { name: '약탈자 족장', shield: 0.5, hp: 480, dmg: 18, cooldown: 1.7, range: MELEE + 0.3, speed: 1.5, def: 5, note: '장 보스. 도끼 회전베기·방패 돌진·광전사의 고함, 배에서 증원' },
  // 붉은 모래 연맹 (2장 남방): light and quick, leather and cloth; they flank, throw and fall back, and ride down shooters
  sandSlave: { name: '모래 부역병', tier: 0, flees: true, hp: 30, dmg: 5, cooldown: 1.3, range: MELEE, speed: 2.2, eva: 5, note: '짐을 지던 부역병. 단검 하나, 가장 약한 연맹군' },
  sandLevy: { name: '사막 징집병', tier: 1, flees: true, shield: 0.8, hp: 57, dmg: 10, cooldown: 1.2, range: MELEE + 0.3, speed: 2.2, eva: 10, note: '창과 작은 방패. 곡도·투창·기마 세 갈래로 나뉨' },
  scimitar: { name: '곡도병', tier: 2, flees: true, flank: 1.5, hp: 68, dmg: 13, cooldown: 1.0, range: MELEE, speed: 2.5, def: 1, eva: 15, note: '곡도. 옆·뒤를 치면 1.5배' },
  twinScimitar: { name: '쌍곡도 전사', tier: 3, flees: true, flank: 1.6, skirt: true, hp: 82, dmg: 10, cooldown: 0.62, range: MELEE, speed: 2.6, def: 1, eva: 22, note: '쌍곡도 연타, 치고 빠짐. 옆·뒤 1.6배' },
  gladiator: { name: '사막 검투사', tier: 4, flank: 1.6, skirt: true, shield: 0.7, hp: 112, dmg: 18, cooldown: 0.95, range: MELEE, speed: 2.5, def: 3, eva: 20, note: '곡도와 작은 방패. 치고 빠짐, 옆·뒤 1.6배' },
  javScout: { name: '투창 척후병', tier: 2, flees: true, kite: true, ammo: 3, closeIn: 1.2, pierce: 0.3, melee: { dmg: 7, cooldown: 1.2 }, hp: 53, dmg: 14, cooldown: 2.2, range: 5, speed: 2.6, ranged: true, acc: 75, eva: 15, note: '투창 3자루. 던지고 물러남' },
  sandJavelin: { name: '사막 투창수', tier: 3, flees: true, kite: true, ammo: 4, closeIn: 1.2, pierce: 0.4, melee: { dmg: 9, cooldown: 1.2 }, hp: 66, dmg: 16, cooldown: 2.1, range: 5.5, speed: 2.6, ranged: true, acc: 78, eva: 15, note: '투창 4자루. 붙으면 물러나며 던짐' },
  heatJavelin: { name: '열풍 투창병', tier: 4, kite: true, volley: 2, ammo: 5, closeIn: 1.2, pierce: 0.45, melee: { dmg: 11, cooldown: 1.2 }, hp: 82, dmg: 13, cooldown: 2.4, range: 6, speed: 2.7, ranged: true, def: 1, acc: 80, eva: 18, note: '한 번에 둘. 물러나며 던짐, 관통 45%' },
  horseScout: { name: '기마 정찰병', tier: 2, flees: true, mounted: true, charge: true, hp: 77, dmg: 11, cooldown: 1.2, range: MELEE + 0.2, speed: 4.4, def: 1, eva: 15, note: '가벼운 말. 원거리를 쫓아 1.5배' },
  horseRaider: { name: '기마 약탈자', tier: 3, flees: true, mounted: true, hp: 97, dmg: 14, cooldown: 1.2, range: MELEE + 0.2, speed: 4.5, def: 1, eva: 15, note: '빠른 곡도 기병. 원거리 1.6배' },
  desertCavalry: { name: '사막 기병대', tier: 4, mounted: true, charge: true, hp: 121, dmg: 16, cooldown: 1.2, range: MELEE + 0.3, speed: 4.4, def: 2, eva: 12, note: '사막 기병의 정예. 평지 돌격, 원거리 1.6배' },
  sandGuard: { name: '모래 군주 호위대', shield: 0.45, guard: 0.85, hp: 90, dmg: 13, cooldown: 1.3, range: MELEE, speed: 1.9, def: 4, eva: 10, note: '곡도와 큰 원형 방패. 근접 피해 15% 막음' },
  warDrummer: { name: '전고수', herald: true, flees: true, hp: 40, dmg: 4, cooldown: 1.6, range: MELEE, speed: 2.0, eva: 15, note: '근처 연맹군 공격 빨라짐. 쓰러지면 무리가 흔들림' },
  sandLord: { name: '모래 군주', mounted: true, shield: 0.6, hp: 540, dmg: 17, cooldown: 1.5, range: MELEE + 0.4, speed: 2.0, def: 4, eva: 10, note: '장 보스. 선회 돌격·흙먼지·투창 세례, 육상 증원' },
  // 잿빛 철왕국 (2장 서방): black iron and one drill; the shields lock, the maces stagger, the crossbows loose together
  serf: { name: '철왕국 농노병', tier: 0, flees: true, hp: 34, dmg: 5, cooldown: 1.5, range: MELEE + 0.3, speed: 1.5, def: 1, note: '쇠스랑을 든 농노. 가장 약한 철왕국군' },
  ironLevy: { name: '철왕국 징집병', tier: 1, flees: true, antiCharge: true, shield: 0.65, hp: 45, dmg: 7, cooldown: 1.4, range: MELEE + 0.35, speed: 1.6, def: 1, note: '창과 낡은 철방패. 방패·철퇴·석궁 세 갈래로 나뉨' },
  ironShield: { name: '철 방패병', tier: 2, wall: true, shield: 0.4, hp: 58, dmg: 7, cooldown: 1.5, range: MELEE, speed: 1.4, def: 3, note: '큰 사각 방패. 붙어 설수록 단단함' },
  heavyShield: { name: '중갑 방패병', tier: 3, wall: true, shield: 0.35, hp: 72, dmg: 9, cooldown: 1.5, range: MELEE, speed: 1.35, def: 5, note: '두꺼운 판금과 방패. 붙어 설수록 단단함' },
  royalGuard: { name: '철왕국 근위대', tier: 4, wall: true, antiCharge: true, shield: 0.3, hp: 86, dmg: 11, cooldown: 1.45, range: MELEE + 0.3, speed: 1.35, def: 6, note: '방패벽과 창. 붙어 설수록 단단함, 돌격 저지' },
  maceman: { name: '철퇴병', tier: 2, stunHit: 0.2, pierce: 0.25, hp: 54, dmg: 10, cooldown: 1.4, range: MELEE, speed: 1.6, def: 2, note: '철퇴. 맞으면 잠깐 경직' },
  heavyMace: { name: '중갑 철퇴병', tier: 3, stunHit: 0.25, pierce: 0.35, hp: 68, dmg: 13, cooldown: 1.45, range: MELEE, speed: 1.5, def: 4, note: '무거운 철퇴. 경직, 방어력 35% 무시' },
  crusher: { name: '파쇄 중보병', tier: 4, stunHit: 0.35, pierce: 0.45, shieldBreak: 1.4, hp: 83, dmg: 17, cooldown: 1.6, range: MELEE + 0.15, speed: 1.45, def: 5, note: '전투 망치. 경직, 방패에 1.4배' },
  ironXbow: { name: '석궁병', tier: 2, flees: true, drill: 1.1, pierce: 0.5, hp: 34, dmg: 11, cooldown: 2.8, range: 7, speed: 1.6, ranged: true, acc: 85, note: '석궁. 넷 이상 모이면 일제사격 1.1배' },
  heavyXbow: { name: '중장 석궁병', tier: 3, drill: 1.1, pierce: 0.6, shield: 0.6, hp: 43, dmg: 15, cooldown: 3.0, range: 7.5, speed: 1.5, ranged: true, def: 2, acc: 88, note: '갑옷 입은 석궁병. 넷 이상 모이면 일제사격 1.1배' },
  ironPiercer: { name: '철갑 관통수', tier: 4, drill: 1.1, pierce: 0.8, shield: 0.55, hp: 52, dmg: 19, cooldown: 3.2, range: 8, speed: 1.5, ranged: true, def: 3, acc: 92, note: '관통 80%. 넷 이상 모이면 일제사격 1.1배' },
  executioner: { name: '잿빛 집행관', cleave: 1, stunHit: 0.7, pierce: 0.4, hp: 100, dmg: 26, cooldown: 2.6, range: MELEE + 0.25, speed: 1.3, def: 6, note: '양손 망치. 느리지만 한 방에 경직, 앞의 둘을 침' },
  standardBearer: { name: '군기수', herald: true, hp: 48, dmg: 5, cooldown: 1.6, range: MELEE, speed: 1.5, def: 2, note: '근처 철왕국군 공격 빨라짐. 쓰러지면 무리가 흔들림' },
  ironMarshal: { name: '잿빛 원수', shield: 0.5, hp: 540, dmg: 17, cooldown: 1.8, range: MELEE + 0.3, speed: 1.35, def: 7, note: '장 보스. 처형·일제사격 명령·방패벽, 육상 증원' },
  // 백십자 용병연맹: hired companies of mountain towns, no cavalry. Pikes lead the column.
  whiteServant: { stunHit: 0.1, name: '연맹 짐꾼', tier: 0, hp: 38, dmg: 5, cooldown: 1.4, range: MELEE, speed: 2.1, eva: 5, note: '낡은 철퇴와 작업복' },
  whiteRecruit: { name: '신참 용병', tier: 1, hp: 54, dmg: 8, cooldown: 1.45, range: MELEE + 0.25, speed: 1.95, antiCharge: true, def: 1, note: '짧은 창. 장창·미늘창·쇠뇌 세 갈래' },
  whiteSpear: { name: '연맹 창병', tier: 2, hp: 70, dmg: 10, cooldown: 1.45, range: MELEE + 0.42, speed: 1.85, antiCharge: true, pikeRank: true, def: 2, note: '인접 창병과 정면 대열 방어·공격 보너스' },
  whitePike: { name: '연맹 장창병', tier: 3, hp: 86, dmg: 13, cooldown: 1.55, range: MELEE + 0.78, speed: 1.72, antiCharge: true, pikeRank: true, def: 3, note: '긴 장창. 뒤줄 찌르기와 전열 엄호' },
  whiteVeteranPike: { name: '정예 장창병', tier: 4, hp: 109, dmg: 16, cooldown: 1.6, range: MELEE + 0.95, speed: 1.65, antiCharge: true, pikeRank: true, def: 4, note: '최장 장창. 정면 방진과 돌격 저지' },
  whiteAxe: { name: '연맹 도끼병', tier: 2, hp: 68, dmg: 13, cooldown: 1.45, range: MELEE + 0.1, speed: 1.95, shieldBreak: 1.5, def: 1, note: '양손 도끼, 방패에 강함' },
  whiteHalberd: { name: '연맹 미늘창병', tier: 3, hp: 86, dmg: 15, cooldown: 1.65, range: MELEE + 0.48, speed: 1.8, antiCharge: true, shieldBreak: 1.4, cleave: 1, def: 3, note: '미늘창. 방패 파괴와 휩쓸기' },
  whiteVeteranHalberd: { name: '정예 미늘창병', tier: 4, hp: 111, dmg: 19, cooldown: 1.75, range: MELEE + 0.6, speed: 1.72, antiCharge: true, shieldBreak: 1.5, cleave: 1, pierce: 0.25, def: 4, note: '양손 미늘창. 방패와 중갑에 강함' },
  whiteXbow: { name: '연맹 쇠뇌병', tier: 2, hp: 45, dmg: 13, cooldown: 2.9, range: 6.6, speed: 1.85, ranged: true, acc: 78, pierce: 0.4, note: '쇠뇌. 측면 기습에 취약' },
  whitePavise: { name: '연맹 방패 쇠뇌병', tier: 3, hp: 60, dmg: 16, cooldown: 3.1, range: 7, speed: 1.65, ranged: true, shield: 0.65, acc: 82, pierce: 0.48, def: 2, note: '대형 파비스. 사격 방어 및 관통' },
  whiteVeteranXbow: { name: '정예 쇠뇌병', tier: 4, hp: 74, dmg: 19, cooldown: 3.2, range: 7.4, speed: 1.6, ranged: true, shield: 0.6, acc: 86, pierce: 0.55, def: 3, note: '숙련 쇠뇌병. 원거리 지원' },
  whiteBanner: { name: '용병대 기수', hp: 65, dmg: 5, cooldown: 1.6, range: MELEE, speed: 1.8, herald: true, def: 2, note: '백십자 군기. 주변 용병의 공격 속도 증가' },
  whiteGreatsword: { name: '연맹 대검병', hp: 112, dmg: 21, cooldown: 1.95, range: MELEE + 0.35, speed: 1.82, cleave: 2, shieldBreak: 1.35, def: 4, note: '양손 대검. 장창 전열을 엄호하는 특수병' },
  whiteCaptain: { name: '용병 총대장', hp: 690, dmg: 18, cooldown: 1.85, range: MELEE + 0.45, speed: 1.55, def: 6, cleave: 1, note: '장 보스. 장창 방진·갈고리·대검 근위, 육상 증원' },
  alpineRetainer: { name: '은고개 파비스 종사', tier: 2, origin: 'alpine', ranged: true, pavise: 0.5, pierce: 0.3, hp: 53, dmg: 17, cooldown: 2.7, range: 8, speed: 1.8, def: 1, acc: 88, note: '1초 서 있으면 파비스를 앞에 세움(화살 피해 −50%, 방어 +3). 쇠뇌를 파비스에 걸고 쏨' },
  alpineHalberd: { name: '은고개 파비스 석궁병', tier: 3, origin: 'alpine', ranged: true, pavise: 0.6, pierce: 0.75, hp: 77, dmg: 24, cooldown: 2.8, range: 8.5, speed: 1.75, def: 2, acc: 90, note: '파비스를 세운 동안 화살 피해 −60%. 관통 50%' },
  alpineGuard: { name: '은고개 파비스 근위대', tier: 4, origin: 'alpine', ranged: true, pavise: 0.7, cover: 0.3, pierce: 0.85, hp: 88, dmg: 29, cooldown: 2.6, range: 9, speed: 1.7, def: 2, acc: 93, note: '파비스를 세운 동안 화살 피해 −70%, 바로 뒤 아군 −30%. 관통 60%' },
  // 황금사자 왕가 (3장): a feudal kingdom of armoured knights. Sword-and-shield men hold the line, longbows loose together, and the knights ride in en masse.
  lionPeasant: { name: '징발 농민', tier: 0, flees: true, hp: 36, dmg: 5, cooldown: 1.45, range: MELEE + 0.3, speed: 1.85, note: '쇠스랑과 낫을 든 농민. 가장 약한 왕가군' },
  lionMilitia: { name: '왕령 민병', tier: 1, flees: true, antiCharge: true, shield: 0.7, hp: 52, dmg: 8, cooldown: 1.35, range: MELEE + 0.3, speed: 1.85, def: 1, note: '창과 방패. 검방·기병·궁병 세 갈래로 나뉨' },
  lionSword: { name: '검방병', tier: 2, shield: 0.55, hp: 74, dmg: 10, cooldown: 1.1, range: MELEE, speed: 1.8, def: 3, eva: 5, note: '장검과 연 모양 방패. 화살 피해 55%' },
  lionManAtArms: { name: '중갑 보병', tier: 3, shield: 0.5, hp: 92, dmg: 13, cooldown: 1.15, range: MELEE, speed: 1.6, def: 5, note: '사슬과 판금. 단단한 전열, 화살 피해 50%' },
  lionRoyalGuard: { name: '왕실 근위병', tier: 4, shield: 0.45, guard: 0.85, hp: 112, dmg: 16, cooldown: 1.2, range: MELEE, speed: 1.55, def: 7, note: '전신 판금. 근접 피해 15% 막음, 화살 피해 45%' },
  lionSquire: { name: '종사', tier: 2, mounted: true, charge: true, hp: 84, dmg: 11, cooldown: 1.3, range: MELEE + 0.3, speed: 4.0, def: 3, eva: 8, note: '가벼운 기사의 말. 평지 돌격, 원거리를 노림' },
  lionKnight: { name: '기사', tier: 3, mounted: true, charge: true, hp: 108, dmg: 14, cooldown: 1.35, range: MELEE + 0.3, speed: 3.8, def: 5, eva: 5, note: '마상창 기사. 평지 돌격 후 물러나 다시 돌격' },
  lionHeavyHorse: { name: '왕실 중기병', tier: 4, mounted: true, charge: true, hp: 136, dmg: 17, cooldown: 1.4, range: MELEE + 0.3, speed: 3.6, def: 7, note: '마갑을 두른 중기병. 가장 무거운 돌격' },
  lionBow: { name: '궁병', tier: 2, ranged: true, hp: 42, dmg: 9, cooldown: 2.1, range: 7, speed: 1.85, acc: 78, eva: 5, note: '활. 사거리 7' },
  lionLongbow: { name: '장궁병', tier: 3, ranged: true, pierce: 0.2, hp: 52, dmg: 12, cooldown: 2.2, range: 8.5, speed: 1.8, def: 1, acc: 82, eva: 5, note: '긴 장궁. 사거리 8.5, 관통 20%' },
  lionRoyalBow: { name: '왕실 장궁병', tier: 4, ranged: true, volley: 2, pierce: 0.25, hp: 64, dmg: 11, cooldown: 2.3, range: 9, speed: 1.75, def: 2, acc: 85, eva: 5, note: '한 시위에 화살 둘. 사거리 9, 관통 25%' },
  lionBanner: { name: '사자기 기수', herald: true, hp: 60, dmg: 5, cooldown: 1.6, range: MELEE, speed: 1.8, def: 3, note: '황금사자 군기. 근처 왕가군 공격 빨라짐. 쓰러지면 무리가 흔들림' },
  lionHoundmaster: { name: '사냥개 조련사', charge: true, recharge: true, stunHit: 0.2, hp: 70, dmg: 11, cooldown: 0.95, range: MELEE, speed: 3.2, def: 1, eva: 15, note: '싸움이 붙으면 사냥개 2마리를 풀어 궁수를 몰아침. 빠름, 첫 타 2배, 물리면 잠깐 경직' },
  lionHound: { name: '사냥개', stunHit: 0.25, hp: 30, dmg: 6, cooldown: 0.7, range: MELEE, speed: 4.6, def: 0, eva: 20, note: '조련사가 풀어 놓는 사냥개. 아주 빠르고 궁수부터 물어뜯음, 물리면 잠깐 경직. 처치해도 보상 없음' },
  lionCommander: { name: '사자 기사단장', mounted: true, shield: 0.55, hp: 700, dmg: 19, cooldown: 1.6, range: MELEE + 0.45, speed: 2.1, def: 6, note: '장 보스. 기사 횡대 돌격·결투 지목·사자 군기 함성, 육상 증원' },
  // 잿빛 장원 가문: knights who lost their land and horses to the lion, on foot with the poleaxe; it splits plate and staggers
  ashenRetainer: { name: '잿빛 장원 종사', tier: 2, origin: 'ashen', antiCharge: true, hp: 91, dmg: 16.5, cooldown: 1.6, range: MELEE + 0.35, speed: 1.8, def: 3, pierce: 0.3, note: '폴액스. 방어력 30% 무시, 돌격 저지' },
  ashenKnight: { name: '잿빛 장원 기사', tier: 3, origin: 'ashen', antiCharge: true, hp: 131, dmg: 23, cooldown: 1.7, range: MELEE + 0.4, speed: 1.75, def: 3, pierce: 0.4, cleave: 1, note: '판금 하마 기사. 관통 40%, 휩쓸기, 돌격 저지' },
  // 푸른늑대 칸국 (3장): a steppe khanate on horseback. Horse archers ride round and shoot, lancers ride in, sabres cut the flanks.
  wolfHerder: { name: '징집 목동', tier: 0, flees: true, hp: 34, dmg: 5, cooldown: 1.4, range: MELEE + 0.3, speed: 2.1, eva: 5, note: '채찍과 몽둥이를 든 목동. 가장 약한 칸국군' },
  wolfWarrior: { name: '초원 전사', tier: 1, flees: true, hp: 50, dmg: 8, cooldown: 1.3, range: MELEE, speed: 2.1, def: 1, eva: 8, note: '가죽 갑옷과 짧은 칼. 궁기병·창기병·곡도 세 갈래로 나뉨' },
  wolfHorseBow: { name: '궁기병', tier: 2, flees: true, mounted: true, ranged: true, quiver: 10, closeIn: 1.6, melee: { dmg: 9, cooldown: 1.3 }, hp: 58, dmg: 8, cooldown: 1.8, range: 6, speed: 3.7, acc: 70, eva: 15, note: '화살 10발: 돌며 쏘다 화살이 떨어지면 곡도를 뽑아 치고 빠짐' },
  wolfVetHorseBow: { name: '숙련 궁기병', tier: 3, mounted: true, ranged: true, quiver: 12, closeIn: 1.6, melee: { dmg: 11, cooldown: 1.25 }, hp: 72, dmg: 10, cooldown: 1.75, range: 6.5, speed: 3.8, def: 1, acc: 76, eva: 18, note: '화살 12발, 사거리 6.5. 다 쏘면 곡도를 뽑아 치고 빠짐' },
  wolfGuardHorseBow: { name: '친위 궁기병', tier: 4, mounted: true, ranged: true, quiver: 12, closeIn: 1.6, melee: { dmg: 13, cooldown: 1.2 }, volley: 2, pierce: 0.2, hp: 88, dmg: 9, cooldown: 1.9, range: 7, speed: 3.8, def: 2, acc: 80, eva: 18, note: '칸의 친위 궁기병. 한 시위에 화살 둘, 관통 20%. 12번 쏘면 곡도를 뽑아 치고 빠짐' },
  wolfLightHorse: { name: '경기병', tier: 2, flees: true, mounted: true, charge: true, hp: 74, dmg: 10, cooldown: 1.2, range: MELEE + 0.3, speed: 4.2, def: 1, eva: 12, note: '가벼운 창과 빠른 말. 평지 돌격, 원거리를 노림' },
  wolfLancer: { name: '창기병', tier: 3, mounted: true, charge: true, hp: 96, dmg: 13, cooldown: 1.3, range: MELEE + 0.4, speed: 4.0, def: 3, eva: 10, note: '긴 기병창. 돌격 후 물러나 다시 돌격' },
  wolfEliteLancer: { name: '정예 창기병', tier: 4, mounted: true, charge: true, hp: 122, dmg: 16, cooldown: 1.35, range: MELEE + 0.45, speed: 3.9, def: 5, eva: 8, note: '칸국 창기병의 정예. 가장 빠르고 긴 돌격' },
  wolfSaber: { name: '곡도병', tier: 2, flees: true, flank: 1.4, hp: 68, dmg: 12, cooldown: 1.05, range: MELEE, speed: 2.3, def: 2, eva: 12, note: '휜 칼. 옆·뒤를 치면 1.4배' },
  wolfHorseSword: { name: '기마 검병', tier: 3, mounted: true, flank: 1.4, cleave: 1, hp: 94, dmg: 13, cooldown: 1.05, range: MELEE + 0.2, speed: 3.9, def: 3, eva: 12, note: '말 위에서 휘두르는 곡도. 앞의 둘을 베고 옆·뒤 1.4배' },
  wolfBladeRider: { name: '칸의 검기병', tier: 4, mounted: true, flank: 1.6, cleave: 2, hp: 118, dmg: 15, cooldown: 1, range: MELEE + 0.2, speed: 4.1, def: 4, eva: 14, note: '칸을 지키는 곡도 기병. 앞의 셋을 베고 옆·뒤 1.6배. 빠르게 치고 빠짐' },
  wolfCataphract: { name: '중장 기병', tier: 4, mounted: true, charge: true, shield: 0.6, hp: 140, dmg: 17, cooldown: 1.4, range: MELEE + 0.3, speed: 3.5, def: 7, note: '비늘 갑옷과 마갑. 무거운 돌격, 화살 피해 60%' },
  wolfBanner: { name: '늑대기 기수', herald: true, mounted: true, hp: 66, dmg: 5, cooldown: 1.6, range: MELEE, speed: 4.0, def: 2, eva: 10, note: '푸른늑대 군기. 근처 칸국군 공격 빨라지고 기병은 더 빨리 달림. 쓰러지면 무리가 흔들림' },
  wolfLasso: { name: '올가미 기수', mounted: true, hp: 70, dmg: 8, cooldown: 1.2, range: MELEE + 0.2, speed: 4.3, def: 1, eva: 15, note: '올가미를 던져 병사 하나를 끌어당겨 넘어뜨림. 혼자 떨어진 병사를 노림' },
  wolfKhan: { name: '푸른늑대 칸', mounted: true, shield: 0.6, hp: 720, dmg: 18, cooldown: 1.5, range: MELEE + 0.45, speed: 2.4, def: 5, eva: 10, note: '장 보스. 뒤돌아 쏘기·위장 후퇴와 매복·올가미·화살비, 반피 이하 직접 돌격' },
  // 흰매 부족: a steppe clan that turned from the khan; horse archers who ride with us
  hawkRider: { name: '흰매 종사', tier: 2, origin: 'hawk', mounted: true, ranged: true, quiver: 12, closeIn: 1.6, melee: { dmg: 10.5, cooldown: 1.3 }, pierce: 0.2, hp: 78, dmg: 10, cooldown: 1.6, range: 6.5, speed: 4.1, def: 2, acc: 82, eva: 18, note: '흰매 부족 궁기병. 달리며 쏨, 가장 빠른 원거리. 화살 12발, 다 쏘면 손도끼를 뽑아 치고 빠짐' },
  hawkArcher: { name: '흰매 궁기병', tier: 3, origin: 'hawk', mounted: true, ranged: true, quiver: 14, closeIn: 1.6, melee: { dmg: 12.5, cooldown: 1.25 }, pierce: 0.35, hp: 88, dmg: 11.5, cooldown: 1.55, range: 7, speed: 4.1, def: 3, acc: 85, eva: 20, note: '숙련 궁기병. 사거리 7, 관통 20%. 화살 14발, 다 쏘면 손도끼를 뽑아 치고 빠짐' },
  hawkGuard: { name: '흰매 친위대', tier: 4, origin: 'hawk', mounted: true, ranged: true, quiver: 14, closeIn: 1.6, melee: { dmg: 14.5, cooldown: 1.2 }, volley: 2, pierce: 0.45, hp: 106, dmg: 14.5, cooldown: 1.65, range: 7.5, speed: 4.1, def: 4, acc: 88, eva: 20, note: '부족장의 친위대. 한 시위에 화살 둘, 관통 30%. 화살 14발, 다 쏘면 손도끼를 뽑아 치고 빠짐' },
  ashenOathKnight: { name: '잿빛 장원 서약기사', tier: 4, origin: 'ashen', antiCharge: true, hp: 193, dmg: 27.5, cooldown: 1.8, range: MELEE + 0.45, speed: 1.7, def: 5, pierce: 0.5, cleave: 1, note: '가문의 최정예. 관통 50%, 휩쓸기, 돌격 저지' },
};
export const UNITS = BASE_UNITS as Record<UnitKind, UnitStats>;

export const ORIGINS = {} as Record<Origin, { name: string; recruit: UnitKind; blurb: string }>;
Object.assign(ORIGINS, {
  coast: { name: '해안 도시', recruit: 'conscript', blurb: '창과 석궁의 정규군. 방패벽과 원거리에 강하다' },
  mountain: { name: '산악 부족', recruit: 'highlander', blurb: '방패와 도끼의 중보병. 느리지만 버틴다' },
  forest: { name: '숲 민족', recruit: 'woodsman', blurb: '사냥꾼과 쌍검. 빠르지만 맞으면 약하다' },
  wetland: { name:'습지 주민', recruit:'marshRecruit', blurb:'언월도와 철퇴, 긴 무기와 갑옷 관통 중심' },
  nomad: { name:'사막 유목민', recruit:'nomadRecruit', blurb:'곡도와 복합궁, 투창으로 중거리 교전' },
  greytower: { name: '회색 탑 가문', recruit: 'greyRetainer', blurb: '망자에게 성을 잃은 안개군도 백작가의 장검 기사 보병. 망자 군도 1장 중간 목표 보상, 또는 1장 마을에서 드물게 비싸게 고용' },
  oakhill: { name: '참나무 언덕 가문', recruit: 'oakWarden', blurb: '검은까마귀 도적단에 사냥터를 빼앗긴 숲 영주가의 장궁 사냥터지기. 붙으면 사냥칼로 싸움. 까마귀 숲 1장 중간 목표 보상, 또는 1장 마을에서 드물게 비싸게 고용' },
  beacon: { name: '등대지기 가문', recruit: 'beaconSpear', blurb: '붉은돛 해적단에 등대 성을 빼앗긴 곶의 가문. 창과 원형 방패의 해병. 붉은돛 항로 1장 중간 목표 보상, 또는 1장 마을에서 드물게 비싸게 고용' },
  noble: { name: '피오르 가문', recruit: 'retainer', blurb: '땅을 빼앗긴 북방 영주의 철퇴 방패병. 2장 중간 목표 보상, 또는 2장 마을에서 드물게 비싸게 고용' },
  crescent: { name: '황금 초승달 가문', recruit: 'sandRetainer', blurb: '붉은 모래 연맹에 맞서는 남방 옛 귀족가의 투창병. 던지고 곡도와 방패로 파고듦. 남방 2장 목표 보상, 또는 남방 마을에서 비싸게 고용' },
  alpine: { name: '은고개 가문', recruit: 'alpineRetainer', blurb: '고개를 빼앗긴 산간 성주의 파비스 쇠뇌 종사. 서 있으면 큰 방패를 세우고 그 위에 쇠뇌를 걸고 쏨. 3장 중간 목표 보상 및 마을 고용' },
  ashen: { name: '잿빛 장원 가문', recruit: 'ashenRetainer', blurb: '황금사자 왕가에 영지와 말을 빼앗긴 옛 기사 가문의 하마 기사. 폴액스로 중갑을 쪼갬. 3장 중간 목표 보상 및 마을 고용' },
  hawk: { name: '흰매 부족', recruit: 'hawkRider', blurb: '푸른늑대 칸에게 등을 돌린 초원 부족의 궁기병. 달리며 쏘고 가장 빠름. 3장 중간 목표 보상 및 마을 고용' },
  citadel: { name: '흑철 성채 가문', recruit: 'ironRetainer', blurb: '철왕국에 성을 빼앗긴 서방 성주가의 쇠뇌병. 멀리서 꿰뚫고 붙으면 양손검. 서방 2장 목표 보상, 또는 서방 마을에서 비싸게 고용' },
} satisfies Record<Exclude<Origin, FoeOrigin>, { name: string; recruit: UnitKind; blurb: string }>);

// Not every line is the same shape: coast spreads three ways, mountain runs two long lines, forest is quick and short.
export const PROMOTIONS: Partial<Record<UnitKind, UnitKind[]>> = {
  nomadRecruit: ['nomadSaber', 'nomadJavelin', 'nomadBow'],
  nomadSaber: ['nomadShield', 'nomadTwin'],
  nomadShield: ['nomadGuard', 'nomadCamel'],
  nomadJavelin: ['nomadVeteranJav'],
  nomadVeteranJav: ['nomadEliteJav'],
  nomadBow: ['nomadComposite', 'nomadHorseBow'],
  nomadComposite: ['nomadEliteBow'],
  marshRecruit: ['marshBill', 'marshMace', 'marshSling'],
  marshBill: ['marshGlaive', 'marshPike'],
  marshGlaive: ['marshReaper'],
  marshMace: ['marshVeteranMace', 'marshSpearShield'],
  marshVeteranMace: ['marshGuard'],
  marshSpearShield: ['marshTowerShield'],
  marshSling: ['marshVeteranSling', 'marshCrossbow'],
  conscript: ['spearman', 'swordsman', 'crossbow'],
  spearman: ['pikeman'],
  pikeman: ['phalanx'],
  swordsman: ['guardsman', 'javelineer', 'lancer'],
  lancer: ['knight'],
  crossbow: ['arbalest', 'repeater', 'paviseGuard'],
  highlander: ['axeman', 'shieldbearer', 'slinger'],
  axeman: ['warlord', 'axethrower', 'hammerer'],
  warlord: ['berserker'],
  shieldbearer: ['ironclad'],
  ironclad: ['ironwall'],
  slinger: ['stoneSlinger'],
  hammerer: ['armorBreaker'],
  woodsman: ['hunter', 'skirmisher', 'forestWarrior'],
  hunter: ['longbow', 'swordbow'],
  longbow: ['marksman'],
  skirmisher: ['bladedancer', 'horseArcher'],
  forestWarrior: ['greatsword'],
  greatsword: ['forestGuardian'],
  greyRetainer: ['greyOathKnight'], greyOathKnight: ['greyGuard'],
  oakWarden: ['oakLongbow'], oakLongbow: ['oakMarksman'],
  beaconSpear: ['beaconMarine'], beaconMarine: ['beaconGuard'],
  retainer: ['oathshield'],
  oathshield: ['oathguard'],
  sandRetainer: ['sandOathguard'],
  sandOathguard: ['sandEmirGuard'],
  ironRetainer: ['ironOathguard'],
  ironOathguard: ['ironHouseGuard'],
  alpineRetainer: ['alpineHalberd'], alpineHalberd: ['alpineGuard'],
  ashenRetainer: ['ashenKnight'], ashenKnight: ['ashenOathKnight'],
  hawkRider: ['hawkArcher'], hawkArcher: ['hawkGuard'],
};
/** 시험판 2: every kind shown as one of three arms — on horse 기병, shooting or throwing 궁병, else 보병. */
export const armOf = (k: UnitKind) => (UNITS[k].mounted ? '기병' : UNITS[k].ranged ? '궁병' : '보병');
/** 시험판 2: the small chip under the arm — what the kind fights with. Kinds not listed are read from how they fight. */
const WEAPON_CLASS: Partial<Record<UnitKind, string>> = {
  conscript: '징집병', highlander: '징집병', woodsman: '징집병', marshRecruit: '징집병', nomadRecruit: '징집병',
  spearman: '창병', pikeman: '창병', phalanx: '창병', swordsman: '검방패병',
  axeman: '도끼병', warlord: '도끼병', berserker: '도끼병', shieldbearer: '방패병', ironclad: '방패병', ironwall: '방패병', hammerer: '망치병', armorBreaker: '망치병', mountainCrusher: '망치병',
  skirmisher: '쌍검병', bladedancer: '쌍검병', windBlade: '쌍검병',
  marshBill: '장병기병', marshGlaive: '장병기병', marshReaper: '장병기병', marshMace: '철퇴병', marshVeteranMace: '철퇴병', marshGuard: '철퇴병',
  nomadSaber: '곡도병', nomadTwin: '곡도병',
  crossbow: '석궁병', arbalest: '석궁병', coastBallista: '석궁병', hunter: '활병', longbow: '활병', marksman: '활병',
  marshSling: '투석병', marshVeteranSling: '투석병', marshSlingMaster: '투석병', nomadJavelin: '투창병', nomadVeteranJav: '투창병', nomadEliteJav: '투창병',
  coastRider: '경기병', lancer: '창기병', knight: '창기병', forestRider: '기마궁병', horseArcher: '기마궁병', eliteHorseArcher: '기마궁병',
  nomadJavRider: '투척기병', nomadJavRiderVet: '투척기병', nomadJavRiderElite: '투척기병', nomadCamel: '낙타기병',
};
export const weaponOf = (k: UnitKind) => {
  const st = UNITS[k], w = WEAPON_CLASS[k]; if (w) return w;
  if (st.mounted) return st.ranged ? (st.ammo !== undefined ? '투척기병' : '기마궁병') : '창기병';
  if (!st.ranged) return '';
  return st.ammo !== undefined ? '투척병' : CROSSBOW_SHOTS.has(k) ? '석궁병' : '활병';
};
export const CORE_KINDS: readonly UnitKind[] = ['coastRider', 'coastBallista', 'mountainCrusher', 'windBlade', 'forestRider', 'eliteHorseArcher', 'marshSlingMaster', 'nomadJavRider', 'nomadJavRiderVet', 'nomadJavRiderElite'];
// 시험판 2 (최소 구성판): every people three lines, each to the fourth step, no two peoples sharing a function
if (CORE) {
  Object.assign(PROMOTIONS, {
    conscript: ['spearman', 'coastRider', 'crossbow'], spearman: ['pikeman'], pikeman: ['phalanx'], coastRider: ['lancer'], lancer: ['knight'], crossbow: ['arbalest'], arbalest: ['coastBallista'],
    highlander: ['axeman', 'shieldbearer', 'hammerer'], axeman: ['warlord'], warlord: ['berserker'], shieldbearer: ['ironclad'], ironclad: ['ironwall'], hammerer: ['armorBreaker'], armorBreaker: ['mountainCrusher'],
    woodsman: ['hunter', 'skirmisher', 'forestRider'], hunter: ['longbow'], longbow: ['marksman'], skirmisher: ['bladedancer'], bladedancer: ['windBlade'], forestRider: ['horseArcher'], horseArcher: ['eliteHorseArcher'],
    marshRecruit: ['marshBill', 'marshMace', 'marshSling'], marshBill: ['marshGlaive'], marshGlaive: ['marshReaper'], marshMace: ['marshVeteranMace'], marshVeteranMace: ['marshGuard'], marshSling: ['marshVeteranSling'], marshVeteranSling: ['marshSlingMaster'],
    nomadRecruit: ['nomadSaber', 'nomadJavelin', 'nomadJavRider'], nomadSaber: ['nomadTwin'], nomadTwin: ['nomadCamel'], nomadJavelin: ['nomadVeteranJav'], nomadVeteranJav: ['nomadEliteJav'], nomadJavRider: ['nomadJavRiderVet'], nomadJavRiderVet: ['nomadJavRiderElite'],
  } satisfies Partial<Record<UnitKind, UnitKind[]>>);
  for (const k of ['swordsman', 'guardsman', 'javelineer', 'repeater', 'paviseGuard', 'axethrower', 'slinger', 'stoneSlinger', 'swordbow', 'forestWarrior', 'greatsword', 'forestGuardian', 'marshPike', 'marshSpearShield', 'marshTowerShield', 'marshCrossbow', 'nomadShield', 'nomadGuard', 'nomadBow', 'nomadComposite', 'nomadEliteBow', 'nomadHorseBow'] as UnitKind[]) delete PROMOTIONS[k];
  // the hammer line one step earlier: its fourth step is now the 분쇄자
  Object.assign(BASE_UNITS.hammerer, { tier: 2, hp: 112, dmg: 16, cooldown: 1.75, pierce: 0.4, stunHit: 0.25, def: 3 });
  Object.assign(BASE_UNITS.armorBreaker, { tier: 3, hp: 138, dmg: 21, cooldown: 2, pierce: 0.7, stunHit: 0.3, def: 4 });
  // 성장은 할 수 있는 일로 (1차): each step of a line adds a way of fighting, and keeps what the step below had
  const U = BASE_UNITS as Record<string, UnitStats>, drop = (k: string, ...f: (keyof UnitStats)[]) => { for (const x of f) delete U[k][x]; };
  // 해안 창: 돌격 저지 → +2열 찌르기 → (방진: 2차)
  Object.assign(U.pikeman, { pikeRank: true, note: '돌격 저지. 아군 뒤 줄에서도 긴 창으로 찌름' });
  Object.assign(U.phalanx, { pikeRank: true, note: '돌격 저지, 뒤 줄 찌르기. 큰 방패로 화살을 막음' });
  // 해안 기병: 경기병 → +돌격 → (관통 돌격: 2차)
  Object.assign(U.lancer, { note: '정면 돌격: 달려와 부딪히는 첫 타격이 강함' });
  // 해안 석궁: 꿰뚫기 → +갑옷 뚫기 → +방패 세우고 쏘기
  Object.assign(U.crossbow, { pierce: 0.35, note: '곧게 날아가는 쇠뇌 화살. 방어력 35% 무시' });
  Object.assign(U.arbalest, { pierce: 0.8, note: '갑옷 뚫기: 방어력 80% 무시, 중갑 적에게 강함' });
  Object.assign(U.coastBallista, { pierce: 0.8, pavise: 0.5, def: 3, note: '갑옷 뚫기. 멈춰 서면 큰 방패를 세워 화살 피해 절반' });
  // 산악 도끼: 방패 깨기 → +도끼 한 자루 던지기 → +분노
  drop('warlord', 'cleave');
  Object.assign(U.warlord, { ranged: true, ammo: 1, closeIn: 1.4, range: 4, dmg: 22, cooldown: 2.2, melee: { dmg: 19, cooldown: 1.9 }, note: '방패 깨기. 붙기 전에 도끼 한 자루를 던져 방패를 먼저 깸' });
  Object.assign(U.berserker, { note: '방패 깨기. 분노: 체력이 절반 아래면 더 빠르게 치고 잘 피함' });
  // 산악 망치: 갑옷 무시 → +기절 → (충격 퍼짐: 2차)
  drop('hammerer', 'stunHit');
  Object.assign(U.hammerer, { note: '갑옷 무시: 방어력 40% 무시' });
  Object.assign(U.armorBreaker, { note: '갑옷 무시 70%. 맞은 적 0.3초 기절' });
  // 숲 활: 사격 → +두 발 쏘기 → +먼 사격
  Object.assign(U.longbow, { volley: 2, dmg: 9, note: '한 번에 화살 두 발' });
  Object.assign(U.marksman, { volley: 2, dmg: 12, range: 12.5, note: '두 발 쏘기. 먼 사격: 가장 긴 사거리로 적 궁수·석궁병보다 먼저 쏨' });
  // 숲 기마궁: 달리며 사격 → +칼로 치고 빠지기 → +기병 사냥
  Object.assign(U.forestRider, { noSabre: true, note: '달리며 사격. 화살 10발, 다 쓰면 물러나 채움' });
  Object.assign(U.horseArcher, { note: '달리며 사격. 화살을 다 쓰면 칼을 뽑아 치고 빠짐' });
  Object.assign(U.eliteHorseArcher, { note: '달리며 사격, 칼로 치고 빠지기. 기병 사냥: 적 기병에게 큰 피해' });
  // 습지 장병기: 여럿 베기 → (기병 끌어내리기: 2차, 지금은 기병 상대) → (포위 베기: 2차)
  drop('marshBill', 'antiCharge', 'shieldBreak'); drop('marshGlaive', 'shieldBreak'); drop('marshReaper', 'shieldBreak');
  Object.assign(U.marshBill, { cleave: 1, note: '여럿 베기: 대상 옆의 적 1명까지 함께 벰' });
  Object.assign(U.marshGlaive, { note: '여럿 베기. 갈고리로 기병을 상대함 (기병에게 큰 피해)' });
  Object.assign(U.marshReaper, { note: '여럿 베기 2명. 기병에게 큰 피해' });
  // 습지 철퇴: 기절 → +방패 들고 버티기 → (기절한 적에게 큰 피해: 2차)
  drop('marshMace', 'shield');
  Object.assign(U.marshMace, { note: '기절: 맞은 적 0.2초 멈춤' });
  // 사막 곡도: 측면 공격 (방패는 산악의 기능)
  drop('nomadSaber', 'shield');
  // 사막 투창: 던지고 붙기 → +두 자루 → (방패 무력화: 2차)
  Object.assign(U.nomadVeteranJav, { volley: 2, dmg: 13, note: '한 번에 창 두 자루. 다 던지면 칼' });
  Object.assign(U.nomadEliteJav, { volley: 2, dmg: 16, note: '한 번에 창 두 자루. 다 던지면 칼' });
} else for (const k of CORE_KINDS) delete (BASE_UNITS as Partial<Record<UnitKind, unknown>>)[k]; // the other editions never see them

/** Experience a soldier of this kind needs to be promoted. */
export const promoteXp = (k: UnitKind) => (isHouse(UNITS[k].origin) ? NOBLE_XP : [0, 40, 100, 200])[UNITS[k].tier ?? 1];
/** 피오르 가문: they join late, in the last chapter, so they climb faster (2→3 at 60, 3→4 at 100, not 100 and 200). */
export const NOBLE_XP = [0, 0, 60, 100];
/** A kind whose line ends at tier 3: reached sooner, and it can still grow into 숙련 ★. */
export const finalKind = (k: UnitKind) => !!UNITS[k].origin && UNITS[k].tier === 3 && !PROMOTIONS[k];
/** What one step up costs: a line that ends at tier 3 is reached sooner. */
export const promoteCost = (from: UnitKind, to: UnitKind) => (finalKind(to) ? MASTERY.fastXp : promoteXp(from));
/** 숙련 ★: a soldier at the end of a tier-3 line that keeps learning: only stronger, about half way to a tier 4 (no skill of its own). */
export const MASTERY = {
  fastXp: 70, // tier 2 to a tier-3 line end, instead of 100
  xp: 100, // more experience after that for the star
  power: 1.12, // health and damage (tier 3 to 4 is about +27% health, +15% damage per second)
  def: 1, // and 방어력 (tier 3 to 4: about +1.5)
};

/** 파비스 세우기 (은고개): how long it stands before planting, how long the board takes to plant and to sling back, what it stops. */
/** 분노: under this share of health it strikes quicker and dodges more (광전사 sooner and harder). */
export const RAGE = { at: 0.5, pace: 0.7, eva: 15, berserkerAt: 0.6, berserkerPace: 0.6 };
/** 장창 대열: this many facing pikemen within reach: front blows harder, blows taken lighter. */
export const PIKE_RANK = { allies: 2, reach: 1.8, front: 1.12, take: 0.82 };
/** 높은 안장: a camel rider over men on foot. */
export const HIGH_SADDLE = { dealt: 1.3, taken: 0.8 };
/** 기수 깃발 (칸국 기수): riders of its side within reach go faster. */
export const WOLF_BANNER = { reach: 5, pace: 1.15 };
/** 사냥개 조련사: hounds let loose once a foe comes this close. */
export const HOUNDS = { count: 2, wake: 10 };
/** 올가미 기수: now and then it throws its rope over a soldier standing a little apart, drags it a step and throws it down. */
export const LASSO = { reach: 5.5, every: 9, first: 1.5, pull: 1, stun: 1.3, crowd: 2 };
/** 거목 방벽: after standing this long the great shield goes down: arrows at itself and at friends within reach are cut. 도발 (산악 중갑병): how far it draws the dead. */
export const BIG_WALL = { after: 1, self: 0.4, near: 0.5, reach: 1.8 };
export const TAUNT_REACH = 3.5;
export const SHIELD_WALL_REACH = 1.8; // 방패벽: how close a friend stands to be covered
export const PAVISE = { after: 1, plant: 0.5, stow: 0.6, def: 3, coverReach: 1.8 };
export const BATTLE = {
  tempo: 0.8, // battles play at this share of real time: a calmer pace to read and order
  marchHalt: 0.6, // a bow on the march stops this long to loose a shot, then walks on
  islandRadius: 8,
  graves: 3, // the dead rise at this many graves on the far side, one wave after another
  treeRadius: 0.3, // trees and rocks stand off centre in their tile (island.ts propAt)
  unitRadius: 0.36, // units push each other apart, so a narrow path holds only a few
  defFloor: 0.3, // however thick the armour, this share of a blow still gets through
  minHit: 10, // 명중 never drops below this %
  moveEva: 15, // riders and chargers in full gallop are harder to hit
  guardShare: 0.2, // 근위병 호위: share of a neighbour's blow it takes
  wallCut: 0.75, // 방패벽: arrows on those just behind a shieldbearer
  throwStun: 0.5, // a javelin or thrown axe staggers
  wheel: 0.8, // seconds a rider rides off after a charge, to come round again
  heavyHit: 12, // a melee blow this hard shoves its target back
  knockback: 0.3,
  friction: 7, // a shoved body slides: its speed falls off this fast (so a shove of speed v carries v / friction)
  bumpSpeed: 2.2, // bodies meeting faster than this knock each other on (a rider at the gallop, a body sent flying)
  bounce: 0.2, // how much of a knock comes back
  dropSpeed: 1.2, seaSpeed: 0.8, // shoved over a drop at least this fast, a body goes over the edge (a cliff down, never up)
  dropDmg: 0.12, // ...and takes this share of its health per level it falls
  dropStun: 1.4, // ...and lies stunned this long (on its back, after the tumble down)
  maxShove: 7, // the fastest any shove can be: a slide of at most 1 (maxShove / friction)
  launch: 0.9, // how far a killing blow throws the body (for a heavy blow on a body of mass 1)
  launchMax: 2.2,
  homerun: { ratio: 2, fly: 5.5, maxMass: 1 }, // 홈런: a hand-to-hand kill this many heavy hits hard sends a light body sailing (about one kill in 25)
  engagedGive: 0.15, // how easily a fighter at its foe is shoved by its neighbours (0.65 when not fighting): it holds its ground
  meleeRecovery: 0.6, // enemy melee recovery: cannot walk immediately after a swing
  retarget: 1, // a chaser switches to another foe only if that one is this much closer
  aggro: 6, // how far an enemy notices allies; how far an ally strays from its post to fight
  slowMo: 0.2,
  firstWave: 5, // seconds before the first wave rises
  waveEvery: 13, // seconds between waves (sooner once a wave is nearly down)
  waveOverlap: 0.3, // 웨이브 겹침: the next wave is called early once no more than this share of the last one still stands
  waveWarning: 3, // mist gathers on the grave this long before its wave rises
  waveNotice: 10, // the next wave's grave and count show this long before it rises
  mistLingers: 3, // and hangs about this long after
  chargeHitMul: 3, // riders: every blow after a run-up on flat ground
  footChargeHitMul: 2, // a foot charger's first blow
  chargeRun: 7.5, // mounted: 2.5 hex spacings of uninterrupted forward movement
  footChargeRun: 3, // keep the existing recharging infantry rule
  chargeTurn: Math.PI / 3, // an abrupt 60-degree change in intent or ordinary movement resets the run
  chargeAvoidTurn: Math.PI * 0.61, // up to 110 degrees for a local obstacle detour with unchanged intent
  chargeGrace: 0.3, // briefly blocked while still trying to move; no distance gained in this interval
  wheelPass: 7.5, // 2.5 hexes beyond the target
  wheelStuck: 3, // give up on an obstructed manoeuvre (no nearer for this long), fight, and retry: not a long stand at a wall or the rim
  wheelRetry: 3,
  wheelTimeout: 8,
  chargeCall: 7, // a rider at full gallop this close to the foe it rides at is called out as charging
  slopeSlow: 0.5, // riders on a ramp move this much slower
  chargeStun: 1.5, // ...unless it runs into a spearman
  spearVsChargeMul: 2,
  horseTurnRadius: 1.4, // 선회: the tightest circle a horse turns at full speed (a slower horse turns tighter)
  horseMinTurn: 0.9, // radians a second it can always turn, even at a walk: still an arc, never a spin on the spot
  horseMinPace: 0.35, // the share of its speed it slows to for a turn of a right angle or more
  horseAccel: 0.9, horseBrake: 2.2, // how fast it picks up pace again, and reins in
  horseAlly: { turnRadius: 0.8, minTurn: 2.4, minPace: 0.18, brake: 4.5 }, // the army's own riders: a tighter circle, a quicker rein-in for a sharp turn
  horseSettle: 0.5, // within this of where it is going it may simply step there (no circling round the very spot)
  arcNoticeEach: 8, arcNoticeGap: 1.5, // 측면!/후방!: once per foe in this many seconds, and no two calls closer than this on the whole field
  braceShove: 1.8, // how far a stopped rider is thrown back off the spear
  braceCooldown: 3, // seconds before the same spear can stop another charge: one spearman no longer holds off a whole troop of horse
  heightRange: 2, // extra range per level a shooter stands above its target
  heightDmg: 0.15, // extra damage per level above
  uphillMelee: 0.1, uphillMin: 0.7, // 오르막 근접: a blow struck up at a foe on higher ground loses this much per level, down to uphillMin
  treeCover: 0.6, // arrows that hit someone close beside a tree (treeNear of its trunk) do this much
  treeNear: 1.0, // 나무 곁: this close (world units) to a trunk counts as among the trees: cover, a slower step
  treeBlock: 0.5, // a shot passing this close to a trunk is caught in its branches
  sightTrees: 2, // a shot is blocked by this many trees in its way (any building blocks it)
};

/** Enemies per wave on the nth island fought (1-based). A boss island adds a general to its last wave. */
export const WAVES = {
  base: [2, 3, 3], // the opening fight already asks for a real line (it was [1, 2, 3])
  growth: [0.6, 0.6, 0.6], // the enemy count catches up by island 7, so only the opening is eased
  // from which island each kind of undead starts to rise (before that, its share goes to plain skeletons)
  from: { charger: 1, shieldSkel: 2, archerSkel: 3, armoredSkel: 4, spearSkel: 4, shaman: 5,
    // the north (2장): counted on the chapter's own climb, which starts at FOES.laterFrom
    raider: 1, javelinRaider: 1, bowRaider: 5, shieldRaider: 5, spearRaider: 6, berserkRaider: 6, hornblower: 7, huscarl: 8,
    sandLevy: 1, javScout: 1, scimitar: 1, horseScout: 5, warDrummer: 7, sandGuard: 8,
    ironLevy: 1, ironShield: 1, ironXbow: 1, maceman: 5, standardBearer: 7, executioner: 8, whiteSpear: 1, whiteAxe: 1, whiteXbow: 1, whiteBanner: 6, whiteGreatsword: 7, lionSword: 1, lionSquire: 1, lionBow: 1, lionHoundmaster: 5, lionBanner: 6, wolfSaber: 1, wolfLightHorse: 1, wolfHorseBow: 1, wolfLasso: 5, wolfBanner: 6 } as Partial<Record<UnitKind, number>>,
};

/** The dead grow stronger smoothly: tier 1 early, tier 2 becomes standard by island 6, tier 3 by island 8. */
/** 무게: how far a blow or a collision sends a body. Default 1. Bones fly; armour, shields and horses hold. */
export const MASS: Partial<Record<UnitKind, number>> = {
  varkan: 3, roque: 4,
  crownShield:1.4, crownPike:1.2, crownCrossbow:1.1, crownMace:1.4, crownHeavy:1.6, crownKnight:2.1, crownGuard:1.8, crownPriest:1.2, crownKing:6,
  skeleton: 0.75, archerSkel: 0.7, shaman: 0.7, charger: 0.85, spearSkel: 1.1, shieldSkel: 1.3, armoredSkel: 1.5, general: 4,
  boneKnight: 1.7, pikeSkel: 1.15, halberdSkel: 1.3, bowSkel: 0.75, wraithArcher: 0.8, ghoul: 0.9, boneRider: 2,
  shieldRaider: 1.3, spearRaider: 1.35, frostShield: 1.6, warmonger: 1.1, bloodBreaker: 1.4, huscarl: 1.4, jarl: 4,
  boneHusk: 0.6, thrall: 0.85, sandSlave: 0.8, serf: 0.9,
  sandLevy: 0.85, scimitar: 0.85, twinScimitar: 0.9, gladiator: 1.1, javScout: 0.8, sandJavelin: 0.8, heatJavelin: 0.85, horseScout: 1.6, horseRaider: 1.7, desertCavalry: 1.9, sandGuard: 1.3, warDrummer: 0.8, sandLord: 4,
  ironLevy: 1.1, ironShield: 1.4, heavyShield: 1.6, royalGuard: 1.8, maceman: 1.2, heavyMace: 1.4, crusher: 1.6, ironXbow: 0.9, heavyXbow: 1.1, ironPiercer: 1.2, executioner: 1.7, standardBearer: 1, ironMarshal: 4.5,
  whiteSpear: 1.1, whitePike: 1.2, whiteVeteranPike: 1.4, whiteAxe: 1.1, whiteHalberd: 1.3, whiteVeteranHalberd: 1.5, whitePavise: 1.2, whiteVeteranXbow: 1.3, whiteGreatsword: 1.5, whiteCaptain: 4.5, alpineGuard: 1.5,
  lionPeasant: 0.85, lionMilitia: 1, lionSword: 1.1, lionManAtArms: 1.4, lionRoyalGuard: 1.6, lionSquire: 1.8, lionKnight: 2.1, lionHeavyHorse: 2.4, lionBow: 0.8, lionLongbow: 0.8, lionRoyalBow: 0.9, lionBanner: 1, lionHoundmaster: 0.9, lionHound: 0.5, lionCommander: 4.5,
  ashenRetainer: 1.3, ashenKnight: 1.5, ashenOathKnight: 1.7,
  wolfHerder: 0.8, wolfWarrior: 0.9, wolfHorseBow: 1.6, wolfVetHorseBow: 1.7, wolfGuardHorseBow: 1.8, wolfLightHorse: 1.7, wolfLancer: 1.9, wolfEliteLancer: 2.1, wolfSaber: 0.9, wolfHorseSword: 1.9, wolfBladeRider: 2.1, wolfCataphract: 2.5, wolfBanner: 1.6, wolfLasso: 1.6, wolfKhan: 4.5,
  hawkRider: 1.8, hawkArcher: 1.9, hawkGuard: 2,
  conscript: 0.9, javelineer: 0.85, crossbow: 0.85, arbalest: 0.9, repeater: 0.85, paviseGuard: 1.1, axethrower: 0.85, slinger: 0.85, stoneSlinger: 0.9, hammerer: 1.4, armorBreaker: 1.6, woodsman: 0.9, hunter: 0.8, longbow: 0.8, marksman: 0.8, skirmisher: 0.8,
  guardsman: 1.3, phalanx: 1.4, shieldbearer: 1.4, ironclad: 1.6, ironwall: 1.8, warlord: 1.4,
  lancer: 2, knight: 2.3, horseArcher: 1.8, forestRider: 1.7, coastRider: 1.9, eliteHorseArcher: 1.9, nomadJavRider: 1.8, nomadJavRiderVet: 1.8, nomadJavRiderElite: 1.9, mountainCrusher: 1.7, coastBallista: 0.9, marshSlingMaster: 0.9, windBlade: 0.95,
  nomadRecruit: 0.9, nomadSaber: 1, nomadShield: 1.2, nomadGuard: 1.5, nomadCamel: 2.3,
  nomadJavelin: 0.9, nomadVeteranJav: 1, nomadEliteJav: 1.1, nomadBow: 0.8, nomadComposite: 0.85, nomadEliteBow: 0.9, nomadTwin: 0.95, nomadHorseBow: 1.8,
  marshRecruit: 1, marshBill: 1.1, marshGlaive: 1.3, marshReaper: 1.5, marshPike: 1.2,
  marshMace: 1.3, marshVeteranMace: 1.5, marshGuard: 1.7, marshSpearShield: 1.4, marshTowerShield: 1.9,
  marshSling: 0.85, marshVeteranSling: 0.9, marshCrossbow: 0.9,
  heroSword: 1.4, heroSpear: 1.4, heroGreat: 1.5, heroBow: 1.3, heroXbow: 1.3, heroThrow: 1.3, heroSling: 1.3, heroLance: 1.6, heroAxes: 1.4, heroRapier: 1.3, heroBuckler: 1.3, heroStaff: 1.4,
};

export const FOES = {
  topCap: 0.1, // 0.173: at most this share of a fight's host (at least one) comes at the top tier (T4)
  realmMight: { dead: 0.68, bandits: 0.897, pirates: 0.888, north: 1.176, south: 0.706, west: 1.412, white: 1.07, lion: 1.103, wolf: 0.905 } as Partial<Record<Realm, number>>, // 0.244: ENEMY_BALANCE_RULES 3장 1인 평균 목표(망자 70 ~ 철왕국 120)에 맞춘 1인 배율. 인원은 realmCrowd, 최종값은 승률 실험으로 보정
  realmCrowd: { dead: 1.6, bandits: 0.83, pirates: 0.97, north: 0.85, south: 1.25, west: 0.75, white: 0.85, lion: 0.72, wolf: 0.82 } as Partial<Record<Realm, number>>, // 0.244: 세력별 인원비(망자 1.6 물량 ~ 사자 0.72 정예). 인원이 적고 강할수록 실제로 어려워져 실험으로 보정
  highTierStep: [0.06, 0.02] as readonly number[], // tier 3 and tier 4 shares added per step past the 8th
  lateMight: 0.04, // 0.173: and each foe this much stronger a step past the 3rd island (stageMight)
  lateCrowd: 0.06, // 0.173: the host grows this much a step past the 3rd island, for the strength the rarer high tiers no longer bring
  eliteUp: 0.4, // an elite fight: each soldier this likely one tree tier up (the cap still holds, one more allowed)
  tierPower: 1.25, // health and damage, per tier above the first (specials and bosses; a tree's kinds climb their line instead)
  treeTop: 0.94, // a tree's T3 and T4: their armour, volleys and charges carry them, so their health and blows sit a little under the old tier curve
  count: 0.8, // more bodies reach the field; later islands also gain stronger tiers
  // 난이도 단계 (승천은 2단계부터 이어 붙인다): every foe's health and damage at each level, and the generals' (kept a little stronger so they still test)
  levelMight: [0.84, 0.92, 0.92, 0.92, 0.92, 0.96, 0.96, 0.96, 0.96, 0.96] as readonly number[], levelBossMight: [0.9, 0.95, 0.95, 0.95, 0.95, 0.99, 0.99, 0.99, 1.05, 1.05] as readonly number[], // 1단계 eased 8% (bosses 5%); every 승천 keeps its step over it
  might: 1.12, // health and damage of every one of the dead but the general (0.217.1: 1.15 → 1.12, a touch easier)
  // tier 3 archers loose two arrows at once; tier 3 chargers charge again after every run-up
  // later chapters: the host is sized and tiered as if on island laterFrom + laterStep per step of the chapter, and hits harder
  laterFrom: 6.8, laterStep: 0.2, laterMight: 1.03, laterChapter: 1, // 2장 opens where 1장 ended (it used to fall back to 1장 5칸), 3장 where 2장 ended
  // 난이도 곡선 (일반 전투만; 정예·보스·목표 전투는 그대로): the host's size at each row of chapters 1-3, so the climb runs
  // smooth instead of in steps (the growth step past the chapter's goal row made 2장 9·10칸 a cliff, 3장 opened too soft)
  curveTier: 0.5, // ...of a row's lift above 1, this share comes as soldiers one tier up instead of more of them
  curve: {
    1: [1, 0.95, 1, 1, 1.1, 1.13, 1.15, 0.92, 1, 1, 1, 1],
    2: [0.8, 0.88, 0.9, 0.92, 0.92, 0.94, 0.95, 0.8, 1, 1, 1, 1], // 0.321.3: 10줄 지도에 맞춤. 2장 첫 칸을 낮추고(전사 32→12%), 빈칸(4·8칸)이던 1을 메움
    3: [1, 1.08, 1.06, 1.04, 1.04, 1.0, 0.95, 0.9, 1, 1, 1, 1],
  } as Record<number, number[]>,
  // 판 전체 난이도: every foe's health and damage at each row of each chapter, on top of the rest. Tuned with tools/run-sim.ts
  // against an army carrying the relics and gear a run would have by then, so that a run played well is won narrowly:
  // the first rows of 1장 stay gentle, then it climbs steadily to the end. Rows between the marks are interpolated.
  press: {
    1: [[0, 1], [3, 1.03], [6, 1.2], [9, 1.35], [11, 1.35]],
    2: [[0, 1.08], [5, 1.14], [7, 1.17], [9, 1.17], [11, 1.17]], // 2·3장: lower than before, as the host now holds more high tiers and opens where the last chapter ended
    3: [[0, 1.12], [5, 1.18], [9, 1.22], [11, 1.22]],
    4: [[0, 1.75], [5, 1.85], [7, 1.8], [9, 1.62], [11, 1.62]],
  } as Record<number, [number, number][]>,
  // 극단 편성: this share of ordinary islands from this island on send one kind as this share of the host
  lopsided: 0.08, lopsidedFrom: 3, lopsidedShare: 0.8, lopsidedNever: ['lionHoundmaster', 'shaman'] as readonly string[], // 부하를 불러내는 병종은 극단 편성의 주인공이 되지 않음
  generalFirst: 0.8,
  generalPerTier: 0.08, // a general grows slower than its troops: it is already the strongest on the field // the general's health and damage while the dead are still tier 1 (the run's first boss)
  // each island leans its own way: one kind leads (+lead to its share), the others are scaled by a random factor in sway
  lead: 0.3,
  sway: [0.4, 1.4] as [number, number],
  raiseEvery: 10, // a shaman calls one of the fallen dead back up this often
  raiseRadius: 5,
  raiseHp: 0.6, // of its health
  raiseHush: 3, // seconds a struck shaman cannot raise (shoot it to keep the dead down); its raised fall with it
};
/** The general's moves: plain fighting craft, no sorcery. */
export const ISLE_MOVES = {
  bolt: { reach: 9, width: .48, wind: 1.35, every: 9, damage: 25 },
  blades: { reach: 2.55, arc: .42, wind: 1.05, gap: .6, every: 7.5, damage: 14 },
  hook: { reach: 6.5, width: .62, wind: 1.15, every: 9, damage: 10, pull: 4.6 },
  whirl: { reach: 2.6, wind: 1.45, every: 7, damage: 26, recovery: 1.2 },
  barrage: { reach: 12, radius: 1.65, wind: 1.75, gap: .48, damage: 25 },
};
export const GENERAL = {
  sweepEvery: 8, // 휩쓸기: lifts the axe for `windup` seconds (a red fan on the ground), then cuts everyone in front
  sweepEveryRaged: 6,
  windup: 1.6,
  sweepRadius: 2,
  sweepArc: 0.5, // cos of half the fan: 120 degrees
  sweepDmg: 3.2, // times its blow
  chargeEvery: 12, // 돌격: runs at the farthest shooter in reach and rams it, unless a spear stands in the way
  chargeFrom: 3, chargeRange: 8,
  chargeSpeed: 2.6, // times its walk
  chargeDmg: 2,
  chargeTime: 4, // gives up after this long
  escort: 4, escortReach: 5, escortPace: 1.6, // 근위 돌진: up to this many of its close guard (within escortReach) run in with it, this much faster, at the same mark
  rageAt: 0.5, // 방패를 버림: below half health, once: takes full damage but strikes faster
  ragePace: 0.77,
  hornEvery: 15, // 뿔나팔: after the shield goes, calls its guard from the nearest grave
  hornFirst: 3, horns: 1, hornGuards: ['armoredSkel', 'shieldSkel'] as UnitKind[], hornTier: 2, // elite reinforcements, but not a full tier above the chapter's main host
};
/** 족장: no rage, no sweep. It cries its men on, rams the nearest foe with its shield, throws axes at a marked spot, raises a shield wall when hurt, and calls boats in as it weakens. */
export const JARL = {
  cryFirst: 5, cryEvery: 14, cryReach: 5, cryTime: 6, // 함성: raiders close by strike faster (as rallied) and stop running
  rushFrom: 2.5, rushRange: 7, rushEvery: 10, rushSpeed: 2.8, rushDmg: 1.5, rushSplash: 1.3, rushStun: 1, // 방패 돌진
  throwFirst: 6, throwEvery: 9, throwWind: 1.7, throwFrom: 3, throwRange: 9, throwRadius: 1.1, throwDmg: 2.91, throwStun: 1, // 도끼 투척: marked on the ground, lands after throwWind
  wallAt: 0.5, wallEvery: 18, wallReach: 5, wallTime: 7, wallCut: 0.3, // 방패벽 호령: below half health, every wallEvery s: arrows on those near it do wallCut
  shipsAt: [0.66, 0.33], // 증원 선단: at these shares of its health a boat lands its men
  shipCrew: ['huscarl', 'shieldRaider', 'berserkRaider'] as UnitKind[],
};

/** 2장 보스들: the jarl's kit, each boss its own numbers (battle.ts general()). */
export type BossKit = typeof JARL;
export const BOSS_KITS: Partial<Record<UnitKind, BossKit>> = {
  jarl: JARL,
  // 모래 군주: rides in fast and far, a wide rain of javelins on the shooters, and the sand blown up round its men
  sandLord: { ...JARL, rushFrom: 3, rushRange: 9, rushEvery: 10, rushSpeed: 3.2, rushDmg: 1.8, rushSplash: 0.9, rushStun: 0.8,
    throwFirst: 5, throwEvery: 8, throwWind: 1.6, throwRadius: 1.6, throwDmg: 2.02, throwStun: 0.6, throwRange: 10,
    wallAt: 0.5, wallEvery: 16, wallReach: 5, wallTime: 6, shipCrew: ['sandGuard', 'horseScout', 'javScout'] },
  // 잿빛 원수: slow rush, a long-marked crossbow volley, the shield wall from early on and held longer
  whiteCaptain: { ...JARL, rushFrom: 2, rushRange: 6.5, rushEvery: 11, rushSpeed: 2.5, rushDmg: 1.45, rushSplash: 1.1, rushStun: 0.8, throwFirst: 7, throwEvery: 13, throwWind: 2.2, throwRadius: 1.6, throwDmg: 2.02, throwStun: 0.6, wallAt: 0.5, wallEvery: 20, wallTime: 5, shipCrew: ['whitePike','whiteHalberd','whiteXbow'] },
  // 사자 기사단장: a long knightly charge, a marked longbow volley, a shield line when hurt, knights and men-at-arms marching in
  lionCommander: { ...JARL, rushFrom: 3, rushRange: 9, rushEvery: 9, rushSpeed: 3.0, rushDmg: 1.7, rushSplash: 1.1, rushStun: 1,
    throwFirst: 6, throwEvery: 11, throwWind: 2.1, throwRadius: 1.8, throwDmg: 2.02, throwStun: 0.5, throwRange: 11,
    wallAt: 0.5, wallEvery: 18, wallTime: 6, shipCrew: ['lionKnight', 'lionManAtArms', 'lionLongbow'] },
  // 푸른늑대 칸: the longest, fastest ride, a wide arrow rain over the shooters, and a feigned flight when hurt
  wolfKhan: { ...JARL, rushFrom: 3, rushRange: 10, rushEvery: 8, rushSpeed: 3.3, rushDmg: 1.6, rushSplash: 1, rushStun: 0.9,
    throwFirst: 5, throwEvery: 8, throwWind: 2, throwRadius: 2, throwDmg: 3.4, throwStun: 0.4, throwRange: 11,
    wallAt: 0.5, wallEvery: 18, wallTime: 5, shipCrew: ['wolfLancer', 'wolfVetHorseBow', 'wolfHorseSword'] },
  ironMarshal: { ...JARL, rushFrom: 2, rushRange: 6, rushEvery: 12, rushSpeed: 2.3, rushDmg: 1.4, rushSplash: 1.4, rushStun: 1.2,
    throwFirst: 7, throwEvery: 10, throwWind: 2.1, throwRadius: 1.8, throwDmg: 2.46, throwStun: 0.8, throwRange: 10,
    wallAt: 0.66, wallEvery: 16, wallReach: 6, wallTime: 8, shipCrew: ['ironShield', 'ironShield', 'ironXbow'] }, // no executioners: two of them a call outweighed the whole host
};
/** 보스 고유 패턴: each boss its own moves (battle.ts bossOwn), and which of the shared ones it keeps (uses).
 *  Shared: 증원 (every boss, at kit.shipsAt), rush (방패 돌진 계열), throw (marked ground), cry (함성), wall (방패벽). */
export const BOSS_OWN = {
  // 약탈자 족장: 도끼 회전베기 (spins into the crowd, then reels), 광전사 고함 below half (its men drop their guard and hit harder)
  jarl: { uses: ['rush'], spinFirst: 6, spinEvery: 11, spinWind: 1.7, spinTime: 3, spinTick: 0.5, spinRadius: 1.9, spinDmg: 1.4, spinPace: 0.85, spinDaze: 1.6,
    frenzyAt: 0.5, frenzyEvery: 22, frenzyReach: 6, frenzyTime: 8, frenzyDmg: 1.3, frenzyTake: 1.25 },
  // 모래 군주: 선회 돌격 (rears, rides through the line and wheels back, three passes), its dust blinding shooters, a javelin rain
  sandLord: { uses: ['throw'], wheelFirst: 5, wheelEvery: 11, wheelRear: 1.3, wheelTurn: 0.8, wheelPasses: 3, wheelSpeed: 3.1, wheelOver: 4, wheelFrom: 2.5, wheelRange: 11, wheelHit: 3.2, wheelStun: 0.9, wheelReach: 1.0, wheelLeg: 4,
    dustEvery: 0.45, dustRadius: 1.7, dustTime: 7, dustRange: 0.5 },
  // 잿빛 원수: 처형 (walks to a badly hurt soldier and ends it), 일제사격 명령 (every crossbow of its host on one man), 방패벽 from 2/3
  ironMarshal: { uses: ['wall'], execFirst: 5, execEvery: 6, execBelow: 0.4, execReach: 8, execWind: 2, execWalk: 4.5, execHero: 0.5,
    volleyFirst: 8, volleyEvery: 14, volleyWind: 2.3, volleyRadius: 1.5, volleyDmg: 3, volleyReach: 14, volleyMin: 2 },
  // 용병 총대장: 장창 방진 (its pikes close up in front of it and push on, hard to take from the front), 갈고리 (pulls riders and heroes down),
  // 대검 근위 below half (greatswords step out)
  whiteCaptain: { uses: [], squareFirst: 1, squareEvery: 30, squareSize: 4, squareGather: 12, squareMin: 3, squareFront: 0.7, squarePace: 0.55, squareGap: 0.85,
    hookFirst: 8, hookEvery: 10, hookWind: 1.5, hookReach: 3.2, hookRing: 1.2, hookPull: 1.1, hookStun: 2.2, hookDmg: 3.5, swordsAt: 0.35, swords: ['whiteGreatsword'] as UnitKind[] },
  // 사자 기사단장: 기사 횡대 돌격 (its knights dress a line, the lanes marked, then all ride at once), 결투 지목 (hunts the strongest hero), 군기 함성
  lionCommander: { uses: ['cry'], lineFirst: 6, lineEvery: 8, lineRiders: 4, lineWind: 3, lineLen: 12, lineGap: 1.6, lineSpeed: 3, lineHit: 10, lineStun: 1.5, lineReach: 0.95, lineFrom: 4, lineRange: 13,
    duelFirst: 10, duelEvery: 17, duelTime: 9, duelReach: 15, duelDmg: 3.5 },
  // 푸른늑대 칸: 뒤돌아 쏘기 (keeps its distance and shoots as it rides), 위장 후퇴 → 매복 (chasers meet riders from the flank),
  // 올가미 (drags a hero out), a rain of arrows; below half it rides in itself
  wolfKhan: { uses: ['throw'], kiteNear: 5, kiteFar: 9, restFirst: 14, restEvery: 15, restTime: 4, shotEvery: 1.6, shotReach: 10, shotDmg: 0.45,
    feignFirst: 12, feignEvery: 20, feignTime: 2.6, ambushCheck: 3, ambushNear: 6, ambushRiders: ['wolfHorseBow', 'wolfLightHorse', 'wolfLancer'] as UnitKind[], ambushes: 3,
    lassoFirst: 8, lassoEvery: 12, lassoWind: 1.7, lassoReach: 7.5, lassoRing: 1.9, lassoPull: 2.2, lassoStun: 1.5, lassoDmg: 2.4, chargeAt: 0.5 },
};
/** 보스 입장의 이명: shown under its name as it walks in. */
export const BOSS_EPITHET: Partial<Record<UnitKind, string>> = {
  varkan: '검은까마귀 산채의 주인', roque: '붉은돛 함대의 제독',
  general: '왕릉에서 돌아온 자', jarl: '붉은 돛의 도끼', sandLord: '모래바람의 군주', ironMarshal: '잿빛 처형인',
  whiteCaptain: '백십자의 장창벽', lionCommander: '황금사자의 창끝', wolfKhan: '초원을 달리는 바람',
  crownKing: '검은왕관의 왕',
};
/** 보스의 외침: the move's name, called out over the boss's head as it starts it (view.ts). */
export const BOSS_SAY: Partial<Record<UnitKind, Partial<Record<string, string>>>> = {
  varkan: { boltAim: '깃털 하나도 놓치지 마라!', bladesAim: '한 번 더 벤다!', ravens: '까마귀들아, 포위해라!' },
  roque: { grappleAim: '이리 와라!', whirlAim: '갑판을 비워라!', broadside: '현측 포문을 열어라!' },
  general: { windup: '반월 베기!', charge: '망자 돌진!', rage: '방패를 버려라!' },
  jarl: { spinUp: '도끼 회전베기!', frenzy: '광전사의 고함!', charge: '방패 돌진!' },
  sandLord: { rear: '선회 돌격!', throw: '투창 세례!' },
  ironMarshal: { execWind: '처형!', volleyMark: '일제사격 명령!', shieldwall: '강철 방패벽!' },
  crownKing: { edictAim: '검은 칙령!', summon: '근위대, 나와라!', awe: '무릎 꿇어라!', throne: '왕좌가 나를 지킨다!', shieldBreak: '이럴 수가...' },
  whiteCaptain: { square: '장창 방진!', hookAim: '갈고리!', swords: '대검 근위, 앞으로!' },
  lionCommander: { lanes: '기사단, 횡대 돌격!', duel: '결투를 청한다!', cry: '사자 군기 아래로!' },
  wolfKhan: { rest: '말을 세워라!', feign: '물러나라!', lassoAim: '늑대 올가미!', throw: '화살비!', phase2: '내가 직접 간다!' },
};
/** 보스 고유 패턴의 첫 안내: what to do about each move, told the first time it comes in a battle. */
export const BOSS_TIP: Partial<Record<string, string>> = {
  boltAim: '까마귀의 눈! 사선에서 벗어나거나 방패병으로 화살을 받아라.',
  bladesAim: '갈래 베기! 두 번째 칼날까지 부채꼴 밖에 머물러라.',
  ravens: '검은 날개! 암살자 둘이 가세한다.',
  grappleAim: '닻갈고리! 직선 밖으로 피하면 끌려가지 않는다.',
  whirlAim: '갑판 휩쓸기! 원 밖에서 기다린 뒤 빈틈을 노려라.',
  broadside: '일제 포격! 주황색 원 세 곳에 순서대로 포탄이 떨어진다.',
  spinUp: '도끼 회전베기! 붉은 원 밖으로 물러났다가 비틀거릴 때 반격',
  frenzy: '광전사의 고함! 적이 세지지만 방어가 약해짐, 물러나 사격',
  rear: '선회 돌격! 붉은 길에서 비켜서거나 창병으로 막기 (세 번 돌아옴)',
  dust: '흙먼지 속 사수는 사거리 절반',
  execPick: '처형 표적! 노란 원의 병사를 뒤로 빼기',
  volleyMark: '일제사격 명령! 붉은 원 밖으로 병사를 빼고, 쇠뇌병부터 처치',
  square: '장창 방진! 정면은 단단함, 측면과 뒤를 공략',
  hookAim: '갈고리! 붉은 원 밖으로 기병·장수를 빼기',
  swords: '대검 근위 등장',
  lanes: '기사단 횡대 돌격! 붉은 띠에서 벗어나거나 창병 전열로 받기',
  duel: '결투 지목! 금색 원의 장수가 크게 다침, 창병 뒤로 빼기',
  feign: '위장 후퇴! 쫓아가면 측면에서 매복',
  ambush: '매복 기병 출현',
  lassoAim: '늑대 올가미! 붉은 원 밖으로 장수를 빼기',
  phase2: '칸이 직접 돌격! 창병으로 받아치기',
  rest: '칸이 말을 세움! 몇 초간 도망치지 않으니 지금 붙기',
};
/** 보스 기술 안내: the one short line told every time the move comes (the full words stand in the codex). */
export const BOSS_TIP_SHORT: Partial<Record<string, string>> = {
  boltAim: '사선에서 비키거나 방패병으로 막기', bladesAim: '두 번째 칼날까지 옆으로 피하기', ravens: '암살자 둘이 가세한다',
  grappleAim: '갈고리 사선에서 벗어나기', whirlAim: '원 밖으로 피한 뒤 반격', broadside: '주황색 원 세 곳에서 벗어나기',
  spinUp: '붉은 원 밖으로',
  frenzy: '물러나 사격',
  rear: '붉은 길 비키기, 창병으로 저지',
  dust: '사수는 흙먼지 밖으로',
  execPick: '노란 원의 병사 빼기',
  volleyMark: '붉은 원 밖으로',
  square: '측면·뒤 공략',
  hookAim: '붉은 원 밖으로',
  swords: '대검 근위 등장',
  lanes: '붉은 띠 비키기, 창병 전열로 받기',
  duel: '금색 원의 장수 빼기',
  feign: '쫓지 말기',
  ambush: '매복 기병 출현',
  lassoAim: '붉은 원 밖으로',
  phase2: '창병으로 받아치기',
  rest: '지금 몰아치기',
};
/** What the 2장 bosses' moves are called, for the toasts and the codex. */
export const BOSS_MOVES: Partial<Record<UnitKind, { cry: string; rush: string; throw: string; wall: string; wallTip: string; crew: string }>> = {
  jarl: { cry: '함성', rush: '방패 돌진', throw: '도끼 투척', wall: '방패벽 호령', wallTip: '화살이 잘 안 통함, 근접으로 밀어붙이기', crew: '정예 침략자' },
  sandLord: { cry: '전고 함성', rush: '기마 돌진', throw: '투창 세례', wall: '모래바람', wallTip: '화살이 잘 안 통함, 근접으로 밀어붙이기', crew: '호위대와 기병' },
  whiteCaptain: { cry: '전열 정비', rush: '미늘창 돌격', throw: '쇠뇌 엄호 사격', wall: '방진 재정비', wallTip: '측면을 공략하고 집중 사격 구역에서 이탈', crew: '장창·미늘창·쇠뇌병' },
  lionCommander: { cry: '사자 군기 함성', rush: '기사단 돌격', throw: '장궁 일제사격', wall: '방패 전열', wallTip: '화살이 잘 안 통함, 창병으로 돌격을 막고 근접으로 밀어붙이기', crew: '기사·중갑 보병·장궁병' },
  wolfKhan: { cry: '늑대 함성', rush: '기마 돌격', throw: '화살비', wall: '위장 후퇴', wallTip: '화살이 잘 안 통함, 쫓지 말고 창병으로 받아치기', crew: '창기병·궁기병·기마 검병' },
  ironMarshal: { cry: '진군 북', rush: '방패 돌진', throw: '쇠뇌 사격', wall: '강철 방패벽', wallTip: '화살이 잘 안 통함, 근접으로 밀어붙이기', crew: '방패병과 석궁병' },
};
/** 2장 보스 기술 표 for a unit kind (the jarl's when it has none). */
export const bossKit = (k: UnitKind): BossKit => BOSS_KITS[k] ?? JARL;
/** Extra numbers for the 2장 foes' own crafts. */
export const FOE_KIT = {
  wallReach: 1.3, wallMax: 2, // 방패 밀집: +1 방어력 for each wall-bearer of its side this close, at most this many
  drillReach: 3.5, drillCount: 4, // 일제사격: this many crossbows (itself included) this close
  skirtTime: 0.5, // 치고 빠지기: seconds it steps back after a blow
  kiteReach: 2.4, kiteTime: 0.7, // 견제: a foe on foot this close makes a thrower with throws left step back this long
  flankArc: 0, // cos of the angle between the foe's facing and the blow: above this (from the side or behind) counts as a flank
};

/** The tier of one of the dead on the nth island: 1 to 3, mixed on the islands in between. */
/** 0.173: how a host spreads over a tree's tiers T0..T4 on the nth island. The low tiers stay the bulk the whole way;
 *  T3 joins from the 4th island to a fifth, T4 only from the 7th and only a few (also capped a fight, FOES.topCap). */
export const tierShares = (n: number): [number, number, number, number, number] => {
  // 0티어 fodder thins out fast after the opening; the third tier starts showing from the third island
  const t0 = Math.max(0.12, 0.3 - 0.05 * (n - 1)), t1 = Math.max(0.2, 0.36 - 0.02 * (n - 1));
  // past the 8th step (2·3장) the high tiers keep growing: about 30% of the host at 2장's end, 40% at 3장's, as the army reaches its own top
  const past = Math.max(0, n - 8);
  const t3 = n < 3 ? 0 : Math.min(0.2, 0.04 * (n - 2)) + FOES.highTierStep[0] * past, t4 = n < 7 ? 0 : Math.min(0.08, 0.03 + 0.01 * (n - 7)) + FOES.highTierStep[1] * past;
  return [t0, t1, 1 - t0 - t1 - t3 - t4, t3, t4];
};
/** One soldier's tree tier (0..4) on the nth island. */
export const treeTier = (n: number, rand: () => number) => {
  let r = rand(); const sh = tierShares(n);
  for (let t = 0; t < 4; t++) { if (r < sh[t]) return t; r -= sh[t]; }
  return 4;
};
/** The foe tier (1..3: a special's 등급, a tree's power step) of a tree tier: T0..T2 are 1, T3 is 2, T4 is 3. */
export const foeTierOf = (treeT: number) => (treeT <= 2 ? 1 : treeT - 1);
export const foeTier = (n: number, rand: () => number) => foeTierOf(treeTier(n, rand));
/** 0.173: every foe past the 3rd island hits and lasts this much more (FOES.lateMight a step), for the high tiers kept rare. */
/** 판 전체 난이도 (FOES.press): the foe's health and damage at this row of this chapter. */
export const pressAt = (chapter: number, row: number) => {
  const m = FOES.press[chapter]; if (!m) return 1;
  for (let i = 1; i < m.length; i++) if (row <= m[i][0]) { const [r0, v0] = m[i - 1], [r1, v1] = m[i]; return v0 + (v1 - v0) * Math.max(0, Math.min(1, (row - r0) / (r1 - r0 || 1))); }
  return m[m.length - 1][1];
};
export const stageMight = (n: number) => 1 + FOES.lateMight * Math.max(0, n - 3);
/** The foe tiers a host can hold on the nth island, lowest and highest. */
export const foeTiers = (n: number): [number, number] => { const sh = tierShares(n); return [1, sh[4] > 0 ? 3 : sh[3] > 0 ? 2 : 1]; };

/** Direct fire: crossbows and throwers shoot flat and need a clear line from eye to target; bows loose high and can drop a shot over a rise. */
export const CROSSBOW_SHOTS: ReadonlySet<UnitKind> = new Set<UnitKind>(['varkan','pirateCrossbow','pirateMarksman','banditRavenXbow','heroBuckler','alpineRetainer','alpineHalberd','alpineGuard','crossbow','arbalest','repeater','paviseGuard','heroXbow','ironRetainer','ironOathguard','ironHouseGuard','ironXbow','heavyXbow','ironPiercer','whiteXbow','whitePavise','whiteVeteranXbow','crownCrossbow','marshCrossbow']);
export const DIRECT_FIRE: ReadonlySet<UnitKind> = new Set<UnitKind>([...CROSSBOW_SHOTS, 'pirateHarpoon', 'javelineer', 'axethrower', 'slinger', 'stoneSlinger','nomadJavelin','nomadVeteranJav','nomadEliteJav','marshSling','marshVeteranSling','heroThrow','heroSling','marshSlingMaster','warlord','nomadJavRider','nomadJavRiderVet','nomadJavRiderElite']);
export const SHORT: Partial<Record<UnitKind, string>> = {
  banditThug: '건달', banditKnife: '도적', banditRaider: '약탈', banditArcher: '단궁', banditShield: '검방', banditAssassin: '암살', banditDeserter: '탈영', banditAxe: '도끼', banditHunter: '사냥', banditBlade: '복면', banditRavenXbow: '쇠뇌', banditBanner: '기수',
  pirateDeckhand: '선원', pirateCutlass: '검객', pirateShield: '원방', pirateHarpoon: '작살', pirateCrossbow: '석궁', pirateTwins: '쌍검', pirateBoatswain: '닻', pirateSwab: '사환', pirateDuelist: '결투', pirateBoarder: '돌격', pirateMarksman: '저격', pirateDrummer: '북',
  crownShield:'방패', crownPike:'장창', crownCrossbow:'쇠뇌', crownMace:'철퇴', crownHeavy:'중갑', crownKnight:'창기', crownGuard:'친위', crownPriest:'사제', crownKing:'왕', raider: '약탈', shieldRaider: '방패벽', berserkRaider: '분노전사', javelinRaider: '투창', bowRaider: '사냥꾼', spearRaider: '수호자', huscarl: '호위병', hornblower: '뿔나팔', jarl: '족장', frostShield: '서리방패', warmonger: '전쟁광', bloodBreaker: '파쇄자', stormJavelin: '폭풍투창', skeleton: '병사', boneKnight: '철갑기사', pikeSkel: '장창', halberdSkel: '미늘창', bowSkel: '명궁', wraithArcher: '망령궁', ghoul: '약탈귀', boneRider: '기수', charger: '돌격', shieldSkel: '방패', archerSkel: '궁수', armoredSkel: '갑옷', spearSkel: '창병', shaman: '주술사', general: '장군', boneHusk: '잔해', thrall: '노예', sandSlave: '부역병', serf: '농노',
  sandLevy: '징집', scimitar: '곡도', twinScimitar: '쌍곡도', gladiator: '검투사', javScout: '척후', sandJavelin: '투창', heatJavelin: '열풍투창', horseScout: '정찰기병', horseRaider: '약탈기병', desertCavalry: '기병대', sandGuard: '호위대', warDrummer: '전고수', sandLord: '군주',
  whiteServant: '짐꾼', whiteRecruit: '신참', whiteSpear: '창병', whitePike: '장창', whiteVeteranPike: '정예장창', whiteAxe: '도끼', whiteHalberd: '미늘창', whiteVeteranHalberd: '정예미늘창', whiteXbow: '쇠뇌', whitePavise: '방패쇠뇌', whiteVeteranXbow: '정예쇠뇌', whiteBanner: '기수', whiteGreatsword: '대검', whiteCaptain: '총대장',
  lionPeasant: '농민', lionMilitia: '민병', lionSword: '검방', lionManAtArms: '중갑', lionRoyalGuard: '근위', lionSquire: '종사', lionKnight: '기사', lionHeavyHorse: '중기병', lionBow: '궁병', lionLongbow: '장궁', lionRoyalBow: '왕실장궁', lionBanner: '기수', lionHoundmaster: '조련사', lionHound: '사냥개', lionCommander: '기사단장',
  wolfHerder: '목동', wolfWarrior: '전사', wolfHorseBow: '궁기병', wolfVetHorseBow: '숙련궁기', wolfGuardHorseBow: '친위궁기', wolfLightHorse: '경기병', wolfLancer: '창기병', wolfEliteLancer: '정예창기', wolfSaber: '곡도', wolfHorseSword: '기마검병', wolfCataphract: '중장기병', wolfBanner: '기수', wolfLasso: '올가미', wolfKhan: '칸', hawkRider: '흰매', hawkArcher: '흰매궁기', hawkGuard: '흰매친위',
  ironLevy: '징집', ironShield: '방패', heavyShield: '중방패', royalGuard: '근위대', maceman: '철퇴', heavyMace: '중철퇴', crusher: '파쇄', ironXbow: '석궁', heavyXbow: '중석궁', ironPiercer: '관통수', executioner: '집행관', standardBearer: '군기수', ironMarshal: '원수' };
/** What a field's dead mostly are on the nth island, by the field's own table: its two biggest shares already risen. */
export const lineup = (field: Field, n: number, realm: Realm = 'dead') =>
  (Object.entries(fieldMix(realm, field)) as [UnitKind, number][])
    .filter(([k]) => n >= (WAVES.from[k] ?? 1)).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => (BANE[k] ? `${SHORT[k]}(${BANE[k]})` : SHORT[k])); // one with no bane set shows its name alone (it once read '(undefined)')

// 상성 groups of the army (heroes included)
const isSpear = (k: UnitKind) => !!UNITS[k].antiCharge;
const isAxe = (k: UnitKind) => !!UNITS[k].shieldBreak;
const isRider = (k: UnitKind) => !!UNITS[k].mounted;
const isBolt = (k: UnitKind) => (CROSSBOW_SHOTS.has(k) && k !== 'repeater') || UNITS[k].ammo !== undefined; // heavy shot: bolts, javelins, axes
const isBow = (k: UnitKind) => ['hunter','longbow','marksman','swordbow','horseArcher','heroBow','repeater','nomadBow','nomadComposite','nomadEliteBow','nomadHorseBow'].includes(k); // quick shot: bows and the repeater
const isShooter = (k: UnitKind) => !!UNITS[k].ranged && !k.startsWith('hero');
/**
 * 상성: each of the dead has its bane, whose blows on it count `mul` times; some have a prey, whom their own blows
 * on count `preyMul` times. Shields against arrows, axes against shields and spears against a charge work on top.
 */
export const COUNTERS: Partial<Record<UnitKind, { bane: string; hits: (k: UnitKind) => boolean; mul: number; prey?: string; preys?: (k: UnitKind) => boolean; preyMul?: number }>> = {
  crownShield: { bane:'도끼', hits:isAxe, mul:2 },
  crownPike: { bane:'활', hits:isBow, mul:1.5 },
  crownCrossbow: { bane:'기병', hits:isRider, mul:1.8 },
  crownMace: { bane:'석궁·투척', hits:isBolt, mul:1.8 },
  crownHeavy: { bane:'도끼', hits:isAxe, mul:1.8 },
  crownKnight: { bane:'창', hits:isSpear, mul:2, prey:'원거리', preys:isShooter, preyMul:1.6 },
  crownGuard: { bane:'도끼', hits:isAxe, mul:1.8, prey:'기병', preys:isRider, preyMul:1.6 },
  // 1장 도적단·해적단 (0.321.6): their banes, by each one's own note and the 정예 전술's advice, as the dead's are set
  banditThug: { bane: '기병', hits: isRider, mul: 1.5 },
  banditRaider: { bane: '활', hits: isBow, mul: 1.5 },
  banditKnife: { bane: '창', hits: isSpear, mul: 1.8 },
  banditArcher: { bane: '기병·방패', hits: isRider, mul: 1.8 },
  banditShield: { bane: '도끼', hits: isAxe, mul: 2 },
  banditAssassin: { bane: '창', hits: isSpear, mul: 1.8, prey: '원거리', preys: isShooter, preyMul: 1.4 },
  banditAxe: { bane: '활', hits: isBow, mul: 1.8 },
  banditHunter: { bane: '기병·방패', hits: isRider, mul: 1.6 },
  banditDeserter: { bane: '석궁·투척', hits: isBolt, mul: 2 },
  banditBlade: { bane: '창', hits: isSpear, mul: 1.6, prey: '원거리', preys: isShooter, preyMul: 1.4 },
  banditRavenXbow: { bane: '기병·방패', hits: isRider, mul: 1.6 },
  pirateSwab: { bane: '기병', hits: isRider, mul: 1.5 },
  pirateDeckhand: { bane: '활', hits: isBow, mul: 1.5 },
  pirateCutlass: { bane: '창', hits: isSpear, mul: 2 },
  pirateShield: { bane: '도끼', hits: isAxe, mul: 2 },
  pirateHarpoon: { bane: '기병·방패', hits: isRider, mul: 1.8 },
  pirateCrossbow: { bane: '기병·방패', hits: isRider, mul: 1.8 },
  pirateTwins: { bane: '창', hits: isSpear, mul: 1.8 },
  pirateBoarder: { bane: '창', hits: isSpear, mul: 1.8 },
  pirateDuelist: { bane: '석궁·투척', hits: isBolt, mul: 1.8 },
  pirateMarksman: { bane: '기병·방패', hits: isRider, mul: 1.6 },
  pirateBoatswain: { bane: '석궁·투척', hits: isBolt, mul: 1.8 },
  charger: { bane: '창', hits: isSpear, mul: 2.2, prey: '원거리', preys: isShooter, preyMul: 1.6 },
  shieldSkel: { bane: '도끼·기병', hits: (k) => isAxe(k) || isRider(k), mul: 1.6 },
  archerSkel: { bane: '기병·방패', hits: isRider, mul: 1.8 },
  armoredSkel: { bane: '석궁·투척', hits: isBolt, mul: 2.2 },
  spearSkel: { bane: '활·연노', hits: isBow, mul: 2.2, prey: '기병', preys: isRider, preyMul: 2 },
  shaman: { bane: '기병', hits: isRider, mul: 2 },
  boneKnight: { bane: '석궁·투척', hits: isBolt, mul: 2 },
  pikeSkel: { bane: '활·연노', hits: isBow, mul: 2, prey: '기병', preys: isRider, preyMul: 2 },
  halberdSkel: { bane: '활·연노', hits: isBow, mul: 1.8, prey: '기병', preys: isRider, preyMul: 2 },
  bowSkel: { bane: '기병·방패', hits: isRider, mul: 1.8 },
  wraithArcher: { bane: '기병·방패', hits: isRider, mul: 1.6 },
  ghoul: { bane: '창', hits: isSpear, mul: 2.2, prey: '원거리', preys: isShooter, preyMul: 1.6 },
  boneRider: { bane: '창', hits: isSpear, mul: 2.2 },
  shieldRaider: { bane: '도끼', hits: isAxe, mul: 2 },
  berserkRaider: { bane: '창', hits: isSpear, mul: 2, prey: '원거리', preys: isShooter, preyMul: 1.4 },
  javelinRaider: { bane: '기병', hits: isRider, mul: 1.8 },
  bowRaider: { bane: '기병', hits: isRider, mul: 1.8 },
  spearRaider: { bane: '도끼', hits: isAxe, mul: 1.8, prey: '기병', preys: isRider, preyMul: 2 },
  frostShield: { bane: '석궁·투척', hits: isBolt, mul: 1.8, prey: '기병', preys: isRider, preyMul: 1.6 },
  warmonger: { bane: '창', hits: isSpear, mul: 1.8, prey: '원거리', preys: isShooter, preyMul: 1.4 },
  bloodBreaker: { bane: '창', hits: isSpear, mul: 1.6 },
  stormJavelin: { bane: '기병', hits: isRider, mul: 1.6 },
  huscarl: { bane: '석궁·투척', hits: isBolt, mul: 2 },
  hornblower: { bane: '활', hits: isBow, mul: 2 },
  boneHusk: { bane: '기병', hits: isRider, mul: 1.5 },
  thrall: { bane: '기병', hits: isRider, mul: 1.5 },
  sandSlave: { bane: '기병', hits: isRider, mul: 1.5 },
  serf: { bane: '기병', hits: isRider, mul: 1.5 },
  sandLevy: { bane: '기병', hits: isRider, mul: 1.6 },
  scimitar: { bane: '창', hits: isSpear, mul: 1.8 },
  twinScimitar: { bane: '창', hits: isSpear, mul: 1.8 },
  gladiator: { bane: '석궁·투척', hits: isBolt, mul: 1.6 },
  javScout: { bane: '기병', hits: isRider, mul: 2 },
  sandJavelin: { bane: '기병', hits: isRider, mul: 1.8 },
  heatJavelin: { bane: '기병', hits: isRider, mul: 1.6 },
  horseScout: { bane: '창', hits: isSpear, mul: 2.2, prey: '원거리', preys: isShooter, preyMul: 1.5 },
  horseRaider: { bane: '창', hits: isSpear, mul: 2.2, prey: '원거리', preys: isShooter, preyMul: 1.6 },
  desertCavalry: { bane: '창', hits: isSpear, mul: 2, prey: '원거리', preys: isShooter, preyMul: 1.6 },
  sandGuard: { bane: '도끼', hits: isAxe, mul: 1.8 },
  warDrummer: { bane: '활', hits: isBow, mul: 2 },
  ironLevy: { bane: '활', hits: isBow, mul: 1.6 },
  ironShield: { bane: '도끼', hits: isAxe, mul: 2 },
  heavyShield: { bane: '도끼', hits: isAxe, mul: 1.8 },
  royalGuard: { bane: '도끼', hits: isAxe, mul: 1.8, prey: '기병', preys: isRider, preyMul: 1.6 },
  maceman: { bane: '활', hits: isBow, mul: 1.8 },
  heavyMace: { bane: '석궁·투척', hits: isBolt, mul: 1.8 },
  crusher: { bane: '석궁·투척', hits: isBolt, mul: 1.6 },
  ironXbow: { bane: '기병', hits: isRider, mul: 2 },
  heavyXbow: { bane: '기병', hits: isRider, mul: 1.8 },
  ironPiercer: { bane: '기병', hits: isRider, mul: 1.6 },
  executioner: { bane: '석궁·투척', hits: isBolt, mul: 1.8 },
  standardBearer: { bane: '활', hits: isBow, mul: 2 },
  lionPeasant: { bane: '기병', hits: isRider, mul: 1.5 }, lionMilitia: { bane: '도끼', hits: isAxe, mul: 1.5 },
  lionSword: { bane: '도끼', hits: isAxe, mul: 1.8 }, lionManAtArms: { bane: '석궁·투척', hits: isBolt, mul: 1.8 }, lionRoyalGuard: { bane: '석궁·투척', hits: isBolt, mul: 1.6 },
  lionSquire: { bane: '창', hits: isSpear, mul: 2.2, prey: '원거리', preys: isShooter, preyMul: 1.5 }, lionKnight: { bane: '창', hits: isSpear, mul: 2, prey: '원거리', preys: isShooter, preyMul: 1.6 }, lionHeavyHorse: { bane: '창', hits: isSpear, mul: 1.8, prey: '원거리', preys: isShooter, preyMul: 1.6 },
  lionBow: { bane: '기병', hits: isRider, mul: 2 }, lionLongbow: { bane: '기병', hits: isRider, mul: 1.8 }, lionRoyalBow: { bane: '기병', hits: isRider, mul: 1.6 },
  lionBanner: { bane: '활', hits: isBow, mul: 2 }, lionHoundmaster: { bane: '창', hits: isSpear, mul: 2, prey: '원거리', preys: isShooter, preyMul: 1.6 }, lionHound: { bane: '창', hits: isSpear, mul: 2, prey: '원거리', preys: isShooter, preyMul: 1.4 },
  wolfHerder: { bane: '기병', hits: isRider, mul: 1.5 }, wolfWarrior: { bane: '활', hits: isBow, mul: 1.5 },
  wolfHorseBow: { bane: '기병', hits: isRider, mul: 2 }, wolfVetHorseBow: { bane: '기병', hits: isRider, mul: 1.8 }, wolfGuardHorseBow: { bane: '기병', hits: isRider, mul: 1.6 },
  wolfLightHorse: { bane: '창', hits: isSpear, mul: 2.2, prey: '원거리', preys: isShooter, preyMul: 1.5 }, wolfLancer: { bane: '창', hits: isSpear, mul: 2, prey: '원거리', preys: isShooter, preyMul: 1.6 }, wolfEliteLancer: { bane: '창', hits: isSpear, mul: 1.8, prey: '원거리', preys: isShooter, preyMul: 1.6 },
  wolfSaber: { bane: '창', hits: isSpear, mul: 1.8 }, wolfHorseSword: { bane: '창', hits: isSpear, mul: 2 }, wolfBladeRider: { bane: '창', hits: isSpear, mul: 2 }, wolfCataphract: { bane: '석궁·투척', hits: isBolt, mul: 1.8 },
  wolfBanner: { bane: '활', hits: isBow, mul: 2 }, wolfLasso: { bane: '활', hits: isBow, mul: 1.8 },
  whiteServant: { bane: '기병', hits: isRider, mul: 1.4 }, whiteRecruit: { bane: '활', hits: isBow, mul: 1.4 },
  whiteSpear: { bane: '활', hits: isBow, mul: 1.5 }, whitePike: { bane: '활', hits: isBow, mul: 1.5 }, whiteVeteranPike: { bane: '활', hits: isBow, mul: 1.4 },
  whiteAxe: { bane: '활', hits: isBow, mul: 1.5 }, whiteHalberd: { bane: '석궁·투척', hits: isBolt, mul: 1.5 }, whiteVeteranHalberd: { bane: '석궁·투척', hits: isBolt, mul: 1.4 },
  whiteXbow: { bane: '기병', hits: isRider, mul: 1.7 }, whitePavise: { bane: '기병', hits: isRider, mul: 1.6 }, whiteVeteranXbow: { bane: '기병', hits: isRider, mul: 1.5 }, whiteGreatsword: { bane: '석궁·투척', hits: isBolt, mul: 1.5 }, whiteBanner: { bane: '활', hits: isBow, mul: 1.7 },
};
// 시험판 2: 기병 사냥 (정예 궁기병) and the 습지 hooks' riders (until 기병 끌어내리기 comes): more harm to anyone on a horse
if (CORE) Object.assign(COUNTERS, {
  eliteHorseArcher: { bane: '창', hits: isSpear, mul: 1, prey: '기병', preys: isRider, preyMul: 1.6 },
  marshGlaive: { bane: '활', hits: isBow, mul: 1, prey: '기병', preys: isRider, preyMul: 1.5 },
  marshReaper: { bane: '활', hits: isBow, mul: 1, prey: '기병', preys: isRider, preyMul: 1.5 },
});
const BANE: Partial<Record<UnitKind, string>> = Object.fromEntries(Object.entries(COUNTERS).map(([k, c]) => [k, c!.bane]));

/** Kinds of battlefield. Each shapes the ground and which of the dead rise there (share of a wave; the rest are skeletons). */
/** 무대: who the army fights in a chapter. The first chapter is always the dead; each later one is drawn from LATER_REALMS. */
export type Realm = 'dead' | 'bandits' | 'pirates' | 'north' | 'south' | 'west' | 'white' | 'lion' | 'wolf';
export const inlandRealm = (realm: Realm): realm is 'bandits' | 'west' | 'white' | 'south' | 'lion' | 'wolf' => realm === 'bandits' || realm === 'west' || realm === 'white' || realm === 'south' || realm === 'lion' || realm === 'wolf';
export const REALMS: Record<Realm, { name: string; foe: string; intro: string; filler: UnitKind; boss: UnitKind; guards: UnitKind[]; landing: boolean; herald: UnitKind; lair: string; bossTitle: string; sail?: string; fields?: Partial<Record<Field, string>>; goals?: Partial<Record<GoalKind, { name: string; note: string; count: string }>>; }> = {
  dead: { name: '안개 낀 군도', foe: '망자', intro: '무덤에서 망자가 일어난다', filler: 'skeleton', boss: 'general', guards: ['armoredSkel', 'shieldSkel'], landing: false, herald: 'shaman', lair: '망자의 왕릉', bossTitle: '장군' },
  bandits: { name: '까마귀 숲 군도', foe: '도적단', intro: '숲 아래 마을이 불타고 있다. 검은까마귀 도적단이 길을 막는다', filler: 'banditRaider', boss: 'varkan', guards: ['banditDeserter', 'banditShield'], landing: false, herald: 'banditBanner', lair: '까마귀 산채', bossTitle: '두목',
    goals: { seal: { name: '포로 구출', note: '철창 곁에 서서 붙잡힌 마을 사람을 모두 풀어 줌', count: '구출' }, hunt: { name: '까마귀 기수 사냥', note: '숨은 까마귀 기수 3명과 남은 적 모두 처치. 건드리면 적이 몰려옴. 쓰러뜨린 곳의 길로는 더 오지 않음', count: '까마귀 기수' }, hold: { name: '마을 지키기', note: '마을 예배당을 지켜라', count: '예배당' } },
    fields: { coast: '안개 낀 강어귀', plain: '벌목 평지', openfield: '불탄 밭', meadow: '숲속 구릉', pass: '바위 골짜기', forest: '까마귀 숲', marsh: '숲 늪지', town: '약탈당한 마을' } },
  pirates: { name: '붉은돛 항로', foe: '해적단', intro: '섬 사이 물길에 붉은 돛이 들어찼다. 붉은돛 해적단이 뭍으로 밀려든다', filler: 'pirateDeckhand', boss: 'roque', guards: ['pirateBoatswain', 'pirateShield'], landing: true, herald: 'pirateDrummer', lair: '해적왕의 포구', bossTitle: '해적왕',
    goals: { seal: { name: '보물 약탈', note: '상륙 지점의 보물 상자 곁에 서서 모두 차지함. 상자마다 금 +10', count: '상자' }, hunt: { name: '북잡이 사냥', note: '숨은 북잡이 3명과 남은 적 모두 처치. 건드리면 적이 몰려옴. 쓰러뜨린 곳의 배는 더 오지 않음', count: '북잡이' }, hold: { name: '등대 지키기', note: '포구 등대를 지켜라', count: '등대' } },
    fields: { coast: '해적 포구', plain: '해안 평지', openfield: '소금기 들판', meadow: '바닷가 구릉', pass: '절벽 물길', forest: '해안 숲', marsh: '갯벌', town: '불탄 항구' } },
  north: { name: '얼어붙은 해안', foe: '침략자', intro: '군도를 떠나 얼어붙은 북쪽 섬에 닿았다. 그러나 수평선 너머로 북방 전사들의 붉은 돛이 몰려온다', filler: 'raider', boss: 'jarl', guards: ['huscarl', 'shieldRaider'], landing: true, herald: 'hornblower', lair: '족장의 상륙지', bossTitle: '족장',
    goals: { seal: { name: '배 불태우기', note: '상륙 지점에 서서 배를 모두 불태움. 이기면 피오르 철퇴 종사 합류', count: '불태움' }, hunt: { name: '뿔나팔수 사냥', note: '숨은 뿔나팔수 3명과 남은 적 모두 처치. 건드리면 적이 몰려옴. 쓰러뜨린 곳의 배는 더 오지 않음. 이기면 피오르 철퇴 종사 합류', count: '뿔나팔수' }, hold: { name: '봉화 지키기', note: '봉화를 지켜라. 이기면 피오르 철퇴 종사 합류', count: '봉화' } },
    fields: { coast: '눈 덮인 해변', plain: '설원', openfield: '얼어붙은 들판', meadow: '눈 덮인 구릉', pass: '피오르 협곡', forest: '침엽수림', marsh: '얼어붙은 개펄', town: '불탄 어촌' } },
  south: { name: '붉은 모래 사막', foe: '연맹군', intro: '군도를 떠나 따뜻한 남쪽 섬에 닿았다. 그러나 오아시스와 교역로는 붉은 모래 연맹의 손아래 있다', filler: 'sandLevy', boss: 'sandLord', guards: ['sandGuard', 'horseScout'], landing: false, herald: 'warDrummer', lair: '에미르의 모래 요새', bossTitle: '군주', sail: '#b0442a',
    goals: { seal: { name: '사막 진입로 봉쇄', note: '적의 진입로를 모두 확보. 이기면 초승달 투창 종사 합류', count: '봉쇄' }, hunt: { name: '전고수 사냥', note: '숨은 전고수 3명과 남은 적 모두 처치. 건드리면 적이 몰려옴. 쓰러뜨린 곳의 증원은 더 오지 않음. 이기면 초승달 투창 종사 합류', count: '전고수' }, hold: { name: '봉화 지키기', note: '봉화를 지켜라. 이기면 초승달 투창 종사 합류', count: '봉화' } },
    fields: { coast: '붉은 바위 산기슭', plain: '마른 평원', openfield: '모래 벌판', meadow: '모래 구릉', pass: '바위 협곡', forest: '야자 오아시스', marsh: '염분 습지', town: '사막 교역 마을' } },
  white: { name: '백십자 산간지대', foe: '백십자 용병연맹', intro: '산간 교역로를 장악한 백십자 용병연맹의 장창대가 우리 앞을 가로막았다.', filler: 'whiteRecruit', boss: 'whiteCaptain', guards: ['whiteGreatsword','whitePike'], landing: false, herald: 'whiteBanner', lair: '연맹 총대장의 고개 요새', bossTitle: '총대장', sail: '#9b3430',
    goals: { seal: { name: '고개 진입로 봉쇄', note: '적의 진입로를 모두 확보. 이기면 은고개 미늘창 종사 합류', count: '봉쇄' }, hunt: { name: '연맹 군기수 사냥', note: '숨은 기수 3명과 남은 적 모두 처치. 건드리면 적이 몰려옴. 이기면 은고개 미늘창 종사 합류', count: '기수' }, hold: { name: '고갯길 거점 사수', note: '거점을 지켜라. 이기면 은고개 미늘창 종사 합류', count: '거점' } },
    fields: { coast: '산기슭 길목', plain: '목초 평원', openfield: '넓은 산간 초원', meadow: '구릉 목초지', pass: '험준한 산길', forest: '침엽수림', marsh: '계곡 습지', town: '산악 교역 마을' } },
  lion: { name: '황금사자 왕령', foe: '황금사자 왕가군', intro: '옛 왕도로 가는 왕령 도로를 황금사자 왕가의 기사들이 막아섰다.', filler: 'lionMilitia', boss: 'lionCommander', guards: ['lionManAtArms', 'lionKnight'], landing: false, herald: 'lionBanner', lair: '사자 기사단장의 성채', bossTitle: '기사단장', sail: '#a8322b',
    goals: { seal: { name: '왕령 도로 봉쇄', note: '적의 진입로를 모두 확보. 이기면 잿빛 장원 종사 합류', count: '봉쇄' }, hunt: { name: '사자기 기수 사냥', note: '숨은 기수 3명과 남은 적 모두 처치. 건드리면 적이 몰려옴. 이기면 잿빛 장원 종사 합류', count: '기수' }, hold: { name: '장원 거점 사수', note: '거점을 지켜라. 이기면 잿빛 장원 종사 합류', count: '거점' } },
    fields: { coast: '강변 들판', plain: '황금 밀밭', openfield: '왕령 개활지', meadow: '완만한 구릉', pass: '성채로 가는 길', forest: '왕실 사냥림', marsh: '물레방아 습지', town: '왕령 장터 마을' } },
  wolf: { name: '푸른늑대 초원', foe: '푸른늑대 칸국군', intro: '끝없는 초원 너머에서 푸른늑대 칸국의 기마 군단이 말발굽 소리를 울리며 다가온다.', filler: 'wolfWarrior', boss: 'wolfKhan', guards: ['wolfCataphract', 'wolfLancer'], landing: false, herald: 'wolfBanner', lair: '칸의 황금 천막', bossTitle: '칸', sail: '#2f5a8a',
    goals: { seal: { name: '초원 길목 봉쇄', note: '적의 진입로를 모두 확보. 이기면 흰매 종사 합류', count: '봉쇄' }, hunt: { name: '늑대기 기수 사냥', note: '숨은 기수 3명과 남은 적 모두 처치. 건드리면 적이 몰려옴. 이기면 흰매 종사 합류', count: '기수' }, hold: { name: '유목 진영 사수', note: '거점을 지켜라. 이기면 흰매 종사 합류', count: '거점' } },
    fields: { coast: '강가 초원', plain: '마른 초원', openfield: '끝없는 대초원', meadow: '완만한 구릉', pass: '바위 고개', forest: '자작나무 숲', marsh: '갈대 습지', town: '유목 진영' } },
  west: { name: '잿빛 평원', foe: '철왕국군', intro: '군도를 떠나 서쪽의 넓은 섬에 닿았다. 그러나 잿빛 철왕국의 군대가 국경을 넘어 이 땅을 노린다', filler: 'ironLevy', boss: 'ironMarshal', guards: ['executioner', 'ironShield'], landing: false, herald: 'standardBearer', lair: '잿빛 왕실 전초 요새', bossTitle: '원수', sail: '#4a4c52',
    goals: { seal: { name: '진입로 봉쇄', note: '적 진입 지점을 모두 확보. 이기면 성채 쇠뇌 종사 합류', count: '봉쇄' }, hunt: { name: '군기수 사냥', note: '숨은 군기수 3명과 남은 적 모두 처치. 건드리면 적이 몰려옴. 쓰러뜨린 곳의 증원은 더 오지 않음. 이기면 성채 쇠뇌 종사 합류', count: '군기수' }, hold: { name: '봉화 지키기', note: '봉화를 지켜라. 이기면 성채 쇠뇌 종사 합류', count: '봉화' } },
    fields: { coast: '잿빛 평지', plain: '짓밟힌 평원', openfield: '잿빛 들판', meadow: '잿빛 구릉', pass: '완만한 고갯길', forest: '불탄 숲', marsh: '잿빛 습지', town: '점령당한 마을' } },
};
/** 북방: who comes ashore on each kind of ground (the rest are plain raiders). */
const NORTH_MIX: Record<Field, Partial<Record<UnitKind, number>>> = {
  coast: { javelinRaider: 0.15, bowRaider: 0.12, shieldRaider: 0.15, spearRaider: 0.1, berserkRaider: 0.1, hornblower: 0.05, huscarl: 0.06 },
  plain: { javelinRaider: 0.12, bowRaider: 0.1, shieldRaider: 0.1, spearRaider: 0.15, berserkRaider: 0.18, hornblower: 0.05, huscarl: 0.06 },
  openfield: { javelinRaider: 0.1, bowRaider: 0.12, shieldRaider: 0.08, spearRaider: 0.18, berserkRaider: 0.2, hornblower: 0.06, huscarl: 0.05 },
  meadow: { javelinRaider: 0.12, bowRaider: 0.15, shieldRaider: 0.12, spearRaider: 0.12, berserkRaider: 0.12, hornblower: 0.06, huscarl: 0.06 },
  pass: { javelinRaider: 0.1, bowRaider: 0.18, shieldRaider: 0.25, spearRaider: 0.08, berserkRaider: 0.06, hornblower: 0.05, huscarl: 0.08 },
  forest: { javelinRaider: 0.2, bowRaider: 0.06, shieldRaider: 0.1, spearRaider: 0.08, berserkRaider: 0.2, hornblower: 0.08, huscarl: 0.05 },
  marsh: { javelinRaider: 0.18, bowRaider: 0.15, shieldRaider: 0.15, spearRaider: 0.12, berserkRaider: 0.05, hornblower: 0.06, huscarl: 0.06 },
  town: { javelinRaider: 0.1, bowRaider: 0.08, shieldRaider: 0.18, spearRaider: 0.08, berserkRaider: 0.12, hornblower: 0.06, huscarl: 0.12 },
};
/** 남방: light troops everywhere, riders on open ground */
const SOUTH_MIX: Record<Field, Partial<Record<UnitKind, number>>> = {
  coast: { scimitar: 0.18, javScout: 0.16, horseScout: 0.1, sandGuard: 0.05, warDrummer: 0.05 },
  plain: { scimitar: 0.14, javScout: 0.12, horseScout: 0.2, sandGuard: 0.05, warDrummer: 0.05 },
  openfield: { scimitar: 0.12, javScout: 0.12, horseScout: 0.25, sandGuard: 0.04, warDrummer: 0.06 },
  meadow: { scimitar: 0.15, javScout: 0.16, horseScout: 0.15, sandGuard: 0.05, warDrummer: 0.06 },
  pass: { scimitar: 0.2, javScout: 0.22, horseScout: 0.04, sandGuard: 0.08, warDrummer: 0.05 },
  forest: { scimitar: 0.25, javScout: 0.18, horseScout: 0.04, sandGuard: 0.05, warDrummer: 0.08 },
  marsh: { scimitar: 0.16, javScout: 0.25, horseScout: 0.04, sandGuard: 0.08, warDrummer: 0.06 },
  town: { scimitar: 0.22, javScout: 0.14, horseScout: 0.06, sandGuard: 0.12, warDrummer: 0.06 },
};
/** 서방: shields and crossbows everywhere, maces where it is close */
const WEST_MIX: Record<Field, Partial<Record<UnitKind, number>>> = {
  coast: { ironShield: 0.18, maceman: 0.14, ironXbow: 0.14, executioner: 0.04, standardBearer: 0.05 },
  plain: { ironShield: 0.2, maceman: 0.12, ironXbow: 0.15, executioner: 0.04, standardBearer: 0.05 },
  openfield: { ironShield: 0.22, maceman: 0.1, ironXbow: 0.16, executioner: 0.03, standardBearer: 0.06 },
  meadow: { ironShield: 0.18, maceman: 0.14, ironXbow: 0.15, executioner: 0.04, standardBearer: 0.06 },
  pass: { ironShield: 0.26, maceman: 0.12, ironXbow: 0.13, executioner: 0.05, standardBearer: 0.05 },
  forest: { ironShield: 0.12, maceman: 0.24, ironXbow: 0.08, executioner: 0.06, standardBearer: 0.08 },
  marsh: { ironShield: 0.2, maceman: 0.12, ironXbow: 0.15, executioner: 0.04, standardBearer: 0.06 },
  town: { ironShield: 0.18, maceman: 0.2, ironXbow: 0.1, executioner: 0.08, standardBearer: 0.06 },
};
/** Who comes ashore in each later realm, by ground (the rest are its filler). */
const WHITE_MIX: Record<Field, Partial<Record<UnitKind, number>>> = {
  coast: { whiteSpear: .31, whiteAxe: .18, whiteXbow: .12, whiteBanner: .05, whiteGreatsword: .05 },
  plain: { whiteSpear: .36, whiteAxe: .15, whiteXbow: .13, whiteBanner: .05, whiteGreatsword: .04 },
  openfield: { whiteSpear: .42, whiteAxe: .12, whiteXbow: .12, whiteBanner: .05, whiteGreatsword: .04 },
  meadow: { whiteSpear: .34, whiteAxe: .18, whiteXbow: .14, whiteBanner: .05, whiteGreatsword: .04 },
  pass: { whiteSpear: .40, whiteAxe: .16, whiteXbow: .11, whiteBanner: .05, whiteGreatsword: .06 },
  forest: { whiteSpear: .23, whiteAxe: .29, whiteXbow: .09, whiteBanner: .06, whiteGreatsword: .06 },
  marsh: { whiteSpear: .36, whiteAxe: .16, whiteXbow: .1, whiteBanner: .05, whiteGreatsword: .05 },
  town: { whiteSpear: .23, whiteAxe: .27, whiteXbow: .14, whiteBanner: .05, whiteGreatsword: .06 },
};
/** 황금사자: sword-and-shield men everywhere, knights where the ground is open, longbows behind (the rest are militia). */
const LION_MIX: Record<Field, Partial<Record<UnitKind, number>>> = {
  coast: { lionSword: .26, lionSquire: .14, lionBow: .16, lionBanner: .05, lionHoundmaster: .05 },
  plain: { lionSword: .24, lionSquire: .2, lionBow: .15, lionBanner: .05, lionHoundmaster: .05 },
  openfield: { lionSword: .2, lionSquire: .24, lionBow: .15, lionBanner: .05, lionHoundmaster: .05 },
  meadow: { lionSword: .24, lionSquire: .16, lionBow: .18, lionBanner: .05, lionHoundmaster: .05 },
  pass: { lionSword: .32, lionSquire: .06, lionBow: .2, lionBanner: .05, lionHoundmaster: .05 },
  forest: { lionSword: .26, lionSquire: .05, lionBow: .14, lionBanner: .06, lionHoundmaster: .1 },
  marsh: { lionSword: .3, lionSquire: .05, lionBow: .2, lionBanner: .05, lionHoundmaster: .05 },
  town: { lionSword: .32, lionSquire: .08, lionBow: .14, lionBanner: .06, lionHoundmaster: .06 },
};
/** 푸른늑대: riders everywhere, more of them the more open the ground; sabres on foot where it is close (the rest are steppe warriors). */
const WOLF_MIX: Record<Field, Partial<Record<UnitKind, number>>> = {
  coast: { wolfSaber: .2, wolfLightHorse: .16, wolfHorseBow: .16, wolfBanner: .05, wolfLasso: .05 },
  plain: { wolfSaber: .16, wolfLightHorse: .2, wolfHorseBow: .18, wolfBanner: .05, wolfLasso: .05 },
  openfield: { wolfSaber: .12, wolfLightHorse: .22, wolfHorseBow: .2, wolfBanner: .05, wolfLasso: .06 },
  meadow: { wolfSaber: .18, wolfLightHorse: .16, wolfHorseBow: .18, wolfBanner: .05, wolfLasso: .05 },
  pass: { wolfSaber: .3, wolfLightHorse: .08, wolfHorseBow: .14, wolfBanner: .05, wolfLasso: .04 },
  forest: { wolfSaber: .3, wolfLightHorse: .06, wolfHorseBow: .1, wolfBanner: .06, wolfLasso: .04 },
  marsh: { wolfSaber: .28, wolfLightHorse: .06, wolfHorseBow: .14, wolfBanner: .05, wolfLasso: .04 },
  town: { wolfSaber: .26, wolfLightHorse: .1, wolfHorseBow: .14, wolfBanner: .06, wolfLasso: .05 },
};
/** 검은까마귀 도적단: archers and knives in the woods, shields on open ground */
const BANDIT_MIX: Record<Field, Partial<Record<UnitKind, number>>> = {
  coast: { banditKnife: 0.16, banditArcher: 0.14, banditShield: 0.12, banditAssassin: 0.05, banditBanner: 0.05 },
  plain: { banditKnife: 0.14, banditArcher: 0.12, banditShield: 0.16, banditAssassin: 0.05, banditBanner: 0.05 },
  openfield: { banditKnife: 0.12, banditArcher: 0.12, banditShield: 0.18, banditAssassin: 0.04, banditBanner: 0.06 },
  meadow: { banditKnife: 0.14, banditArcher: 0.16, banditShield: 0.12, banditAssassin: 0.05, banditBanner: 0.05 },
  pass: { banditKnife: 0.1, banditArcher: 0.2, banditShield: 0.18, banditAssassin: 0.04, banditBanner: 0.05 },
  forest: { banditKnife: 0.18, banditArcher: 0.2, banditShield: 0.08, banditAssassin: 0.07, banditBanner: 0.05 },
  marsh: { banditKnife: 0.16, banditArcher: 0.16, banditShield: 0.12, banditAssassin: 0.05, banditBanner: 0.05 },
  town: { banditKnife: 0.16, banditArcher: 0.1, banditShield: 0.16, banditAssassin: 0.06, banditBanner: 0.06 },
};
/** 붉은돛 해적단: cutlasses and shields off the boats, harpoons and crossbows behind */
const PIRATE_MIX: Record<Field, Partial<Record<UnitKind, number>>> = {
  coast: { pirateCutlass: 0.16, pirateShield: 0.14, pirateHarpoon: 0.12, pirateCrossbow: 0.06, pirateDrummer: 0.05 },
  plain: { pirateCutlass: 0.18, pirateShield: 0.12, pirateHarpoon: 0.1, pirateCrossbow: 0.08, pirateDrummer: 0.05 },
  openfield: { pirateCutlass: 0.2, pirateShield: 0.12, pirateHarpoon: 0.08, pirateCrossbow: 0.08, pirateDrummer: 0.05 },
  meadow: { pirateCutlass: 0.15, pirateShield: 0.12, pirateHarpoon: 0.12, pirateCrossbow: 0.08, pirateDrummer: 0.05 },
  pass: { pirateCutlass: 0.1, pirateShield: 0.2, pirateHarpoon: 0.1, pirateCrossbow: 0.1, pirateDrummer: 0.05 },
  forest: { pirateCutlass: 0.18, pirateShield: 0.1, pirateHarpoon: 0.14, pirateCrossbow: 0.05, pirateDrummer: 0.05 },
  marsh: { pirateCutlass: 0.14, pirateShield: 0.14, pirateHarpoon: 0.14, pirateCrossbow: 0.08, pirateDrummer: 0.05 },
  town: { pirateCutlass: 0.16, pirateShield: 0.16, pirateHarpoon: 0.08, pirateCrossbow: 0.08, pirateDrummer: 0.06 },
};
export const RAIDS: Record<Exclude<Realm, 'dead'>, Record<Field, Partial<Record<UnitKind, number>>>> = { bandits: BANDIT_MIX, pirates: PIRATE_MIX, north: NORTH_MIX, south: SOUTH_MIX, west: WEST_MIX, white: WHITE_MIX, lion: LION_MIX, wolf: WOLF_MIX };
/** A field's host mix in a realm. */
export const fieldMix = (realm: Realm, field: Field) => (realm === 'dead' ? FIELDS[field].mix : RAIDS[realm][field]);
/** 뿔나팔: raiders this close to a hornblower strike faster. (Raiders no longer break and run mid-fight: 0.131.) */
export const RAID = {
  hornReach: 4, hornPace: 0.8,
  // 상륙: each band's boat sails in from beyond the screen (sail s), then its men step off one after another (disembark s each)
  // and wade ashore from the prow (wade s). Aboard they cannot be struck.
  sail: 3.5, disembark: 0.12, wade: 0.8, wadeSpeed: 2.2, sailFrom: 16, // wadeSpeed: world units a second off the boat
  // 진형: ashore, a band forms a square (melee in front, shooters behind, gap apart) and marches on at its slowest man's pace;
  // the living within chargeRange of any of them, or a blow taken, and the band breaks into a charge
  // 산개: a band at least looseShare riders spreads out (front looseWide× as many abreast, looseSide/looseDepth× the gap, jittered)
  looseShare: 0.5, looseWide: 1.4, looseSide: 1.8, looseDepth: 1.5, looseJitter: 0.4,
  chargeRange: 6, gap: 0.85, leadPace: 0.85, catchUp: 1.2, straggle: 1.1,
  // 세력별 진격: 사막 일제 투척 후 돌격까지, 푸른늑대 궁기병 출격 거리·주력 매복 거리, 황금사자 기사 선돌격 거리, 백십자 퇴각 손실
  volleyCharge: 0.6, volleyClose: 2.5, screenSight: 11, ambush: 4.5, knightSignal: 9, mercBreak: 0.3,
  wait: 1.5, // the most the leader stands for stragglers at a time (one that cannot reach its place is left to follow)
  holdMax: 25, // seconds ashore before a square charges whatever it has met
  bossChargeRange: 2.6, bossHoldMax: 70, // 족장의 군세 (2장 보스): squares keep rank till the living are this close, arrows do not break them
};
export const LATER_REALMS: Realm[] = ['north', 'south', 'west'];
export const CHAPTER_THREE_REALMS: Realm[] = ['white', 'lion', 'wolf'];
/** 1장 도적단·해적단: 그림(지도 칸·항해도 섬·문장·마을)이 올 때까지 꺼 둔다. 원정 추첨·세력 선택·도감·항해도에서 빠지고, 개발자 장 선택으로만 들어간다. */
export const CH1_EXTRA_LIVE = true;
export const CHAPTER_ONE_ALL: Realm[] = ['dead', 'bandits', 'pirates'];
export const CHAPTER_ONE_REALMS: Realm[] = CH1_EXTRA_LIVE ? CHAPTER_ONE_ALL : ['dead'];
/** The foe peoples a player can see and pick (꺼 둔 1장 세력 제외). */
export const liveFoePeoples = (): FoePeople[] => FOE_PEOPLES.filter((p) => CH1_EXTRA_LIVE || (p !== 'bandits' && p !== 'pirates'));
export const realmsForChapter = (chapter: number): Realm[] => chapter <= 1 ? CHAPTER_ONE_REALMS : chapter === 2 ? LATER_REALMS : chapter === 4 ? ['west'] : CHAPTER_THREE_REALMS;
export const codexRealmOrder = () => [...new Set(Array.from({ length: CAMPAIGN.chapters }, (_, i) => realmsForChapter(i + 1)).flat())];
export const codexOriginOrder = (): Origin[] => [...PEOPLES, ...new Set(codexRealmOrder().map(houseOf))];
export const MACE_KINDS: ReadonlySet<UnitKind> = new Set<UnitKind>(['retainer','oathshield','oathguard','maceman','heavyMace','whiteServant','ironMarshal','crownMace','crusher','hammerer','armorBreaker','marshMace','marshVeteranMace','marshGuard']);

/**
 * 적 승급 트리: like the army's own. Each realm has a root (T1) and lines that climb T2 → T3 → T4; specials and the
 * boss stand apart and still grow by tier (FOES.tierPower). A host names a line by any of its kinds and a foe tier
 * (1 to 3): the line's kind at that tier comes (tier 1 its T2, 2 its T3, 3 its T4), never below the kind named.
 * The root is fodder at tier 1; above it, it joins one of the lines at its first step (T2).
 */
export const FOE_TREES: Record<Realm, { zero: UnitKind; root: UnitKind; lines: [UnitKind, UnitKind, UnitKind][]; specials: UnitKind[]; boss: UnitKind }> = {
  dead: { zero: 'boneHusk', root: 'skeleton', boss: 'general', specials: ['shaman'],
    lines: [['shieldSkel', 'armoredSkel', 'boneKnight'], ['spearSkel', 'pikeSkel', 'halberdSkel'], ['archerSkel', 'bowSkel', 'wraithArcher'], ['charger', 'ghoul', 'boneRider']] },
  bandits: { zero: 'banditThug', root: 'banditRaider', boss: 'varkan', specials: ['banditBanner'],
    lines: [['banditShield', 'banditAxe', 'banditDeserter'], ['banditKnife', 'banditAssassin', 'banditBlade'], ['banditArcher', 'banditHunter', 'banditRavenXbow']] },
  pirates: { zero: 'pirateSwab', root: 'pirateDeckhand', boss: 'roque', specials: ['pirateDrummer'],
    lines: [['pirateShield', 'pirateBoarder', 'pirateBoatswain'], ['pirateCutlass', 'pirateTwins', 'pirateDuelist'], ['pirateHarpoon', 'pirateCrossbow', 'pirateMarksman']] },
  north: { zero: 'thrall', root: 'raider', boss: 'jarl', specials: ['hornblower', 'huscarl'],
    lines: [['shieldRaider', 'spearRaider', 'frostShield'], ['berserkRaider', 'warmonger', 'bloodBreaker'], ['javelinRaider', 'bowRaider', 'stormJavelin']] },
  south: { zero: 'sandSlave', root: 'sandLevy', boss: 'sandLord', specials: ['warDrummer', 'sandGuard'],
    lines: [['scimitar', 'twinScimitar', 'gladiator'], ['javScout', 'sandJavelin', 'heatJavelin'], ['horseScout', 'horseRaider', 'desertCavalry']] },
  white: { zero: 'whiteServant', root: 'whiteRecruit', boss: 'whiteCaptain', specials: ['whiteBanner','whiteGreatsword'], lines: [['whiteSpear','whitePike','whiteVeteranPike'], ['whiteAxe','whiteHalberd','whiteVeteranHalberd'], ['whiteXbow','whitePavise','whiteVeteranXbow']] },
  lion: { zero: 'lionPeasant', root: 'lionMilitia', boss: 'lionCommander', specials: ['lionBanner', 'lionHoundmaster'],
    lines: [['lionSword', 'lionManAtArms', 'lionRoyalGuard'], ['lionSquire', 'lionKnight', 'lionHeavyHorse'], ['lionBow', 'lionLongbow', 'lionRoyalBow']] },
  wolf: { zero: 'wolfHerder', root: 'wolfWarrior', boss: 'wolfKhan', specials: ['wolfBanner', 'wolfLasso'],
    lines: [['wolfHorseBow', 'wolfVetHorseBow', 'wolfGuardHorseBow'], ['wolfLightHorse', 'wolfLancer', 'wolfEliteLancer'], ['wolfSaber', 'wolfHorseSword', 'wolfCataphract']] },
  west: { zero: 'serf', root: 'ironLevy', boss: 'ironMarshal', specials: ['standardBearer', 'executioner'],
    lines: [['ironShield', 'heavyShield', 'royalGuard'], ['maceman', 'heavyMace', 'crusher'], ['ironXbow', 'heavyXbow', 'ironPiercer']] },
};
const LINE_OF = new Map<UnitKind, { line: UnitKind[]; at: number; realm: Realm }>();
for (const [realm, t] of Object.entries(FOE_TREES) as [Realm, (typeof FOE_TREES)[Realm]][]) for (const line of t.lines) line.forEach((k, at) => LINE_OF.set(k, { line, at, realm }));
/** The line a foe kind climbs (T2, T3, T4), if any. */
export const foeLine = (k: UnitKind): UnitKind[] | undefined => LINE_OF.get(k)?.line;
/** A kind of a foe tree (root or line): its strength is its own, not scaled by tier. */
export const treeKind = (k: UnitKind) => LINE_OF.has(k) || (Object.values(FOE_TREES).some((t) => t.root === k || t.zero === k));
/** The kind that comes for `k` at foe tier `tier` (see FOE_TREES). */
export function foeAt(k: UnitKind, tier: number, rand: () => number): UnitKind {
  const t = Math.max(1, Math.min(3, Math.round(tier)));
  const zero = Object.values(FOE_TREES).find((x) => x.zero === k);
  if (zero) return t === 1 ? k : foeAt(zero.root, t, rand); // 0티어: fodder only at tier 1; above it, it grows like the root
  const root = (Object.values(FOE_TREES).find((x) => x.root === k));
  if (root) return t === 1 ? k : root.lines[Math.floor(rand() * root.lines.length)][0]; // fodder grown up: a line's first step, no further
  const at = LINE_OF.get(k);
  return at ? at.line[Math.max(at.at, t - 1)] : k;
}
/** Health and damage of a foe of this kind at this foe tier, before FOES.might. */
/** 적으로 나올 때만 붙는 세력 강화 (아군 플레이 수치는 그대로). 도적단은 깃발병·암살자가 많아 같은 체력·피해 총량에서도 망자보다 쉽게 무너져 맞춘 값 (자동전투 비교: 7단계 전사 13%→21%, 망자 23%). */
export const FOE_REALM_MIGHT: Partial<Record<Realm, number>> = { bandits: 1.17 };
export const foePower = (k: UnitKind, tier: number) => (treeKind(k) ? (UNITS[k].tier ?? 1) >= 3 ? FOES.treeTop : 1 : FOES.tierPower ** (Math.max(1, tier) - 1));
/** The realm whose tree a kind belongs to (specials and the boss included). */
export const foeRealm = (k: UnitKind): Realm | null => LINE_OF.get(k)?.realm ?? (Object.keys(FOE_TREES) as Realm[]).find((r) => { const t = FOE_TREES[r]; return t.root === k || t.zero === k || t.boss === k || t.specials.includes(k); }) ?? null;
export type Field = 'coast' | 'plain' | 'openfield' | 'meadow' | 'pass' | 'forest' | 'marsh' | 'town';
// crowd: how many more of the dead rise there (open ground favours the army's shooters, so the plain gets more)
export const FIELDS: Record<Field, { name: string; note: string; trees: number; crowd?: number; muster?: number; mix: Partial<Record<UnitKind, number>> }> = {
  coast: { name: '해안', note: '언덕과 해안. 고지 확보', trees: 0.12,
    mix: { charger: 0.25, shieldSkel: 0.2, archerSkel: 0.15, armoredSkel: 0.12, spearSkel: 0.1, shaman: 0.04 } },
  plain: { name: '평원', note: '넓고 평탄한 땅. 기병 돌격에 유리', trees: 0.04, crowd: 1.15, muster: 1,
    mix: { charger: 0.45, shieldSkel: 0.1, archerSkel: 0.15, armoredSkel: 0.15, spearSkel: 0.1, shaman: 0.04 } },
  openfield: { name: '대초원', note: '언덕 없는 완전한 개활지. 기병 최적', trees: 0.01, crowd: 1.2, muster: 1,
    mix: { charger: 0.4, shieldSkel: 0.12, archerSkel: 0.15, armoredSkel: 0.15, spearSkel: 0.1, shaman: 0.064 } },
  meadow: { name: '구릉 초원', note: '완만한 낮은 구릉과 넓은 초지', trees: 0.08, crowd: 1.05,
    mix: { charger: 0.3, shieldSkel: 0.15, archerSkel: 0.15, armoredSkel: 0.15, spearSkel: 0.1, shaman: 0.064 } },
  pass: { name: '고개', note: '좁은 길목. 방패·궁수 많음', trees: 0.08, muster: -1,
    mix: { charger: 0.1, shieldSkel: 0.25, archerSkel: 0.15, armoredSkel: 0.08, spearSkel: 0.1, shaman: 0.048 } },
  forest: { name: '숲', note: '울창한 나무가 시야와 기병 진격을 방해', trees: 0.65,
    mix: { charger: 0.2, shieldSkel: 0.15, archerSkel: 0.05, armoredSkel: 0.1, spearSkel: 0.05, shaman: 0.08 } },
  marsh: { name: '습지', note: '넓은 진창과 얕은 물웅덩이. 기병 기동에 불리', trees: 0.02, crowd: 0.95, muster: -1,
    mix: { charger: 0.08, shieldSkel: 0.2, archerSkel: 0.08, armoredSkel: 0.12, spearSkel: 0.18, shaman: 0.064 } },
  town: { name: '시가지', note: '골목전. 중갑병 많음', trees: 0.03, muster: -1,
    mix: { charger: 0.1, shieldSkel: 0.2, archerSkel: 0.1, armoredSkel: 0.18, spearSkel: 0.1, shaman: 0.048 } },
};
export const FIELD_LIST = Object.keys(FIELDS) as Field[];
/** 세력별 지형 비중: each realm's battles lean toward the ground of its concept (the dead and the north keep an even draw). */
export const REALM_FIELDS: Partial<Record<Realm, Partial<Record<Field, number>>>> = {
  bandits: { forest: 3, meadow: 2, pass: 2, town: 1.5, marsh: 1, plain: 1, coast: 1, openfield: 0.3 }, // 숲·골짜기·약탈당한 마을
  pirates: { coast: 4, town: 2, marsh: 1.5, meadow: 1, plain: 1, forest: 1, pass: 1, openfield: 0.3 }, // 포구·항구·갯벌
  south: { pass: 3, openfield: 2, plain: 2, coast: 2, meadow: 1, forest: 1, marsh: 0.5, town: 1 }, // 협곡·사막 평원·바위 언덕
  west: { plain: 3, meadow: 2, town: 2, forest: 1, marsh: 1, coast: 1.5, pass: 1.5, openfield: 0.5 }, // 잿빛 평원과 성읍
  white: { pass: 3, coast: 3, forest: 2, meadow: 1, town: 1, plain: 0.5, marsh: 0.5, openfield: 0 }, // 산길·바위 산록·침엽수림
  lion: { plain: 2, meadow: 2, town: 2, forest: 2, marsh: 0.5, coast: 1.5, pass: 1, openfield: 0.3 }, // 왕령의 들판·성읍·숲
  wolf: { openfield: 1, meadow: 3, plain: 2, marsh: 0.5, forest: 1.5, coast: 1.5, pass: 1.5, town: 0.5 }, // 구릉 초원·강가
};
export const fieldFor = (realm: Realm, roll: number): Field => {
  const w = REALM_FIELDS[realm];
  if (!w) return FIELD_LIST[Math.floor(roll * FIELD_LIST.length)];
  const total = FIELD_LIST.reduce((n, f) => n + (w[f] ?? 0), 0);
  let left = roll * total;
  for (const f of FIELD_LIST) { left -= w[f] ?? 0; if (left < 0) return f; }
  return FIELD_LIST[FIELD_LIST.length - 1];
};
/** 성장: from chapter 2 the war grows: more soldiers kept, more sent into each fight, and the host grows to match.
 *  A step on landing in chapter 2, another once its 중간 목표 (GOAL.row) is behind. */
export const GROWTH = {
  army: [0, 6, 10, 14, 18], // soldiers kept, on top of CAMPAIGN.armySize: 14 → 20 → 24
  muster: [0, 3, 5, 6, 7], // soldiers in a fight, on top of CAMPAIGN.muster: 7 → 10 → 12
  foes: [0, 0.3, 0.45, 0.5, 0.58], // the host, so a bigger fight is about as hard as the smaller one was
};
export const growthStep = (chapter: number, row: number) => Math.max(0, (chapter - 1) * 2 - (row > GOAL.row ? 0 : 1));
const grown = (list: number[], n: number) => list[Math.min(n, list.length - 1)];
export const capsAt = (chapter: number, row: number) => {
  if (chapter === 4) return { army: 32, muster: 20 };
  const n = growthStep(chapter, row);
  return { army: CAMPAIGN.armySize + grown(GROWTH.army, n), muster: CAMPAIGN.muster + grown(GROWTH.muster, n) };
};
export const foeGrowth = (n: number) => 1 + grown(GROWTH.foes, n);
/** 출전: how many soldiers a field takes (open ground more, narrow less), on top of where the campaign stands */
/** 부대 칸: how many squads a muster this big may form (2 at 7–9, 3 at 10–12, 4 from 13). */
export const squadSlots = (muster: number) => muster >= 13 ? 4 : muster >= 10 ? 3 : 2;
export const musterFor = (f: Field, chapter = 1, row = -1) => capsAt(chapter, row).muster + (chapter === 4 ? 0 : FIELDS[f].muster ?? 0);
export const wavesFor = (n: number) => WAVES.base.map((b, i) => b + (n - 1) * WAVES.growth[i]); // fractional: rounded per field

/** The route map of a chapter: steps of places to pick from, left to right, then the general alone. */
export const ROUTE = {
  rows: 10, // 9 selectable steps and the general (원정 길이 0.321: five to six fights and the general a chapter; 0.315 had 8 rows, four fights)
  pace: 8, // the fighting steps a chapter's foes climb over: a longer route stretches the same climb over more steps, never past it
  lanes: 6,
  walkers: 5, // paths drawn across the grid; where they meet, the map joins, where they part, it branches
  restRows: [8], // ninth step: a camp before the general (campRow); villages come from the draw and the two-per-road guarantee
  campRow: 8,
  fightRows: [2, 4], // the third and fifth steps are always fights (now and then an elite): every road holds four fights before the general // the rest step before the general is a camp, not a village: the last chance to mend and drill, no hiring
  shopRow: 7, // eighth step: one of its places is sure to be a village or a peddler
  eliteFrom: 2, // elites can appear from the third step
  eliteShare: 0.24, // of the places from eliteFrom on (0.315: fewer open places on the shorter road; a road meets an elite about every two or three chapters)
  villageShare: 0.11, // a little more often: the last fixed village became a camp
  villageWares: 2, // gear a village's stall sells
  villageStock: 6, // recruits a village can spare; a village is a meaningful recovery stop (0.315: one sure village a road, so it holds more)
  eliteHunt: 2, // 정예 사냥: a map holds a road with this many elites where it can (the fork rule leaves a way round them)
  ambushShare: 0.16, // 매복 (0.321: more plain fights on the longer road, so a smaller share keeps about one map in two with one): of the plain fights off the fixed steps, this many hide as "?" on the map
  villagesPerRoad: 1, // every road to the general passes at least this many villages
  campShare: 0.06, eventShare: 0.25, // camps rarer elsewhere: one is now sure before the general // more recovery and story stops offset two fewer route stages
  eliteCrowd: 0.85, // an elite island: one tier higher, and this many of the dead (its difficulty is tuned by number)
  bossCrowd: 0.8, bossCrowdLater: 0.8, // 2장부터: fewer escorts, so the boss and its marked moves decide the fight
  bossCrowdRealm: { bandits: 0.7, pirates: 0.6, north: 0.35, south: 0.9, west: 0.4, white: 0.4, lion: 0.55, wolf: 0.55 } as Partial<Record<string, number>>, // the realms whose hosts are lighter or heavier than the rest // fewer escorts: the general, not a wall of lesser dead, is the climax
};

/** 진형: only the shape a group stands in when ordered somewhere; no effect on how hard anyone fights. Each soldier and hero keeps its own. */
export type Formation = 'base' | 'square' | 'wideSquare' | 'loose' | 'wedge' | 'wall';
export const FORMATIONS: Record<Formation, { name: string; icon: string }> = {
  base: { name: '자유', icon: '○' }, // no formation: each keeps where it stands in the group, drawn in close
  square: { name: '밀집 방진', icon: '▣' }, // a close square block: fighters at the front, shooters in the back ranks (every fight starts so)
  wideSquare: { name: '넓은 방진', icon: '⊞' }, // the same square with room between: a wide swing catches fewer
  wedge: { name: '돌파', icon: '▲' }, // a wedge, its point toward the foe
  wall: { name: '일자 대열', icon: '▬' }, // one long front, two ranks at most
  loose: { name: '산개', icon: '∴' }, // spread wide apart, every other row half a step over (no F key: the menu only)
};
export const FORMATION_LIST = Object.keys(FORMATIONS) as Formation[];
/** 진형 단축키 F1~F5, in this order (산개 has none). */
export const FORMATION_KEYS: Formation[] = ['base', 'square', 'wideSquare', 'wedge', 'wall'];
export const FORM = {
  gap: 0.78, rank: 0.78, // 방패벽: side by side, rank behind rank
  wideGap: 1.9, // 넓은 방진: side to side and rank to rank
  wedgeGap: 0.85, // 돌파: spacing in the wedge (a formation is a shape only: no numbers of its own)
  looseGap: 2.0, // 산개: this far apart side to side, a little less front to back
  freeReach: 3.3, // 자유: a group spread wider than this is drawn in to it
  freeGather: 0.42, // 자유: how close a gathered crowd stands (the spiral's step: about 0.75 between neighbours)
  squadGap: 1.6, // at the start of a fight: this much open ground between one squad's square and the next
};

/** 출신 평판: how each people thinks of the army, built up over a run. */
/** A village's hiring board: a row for each people, a few cells each, the people of the place offering most. */
export const HIRE = {
  cols: 6, // cells in a row
  // how many soldiers a village can spare, whatever the purse holds: a roll in this range,
  // shared out unevenly among the three peoples (a people may offer none, the village's own the most)
  stockMin: 5,
  stockMax: 8,
  open: 4, // cells from the left anyone may hire; the rest need 호의 with that people
  tierShare: { 1: [0.85, 0.15, 0], 2: [0.45, 0.45, 0.1] } as Record<number, number[]>, // a common cell's 1·2·3티어 share by chapter: 1장 mostly recruits, 2장 recruits and 2티어 alike, a 3티어 now and then
  veteranExtra: 40, // a 2티어 costs this much more
  eliteExtra: 90, // a 3티어 costs this much more than a recruit
  nobleMin: 0, nobleMax: 5, // 2장: the local ruling house's retainers, in a row of their own
  nobleCount: [0.35, 0.42, 0.13, 0.05, 0.04, 0.01], // zero is common, rare large retinues still possible
  foreignNobleChance: 0.15, // one additional retainer from another house
  nobleUp: 0.12, // a house's cell holds a 3티어 rarely
  nobleExtra: 100, // on top of a 2티어's price: about three times a recruit (2장; see nobleExtraAt)
  nobleExtraBy: [70, 100, 130, 130], // by chapter: 1장's house is cheaper, as it is weaker; 3장's dearer
};/** A house soldier's surcharge in this chapter. */
export const nobleExtraAt = (chapter: number) => HIRE.nobleExtraBy[Math.max(1, Math.min(HIRE.nobleExtraBy.length, chapter)) - 1];


/** 계약 용병단: a company hired for one fight, in with the second wave, steered by itself; three in ten down, half walk off. */
export const MERCS = { n: 6, ranged: 2, standing: 3, fee: 15, gold: 120, haggle: 70, haggleOdds: 0.6, breakAt: 0.3, rethink: 1.5, joinChance: 0.25 } as const;
export const NOBLE_COMPANY = { chance: 0.30, bulk: 5, bulkCost: 900, partial: 2, partialCost: 380 };

export const REP = {
  ranks: [0, 3], // 낯섦 · 호의
  names: ['낯섦', '호의'],
  hireOff: 10, // 호의: cheaper to hire
};

/** 중간 목표: one step of every chapter holds these three, one of each; whichever way is taken, one of them is fought. */
export type GoalKind = 'seal' | 'hunt' | 'hold';
export const GOALS: Record<GoalKind, { name: string; icon: string; note: string; reward: string }> = {
  seal: { name: '무덤 봉인', icon: '✚', note: '무덤 위에 서서 모두 봉인', reward: '유물 확률 +15%' },
  hunt: { name: '주술사 사냥', icon: '◎', note: '창병이 지키는 숨은 주술사 3명과 남은 적 모두 처치(건드리면 적이 몰려옴). 쓰러뜨린 주술사의 무덤에선 망자가 더 나오지 않음', reward: '금 +40' },
  hold: { name: '거점 사수', icon: '♜', note: '성당을 지켜라', reward: '금 +30, 경험치 보너스' },
};
export const GOAL_LIST = Object.keys(GOALS) as GoalKind[];
/** 오두막: the island's few homes. The dead turn aside to burn one near them; each still standing at a win pays. */
export const HUTS = {
  count: [2, 3], // how many an ordinary island has (an elite's too; not a goal island, not the general's)
  hp: 110, // on the first island, a little more further in
  pull: 4, // the dead go for a hut this close, when no one living is closer
  gold: 10, // for each hut standing at a win
  radius: 0.55, // its walls: bodies go round (the house drawn 1.65 long; more tips the title skirmish one way)
};

/** 1~3장 전장의 구조물 (0.240.0): a low stone wall (no way through, arrows fly over, cover behind it), a wooden watchtower
 *  (one ladder up, a few men on top: their shots reach further, arrows hit them less), a stream (slow and exposed to wade, its
 *  bridges not). A few on an ordinary field, for either side to use. */
/** 활과 칼을 바꿔 드는 병종 (숲 검활병, 참나무 가문): one bow slung for the blade, the same draw and sheathe. */
export const SWORD_BOWS: ReadonlySet<UnitKind> = new Set<UnitKind>(['swordbow', 'oakWarden', 'oakLongbow', 'oakMarksman']);
export const FEATURE = {
  wallChance: 0.75, towerChance: 0.6, streamChance: 0.5, // how often an ordinary field has each (at least one always)
  lowCover: 0.6, coverReach: 2.3, // arrows at a man this near a low wall, shot from across it, do this much
  towerCap: 3, towerCover: 0.7, towerPerch: 2, // men the top holds; arrows at them do this much; the foe's shooters up there from the start
  wade: 0.55, wadeMounted: 0.45, wadeHurt: 1.2, // pace in the stream (afoot, mounted); hits taken there
} as const;

/** 망루 수비 (0.246.1): the square at the foot of a tower the foe holds — how far out in front of it, how far apart, how close one
 *  of the army must come to the tower to be met, and how far from its place a man of it goes to meet him. */
export const TOWER_WATCH = { front: 1.8, gap: 0.95, reach: 6, leash: 5 };
export const GOAL = {
  row: 6, // the seventh step: the chapter's special objective after the early village
  chestGold: 10, // 보물 약탈 (해적단의 봉인 임무): each chest taken
  sealTime: 6, // seconds an ally must stand on a grave with no foe close to seal it
  sealReach: 1.8, sealGuard: 2.5, // a little more forgiving to occupy; nearby enemies still contest it
  sealEvery: 9, // every few seconds the dead come out of every grave still open, for as long as any stands open
  sealEveryLater: 7, // from 2장
  sealFirst: 2, sealBatch: 1, // the first group at each grave, then how many each grave sends each time
  sealClearTime: 1.5, // 포로 구출·보물 약탈: 섬 병력이 다 쓰러지면 남은 철창·상자가 이 몇 초 안에 저절로 열림
  sealSurge: 2, sealSurgeDelay: 2, // 하나를 풀 때 남은 곳마다 되찾으러 오는 무리(+아군 수의 6분의 1), 몇 초 뒤
  sealSpentSlow: 2, // once the island's own host is all out, the open graves (one at a time, in turn) send their dead this many times less often
  sealHold: 3.2, // an ally this close to an open grave holds it: nothing rises there
  crowd: { seal: 1.0, hunt: 0.8, hold: 1.1 } as Record<GoalKind, number>, // objective islands stay near ordinary battle density
  huntHome: 6, // a hidden shaman stays by its grave unless an ally comes this close
  huntPower: 1.2, // the hunted shamans' strength over the dead of their tier
  huntAt: 0.75, // where a hunted shaman waits, of the way from the camp to its grave (1: at the grave)
  huntSilence: true, // a hunted shaman down: its grave sends no more of the dead
  shrineHp: 600, // the chapel's health on the first island, a little more further in
  shrineToward: -0.25, shrineStakes: 2.6, // 봉화·예배당: behind the camp, away from the graves (negative: the far side); its palisade this far out
  shrineGraveGap: 10, // and never closer than this to any grave the enemy climbs out of
  shrineReach: 1.5, // how close the dead must come to strike the chapel
  shrineRadius: 0.62, // the chapel's walls: bodies go round it, never through
  shrineGuard: 2.2, // the dead turn on an ally this close instead of the chapel
  huntEscort: 1, // spears guarding each hunted shaman, so riders alone cannot run them down
  huntGold: 40, holdGold: 30, holdXp: 25, sealRelic: 0.15,
};

/** 전투 유형: how an ordinary fight is set out, beyond the plain three waves from the far graves. */
export type BattleMode = 'breach' | 'height' | 'ring' | 'escort';
/** 적 전술: how often the foe fights with a plan, and how hard each plan bites. */
export const TACTICS = {
  from: 4, twoFrom: 7, none: 0.35, two: 0.2, // from which island; from which two at once; chance of none; chance of a second
  pincerGap: 8, // 협공: seconds between the two waves of a pair (3 let a second full wave land before the first was even met)
  cleaveShare: 0.3, cleaveReach: 1.1, cleaveMax: 3, cleaveDmg: 0.6, // 휩쓸기: share of a wave's fighters, how far beside the target, how many, how hard
  raidShare: 0.25, raidSpeed: 1.25, // 기습: share of a wave's fighters, how much faster they run
};

/** 유지 명령 따라와: how far from the hero its followers stand at most, how near a foe must be to be fought, how far they may stray for it. */
export const STANCE = { followSpread: 2.6, followFight: 2.5, followLeash: 4,
  anchorSpread: 2.2, anchorLeash: 7, selfGuard: 4, backRest: 1.6,
  // 진형 위임: how near a foe must come for a man to leave his place for it, how often the squad looks again, how far ahead of
  // what it keeps it draws up, how far short of the foe it stops (shooters: 0.7 of their reach, at most lineStandoffMax), how far the foe must shift to send it again
  lineBreak: 3.5, lineRethink: 2, lineFront: 1.5, lineCloseIn: 1, lineStandoffMax: 4.5, lineResend: 1.5,
  noWayFor: 4, lineRejoin: 4.5, // 진형 위임: a man this far from where his squad stands has been away on the player's errand: the ranks re-form with him
  bannerSpread: 1, bannerLeash: 2.8 }; // 4장, the captain down: stand within bannerSpread of the banner, fight only what comes within bannerLeash of it // 위임: how long a foe no way leads to is left be before it is tried again // a tight leash loses: men standing idle while the foe picks at them from just outside it // 부대 AI in a fight with something to keep: stands within anchorSpread of it, goes for a foe within anchorLeash of it, or within selfGuard of itself

export const MODES: Record<BattleMode, { name: string; icon: string; note: string; crowd: number }> = {
  breach: { name: '진지 돌파', icon: '⚑', note: '적이 진을 치고 기다린다. 깃발을 빼앗거나 모두 쓰러뜨려라', crowd: 0.9 },
  height: { name: '고지 사수', icon: '▲', note: '고지에서 시작. 비탈길로 올라오는 적을 모두 쓰러뜨려라', crowd: 1 }, // the hill is its own help: no more foes than a plain fight
  ring: { name: '포위망', icon: '✦', note: '섬 한가운데서 시작. 사방에서 적이 온다', crowd: 1.1 },
  escort: { name: '호송', icon: '⛟', note: '보급 수레를 끝까지 지켜 보내라', crowd: 1.1 },
};
export const MODE_LIST = Object.keys(MODES) as BattleMode[];
/** 세력 고유 전투 (0.246.0): the realm's own fight, one or two on its chapter's map, all in one row (no road meets two). */
export type SigKind = 'purge' | 'loot' | 'cannon';
export const SIG_OF: Partial<Record<Realm, SigKind>> = { dead: 'purge', bandits: 'loot', pirates: 'cannon' };
export const MODE = {
  from: 1, // ordinary fights from this step on may be one of the kinds above
  share: 0.5, // ...this often
  flagTime: 6, flagReach: 1.6, flagGuard: 2.6, // 진지 돌파: seconds an ally stands at the banner with no defender close to take it
  sortieReach: 15, sortieFar: 6, sortieTime: 9, screenReach: 3,
  holdReach: 6, // 진지 돌파: a defender keeps its post until one of the living comes this close
  cartHp: 520, // 호송: the cart's health on the first island, a little more further in
  cartSpeed: 0.6, // ...how fast it rolls (a soldier walks about 2)
  cartNear: 3, // ...it rolls only with one of the living this close
  cartBlock: 2.4, // ...and stops while one of the foe stands this close (past shrineReach 1.5 and the crowd round it: one striking the cart always stops it)
  cartRadius: 0.5, // ...and it is solid: bodies go round it, never through
  escortSpan: 0.9, // ...after the first, each wave rises once the cart has rolled its share of this much of the road (3 waves: at 30% and 60%)
  guardRing: 2.2, bowRing: 1.25, guardGap: 1.35, ringStep: 0.8, stakeGap: 1.3, stakeMax: 5.4, stakeRing: 3.3, stakeRadius: 0.45, gatePost: 0.68, postRadius: 0.2, laneClear: 0.6, // 진지 돌파: palisade sections this far out from the banner, each this solid
  crateRing: 3.05, crateRadius: 0.3, // ...and stores piled about it
};

/** Elite islands each have a character: who rises there, and a captain who leads them (a tier 3 of that kind, much tougher). */
export type EliteKind = 'shieldwall' | 'archers' | 'riders' | 'ritual' | 'raidWall' | 'berserks' | 'skirmish' | 'housecarls'
  | 'sandRiders' | 'javelinStorm' | 'bladeBand' | 'lordGuard' | 'ironWall' | 'boltLine' | 'maceBand' | 'marshalGuard' | 'whitePikeSquare' | 'whiteHalberdCompany' | 'whiteBoltGuard' | 'whiteCaptainGuard'
  | 'lionKnightCharge' | 'lionShieldLine' | 'lionLongbowLine' | 'lionCommanderGuard'
  | 'wolfHorseArchers' | 'wolfLancerCharge' | 'wolfSaberBand' | 'wolfKhanGuard'
  | 'banditAmbush' | 'banditKnives' | 'banditShields' | 'banditRavens'
  | 'pirateBoarding' | 'pirateCrew' | 'pirateVolley' | 'pirateCaptains';
/** 정예 종류별 병력 배수 (ROUTE.eliteCrowd 위에 곱한다): 방패·철퇴·친위대처럼 등급이 오르면 뚫기 힘든 무리는 적게,
 *  활·쇠뇌처럼 쉽게 무너지는 무리는 조금 많이. 시뮬로 같은 단계 일반 전투보다 확실히 어렵되 이길 수 있게 맞춘 값. */
export const ELITE_CROWD: Partial<Record<EliteKind, number>> = {
  shieldwall: 0.8, riders: 0.85, archers: 1.1, ritual: 1,
  raidWall: 0.5, berserks: 0.5, skirmish: 0.75, housecarls: 0.7,
  sandRiders: 0.7, javelinStorm: 0.75, bladeBand: 0.7, lordGuard: 0.75,
  ironWall: 0.75, boltLine: 0.85, maceBand: 0.65, marshalGuard: 0.55,
  whitePikeSquare: 0.9, whiteHalberdCompany: 0.75, whiteBoltGuard: 1, whiteCaptainGuard: 0.8,
  lionKnightCharge: 0.85, lionShieldLine: 1, lionLongbowLine: 1, lionCommanderGuard: 1,
  wolfHorseArchers: 0.75, wolfLancerCharge: 0.85, wolfSaberBand: 0.85, wolfKhanGuard: 0.9,
  banditAmbush: 1.05, banditKnives: 0.85, banditShields: 0.8, banditRavens: 0.9,
  pirateBoarding: 0.8, pirateCrew: 0.85, pirateVolley: 1, pirateCaptains: 0.85,
};
export const ELITES: Record<EliteKind, { name: string; note: string; mix: Partial<Record<UnitKind, number>>; captain: UnitKind }> = {
  shieldwall: { name: '방패 대열', note: '방패·창 밀집. 도끼 추천', captain: 'shieldSkel',
    mix: { shieldSkel: 0.35, spearSkel: 0.25, armoredSkel: 0.15 } },
  archers: { name: '활잡이 무리', note: '궁수 망자 다수. 고지·방패 추천', captain: 'archerSkel',
    mix: { archerSkel: 0.4, shieldSkel: 0.2, charger: 0.1 } },
  riders: { name: '돌격대', note: '돌격 망자 다수. 창병 추천', captain: 'charger',
    mix: { charger: 0.5, armoredSkel: 0.15, spearSkel: 0.05 } },
  ritual: { name: '망자의 의식', note: '주술사 우선 처치', captain: 'shaman',
    mix: { shaman: 0.3, shieldSkel: 0.2, armoredSkel: 0.1 } },
  // 검은까마귀 도적단
  banditAmbush: { name: '숲길 매복', note: '궁수 다수. 방패·기병 추천', captain: 'banditArcher',
    mix: { banditArcher: 0.4, banditKnife: 0.2, banditShield: 0.1 } },
  banditKnives: { name: '칼잡이 무리', note: '단검·암살자 돌진. 방패·창 대열 추천', captain: 'banditAssassin',
    mix: { banditKnife: 0.35, banditAssassin: 0.2, banditRaider: 0.15 } },
  banditShields: { name: '산채 방패벽', note: '방패·도끼 밀집. 활·도끼 추천', captain: 'banditShield',
    mix: { banditShield: 0.4, banditRaider: 0.2, banditArcher: 0.1 } },
  banditRavens: { name: '까마귀 친위대', note: '까마귀 기수 우선 처치', captain: 'banditBanner',
    mix: { banditBanner: 0.12, banditShield: 0.25, banditAssassin: 0.15 } },
  // 붉은돛 해적단
  pirateBoarding: { name: '도선 돌격대', note: '방패 돌격. 창·방패 추천', captain: 'pirateShield',
    mix: { pirateShield: 0.4, pirateCutlass: 0.2, pirateDeckhand: 0.1 } },
  pirateCrew: { name: '커틀러스 선원', note: '검객 돌격. 창병 추천', captain: 'pirateCutlass',
    mix: { pirateCutlass: 0.4, pirateTwins: 0.1, pirateDeckhand: 0.15 } },
  pirateVolley: { name: '작살·석궁 갑판', note: '작살·석궁 다수. 방패·기병 추천', captain: 'pirateHarpoon',
    mix: { pirateHarpoon: 0.3, pirateCrossbow: 0.2, pirateShield: 0.15 } },
  pirateCaptains: { name: '해적왕 친위대', note: '북잡이 우선 처치', captain: 'pirateDrummer',
    mix: { pirateDrummer: 0.12, pirateShield: 0.2, pirateTwins: 0.15 } },
  // 북방
  raidWall: { name: '방패벽 선단', note: '방패·창 밀집. 도끼 추천', captain: 'huscarl',
    mix: { shieldRaider: 0.35, spearRaider: 0.25, huscarl: 0.1 } },
  berserks: { name: '광전사 무리', note: '광전사 돌진. 창·방패 추천', captain: 'berserkRaider',
    mix: { berserkRaider: 0.4, raider: 0.15, javelinRaider: 0.1 } },
  skirmish: { name: '투창 선단', note: '투창·활 다수. 방패·기병 추천', captain: 'javelinRaider',
    mix: { javelinRaider: 0.35, bowRaider: 0.25, shieldRaider: 0.1 } },
  housecarls: { name: '족장 친위대', note: '뿔나팔수 우선 처치', captain: 'hornblower',
    mix: { huscarl: 0.3, hornblower: 0.12, shieldRaider: 0.15 } },
  // 남방
  sandRiders: { name: '기마 약탈대', note: '기병 다수, 원거리를 노림. 창병 추천', captain: 'horseScout',
    mix: { horseScout: 0.45, javScout: 0.15, scimitar: 0.1 } },
  javelinStorm: { name: '투창 선단', note: '던지고 물러나는 투창수. 기병·방패 추천', captain: 'javScout',
    mix: { javScout: 0.45, scimitar: 0.15, sandGuard: 0.05 } },
  bladeBand: { name: '곡도 무리', note: '옆·뒤를 노리는 곡도병. 진형을 좁게, 창 추천', captain: 'scimitar',
    mix: { scimitar: 0.45, javScout: 0.15, horseScout: 0.05 } },
  lordGuard: { name: '군주 친위대', note: '전고수 우선 처치', captain: 'warDrummer',
    mix: { sandGuard: 0.3, warDrummer: 0.12, scimitar: 0.15 } },
  whitePikeSquare: { name: '백십자 장창 방진', note: '정면 돌파에 강함. 원거리와 측면 공략', captain: 'whitePike', mix: { whiteSpear: .52, whiteAxe: .12, whiteXbow: .1 } },
  whiteHalberdCompany: { name: '미늘창 중대', note: '밀집 방패에 강함. 산개 및 원거리 추천', captain: 'whiteHalberd', mix: { whiteAxe: .42, whiteSpear: .15, whiteGreatsword: .08 } },
  whiteBoltGuard: { name: '고개의 쇠뇌대', note: '장창 엄호를 우회해 쇠뇌대 격파', captain: 'whiteXbow', mix: { whiteXbow: .38, whiteSpear: .28 } },
  whiteCaptainGuard: { name: '총대장 친위 중대', note: '기수 우선 제거', captain: 'whiteBanner', mix: { whiteGreatsword: .18, whiteBanner: .12, whiteSpear: .29 } },
  // 황금사자
  lionKnightCharge: { name: '기사단 돌격대', note: '기병 다수, 원거리를 노림. 창병 밀집 추천', captain: 'lionKnight', mix: { lionSquire: .45, lionSword: .12, lionBow: .08 } },
  lionShieldLine: { name: '검방 전열', note: '방패 보병 밀집. 도끼·석궁 추천', captain: 'lionManAtArms', mix: { lionSword: .45, lionMilitia: .15, lionBow: .1 } },
  lionLongbowLine: { name: '장궁 일제사격대', note: '장궁병 다수. 기병·방패로 흩기', captain: 'lionLongbow', mix: { lionBow: .4, lionSword: .25 } },
  wolfHorseArchers: { name: '궁기병 무리', note: '돌며 쏘는 궁기병 다수. 기병·창병으로 몰아붙이기', captain: 'wolfVetHorseBow', mix: { wolfHorseBow: .4, wolfLightHorse: .12, wolfSaber: .1 } },
  wolfLancerCharge: { name: '창기병 돌격대', note: '기병 다수, 원거리를 노림. 창병 밀집 추천', captain: 'wolfLancer', mix: { wolfLightHorse: .45, wolfHorseBow: .1, wolfLasso: .06 } },
  wolfSaberBand: { name: '곡도 약탈대', note: '옆·뒤를 노리는 곡도병. 방패·창으로 대열 유지', captain: 'wolfHorseSword', mix: { wolfSaber: .45, wolfLasso: .08, wolfHorseBow: .1 } },
  wolfKhanGuard: { name: '칸의 친위대', note: '기수 우선 처치', captain: 'wolfBanner', mix: { wolfLightHorse: .2, wolfHorseBow: .2, wolfBanner: .12 } },
  lionCommanderGuard: { name: '기사단장 친위대', note: '기수 우선 처치', captain: 'lionBanner', mix: { lionSword: .25, lionSquire: .15, lionBanner: .12 } },
  // 서방
  ironWall: { name: '철벽 방진', note: '붙어 선 방패병. 도끼·망치 추천', captain: 'ironShield',
    mix: { ironShield: 0.45, ironLevy: 0.15, ironXbow: 0.1 } },
  boltLine: { name: '석궁 대열', note: '모여 쏘는 석궁. 방패·기병으로 흩기', captain: 'ironXbow',
    mix: { ironXbow: 0.45, ironShield: 0.2 } },
  maceBand: { name: '철퇴 돌격대', note: '맞으면 경직. 원거리로 깎기', captain: 'maceman',
    mix: { maceman: 0.4, executioner: 0.08, ironShield: 0.1 } },
  marshalGuard: { name: '원수 친위대', note: '군기수 우선 처치', captain: 'standardBearer',
    mix: { executioner: 0.2, standardBearer: 0.12, ironShield: 0.2 } },
};
/** Which elites each realm sends. */
export const REALM_ELITES: Record<Realm, EliteKind[]> = { dead: ['shieldwall', 'archers', 'riders', 'ritual'], bandits: ['banditAmbush', 'banditKnives', 'banditShields', 'banditRavens'], pirates: ['pirateBoarding', 'pirateCrew', 'pirateVolley', 'pirateCaptains'], north: ['raidWall', 'berserks', 'skirmish', 'housecarls'],
  south: ['sandRiders', 'javelinStorm', 'bladeBand', 'lordGuard'], west: ['ironWall', 'boltLine', 'maceBand', 'marshalGuard'], white: ['whitePikeSquare','whiteHalberdCompany','whiteBoltGuard','whiteCaptainGuard'],
  lion: ['lionKnightCharge', 'lionShieldLine', 'lionLongbowLine', 'lionCommanderGuard'], wolf: ['wolfHorseArchers', 'wolfLancerCharge', 'wolfSaberBand', 'wolfKhanGuard'] };
export const ELITE_LIST = REALM_ELITES.dead;
export const CAPTAIN = { power: 2 }; // health and damage, on top of tier 3

/** Quiet places on the route: a camp (pick one of two) and chance meetings (one of a few, two choices each). */
export const CAMP = { drillXp: 25, forageGold: 50, healChance: 0.3 };

/** 특전: earned by clearing chapter 1 in an earlier run (one use each time it is earned). At the next start three of them,
 *  drawn at random, are offered and one is taken. None asks anything back; each is about as big as 포로 징집. */
export type RunPerk = 'prisoners' | 'renown' | 'command' | 'drill' | 'veterans' | 'homeland' | 'medics' | 'plunder' | 'smith' | 'dealer' | 'mapmaker';
export const RUN_PERKS: Record<RunPerk, { name: string; icon: string; note: string; ready: boolean; art?: string }> = {
  prisoners: { name: '포로 징집', icon: '⛓', ready: true, art: 'perks/prisoners.webp',
    note: '전투에 이기면 쓰러뜨린 적 1명이 낮은 확률로 대기 병사로 합류' },
  renown: { name: '명성 높은 용병단', icon: '⚜', ready: true, art: 'perks/renown.webp',
    note: '시작 장수를 공용 장수 3명 중에서 선택\n여관에 장수가 머물 확률 증가 · 장수 고용비 -20%' },
  command: { name: '숙련된 지휘관', icon: '✪', ready: true, art: 'perks/command.webp',
    note: '장수 공훈이 50% 빨리 쌓임' },
  drill: { name: '노련한 교관단', icon: '⚔', ready: true, art: 'perks/drill.webp',
    note: '병사가 얻는 경험치 +18%\n(승급·숙련이 약 15% 빨라짐)' },
  veterans: { name: '노장의 경험', icon: '⛨', ready: true, art: 'perks/veterans.webp',
    note: '원정 시작 시 1티어 병사 2명이 2티어로 승급\n새 장을 시작할 때마다 1명 더 승급' },
  homeland: { name: '고향의 지원', icon: '⌂', ready: true, art: 'perks/homeland.webp',
    note: '마을 고용판의 출신마다 병사 +1명' },
  medics: { name: '야전 의무대', icon: '✚', ready: true, art: 'perks/medics.webp',
    note: '야영지 부상 회복 확률 30% → 50%\n부상병이 다시 쓰러져도 15% 확률로 살아남음' },
  plunder: { name: '전리품 사냥꾼', icon: '¤', ready: true, art: 'perks/plunder.webp',
    note: '적 처치 금 4 → 5' },
  smith: { name: '대장장이 동행', icon: '⚒', ready: true, art: 'perks/smith.webp',
    note: '마을 장비 진열 2 → 3개\n원정 시작 시 일반 장비 1개' },
  dealer: { name: '전쟁 상인 연줄', icon: '♜', ready: true, art: 'perks/dealer.webp',
    note: '정예 전리품 선택지 3 → 4개\n행상인 유물 진열 +1 · 유물 값 -15%' },
  mapmaker: { name: '지도 제작자', icon: '✎', ready: true, art: 'perks/mapmaker.webp',
    note: '지도에서 사건·야영·마을 칸의 내용을 미리 확인\n마을의 여관 장수와 장비도 미리 보임\n두 줄 앞 전투 칸의 적 구성까지 보임' },
};
/** What each 특전 changes, in one place. */
export const PERK_FX = {
  renownChoices: 3, renownOffer: [0.25, 0.6, 0.15],
  commandMerit: 1.5,
  drillXp: 1.18,
  veterans: 2,
  homeland: 1,
  medicsHeal: 0.5, medicsSurvive: 0.15,
  plunderGold: 5,
  smithWares: 3,
  dealerSpoils: 1, dealerWares: 1, dealerPrice: 0.85,
  renownHire: 0.8, veteransChapter: 1, scoutRows: 2,
  offered: 3, // how many 특전 are drawn for the pick
};
export const RUN_PERK_LIST = Object.keys(RUN_PERKS) as RunPerk[];
/** 포로 징집: the chance a felled foe of the scouted host joins after the fight, and how many may go out / be kept, by chapter. */
export const PRISONER = { // 포로 징집 (0.312.0): a foe taken after a won fight joins as a soldier
  chance: 0.02, // each foe felled in a won fight: about two fights in five with a full field
  perBattle: 1, // one taken a fight at most
};
export type EventId = 'armory' | 'refugees' | 'chapel' | 'merchant' | 'ruins'
  | 'wreck' | 'burnt' | 'captive' | 'ice' | 'whalers' | 'abbey' | 'storm' | 'trader' | 'whitePass' | 'whiteDeserters' | 'greyKnights' | 'whiteSmith'
  | 'lionManor' | 'lionLevy' | 'lionKnights' | 'wolfNomads' | 'wolfCaravan' | 'wolfHorses'
  | 'nobleCompany' | 'siegePrep' | 'royalSpy' // 4장's own (set on its road, never drawn)
  | 'mercs' | 'sellswords' | 'fieldHospital' | 'duel' | 'gamble' | 'oldMap' | 'spring' | 'hunt' | 'deserter' | 'smith' | 'oldField'
  | 'brokenCart' | 'storyteller' | 'plague' | 'instructor' | 'ambush' // 공통 (그림이 들어오면 길에 나옴)
  | 'tomb' | 'lantern' | 'watchman' | 'runestone' | 'oasis' | 'sandstorm' | 'slavers' | 'ironMine' | 'taxman' | 'boltNest'
  | 'crowToll' | 'crowCache' | 'crowTurncoat' | 'galleyRowers' | 'smugglers' | 'tideChest' | 'oakRangers' | 'beaconKeepers'; // 1장 도적단·해적단 전용
/** head and line: the caption over the scene and its one bold line. */
export const EVENTS: Record<EventId, { name: string; text: string; options: [string, string] | [string, string, string]; head?: string; line?: string }> = {
  nobleCompany: { name: '몰락한 가문의 병사들', head: '떠돌이 정예병', line: '섬길 주군을 잃은 종사들이 새 일자리를 찾는다', text: '함께 싸워 온 병사들이 용병단에 합류하려 한다.',
    options: [`전원 영입: 금 ${NOBLE_COMPANY.bulkCost} · 귀족병종 ${NOBLE_COMPANY.bulk}명`, `일부 영입: 금 ${NOBLE_COMPANY.partialCost} · 귀족병종 ${NOBLE_COMPANY.partial}명`, '거절: 비용 없음'] },
  armory: { name: '버려진 무기고', text: '녹슨 무기 더미',
    options: ['챙기기: 병사 1명 즉시 승급', '팔기: 금 +45'] },
  refugees: { name: '피난민 무리', text: '싸울 사람을 찾는 무리',
    options: ['금 30: 1티어 병사 영입', '식량 나눔: 병사 경험치 +10'] },
  chapel: { name: '무너진 예배당', text: '헌금함이 남은 폐허',
    options: ['기도: 장수 출전 기록 +2', '털기: 금 +70'] },
  // the two below deal in relics: their options are written on the spot from the wares (main.ts)
  merchant: { name: '떠돌이 행상인', text: '유물 상점', options: ['', ''] },
  ruins: { name: '버려진 진지', text: '남은 유물 1개', options: ['', '팔기: 금 +50'] },
  whitePass: { name: '무너진 고갯길', head: '산간 교역로', line: '낙석이 옛길을 막고 있다', text: '짐을 들고 산길을 넘거나 돌아갈 수 있다', options: ['강행: 병사 경험치 +25 · 부상 위험', '우회: 금 +20'] },
  greyKnights: { name: '무너진 탑의 종사들', head: '회색 탑 가문의 종사', line: '무너진 회색 탑에서 살아 나온 종사들이 해안 동굴에 모였다', text: '백작을 잃고도 문장은 버리지 않았다', options: ['영입: 금 45 · 회색 탑 종사 1명', '식량 나눔: 병사 경험치 +12'] },
  whiteDeserters: { name: '고개의 패잔병', head: '은고개 가문의 종사', line: '빼앗긴 성에서 탈출한 종사들이 길가에 모였다', text: '그들은 먹을거리와 일자리를 구한다', options: ['영입: 금 50 · 은고개 종사 1명', '식량 나눔: 병사 경험치 +15'] },
  whiteSmith: { name: '고개의 대장간', head: '산간 대장간', line: '대장장이가 부서진 장비를 살핀다', text: '남은 강철을 손질해 병사들의 훈련을 도울 수 있다', options: ['장비 정비: 병사 1명 승급 가능', '고철 판매: 금 +45'] },
  lionManor: { name: '버려진 기사 영지', head: '왕령의 빈 영주관', line: '왕가에 땅을 빼앗긴 기사의 집이 비어 있다', text: '무너진 지붕 아래 쓸 만한 것이 남았을지 모른다', options: ['뒤지기: 유물 1개 · 병사 1명 부상', '마구간에서 쉬기: 부상자 회복'] },
  lionLevy: { name: '징발당한 농민들', head: '왕실 징발관', line: '기사들이 마을 장정을 묶어 끌고 간다', text: '징발관의 호위는 많지 않다', options: ['구출: 1티어 병사 2명 영입 · 병사 1명 부상', '식량 나눔: 병사 경험치 +15'] },
  lionKnights: { name: '몰락한 기사', head: '잿빛 장원 가문의 기사', line: '문장을 긁어 지운 기사들이 돌다리에 모였다', text: '말도 땅도 잃었지만 폴액스는 남았다', options: ['영입: 금 50 · 잿빛 장원 종사 1명', '식량 나눔: 병사 경험치 +15'] },
  wolfNomads: { name: '떠돌이 유목민', head: '흰매 부족의 기수', line: '칸에게 등을 돌린 흰매 부족이 천막을 걷고 있다', text: '쫓기는 신세지만 활과 말은 남았다', options: ['영입: 금 50 · 흰매 종사 1명', '말젖술 나눔: 병사 경험치 +15'] },
  wolfCaravan: { name: '습격당한 대상단', head: '불탄 대상단', line: '칸국 기병이 휩쓸고 간 수레 사이에 상인들이 숨어 있다', text: '살아남은 상인이 남은 짐을 내민다', options: ['호위해 주기: 금 +60 · 병사 1명 부상', '남은 짐 챙기기: 유물 1개'] },
  wolfHorses: { name: '초원의 야생마', head: '야생마 무리', line: '주인 없는 말 떼가 물가에 모였다', text: '길들이면 쓸모가 있겠지만 발길질이 거칠다', options: ['길들이기: 병사 경험치 +25 · 부상 위험', '몰아다 팔기: 금 +40'] },
  // 4장: on its road only
  siegePrep: { name: '공성 준비', head: '연합군 공병대', line: '공병들이 성벽 공략에 쓸 장비를 손본다', text: '성벽 공성전 전에 한 가지만 준비할 시간이 있다',
    options: ['충차 보강: 공성전 충차 승무원 +1 · 성문 수리 절반', '망루 정찰: 공성전 망루 큰 쇠뇌 사격 간격 +60%'] },
  royalSpy: { name: '왕궁 밀정', head: '왕궁의 밀정', line: '왕궁 시종 하나가 몰래 연합군 진영을 찾았다', text: '금을 주면 왕궁 안의 사정을 알려 주겠다고 한다',
    options: ['고용: 금 60 · 보스전 정보 확보 (5노드 공개 시 적용)', '돌려보내기: 병사 경험치 +15'] },
  // 북방
  wreck: { name: '난파선', head: '자갈 해변의 난파선', line: '부서진 배에 짐이 남았다', text: '뒤지려면 차가운 물에 들어가야 한다',
    options: ['뒤지기: 금 +80 · 병사 1명 부상', '겉만 챙기기: 금 +35'] },
  burnt: { name: '불탄 어촌', head: '불탄 어촌', line: '연기 속에 생존자가 모였다', text: '싸울 수 있는 자도 몇 있다',
    options: ['거두기: 금 30 · 1티어 병사 2명', '식량 나눔: 병사 경험치 +15'] },
  captive: { name: '사로잡은 침략자', head: '포로', line: '묶인 침략자가 무릎을 꿇었다', text: '몸값을 낼 자가 있다고 한다',
    options: ['몸값 받기: 금 +70', '풀어주기: 장수 출전 기록 +2'] },
  ice: { name: '얼어붙은 호수', head: '얼어붙은 호수', line: '얇은 얼음 위로 판자 길', text: '건너면 빠르나 얼음이 운다',
    options: ['건너기: 병사 경험치 +25 · 부상 위험', '둘러가기: 금 +20'] },
  whalers: { name: '고래잡이', head: '고래잡이 무리', line: '작살 든 사내들이 일을 찾는다', text: '바다에 익은 손이다',
    options: ['고용: 금 40 · 해안 병사 1명, 바로 승급', '기름 사들여 팔기: 금 +55'] },
  abbey: { name: '약탈당한 수도원', head: '바닷가 수도원', line: '문이 부서지고 다친 이들이 누웠다', text: '수도사 하나가 홀로 돌본다',
    options: ['돕기: 부상자 회복 · 장수 출전 기록 +1', '남은 것 챙기기: 유물 1개'] },
  storm: { name: '눈보라', head: '눈보라', line: '바위굴에 몸을 피했다', text: '밤새 그칠 기미가 없다',
    options: ['쉬기: 부상자 회복', '강행군: 금 +40 · 병사 1명 부상'] },
  trader: { name: '안개 속 상인선', head: '안개 속 상인선', line: '모피와 호박을 실은 배', text: '먼 나라 상인이 값을 부른다',
    options: ['호박 사기: 금 60 · 유물 1개', '모피 팔기: 금 +40'] },
  // 새 이벤트 25종 (이야기 방식; public/assets/ui/ev-<id>.webp 그림이 있을 때만 길에 나온다)
  mercs: { name: '떠돌이 용병단', head: '떠돌이 용병단', line: '값만 맞으면 누구 편에도 서는 자들', text: '우두머리가 손가락 세 개를 펴 보인다',
    options: ['고용: 금 80 · 3티어 병사 1명', '거절: 병사 경험치 +5'] },
  sellswords: { name: '계약 용병단', head: '계약 용병단', line: '금만 맞으면 두 번째 물결 때 달려가 주지', text: '흉터투성이 대장이 다음 싸움에 쓸 칼을 판다',
    options: [`계약: 금 ${MERCS.gold} · 다음 전투 용병 ${MERCS.n}명`, `흥정: 금 ${MERCS.haggle}`, '보낸다'] },
  fieldHospital: { name: '야전 치료소', head: '길가의 야전 치료소', line: '약초 냄새 나는 천막에 의원이 있다', text: '돈을 내면 모두 돌봐 주겠단다',
    options: ['치료: 금 40 · 부상자 전원 회복', '약초만 얻기: 부상자 1명 회복'] },
  duel: { name: '결투 신청', head: '적의 용사', line: '적 용사가 홀로 나와 칼끝을 겨눈다', text: '이기면 그가 가진 것을, 지면 이름을 잃는다',
    options: ['결투: 장수 1명이 1대1로 싸움 · 승리 시 유물과 금, 패배 시 장수 부상', '무시: 병사 경험치 +5'] },
  gamble: { name: '도박판', head: '길가의 도박판', line: '주사위 굴러가는 소리', text: '판돈만 걸면 누구든 앉을 수 있다',
    options: ['판돈 걸기: 금 50 · 반반 확률로 두 배 또는 전부 잃음', '구경: 병사 경험치 +5'] },
  oldMap: { name: '낡은 지도', head: '버려진 짐', line: '빛바랜 지도에 붉은 표시가 남았다', text: '이 근방 길이 적혀 있다',
    options: ['읽기: 앞길의 랜덤 이벤트 정체 공개', '팔기: 금 +30'] },
  spring: { name: '맑은 샘', head: '바위틈의 샘', line: '차갑고 맑은 물이 솟는다', text: '병사들이 앞다퉈 물통을 채운다',
    options: ['쉬어 가기: 다음 전투 병사 체력 +10%', '물 팔기: 금 +25'] },
  hunt: { name: '사냥터', head: '사슴이 뛰노는 숲', line: '짐승 발자국이 잔뜩 찍혀 있다', text: '사냥은 좋은 훈련이지만 다칠 수도 있다',
    options: ['사냥: 병사 경험치 +15 · 부상 위험', '고기 팔기: 금 +35'] },
  deserter: { name: '탈영병', head: '숨어 있던 탈영병', line: '군복을 벗어 던진 병사가 떨고 있다', text: '받아 주면 싸우겠다고 한다',
    options: ['받아주기: 1티어 병사 1명 · 도둑질 위험', '돌려보내기: 장수 출전 기록 +1'] },
  smith: { name: '떠돌이 대장장이', head: '떠돌이 대장장이', line: '수레에 모루를 싣고 다니는 장인', text: '쓸 만한 물건을 몇 개 만들어 두었다',
    options: ['사기: 금 40 · 장비 1개', '고철 팔기: 금 +30'] },
  oldField: { name: '옛 전장', head: '잊힌 전장', line: '녹슨 칼과 뼈가 풀숲에 흩어져 있다', text: '쓸 만한 것이 묻혀 있을지 모른다',
    options: ['뒤지기: 유물 1개 · 부상 위험', '묻어주기: 병사 경험치 +15'] },
  brokenCart: { name: '부서진 짐수레', head: '길 막은 짐수레', line: '바퀴 빠진 수레 옆에서 상인이 한숨을 쉰다', text: '고쳐 주면 사례하겠단다',
    options: ['고쳐 주기: 금 +40 · 병사 1명 부상', '지나치기: 병사 경험치 +5'] },
  storyteller: { name: '이야기꾼', head: '선술집 이야기꾼', line: '이 땅의 우두머리 이야기를 안다는 노인', text: '술 한 잔이면 무엇이든 말해 준다',
    options: ['이야기 듣기: 금 10 · 이번 장 보스의 기술 공개', '술만 마시기: 병사 경험치 +10'] },
  plague: { name: '역병 도는 마을', head: '역병 도는 마을', line: '문마다 흰 천이 걸려 있다', text: '약을 나눠 주면 소문이 퍼질 것이다',
    options: ['약 나눠 주기: 금 30 · 모든 부족 우호도 +2', '피해 가기: 다음 야영지 회복 확률 절반'] },
  instructor: { name: '은퇴한 교관', head: '은퇴한 교관', line: '흉터투성이 노병이 장작을 팬다', text: '한 명쯤은 제대로 가르쳐 주겠단다',
    options: ['훈련 맡기기: 금 60 · 병사 1명 즉시 승급 가능', '조언 듣기: 병사 경험치 +10'] },
  ambush: { name: '매복 흔적', head: '매복의 흔적', line: '덤불 속에 적이 숨었던 자리가 있다', text: '아직 근처에서 쉬고 있을 것이다',
    options: ['역매복: 적 진지를 기습하는 전투 · 승리 시 금 2배', '돌아가기: 금 +15'] },
  tomb: { name: '봉인된 무덤', head: '봉인된 무덤', line: '쇠사슬로 감긴 석관이 놓여 있다', text: '봉인 아래서 무언가 긁는 소리가 난다',
    options: ['봉인 지키기: 유물 1개', '파헤치기: 금 +100 · 다음 전투 적 증원'] },
  lantern: { name: '안개 속 등불', head: '안개 속 등불', line: '안개 너머에서 등불 하나가 흔들린다', text: '누가 들고 있는지는 보이지 않는다',
    options: ['따라가기: 보물 또는 함정 전투', '무시: 병사 경험치 +5'] },
  watchman: { name: '마지막 파수꾼', head: '마지막 파수꾼', line: '무너진 망루에 노병 하나가 남았다', text: '지킬 것이 사라졌으니 함께 가겠단다',
    options: ['합류: 2티어 병사 1명', '보급품 받기: 금 +40'] },
  runestone: { name: '룬 비석', head: '전사의 룬 비석', line: '피로 새긴 룬이 희미하게 빛난다', text: '맹세하면 힘을 주지만 적도 깨어난다',
    options: ['맹세: 다음 전투 아군 공격 +10% · 적 15% 증원', '비석 깨기: 금 +50'] },
  oasis: { name: '오아시스', head: '숨은 오아시스', line: '모래 언덕 사이에 야자수가 서 있다', text: '물도 그늘도 넉넉하다',
    options: ['쉬기: 부상자 회복', '물 팔기: 금 +60'] },
  sandstorm: { name: '모래폭풍', head: '모래폭풍', line: '하늘이 누렇게 물든다', text: '버틸 것인가, 돌아갈 것인가',
    options: ['버티기: 병사 경험치 +20 · 부상 위험', '우회하기: 금 -20'] },
  slavers: { name: '노예상 행렬', head: '노예상 행렬', line: '사슬에 묶인 사막 사람들이 끌려간다', text: '노예상은 값을 부른다',
    options: ['풀어주기: 병사 2명 · 사막 우호도 +3', '거래하기: 금 +80 · 사막 우호도 -3'] },
  ironMine: { name: '철광산', head: '버려진 철광산', line: '갱도 입구에 광석 수레가 남았다', text: '대장간 도구도 그대로다',
    options: ['장비 만들기: 장비 1개', '광석 팔기: 금 +70'] },
  taxman: { name: '왕국 징세관', head: '철왕국 징세관', line: '징세관이 호위병을 거느리고 길을 막는다', text: '통행세를 내라고 한다',
    options: ['세금 내기: 금 -40', '거부하기: 징세관 호위대와 전투 · 승리 시 금 +90'] },
  boltNest: { name: '버려진 쇠뇌 진지', head: '버려진 쇠뇌 진지', line: '쇠뇌와 화살통이 진지에 남았다', text: '쓸 만한 것이 꽤 있다',
    options: ['쇠뇌 챙기기: 유물 1개', '화살 챙기기: 원거리 병사 경험치 +20'] },
  oakRangers: { name: '숲을 잃은 사냥터지기', head: '참나무 언덕 가문의 사냥터지기', line: '빼앗긴 사냥터 언저리에 장궁 든 이들이 숨어 있다', text: '영주는 잃었지만 숲길은 아직 그들 것이다',
    options: ['영입: 금 45 · 참나무 사냥터지기 1명', '식량을 나눈다: 병사 경험치', '사냥터 오두막을 되찾는다'] },
  beaconKeepers: { name: '꺼진 등대의 해병', head: '등대지기 가문의 해병', line: '꺼진 등대 아래 창과 방패를 든 해병들이 모였다', text: '등대 성은 붉은 돛에 넘어갔지만 창은 버리지 않았다',
    options: ['영입: 금 45 · 등대 창병 1명', '식량을 나눈다: 병사 경험치', '등대를 되찾는다'] },
  crowToll: { name: '숲길 통행세', head: '검은까마귀 통행세', line: '쓰러진 나무가 숲길을 막았다', text: '까마귀 깃을 꽂은 도적들이 통행세를 부른다',
    options: ['세금 내기: 금 -30', '거부하기: 도적과 전투 · 승리 시 금 +80 · 장비 1개', '숲으로 돌아 뒤를 친다'] },
  crowCache: { name: '장물 동굴', head: '도적단의 장물 동굴', line: '덩굴 뒤에 약탈품이 쌓여 있다', text: '마을에서 빼앗은 물건들이다',
    options: ['털어 간다: 유물 1개 · 뒷날 보복', '마을에 돌려준다: 뒷날 장정 합류', '함정을 살피며 꺼낸다'] },
  crowTurncoat: { name: '까마귀 탈주자', head: '문신을 지우는 도적', line: '젊은 도적이 칼을 내려놓았다', text: '팔뚝의 까마귀 문신을 불로 지우려 한다',
    options: ['받아 준다: 병사 1명', '현상금을 받는다: 금 +60', '산채 비밀길을 듣는다'] },
  galleyRowers: { name: '노예선 노잡이', head: '붉은돛 노예선', line: '노잡이들이 사슬에 묶여 있다', text: '갑판의 해적은 몇 되지 않는다',
    options: ['배를 친다: 전투 · 승리 시 병사 2명 · 금 +60', '몸값 치르기: 금 -60 · 병사 2명', '밤에 사슬을 끊는다'] },
  smugglers: { name: '밀수꾼의 거래', head: '동굴 포구의 밀수꾼', line: '럼주와 화약통이 쌓여 있다', text: '해적에게 대던 물건을 싸게 넘기겠단다',
    options: ['럼주 잔치: 병사 경험치 +25', '화약통 사기: 유물 1개', '해안 경비대에 밀고: 금 +55'] },
  tideChest: { name: '썰물의 상자', head: '썰물에 드러난 모래톱', line: '모래톱에 상자 모서리가 보인다', text: '밀물이 들기 전에 파내야 한다',
    options: ['서둘러 판다: 유물 · 금 또는 부상', '자리만 표시한다: 뒷날 금', '물때를 읽고 판다'] },
};
/** The meetings each realm's roads hold (the merchant also stands at the shop row). */
/** 새 이벤트는 그림(public/assets/ui/ev-<id>.webp)이 들어와야 길에 나온다: 빌드할 때 vite.config가 있는 그림 목록을 넣어 준다 (테스트에선 없음). */
const EV_ART: readonly string[] = typeof __EV_ART__ !== 'undefined' ? __EV_ART__ : [];
const drawn = (ids: EventId[]) => ids.filter((id) => EV_ART.includes(id));
const NEW_COMMON = drawn(['mercs', 'sellswords', 'fieldHospital', 'duel', 'gamble', 'oldMap', 'spring', 'hunt', 'deserter', 'smith', 'oldField', 'brokenCart', 'storyteller', 'plague', 'instructor', 'ambush']);
export const REALM_EVENTS: Record<Realm, EventId[]> = {
  dead: ['armory', 'refugees', 'chapel', 'merchant', 'ruins', ...NEW_COMMON, ...drawn(['tomb', 'lantern', 'watchman', 'greyKnights'])],
  bandits: ['armory', 'refugees', 'chapel', 'merchant', 'ruins', 'burnt', ...NEW_COMMON, ...drawn(['watchman', 'oakRangers', 'crowToll', 'crowCache', 'crowTurncoat'])],
  pirates: ['wreck', 'burnt', 'whalers', 'refugees', 'merchant', 'trader', ...NEW_COMMON, ...drawn(['lantern', 'beaconKeepers', 'galleyRowers', 'smugglers', 'tideChest'])],
  north: ['wreck', 'burnt', 'captive', 'ice', 'whalers', 'abbey', 'storm', 'trader', ...NEW_COMMON, ...drawn(['runestone'])],
  south: ['wreck', 'burnt', 'captive', 'whalers', 'abbey', 'trader', ...NEW_COMMON, ...drawn(['oasis', 'sandstorm', 'slavers'])],
  west: ['wreck', 'burnt', 'captive', 'whalers', 'abbey', 'trader', ...NEW_COMMON, ...drawn(['ironMine', 'taxman', 'boltNest'])],
  white: ['whitePass','whiteDeserters','whiteSmith','chapel','merchant','ruins', ...NEW_COMMON],
  lion: ['lionManor', 'lionLevy', 'lionKnights', 'chapel', 'merchant', 'ruins', ...NEW_COMMON],
  wolf: ['wolfNomads', 'wolfCaravan', 'wolfHorses', 'chapel', 'merchant', 'ruins', ...NEW_COMMON],
};
export const EVENT_LIST = REALM_EVENTS.dead;

export type HeroKind = 'heroSword' | 'heroSpear' | 'heroGreat' | 'heroBow' | 'heroXbow' | 'heroThrow' | 'heroSling' | 'heroLance' | 'heroAxes' | 'heroRapier' | 'heroBuckler' | 'heroStaff';
/** Each kind of hero comes under one of five names and in one of five colours (cloak and trim), drawn when it joins. */
export const HERO_NAMES: Record<HeroKind, string[]> = {
  heroGreat: ['바르크', '고드릭', '하랄', '브란', '울릭'],
  heroSword: ['엘린', '이졸데', '세실', '마틸다', '로웨나'],
  heroBow: ['카이', '로빈', '에드릭', '알윈', '윌림'],
  heroSpear: ['미라', '오스윈', '브리타', '레오나', '군터'],
  heroXbow: ['로탄', '베른', '지그', '오도', '헤드윅'],
  heroThrow: ['네사', '타냐', '우나', '셀린', '이르마'],
  heroSling: ['마그다', '레나', '토비', '헬가', '니나'],
  heroLance: ['레오폴트', '아르망', '지크', '루돌프', '빌헬름'],
  heroAxes: ['토르핀', '스벤', '케틸', '하콘', '롤프'],
  heroRapier: ['이자벨', '비올렌', '세라', '아델', '루시엔'],
  heroBuckler: ['니코', '파울', '야넥', '에밀', '로렌'],
  heroStaff: ['하겐', '베다', '안셀름', '토마스', '일다'],
};
export const HERO_LOOKS = [
  { name: '진홍', color: '#d8342c' },
  { name: '청람', color: '#2f5fc0' },
  { name: '녹청', color: '#2f8a6a' },
  { name: '자주', color: '#8a3cb0' },
  { name: '흑철', color: '#3a3a44' },
];
export type Perk =
  | 'block' | 'bash' | 'shieldDrill' | 'taunt' | 'lastStand' | 'guardian'
  | 'longHaft' | 'skewer' | 'spearLine' | 'riposte' | 'spearWall' | 'thrust'
  | 'wideSweep' | 'armorSplit' | 'whirl' | 'momentum' | 'execute' | 'unyielding'
  | 'farShot' | 'rapid' | 'volley' | 'fireArrow' | 'burst' | 'marksman'
  | 'bodkin' | 'quickLoad' | 'pierceBolt' | 'pavise' | 'sniper' | 'xbowDrill';

/** A hero's skills: always on (passive) or firing by itself when its moment comes (auto, with a cooldown). No buttons. */
export const PERKS: Record<Perk, { name: string; auto?: number; note: string }> = {
  block: { name: '막기', note: '앞쪽 근접 공격 30% 막기. 이동 -20%' },
  bash: { name: '방패 치기', auto: 5, note: '5초마다 방패 치기: 1.5초 기절' },
  shieldDrill: { name: '방패 교관', note: '자기 부대 화살 피해 -15% × 부대 방패 병사 수 (최대 60%)' },
  taunt: { name: '도발 태세', auto: 15, note: '15초마다 도발 4초, 받는 피해 -50%' },
  lastStand: { name: '최후의 저항', note: '전투마다 한 번, 죽을 일격을 버티고 3초 무적' },
  guardian: { name: '수호자', note: '곁의 자기 부대원 피해 25%를 대신 받는다' },
  longHaft: { name: '긴 자루', note: '사거리 +0.4, 새로 붙은 적에게 첫 타격 두 배' },
  skewer: { name: '꿰뚫기', note: '찌르면 바로 뒤의 적도 60% 피해를 입는다' },
  spearLine: { name: '창 대열', note: '자기 부대 근접병도 돌격을 막는다' },
  riposte: { name: '찌르고 빠지기', auto: 4, note: '4초마다 물러나며 2배 찌르기' },
  spearWall: { name: '창벽', note: '자기 부대 돌격 저지 병사 공격 +15% × 그 수 (최대 60%)' },
  thrust: { name: '돌파 찌르기', auto: 12, note: '12초마다 일직선 5명 2배 찌르기' },
  wideSweep: { name: '넓게 베기', note: '셋까지 벤다. 공격 간격 +15%' },
  armorSplit: { name: '갑옷 쪼개기', note: '방어력 40% 무시, 방패에 1.5배' },
  whirl: { name: '휘돌려 베기', auto: 7, note: '적이 셋 이상이면 7초마다 회전 베기' },
  momentum: { name: '함성', note: '처치 시 곁의 자기 부대 근접병 공격 속도 +30% (5초)' },
  execute: { name: '마무리 일격', note: '자기 부대: 체력 30% 아래 적에게 1.5배' },
  unyielding: { name: '물러서지 않음', note: '체력이 낮을수록 공격 +최대 120%. 받는 피해 +15%' },
  farShot: { name: '멀리 쏘기', note: '사거리 +1.5, 자기 부대 사수 사거리 +1' },
  rapid: { name: '속사', note: '공격 간격 -33%, 화살 피해 -10%' },
  volley: { name: '일제 사격 지휘', auto: 15, note: '15초마다 곁의 자기 부대 사수 일제 사격' },
  fireArrow: { name: '불화살', auto: 12, note: '12초마다 불화살, 옆으로 번진다' },
  burst: { name: '속사', auto: 20, note: '20초마다 5초 동안 쉬지 않고 쏜다 (간격 1/3)' },
  marksman: { name: '명사수', note: '자기 부대 사수: 주술사·궁수 우선 사격' },
  bodkin: { name: '철촉 볼트', note: '방어력·방패 완전 관통' },
  quickLoad: { name: '빠른 장전', note: '장수와 자기 부대 쇠뇌 병사 장전 -20%' },
  pierceBolt: { name: '꿰뚫는 볼트', auto: 10, note: '볼트 관통. 자기 부대 쇠뇌 병사도 60%로 관통' },
  pavise: { name: '큰 방패', note: '화살 피해 -60%. 제자리 연사 +50%' },
  sniper: { name: '장군 저격', auto: 10, note: '강적 우선, 10초마다 5배 한 발' },
  xbowDrill: { name: '쇠뇌 교관', note: '자기 부대 쇠뇌 병사 공격 +8% × 수, 장전 -15%' },
};
/** The two skills a hero of each weapon chooses between at levels 3, 5 and 7. */
export const PERK_LEVELS = [3, 5, 7]; // a hero ends chapter 1 at about level 3 to 5: one or two skills there, the third later
export const HERO_PERKS: Record<HeroKind, [Perk, Perk][]> = {
  heroSword: [['block', 'bash'], ['shieldDrill', 'taunt'], ['lastStand', 'guardian']],
  heroSpear: [['longHaft', 'skewer'], ['spearLine', 'riposte'], ['spearWall', 'thrust']],
  heroGreat: [['wideSweep', 'armorSplit'], ['whirl', 'momentum'], ['execute', 'unyielding']],
  heroBow: [['farShot', 'rapid'], ['volley', 'fireArrow'], ['burst', 'marksman']],
  heroXbow: [['bodkin', 'quickLoad'], ['pierceBolt', 'pavise'], ['sniper', 'xbowDrill']],
  heroThrow: [['farShot', 'rapid'], ['volley', 'burst'], ['marksman', 'fireArrow']],
  heroSling: [['farShot', 'rapid'], ['volley', 'burst'], ['marksman', 'fireArrow']],
  heroLance: [['lastStand', 'momentum'], ['thrust', 'armorSplit'], ['execute', 'unyielding']],
  heroAxes: [['armorSplit', 'momentum'], ['whirl', 'unyielding'], ['execute', 'lastStand']],
  heroRapier: [['riposte', 'longHaft'], ['skewer', 'armorSplit'], ['execute', 'lastStand']],
  heroBuckler: [['quickLoad', 'rapid'], ['riposte', 'block'], ['sniper', 'lastStand']],
  heroStaff: [['longHaft', 'block'], ['whirl', 'taunt'], ['guardian', 'lastStand']],
};

// ---------- 기질 · 부상 · 흉터: what makes one soldier unlike the next ----------
/** What a 기질, a wound or a scar does to a soldier, each a fraction added on (hp 0.12: 체력 +12%). cooldown: faster when
 *  positive (공격 간격 줄어듦); def: flat armour; eva: 회피 points (0.06 = 6%p); xp: experience gained; wound: the chance to be
 *  wounded on falling; recover: the chance to recover. */
export interface TraitMods { hp?: number; dmg?: number; def?: number; speed?: number; cooldown?: number; eva?: number; xp?: number; wound?: number; recover?: number }
export type TraitId =
  | 'hardy' | 'mender' | 'unlucky' | 'slowHealer'
  | 'reckless' | 'careful' | 'bloodthirsty' | 'shirker' | 'lateBloomer'
  | 'champion' | 'ironBody' | 'prodigy' | 'giant'
  | 'stiffArmL' | 'stiffArmR' | 'limpL' | 'limpR' | 'grim' | 'survivor';
/** 기질 축소 (0.310.0, docs/UNIFICATION_MAP.md 6장): the plain ± pairs and the gold 기질 are gone; an old save's (and an old
 *  legend's) is put on the nearest one kept, or dropped (null). */
export const TRAIT_ALIAS: Record<string, TraitId | null> = {
  stout: 'hardy', tough: 'hardy', looter: null, brute: 'hardy', glutton: 'hardy',
  strong: 'reckless', gambler: 'reckless', hothead: 'reckless', deft: 'bloodthirsty',
  swift: 'shirker', nimble: 'shirker', wiry: 'shirker', timid: 'shirker',
  steady: 'careful', soldierKin: 'careful', learner: 'lateBloomer',
  frail: 'unlucky', clumsy: 'unlucky', lumbering: 'unlucky', thinSkin: 'unlucky', slow: 'slowHealer', dull: 'slowHealer', sickly: 'slowHealer', spendthrift: null,
  shadowStep: 'champion', luckyStar: 'ironBody',
};
/** good: a strength (false: a weakness); mixed: a strength with its price; rare: the find of a village; scar: left by a wound.
 *  not: 기질 it never comes with (its opposite). */
export interface TraitDef { name: string; note: string; good: boolean; mixed?: boolean; rare?: boolean; scar?: boolean; mods: TraitMods; not?: TraitId[] }
export const TRAITS: Record<TraitId, TraitDef> = {
  // 타고난 장점
  hardy: { name: '질긴 목숨', note: '쓰러져도 부상 확률 40% 감소', good: true, mods: { wound: -0.4 }, not: ['unlucky'] },
  mender: { name: '빠른 회복', note: '부상 회복 확률 50% 증가', good: true, mods: { recover: 0.5 }, not: ['slowHealer'] },
  // 타고난 약점
  unlucky: { name: '불운', note: '쓰러지면 부상 확률 40% 증가', good: false, mods: { wound: 0.4 }, not: ['hardy'] },
  slowHealer: { name: '더딘 회복', note: '부상 회복 확률 40% 감소', good: false, mods: { recover: -0.4 }, not: ['mender'] },
  // 양날: a strength with its price
  reckless: { name: '무모함', note: '공격력 +18%, 방어력 -1', good: true, mixed: true, mods: { dmg: 0.18, def: -1 }, not: ['careful', 'shirker'] },
  careful: { name: '신중함', note: '방어력 +1, 회피 +4%, 공격력 -8%', good: true, mixed: true, mods: { def: 1, eva: 4, dmg: -0.08 }, not: ['reckless', 'bloodthirsty'] },
  bloodthirsty: { name: '피에 굶주림', note: '공격력 +15%, 공격 간격 -8%, 부상 확률 30% 증가. 적을 쓰러뜨리면 체력 8% 회복', good: true, mixed: true, mods: { dmg: 0.15, cooldown: 0.08, wound: 0.3 }, not: ['careful', 'shirker'] },
  shirker: { name: '몸 사림', note: '회피 +10%, 부상 확률 30% 감소, 공격력 -15%. 체력이 35% 아래면 받는 피해 -25%', good: true, mixed: true, mods: { eva: 10, wound: -0.3, dmg: -0.15 }, not: ['reckless', 'bloodthirsty'] },
  lateBloomer: { name: '대기만성', note: '경험치 +40%, 공격력 -8%', good: true, mixed: true, mods: { xp: 0.4, dmg: -0.08 } },
  // 드문 기질: the find of a village
  champion: { name: '타고난 용사', note: '체력·공격력 +20%', good: true, rare: true, mods: { hp: 0.2, dmg: 0.2 } },
  ironBody: { name: '강철 몸', note: '방어력 +2, 부상 확률 50% 감소', good: true, rare: true, mods: { def: 2, wound: -0.5 } },
  prodigy: { name: '천재', note: '경험치 +60%, 공격 간격 -8%', good: true, rare: true, mods: { xp: 0.6, cooldown: 0.08 } },
  giant: { name: '거인의 피', note: '체력 +35%, 공격력 +10%, 이동 속도 -8%', good: true, rare: true, mods: { hp: 0.35, dmg: 0.1, speed: -0.08 } },
  // 흉터: what a wound may leave behind once it heals
  stiffArmL: { name: '굳은 왼팔', note: '공격력 -6% (왼팔 부상의 흉터)', good: false, scar: true, mods: { dmg: -0.06 } },
  stiffArmR: { name: '굳은 오른팔', note: '공격력 -6% (오른팔 부상의 흉터)', good: false, scar: true, mods: { dmg: -0.06 } },
  limpL: { name: '왼다리 절뚝임', note: '이동 속도 -8% (왼다리 부상의 흉터)', good: false, scar: true, mods: { speed: -0.08 } },
  limpR: { name: '오른다리 절뚝임', note: '이동 속도 -8% (오른다리 부상의 흉터)', good: false, scar: true, mods: { speed: -0.08 } },
  grim: { name: '험상궂은 흉터', note: '공격력 +6% (머리 부상의 흉터)', good: true, scar: true, mods: { dmg: 0.06 } },
  survivor: { name: '죽다 살아남', note: '방어력 +1, 쓰러졌을 때 부상당할 확률 25% 감소 (몸통 부상을 이겨내고 남은 흉터)', good: true, scar: true, mods: { def: 1, wound: -0.25 } },
};
export type WoundId = 'armL' | 'armR' | 'legL' | 'legR' | 'head' | 'body';
/** 부상의 종류: each hurts a soldier its own way till it heals (heroes keep the plain CAMPAIGN.injury), and may scar. */
export const WOUNDS: Record<WoundId, { name: string; note: string; mods: TraitMods; scar: TraitId }> = {
  armL: { name: '왼팔 부상', note: '공격력 -30%, 공격 간격 +10%', mods: { dmg: -0.3, cooldown: -0.1 }, scar: 'stiffArmL' },
  armR: { name: '오른팔 부상', note: '공격력 -30%, 공격 간격 +10%', mods: { dmg: -0.3, cooldown: -0.1 }, scar: 'stiffArmR' },
  legL: { name: '왼다리 부상', note: '이동 속도 -30%, 체력 -15%, 회피 -5%', mods: { speed: -0.3, hp: -0.15, eva: -5 }, scar: 'limpL' },
  legR: { name: '오른다리 부상', note: '이동 속도 -30%, 체력 -15%, 회피 -5%', mods: { speed: -0.3, hp: -0.15, eva: -5 }, scar: 'limpR' },
  head: { name: '머리 부상', note: '체력·공격력 -15%', mods: { hp: -0.15, dmg: -0.15 }, scar: 'grim' },
  body: { name: '몸통 부상', note: '체력 -30%', mods: { hp: -0.3 }, scar: 'survivor' },
};
/** 피에 굶주림·몸 사림 at work in a fight. */
export const TRAIT_FX = { bloodHeal: 0.08, shirkLow: 0.35, shirkCut: 0.25 };
export const TRAIT = {
  none: 0.2, // a recruit is born plain (no 기질 to be seen) this often
  rare: 0.06, // ...otherwise one of the rare ones this often
  mixed: 0.55, // ...otherwise a two-edged one this often (기질 축소: the two-edged are most of them now)
  goodShare: 0.6, // ...otherwise a strength this often, a weakness the rest
  third: 0.04, // and of those with a hidden one, this few have a third in plain sight (about 1 in 100 recruits)
  second: 0.3, // a second, hidden 기질 this often (a plain one too): found out after the soldier's first fight
  secondGood: 0.3, secondMixed: 0.45, // the hidden one: a strength, a two-edged one, or else a weakness
  scarChance: 0.3, // a wound that heals leaves its scar this often (no cap on how many: each part and side scars once)
};

/** 승천: from 2단계 on, each level adds one rule and keeps all below it (army.level >= lv). */
export const ASC = {
  eliteMight: 1.15, captainHp: 1.2, // 2 날 선 정예
  startGold: 10, hireMul: 1.15, // 3 빈 주머니
  woundChance: 0.75, // 4 깊은 상처
  // 5 단련된 적: FOES.levelMight
  // 6 적의 지휘관: rollTactics never draws none, and one more
  campMul: 0.6, // 7 거친 보급: camp drill, forage and rest
  bossHaste: 0.15, // 8 분노한 보스: every move comes this much sooner (wind-ups as long as ever), and FOES.levelBossMight is higher
  // 9 마지막 관문: the camp before each general is an elite fight
};
export const ASCENSION: readonly { lv: number; name: string; chip: string }[] = [
  { lv: 2, name: '날 선 정예', chip: '정예 전투 적 +15%, 정예 대장 체력 +20%' },
  { lv: 3, name: '빈 주머니', chip: '시작 금 10, 고용 비용 +15%' },
  { lv: 4, name: '깊은 상처', chip: '쓰러질 때 부상 확률 75%' },
  { lv: 5, name: '단련된 적', chip: '모든 적 체력·공격 +4%' },
  { lv: 6, name: '적의 지휘관', chip: '일반 전투 적 전술 +1' },
  { lv: 7, name: '거친 보급', chip: '야영지 훈련·보급·회복 -40%' },
  { lv: 8, name: '분노한 보스', chip: '보스 체력·공격 +6%, 기술 대기 -15%' },
  { lv: 9, name: '마지막 관문', chip: '보스 앞 야영지 대신 정예 전투' },
];
export const MAX_LEVEL = 9;
export const asc = (level: number | undefined, lv: number) => (level ?? 1) >= lv;
export const CAMPAIGN = {
  chapters: 4, // chapter four starts with its coastal assault; final boss not yet authored
  ch4Open: false, // 4장 open to ordinary runs (off: only 개발자 모드 goes on past 3장; the rest end there, the plain ending)
  released: 4, // chapters an ordinary run plays (past 3장 the player may end the voyage there instead: Army.endAt3)
  chapterGold: 160, // between chapters: a purse for the road (enough for the bigger muster, see GROWTH), and the hurt are healed
  armySize: 14, // soldiers kept; heroes come on top
  muster: 7, // soldiers that go into one fight (the rest wait at camp); FIELDS[f].muster moves it per field
  injury: 0.8, woundChance: 0.5, recoveryFought: 0.10, recoveryReserve: 0.30, // 부상: first fall has a 50% chance to wound and a 50% chance of no effect; a second fall while hurt is fatal
  startSoldiers: 3,
  startGold: 30, // a little in hand: the purse is filled by the first fights before the first village
  // soldiers learn most from a kill, a little from any foe that falls near them, and survivors of a win learn some more
  xpPerKill: 6, // 0.321: five to six fights a chapter again (0.315 had raised it to 8 for four), so each teaches about as before
  participationXp: 3, // any soldier sent into the fight learns a little, even without a kill
  xpNear: 0.65,
  nearRadius: 5,
  survivorXp: 10,
  benchXp: 7, // each soldier left out of the fight, on an island won
  goldWin: 40, // for clearing an island (each hut still standing pays HUTS.gold on top)
  goldPerKill: 3, // 0.321.5: was 4; a run that bought every village's gear still ended 3장 with ~1,900 gold unspent (2 starves the all-noble muster, noble-recruiting.test)
  hireCost: 40, // a recruit before the march begins; each step of the route adds hirePerRow
  hirePerRow: 4, // a village on the second step asks 44, on the eighth 68 (about what a hire cost on the longer road)
  hirePerChapter: 15, // each chapter after the first adds this to every hire, as the purse grows with the host
  fixedRewardMul: [1, 1.5, 2],
  lastChapterPay: 0.75, // 4장 kept its five fights when 1~3장 were cut (0.315): its fights pay as they did before the raise // by chapter: camp forage, road meetings, huts and objective bounties keep pace with the bigger fights
};
/** The share fixed gold rewards (camp, meetings, huts, objectives) pay in this chapter. */
/** What a fight's own pay (gold for the win and kills, soldiers' xp) is worth in this chapter. */
export const fightPay = (chapter: number) => (chapter >= 4 ? CAMPAIGN.lastChapterPay : 1);
export const rewardMul = (chapter: number) => CAMPAIGN.fixedRewardMul[Math.min(CAMPAIGN.fixedRewardMul.length, Math.max(1, chapter)) - 1];

/** Heroes level up from their own kills and from every island won. */
export const HERO_LEVEL = {
  xpPerKill: 8,
  winXp: 20,
  xpToNext: (level: number) => 40 * level, // about level 3 to 5 by the end of chapter 1
  start: 0.78, // a fresh hero's health and damage, as a share of its kind's
  perLevel: 0.055, // +5.5% health and damage per level above 1
  max: 10,
};

// ---------- relics: spoils that shape a build ----------
export type RelicTier = 1 | 2 | 3 | 4; // 4: 보스 전리품, only from a chapter's boss
export const RELIC_TIER_NAME = ['', '일반', '희귀', '전설', '보스 전리품'] as const;
export type RelicId =
  | 'whetstone' | 'arrows' | 'strap' | 'spearhead' | 'crank' | 'feather' | 'horseshoe' | 'levy' | 'bell' | 'journal'
  | 'canteen' | 'boots' | 'marchMap' | 'shell' | 'cloak' | 'pitch' | 'javQuiver' | 'helm' | 'rope' | 'drum'
  | 'coastFlag' | 'clanShield' | 'hammer' | 'ram' | 'horn' | 'mail' | 'contract' | 'seal' | 'ledger' | 'bloodFlag'
  | 'royalBanner' | 'goldQuiver' | 'crownHelm' | 'wagon' | 'ballista'
  | 'generalHelm' | 'tombSeal' | 'jarlMace' | 'redSail' | 'sandDrum' | 'goldCrescent' | 'marshalBaton' | 'siegeXbow' | 'captainPurse' | 'whitePikes'
  | 'lionLance' | 'royalBow' | 'wolfPelt' | 'khanBow' | 'crowCloak' | 'varkanSack' | 'roqueHook' | 'rumKeg' | 'hornRing' | 'steppeBanner' | 'lastArrows' | 'battleSheath' | 'gateShield' | 'spearOrder' | 'throwBelt' | 'warhorse' | 'throwGrip'
  | 'medics' | 'smith' | 'dealer' | 'mapmaker' | 'prisoners' | 'pureBanner' | 'mixedBanner';
/** fit: which soldiers it helps, so an elite's spoils can be sure to hold one for the army at hand (army.ts fits). */
export type RelicFit = 'horseArcher' | 'melee' | 'ranged' | 'shield' | 'spear' | 'xbow' | 'forest' | 'mounted' | 'charge' | 'thrown' | 'hero' | 'pure' | 'mixed' | null; // pure·mixed: 편성 규칙, by the roles of the army's soldiers
export const RELICS: Record<RelicId, { name: string; tier: RelicTier; note: string; cost?: string; fit: RelicFit; boss?: Realm | 'lion' | 'wolf' }> = {
  whetstone: { tier: 1, name: '숫돌', note: '근접 공격력 +8%', fit: 'melee' },
  arrows: { tier: 1, name: '화살 다발', note: '활·석궁 병종의 공격 간격 -10% (투척 제외)', fit: 'ranged' },
  strap: { tier: 1, name: '방패 가죽끈', note: '방패 능력 아군이 받는 피해 -10%', fit: 'shield' },
  spearhead: { tier: 1, name: '새 창날', note: '돌격 저지 능력 아군 공격력 +12%', fit: 'spear' },
  crank: { tier: 1, name: '쇠뇌 감개', note: '쇠뇌 능력 아군 장전 -15%', fit: 'xbow' },
  feather: { tier: 1, name: '사냥꾼의 깃털', note: '숲 출신 병사 이동 +15%', fit: 'forest' },
  horseshoe: { tier: 1, name: '기병대 나팔', note: '기병 돌격이 적을 치면 그 근처 아군 보병이 4초간 이동 +25%', fit: 'charge' },
  levy: { tier: 1, name: '징집 명부', note: '마을 고용 비용 -10', fit: null },
  bell: { tier: 1, name: '성당 종', note: '전투에서 이기면 부상병 1명이 회복 (이번 전투에서 다친 병사 제외)', fit: null },
  journal: { tier: 1, name: '노병의 일지', note: '병사가 얻는 경험치 +20%', fit: null },
  canteen: { tier: 1, name: '군용 수통', note: '근접 병종 체력 +10%', fit: 'melee' },
  boots: { tier: 1, name: '가죽 장화', note: '체력이 절반 아래인 아군 이동 +25% (위험한 병사를 빼내기 쉽다)', fit: null },
  marchMap: { tier: 1, name: '행군 지도', note: '야영지 효과 +50%', fit: null },
  shell: { tier: 1, name: '순례자의 조가비', note: '갈림길에서 얻는 금·경험치 +30%', fit: null },
  cloak: { tier: 1, name: '장수의 망토', note: '장수 체력 +15%', fit: 'hero' },
  pitch: { tier: 1, name: '송진 항아리', note: '활·쇠뇌 공격이 10% 확률로 불을 붙임 (투척 제외), 모든 불 2초 더', fit: 'ranged' },
  javQuiver: { tier: 1, name: '가죽 투창 통', note: '투척 능력 아군 던질 무기 +1', fit: 'thrown' },
  helm: { tier: 1, name: '되받는 방패', note: '방패 든 아군이 화살을 맞으면 그 피해의 30%를 쏜 적에게 돌려준다', fit: 'shield' },
  rope: { tier: 1, name: '매듭 밧줄', note: '아군이 진흙·덤불·바위·비탈에서 느려지지 않는다', fit: null },
  drum: { tier: 2, name: '군악대 북', note: '전투 시작과 적 웨이브마다 8초간 아군 이동 +30%, 공격 +15%', fit: null }, // 0.309.0: 붉은 돛·왕릉의 군령패를 합침
  coastFlag: { tier: 2, name: '해안 연대 군기', note: '돌격 저지 능력 아군 공격력 +20%', fit: 'spear' },
  clanShield: { tier: 2, name: '산악 씨족 방패 문장', note: '방패 능력 아군이 받는 피해 -20%', fit: 'shield' },
  hammer: { tier: 2, name: '명장의 망치', note: '기절한 적에게 주는 근접 피해 +30%', fit: null },
  ram: { tier: 2, name: '파성추 쇠머리', note: '아군 셋 이상에게 둘러싸인 적에게 주는 피해 +25%', fit: null },
  horn: { tier: 2, name: '망루 나팔', note: '활·쇠뇌가 높은 곳에서 쏠 때 사거리·피해 보너스 두 배 (투척 제외)', fit: 'ranged' },
  mail: { tier: 2, name: '무거운 사슬 갑옷', note: '근접 병종이 받는 피해 -20%', cost: '근접 병종 이동 -15%', fit: 'melee' },
  contract: { tier: 2, name: '용병 계약서', note: '전투마다 계약 용병 3명이 적 2웨이브에 합류', cost: '용병이 온 전투마다 금 -15 (금이 15 미만이면 안 옴)', fit: null },
  seal: { tier: 2, name: '기사단 인장', note: '장수 공훈이 40% 빨리 쌓임', fit: 'hero' },
  ledger: { tier: 2, name: '몸값 장부', note: '정예 승리 금 +30. 포로를 못 데려오면 금 +60', fit: null },
  bloodFlag: { tier: 2, name: '피 묻은 깃발', note: '아군이 쓰러질 때마다 공격 +10% (최대 50%)', fit: null },
  royalBanner: { tier: 3, name: '왕의 군기', note: '장수가 이끄는 부대의 병사가 받는 피해 −15%', fit: null },
  goldQuiver: { tier: 3, name: '궁수대장의 화살통', note: '활·석궁 병종의 공격이 25% 확률로 한 발 더 (투척 제외)', fit: 'ranged' },
  hornRing: { tier: 2, name: '뿔 깍지', note: '궁기병이 움직이면서 쏜 화살 피해 +25%', fit: 'horseArcher' },
  steppeBanner: { tier: 1, name: '초원의 바람 깃발', note: '궁기병이 근접 공격을 받으면 2초간 이동 +35% (궁기병마다 6초에 한 번)', fit: 'horseArcher' },
  lastArrows: { tier: 2, name: '마지막 화살', note: '궁기병 화살통의 마지막 3발은 피해 2배', fit: 'horseArcher' },
  battleSheath: { tier: 3, name: '백전의 칼집', note: '근접 병사가 근접 공격으로 적을 쓰러뜨리면 3초간 공격 간격 -25%', fit: 'melee' },
  gateShield: { tier: 3, name: '성문 방패', note: '방패 병사는 체력이 절반 아래로 떨어지면 받는 피해 -35%', fit: 'shield' },
  spearOrder: { tier: 3, name: '창벽 군령', note: '돌격을 막아낸 돌격 저지 병사는 5초간 받는 피해 -30%', fit: 'spear' },
  throwBelt: { tier: 3, name: '투척병의 허리띠', note: '투척 병사가 던질 무기를 다 쓰면 전투마다 한 번 2개를 다시 얻음', fit: 'thrown' },
  warhorse: { tier: 3, name: '군마 혈통서', note: '기마 병사 체력 +20%, 이동 +5%', fit: 'mounted' },
  throwGrip: { tier: 2, name: '무게추 손잡이', note: '투척 능력 아군의 투척 피해 +20%', fit: 'thrown' },
  crownHelm: { tier: 3, name: '정복자의 투구', note: '장수 체력·공격 +20%', fit: 'hero' },
  wagon: { tier: 3, name: '보급 마차', note: '부대 상한 +2명, 앞으로 들를 마을마다 지원자 +1명', fit: null },
  // 운영 (0.309.0, 특전에서 옮김)
  medics: { tier: 2, name: '야전 의무대', note: '야영지 부상 회복 확률 30% → 50%, 부상병이 다시 쓰러져도 15% 확률로 살아남음', fit: null },
  smith: { tier: 2, name: '대장장이 동행', note: '얻을 때 장비 1개, 마을 장비 진열 +1개', fit: null },
  dealer: { tier: 2, name: '전쟁 상인 연줄', note: '정예 전리품 선택지 +1, 행상인 유물 진열 +1, 유물 값 -15%', fit: null },
  mapmaker: { tier: 1, name: '지도 제작자', note: '지도에서 사건·야영·마을 칸 내용과 두 줄 앞 전투 칸의 적 구성이 보임', fit: null },
  prisoners: { tier: 2, name: '포로 징집', note: '전투에 이기면 쓰러뜨린 적 1명이 낮은 확률로 대기 병사로 합류 (빈자리가 있을 때)', fit: null },
  // 편성 규칙 (0.309.0): what the squads are made of
  pureBanner: { tier: 3, name: '순혈 군기', note: '한 역할 병사로만 꾸린 부대(3명 이상)의 공격 +15%', fit: 'pure' },
  mixedBanner: { tier: 3, name: '혼성 군기', note: '역할이 셋 이상 섞인 부대가 받는 피해 -15%', fit: 'mixed' },
  ballista: { tier: 3, name: '성벽 쇠뇌 부품', note: '쇠뇌 볼트가 일직선을 모두 꿰뚫는다', fit: 'xbow' },
  // 보스 전리품: each chapter boss leaves two; one is chosen. Never in an elite's spoils or on a merchant's cloth.
  generalHelm: { tier: 4, boss: 'dead', name: '장군의 검은 투구', note: '부대장 장비 · 장수가 전투마다 한 번, 쓰러질 피해를 받으면 체력 50%로 버팀', fit: 'hero' },
  tombSeal: { tier: 4, boss: 'dead', name: '왕릉의 군령패', note: '적 웨이브가 나타날 때마다 12초간 아군 공격 +20%', fit: null },
  crowCloak: { tier: 4, boss: 'bandits', name: '까마귀 두목의 망토', note: '체력이 가득 찬 적에게 주는 아군 피해 +60% (기습)', fit: null },
  varkanSack: { tier: 4, boss: 'bandits', name: '바르칸의 약탈 자루', note: '전투에서 이기면 금 +40 (정예·보스 전투는 +80)', fit: null },
  roqueHook: { tier: 4, boss: 'pirates', name: '해적왕의 갈고리칼', note: '부대장 장비 · 장수의 근접 피해 +25%', fit: 'hero' },
  rumKeg: { tier: 4, boss: 'pirates', name: '붉은돛 럼주통', note: '체력 25% 아래로 떨어진 아군 병사가 체력 25% 회복 (병사마다 한 번, 전투마다 3명까지)', fit: null },
  jarlMace: { tier: 4, boss: 'north', name: '족장의 철퇴', note: '부대장 장비 · 장수의 근접 공격 3번마다 주변 적 0.8초 기절', fit: 'hero' },
  redSail: { tier: 4, boss: 'north', name: '붉은 돛', note: '전투 시작 후 8초간 아군 이동 +40%', fit: null },
  sandDrum: { tier: 4, boss: 'south', name: '모래 군주의 전고', note: '던질 무기를 다 쓴 아군은 이동 +20%, 근접 피해 +20%', fit: 'thrown' },
  goldCrescent: { tier: 4, boss: 'south', name: '황금 초승달 장식', note: '전투에서 얻는 금(승리·처치) +25%', fit: null },
  marshalBaton: { tier: 4, boss: 'west', name: '원수의 지휘봉', note: '제자리에 멈춰 있는 아군이 받는 피해 -25%', fit: null },
  siegeXbow: { tier: 4, boss: 'west', name: '철왕국 공성 쇠뇌', note: '쇠뇌에 맞은 적은 3초간 모든 아군에게 받는 피해 +20%', fit: 'xbow' },
  captainPurse: { tier: 4, boss: 'white', name: '총대장의 금화 자루', note: '계약 용병이 한 단계 위 병사로 옴. 전투마다 계약 용병 3명이 값없이 2웨이브에 합류', fit: null },
  whitePikes: { tier: 4, boss: 'white', name: '백십자 장창 묶음', note: '돌격을 막아낸 병사 근처(4칸) 아군이 5초간 공격 +20%', fit: 'spear' },
  lionLance: { tier: 4, boss: 'lion', name: '사자 문장 마상창', note: '기병 돌격에 맞은 적은 4초간 아군 보병에게 받는 피해 +30%', fit: 'mounted' },
  royalBow: { tier: 4, boss: 'lion', name: '왕실 장궁', note: '활·석궁 병종이 멈춰서 쏘면 피해 +25% (투척 제외)', fit: 'ranged' },
  wolfPelt: { tier: 4, boss: 'wolf', name: '칸의 늑대 가죽', note: '움직이는 아군이 받는 원거리 피해 -20%', fit: null },
  khanBow: { tier: 4, boss: 'wolf', name: '칸의 뿔활', note: '활·석궁 병종의 공격이 20% 확률로 적 이동을 1초간 절반으로 늦춤 (투척 제외)', fit: 'ranged' },
};
export const RELIC_LIST = Object.keys(RELICS) as RelicId[];
/** 유물 정리 (2026-12-29, docs/BUILD_SYSTEMS_RULES.md): a soldier kind's plain numbers belong to the doctrines, so these are no longer
 *  found. Kept for the codex of old runs and old saves (an old save's are paid back in gold, retireOld). */
export const RETIRED_RELICS: readonly RelicId[] = ['whetstone', 'arrows', 'strap', 'spearhead', 'crank', 'feather', 'canteen', 'javQuiver', 'coastFlag', 'clanShield', 'mail', 'goldQuiver', 'hornRing', 'warhorse', 'throwGrip', 'ballista'];
/** The relics still found. */
/** 부대장 (0.308.0): the heroes' relics are worn as 부대장 장비 now. A save holding one keeps it (on every hero, as before); no new one is drawn. */
export const HERO_RELICS: readonly RelicId[] = ['cloak', 'crownHelm', 'generalHelm', 'roqueHook', 'jarlMace', 'seal'];
/** 유물 재분류 (0.309.0): a soldier kind's effect is its doctrine's awakening now (doctrine.ts DOC_GRANTS); the two quickenings are
 *  one (군악대 북); 황금 초승달 is 바르칸의 약탈 자루's; 노병의 일지 is gone (XP had four sources). A save holding one keeps it. */
export const MOVED_RELICS: readonly RelicId[] = ['horseshoe', 'pitch', 'helm', 'hammer', 'steppeBanner', 'lastArrows', 'battleSheath', 'gateShield', 'spearOrder', 'throwBelt', 'sandDrum', 'siegeXbow', 'whitePikes', 'royalBow', 'khanBow', 'redSail', 'tombSeal', 'goldCrescent', 'journal'];
export const RELIC_POOL = RELIC_LIST.filter((r) => !RETIRED_RELICS.includes(r) && !HERO_RELICS.includes(r) && !MOVED_RELICS.includes(r));
/** 군악대 북: how long the start and each wave quicken, and the blow meanwhile. */
export const DRUM = { start: 8, wave: 8, dmg: 0.15 };
/** 순혈·혼성 군기: the fewest soldiers of a one-role squad, the roles of a mixed one, and what each gives. */
export const SQUAD_MAKE = { pureMin: 3, mixedRoles: 3, pureDmg: 0.15, mixedCut: 0.15 };
/** A chapter boss's two spoils (lion and wolf are ready for their factions). */
export const bossRelics = (realm: string): RelicId[] => RELIC_LIST.filter((r) => !RETIRED_RELICS.includes(r) && !MOVED_RELICS.includes(r) && RELICS[r].boss === realm); // a hero's piece among them is taken as 부대장 장비
/** A boss whose relic became a doctrine's awakening offers that doctrine first among its doctrines (to add, or to awaken). */
export const BOSS_DOCTRINE: Partial<Record<string, import('./doctrine.ts').DoctrineId>> = { south: 'javelinStorm', west: 'boltLine', white: 'spearForest', lion: 'arrowRain', wolf: 'ringShot', north: 'axeBand' }; // a hero's piece among them is taken as 부대장 장비
/** Where relics come from, and how likely each tier is (1, 2, 3). Tuned so a run finds about three, and a third-tier one about one run in four. */
/** 길 위의 만남(이벤트 칸): a safe stop pays its way in rest and lessons, not only in coin. */
export const MEETING = {
  xp: 1.7, // every 'all soldiers +XP' a meeting gives, times this (10 → 17, 15 → 26)
  heal: 2, // and up to this many of the hurt are well again once the meeting is done
  goldPerRow: 0.06, // a meeting's gold grows with the road, as a fight's does (more foes, more coin): +6% each step of the chapter
};
/** 일반 전투 전리품 (0.320.0): a plain win offers three cards, one to take. relic: the share of offers with a relic card
 *  (the 40% relic and 30% gear that once came on their own are gone); gold: the purse card's pay at 1장, when no recruit fits. */
export const LOOT = { relic: 0.5, gold: 30 };
export const RELIC_DROP = {
  battle: 0.4, battleTiers: [0.9, 0.1, 0], // a plain island won: now and then one, nearly always common
  eliteOffer: 3, eliteTiers: [0.5, 0.42, 0.08], eliteTiersLate: [0.3, 0.5, 0.2], lateRow: 6, // an elite: choose one of three, richer late in the chapter
  merchantWares: 2, merchantTiers: [0.6, 0.35, 0.05], price: [0, 50, 90, 160],
  ruinsTiers: [0.7, 0.3, 0], ruinsGold: 50,
  ledgerGold: 30, ledgerNoRoom: 60, levyOff: 10,
};


/** 4장 3번 노드 · 능선 대회전: on a long ridge running up to the old capital's gate, the coalition and the Black Crown keep
 *  coming in from either side and clash wherever they meet, while the army fights its way along the ridge to the gate. */
/** 4장 2번 노드 · 공성 자재 호위: the siege train through the forest valley. */
export const CONVOY = {
  deployed: 20, // ordinary soldiers taken in, heroes besides
  carts: 3, cartHp: 450, // the train: three carts, each this strong (one wagon on the field, its strength split three ways)
  ambushAt: [0.06, 0.22, 0.4, 0.58, 0.76], // how far along the train is when each ambush breaks from the woods
  ambushBand: [6, 6, 6, 4, 3], // ...each side's men in it (the first from one side only): 0.230.3 heavier early, lighter late (was 5,6,6,7,8: all of it at the end)
  raidAt: [0.25, 0.5, 0.7], raidBand: 4, // when riders come down the road behind it for the carts, and how many (0.230.3: three, was two)
  // 목적지 수비선: two loose rows of barricades across the valley short of the wall, a few men spread out behind them, their
  // captain on the road, crossbows up on the slopes either side; the train cannot pass while the captain or one of the men
  // behind the barricades stands. When the train comes up to it, riders out of the mist from both sides.
  lineAt: 0.9, lineFoot: ['crownShield', 'crownPike', 'crownMace', 'crownShield', 'crownHeavy', 'crownPike'] as UnitKind[],
  lineElite: 'crownGuard' as UnitKind, elitePower: 1.6, // 수비대장
  lineHill: ['crownCrossbow', 'crownCrossbow', 'crownCrossbow'] as UnitKind[],
  lineRiders: 2, // ...each side
  footKinds: ['crownShield', 'crownMace', 'crownPike', 'crownShield', 'crownCrossbow', 'crownMace'] as UnitKind[],
  raidKind: 'crownKnight' as UnitKind,
  foePower: 1,
  mistWalk: 6, // how far out of the woods past the edge an ambusher walks in from
  prune: 25,
};
/** 4장 4번 노드 · 시가전: the streets inside the gate, up to the palace square. */
/** 구역 점령전: the town taken district by district, each banner held against the Crown coming back for it. */
export interface StreetGate { hp: number; defenders: UnitKind[] }
export interface StreetDistrict { name: string; s: number; guard: UnitKind[]; patrols: UnitKind[][] }
export const STREET = {
  deployed: 20,
  // 구역 점령전: four districts up the town, the gate end first (already the army's), the palace square last
  districts: [
    { name: '성문 안 광장', s: 0.07, guard: [], patrols: [] },
    { name: '시장 거리', s: 0.33, guard: ['crownShield', 'crownCrossbow', 'crownPike', 'crownCrossbow', 'crownMace'], patrols: [['crownShield', 'crownMace', 'crownCrossbow']] },
    { name: '귀족 거리', s: 0.6, guard: ['crownHeavy', 'crownCrossbow', 'crownGuard', 'crownCrossbow', 'crownHeavy', 'crownPike'], patrols: [['crownHeavy', 'crownPike', 'crownCrossbow'], ['crownKnight', 'crownMace', 'crownShield']] },
    { name: '왕궁 광장', s: 0.89, guard: ['crownGuard', 'crownGuard', 'crownGuard', 'crownHeavy', 'crownHeavy', 'crownPike', 'crownGuard', 'crownHeavy'], patrols: [['crownGuard', 'crownShield', 'crownCrossbow']] },
  ] as StreetDistrict[],
  // between each district and the next: the broad street (stout barricade, many behind it) and an alley at either side (weaker, fewer)
  // 0.230.3: the fight about half as long as before (barricades, banners and the Crown's comings all quicker)
  gates: [
    { main: { hp: 75, defenders: ['crownHeavy', 'crownShield', 'crownCrossbow', 'crownPike', 'crownCrossbow'] },
      alleys: [{ hp: 40, defenders: ['crownMace', 'crownCrossbow'] }, { hp: 35, defenders: ['crownShield'] }] },
    { main: { hp: 90, defenders: ['crownHeavy', 'crownGuard', 'crownCrossbow', 'crownKnight', 'crownCrossbow', 'crownHeavy'] },
      alleys: [{ hp: 48, defenders: ['crownKnight', 'crownCrossbow', 'crownMace'] }, { hp: 42, defenders: ['crownPike', 'crownCrossbow'] }] },
    { main: { hp: 105, defenders: ['crownGuard', 'crownHeavy', 'crownCrossbow', 'crownShield', 'crownCrossbow', 'crownPike'] },
      alleys: [{ hp: 55, defenders: ['crownKnight', 'crownMace', 'crownCrossbow'] }, { hp: 50, defenders: ['crownHeavy', 'crownCrossbow'] }] },
  ] as { main: StreetGate; alleys: StreetGate[] }[],
  flagR: 3.2, // the ring round a district's banner
  capture: 6, captureMany: 6, captureFast: 1.5, // seconds with the army alone in the ring; that many in it, this much faster
  finalCapture: 3, // the palace square's banner, once its captain is down
  // the Crown's counterattacks: out of the houses of the district last taken, for its banner
  counterFirst: 30, counterEvery: 45, counterWarn: 8, retake: 30, // 0.230.3: retake 15 -> 30 (a district lost and taken again doubled the fight)
  counters: [[], ['crownShield', 'crownMace', 'crownPike', 'crownCrossbow', 'crownShield'], ['crownHeavy', 'crownKnight', 'crownShield', 'crownCrossbow', 'crownMace', 'crownPike']] as UnitKind[][],
  hack: 1, hackRanged: 0.25, // a soldier at a barricade takes this much off it a second (a shooter less)
  legionHack: 0.5, // 0.230.5: the coalition hacks too, at half the army's rate
  jab: 0.8, jabReach: 2.6, // 0.230.5: the melee behind a barricade jab over it at the men hacking at it (this share of a blow, this near)
  hackReach: 3.2, // how close to a barricade spot a soldier must be to hack at it
  allyEvery: 20, allyCap: 5, legionPower: 0.8, garrison: 2, // the coalition comes in at the gate, now and then (0.230.8: 6 s / 12 before, still too many: it fought the town for the army); this many of it stay to hold each district taken
  camps: [0, 3, 3, 2], // 0.230.5: the Crown's posts in each district's yards (the town's open ground held, not left empty)
  campKinds: [['crownShield', 'crownCrossbow', 'crownMace'], ['crownPike', 'crownCrossbow', 'crownShield'], ['crownHeavy', 'crownCrossbow', 'crownPike']] as UnitKind[][],
  storeBand: 4, // the coalition's fighters waiting at each store in a back street
  sight: 7, patrolSight: 6, // a patrol turns on whoever of the army it sees this close
  jailers: [['crownShield', 'crownMace', 'crownCrossbow'], ['crownShield', 'crownPike', 'crownCrossbow'], ['crownHeavy', 'crownMace', 'crownCrossbow']] as UnitKind[][], // each prison's
  captain: 'crownKnight' as UnitKind, captainPower: 1.8,
  palaceSecond: 18, // seconds after the army comes into the palace square that its second wave (and the captain) comes on at the latest
  freeTime: 3, // seconds at a prison door, its jailers down, to open it
  prisoners: 4, // who walks out of each: fighters of the coalition's people (they join as soldiers after, waiting at camp)
  foePower: 1.45, // 0.230.5: 1.6 -> 1.45 (fewer of the coalition now, the Crown posts in the yards besides); 0.230.3: 1.25 before the town grew half again (its men further apart, met fewer at a time)
  mistWalk: 6, prune: 25,
};
/** 4장 5번 노드 · 왕궁 결전: up the palace stairs and through its great doors, then the king in his throne hall. */
export const THRONE = {
  deployed: 20,
  foePower: 1.2,
  // 1단계 계단 돌파: the courtyard's men, the stairs' guard, the shooters along the terrace, the doors' own
  yard: ['crownShield', 'crownPike', 'crownMace', 'crownCrossbow', 'crownCrossbow'] as UnitKind[],
  stairs: ['crownHeavy', 'crownPike', 'crownGuard', 'crownPike', 'crownHeavy'] as UnitKind[],
  sideStairs: [['crownMace', 'crownShield'], ['crownShield', 'crownMace']] as UnitKind[][],
  terrace: ['crownCrossbow', 'crownCrossbow', 'crownCrossbow'] as UnitKind[],
  doorGuard: ['crownGuard', 'crownHeavy', 'crownGuard'] as UnitKind[],
  doorHp: 260, hack: 1, hackRanged: 0.25, hackReach: 3, // the great doors: hacked down like a barricade, by the army's own only
  wave: ['crownShield', 'crownMace', 'crownCrossbow'] as UnitKind[], waveEvery: 45, waveFirst: 40, // more out of the palace's side doors onto the terrace while the doors stand
  sight: 7,
  // the side yards beyond the walls either side of the stairs: the coalition and the Crown at it there all the while, out of reach
  sideEach: 4, sideCrown: ['crownShield', 'crownMace', 'crownPike'] as UnitKind[], sideEvery: 3,
  // 2단계 알현실
  kingPower: 1.1, guard: ['crownGuard', 'crownHeavy'] as UnitKind[],
  rise: 3, // seconds the king takes to stand from his throne once the doors are down (he cannot be struck meanwhile)
  // 검은 칙령: a long line marked on the floor, then he runs it down
  edictFirst: 8, edictEvery: 14, edictWind: 1.6, edictFrom: 3.5, edictRange: 13, edictOver: 3, edictSpeed: 13, edictWidth: 1.25, edictDmg: 1.15, edictStun: 1.1,
  // 근위대 소집: guards out of two of the hall's four side doors
  summonFirst: 22, summonEvery: 40, summon: ['crownShield', 'crownMace'] as UnitKind[], summonCap: 5,
  // 왕관의 위압: once, below half: everyone of the army near him thrown back and held a moment
  aweAt: 0.5, aweReach: 7, awePush: 1.8, aweStun: 1.6,
  // 최후의 왕좌: below 30%, back to the throne; four priests at the braziers hold his shield till they are down
  throneAt: 0.3, priests: 4, priestPower: 1, broken: 4, // seconds he reels once the shield breaks
  throneHeal: 0.03, // of his health, a second, while the shield holds and he sits (the priests' doing): it is no place to wait
  // 샹들리에: each falls once, on whoever is under it when it comes down (the king too)
  chandFirst: 14, chandEvery: 13, chandWind: 2.6, chandRadius: 2.2, chandDmg: 38, chandKing: 0.07, chandKingStun: 2.4,
  prune: 25,
};
export const CLASH = {
  door: 1.5, // how far in from the wall's outer face the gate's doors hang: drawn there, and solid there in the battle
  deployed: 20, // ordinary soldiers taken in, as at the coast; heroes besides
  first: 1, // seconds before the first fighters come in
  allyEvery: 1.5, // on average, seconds between one coalition fighter and the next coming in: one at a time, from anywhere along its edge
  near: 12, // how strongly the draw favours edge spots near the army (world units along the ridge); far ones still come up now and then
  breachEvery: 4, breachCap: 12, // the gate down: on average seconds between the castle's men coming out at the banner, and most of them loose at once
  allyCap: 22, // most of the coalition standing at once (the army's own, the camps' and the gate's men not counted)
  legionPower: 0.85, foePower: 1,
  peoplePower: { coast: 1.11, mountain: 0.92, forest: 0.96, wetland: 1, nomad: 1 } as Record<string, number>, // the coalition's strength by its people, so each holds about as well
  legionKinds: ['swordsman', 'spearman', 'swordsman', 'crossbow', 'spearman', 'guardsman'] as UnitKind[],
  foeKinds: ['crownShield', 'crownPike', 'crownMace', 'crownShield', 'crownHeavy', 'crownPike', 'crownMace', 'crownShield', 'crownCrossbow'] as UnitKind[], // few shooters: one in nine
  // 공성: a stone curtain wall across the ridge, its gate on the road, a tower at either hand; the Crown holds it
  wallRise: 3, // how many levels the wall stands above the ridge's top (a man's height each): only the ladders go up it
  wallAt: 0.6, // how far up the ridge the wall stands (share of its length)
  towerOff: 7.5, // how far out from the gate each tower stands, across the ridge (world units)
  towerKinds: ['crownHeavy', 'crownShield', 'crownCrossbow', 'crownPike', 'crownCrossbow', 'crownMace', 'crownHeavy', 'crownShield'] as UnitKind[], // each tower's garrison
  ladderPace: 0.95, // climbing the scaling ladders only
  ladderKinds: ['crownShield', 'crownPike'] as UnitKind[], // at the head of each ladder, on the tower
  towerPower: 1.4, // a tower's own men (its top, its ladders' heads) this much stronger than the rest
  takeReach: 4.5, // a tower is taken with every man of it on the wall this near its middle down
  wallKind: 'crownCrossbow' as UnitKind, wallEvery: 2, // one on every other stretch of the wall's walk facing out
  yardKinds: ['crownShield', 'crownHeavy', 'crownPike', 'crownShield', 'crownMace', 'crownHeavy', 'crownPike', 'crownShield'] as UnitKind[], // in the yard behind the gate
  refill: 20, // on average, seconds between one of the Crown's coming out of the castle (then the walk to the wall and up its stairs) to fill an empty post, till the gate is broken: slow
  wallCover: 0.5, // arrows at a man on the wall's walk do this share
  legionWallDrain: 0.22, // a coalition man up on the wall is worn down (outnumbered, shoved off): this share of his life a second
  legionClimb: 12, // a coalition blade with no foe near on the ground goes up a ladder after a man on the wall this near (rather than stand idle)
  cartRamSooner: 5, cartCrew: 2, // 2노드 호송: each cart come through brings the rams this much sooner, and mans one ram this much better
  ramEvery: 24, ramFirst: 3, // seconds between the coalition's rams, and before the first
  ramCrew: 4, ramSpeed: 1, // its crew, and its pace with all of them at it (world units a second)
  ramCover: 0.4, // arrows at a crewman with two of the army close by do this share
  gateHp: 40, // 0.230.5: 60 -> 40, the siege a third shorter; seconds of a full crew's ramming to break the gate (0.230.3: back from 120, the rams took too long)
  gateMend: 0.3, // while a tower stands, the gate is shored up again this fast (gate seconds a second) when no ram is at it
  towerEvery: 2, towerReach: 18, towerBolt: 46, // each standing tower's great crossbow: a bolt this often at a ram's crewman this near, this heavy
  sight: 7, // how near a foe must be before a coalition man (or one of the Crown's loose after the gate is down) turns on it
  mistWalk: 7, // how far out in the mist each arrival starts walking in from (world units)
  preseed: 10, // fighters of each host already at it on the ridge when the army comes up
  rouseNear: 14, // the commander rides out from the gate when one of the army comes this near the banner
  commanderPower: 4.2, guards: 4,
  banner: 3, // seconds on the gate's banner (commander down) to win
  rethink: 1.4, prune: 18,
};


// ── 적 세력 플레이어블 ─────────────────────────────────────────────────────────────
// Each foe realm's tree as the army would raise it: its fodder (0티어) is the recruit (1티어), its lines climb to 4티어,
// the war-banners and horns (buffs for a foe host) are left out, and its one special soldier is the people's face, a
// 4티어 branch of its own (as the coast's 중기병 or the mountain's 광전사). The root (the foe's own 1티어) is not raised.
// Numbers are the army's: each kind keeps its own shape (more or less health, harder hits than its tier-mates) but is
// brought up to the level of the five peoples' soldiers of the same tier and kind, a little below it (a side story).
type PlayTree = { name: string; blurb: string; recruit: BaseKind; face: BaseKind; recruitNote: string; up: Partial<Record<BaseKind, BaseKind[]>> };
export const PLAY_TREES: Record<FoePeople, PlayTree> = {
  dead: { name: '망자 군단', blurb: '무덤에서 일어난 군단. 보병·궁·돌격 세 갈래, 돌격은 3티어에서 두 갈래로 끝남. 망령 궁수가 군단의 얼굴', recruit: 'boneHusk', face: 'wraithArcher',
    recruitNote: '반쯤 부서진 해골 신병. 싸게 많이 세움',
    up: { boneHusk: ['skeleton', 'archerSkel', 'charger'], skeleton: ['armoredSkel', 'pikeSkel'], armoredSkel: ['boneKnight'], archerSkel: ['bowSkel'], bowSkel: ['wraithArcher'], charger: ['ghoul', 'boneRider'] } },
  bandits: { name: '검은까마귀 도적단', blurb: '단검·검방·활 세 갈래. 약탈병이 3티어에서 방패와 도끼로 갈리고, 단검은 4티어까지. 탈영 기사가 도적단의 얼굴', recruit: 'banditThug', face: 'banditDeserter',
    recruitNote: '몽둥이를 든 건달. 싸고 빠르게 모임',
    up: { banditThug: ['banditRaider', 'banditKnife', 'banditArcher'], banditRaider: ['banditShield', 'banditAxe'], banditShield: ['banditDeserter'], banditKnife: ['banditAssassin'], banditAssassin: ['banditBlade'], banditArcher: ['banditHunter'] } },
  pirates: { name: '붉은돛 해적단', blurb: '갑판원이 3티어에서 검객·방패·쌍검 셋으로 갈리고, 작살은 3티어 석궁에서 끝남. 갑판장이 해적단의 얼굴', recruit: 'pirateSwab', face: 'pirateBoatswain',
    recruitNote: '몽둥이를 든 사환. 갑판 맨 끝의 손',
    up: { pirateSwab: ['pirateDeckhand', 'pirateHarpoon'], pirateDeckhand: ['pirateCutlass', 'pirateShield', 'pirateTwins'], pirateTwins: ['pirateDuelist'], pirateShield: ['pirateBoatswain'], pirateHarpoon: ['pirateCrossbow'] } },
  north: { name: '북방 약탈단', blurb: '도끼와 둥근 방패의 바다 전사. 근접이 3티어에서 셋으로 갈리고, 투척 갈래는 3티어에서 끝남', recruit: 'thrall', face: 'huscarl',
    recruitNote: '몽둥이를 든 신병. 약탈단의 맨 앞줄',
    up: { thrall: ['raider', 'javelinRaider'], raider: ['shieldRaider', 'berserkRaider', 'spearRaider'], berserkRaider: ['bloodBreaker'], spearRaider: ['huscarl'], javelinRaider: ['bowRaider', 'stormJavelin'] } },
  south: { name: '붉은 모래 연맹', blurb: '곡도·투창·경기병. 빠르게 치고 빠짐. 투창은 3티어에서 두 갈래로 끝나고, 기병은 4티어까지', recruit: 'sandSlave', face: 'sandGuard',
    recruitNote: '단검 하나를 든 신병. 빠른 발',
    up: { sandSlave: ['sandLevy', 'javScout', 'horseScout'], sandLevy: ['scimitar', 'twinScimitar'], twinScimitar: ['sandGuard'], javScout: ['sandJavelin', 'heatJavelin'], horseScout: ['horseRaider'], horseRaider: ['desertCavalry'] } },
  west: { name: '잿빛 철왕국', blurb: '중갑 방패·철퇴·쇠뇌. 느리지만 단단함. 방패는 3티어에서 끝나고, 철퇴와 쇠뇌가 4티어까지', recruit: 'serf', face: 'executioner',
    recruitNote: '쇠스랑을 든 신병. 느리지만 버팀',
    up: { serf: ['ironLevy', 'ironXbow'], ironLevy: ['ironShield', 'heavyMace'], heavyMace: ['executioner'], ironXbow: ['heavyXbow'], heavyXbow: ['ironPiercer'] } },
  white: { name: '백십자 용병연맹', blurb: '장창·미늘창·파비스 쇠뇌의 용병. 신병은 모두 연맹 신참을 거친 뒤에야 갈래를 고름', recruit: 'whiteServant', face: 'whiteGreatsword',
    recruitNote: '낡은 철퇴를 든 신병. 맞히면 잠깐 휘청이게 함',
    up: { whiteServant: ['whiteRecruit'], whiteRecruit: ['whitePike', 'whiteHalberd', 'whitePavise'], whitePike: ['whiteVeteranPike'], whiteHalberd: ['whiteGreatsword'] } },
  lion: { name: '황금사자 왕가', blurb: '민병·장궁·기사의 왕가군. 평민 보병은 3티어에서 끝나고, 종사는 기사를 거쳐 왕실 중기병이 되고, 장궁은 왕실 장궁병까지', recruit: 'lionPeasant', face: 'lionHeavyHorse',
    recruitNote: '쇠스랑과 낫을 든 신병. 긴 자루로 조금 멀리 닿음',
    up: { lionPeasant: ['lionMilitia', 'lionBow', 'lionSquire'], lionMilitia: ['lionSword', 'lionManAtArms'], lionBow: ['lionLongbow'], lionLongbow: ['lionRoyalBow'], lionSquire: ['lionKnight'], lionKnight: ['lionHeavyHorse'] } },
  wolf: { name: '푸른늑대 칸국', blurb: '초원의 기마 부족. 걸어서 싸우는 전사는 3티어에서 끝나고, 말 탄 갈래가 깊고 넓음. 친위 궁기병이 칸국의 얼굴', recruit: 'wolfHerder', face: 'wolfGuardHorseBow',
    recruitNote: '채찍과 몽둥이를 든 신병. 말에 오르기 전의 목동',
    up: { wolfHerder: ['wolfWarrior', 'wolfHorseBow', 'wolfLightHorse'], wolfWarrior: ['wolfSaber'], wolfHorseBow: ['wolfVetHorseBow'], wolfVetHorseBow: ['wolfGuardHorseBow'], wolfLightHorse: ['wolfLancer', 'wolfHorseSword'], wolfHorseSword: ['wolfBladeRider'] } },
};
/** Played kinds renamed where a foe's name is an islander's own (or another realm's). */
const PLAY_NAMES: Partial<Record<BaseKind, string>> = { sandLevy: '모래 징집병', wolfSaber: '초원 곡도병', whitePavise: '파비스 쇠뇌병' };
export const PLAY_MIGHT = 0.92; // a little below the five peoples
export const playKind = (k: BaseKind): PlayKind => `p_${k}` as PlayKind;
/** The kind a unit is drawn as and whose own gifts it carries: a played foe kind's foe, any other kind itself. */
export const baseOf = (k: UnitKind): UnitKind => UNITS[k]?.base ?? k;
{
  const cat = (u: UnitStats) => (u.mounted ? 'horse' : u.ranged ? 'shot' : 'foot');
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const ally = (Object.keys(UNITS) as UnitKind[]).filter((k) => (PEOPLES as Origin[]).includes(UNITS[k].origin!));
  const tierOf = new Map<BaseKind, number>();
  for (const t of Object.values(PLAY_TREES)) {
    const walk = (k: BaseKind, d: number) => { if (tierOf.has(k)) return; tierOf.set(k, d); for (const n of t.up[k] ?? []) walk(n, d + 1); };
    walk(t.recruit, 1);
  }
  const foes = [...tierOf.keys()];
  const avg = (ks: UnitKind[], f: (u: UnitStats) => number) => mean(ks.map((k) => f(UNITS[k])));
  const allyAt = (t: number, c?: string) => ally.filter((k) => UNITS[k].tier === t && (!c || cat(UNITS[k]) === c));
  const foeAt2 = (t: number, c?: string) => foes.filter((k) => tierOf.get(k) === t && (!c || cat(UNITS[k]) === c));
  const ratio = (t: number, c: string, f: (u: UnitStats) => number) => {
    const a = allyAt(t, c).length ? allyAt(t, c) : allyAt(t), o = foeAt2(t, c).length ? foeAt2(t, c) : foeAt2(t);
    return avg(a, f) / Math.max(0.01, avg(o, f));
  };
  const pace = (c: string) => avg(ally.filter((k) => cat(UNITS[k]) === c), (u) => u.speed) / avg(foes.filter((k) => cat(UNITS[k]) === c), (u) => u.speed);
  for (const [people, t] of Object.entries(PLAY_TREES) as [FoePeople, PlayTree][]) {
    const own = foes.filter((x) => x === t.recruit || Object.values(t.up).some((l) => l!.includes(x)));
    // a realm built weak as a foe (the dead rise by the dozen) is brought most of the way up to the others, not all the way: its kit stays its own
    const lift = (tier: number, f: (u: UnitStats) => number) => (avg(foeAt2(tier), f) / Math.max(0.01, avg(own.filter((x) => tierOf.get(x) === tier), f))) ** 0.6;
    const parent = new Map<BaseKind, BaseKind>(); for (const [a, l] of Object.entries(t.up) as [BaseKind, BaseKind[]][]) for (const b of l) parent.set(b, a);
    for (const k of [...own].sort((a, b) => tierOf.get(a)! - tierOf.get(b)!)) {
      const f = UNITS[k], tier = tierOf.get(k)! as 1 | 2 | 3 | 4, c = cat(f), up = parent.get(k) && UNITS[playKind(parent.get(k)!)];
      let hp = Math.round(f.hp * ratio(tier, c, (u) => u.hp) * lift(tier, (u) => u.hp) * PLAY_MIGHT);
      let dmg = Math.round(f.dmg * ratio(tier, c, (u) => u.dmg) * lift(tier, (u) => u.dmg) * PLAY_MIGHT * 2) / 2;
      // a promotion is never a step down: more health, and at least as hard a blow per second (a support kind, the 주술사 and the 올가미, excepted)
      if (up && k !== t.face) { hp = Math.max(hp, Math.round(up.hp * 1.12)); dmg = Math.max(dmg, Math.round((up.dmg / up.cooldown) * f.cooldown * 1.05 * 2) / 2); }
      else if (up) hp = Math.max(hp, Math.round(up.hp * 1.05));
      if (k === t.face) { // the people's face: a cut above its tier (a fighter as stout as the realm's stoutest 4티어; the 주술사·올가미 by their gifts)
        const tops = own.filter((x) => tierOf.get(x) === 4 && x !== k).map((x) => UNITS[playKind(x)]).filter(Boolean);
        const support = !!UNITS[k].ranged && UNITS[k].dmg < 6 || k === 'wolfLasso' || k === 'lionHoundmaster'; // fights through its gift (raised dead, a lasso, two hounds)
        if (support && up) { hp = Math.round(up.hp * 1.25); dmg = Math.round(up.dmg * 0.9 * 2) / 2; } // its worth is its gift: set from the 3티어 it rises from, not from fighters of its tier
        else { hp = Math.round(hp * 1.06); dmg = Math.round(dmg * 1.04 * 2) / 2; }
        if (!support && !f.ranged && tops.length) hp = Math.max(hp, Math.round(Math.max(...tops.map((u) => u.hp)))); // a bow face stays a bow: not as stout as the realm's armour
        hp = Math.min(hp, 185); // never past the islanders' stoutest faces (광전사 180, 거목방패병 178) once the tier pull below is taken
      }
      const { flees: _f, herald: _h, ...rest } = f;
      const note = k === t.recruit ? t.recruitNote : k === t.face ? `${PLAY_TREES[people].name}의 얼굴. ${f.note}` : f.note;
      UNITS[playKind(k)] = { ...rest, name: PLAY_NAMES[k] ?? f.name, hp, dmg, speed: Math.round(f.speed * Math.min(1.35, Math.max(1, pace(c))) * 100) / 100, tier, origin: foeOrigin(people), base: k, note };
      const next = t.up[k]; if (next) PROMOTIONS[playKind(k)] = next.map(playKind);
    }
    ORIGINS[foeOrigin(people)] = { name: t.name, recruit: playKind(t.recruit), blurb: t.blurb };
  }
  for (const k of PLAY_BASES) {
    const p = playKind(k);
    if (MASS[k] !== undefined) MASS[p] = MASS[k];
    if (SHORT[k] !== undefined) SHORT[p] = SHORT[k];
    if (COUNTERS[k]) COUNTERS[p] = COUNTERS[k];
  }
}
/** The promotion floors (each step a clear rise) and the faces' cut lift the upper tiers back to the islanders' level;
 *  pull each tier down after, more the higher it is, so a played foe stays a little below at every tier (체력·공격 ≈ 92~95%). */
{
  const TIER_MIGHT: Record<number, number> = { 1: 1, 2: 0.97, 3: 0.94, 4: 0.96 };
  for (const k of PLAY_BASES) {
    const u = UNITS[playKind(k)], m = TIER_MIGHT[u.tier ?? 1] ?? 1;
    u.hp = Math.round(u.hp * m); u.dmg = Math.max(1, Math.round(u.dmg * m * 2) / 2);
  }
}
