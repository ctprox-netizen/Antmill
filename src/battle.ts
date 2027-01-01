// One island battle to the last man, simulated without any drawing. Every unit moves and fights on its own;
// tiles only decide where you can walk (cliffs need a ramp) and how high you stand.
import { hasSkill } from './skills.ts';
import { DOCTRINES, DOCTRINE_TEST, DOC_RULE, doctrineCount, activeDoctrines, roleOf, mauls, type DoctrineFx, type DoctrineId } from './doctrine.ts';
import { newTally, recordDamage, type Tally } from './battleWhy.ts';
import { WITS, witsAt, type Wit, SHIELD, counterOf, shieldSize, shieldHp, shieldMelee, DRUM, SQUAD_MAKE, TRAIT_FX, squadSlots, capsAt, FEATURE, TOWER_WATCH, SWORD_BOWS, baseOf, ELITE_CROWD, STANCE, MERCS, musterFor, isHouse, BIG_WALL, THROUGH, KILL_RUSH, TAUNT_REACH, SHIELD_WALL_REACH, PAVISE, RAGE, PIKE_RANK, HIGH_SADDLE, WOLF_BANNER, HOUNDS, LASSO, ASC, asc, type WoundId, CROSSBOW_SHOTS, CLASH, MACE_KINDS, inlandRealm, FOE_TREES, TACTICS, foeGrowth, growthStep, pressAt, JARL, BOSS_KITS, BOSS_OWN, bossKit, FOE_KIT, FLANK, PATH, fieldMix, RAID, REALMS, MASS, BATTLE, COUNTERS, CAMPAIGN, CAPTAIN, ELITES, FIELDS, FOES, FORM, GENERAL, GOAL, HUTS, MODE, MODES, type BattleMode, type Formation, type GoalKind, MASTERY, MELEE, PERKS, ROUTE, UNITS, WAVES, DIRECT_FIRE, foeTier, foeTiers, foeTierOf, stageMight, treeTier, foeLine, foeBreak, foeBane, BREAKER, foeAt, foePower, wavesFor, type EliteKind, type Field, type Perk, type Realm, type RelicId, type UnitKind, type UnitStats, RELIC_DROP, PROMOTIONS, type TraitMods, ISLE_BOSSES, ISLE_MOVES, isIsleBoss, foeRealm, FOE_REALM_MIGHT } from './data.ts';
const BOSS_OWN_SKIP = new Set<UnitKind>(['varkan', 'roque']); // 섬 보스는 능력치를 직접 맞췄다
import { soldierMods } from './traits.ts';
import { COMMAND, DOCTRINE_LABEL, assignCommandRoles, chooseDoctrine, threatProfile, type CommandRole, type Doctrine, type Threat } from './enemyDoctrine.ts';
import { DIRS, TILE, dist, fromWorld, key, neighbours, rng, toWorld } from './hex.ts';
import { shipSpot, siegeLadder } from './ground.ts';
import { makeContinentalBattlefield, linked, propAt, steps, walk, type Island, type Tile } from './island.ts';
import { commanderOf, heroPower, meritOf, armyDoctrines, DEEDS, type Army, type BattleResult, type Deeds } from './army.ts';
import { COMMAND_FX, COMMAND_OF, HERO_DEFS, HERO_FX, fx, heroBody, heroDef, type HeroBody, type HeroDef, type CommandId, type HeroKey } from './heroes.ts';
import { hostStage, realmOf, routeStage } from './route.ts';
import { EQUIPMENT, EQUIP_CLEAVE, gearFx, gearFit, type EquipmentId, type EquipmentStats } from './equipment.ts';

export interface Hut { x: number; z: number; tile: Tile; hp: number; max: number }

export interface Unit {
  ranks?: Ranks; // 진형: the body it was ordered with
  brokeAt?: number; openTill?: number; // 대열 붕괴: last broken, and how long it stands open
  mauledAt?: number; // 족장의 철퇴: last stunned by it
  spared?: boolean; stride?: { x: number; z: number; t: number; until: number; way?: 'near' | 'far' }; struck?: { id: number; t: number }[]; // 구호; 강습·교대; 집중
  docSt?: DocState; // 교리: what its doctrines remember of this fight
  sunder?: { n: number; until: number }; openUntil?: number; docStunAt?: number; // 갑옷 분쇄, 방패 치기, 제압: what they left on a foe
  docIn?: true; // among those the doctrines counted when the fight began
  docEvents?: Partial<Record<DoctrineId, number>>;
  docFx?: DoctrineFx; // 교리: the step at work on this soldier
  id: number;
  side: 'ally' | 'enemy';
  kind: UnitKind;
  hero: boolean;
  armyId: number; // soldier or hero id in the army, 0 for enemies
  hp: number;
  maxHp: number;
  x: number; z: number;
  tile: Tile; // the tile under it
  post: { x: number; z: number } | null; // allies: where it was told to stand
  march: boolean; // allies: walking to a new post, not stopping to fight
  lineFace?: number; // 선 대형: the way to face once at its post
  form?: Formation; // 진형 (allies' soldiers)
  squad?: number; // 부대 (allies: every soldier and hero)
  blood?: boolean; giant?: boolean; // 기질 피에 굶주림 · 거인의 피
  pure?: boolean; mixed?: boolean; // 순혈·혼성 군기: its squad is of one role alone, or of three roles or more
  look?: number; // a hero's colour (HERO_LOOKS)
  leader?: boolean; // a wave commander: death dazes nearby wave members
  rearGroup?: number; // the actual entry group a commander follows, separate from other landings
  wave?: number; // the dead: which wave it rose with
  marked?: boolean; // 주술사 사냥: one of the shamans to hunt
  atWork?: number; // last time it stood hitting a building (shrine, hut)
  rushWith?: { foe: Unit; until: number }; // 근위 돌진: running in after its boss's charge, at the boss's mark
  calledAt?: number; // 기수 사냥: when it last called the field down on its attacker
  raisedBy?: number; // the shaman that called it back up: it falls again when that shaman does
  hushUntil?: number; // a shaman struck lately cannot raise till then
  home?: { x: number; z: number }; // where a marked shaman waits
  huntGrave?: number; // 주술사 사냥: the grave a marked shaman keeps
  queue?: Plan[]; // 명령 예약 (Shift): orders to take up one after another, each once the one before is done
  guardRole?: 'reserve' | 'sortie' | 'screen' | 'shooter';
  fortChase?: { id: number; d: number; t: number }; // 진지 돌파: the attacker in the camp a guard is after, and when it last got nearer
  fortLeash?: number; // 진지 돌파: until then the guard keeps its post (its last chase got nowhere)
  perch?: Tile | null; perchSince?: number; perchedAt?: number; // 망루: the watchtower this shooter is sent up to hold (null: gave it up)
  guard?: boolean; // 진지 돌파: a defender at its post (home), stirring only when the living come close
  towerPost?: { x: number; z: number }; // 망루 수비 (0.246.1): the wave whose shooter holds the tower stands in a square under it, here
  band?: number; // 북방: the wave whose square it marches in, while the square holds
  slot?: { f: number; s: number }; // its place in that square: ahead (f) and to the side (s) of the square's centre front
  entryAt?: number; // inland entry index, never a boat
  entryWalk?: {x:number;z:number}; // the actual ground position a fog entrant walks toward
  landAt?: number; // 북방: the landing (grave index) whose boat brought it
  wade?: number; // 상륙: seconds from its boat's rail up the beach (the further the boat lies, the longer)
  pace?: number; // a raiding band, or a squad under 진형 위임: on the march it walks no faster than this (its slowest man)
  patrol?: { x: number; z: number }; // 순찰 (P): the other end of the beat; on reaching its post the unit turns back there, an 어택 땅 each way
  amove?: boolean; // allies on a march that stop to fight whatever they meet (어택 땅), then walk on
  halt?: number; // a shooter on the march stands still until then, having stopped to shoot
  target?: Unit | null; // allies: a foe it was told to attack; it goes after that one until it falls
  homing?: boolean; // allies: drifting back to their post after a fight, ready to take on the next foe
  cleave?: boolean; // 적 전술 휩쓸기: its melee blow also catches the living packed beside its target
  raider?: boolean; // 적 전술 기습: it runs past the front for the army's shooters
  hold?: boolean; // allies: 위치 사수 — strike only what comes into reach, never step off the post to chase
  stance?: 'charge' | 'follow'; // allies' standing orders (유지 명령): 돌격 seeks the nearest foe to the last; 따라와 keeps its place by a hero
  followLead?: number; followOff?: { x: number; z: number }; // 따라와: the hero followed, and where beside him
  noWay?: Record<number, number>; // 위임: foes found out of reach (till when)
  lineMarch?: boolean; // 진형 위임: on a march its squad sent it on (not one the player gave)
  autoGroup?: number; // 위임: the men delegated together, one body for 진형 위임 (not the 부대 number)
  auto?: boolean; autoMode?: 'line' | 'charge'; autoLine?: boolean; autoSpot?: { x: number; z: number }; /* 위임: where it stood when it was handed over */ // autoLine: 진형 위임, the squad goes forward drawn up and holds its ranks (riders are never held to it)
  // 부대 AI: fights on its own as the foe's own kind would (kiting, wheeling, riding shots); an order still comes first, and it takes up the fight again after
  foe: Unit | null;
  think: number; // seconds until it next looks around
  cd: number;
  bowAimAt?: number; // last step spent preparing a conventional bow shot
  citadelSword?: boolean; // completed weapon mode of timed sword hybrids (Citadel and swordbow)
  citadelSwap?: { toSword: boolean; start: number; end: number }; // timed draw/sheath; no attacks while in progress
  stun: number;
  rising: number; // enemies: seconds left climbing out of the grave
  dread?: number; // 묘지 정화: the steps of the dead's dread already in this one's strength
  charged: boolean; // chargers: already spent the first blow
  kv?: { x: number; z: number }; // a shove's speed, sliding off with BATTLE.friction
  shover?: Unit; // who gave it that shove (a fall off a cliff is their kill)
  fallen: boolean;
  kills: number;
  dealt?: number; got?: number; // 피해 그래프: damage this one has done to the other side, and taken from it
  near: number; // foes that fell close by to someone else's blow, for experience
  stops?: number; saves?: number; meleeTaken?: number; lowHp?: number; // 활약: charges stopped, comrades saved, melee blows taken, the lowest health it fell to (0..1)
  power: number; // health and damage multiplier (hero level, or the tier of one of the dead)
  tier: number; // the dead: 1 to 3; allies 0
  raised?: boolean; // a fallen body a shaman already called back up
  braced?: boolean; // stops a charge as a spear does, whatever it carries (a hunted shaman's guard)
  roam?: { x: number; z: number; sight: number };
  crew?: number; crewSlot?: number; cover?: boolean; // 4장 공성: one of a ram's crew (the ram's id); under the army's shields (arrows do less) // 4장 대회전: a fighter of the Crown's host heads here, and only turns on a foe within sight
  scaling?: Tile; // the exterior ladder this unit is climbing, not a walk past its foot
  walkIn?: { x: number; z: number; t: number }; // 4장 대회전: coming in out of the mist from here, over t seconds (while rising): drawn walking, out of the fight
  outpost?: boolean; // 4장 대회전: one of a small camp's garrison: goes for whoever comes close, unlike the gate's ranks
  legion?: boolean; // 4장 대회전: one of the coalition's, steered by the field, not the player
  merc?: boolean; // 계약 용병단: hired for this fight, coming in with the second wave, steered by itself
  sideshow?: boolean; // 왕궁 결전: one of the fight in a walled side yard, out of the army's reach (seen, not counted)
  summoned?: boolean; // called in mid-fight beyond the scouted host (raised, horn guard, boat crew, a seal grave's endless stream): no gold, no experience
  hut?: number; // 오두막: the one of b.huts it is out to burn
  flee?: boolean; // a raider whose band broke: running for its boat, not fighting
  fled?: boolean; // reached the boat: gone from the fight, no kill to anyone
  sea?: boolean; // off the shore: the dead sink (shoved or thrown), a living soldier swims back to camp and sits the fight out
  calls?: number; // shamans: when it may call up the next body
  facing: number; // radians, 0 = +z
  commandMove?: { revision:number; role?:CommandRole; at?: {x:number;z:number}; until:number; targetId?:number; supportId?:number; hp?:number; gap?:number; progressAt?:number }; // once per adopted directive
  commandShotAt?:number; commandShotBest?:number;
  operationMove?:{id:number; hp:number; distance:number; progressAt:number; done?:boolean; failed?:boolean};
  lastArcNotice?: number;
  combatTurnAt?: number; // one combat turn per simulation tick
  combatTurnTarget?: Unit;
  tacticalFlank?: { foe: Unit; until: number }; // bounded optional detour, once per target
  regroup?: { at: {x:number;z:number}; until:number };
  regrouped?: boolean; // one local withdrawal per mercenary
  route: { goal: string; from: Tile; path: Tile[]; sight?: { to: Tile | null; until: number }; none?: number } | null; // sight: the farthest point along the path it can walk straight to
  prog?: { x: number; z: number; t: number }; // where it was when it last checked it was getting anywhere
  ghost?: number; // seconds of slipping past trees, to get unstuck
  ammo?: number; // throwers: throws left
  equipment?: EquipmentId; // identity for the battle HUD; effects remain personal
  gearCleave?: boolean; gearDef?: number; gearSpeed?: number; gearCooldown?: number; gearPierce?: number; gearShield?: number; gearEva?: number; gearHpFlat?: number; gearDmgFlat?: number; gearDmgPct?: number; gearThrowPct?: number; gearSpeedFlat?: number; gearCooldownFlat?: number;
  run?: number; // mounted: actual uninterrupted forward movement; foot chargers retain the old counter
  runHeading?: number; runAt?: number; // most recent actual movement direction and tick
  runIntent?: number; runDetour?: boolean; runTryAt?: number; runStall?: number; // local detours and blocked movement grace
  runStep?: {x:number;z:number}; runToward?: {x:number;z:number};
  chargeCalled?: boolean; // riders: this gallop has been called out as a charge
  grudge?: Unit; // whoever last shot it: a fighter with nothing else to do goes after them
  slip?: { foe: Unit; out: { x: number; z: number } | null; until: number }; // 빈 옆구리 (승천 3): round the line's end to a man's side or back
  flank?: { foe: Unit; a: number; until: number }; // 측면 우회: the open side of its foe it is walking round to
  lostFoe?: Unit; // enemy: a foe abandoned after it moved beyond attack range plus a small margin
  engagedFoe?: Unit; // enemy: target it has actually attacked
  meleeRecoveryUntil?: number; // enemy: remains planted after a melee swing
  coveringFoe?: Unit; // nearby ally that intervened while the engaged ally withdrew
  // 장수: who it is, its 공훈, when its 개성 may act again, and what it leaves on him and his foes
  hk?: HeroKey; merit?: number; hReady?: number; hb?: HeroBody; // hb: the hero's own build (HERO_BODY)
  houndsOut?: boolean; // 사냥개 조련사: its hounds are already loose
  lassoAt?: number; // 올가미 기수: when its next throw is ready
  arrows?: number; // 궁기병: arrows left in the quiver
  rideMark?: number; rideMarkAt?: number; // 무빙 샷: the foe last shot at without stopping, and when
  restock?: number; // 궁기병: when the next arrow is taken back into the quiver, away from the fight
  sunderUntil?: number; // 갑옷 쪼개기: 기욤에게 맞은 갑옷이 벌어져 있는 동안 방어력이 깎인다
  hDef?: number; hTake?: number; hPace?: number; hMove?: number; hEva?: number; // recomputed each step by heroField
  hGuardUntil?: number; hGuardCut?: number; // 도발 일격: blows taken are cut till then
  hBraceUntil?: number; // 창 대열: stops a charge as a spear does till then
  gait?: number; // a rider's pace as a share of its full speed: it slows for a sharp turn and picks up again after
  braceReadyAt?: number; // 저지: a spear that has just stopped a horse needs a moment before it can stop the next
  killRushUntil?: number; // 그림자 걸음: quicker till then, a foe just felled
  slowUntil?: number; // 파고드는 베기: walks at half pace till then
  parryUntil?: number; // 응수: every blow at it turned aside till then
  planted?: boolean; plantedAt?: number; stowUntil?: number; // 파비스: board down (since when), or being slung back till then
  leap?: { fx: number; fz: number; tx: number; tz: number; t0: number; dur: number; prey: number }; // 피의 도약 in the air: from, to, when, how long (the view lifts it on an arc)
  lanceDash?: { dx: number; dz: number; left: number; hit: number[]; n: number }; // 창끝 돌파 under way: the heading, the road left, who the lance has struck // 기사의 돌격: riding on quicker till then
  rootUntil?: number; // 덫 사슬: cannot walk till then (still fights)
  shieldOffUntil?: number; // 방패 꿰기: a javelin stuck in its shield: it blocks nothing till then
  shattered?: boolean; shieldHp?: number; shieldMax?: number; // 방패 체력 (SHIELD); broken: bare for the rest of the fight (kitOf)
  hShot?: { mul?: number; fire?: number }; // the next shot: 화염 화살, 방패 쳐내기 뒤의 한 발
  pledgeAt?: number; // 헤드윅: when 수호의 맹세 can hold someone up again
  firstShotWave?: number; // 로탄: the wave its 첫 발 was last loosed in
  // heroes' old skills (kept for tests of the old system; no hero carries them now)
  perks?: Set<Perk>;
  ready?: Map<Perk, number>; // auto skills: when each may fire again
  lastHit?: number; // id of the foe it last struck (긴 자루: a fresh foe takes a harder first blow)
  stood?: boolean; standUntil?: number; // 최후의 저항
  highShot?: boolean; // 망루 나팔: its height bonus counts twice
  wallUntil?: number; // 족장 방패벽: arrows mostly glance off till then
  frenzyUntil?: number; // 광전사 고함: no guard, a harder blow
  sqOf?: number; sqSlot?: number; // 장창 방진: the captain's id and its place in the square
  lane?: Lane; // 횡대 돌격
  dusty?: boolean; // in the 모래 군주's dust: a shooter's reach halved
  rallyUntil?: number; // 함성: a hero's kill nearby quickens its arm
  farBonus?: number; // 멀리 쏘기: range from a bow hero close by
  aimX?: number; aimZ?: number; // 큰 방패: where it last shot from
  burstUntil?: number; // 연사
  tauntUntil?: number; // the dead: held on a 도발 hero till then
  braceUntil?: number; // a 도발 hero: braced behind its shield till then
  burn?: { until: number; dps: number; by: Unit; tick: number; spread?: boolean }; // 불화살
  gen?: General; // the general's moves
  captain?: boolean; // leads an elite band: much tougher
  movedAt?: number; // when it last took a step (a galloping rider is harder to hit)
  relicRange?: number; // 철왕국 공성 쇠뇌, 왕실 장궁: reach from the army's spoils
  helmSaved?: boolean; // 장군의 검은 투구: spent this fight
  rumDrunk?: boolean; // 붉은돛 럼주통: spent this fight
  quiverMax?: number; // 궁기병: the quiver as gear and doctrine fill it (none: the kind's own)
  windUntil?: number; windReady?: number; // 초원의 바람 깃발: faster till then; ready again then
  danger?: boolean; // 위험 병사 (hurt and caught)
  hornUntil?: number; pikeUntil?: number; boltMarkUntil?: number; lanceMarkUntil?: number; // 기병대 나팔 (빠르게), 백십자 장창 묶음 (세게), 공성 쇠뇌·마상창 표식 (더 맞는다)
  sheathUntil?: number; braceGuardUntil?: number; beltUsed?: boolean; // 백전의 칼집, 창벽 군령, 투척병의 허리띠
  maceHits?: number; // 족장의 철퇴: the hero's blows, every third stuns
  wheelUntil?: number; // deadline for a cavalry pass/turn manoeuvre
  wheelPhase?: 'pass' | 'turn'; wheelX?: number; wheelZ?: number; wheelTarget?: number; // explicit charge-through and flank-turn waypoints
  wheelRetryAt?: number; wheelProgressAt?: number; wheelGap?: number;
  kiteCheck?: { x: number; z: number; t: number }; kiteInward?: number; /* 궁기병: where it was a moment ago, and till when it rides back toward the middle (stuck at the field's edge) */ kiteX?: number; kiteZ?: number; kiteUntil?: number; kiteTarget?: number; kiteDir?: number; backUntil?: number; backFrom?: { x: number; z: number }; // horse archer: a short-lived orbit point, refreshed as it rides round its mark
  star?: boolean; // 숙련 ★ (MASTERY)
  wounded?: boolean; // went in hurt (부상): weaker, and shown with a bandage
  woundAt?: WoundId; // where: the bandage goes there
  bare?: boolean; // the blow being dealt ignores 방어력
}

/** What the general is up to: when each move comes round again, a swing being lifted, a charge under way. */
export interface General {
  islandRest?: number;
  islandMove?:
    | { kind: 'bolt' | 'hook' | 'blades' | 'whirl'; at: number; facing: number; second?: boolean }
    | { kind: 'barrage'; at: number; spots: { x: number; z: number }[] };
  sweepAt: number; windUntil: number; windFacing: number;
  chargeAt: number; charge: Unit | null; chargeUntil: number;
  raged: boolean; hornAt: number; horns: number;
  cryAt?: number; ships?: number; // 족장
  throwAt?: number; throwUntil?: number; throwSpot?: { x: number; z: number }; wallAt?: number; // 족장: 도끼 투척, 방패벽 호령
  // 보스 고유 패턴 (bossOwn): when each move comes again, the one under way, and how the figure is held for it
  at?: Record<string, number>; act?: BossAct; pose?: 'spin' | 'rear' | 'raise' | 'lance' | 'hook'; poseFrom?: number; poseUntil?: number; aim?: number;
  aimAt?: { k: 'hook' | 'lasso'; id: number; at: number; x: number; z: number }; // 갈고리·올가미: the mark is shown, then it is thrown
  volley?: { id: number; at: number; x: number; z: number }; duel?: { id: number; until: number }; sq?: number[]; swords?: boolean; ambushAt?: number; ambushes?: number; phase2?: boolean;
}
type BossAct =
  | { k: 'spin'; wind: number; until: number; tick: number }
  | { k: 'wheel'; rear: number; until: number; ex: number; ez: number; pass: number; hit: Set<number>; dust: number }
  | { k: 'exec'; id: number; until: number; wind: number };
/** 횡대 돌격: one rider's lane: from where it dresses the line to where the charge ends. */
export interface Lane { sx: number; sz: number; ex: number; ez: number; dir: number; go: number; until: number; hit: Set<number>; by: number }
export type GeneralMove = 'interrupted' | 'boltAim' | 'boltFire' | 'bladesAim' | 'bladeHit' | 'ravens' | 'grappleAim' | 'grapple' | 'whirlAim' | 'whirlHit' | 'broadside' | 'shellAim' | 'shellHit'
  | 'windup' | 'sweep' | 'charge' | 'stopped' | 'rage' | 'horn' | 'cry' | 'ships' | 'throw' | 'axe' | 'shieldwall'
  | 'spinUp' | 'spin' | 'daze' | 'frenzy' | 'rear' | 'wheel' | 'dust' | 'execPick' | 'execWind' | 'exec' | 'hookAim' | 'lassoAim' | 'volleyMark' | 'volley' | 'square' | 'hook' | 'swords' | 'lanes' | 'duel' | 'feign' | 'ambush' | 'lasso' | 'phase2' | 'rest'
  | 'edictAim' | 'edict' | 'summon' | 'awe' | 'throne' | 'shieldBreak' | 'chandAim' | 'chand'; // 4장 왕궁 결전: the king's


export type BattleEvent =
  | { type: 'attack'; id: number; target: number; charge?: boolean; brace?: boolean }
  | { type: 'shoot'; id: number; target: number; fire?: boolean; finisherCandidate?: boolean }
  | { type: 'finisherAim'; id: number; target: number }
  | { type: 'hit'; id: number; by: number; dmg: number; ranged: boolean }
  | { type: 'fall'; id: number; fly?: number; homer?: boolean } // fly: how far the body was thrown; homer: a 홈런
  | { type: 'finisher'; id: number; by: number; ranged?: boolean } // the final blow: a close-up before the battle ends
  | { type: 'miss'; id: number; by: number }
  | { type: 'rise'; id: number }
  | { type: 'skill'; id: number } // a shaman calls up the dead
  | { type: 'drop'; id: number; levels: number }
  | { type: 'sea'; id: number }
  | { type: 'fled'; id: number } // a raider reached its boat
  | { type: 'mercsCome'; n: number } | { type: 'mercsBreak' } // 계약 용병단: in with the second wave; three in ten down, half walk off
  | { type: 'charging'; id: number; target: number } // a rider at full gallop on a foe: its charge is coming
  | { type: 'shatter'; id: number; by: number } | { type: 'shieldCrack'; id: number } // 도끼 부대: a foe's shield broken to pieces
  | { type: 'counter'; id: number; word: string } // 상성: a matchup won, called out over the one it beat // shoved off a cliff
  | { type: 'boss'; id: number; move: GeneralMove; delay?: number; facing?: number; x?: number; z?: number; target?: number; r?: number; len?: number } // the general's moves (x, z: where the jarl's axe will land)
  | { type: 'perk'; id: number; perk: Perk } // a hero's auto skill fires
  | { type: 'heroSkill'; id: number; name: string; passive?: boolean } // 장수 기술 (or a passive that just saved someone)
  | { type: 'relic'; relic: RelicId; id?: number } // a relic does its work at a moment worth showing (on someone, with id)
  | { type: 'command'; down: true } // 총대장 fell: his way of fighting ends for this battle
  | { type: 'fog'; tiles: string[]; last: boolean }
  | { type: 'fogLift' }
  | { type: 'land'; grave: number; sail: number } // 북방: a boat sails in to this landing (sail: seconds; 0: it is already there)
  | { type: 'warcry'; id: number } // 북방: a band's square breaks into a charge
  | { type: 'sealed'; grave: number } // 무덤 봉인: a grave is shut
  | { type: 'shrine'; by: number; ranged?: boolean } // 거점 사수: the dead strike the chapel (ranged: an arrow or bolt loosed at it)
  | { type: 'hut'; by: number; hut: number; burnt: boolean } // a blow on a hut; burnt when it falls
  | { type: 'end'; won: boolean }
  | { type: 'sig'; what: 'hack' | 'stone' | 'cart' | 'lost' | 'dread' | 'aim' | 'blast' | 'silenced'; x: number; z: number; by?: number; i?: number } // 세력 고유 전투
  | { type: 'outpost'; x: number; z: number } // 4장 공성: a tower of the wall has fallen
  | { type: 'bar'; by: number; x: number; z: number; ranged?: boolean } // 4장 시가전: a soldier strikes (or shoots at) a barricade at this point
  | { type: 'gate'; x: number; z: number; broken: boolean } // 4장 공성: the ram strikes the gate; or the gate gives way
  | { type: 'ramDown'; x: number; z: number }; // 4장 공성: a ram left without its crew is wrecked

export interface EnemyCommandPlan { announced?:boolean; threat:Threat; doctrine:Doctrine; roles:Record<number,CommandRole>; focus:{x:number;z:number}; revision:number; readyAt:number; expires:number; }

export interface EnemyOperation {
  id:number; kind:'flank'|'volley'; front:number[]; pinned:number; target:number;
  mobile:number[]; fire:number[]; points:Record<number,{x:number;z:number}>;
  started:number; until:number; announced?:boolean;
}
/** How long a shot is in the air: the same flight the view draws (a bolt or a throw flat and quick, an arrow high and slower). */
function flightTime(u: Unit, o: Unit) {
  const d = Math.hypot(o.x - u.x, o.z - u.z);
  if (CROSSBOW_SHOTS.has(u.kind)) return 0.1 + d * 0.012;
  return DIRECT_FIRE.has(u.kind) ? 0.2 + d * 0.015 : 0.3 + d * 0.03;
}
export interface Battle {
  oarsmen?: UnitKind; // 4장 상륙: the coalition people's levies, rowing the boats in (drawn only, never fighting)
  flying?: { at: number; run: () => void }[]; // shots in the air, landing at their time
  wits?: Wit[]; witNext?: number; slipNext?: number; aimNext?: number; // 승천 2~4: what this foe has learned
  aim?: { target: Unit; ids: number[]; from: number; until: number }; // 집중 사격: the man they are about to shoot together
  enemyOperations?:EnemyOperation[];
  enemyOperationNext?:number;
  enemyOperationSerial?:number;
  enemyOperationUsed?:Set<string>;
  enemyCommands?: Record<number,EnemyCommandPlan>;
  enemyCommandNext?: number;
  island: Island;
  dust?: { x: number; z: number; until: number }[]; // 모래 군주's dust
  n: number; // which island of the run, from 1
  tactics?: Tactic[]; // 적 전술: how the foe fights this island (협공·휩쓸기·기습), rolled fresh each battle
  realm: Realm; // who is fought: the dead, or a later chapter's foe
  even?: boolean; // 모의 전투: the two sides fight by the same numbers (no chapter, level or realm might, one accuracy, no pause after a swing)
  foeMight: number; // later chapters: every foe hits and lasts this much more
  level?: number; // 난이도 단계: FOES.levelMight (levelBossMight for the generals) on every foe
  boss: boolean;
  elite: boolean; // more of the dead, a tier higher: they hold a prisoner
  bands?: Record<number, { formed: boolean; leader: number; dir: number; until: number; held: number; ids?: number[]; volleyAt?: number; screen?: boolean; signal?: boolean; routed?: boolean }>; // 북방: each wave's square, while it holds; ids: who stood in it (백십자 morale); volleyAt: 사막 일제 투척; screen: 푸른늑대 위장 후퇴; signal: 황금사자 기사 선돌격
  cmd?: { way: CommandId; id: number; strong: boolean; down?: boolean; kept?: boolean; spared?: number }; // 총대장: whose way of fighting is every ally's; down: he fell
  captain: number; // an elite band's leader: its place in the last wave, or -1
  waves: UnitKind[][];
  tiers: number[][]; // the tier of each in waves
  wave: number; // the next wave to rise
  sealSurge?: boolean; // 포로 구출·보물 약탈: 하나를 막 풀어 남은 곳의 무리가 되찾으러 몰려온다
  perchSent?: number; // 망루: how many of the foe's shooters have been sent up it
  nextWave: number; // when it rises
  arcNoticeAt?: number; // the last 측면!/후방! called anywhere on the field
  dangerAt?: number; // 위험 병사: when they were last looked over
  t: number;
  units: Unit[];
  phase: 'fight' | 'over';
  fog: Set<string>; // tile keys under the grave mist (a warning; only for show)
  fogUntil: number;
  events: BattleEvent[];
  tally?: Tally; // 전투 후 한 줄: where the damage came from
  won: boolean | null;
  rand: () => number;
  nextId: number;
  relics: Set<RelicId>; // the army's spoils at work in this fight
  docs?: { id: DoctrineId; tier: number; n: number; capped?: boolean }[]; // 교리: those at work in this fight, all squads counted together
  dt?: number; // the last step's length
  fury: number; // 피 묻은 깃발: allies fallen so far
  drumUntil: number; // 군악대 북: the army quickens until then
  tombUntil?: number; // 왕릉의 군령패: the army strikes harder until then
  rumCups?: number; // 붉은돛 럼주통: cups poured this fight (three at most)
  hunt?: boolean; // a skirmish (the title screen): one host each, and both sides seek the other out to the last
  devGod?: boolean; // 개발자 패널: no harm comes to the allies
  goal?: GoalKind; // a goal island: won by its own task, not by putting down every wave
  mode?: BattleMode; // 전투 유형 of an ordinary fight
  notes?: string[]; // what main says as a toast, taken out as it is read (망루 점령)
  sig?: import('./signature.ts').SigState; // 세력 고유 전투 (0.246.0)
  fortThreat?: { attacker: Unit; until: number }; // recent ranged hit on the garrison
  flag?: { x: number; z: number; tile: Tile; held: number }; // 진지 돌파: the defenders' banner, and how long it has been stood on
  throne?: { phase: 1 | 2; doors: { x: number; z: number; hp: number; max: number; broken: boolean }; king: number; riseUntil: number; shield: boolean;
    priests: { x: number; z: number; id: number; alive: boolean }[]; braziers: { x: number; z: number }[]; chandeliers: { x: number; z: number; fallen: boolean; warnUntil?: number }[];
    sideDoors: { x: number; z: number }[]; edict: { x0: number; z0: number; x1: number; z1: number; until: number } | null; seat: { x: number; z: number }; throneAt: { x: number; z: number } }; // 4장 왕궁 결전
  street?: { bars: { x: number; z: number; hp: number; max: number; broken: boolean; lane: number; k: number }[]; prisons: { x: number; z: number; held: number; freed: boolean }[]; stores: { x: number; z: number; taken: boolean }[]; districts: { x: number; z: number; ours: boolean; held: number; retake: number }[]; counter: { at: number; district: number; x: number; z: number } | null }; // 4장 시가전 (구역 점령전): the barricades between the districts (lane 0 the street, 1 the alley; k the line), the prison, each district's banner (whose, how long held, how long the Crown has stood on it) and the next counterattack
  clash?: { commander: number; out: boolean; gate: { x: number; z: number }; facing: number; outposts?: { x: number; z: number; taken: boolean }[]; from?: { x: number; z: number }; dir?: { x: number; z: number }; marching?: boolean; rams?: { id: number; s: number; x: number; z: number; yaw: number; wreck?: number; hitAt?: number; crewMax?: number }[]; gateHp?: number; gateMax?: number; breached?: boolean }; // 4장 능선 대회전: the commander, whether he has ridden out; the gatehouse past the field's end
  cart?: { path: { x: number; z: number }[]; i: number }; // 호송: the cart's road and the next point on it (the cart itself is b.shrine)
  props?: { x: number; z: number; r: number; kind: 'stakes' | 'corner' | 'gate' | 'post' | 'crate' | 'barrel'; turn: number }[]; // 진지 돌파: the palisade and stores round the banner (solid)
  sealTurn?: number; // 무덤 봉인: which open grave sends the next of the dead
  seals?: number[]; // 무덤 봉인: seconds stood on each grave so far (GOAL.sealTime shuts it)
  pool?: [UnitKind, number][]; // 무덤 봉인: the dead still to come out of the graves, with their tiers
  mercs?: { kinds: UnitKind[]; arrived?: boolean; routed?: boolean; ids?: number[]; home?: { x: number; z: number } }; mercThink?: number; // 계약 용병단: who comes, and how it went
  lineFoe?: Record<number, number>; autoGroups?: number;
  lineThink?: number; lineDest?: Record<number, { x: number; z: number }>; // 진형 위임: when the squads next look about, where each was last sent
  helmReady?: number; // 정복자의 투구
  felled?: { kind: UnitKind; tier: number }[]; // 포로 징집: the host's foes put down so far (a summoned foe, a general, a captain and a marked shaman never)
  sealLeft?: number; // 무덤 봉인: how many of the scouted host are still to come; those after are summoned
  nextBatch?: number;
  shrine?: { x: number; z: number; tile: Tile; hp: number; max: number }; // 거점 사수: the chapel
  huts?: Hut[]; // 오두막
  features?: Feature[]; // 지형물: stone walls, fallen logs, a watchtower, a raiders' tent (solid, set by the island)
  powers?: (number | undefined)[][]; // 테스트 전투: a strength for some in waves, in place of the dead's own (a soldier on their side fights as itself)
}

/** elite: true, or which kind of elite island (its own mix of the dead, and a captain in the last wave). */
export type FeatureKind = 'wall' | 'wallCorner' | 'log' | 'logCross' | 'tower' | 'tent' | 'bonfire' | 'barricade' | 'spikes'
  | 'well' | 'woodpile' | 'haystack' | 'stall' | 'netRack' | 'fishRack' | 'rowboat' | 'posts';
/** 적 전술: 협공 (waves split over two graves at once), 휩쓸기 (heavy blows that catch a packed crowd), 기습 (runners that go for the shooters). */
export type Tactic = 'pincer' | 'cleave' | 'raid';
export const TACTIC_NAMES: Record<Tactic, string> = { pincer: '협공', cleave: '난타', raid: '기습' };

/** Which tactics the foe uses: none on the first islands, one for a while, then one or two; drawn from the battle's seed. */
/** more: 승천 6 적의 지휘관 — never none, and one more card. */
export function rollTactics(n: number, seed: number, mode?: BattleMode, more = false): Tactic[] {
  if (n < TACTICS.from && !more) return [];
  const r = rng(seed * 7919 + 17);
  const pool: Tactic[] = (['pincer', 'cleave', 'raid'] as Tactic[]).filter((t) => !(t === 'pincer' && (mode === 'ring' || mode === 'breach')) && !(t === 'raid' && mode === 'breach'));
  if (r() < TACTICS.none && !more) return [];
  const count = (n >= TACTICS.twoFrom && r() < TACTICS.two ? 2 : 1) + (more ? 1 : 0);
  const out: Tactic[] = [];
  while (out.length < Math.min(count, pool.length)) { const t = pool[Math.floor(r() * pool.length)]; if (!out.includes(t)) out.push(t); }
  return out;
}
const tac = (b: Pick<Battle, 'tactics'>, t: Tactic) => !!b.tactics?.includes(t);

export interface Feature { kind: FeatureKind; x: number; z: number; turn: number; parts: { x: number; z: number; r: number }[] }

/** The dead an island will send, decided before the army sets out: what the map scouts and the fight then brings. */
export interface Host { waves: UnitKind[][]; tiers: number[][]; lopsided?: UnitKind }
/**
 * Who rises on the nth island of a field. Each island leans its own way: one kind of the dead leads (its share
 * raised by FOES.lead) and the rest are shuffled about (×FOES.sway), so no two islands ask for the same answer.
 * An elite band brings its own kinds, whether or not they have risen elsewhere yet.
 */
export function hostFor(field: Field, n: number, seed: number, boss = false, elite: boolean | EliteKind = false, goal?: GoalKind, realm: Realm = 'dead', grown = 0, mode?: BattleMode, at?: { chapter: number; row: number }): Host {
  const R = REALMS[realm];
  const kind = typeof elite === 'string' ? ELITES[elite] : null;
  const mixRand = rng(seed * 31 + 7);
  let mix = (kind ? Object.entries(kind.mix) : Object.entries(fieldMix(realm, field)).filter(([k]) => n >= (WAVES.from[k as UnitKind] ?? 1))) as [UnitKind, number][];
  if (!kind && mix.length) {
    const total = mix.reduce((a, [, v]) => a + v, 0), leadRoll = Math.floor(mixRand() * mix.length);
    const lead = FOES.lopsidedNever.includes(mix[leadRoll][0]) ? -1 : leadRoll; // a summoner (주술사, 사냥개 조련사) never leads an island: its raised and its hounds already swell it
    mix = mix.map(([k, v], i): [UnitKind, number] => [k, v * (FOES.sway[0] + mixRand() * (FOES.sway[1] - FOES.sway[0])) + (i === lead ? FOES.lead : 0)]);
    const now = mix.reduce((a, [, v]) => a + v, 0);
    mix = mix.map(([k, v]): [UnitKind, number] => [k, (v * Math.min(1, total + FOES.lead / 2)) / now]);
  }
  // 극단 편성: now and then an ordinary island sends almost nothing but one kind (its own draw, so the rest stays as it was)
  const odd = rng(seed * 4241 + 5);
  let lopsided: UnitKind | undefined;
  const lopsidedOk = mix.filter(([k]) => !FOES.lopsidedNever.includes(k)); // never a summoner: 35 houndmasters would loose 70 hounds
  if (!kind && !boss && !goal && n >= FOES.lopsidedFrom && mix.length > 1 && lopsidedOk.length && odd() < FOES.lopsided) {
    const pick = lopsidedOk.filter(([k]) => k !== R.filler);
    lopsided = (pick.length ? pick : lopsidedOk)[Math.floor(odd() * (pick.length || lopsidedOk.length))][0];
    const rest = mix.filter(([k]) => k !== lopsided), sum = rest.reduce((a, [, v]) => a + v, 0) || 1;
    mix = [[lopsided, FOES.lopsidedShare], ...rest.map(([k, v]): [UnitKind, number] => [k, (v / sum) * (1 - FOES.lopsidedShare)])];
  }
  const stageCrowd = 1 + FOES.lateCrowd * Math.max(0, n - 3); // no eased middle any more: the host grows steadily from the first island // keep the opening readable, then steadily restore full enemy numbers; more of them later, as most stay low tier
  const lift = at && !elite && !boss && !goal ? FOES.curve[at.chapter]?.[at.row] ?? 1 : 1; // 난이도 곡선: ordinary fights and the battle kinds (고지 사수·포위망·호송·진지 돌파) alike
  // a harder row: half of it in numbers, half in soldiers a tier up (one tier ≈ FOES.tierPower), so the foe is seen to grow
  const curve = lift > 1 ? 1 + (lift - 1) * (1 - FOES.curveTier) : lift;
  const tierUp = lift > 1 ? ((lift - 1) * FOES.curveTier) / (FOES.tierPower - 1) : 0;
  const waves = wavesFor(n).map((c) => Math.max(1, Math.round(c * FOES.count * (boss ? 1 : FOES.realmCrowd[realm] ?? 1) * stageCrowd * curve * foeGrowth(grown) * (FIELDS[field].crowd ?? 1) * (elite ? ROUTE.eliteCrowd * (typeof elite === 'string' ? ELITE_CROWD[elite] ?? 1 : 1) : boss ? (realm === 'dead' ? ROUTE.bossCrowd : ROUTE.bossCrowdRealm[realm] ?? ROUTE.bossCrowdLater) : goal ? GOAL.crowd[goal] : mode ? MODES[mode].crowd : 1)))).map((count) => {
    const kinds: UnitKind[] = [];
    for (const [k, share] of mix) for (let c = Math.floor(share * count + mixRand()); c > 0 && kinds.length < count; c--) kinds.push(k);
    while (kinds.length < count) kinds.push(R.filler);
    for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(mixRand() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    return kinds;
  });
  // 0.173: each soldier draws its tree tier (tierShares): T0 and T1 are the realm's fodder whatever was mixed; from T2 the mix
  // picks the line (a fodder pick takes a line already risen), and a special keeps its kind at the 등급 of its draw
  const T = FOE_TREES[realm], tr = rng(seed * 977 + 3);
  const risen = T.lines.filter((l) => n >= (WAVES.from[l[0]] ?? 1));
  const total = waves.reduce((a, w) => a + w.length, 0);
  let tops = Math.max(1, Math.round(total * FOES.topCap)) + (elite ? 1 : 0);
  const tiers = waves.map((w) => w.map((k, j) => {
    let t = Math.min(4, treeTier(n, tr) + (elite && tr() < FOES.eliteUp ? 1 : 0) + (tierUp > 0 && tr() < tierUp ? 1 : 0));
    if (t === 4 && tops-- <= 0) t = 3; // the top tier stays a few
    const line = foeLine(k);
    if (line && t < 2 && k === lopsided) t = 2; // a lopsided island's one kind stays that kind
    if (k === T.root || k === T.zero || line) {
      if (t === 0) w[j] = T.zero; else if (t === 1) w[j] = T.root;
      else w[j] = (line ?? (risen.length ? risen : T.lines)[Math.floor(tr() * (risen.length || T.lines.length))])[t - 2];
    }
    return foeTierOf(t);
  }));
  // 방패 대응병: a host short of them trades a few of its plainer men for the realm's own (never in the very first fights)
  if (!boss && !kind && !lopsided && n >= FOES.breakersFrom) {
    let short = Math.round(total * FOES.breakers) - waves.flat().filter((k) => foeBreak(k) > 1).length;
    const spots = waves.flatMap((w, i) => w.map((k, j) => ({ i, j, k }))).filter((s) => foeBreak(s.k) <= 1 && tiers[s.i][s.j] === 1 && (foeLine(s.k) || s.k === T.root)).sort((p, q) => Number(!!foeLine(q.k)) - Number(!!foeLine(p.k)));
    for (; short > 0 && spots.length; short--) { const s = spots.splice(Math.floor(tr() * Math.min(spots.length, short * 2)), 1)[0]; waves[s.i][s.j] = BREAKER[realm]; }
  }
  if (boss) { waves[waves.length - 1].push(R.boss); tiers[tiers.length - 1].push(foeTiers(n)[1]); }
  if (kind) { waves[waves.length - 1].push(foeAt(kind.captain, 3, mixRand)); tiers[tiers.length - 1].push(3); }
  return lopsided ? { waves, tiers, lopsided } : { waves, tiers };
}

/** `host`: the dead as scouted (hostFor); by default drawn from the seed. */
export function startBattle(island: Island, army: Army, seed: number, boss = false, elite: boolean | EliteKind = false, goal?: GoalKind, host?: Host, mode?: BattleMode): Battle {
  const realm=realmOf(army.route);
  if (inlandRealm(realm) && !island.continental) island = makeContinentalBattlefield(island.seed,island.field,mode,boss,realm);
  const kind = typeof elite === 'string' ? ELITES[elite] : null;
  const n = routeStage(army.route);
  const { waves, tiers } = host ? structuredClone(host) : hostFor(island.field, hostStage(army.route), seed, boss, elite, goal, realmOf(army.route), growthStep(army.route.chapter, army.route.row), mode, army.route);
  const mixRand = rng(seed * 31 + 11); // the huts and a goal's own setup
  const b: Battle = {
    island, n, realm: realmOf(army.route), level: army.level ?? 1, foeMight: (army.route.chapter > 1 ? FOES.laterMight : 1) * (boss ? 1 : pressAt(army.route.chapter, army.route.row)) * stageMight(hostStage(army.route)) * (FOES.realmMight[realmOf(army.route)] ?? 1), boss, elite: !!elite, captain: kind ? waves[waves.length - 1].length - 1 : -1, waves, tiers, wave: 0, nextWave: BATTLE.firstWave, t: 0, units: [], phase: 'fight', fog: new Set(), fogUntil: Infinity,
    events: [], tally: newTally(), won: null, rand: rng(seed), nextId: 1, relics: new Set(army.relics ?? []), fury: 0, drumUntil: 0,
  };
  // the army starts together at its camp: the heroes and the soldiers mustered (대기 stays behind); the hurt at CAMPAIGN.injury
  const home = island.camp;
  for (const h of army.heroes.filter((x) => (x.squad ?? 1) > 0)) { // a hero at camp (대기) stays behind, as a soldier
    const u = addUnit(b, 'ally', h.kind, home, true, h.id, heroPower(h, army.route.chapter) * (h.hurt ? CAMPAIGN.injury : 1));
    if (h.hurt) u.wounded = true;
    u.perks = new Set(h.perks);
    const def = heroDef(h.id);
    if (def) { u.hk = def.key; u.merit = meritOf(h, rel(b, 'seal'), army.perk === 'command'); u.hReady = (def.every ?? 0) * 0.35; }
    const body = heroBody(h.id);
    if (body) { u.hb = body; u.hp = u.maxHp *= body.hp; }
  }
  for (const s of army.soldiers.filter((x) => (x.squad ?? 1) > 0)) { const u = addUnit(b, 'ally', s.kind, home, false, s.id, s.star ? MASTERY.power : 1, s.equipment); traitUnit(u, soldierMods(army.seed, s)); u.blood = s.traits?.includes('bloodthirsty'); u.giant = s.traits?.includes('giant'); if (s.hurt) { u.wounded = true; u.woundAt = s.wound; } if (s.star) u.star = true; } // 기질 · 흉터 · 부상의 종류 (a soldier's wound is its own kind)
  for (const u of b.units) {
    if (u.side !== 'ally') continue; // heroes too: a relic goes by what a unit does, not by rank
    const st = UNITS[u.kind];
    if (rel(b, 'canteen') && meleeClass(u.kind)) u.hp = u.maxHp *= 1.1;
    if (rel(b, 'warhorse') && !u.hero && st.mounted) u.hp = u.maxHp *= 1.2; // 군마 혈통서
    if (rel(b, 'javQuiver') && u.ammo !== undefined) u.ammo++;
    if (rel(b, 'horn') && st.ranged && st.ammo === undefined) u.highShot = true; // 활·석궁만: 투척은 원거리 효과를 받지 않음
    if (st.ranged && st.ammo === undefined) u.relicRange = 0;
  }
  for (const u of b.units) if (u.side === 'ally') {
    u.form = 'square'; // every fight starts with each squad drawn up in its own 방진 …
    u.squad = Math.min(squadSlots(capsAt(army.route.chapter, army.route.row).muster), u.hero ? army.heroes.find((h) => h.id === u.armyId)?.squad ?? 1 : army.soldiers.find((s) => s.id === u.armyId)?.squad ?? 1); // a squad no longer open: the last open one
    if (u.hero) u.look = army.heroes.find((h) => h.id === u.armyId)?.look;
  }
  { // 총대장
    const c = commanderOf(army), u = c && b.units.find((x) => x.hero && x.armyId === c.id);
    if (u?.hk) b.cmd = { way: COMMAND_OF[u.hk], id: u.id, strong: (u.merit ?? 0) >= 1 };
    if (b.cmd?.way === 'rotate') for (const x of b.units) if (x.side === 'ally') { const k = 1 - COMMAND_FX.rotate.hp; x.hp *= k; x.maxHp *= k; }
  }
  setDoctrine(b, army); // 교리: once every soldier sent in stands on the field
  squadMake(b); // 순혈·혼성 군기: what each squad is made of
  musterSquads(b);
  for (const u of b.units) if (u.side === 'ally') u.form = 'base'; // … but stands 자유 from then on: the next order keeps the block as it is, not a formation
  b.tactics = boss ? [] : rollTactics(n, seed, goal ? undefined : mode, asc(army.level, 6));
  b.wits = boss || goal || mode ? [] : witsAt(army.level ?? 1, b.realm);
  if (goal) setGoal(b, goal, mixRand);
  else if (mode && !boss && !elite) setMode(b, mode);
  if (!goal && !boss && b.mode !== 'breach' && b.mode !== 'escort') setHuts(b, mixRand);
  setFeatures(b);
  if (army.perk === 'prisoners' || (army.relics ?? []).includes('prisoners')) b.felled = []; // 포로 징집: who fell, for the few taken after a won fight
  return b;
}

/** The start of a fight: each squad in its own square, side by side across the way the foe will come, open ground between them.
 *  A square that would stand off the camp's ground (over a drop, in the sea) is drawn in toward the camp. */
function musterSquads(b: Battle) {
  const camp = b.island.camp, c = toWorld(camp), allies = b.units.filter((u) => u.side === 'ally');
  const squads = [...new Set(allies.map((u) => u.squad ?? 1))].sort((x, y) => x - y).map((q) => allies.filter((u) => (u.squad ?? 1) === q));
  const threat = toWorld(nearestThreat(b, camp));
  let fx = threat.x - c.x, fz = threat.z - c.z;
  const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
  const px = -fz, pz = fx;
  const width = (n: number) => Math.ceil(Math.sqrt(n)) * FORM.gap;
  const total = squads.reduce((a, s) => a + width(s.length), 0) + FORM.squadGap * (squads.length - 1);
  const ok = (t: Tile | undefined) => !!t && !t.wall && !t.tree && (t === camp || (t.h === camp.h && dist(t, camp) <= 3));
  let along = -total / 2;
  for (const s of squads) {
    const w = width(s.length), off = along + w / 2;
    along += w + FORM.squadGap;
    let at = c;
    for (const k of [1, 0.75, 0.5, 0.3, 0]) {
      const p = { x: c.x + px * off * k, z: c.z + pz * off * k };
      if (ok(tileAt(b, p.x, p.z))) { at = p; break; }
    }
    order(b, s.map((u) => u.id), at, true);
  }
}

/** 오두막: a few homes between the camp and the graves, apart from each other. */
/** 지형물 per field: how many of each (a fraction is a chance of one). The raiders pitch a tent where they came ashore. */
const FEATURES: Record<Field, Partial<Record<FeatureKind, number>>> = {
  coast: { wall: 1, log: 1, tower: 0.35 },
  plain: { wall: 2, log: 0.5, tower: 0.35 },
  openfield: { wall: 1, tower: 0.25 },
  meadow: { wall: 2, log: 1, tower: 0.3 },
  pass: { wallCorner: 1, wall: 1, log: 0.5, tower: 0.25 },
  forest: { log: 3, logCross: 1, tower: 0.2 },
  marsh: { log: 2, logCross: 0.5 },
  town: {},
};
/** Each kind's solid footprint along its length (x), as circles: offset, radius. */
const FOOT: Record<FeatureKind, [number, number][]> = {
  wall: [[-0.5, 0.2], [0, 0.2], [0.5, 0.2]],
  wallCorner: [[0, 0.45]],
  log: [[-0.5, 0.22], [0, 0.24], [0.5, 0.22]],
  logCross: [[-0.5, 0.26], [0, 0.3], [0.5, 0.26]],
  tower: [[0, 0.6]],
  tent: [[0, 0.6]],
  bonfire: [], // purely decorative: no collision or gameplay effect
  well: [[0, 0.42]], woodpile: [[-0.25, 0.3], [0.25, 0.3]], haystack: [[0, 0.4]], stall: [[0, 0.48]],
  netRack: [[-0.45, 0.14], [0, 0.14], [0.45, 0.14]], fishRack: [[-0.3, 0.2], [0.3, 0.2]], rowboat: [[-0.38, 0.3], [0.3, 0.3]], posts: [[0, 0.3]],
  barricade: [[-0.42, 0.3], [0, 0.3], [0.42, 0.3]], spikes: [[-0.42, 0.26], [0, 0.26], [0.42, 0.26]],
};
/** A village's odds and ends: one by most homes; the north's raided shore gets the fishers' gear. */
const YARD: FeatureKind[] = ['well', 'woodpile', 'haystack', 'stall', 'woodpile', 'haystack'];
const SHORE: FeatureKind[] = ['netRack', 'fishRack', 'rowboat', 'posts'];

function setFeatures(b: Battle) {
  const r = rng(b.island.seed * 977 + 5), isl = b.island;
  const keep = new Set<Tile>();
  const near = (t: Tile, n: number) => { for (const o of isl.tiles.values()) if (dist(o, t) <= n) keep.add(o); };
  near(isl.camp, 1);
  for (const g of isl.graves) near(g, 1);
  if (b.shrine) near(b.shrine.tile, 1);
  if (b.flag) near(b.flag.tile, 2);
  for (const h of b.huts ?? []) keep.add(h.tile);
  for (const p of b.cart?.path ?? []) { const t = tileAt(b, p.x, p.z); if (t) near(t, 0); }
  const open = [...isl.tiles.values()].filter((t) => !keep.has(t) && !t.tree && !t.wall && !t.mud && t.ramp < 0 && !t.coast);
  const out: Feature[] = [];
  const rampAt = [...isl.tiles.values()].filter((t) => t.ramp >= 0).map(toWorld);
  /** The thing's footprint at a spot and turn, if it all stands on tile t, clear of slopes and off a cliff's lip. */
  const fits = (kind: FeatureKind, t: Tile, x: number, z: number, turn: number) => {
    const parts = FOOT[kind].map(([d, rad]) => ({ x: x + Math.cos(turn) * d, z: z + Math.sin(turn) * d, r: rad }));
    if (!parts.every((p) => tileAt(b, p.x + (p.x - x) * 0.6, p.z + (p.z - z) * 0.6) === t)) return null; // all of it on its own tile
    if (parts.some((p) => rampAt.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 2.1 + p.r))) return null; // never in the way up a slope
    if (!parts.every((p) => [0, 1, 2, 3, 4, 5].every((k) => { const o = tileAt(b, p.x + Math.cos(k * 1.047) * (p.r + 0.3), p.z + Math.sin(k * 1.047) * (p.r + 0.3)); return !!o && (o.h === t.h || linked(o, t)); }))) return null; // nor on a cliff's lip
    if (out.some((f) => f.parts.some((q) => parts.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < p.r + q.r + 0.5)))) return null; // nor up against another
    return parts;
  };
  const take = (t: Tile, pool: Tile[]) => {
    if (pool.includes(t)) pool.splice(pool.indexOf(t), 1);
    if (open.includes(t)) open.splice(open.indexOf(t), 1); // one thing to a tile, whichever list it came from
  };
  const put = (kind: FeatureKind, pool: Tile[], turnTo?: (x: number, z: number) => number) => {
    for (let tries = 0; tries < 12 && pool.length; tries++) {
      const t = pool[Math.floor(r() * pool.length)], c = toWorld(t);
      const ox = (r() - 0.5) * 0.5, oz = (r() - 0.5) * 0.5, x = c.x + ox, z = c.z + oz, turn = turnTo ? turnTo(x, z) : r() * Math.PI;
      const parts = fits(kind, t, x, z, turn);
      if (!parts) continue;
      out.push({ kind, x, z, turn, parts });
      take(t, pool);
      return true;
    }
    return false;
  };
  /** 바리케이드: a few barricades in a loose ring round a spot, each lying across the way out from it (none in the way of the others). */
  const guard = (at: { x: number; z: number }, pool: Tile[], n: number) => {
    const across = (x: number, z: number) => Math.atan2(z - at.z, x - at.x) + Math.PI / 2;
    const used: number[] = [];
    for (let k = 0; k < n && pool.length; k++) {
      const spread = pool.filter((t) => { const c = toWorld(t), a = Math.atan2(c.z - at.z, c.x - at.x); return used.every((u) => Math.abs(Math.atan2(Math.sin(a - u), Math.cos(a - u))) > 0.9); });
      const kind: FeatureKind = r() < 0.5 ? 'barricade' : 'spikes';
      if (!put(kind, spread.length ? spread : pool, across)) continue;
      const f = out[out.length - 1]; used.push(Math.atan2(f.z - at.z, f.x - at.x));
      const t = tileAt(b, f.x, f.z); if (t) take(t, pool);
    }
  };
  for (const [kind, n] of Object.entries(FEATURES[isl.field]) as [FeatureKind, number][])
    for (let k = n; k > 0; k--) if (k >= 1 || r() < k) put(kind, open);
  // 포위망: barricades round the middle where the army stands; 고지 사수: a few on the hilltop (both only things to stand behind)
  if (b.mode === 'ring' || b.mode === 'height') {
    const c = toWorld(isl.camp);
    const ring = [...isl.tiles.values()].filter((t) => (b.mode === 'height' ? dist(t, isl.camp) >= 1 && dist(t, isl.camp) <= 2 && t.h === isl.camp.h : dist(t, isl.camp) === 2) && !t.wall && !t.tree && !t.mud && t.ramp < 0);
    guard(c, ring, b.mode === 'ring' ? 4 + Math.floor(r() * 2) : 2 + Math.floor(r() * 2));
  }
  if (b.realm !== 'dead' && isl.graves.length) { // the raiders' tent, a little inland of where the first boat comes in (inland: the host's camp by its first way in, or on its fort's hill)
    const g = isl.graves[0];
    const dry = (n: number) => [...isl.tiles.values()].filter((t) => dist(t, g) === n && !t.coast && !t.tree && !t.wall && !t.mud && t.ramp < 0); // never on the shore's edge: it would hang over the water
    const pool = dry(2);
    put('tent', pool.length ? pool : dry(3));
    const tent = out.find((f) => f.kind === 'tent');
    if (tent) { // 침략자 진영: spiked barricades about the tent, lying across the ways in
      const used: number[] = [];
      for (let k = 0, n = 2 + Math.floor(r() * 2); k < 12 && used.length < n; k++) {
        const a = r() * Math.PI * 2, d = 1.9 + r() * 0.4, x = tent.x + Math.cos(a) * d, z = tent.z + Math.sin(a) * d, t = tileAt(b, x, z);
        if (!t || t.wall || t.tree || t.mud || t.ramp >= 0 || used.some((u) => Math.abs(Math.atan2(Math.sin(a - u), Math.cos(a - u))) < 1.1)) continue;
        const turn = a + Math.PI / 2, parts = fits('spikes', t, x, z, turn);
        if (!parts) continue;
        out.push({ kind: 'spikes', x, z, turn, parts }); used.push(a);
      }
    }
  }
  // the village: a well, a woodpile or a haystack by most homes, and a stall or two between a town's houses
  const yardPool = (t: Tile) => open.filter((o) => dist(o, t) === 1);
  for (const h of b.huts ?? []) if (r() < 0.75) put(YARD[Math.floor(r() * YARD.length)], yardPool(h.tile));
  const houses = [...isl.tiles.values()].filter((t) => t.wall);
  for (let k = houses.length ? 2 + Math.floor(r() * 2) : 0; k > 0; k--) put(YARD[Math.floor(r() * YARD.length)], open.filter((o) => houses.some((hh) => dist(o, hh) === 1)));
  if (b.realm !== 'dead') { // the fishers' gear a tile in from the shore, where the raiders came through
    const shore = open.filter((o) => isl.graves.every((g) => dist(o, g) >= 2) && [...isl.tiles.values()].some((c) => c.coast && dist(c, o) === 1));
    for (let k = 2 + Math.floor(r() * 2) + (isl.field === 'town' ? 2 : 0); k > 0; k--) put(SHORE[Math.floor(r() * SHORE.length)], shore);
  }
  if (b.realm !== 'dead') { // a decorative campfire in the open, away from the main routes
    const mid = open.filter((t) => dist(t, isl.camp) >= 3 && isl.graves.every((g) => dist(t, g) >= 3) && out.every((f) => Math.hypot(f.x - toWorld(t).x, f.z - toWorld(t).z) > 6));
    const count = isl.field === 'coast' || isl.field === 'town' ? 2 : 1;
    for (let k = count; k > 0; k--) {
      put('bonfire', mid.length ? mid : open);
      const last = out[out.length - 1];
      if (last?.kind === 'bonfire') for (let i = mid.length - 1; i >= 0; i--) { const c = toWorld(mid[i]); if (Math.hypot(c.x - last.x, c.z - last.z) < 7) mid.splice(i, 1); }
    }
  }
  if (out.length) b.features = out;
}

function setHuts(b: Battle, r: () => number) {
  const { camp, graves } = b.island, n = HUTS.count[0] + Math.floor(r() * (HUTS.count[1] - HUTS.count[0] + 1));
  // Only place huts on ground reachable from camp; keep a clear gap between homes.
  const reach = new Set<Tile>([camp]), todo = [camp];
  while (todo.length) for (const m of steps(b.island, todo.pop()!)) if (!reach.has(m)) { reach.add(m); todo.push(m); }
  const ok = [...reach].filter((t) => !t.wall && !t.tree && t.ramp < 0 && dist(t, camp) >= 3 && graves.every((g) => dist(t, g) >= 2));
  const max = Math.round(HUTS.hp * (1 + 0.08 * (b.n - 1)));
  b.huts = [];
  for (let i = 0; i < n && ok.length; i++) {
    const far = ok.filter((t) => b.huts!.every((h) => dist(t, h.tile) >= 3));
    const from = far.length ? far : ok;
    const t = from[Math.floor(r() * from.length)];
    ok.splice(ok.indexOf(t), 1);
    b.huts.push({ ...toWorld(t), tile: t, hp: max, max });
  }
}
/** A goal island's own setup. */
function setGoal(b: Battle, goal: GoalKind, r: () => number) {
  b.goal = goal;
  const graves = b.island.graves;
  if (goal === 'seal') { // no waves: the dead keep coming out of every grave not yet shut, until the lot have come
    b.seals = graves.map(() => 0);
    b.pool = b.waves.flatMap((w, i) => w.map((k, j): [UnitKind, number] => [k, b.tiers[i][j]]));
    b.sealLeft = b.pool.length;
    b.waves = []; b.tiers = [];
    b.nextBatch = 0;
  }
  if (goal === 'hunt') { // three shamans, marked, wait back at the graves behind the wall of the dead
    const tier = Math.max(...b.tiers.flat(), 1);
    for (let i = 0; i < 3; i++) {
      const gi = i % graves.length, g = graves[gi], u = addUnit(b, 'enemy', REALMS[b.realm].herald, g, false, 0, foePower('shaman', tier) * GOAL.huntPower * FOES.might);
      u.tier = tier; u.marked = true; u.huntGrave = gi;
      // it waits part of the way in from its grave, on open ground of the same island the army can walk to
      const gw = toWorld(g), cw = toWorld(b.island.camp), want = { x: cw.x + (gw.x - cw.x) * GOAL.huntAt, z: cw.z + (gw.z - cw.z) * GOAL.huntAt };
      const spot = GOAL.huntAt >= 1 ? g : [...b.island.tiles.values()].filter((t) => !t.wall && !t.tree && t.ramp < 0 && dist(t, b.island.camp) >= 4).reduce((m, t) => { const w = toWorld(t), v = toWorld(m); return Math.hypot(w.x - want.x, w.z - want.z) < Math.hypot(v.x - want.x, v.z - want.z) ? t : m; }, g);
      u.home = toWorld(spot);
      place(b, u, u.home.x + Math.cos(i * 2.1) * 0.6 + (r() - 0.5) * 0.2, u.home.z + Math.sin(i * 2.1) * 0.6);
      // its guard: spears between it and the army, so riders alone cannot run it down
      const T = FOE_TREES[b.realm], spear = [T.root, ...T.lines.flat()].find((k) => UNITS[k].antiCharge) ?? T.root;
      const hx = cw.x - u.home.x, hz = cw.z - u.home.z, hl = Math.hypot(hx, hz) || 1;
      for (let k = 0; k < GOAL.huntEscort; k++) {
        const e = addUnit(b, 'enemy', spear, spot, false, 0, foePower(spear, tier) * FOES.might);
        e.tier = foeLine(spear) ? 1 : tier; e.home = u.home; e.braced = true;
        const side = (k - (GOAL.huntEscort - 1) / 2) * 0.8;
        place(b, e, u.home.x + (hx / hl) * 0.9 - (hz / hl) * side, u.home.z + (hz / hl) * 0.9 + (hx / hl) * side);
      }
    }
  }
  if (goal === 'hold') { // the chapel stands between the camp and the graves, nearer the camp, and never on a grave's doorstep
    const c = toWorld(b.island.camp), gs = graves.map(toWorld);
    const gx = gs.reduce((a, g) => a + g.x, 0) / gs.length, gz = gs.reduce((a, g) => a + g.z, 0) / gs.length;
    const mid = { x: c.x + (gx - c.x) * GOAL.shrineToward, z: c.z + (gz - c.z) * GOAL.shrineToward };
    const open = [...b.island.tiles.values()].filter((t) => !t.wall && !t.tree && t.ramp < 0 && t !== b.island.camp && !graves.includes(t));
    const room = (t: Tile) => Math.min(...gs.map((g) => d2(toWorld(t), g)));
    // well inland: every tile within two of it is land, the nearest ring level and clear, so the chapel and its palisade never hang out over the water
    const all = [...b.island.tiles.values()];
    const inland = (t: Tile) => { const ring = all.filter((x) => dist(x, t) <= 2); return ring.length >= 19 && ring.every((x) => dist(x, t) > 1 || (!x.wall && x.ramp < 0 && x.h === t.h)); };
    const clear = open.filter((t) => room(t) >= GOAL.shrineGraveGap && inland(t));
    const pool = clear.length ? clear : [open.reduce((best, t) => (room(t) > room(best) ? t : best))]; // a small island: as far from every grave as it allows
    const tile = pool.reduce((best, t) => (d2(toWorld(t), mid) < d2(toWorld(best), mid) ? t : best));
    const max = Math.round(GOAL.shrineHp * (1 + 0.08 * (b.n - 1)));
    b.shrine = { ...toWorld(tile), tile, hp: max, max };
    // a palisade in an arc across the side the foe comes from, an open gate straight down the middle, the back left open
    const sw = toWorld(tile), face = Math.atan2(gz - sw.z, gx - sw.x);
    const level = (x: number, z: number) => { const t = tileAt(b, x, z), out = tileAt(b, sw.x + (x - sw.x) * 1.35, sw.z + (z - sw.z) * 1.35); return !!t && !!out && !out.wall && !t.wall && !t.tree && t.ramp < 0 && t.h === tile.h && !graves.includes(t) && Math.hypot(x - c.x, z - c.z) > 1.2; };
    b.props ??= [];
    for (const deg of [-100, -78, -56, -34, 34, 56, 78, 100]) {
      const a = face + (deg * Math.PI) / 180, x = sw.x + Math.cos(a) * GOAL.shrineStakes, z = sw.z + Math.sin(a) * GOAL.shrineStakes;
      if (level(x, z)) b.props.push({ x, z, r: MODE.stakeRadius, kind: Math.abs(deg) === 100 ? 'corner' : 'stakes', turn: -a });
    }
  }
}

/** 전투 유형's own setup: the defenders at their posts, or the cart on its road. 고지 사수 and 포위망 are set out by the island (makeIsland). */
function setMode(b: Battle, mode: BattleMode) {
  b.mode = mode;
  const camp = b.island.camp, c = toWorld(camp);
  if (mode === 'breach') { // the whole host already holds the highest of the graves: a ring of blades all round inside the palisade, bows on an inner ring, the chief by the flag
    const fort = b.island.hillFort ? b.island.graves[0] : b.island.graves.reduce((a, t) => (t.h > a.h ? t : a)), f = toWorld(fort);
    const len = Math.hypot(c.x - f.x, c.z - f.z) || 1, dx = (c.x - f.x) / len, dz = (c.z - f.z) / len;
    b.flag = { ...f, tile: fort, held: 0 };
    const flat = (x: number, z: number) => { const t = tileAt(b, x, z); return !!t && !t.wall && !t.tree && (t === fort || (t.h === fort.h && linked(t, fort)) || (t.h === fort.h && dist(t, fort) <= 3)); };
    // ...and not on a cliff's lip: the ground all round it is the same level, so nothing hangs over a drop
    // ...nor in the way up: clear of every ramp, so the palisade and the stores never shut a way onto the hill
    const ramps = [...b.island.tiles.values()].filter((t) => t.ramp >= 0).map(toWorld);
    const level = (x: number, z: number) => flat(x, z) && ramps.every((c) => Math.hypot(c.x - x, c.z - z) > 2.1) && [0, 1, 2, 3, 4, 5, 6, 7].every((k) => { const o = tileAt(b, x + Math.cos(k * 0.785) * 0.55, z + Math.sin(k * 0.785) * 0.55), t = tileAt(b, x, z)!; return !!o && (o.h === t.h || linked(o, t)); });
    // ...nor across the way from the top of any ramp onto the hill to the flag: that lane is left open
    const climbs = [...b.island.tiles.values()].filter((t) => {
      if (t.ramp < 0 || t.h !== fort.h - 1) return false;
      const top = b.island.tiles.get(key({ q: t.q + DIRS[t.ramp].q, r: t.r + DIRS[t.ramp].r }));
      return !!top && top.h === fort.h && dist(top, fort) <= 4;
    }).map(toWorld);
    const lane = (x: number, z: number, r: number) => climbs.every((w) => {
      const lx = f.x - w.x, lz = f.z - w.z, l2 = lx * lx + lz * lz || 1, k = Math.max(0, Math.min(1, ((x - w.x) * lx + (z - w.z) * lz) / l2));
      return Math.hypot(x - w.x - lx * k, z - w.z - lz * k) > r + MODE.laneClear;
    });
    const front0 = Math.atan2(dz, dx);
    // each camp its own outline: stretched one way or another, its line bulging and pulled in, its wall reaching round
    // further or less, a section here and there fallen (seeded by the island, apart from the battle's own dice)
    const cr = rng(b.island.seed * 7 + 3), stretch = 1 + cr() * 0.5, axis = cr() * Math.PI, wob = [0, 1, 2].map(() => ({ k: 2 + Math.floor(cr() * 3), amp: 0.04 + cr() * 0.07, ph: cr() * 6.283 }));
    const shapeRaw = (a: number) => 1 + (stretch - 1) * Math.cos(a - axis) ** 2 + wob.reduce((m, w) => m + w.amp * Math.cos(w.k * a + w.ph), 0);
    let shapeMin = Infinity; for (let i = 0; i < 72; i++) shapeMin = Math.min(shapeMin, shapeRaw((i * Math.PI) / 36));
    const shape = (a: number) => shapeRaw(a) / shapeMin; // never pulled in tighter than the round camp: the ranks still fit
    const all = b.waves.flatMap((w, i) => w.map((k, j) => ({ k, tier: b.tiers[i][j] })));
    const units = all.map(({ k, tier }) => { const u = addUnit(b, 'enemy', k, fort, false, 0, foePower(k, tier) * FOES.might); u.tier = tier; return u; });
    const chief = units.length >= 2 ? units.reduce((a, u) => (u.tier * 1e3 + u.maxHp > a.tier * 1e3 + a.maxHp ? u : a)) : null;
    if (chief) chief.leader = true;
    // rings round the flag, as many as the host needs: bows on the inner ones, blades outside them, each ring a pace and more apart
    // (a big host makes a big camp: the rings, the palisade and the stores all stand further out)
    const rest = units.filter((u) => u !== chief);
    const bows = rest.filter((u) => UNITS[u.kind].ranged), blades = rest.filter((u) => !UNITS[u.kind].ranged);
    const ringsFor = (list: Unit[], start: number) => {
      const out: { r: number; who: Unit[] }[] = [];
      for (let r = start, i = 0; i < list.length; r += MODE.ringStep) {
        const cap = Math.max(1, Math.floor((2 * Math.PI * r) / MODE.guardGap));
        out.push({ r, who: list.slice(i, i + cap) }); i += cap;
      }
      return out;
    };
    const bowRings = ringsFor(bows, MODE.bowRing);
    const rings = [...bowRings, ...ringsFor(blades, Math.max(MODE.guardRing, (bowRings.at(-1)?.r ?? 0) + MODE.ringStep))];
    const outer = rings.reduce((m, g) => Math.max(m, g.r), MODE.guardRing);
    const stakeRing = Math.min(MODE.stakeMax, Math.max(MODE.stakeRing, outer + MODE.stakeGap)), crateRing = stakeRing - (MODE.stakeRing - MODE.crateRing);
    rings.forEach((g, gi) => g.who.forEach((u, i) => {
      const a = front0 + (2 * Math.PI * (i + (gi % 2) * 0.5)) / g.who.length; // evenly all round, one facing the camp; the next ring between them
      let r = g.r * shape(a);
      while (r > 0.3 && !level(f.x + Math.cos(a) * r, f.z + Math.sin(a) * r)) r *= 0.8; // a cliff edge pulls that post in
      place(b, u, f.x + Math.cos(a) * r, f.z + Math.sin(a) * r);
      u.facing = Math.atan2(Math.cos(a), Math.sin(a)); // looking out
    }));
    if (chief) { place(b, chief, f.x - dx * 0.45, f.z - dz * 0.45); chief.facing = Math.atan2(dx, dz); }
    for (const u of units) {
      u.home = { x: u.x, z: u.z }; u.guard = true;
      u.guardRole = u === chief ? 'reserve' : UNITS[u.kind].ranged ? 'shooter' : 'reserve';
    }
    // Keep the chief and most melee defenders on the flag. A mobile detachment
    // makes long-range attrition risky; a shield screen moves only a few paces.
    const foot = units.filter(u => u !== chief && !UNITS[u.kind].ranged);
    const raid = [...foot].sort((a,b) => UNITS[b.kind].speed - UNITS[a.kind].speed || a.id-b.id);
    const n = Math.min(raid.length, Math.max(1, Math.floor(foot.length / 3)));
    raid.slice(0,n).forEach(u => u.guardRole = 'sortie');
    if (units.length === 1) units[0].guardRole = UNITS[units[0].kind].ranged ? 'shooter' : 'sortie';
    const screens = raid.slice(n).filter(u => kitOf(u).shield !== undefined);
    screens.slice(0, Math.floor(foot.length / 3)).forEach(u => u.guardRole = 'screen');
    // the position dressed: palisade sections in an arc across the front, an open gate in the middle (only its two posts are solid), corners at the ends, stores piled at the sides
    b.props = [];
    const at = (deg: number, r = stakeRing) => { const a = front0 + (deg * Math.PI) / 180, R = r * shape(a); return { a, x: f.x + Math.cos(a) * R, z: f.z + Math.sin(a) * R }; };
    // the gate looks down the way up: toward the nearest ramp that climbs onto the hilltop (straight at the camp when there is none)
    const ways = [...b.island.tiles.values()].filter((t) => t.ramp >= 0 && t.h === fort.h - 1 && dist(t, fort) <= 4).map(toWorld);
    const way = ways.sort((p, q) => Math.hypot(p.x - f.x, p.z - f.z) - Math.hypot(q.x - f.x, q.z - f.z))[0];
    let gr = stakeRing, ga = 0;
    if (way) { ga = ((Math.atan2(way.z - f.z, way.x - f.x) - front0) * 180) / Math.PI; gr = Math.min(stakeRing, (Math.hypot(way.x - f.x, way.z - f.z) - 1.7) / shape(front0 + (ga * Math.PI) / 180)); }
    const g = at(ga, gr), tx = -Math.sin(g.a), tz = Math.cos(g.a);
    const gateFits = flat(g.x, g.z) && [-1, 1].every((s) => flat(g.x + tx * s * MODE.gatePost, g.z + tz * s * MODE.gatePost) && lane(g.x + tx * s * MODE.gatePost, g.z + tz * s * MODE.gatePost, MODE.postRadius + 0.3 - MODE.laneClear));
    if (gateFits) {
      b.props.push({ x: g.x, z: g.z, r: 0, kind: 'gate', turn: -g.a });
      for (const s of [-1, 1]) b.props.push({ x: g.x + tx * s * MODE.gatePost, z: g.z + tz * s * MODE.gatePost, r: MODE.postRadius, kind: 'post', turn: 0 });
    }
    // palisade sections a section's width apart whatever the camp's size; a big camp's wall reaches further round its sides
    // the wall runs round from the gate to either side as far as this camp's (and a big camp further); its sections stay
    // a section's width apart along the line however far out it bulges; now and then one has fallen and leaves a gap
    const spanOf = () => 80 + cr() * 60 + (stakeRing > MODE.stakeRing + 0.3 ? 25 : 0);
    const first = 36 * MODE.stakeRing / stakeRing, stepDeg = 27 * MODE.stakeRing / stakeRing;
    let span = 90;
    for (const side of [-1, 1]) {
      const end = spanOf(); span = Math.max(span, end);
      const degs: number[] = [];
      for (let d = first; d < end - stepDeg * 0.4; d += stepDeg / shape(front0 + ((ga + side * d) * Math.PI) / 180)) degs.push(d);
      degs.push(end);
      degs.forEach((d, i) => {
        if (i > 0 && i < degs.length - 1 && cr() < 0.12) return; // fallen: a gap in the wall
        const { a, x, z } = at(ga + side * d);
        if (level(x, z) && lane(x, z, MODE.stakeRadius)) b.props!.push({ x, z, r: MODE.stakeRadius, kind: i === degs.length - 1 ? 'corner' : 'stakes', turn: -a });
      });
    }
    const stores: [number, 'crate' | 'barrel'][] = [[122 + span - 90, 'crate'], [-122 - span + 90, 'barrel'], [152, 'crate'], [-152, 'crate'], [180, 'barrel']];
    if (rest.length > 16) stores.push([137 + (span - 90) / 2, 'barrel'], [-137 - (span - 90) / 2, 'crate'], [166, 'crate'], [-166, 'barrel']);
    stores.forEach(([deg, kind], i) => {
      const a = front0 + ((deg + ga) * Math.PI) / 180, R = crateRing * shape(a), x = f.x + Math.cos(a) * R, z = f.z + Math.sin(a) * R;
      if (level(x, z) && lane(x, z, MODE.crateRadius)) b.props!.push({ x, z, r: MODE.crateRadius, kind, turn: i * 0.7 });
    });
    b.wave = b.waves.length;
  }
  if (mode === 'escort') { // the cart rolls from beside the camp to the far end of the island, away from where the foe comes out
    const goal = (t: Tile) => !t.wall && t.ramp < 0 && dist(t, camp) >= 6 && b.island.graves.every((g) => dist(t, g) >= 3);
    const ends = [...b.island.tiles.values()].filter(goal).sort((x, y) => dist(y, camp) - dist(x, camp));
    const road = (ends.length ? walk(b.island, camp, (t) => t === ends[0]) : null) ?? walk(b.island, camp, (t) => dist(t, camp) >= 5) ?? [];
    const path = [c, ...road.map(toWorld)];
    const max = Math.round(MODE.cartHp * (1 + 0.08 * (b.n - 1)));
    const at = path[Math.min(1, path.length - 1)];
    b.shrine = { x: (c.x + at.x) / 2, z: (c.z + at.z) / 2, tile: camp, hp: max, max };
    b.cart = { path, i: 1 };
    clearCart(b); // the squads mustered before it was wheeled out: none of them stands inside it
  }
}

/** Where a wave comes from: its grave, or for 포위망 several of the ways in at once. */
export function wavePoints(b: Pick<Battle, 'mode' | 'island' | 'waves' | 'tactics'>, wave: number): number[] {
  const n = b.island.graves.length;
  if (b.mode === 'ring' && n >= 2) {
    if (wave >= b.waves.length - 1 && wave >= 2) return [...Array(n).keys()];
    const half = Math.ceil(n / 2);
    return [...Array(n).keys()].filter((i) => (i % 2 === wave % 2) || n === 1).slice(0, half);
  }
  return [wave % n];
}

/** How a 전투 유형 stands: done (won), lost, and a short line for the HUD. */
export function modeState(b: Battle): { done: boolean; lost: boolean; text: string } {
  const foes = b.units.filter((u) => alive(u) && u.side === 'enemy');
  const cleared = !foes.length && b.wave >= b.waves.length;
  if (b.mode === 'breach') {
    const f = b.flag!;
    return { done: cleared || f.held >= MODE.flagTime, lost: false, text: `⚑ 깃발 ${Math.floor((100 * Math.min(f.held, MODE.flagTime)) / MODE.flagTime)}% · 수비대 ${foes.length}` };
  }
  if (b.mode === 'escort') {
    const p = b.cart!, sh = b.shrine!;
    const status = p.i >= p.path.length ? '도착' : foes.some((u) => u.rising <= 0 && d2(u, sh) <= MODE.cartBlock) ? '적군 방해 중' : b.units.some((u) => alive(u) && u.side === 'ally' && d2(u, sh) <= MODE.cartNear) ? '이동 중' : '호위 병력 필요';
    return { done: p.i >= p.path.length, lost: sh.hp <= 0, text: `⛟ ${status} · ${Math.round(100 * cartProgress(b))}% · 내구 ${Math.ceil((100 * sh.hp) / sh.max)}%` };
  }
  return { done: cleared, lost: false, text: `${MODES[b.mode!].icon} ${MODES[b.mode!].name} · 웨이브 ${b.wave} / ${b.waves.length}` };
}

/** A 전투 유형's work each step: the banner stood on, the cart rolled on. */
function modeStep(b: Battle) {
  const dt = b.dt!;
  if (b.flag) {
    const f = b.flag;
    const on = b.units.some((u) => alive(u) && u.side === 'ally' && d2(u, f) <= MODE.flagReach);
    const near = b.units.some((u) => alive(u) && u.side === 'enemy' && d2(u, f) <= MODE.flagGuard);
    if (on && !near) f.held += dt;
    else if (!on) f.held = Math.max(0, f.held - dt * 0.5);
  }
  if (b.cart && b.shrine && b.shrine.hp > 0) {
    const p = b.cart, sh = b.shrine;
    if (p.i >= p.path.length) return;
    const pushed = b.units.some((u) => alive(u) && u.side === 'ally' && d2(u, sh) <= MODE.cartNear);
    const stopped = b.units.some((u) => alive(u) && u.side === 'enemy' && u.rising <= 0 && d2(u, sh) <= MODE.cartBlock);
    if (!pushed || stopped) return;
    const was = { x: sh.x, z: sh.z, i: p.i };
    let go = MODE.cartSpeed * dt;
    while (go > 0 && p.i < p.path.length) {
      const to = p.path[p.i], d = Math.hypot(to.x - sh.x, to.z - sh.z);
      if (d <= go) { sh.x = to.x; sh.z = to.z; go -= d; p.i++; }
      else { sh.x += ((to.x - sh.x) / d) * go; sh.z += ((to.z - sh.z) / d) * go; go = 0; }
    }
    // it shoulders aside whoever stands in its way; one with nowhere to go (a drop, a wall) holds it up instead
    if (!clearCart(b)) { sh.x = was.x; sh.z = was.z; p.i = was.i; clearCart(b); }
    sh.tile = tileAt(b, sh.x, sh.z) ?? sh.tile;
  }
}

/** 호송: how far along its road the cart has come, 0 at the start to 1 at the end. */
export function cartProgress(b: Pick<Battle, 'cart' | 'shrine'>): number {
  const p = b.cart, sh = b.shrine;
  if (!p || !sh || p.path.length < 2) return 0;
  let total = 0, done = 0;
  for (let i = 1; i < p.path.length; i++) {
    const seg = Math.hypot(p.path[i].x - p.path[i - 1].x, p.path[i].z - p.path[i - 1].z);
    total += seg;
    if (i < p.i) done += seg;
    else if (i === p.i) done += Math.max(0, seg - Math.hypot(p.path[i].x - sh.x, p.path[i].z - sh.z));
  }
  return total > 0 ? Math.min(1, done / total) : 1;
}

/** 호송: the share of the road the cart must have rolled before wave w (1-based past the first) is called. */
export const escortWaveAt = (w: number, waves: number) => (w / Math.max(1, waves)) * MODE.escortSpan;

/** 호송: push every body off the cart; false if one could not be moved clear. */
function clearCart(b: Battle): boolean {
  const sh = b.shrine!, min = (b.cart ? MODE.cartRadius : GOAL.shrineRadius) + BATTLE.unitRadius;
  let clear = true;
  for (const u of b.units) {
    if (u.fallen || u.rising > 0) continue;
    const dx = u.x - sh.x, dz = u.z - sh.z, d = Math.hypot(dx, dz);
    if (d >= min) continue;
    const nx = d ? dx / d : 1, nz = d ? dz / d : 0;
    place(b, u, sh.x + nx * min, sh.z + nz * min);
    if (Math.hypot(u.x - sh.x, u.z - sh.z) < min - 0.05) { // straight out is blocked: try round to either side
      for (const turn of [0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
        const a = Math.atan2(nz, nx) + turn;
        place(b, u, sh.x + Math.cos(a) * min, sh.z + Math.sin(a) * min);
        if (Math.hypot(u.x - sh.x, u.z - sh.z) >= min - 0.05) break;
      }
    }
    if (Math.hypot(u.x - sh.x, u.z - sh.z) < min - 0.05) clear = false;
  }
  return clear;
}

/** How a goal island stands: done (won), lost, and a short line for the HUD. */
export function goalState(b: Battle): { done: boolean; lost: boolean; text: string } {
  const foes = b.units.filter((u) => alive(u) && u.side === 'enemy');
  if (b.goal === 'seal') {
    const shut = b.seals!.filter((s) => s >= GOAL.sealTime).length;
    return { done: shut === b.seals!.length && !foes.length, lost: false, text: `${b.realm === 'bandits' ? '⛓' : b.realm === 'pirates' ? '◆' : '✚'} ${REALMS[b.realm].goals?.seal?.count ?? '봉인'} ${shut}/${b.seals!.length}` };
  }
  if (b.goal === 'hunt') {
    const left = b.units.filter((u) => u.marked && alive(u)).length;
    // the bearers down and the last of their men too
    return { done: left === 0 && !foes.length, lost: false, text: `◎ ${REALMS[b.realm].goals?.hunt?.count ?? '주술사'} ${3 - left}/3` };
  }
  if (b.goal === 'hold') {
    const sh = b.shrine!;
    // only heralds left once every wave is in (a drummer that lost its band at the waterline): the chapel holds, and they flee
    return { done: b.wave >= b.waves.length && foes.every((u) => UNITS[u.kind].herald), lost: sh.hp <= 0, text: `♜ ${REALMS[b.realm].goals?.hold?.count ?? '성당'} ${Math.ceil((100 * sh.hp) / sh.max)}%` };
  }
  return { done: false, lost: false, text: '' };
}

/** 구출형 목표에서 적이 그 자리에서 끝없이 나오지 않는 곳: 도적의 철창(포로 구출)과 해적의 보물 상자(보물 약탈).
 *  무덤·진입로·배는 적이 나오는 곳 자체라 막을 때까지 나온다. */
export const sealHostFixed = (b: Battle) => b.realm === 'bandits' || b.realm === 'pirates';
/** A goal island's work each step: graves to shut and the dead they send. */
function goalStep(b: Battle) {
  if (b.goal !== 'seal') return;
  const graves = b.island.graves, c = toWorld(b.island.camp);
  // 포로 구출의 철창·보물 약탈의 상자는 적이 나오는 곳이 아니다: 거기 지키는 무리는 그 섬의 병력이 전부, 다 나오면 더는 없다
  const fixed = sealHostFixed(b);
  // 그 섬의 병력이 다 나와 쓰러졌으면 남은 철창·상자는 곧 저절로 열린다: 싸움이 끝난 뒤 하나씩 서서 기다리지 않게
  const cleared = fixed && (b.sealLeft ?? 0) <= 0 && !b.units.some((u) => alive(u) && u.side === 'enemy');
  graves.forEach((t, i) => {
    if (b.seals![i] >= GOAL.sealTime) return;
    const g = toWorld(t);
    const on = b.units.some((u) => alive(u) && u.side === 'ally' && d2(u, g) <= GOAL.sealReach);
    const near = b.units.some((u) => alive(u) && u.side === 'enemy' && u.rising <= 0 && d2(u, g) <= GOAL.sealGuard);
    const pace = cleared ? GOAL.sealTime / GOAL.sealClearTime : on && !near ? 1 : 0;
    if (pace && (b.seals![i] += b.dt! * pace) >= GOAL.sealTime) {
      b.events.push({ type: 'sealed', grave: i });
      // 하나를 풀면 남은 곳의 무리가 되찾으러 몰려온다: 처음에 다 쏟아지는 대신 풀 때마다 싸움이 온다
      // 무덤: shut, it gives up at once its share of the host still below, so standing on the graves never skips the fight
      if (!fixed && (b.sealLeft ?? 0) > 0) sealRise(b, i, Math.ceil(b.sealLeft! / (graves.filter((_, k) => b.seals![k] < GOAL.sealTime).length + 1)));
      if (fixed && (b.sealLeft ?? 0) > 0) { b.sealSurge = true; b.nextBatch = Math.min(b.nextBatch ?? 0, b.t + GOAL.sealSurgeDelay); }
    }
  });
  if (b.t < b.nextBatch! || !b.pool!.length) return;
  if (fixed && (b.sealLeft ?? 0) <= 0) return;
  // the dead come out in a thin, steady trickle for as long as a grave stands open: a few at first,
  // then one at a time from each open grave in turn (the host cycles, so it never runs dry; once the island's own host is
  // all out, the ones after it come half as often, so a grave left open presses without grinding the army down)
  const first = b.nextBatch === 0, open = graves.map((_, i) => i).filter((i) => b.seals![i] < GOAL.sealTime);
  if (!open.length) return;
  b.nextBatch = b.t + (b.realm === 'dead' ? GOAL.sealEvery : GOAL.sealEveryLater) * ((b.sealLeft ?? 0) <= 0 ? GOAL.sealSpentSlow : 1); // from 2장 the dead come a little quicker
  b.sealTurn = (b.sealTurn ?? -1) + 1;
  // a grave an ally stands on sends nothing: holding it stops its dead, so none rise right on top of the men taking it.
  // While the island's own host lasts every other open grave sends; once it is spent, one open grave at a time, in turn.
  const held = (i: number) => { const g = toWorld(graves[i]); return b.units.some((u) => alive(u) && u.side === 'ally' && d2(u, g) <= GOAL.sealHold); };
  const free = open.filter((i) => !held(i)), spent = (b.sealLeft ?? 0) <= 0;
  const surge = !!b.sealSurge; b.sealSurge = false;
  const from = spent ? (free.length ? [free[b.sealTurn % free.length]] : []) : free.length ? free : surge ? open : [];
  for (const i of from) sealRise(b, i, first ? GOAL.sealFirst + (fixed ? 0 : Math.floor(b.n / 4)) : surge ? GOAL.sealSurge + Math.floor(b.n / 6) : GOAL.sealBatch);
}
/** n of the goal island's host come up at grave i (a fixed host: no more than there are). */
function sealRise(b: Battle, i: number, n: number) {
  const t = b.island.graves[i], c = toWorld(b.island.camp), crew: Unit[] = [], fixed = sealHostFixed(b);
  for (let k = 0; k < n; k++) {
    if (fixed && (b.sealLeft ?? 0) <= 0) break;
    const [kind, tier] = b.pool!.shift()!;
    b.pool!.push([kind, tier]);
    const u = addUnit(b, 'enemy', kind, t, false, 0, foePower(kind, tier));
    u.tier = tier;
    if ((b.sealLeft = (b.sealLeft ?? 0) - 1) < 0) u.summoned = true;
    place(b, u, u.x + Math.cos(k * 2.4) * 0.4, u.z + Math.sin(k * 2.4) * 0.4);
    u.rising = inlandRealm(b.realm) ? entryTime(b, kind) : 1.2;
    if (inlandRealm(b.realm)) { u.entryAt=i; crew.push(u); }
    u.facing = Math.atan2(c.x - u.x, c.z - u.z);
    b.events.push({ type: 'rise', id: u.id });
  }
  if (crew.length >= 2) { const p=toWorld(t); formBand(b, 20000+(b.sealTurn??0)*10+i, crew, Math.atan2(c.x-p.x,c.z-p.z)); }
  for(const u of crew)startLandWalk(b,u);
}

/** Rough fighting worth of one unit: health times blows, a little more behind armour. */
const worth = (k: UnitKind, power: number) => { const st = UNITS[k] as typeof UNITS[UnitKind] & { shield?: number }; return Math.sqrt(st.hp * power * ((st.dmg * power) / st.cooldown) * (1 + (st.def ?? 0) * 0.08) * (1 + (st.shield ?? 0) * 0.5) * (st.ranged ? 1.3 : 1)); };

/** A skirmish for the title screen: the army against one host of the dead of about the same worth, rising at once; each side hunts the other down. */
export function startSkirmish(island: Island, army: Army, seed: number, edge = 1): Battle {
  const b = startBattle(island, army, seed);
  b.foeMight /= FOES.realmMight[b.realm] ?? 1; // 타이틀 전투는 가치(worth)로 양쪽을 맞추니 세력 1인 배율은 빼고
  const r = rng(seed * 17 + 3);
  const mine = b.units.reduce((a, u) => a + worth(u.kind, u.power), 0) * edge;
  const kinds: UnitKind[] = ['skeleton', 'skeleton', 'charger', 'shieldSkel', 'archerSkel', 'armoredSkel', 'spearSkel', 'shaman'];
  const host: UnitKind[] = [], tiers: number[] = [];
  for (let theirs = 0; theirs < mine && host.length < 40;) {
    const t = 1 + Math.floor(r() * 3), k = foeAt(kinds[Math.floor(r() * kinds.length)], t, r);
    host.push(k); tiers.push(t); theirs += worth(k, foePower(k, t) * FOES.might);
  }
  Object.assign(b, { waves: [host], tiers: [tiers], captain: -1, nextWave: 0.5, hunt: true });
  return b;
}

/** A commander is distinct from the ordinary soldier guiding the front rank. */
const commander = (u:Unit) => !!(u.leader || u.captain || u.gen);
function rearOrder(b:Battle,men:Unit[]) {
  const rank=(u:Unit)=>UNITS[u.kind].ranged?2:
    (UNITS[u.kind] as {pikeRank?:boolean}).pikeRank?0:!UNITS[u.kind].mounted&&(UNITS[u.kind].shield??1)<=.6?0.5:1; // shields before the blades
  const regular=men.filter(u=>!commander(u)).sort((p,q)=>rank(p)-rank(q));
  const chiefs=men.filter(commander).sort((p,q)=>Number(!!p.gen)-Number(!!q.gen)||Number(!!p.captain)-Number(!!q.captain));
  return {regular,chiefs};
}
/** Rows: ordinary troops occupy the vanguard and shooters the middle, all
 * commanders have a separate rearmost rank, even when the last row was short. */
function rearRows(b:Battle,men:Unit[]) {
  // a band mostly of riders comes on in open order: a wider front, more room between horses, not a dressed grid
  const loose=men.filter(u=>UNITS[u.kind].mounted).length>=men.length*RAID.looseShare;
  const {regular,chiefs}=rearOrder(b,men),cols=Math.max(1,Math.ceil(Math.sqrt(men.length)*(loose?RAID.looseWide:1)));
  const gs=RAID.gap*(loose?RAID.looseSide:1),gf=RAID.gap*(loose?RAID.looseDepth:1);
  const slots=new Map<Unit,{f:number;s:number}>();
  const assign=(us:Unit[],start:number)=>us.forEach((u,k)=>{
    const row=Math.floor(k/cols),count=Math.min(cols,us.length-row*cols);
    const jf=loose?(((u.id*37)%11)/11-.5)*RAID.looseJitter:0,js=loose?(((u.id*53)%13)/13-.5)*RAID.looseJitter:0;
    slots.set(u,{f:-(start+row)*gf+jf,s:((k%cols)-(count-1)/2)*gs+js});
  });
  assign(regular,0);
  const minor=chiefs.filter(u=>!u.gen),bosses=chiefs.filter(u=>u.gen),rear=Math.ceil(regular.length/cols);
  assign(minor,rear);assign(bosses,rear+Math.ceil(minor.length/cols));
  return slots;
}
/** At entry, choose a traversable formation footprint (shift inland when the
 * rear would be over the shore). On very cramped terrain sort the existing
 * legitimate spawn points so the commanders still get the rearmost places. */
function stageRear(b:Battle,men:Unit[],at:Tile,dir:number,slots=rearRows(b,men)) {
  if(men.length<2)return;
  const F={x:Math.sin(dir),z:Math.cos(dir)},S={x:F.z,z:-F.x},p=toWorld(at);
  const depth=Math.max(...[...slots.values()].map(s=>-s.f));
  const accessible=new Set( [at] ),queue=[at];
  for(let i=0;i<queue.length;i++){
    const t=queue[i];for(const n of steps(b.island,t))if(!accessible.has(n)&&dist(n,at)<=Math.ceil(depth/2)+3){accessible.add(n);queue.push(n);}
  }
  const valid=(x:number,z:number)=>{
    const t=tileAt(b,x,z);
    return !!t&&accessible.has(t)&&!t.wall&&!t.tree&&t.ramp<0&&t.h===at.h&&clearOfCliffs(b,t,x,z)
      && !solidsNear(b,x,z).some(o=>Math.hypot(x-o.x,z-o.z)<o.r+BATTLE.unitRadius);
  };
  for(const shift of [0,depth*.5,depth,depth+1,depth+2]){
    const spots=men.map(u=>{const s=slots.get(u)!;return {x:p.x+F.x*(s.f+shift)+S.x*s.s,z:p.z+F.z*(s.f+shift)+S.z*s.s};});
    if(!spots.every(q=>valid(q.x,q.z)))continue;
    men.forEach((u,i)=>{Object.assign(u,spots[i]);u.tile=tileAt(b,u.x,u.z)!;u.facing=dir;});
    return;
  }
  const proj=(u:{x:number;z:number})=>u.x*F.x+u.z*F.z;
  const places=men.map(u=>({x:u.x,z:u.z,tile:u.tile})).sort((a,c)=>proj(c)-proj(a));
  const {regular,chiefs}=rearOrder(b,men);
  [...regular,...chiefs].forEach((u,i)=>{Object.assign(u,places[i]);u.facing=dir;});
}
/** The ordinary front guide controls movement; the actual commander stays rear. */
function formBand(b: Battle, wave: number, men: Unit[], dir: number, preserveSpawn=false) {
  const {regular}=rearOrder(b,men);
  const guide=regular[0]??men[0],slots=rearRows(b,men);
  for(const u of men){u.slot=slots.get(u)!;u.band=wave;}
  const entry=guide.entryAt??guide.landAt;
  if(entry!==undefined&&!preserveSpawn)stageRear(b,men,b.island.graves[entry],dir,slots);
  const ashore=Math.max(...men.map(u=>u.rising));
  (b.bands??={})[wave]={formed:true,leader:guide.id,dir,until:b.t+ashore+(b.boss?RAID.bossHoldMax:RAID.holdMax),held:0,ids:men.map(u=>u.id)};
}

/** 세력별 진격 방식, before the square's ordinary rules. True: this band's turn is decided here (it may have broken).
 *  사막 연맹: in throwing range the javelins all fly at once, then the whole band charges a moment later.
 *  푸른늑대: on sighting the living the horse archers ride out to harry them while the rest halt; the main body
 *    falls on whoever chases close (or charges once it has waited its time), its lancers first.
 *  황금사자: in sight the knights are sounded out ahead of the foot, which keep their square. */
function bandTactic(b: Battle, wave: number, band: NonNullable<Battle['bands']>[number], men: Unit[], ashore: Unit[]): boolean | 'march' {
  const living = b.units.filter((a) => alive(a) && a.side === 'ally' && a.rising <= 0);
  const nearest = (o: Unit) => living.reduce((m, a) => Math.min(m, d2(a, o)), Infinity);
  if (ashore.length < men.length || !living.length) return false;
  if (b.realm === 'south') {
    const throwers = men.filter((o) => UNITS[o.kind].ammo !== undefined && (o.ammo ?? 0) > 0);
    if (!throwers.length) return false;
    if (band.volleyAt === undefined) {
      if (!throwers.some((o) => living.some((a) => inReach(o, a, b) && shooting(o, a)))) {
        if (men.some((o) => nearest(o) <= RAID.volleyClose) || b.t >= band.until) { breakBand(b, wave); return true; } // caught too close to throw first, or waited its time
        return 'march'; // keep the square on till the javelins can reach
      }
      band.volleyAt = b.t;
      for (const o of throwers) { // 일제 투척: every javelin in the band, at once
        const t = living.filter((a) => inReach(o, a, b) && shooting(o, a)).sort((a, c) => d2(o, a) - d2(o, c))[0];
        if (t) { o.cd = 0; strike(b, o, t); }
      }
      return true;
    }
    if (b.t - band.volleyAt >= RAID.volleyCharge) { breakBand(b, wave); return true; }
    for (const o of men) o.foe = null; // the javelins in the air: the band stands a breath before it runs in
    return true;
  }
  if (b.realm === 'wolf') {
    const archers = men.filter((o) => UNITS[o.kind].mounted && UNITS[o.kind].ranged);
    if (!band.screen) {
      if (!men.some((o) => nearest(o) <= RAID.screenSight)) return false;
      band.screen = true;
      for (const o of archers) { o.band = undefined; o.pace = undefined; } // the screen rides out on its own
      b.events.push({ type: 'warcry', id: band.leader });
      if (archers.length === men.length) { band.formed = false; return true; }
    }
    const main = men.filter((o) => o.band === wave);
    if (main.some((o) => nearest(o) <= RAID.ambush) || b.t >= band.until) { breakBand(b, wave); return true; } // they came after the archers: the trap shuts
    for (const o of main) { o.foe = null; o.pace = undefined; if (o.id === band.leader) o.facing = band.dir; } // the main body waits where it stood
    return true;
  }
  if (b.realm === 'lion' && !band.signal) {
    const knights = men.filter((o) => UNITS[o.kind].mounted && UNITS[o.kind].charge && o.id !== band.leader);
    if (!knights.length || !men.some((o) => nearest(o) <= RAID.knightSignal)) return false;
    band.signal = true;
    for (const o of knights) { o.band = undefined; o.pace = undefined; } // 기사 선돌격: sounded out ahead; the foot keep their square
    b.events.push({ type: 'warcry', id: knights[0].id });
    return false;
  }
  return false;
}

/** 백십자 용병: a sellsword company that has lost three in ten of its men has earned its pay; half of those still
 *  standing (never its captain or leader) turn for home. Checked each step for every square that took the field. */
function mercenaryMorale(b: Battle) {
  if (b.realm !== 'white' || b.boss || !b.bands) return;
  for (const band of Object.values(b.bands)) {
    if (band.routed || !band.ids || band.ids.length < 4) continue;
    const men = band.ids.map((id) => b.units.find((u) => u.id === id)).filter((u): u is Unit => !!u);
    const down = men.filter((u) => u.fallen && !u.fled).length;
    if (down < band.ids.length * RAID.mercBreak) continue;
    band.routed = true;
    const standing = men.filter((u) => alive(u) && !u.gen && !u.captain && !u.leader && !u.flee).sort((a, c) => a.hp / a.maxHp - c.hp / c.maxHp);
    for (const u of standing.slice(0, Math.floor(standing.length / 2))) { u.flee = true; u.band = undefined; u.target = null; }
    if (standing.length >= 2) b.events.push({ type: 'counter', id: standing[0].id, word: '퇴각!' });
  }
}

/** The square breaks: every man of it charges, the leader crying it. */
function breakBand(b: Battle, wave: number) {
  const band = b.bands?.[wave];
  if (!band?.formed) return;
  band.formed = false;
  let crier: Unit | undefined;
  for (const u of b.units) if (u.band === wave) { u.band = undefined; u.pace = undefined; if (alive(u) && (!crier || u.id === band.leader)) crier = u; }
  if (crier) b.events.push({ type: 'warcry', id: crier.id });
}

/** A man in a formed square: the leader marches on the nearest of the living, the rest keep their places about it.
 *  False once the square has broken (or breaks now): then it fights as any raider does. */
function bandMarch(b: Battle, u: Unit, dt: number): boolean {
  const band = b.bands?.[u.band!];
  if (!band?.formed) { u.band = undefined; u.pace = undefined; return false; }
  const men = b.units.filter((o) => o.band === u.band && alive(o));
  const leader = men.find((o) => o.id === band.leader);
  const ashore = men.filter((o) => o.rising <= 0);
  const disciplined = b.realm === 'west' || b.realm === 'white' || b.realm === 'lion';
  const reach = b.boss ? RAID.bossChargeRange : RAID.chargeRange; // 족장의 군세: the square holds till the living are nearly at its shields
  // 오두막: a square that comes near a standing hut, with no one living closer, breaks so its men can burn it
  // (in rank they would march past: the hut rule in act() only runs for men out of formation)
  if (leader && !b.boss && b.huts && b.realm !== 'dead' && ashore.length === men.length && ashore.some((o) => !UNITS[o.kind].ranged && b.huts!.some((h) => h.hp > 0 && d2(o, h) <= HUTS.pull && !b.units.some((a) => alive(a) && a.side === 'ally' && d2(a, o) < d2(o, h))))) {
    breakBand(b, u.band!); return false;
  }
  const tactic = leader && !b.boss ? bandTactic(b, u.band!, band, men, ashore) : false; // 세력별 진격 방식
  if (tactic === true) return u.band !== undefined;
  if (tactic !== 'march' && (!leader || ((b.realm === 'white' || b.realm === 'lion') && b.t > band.until + 15) || (!disciplined && (b.t >= band.until || ashore.some((o) => b.units.some((a) => alive(a) && a.side === 'ally' && d2(a, o) <= reach)))))) { breakBand(b, u.band!); return false; }
  if (!leader) return false;
  // Iron Kingdom: detection and elapsed time do not break ranks. A member may attack
  // from its formation only when it can actually strike; strike() releases that band.
  if (disciplined && u.cd <= 0) {
    const sh = b.shrine;
    if (sh && d2(u, sh) <= shrineReachOf(u)) {
      u.cd = UNITS[u.kind].cooldown;
      sh.hp = Math.max(0, sh.hp - UNITS[u.kind].dmg * u.power);
      u.facing = Math.atan2(sh.x-u.x, sh.z-u.z);
      b.events.push(shrineBlow(u));
      breakBand(b, u.band!); return true;
    }
    const target = b.units.filter((a) => alive(a) && a.side === 'ally' && inReach(u, a, b)).sort((a, c) => d2(u, a) - d2(u, c))[0];
    if (target) { strike(b, u, target); return true; }
  }
  u.foe = null;
  const slowest = Math.min(...men.map(walkSpeed));
  const F = { x: Math.sin(band.dir), z: Math.cos(band.dir) }, S = { x: F.z, z: -F.x };
  const spot = (o: Unit) => {
    const df = o.slot!.f - leader.slot!.f, ds = o.slot!.s - leader.slot!.s;
    // Do not disrupt a marching band's established slots: re-spacing used to
    // make the whole column wait for stragglers even while under fire.
    return { x: leader.x + F.x * df + S.x * ds, z: leader.z + F.z * df + S.z * ds };
  };
  if (u === leader) {
    // wait for the boat to empty and the ranks to close up, then march on the nearest of the living
    const loose = ashore.filter((o) => o !== leader).reduce((m, o) => Math.max(m, d2(o, spot(o))), 0);
    let near: Unit | null = null;
    for (const a of b.units) if (alive(a) && a.side === 'ally' && (!near || d2(leader, a) < d2(leader, near))) near = a;
    if (!near) return true;
    // a standing hut nearer than the living draws the square toward it
    const hut = b.realm === 'dead' ? undefined : b.huts?.filter((h) => h.hp > 0).sort((p, q) => d2(leader, p) - d2(leader, q))[0];
    const target = disciplined && b.shrine ? b.shrine : hut && d2(leader, hut) + 2 < d2(leader, near) ? hut : near;
    const want = Math.atan2(target.x - leader.x, target.z - leader.z);
    let turn = Math.atan2(Math.sin(want - band.dir), Math.cos(want - band.dir));
    band.dir += Math.max(-dt * 0.6, Math.min(dt * 0.6, turn)); // a square wheels slowly
    turn = Math.atan2(Math.sin(want - band.dir), Math.cos(want - band.dir));
    if (ashore.length < men.length || (loose > RAID.straggle && band.held < RAID.wait)) { band.held += dt; u.facing = band.dir; return true; }
    if (loose <= RAID.straggle) band.held = 0;
    u.pace = slowest * RAID.leadPace;
    moveTo(b, u, target, dt);
    return true;
  }
  if (u.rising > 0) return true;
  const at = spot(u);
  if (d2(u, at) > 0.2) { u.pace = slowest * RAID.catchUp; moveTo(b, u, at, dt); }
  else u.facing = band.dir;
  return true;
}

/** Who fights by the AI's own manoeuvres (wheeling riders, skirmishers stepping back, hit and run): the foe,
 *  and in a skirmish (모의 전투 자동, the title screen) our own side too. */
export const aiSteered = (b: Pick<Battle, 'hunt'>, u: Unit) => u.side === 'enemy' || !!u.merc || !!u.auto || (!!b.hunt && u.side === 'ally');
/** Those that steer themselves: the hired company and the legion take no orders from the player. */
export const selfSteered = (u: Unit) => !!u.legion || !!u.merc;
/** 계약 용병단 (squad MERC_SQUAD): no card, no orders. */
export const MERC_SQUAD = 12;
/** 계약 용병단: hire the company for this fight; it marches in with the second wave. */
export function hireMercs(b: Battle, kinds: UnitKind[]) { if (kinds.length) b.mercs = { kinds: [...kinds] }; }
/** They come in behind the camp, drawn up: the shields and blades in front, the shooters a step behind, facing the foe. */
function callMercs(b: Battle) {
  const m = b.mercs;
  if (!m || m.arrived) return;
  m.arrived = true;
  const camp = b.island.camp, c = toWorld(camp), graves = b.island.graves;
  const gx = graves.reduce((a, g) => a + toWorld(g).x, 0) / (graves.length || 1), gz = graves.reduce((a, g) => a + toWorld(g).z, 0) / (graves.length || 1);
  const L = Math.hypot(c.x - gx, c.z - gz) || 1, bx = (c.x - gx) / L, bz = (c.z - gz) / L;
  let at = { x: c.x, z: c.z }, tile = camp;
  for (const d of [3, 2.5, 2, 1.5, 1]) {
    const p = { x: c.x + bx * d, z: c.z + bz * d }, t = tileAt(b, p.x, p.z);
    if (t && !t.wall && !t.tree && t.h === camp.h && t.ramp < 0) { at = p; tile = t; break; }
  }
  m.home = { ...at };
  const front = m.kinds.filter((k) => !UNITS[k].ranged), back = m.kinds.filter((k) => UNITS[k].ranged);
  const px = -bz, pz = bx; // across the line
  const put = (row: UnitKind[], depth: number) => row.map((k, i) => {
    const u = addUnit(b, 'ally', k, tile, false, -1);
    u.merc = true; u.squad = MERC_SQUAD; u.form = 'square';
    const off = (i - (row.length - 1) / 2) * 0.75;
    place(b, u, at.x + px * off + bx * depth, at.z + pz * off + bz * depth);
    u.facing = Math.atan2(-bx, -bz);
    u.rising = 1.2;
    startLandWalk(b, u);
    b.events.push({ type: 'rise', id: u.id });
    return u.id;
  });
  m.ids = [...put(front, 0), ...put(back, 0.9)];
  b.events.push({ type: 'mercsCome', n: m.ids.length });
  b.mercThink = 0;
}
/** The company keeps its ranks and goes for the nearest foes; a man who sees one close runs at it. Paid only so far:
 *  when three in ten are down, half of those standing turn for home. */
function mercStep(b: Battle) {
  const m = b.mercs;
  if (!m?.ids?.length) return;
  const men = m.ids.map((id) => b.units.find((u) => u.id === id)).filter((u): u is Unit => !!u);
  if (!m.routed && men.filter((u) => u.fallen && !u.fled).length >= men.length * MERCS.breakAt) {
    m.routed = true;
    const standing = men.filter((u) => alive(u) && !u.flee).sort((a, c) => a.hp / a.maxHp - c.hp / c.maxHp);
    for (const u of standing.slice(0, Math.floor(standing.length / 2))) { u.flee = true; u.target = null; u.march = u.amove = false; }
    b.events.push({ type: 'mercsBreak' });
  }
  const live = men.filter((u) => alive(u) && !u.flee && u.rising <= 0);
  if (!live.length) return;
  const foes = b.units.filter((o) => o.side === 'enemy' && alive(o) && o.rising <= 0);
  for (const u of live) {
    if (u.target && alive(u.target)) continue;
    u.target = null;
    let n: Unit | null = null;
    for (const o of foes) if (d2(u, o) <= BATTLE.aggro && (!n || d2(u, o) < d2(u, n))) n = o;
    if (n) { u.target = n; u.march = u.amove = false; }
  }
  if (b.t < (b.mercThink ?? 0)) return;
  b.mercThink = b.t + MERCS.rethink;
  const free = live.filter((u) => !u.target);
  if (!free.length || !foes.length) return;
  const mx = free.reduce((a, u) => a + u.x, 0) / free.length, mz = free.reduce((a, u) => a + u.z, 0) / free.length;
  const aim = foes.reduce((q, o) => (Math.hypot(o.x - mx, o.z - mz) < Math.hypot(q.x - mx, q.z - mz) ? o : q));
  for (const u of free) u.form = 'square';
  order(b, free.map((u) => u.id), { x: aim.x, z: aim.z }, false, true);
}

/** 주술사·기수 사냥: a wave whose every grave has lost its hunted one never comes (rise skips it): nothing should warn of it. */
export function silentWave(b: Battle, w: number): boolean {
  if (b.goal !== 'hunt' || !GOAL.huntSilence) return false;
  return !wavePoints(b, w).some((gi) => b.units.some((u) => u.marked && alive(u) && u.huntGrave === gi));
}

/** The next wave climbs out of its grave on the far side and comes straight for the army. */
function rise(b: Battle) {
  if (silentWave(b, b.wave)) { b.wave++; b.nextWave = b.t + BATTLE.waveEvery; return; } // 주술사 사냥: a grave whose shaman is down stays still
  const points = wavePoints(b, b.wave), gi = points[0], g = b.island.graves[gi], c = toWorld(b.island.camp);
  const inland = inlandRealm(b.realm), boats = b.realm !== 'dead' && !inland, sail = b.goal === 'seal' ? 0 : RAID.sail; // the boats to burn lie at the landings from the start
  if (boats) for (const p of points) b.events.push({ type: 'land', grave: p, sail });
  // 푸른늑대: the riders come in from every entry, flanking; the foot (and the khan) from the wave's own
  const spread = inland && b.mode !== 'breach' && entryOf(b)?.spread ? [...new Set([...points, ...b.island.graves.map((_, k) => k)])] : points;
  let rideN = 0, footN = 0; const ranks = new Map<number, number>();
  b.waves[b.wave].forEach((kind, n) => {
    const rider = spread !== points && !!UNITS[kind].mounted && !BOSSES.has(kind);
    const at = spread === points ? points[n % points.length] : rider ? spread[rideN++ % spread.length] : points[footN++ % points.length];
    const i = spread === points ? Math.floor(n / points.length) : ranks.get(at) ?? 0; ranks.set(at, i + 1);
    const tier = b.tiers[b.wave][n];
    const lead = b.wave === b.waves.length - 1 && n === b.captain;
    const u = addUnit(b, 'enemy', kind, b.island.graves[at], false, 0, b.powers?.[b.wave]?.[n] ?? (BOSSES.has(kind) ? (tier === 1 ? FOES.generalFirst : 1 + FOES.generalPerTier * (tier - 1)) : foePower(kind, tier) * FOES.might * (lead ? CAPTAIN.power : 1)));
    u.tier = tier;
    if (lead) { u.captain = true; if (asc(b.level, 2)) u.hp = u.maxHp *= ASC.captainHp; } // 날 선 정예
    if (BOSSES.has(kind)) u.gen = { sweepAt: b.t + 4, windUntil: 0, windFacing: 0, chargeAt: b.t + 6, charge: null, chargeUntil: 0, raged: false, hornAt: Infinity, horns: 0, ...(BOSS_KITS[kind] ? { cryAt: b.t + bossKit(kind).cryFirst, ships: 0, chargeAt: b.t + 4, throwAt: b.t + bossKit(kind).throwFirst, wallAt: Infinity } : {}) };
    const a = i * 2.4, r = 0.3 + 0.25 * Math.sqrt(i);
    place(b, u, u.x + Math.cos(a) * r, u.z + Math.sin(a) * r);
    u.rising = inland ? (b.mode !== 'breach' ? entryTime(b, kind) : 0) : boats ? sail + i * RAID.disembark + (u.wade = wadeFor(b, at)) : 1.2;
    if (isIsleBoss(kind) && !inland && !boats) u.walkIn = { ...toWorld(b.island.graves[at]), t:u.rising };
    if (inland) u.entryAt = at;
    if (boats) u.landAt = at;
    u.facing = Math.atan2(c.x - u.x, c.z - u.z);
    u.wave = b.wave; u.rearGroup = b.wave * 100 + at;
    b.events.push({ type: 'rise', id: u.id });
  });
  // 적 전술: the wave's heaviest fighters swing wide; its quickest run for the shooters
  const wave = b.units.filter((u) => u.wave === b.wave && !u.gen && !UNITS[u.kind].ranged);
  const heavy = (u: Unit) => u.tier * 1e3 + u.maxHp, quick = (u: Unit) => UNITS[u.kind].speed * 10 - u.maxHp / 100;
  if (tac(b, 'cleave')) [...wave].sort((p, q) => heavy(q) - heavy(p)).slice(0, Math.max(1, Math.round(wave.length * TACTICS.cleaveShare))).forEach((u) => (u.cleave = true));
  if (tac(b, 'raid')) wave.filter((u) => !u.cleave && !u.captain).sort((p, q) => quick(q) - quick(p)).slice(0, Math.max(1, Math.round(wave.length * TACTICS.raidShare))).forEach((u) => (u.raider = true));
  // the wave's 우두머리: a shaman if there is one, else the highest tier, else the toughest (never the general or a captain)
  const risen = b.units.filter((u) => u.wave === b.wave && !u.gen && !u.captain);
  const rank = (u: Unit) => (baseOf(u.kind) === 'shaman' || UNITS[u.kind].herald ? 1e6 : 0) + u.tier * 1e3 + u.maxHp;
  if (risen.length >= 2) risen.reduce((a, u) => (rank(u) > rank(a) ? u : a)).leader = true;
  // A separate entry has its own rear. Bosses remain free to use their special
  // attacks; they and elite captains still physically arrive behind escorts.
  for(const [i,at] of spread.entries()){
    const group=b.units.filter(u=>u.side==='enemy'&&u.wave===b.wave&&u.rearGroup===b.wave*100+at);
    if(!group.length)continue;
    const pos=toWorld(b.island.graves[at]),dir=Math.atan2(c.x-pos.x,c.z-pos.z);
    if(boats){
      const times=group.map(u=>u.rising).sort((a,b)=>a-b);
      const {regular,chiefs}=rearOrder(b,group);
      [...regular,...chiefs].forEach((u,k)=>u.rising=times[k]); // ordinary soldiers disembark first
    }
    if(group.some(commander))stageRear(b,group,b.island.graves[at],dir);
    const men=group.filter(u=>!u.gen);
    // 망자도 무리를 지어 가장 느린 놈의 걸음으로 함께 오다가, 산 자가 가까워지면 한꺼번에 덮친다 (다른 세력의 무리 진격과 같은 규칙)
    const deadHorde = b.realm === 'dead' && !b.shrine && !b.goal && men.length >= 3;
    if((inland||(boats&&!b.shrine&&b.goal!=='hunt')||deadHorde)&&men.length>=2&&(points.length===1||inland)){
      // If a boss is present, preserve the full group's rear spawn footprint.
      formBand(b,spread.length===1?b.wave:1000+b.wave*10+i,men,dir,group.some(u=>u.gen));
    }
    if(inland && b.mode!=='breach')for(const u of group)startLandWalk(b,u);
  }
  b.wave++;
  if (b.wave === 2 && b.mercs && !b.mercs.arrived) callMercs(b); // 계약 용병단: with the second wave
  if (rel(b, 'drum')) { b.drumUntil = b.t + DRUM.wave; b.events.push({ type: 'relic', relic: 'drum' }); }
  if (rel(b, 'tombSeal')) { b.tombUntil = b.t + 12; b.events.push({ type: 'relic', relic: 'tombSeal' }); } // 왕릉의 군령패 // the drums beat as the dead climb out
  b.nextWave = b.t + (tac(b, 'pincer') && b.wave % 2 === 1 && b.island.graves.length >= 2 ? TACTICS.pincerGap : b.mode === 'ring' ? MODE.ringEvery : BATTLE.waveEvery); // 협공: the next wave climbs out of another grave hard on this one's heels
  b.fogUntil = b.t + BATTLE.mistLingers;
}

const levelMight = (b: Battle, kind: UnitKind) => { const l = Math.max(0, Math.min(FOES.levelMight.length - 1, b.level ?? 1)); return BOSSES.has(kind) ? FOES.levelBossMight[l] : FOES.levelMight[l] * (b.elite && asc(b.level, 2) ? ASC.eliteMight : 1); };
function addUnit(b: Battle, side: Unit['side'], kind: UnitKind, tile: Tile, hero: boolean, armyId: number, power = 1, equipment?: EquipmentId): Unit {
  const st = UNITS[kind];
  const c = toWorld(tile);
  if (side === 'enemy' && !b.even) { power *= (b.foeMight ?? 1) * levelMight(b, kind); const fr = BOSS_OWN_SKIP.has(kind) ? null : foeRealm(kind); if (fr) power *= FOE_REALM_MIGHT[fr] ?? 1; } // a later chapter's foes are tougher all round; the 난이도 단계 on top
  const gear: EquipmentStats | undefined = equipment ? EQUIPMENT[equipment].stats : undefined;
  const throwGear = !!equipment && gearFit(equipment) === 'thrown'; // 투척 장비의 공격력은 투척에만, 그 밖의 장비 공격력은 투척에 안 붙는다
  const u: Unit = {
    id: b.nextId++, side, kind, hero, armyId, hp: st.hp * power * (1 + (gear?.hp ?? 0)) + (gear?.hpFlat ?? 0), maxHp: st.hp * power * (1 + (gear?.hp ?? 0)) + (gear?.hpFlat ?? 0), x: c.x, z: c.z, tile, post: null,
    march: false, foe: null, think: 0, cd: 0, stun: 0, rising: 0, charged: false, fallen: false, kills: 0, near: 0, power: power * (1 + (throwGear ? 0 : gear?.dmg ?? 0)), tier: 0, facing: 0, route: null,
    ammo: st.ammo, arrows: st.quiver, equipment, gearDef: gear?.def, gearSpeed: gear?.speed, gearCooldown: gear?.cooldown, gearPierce: gear?.pierce, gearShield: gear?.shield, gearEva: gear?.eva, gearHpFlat: gear?.hpFlat, gearDmgFlat: gear?.dmgFlat, gearDmgPct: throwGear ? undefined : gear?.dmg, gearThrowPct: throwGear ? gear?.dmg : undefined, gearSpeedFlat: gear?.speedFlat, gearCooldownFlat: gear?.cooldownFlat,
  };
  const sh = shieldHp(kind) * power; // 방패 장비 makes it last as it makes it stop more
  if (sh) u.shieldHp = u.shieldMax = Math.round(sh / (equipment && gearFit(equipment) === 'shield' ? gear?.shield ?? 1 : 1));
  const fx = gearFx(equipment); // a piece that does something, not just more of a number
  if (fx.cleave) { u.cleave = true; u.gearCleave = true; } // 외날 대도끼: a lighter sweep than a 휩쓸기 wave's
  if (fx.ammo && u.ammo !== undefined) u.ammo += fx.ammo;
  if (fx.arrows && u.arrows !== undefined) { u.arrows += fx.arrows; u.quiverMax = (u.quiverMax ?? st.quiver!) + fx.arrows; } // 여분 화살통
  b.units.push(u);
  return u;
}

/** A soldier's 기질, scars and wound on its unit: more or less of each number. */
function traitUnit(u: Unit, m: TraitMods) {
  if (m.hp) { u.hp *= Math.max(0.2, 1 + m.hp); u.maxHp = u.hp; }
  if (m.dmg) u.power *= Math.max(0.2, 1 + m.dmg);
  if (m.def) u.gearDef = (u.gearDef ?? 0) + m.def;
  if (m.speed) u.gearSpeed = (u.gearSpeed ?? 0) + m.speed;
  if (m.cooldown) u.gearCooldown = (u.gearCooldown ?? 0) + m.cooldown;
  if (m.eva) u.gearEva = (u.gearEva ?? 0) + m.eva;
}
const alive = (u: Unit) => !u.fallen;
/** Tests: put a unit down at a point. */
export function addUnitAt(b: Battle, side: Unit['side'], kind: UnitKind, x: number, z: number, power = 1): Unit {
  const t = tileAt(b, x, z)!, u = addUnit(b, side, kind, t, false, side === 'ally' ? 9000 + b.nextId : 0, power);
  place(b, u, x, z); u.rising = 0; u.post = side === 'ally' ? { x, z } : null;
  return u;
}
/** 모의 전투: a hero on the other side — a foe of its 바탕 병종 with the hero's own passive and skill (no 장수 card, no army). */
export function addFoeHero(b: Battle, id: number, x: number, z: number): Unit | null {
  const def = heroDef(id);
  if (!def) return null;
  const u = addUnitAt(b, 'enemy', def.kind, x, z, 1);
  u.hk = def.key; u.merit = 0; u.hReady = b.t + (def.every ?? 0) * 0.35; u.perks = new Set();
  const body = heroBody(id);
  if (body) { u.hb = body; u.hp = u.maxHp *= body.hp; }
  return u;
}
export const tileAt = (b: Battle, x: number, z: number) => b.island.tiles.get(key(fromWorld(x, z)));
const d2 = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Select the same closest active opponent as a stable distance sort, without allocating or sorting candidates. */
function nearestActiveEnemy(b: Battle, u: Unit): Unit | undefined {
  let near: Unit | undefined, best = Infinity;
  for (const o of b.units) {
    if (o.side === u.side || !alive(o) || o.rising > 0) continue;
    const d = d2(u, o);
    if (d < best) { best = d; near = o; }
  }
  return near;
}

/** Send some allies to a point on the island, in formation: melee in front facing the threat, heroes next, shooters behind. */
export function order(b: Battle, ids: number[], c: { x: number; z: number }, instant = false, fight = false, patrol = false, keep = false) {
  let to = tileAt(b, c.x, c.z);
  if (!to) return;
  const members = b.units.filter((u) => ids.includes(u.id) && alive(u) && u.side === 'ally');
  if (!members.length) return;
  if (to.wall) { // a click on a wall, a gate or a barricade: the nearest open ground before it, on the side they come from
    const mx = members.reduce((a, u) => a + u.x, 0) / members.length, mz = members.reduce((a, u) => a + u.z, 0) / members.length;
    let best: Tile | undefined, score = Infinity;
    for (const t of b.island.tiles.values()) {
      if (t.wall) continue;
      const p = toWorld(t), d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d > 6) continue;
      const s = d + 0.35 * Math.hypot(p.x - mx, p.z - mz);
      if (s < score) { score = s; best = t; }
    }
    if (!best) return;
    to = best; c = toWorld(best);
  }
  for (const u of members) { u.stance = undefined; u.lineMarch = false; } // a move ends a 유지 명령 (and is the player's, unless the squad's own step says otherwise)
  const threat = toWorld(nearestThreat(b, to));
  let fx = threat.x - c.x, fz = threat.z - c.z;
  const fl = Math.hypot(fx, fz) || 1;
  fx /= fl; fz /= fl;
  const px = -fz, pz = fx;
  // a spot ahead (toward the threat) and to the side of the point; one that falls off this level of ground is pulled in toward the point
  const ground = (t: Tile | undefined) => !!t && !t.wall && (t === to || linked(t, to) || (dist(t, to) === 2 && t.h === to.h));
  const put = (u: Unit, ahead: number, side: number) => {
    for (const k of [1, 0.7, 0.45, 0.2]) {
      const p = { x: c.x + (fx * ahead + px * side) * k, z: c.z + (fz * ahead + pz * side) * k };
      if (ground(tileAt(b, p.x, p.z))) { u.post = offObstacles(b, p); return; }
    }
    u.post = offObstacles(b, { ...c });
  };
  const melee = members.filter((u) => !u.hero && !UNITS[u.kind].ranged), heroes = members.filter((u) => u.hero);
  const ranged = members.filter((u) => !u.hero && UNITS[u.kind].ranged);
  const all = [...melee, ...heroes, ...ranged]; // the front first
  const shape = groupForm(members);
  if (shape === 'square') { // 방진: a square block, as many ranks as files, the front rank toward the threat
    const W = Math.ceil(Math.sqrt(all.length)), rows = Math.ceil(all.length / W);
    all.forEach((u, i) => { const row = Math.floor(i / W), inRow = Math.min(W, all.length - row * W); put(u, ((rows - 1) / 2 - row) * FORM.rank, ((i % W) - (inRow - 1) / 2) * FORM.gap); });
  } else if (shape === 'loose') { // 산개: a wide, open grid, every other row half a step over
    const W = Math.ceil(Math.sqrt(all.length * 1.5)), rows = Math.ceil(all.length / W), dz = FORM.looseGap * 0.85;
    all.forEach((u, i) => { const row = Math.floor(i / W), inRow = Math.min(W, all.length - row * W); put(u, ((rows - 1) / 2 - row) * dz, ((i % W) - (inRow - 1) / 2 + (row % 2 ? 0.5 : 0)) * FORM.looseGap); });
  } else if (keep) { // 자유, taken where they stand: each keeps its place in the group, a straggling one drawn in
    const mx = members.reduce((a, u) => a + u.x, 0) / members.length, mz = members.reduce((a, u) => a + u.z, 0) / members.length;
    const reach = Math.max(...members.map((u) => Math.hypot(u.x - mx, u.z - mz))), k = reach > FORM.freeReach ? FORM.freeReach / reach : 1;
    for (const u of members) { const ox = (u.x - mx) * k, oz = (u.z - mz) * k; put(u, ox * fx + oz * fz, ox * px + oz * pz); }
  } else { // 자유, sent somewhere: no set shape; the group gathers close round the point, a loose crowd, blades to the front and bows behind
    const spots = all.map((_, i) => { const r = FORM.freeGather * Math.sqrt(i), a = i * 2.39996; return { ahead: r * Math.cos(a), side: r * Math.sin(a) }; })
      .sort((p, q) => q.ahead - p.ahead);
    all.forEach((u, i) => put(u, spots[i].ahead, spots[i].side));
  }
  spreadPosts(b, members, to);
  towerRoom(b, members);
  for (const u of members) {
    if (patrol && !instant) u.patrol = offObstacles(b, { x: u.x, z: u.z }); else u.patrol = undefined;
    u.march = !instant;
    u.halt = 0;
    u.lineFace = undefined;
    u.amove = !instant && (fight || patrol);
    if (!instant) u.hold = false; // 위치 사수 ends the moment the unit is sent somewhere
    u.homing = false;
    u.foe = null;
    u.target = null;
    // A fresh player order cancels any autonomous cavalry manoeuvre immediately.
    u.kiteX = u.kiteZ = undefined; u.kiteUntil = 0; u.kiteTarget = undefined;
    u.wheelPhase = undefined; u.wheelTarget = undefined; u.wheelUntil = 0;
    if (instant) { resetMountedRun(u); u.x = u.post!.x; u.z = u.post!.z; u.tile = tileAt(b, u.x, u.z)!; u.facing = Math.atan2(fx, fz); }
  }
  if (!instant) joinRanks(members);
}

/** 선 대형: the allies spread along a line drawn on the ground, from a to c, facing away from it toward the nearer foe.
 *  Too many for one rank across its length: more ranks behind, the fighters in front and the bows at the back.
 *  Each takes the spot along the line nearest its own place in the group, so none cross the others on the way. */
export function lineOrder(b: Battle, ids: number[], a: { x: number; z: number }, c: { x: number; z: number }, fight = false) {
  const members = b.units.filter((u) => ids.includes(u.id) && alive(u) && u.side === 'ally');
  const mid = { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 }, to = tileAt(b, mid.x, mid.z) ?? tileAt(b, c.x, c.z);
  if (!members.length || !to) return;
  let lx = c.x - a.x, lz = c.z - a.z;
  const L = Math.hypot(lx, lz) || 1;
  lx /= L; lz /= L;
  const threat = toWorld(nearestThreat(b, to));
  let fx = -lz, fz = lx; // facing: square to the line, the side the threat is on
  if ((threat.x - mid.x) * fx + (threat.z - mid.z) * fz < 0) { fx = -fx; fz = -fz; }
  const melee = members.filter((u) => !UNITS[u.kind].ranged), ranged = members.filter((u) => UNITS[u.kind].ranged);
  const shape = groupForm(members);
  const stand = (p: { x: number; z: number }) => { const t = tileAt(b, p.x, p.z); return !!t && !t.wall; };
  if (shape !== 'base') {
    // 선 대형 + 진형: the group keeps its formation's shape, laid along the line and centred on it, its front toward the threat
    const along = (u: Unit) => (u.x - a.x) * lx + (u.z - a.z) * lz;
    for (const [u, slot] of lineSlots(shape, [...melee, ...ranged], L, along)) {
      // a place off the ground (water, a wall) moves in along the line to the first that is, never all the way to its middle at once
      let side = slot.side;
      const at = () => ({ x: mid.x + lx * side + fx * slot.ahead, z: mid.z + lz * side + fz * slot.ahead });
      while (Math.abs(side) > 0.25 && !stand(at())) side -= Math.sign(side) * 0.25;
      u.post = offObstacles(b, stand(at()) ? at() : mid);
    }
    spreadPosts(b, members, to);
  } else {
  const W = Math.max(1, Math.min(members.length, Math.floor(L / FORM.gap) + 1));
  const ranks: Unit[][] = [];
  for (const u of [...melee, ...ranged]) { if (!ranks.length || ranks[ranks.length - 1].length >= W) ranks.push([]); ranks[ranks.length - 1].push(u); }
  ranks.forEach((rank, row) => {
    const along = (u: Unit) => (u.x - a.x) * lx + (u.z - a.z) * lz;
    rank.sort((p, q) => along(p) - along(q));
    const n = rank.length, span = Math.min(L, (W - 1) * Math.max(FORM.gap, L / Math.max(1, W - 1)));
    const spot = (t: number, back = row) => ({ x: a.x + lx * t - fx * back * FORM.rank, z: a.z + lz * t - fz * back * FORM.rank });
    let ts = rank.map((_, i) => (n === 1 ? L / 2 : (L - span) / 2 + (span * i) / (n - 1))), back = row;
    if (!ts.every((t) => stand(spot(t)))) { // part of the line is water or a wall: spread over the ground there is, not heaped in the middle
      const free = (k: number) => Array.from({ length: Math.ceil(L / 0.1) + 1 }, (_, i) => Math.min(L, i * 0.1)).filter((t) => stand(spot(t, k)));
      let on = free(row); if (!on.length) { back = 0; on = free(0); } // a back rank with no ground behind: into the front line
      if (on.length) ts = ts.map((_, i) => on[n === 1 ? on.length >> 1 : Math.round((i * (on.length - 1)) / (n - 1))]);
    }
    rank.forEach((u, i) => { const p = spot(ts[i], back); u.post = offObstacles(b, stand(p) ? p : mid); });
  });
  }
  for (const u of members) {
    u.patrol = undefined; u.march = true; u.halt = 0; u.amove = fight; u.hold = false; u.homing = false; u.foe = null; u.target = null;
    u.kiteX = u.kiteZ = undefined; u.kiteUntil = 0; u.kiteTarget = undefined;
    u.wheelPhase = undefined; u.wheelTarget = undefined; u.wheelUntil = 0;
    u.lineFace = Math.atan2(fx, fz);
  }
  joinRanks(members);
}

/** 선 대형 + 진형: the spots of a formation laid along a line of length L, as offsets from the line's middle
 *  (side: along the line; ahead: toward the threat, the line itself at 0). The group, fighters first, fills it front rank
 *  first; within each rank each takes the spot nearest its own place along the line, so none cross on the way. */
function lineSlots(shape: Formation, list: Unit[], L: number, along: (u: Unit) => number): [Unit, { side: number; ahead: number }][] {
  const n = list.length, rows: { side: number; ahead: number }[][] = [];
  const grid = (W: number, gapSide: number, gapRow: number, stagger = 0) => {
    for (let i = 0, row = 0; i < n; row++) {
      const inRow = Math.min(W, n - i), r: { side: number; ahead: number }[] = [];
      for (let k = 0; k < inRow; k++, i++) r.push({ side: (k - (inRow - 1) / 2 + (row % 2 ? stagger : 0)) * gapSide, ahead: -row * gapRow });
      rows.push(r);
    }
  };
  if (shape === 'square') grid(Math.ceil(Math.sqrt(n)), FORM.gap, FORM.rank);
  else if (shape === 'loose') grid(Math.max(1, Math.min(n, Math.floor(L / FORM.looseGap) + 1)), FORM.looseGap, FORM.looseGap * 0.85, 0.5);
  else grid(n, FORM.gap, FORM.rank);
  // squares stand centred on the line with their middle rank on it; a loose screen keeps its front on the line
  const depth = rows.length - 1, lift = shape === 'loose' ? 0 : (depth * FORM.rank) / 2;
  const out: [Unit, { side: number; ahead: number }][] = [];
  let i = 0;
  for (const r of rows) {
    const who = list.slice(i, i + r.length).sort((p, q) => along(p) - along(q)); i += r.length;
    const spots = [...r].sort((p, q) => p.side - q.side);
    who.forEach((u, k) => out.push([u, { side: spots[k].side, ahead: spots[k].ahead + lift }]));
  }
  return out;
}

/** 진형: those ordered together in 밀집 or 산개, as one body. */
export interface Ranks { form: Formation; us: Unit[]; pace: number; near?: boolean; at?: number }
function joinRanks(members: Unit[]) {
  const form = groupForm(members), r: Ranks | undefined = form === 'base' || members.length < 2 ? undefined : { form, us: members, pace: Math.min(...members.map(walkSpeed)) };
  for (const u of members) u.ranks = r;
}
/** 진형의 발맞춤: a body on the march keeps to its slowest man, till a foe is near enough to matter; then each goes at his own. */
function ranksPace(b: Battle, u: Unit): number {
  const r = u.ranks;
  if (!r || u.auto || !u.march) return Infinity;
  if (b.t >= (r.at ?? 0)) { r.at = b.t + 0.25; r.near = r.us.some((x) => alive(x) && b.units.some((o) => o.side === 'enemy' && alive(o) && o.rising <= 0 && d2(x, o) <= FORM.paceFree)); }
  return r.near ? Infinity : r.pace;
}
/** Does the body it stands in decide whom it fights? A fighter on foot with no order or task of its own. */
const inRanks = (b: Battle, u: Unit) => !!u.ranks && u.side === 'ally' && !u.auto && !u.hold && !u.stance && !b.hunt && !(u.target && alive(u.target)) &&
  !(u.march && !u.amove) && !((u.tauntUntil ?? 0) > b.t) && !keepsRange(u) && !UNITS[u.kind].mounted;
/** 밀집: a foe that has come up to anyone of the body. 산개: one that has come up to its own place. Nobody runs out after a foe further off. */
function ranksPick(b: Battle, u: Unit): Unit | null {
  const r = u.ranks!, spot = u.march ? u : u.post ?? u;
  const mates = r.form === 'square' ? b.units.filter((x) => x.ranks === r && alive(x)) : [];
  let n: Unit | null = null, nd = Infinity;
  for (const o of b.units) {
    if (o.side !== 'enemy' || !alive(o) || o.rising > 0) continue;
    if (r.form === 'square' ? !mates.some((x) => d2(x.march ? x : x.post ?? x, o) <= FORM.closeReach) : d2(spot, o) > FORM.looseReach) continue;
    const d = d2(u, o) - (u.foe === o ? BATTLE.retarget : 0);
    if (d < nd) { n = o; nd = d; }
  }
  return n;
}
/** Send allies after one foe: they chase it (around cliffs too) and fight it till it falls, then hold where they stand. */
export function attack(b: Battle, ids: number[], foe: Unit) {
  if (!alive(foe) || foe.side !== 'enemy') return;
  for (const u of b.units) {
    if (!ids.includes(u.id) || !alive(u) || u.side !== 'ally') continue;
    u.ranks = undefined; u.target = foe; u.foe = foe; u.march = false; u.amove = false; u.homing = false; u.halt = 0; u.hold = false; u.patrol = undefined;
    if (u.stance === 'follow') u.stance = undefined; // 돌격 goes on to the next foe once this one falls; 따라와 gives way to the order
  }
}

/** A unit's own walking speed on open ground: its kind's, with its gear. */
const walkSpeed = (u: Unit) => (UNITS[u.kind].speed * (u.hb?.speed ?? 1) * (1 + (u.gearSpeed ?? 0)) + (u.gearSpeedFlat ?? 0)) * (u.raider ? TACTICS.raidSpeed : 1);
/** 진형 위임: the allies given march together at the pace of the slowest among them. */
function matchPace(b: Battle, ids: number[]) {
  const members = b.units.filter((u) => ids.includes(u.id) && alive(u) && u.side === 'ally');
  const slowest = Math.min(...members.map(walkSpeed));
  for (const u of members) u.pace = slowest;
}

/** 정지 (S): drop every order, release 위치 사수, and resume normal combat behaviour from the current position. */
export function stop(b: Battle, ids: number[]) {
  for (const u of b.units) {
    if (!ids.includes(u.id) || !alive(u) || u.side !== 'ally') continue;
    u.post = offObstacles(b, { x: u.x, z: u.z });
    u.hold = false; u.stance = undefined;
    u.march = false; u.amove = false; u.target = null; u.foe = null; u.homing = false; u.halt = 0; u.patrol = undefined;
    u.kiteX = u.kiteZ = undefined; u.kiteUntil = 0; u.kiteTarget = undefined;
    u.wheelPhase = undefined; u.wheelTarget = undefined; u.wheelUntil = 0;
    resetMountedRun(u);
  }
}

/** 위치 사수: on, those allies stay on their posts and only strike what comes into reach; off, they fight as before. */
/** A shooter waits for orders where it was put; a thrower with nothing left to throw goes in like any fighter. */
const keepsRange = (u: Unit) => !!UNITS[u.kind].ranged && (!u.citadelSword || u.citadelSwap?.toSword === false) && !(UNITS[u.kind].ammo !== undefined && (u.ammo ?? 0) <= 0) && !(UNITS[u.kind].quiver !== undefined && (u.arrows ?? 0) <= 0);

export function holdGround(b: Battle, ids: number[], on: boolean) {
  for (const u of b.units) {
    if (!ids.includes(u.id) || !alive(u) || u.side !== 'ally') continue;
    u.hold = on;
    if (on) u.stance = undefined; // 위치 사수 in place of any 유지 명령
    if (on) { resetMountedRun(u); u.post = { x: u.x, z: u.z }; u.patrol = undefined; u.march = false; u.amove = false; u.target = null; u.foe = null; u.homing = false; } // held right where it stands
  }
}

/** 유지 명령: 돌격 (seek the nearest foe, on and on), 따라와 (keep beside a hero: the squad's own, else the nearest), or none.
 *  Any other order (move, attack, hold) ends it. False when 따라와 finds no hero to follow. */
export function setStance(b: Battle, ids: number[], stance: 'charge' | 'follow' | null): boolean {
  const us = b.units.filter((u) => ids.includes(u.id) && alive(u) && u.side === 'ally');
  const heroes = b.units.filter((h) => h.hero && alive(h) && h.side === 'ally');
  if (stance === 'follow' && !heroes.some((h) => !ids.includes(h.id)) && !(heroes.length && us.some((u) => !u.hero))) return false;
  for (const u of us) {
    u.stance = undefined; u.followLead = undefined; u.followOff = undefined;
    if (!stance) continue;
    if (stance === 'follow') {
      const pick = (hs: Unit[]) => hs.filter((h) => h !== u).sort((p, q) => d2(u, p) - d2(u, q))[0];
      const lead = pick(heroes.filter((h) => h.squad === u.squad && !ids.includes(h.id))) ?? pick(heroes.filter((h) => !ids.includes(h.id))) ?? pick(heroes.filter((h) => h.squad === u.squad)) ?? pick(heroes);
      if (!lead || u.hero && lead === u) continue;
      const dx = u.x - lead.x, dz = u.z - lead.z, l = Math.hypot(dx, dz), k = l > STANCE.followSpread ? STANCE.followSpread / l : 1;
      u.followLead = lead.id; u.followOff = { x: dx * k, z: dz * k };
    }
    u.stance = stance;
    resetMountedRun(u); u.hold = false; u.patrol = undefined; u.march = false; u.amove = false; u.target = null; u.homing = false;
  }
  return true;
}

/** 부대 AI on or off for these allies. On, it drops whatever it was told and fights for itself; off, it stands where it is. */
export function setAuto(b: Battle, ids: number[], on: boolean, line = false) {
  const group = on ? (b.autoGroups = (b.autoGroups ?? 0) + 1) : undefined; // those picked now are one body from here on
  b.lineThink = 0;
  for (const u of b.units) {
    if (!ids.includes(u.id) || !alive(u) || u.side !== 'ally') continue;
    u.auto = on || undefined;
    u.autoGroup = group;
    u.autoMode = on ? (line ? 'line' : 'charge') : undefined; // what the player chose (a rider in a 진형 squad still charges)
    u.autoLine = on && line && !UNITS[u.kind].mounted ? true : undefined; // a rider held in the ranks is wasted: he charges as ever
    u.pace = undefined;
    u.stance = undefined; u.followLead = undefined; u.hold = false; u.patrol = undefined; u.march = false; u.amove = false; u.target = null; u.homing = false;
    resetMountedRun(u);
    if (on) {
      if (u.autoLine && (u.form ?? 'base') === 'base') u.form = 'square'; // 0.244 진형 위임: 대형 없이(자유) 맡기면 방진으로, 정해 둔 대형은 그대로 지켜 이동
      u.autoSpot = { x: u.x, z: u.z };
    } else { u.foe = null; u.post = offObstacles(b, { x: u.x, z: u.z }); u.wheelPhase = undefined; u.backUntil = 0; u.backFrom = undefined; }
  }
}
/** 부대 AI: what it must not stray far from while it fights: the chapel or the cart, the height; none in an open fight.
 *  A place still to be won (a banner, a grave, a gate) is never one: 위임 fights, it does not do the battle's work. */
function autoAnchor(b: Battle): { x: number; z: number } | null {
  if (b.shrine && b.shrine.hp > 0) return b.shrine;
  if (b.mode === 'height') return toWorld(b.island.camp);
  return null;
}
/** 부대 AI: the nearest foe up and about; with something to keep, only one come near it (or near the man himself). */
function autoPick(b: Battle, u: Unit): Unit | null {
  const a = autoAnchor(b);
  let n: Unit | null = null;
  for (const o of b.units) {
    if (!alive(o) || o.side !== 'enemy' || o.rising > 0) continue;
    if (a && d2(o, a) > STANCE.anchorLeash && d2(u, o) > STANCE.selfGuard) continue;
    if ((u.noWay?.[o.id] ?? 0) > b.t && !inReach(u, o, b)) continue; // no way to it found lately (behind a barricade, up on a wall)
    if (!n || d2(u, o) < d2(u, n)) n = o;
  }
  return n;
}
/** 부대 AI with nobody to fight, guarding something: back to where it was handed over. It stands where it is in an open fight, and by a cart (never along with it). */
const autoHome = (b: Battle, u: Unit) => (autoAnchor(b) && !b.cart && u.autoSpot ? offObstacles(b, u.autoSpot) : null);
/** 위임: the work a battle still has to be done by hand, while every delegated man stands with nobody to fight. Null when somebody is at it. */
export type IdleTask = 'seal' | 'cart' | 'banner' | 'task';
export function idleTask(b: Battle): IdleTask | null {
  if (b.phase !== 'fight') return null;
  const men = b.units.filter((u) => alive(u) && u.side === 'ally' && u.auto);
  if (!men.length || men.some((u) => (u.foe && alive(u.foe)) || (u.target && alive(u.target)) || u.march)) return null;
  const at = (p: { x: number; z: number }, reach: number) => b.units.some((u) => alive(u) && u.side === 'ally' && d2(u, p) <= reach);
  if (b.goal === 'seal') {
    const open = b.island.graves.filter((_, i) => b.seals![i] < GOAL.sealTime).map(toWorld);
    return open.length && !open.some((g) => at(g, GOAL.sealReach)) ? 'seal' : null;
  }
  if (b.cart) return b.cart.i < b.cart.path.length && !(b.shrine && at(b.shrine, MODE.cartNear)) ? 'cart' : null;
  if (b.mode === 'breach') return b.flag && !at(b.flag, MODE.flagReach) ? 'banner' : null;
  return b.flag && !at(b.flag, MODE.flagReach) ? 'task' : null; // 4장: the towers, the gate, the squares
}

/** 진형 위임: a foe come up to the ranks (a bowman: one in his range), else none. */
function linePick(b: Battle, u: Unit): Unit | null {
  let n: Unit | null = null;
  const far = keepsRange(u) ? UNITS[u.kind].range : STANCE.lineBreak;
  for (const o of b.units) if (alive(o) && o.side === 'enemy' && o.rising <= 0 && d2(u, o) <= far && (!n || d2(u, o) < d2(u, n))) n = o;
  return n;
}
/** 진형 위임, every so often for each squad: while its ranks are fighting it stands; otherwise it draws up and goes forward
 *  in step toward the nearest foe, stopping short by its shooters' reach (or before what it keeps, in a fight that has one). */
function autoLineStep(b: Battle) {
  if (b.t < (b.lineThink ?? 0)) return;
  b.lineThink = b.t + STANCE.lineRethink;
  const squads = new Map<number, Unit[]>();
  for (const u of b.units) if (u.autoLine && alive(u) && u.side === 'ally' && u.rising <= 0 && !u.hold) squads.set(u.autoGroup ?? 0, [...(squads.get(u.autoGroup ?? 0) ?? []), u]); // by who was delegated together
  b.lineDest ??= {};
  for (const [q, us] of squads) {
    const free = us.filter((u) => !(u.target && alive(u.target)) && !(u.march && !u.lineMarch)); // one the player sent off is his till it gets there
    if (!free.length) continue;
    const engaged = free.some((u) => !keepsRange(u) && u.foe && alive(u.foe) && d2(u, u.foe) <= STANCE.lineBreak + 0.5);
    if (engaged) continue; // the ranks are at it: no marching off now
    const cx = free.reduce((a, u) => a + u.x, 0) / free.length, cz = free.reduce((a, u) => a + u.z, 0) / free.length, mid = { x: cx, z: cz };
    const a = autoAnchor(b);
    b.lineFoe ??= {};
    const was = b.lineFoe[q];
    if (was !== undefined && free.some((u) => u.march && u.route?.none !== undefined)) for (const u of free) (u.noWay ??= {})[was] = b.t + STANCE.noWayFor; // no way to the one it went for
    let foe: Unit | null = null;
    for (const o of b.units) if (alive(o) && o.side === 'enemy' && o.rising <= 0 && !(a && d2(o, a) > STANCE.anchorLeash) && !free.some((u) => (u.noWay?.[o.id] ?? 0) > b.t) && (!foe || d2(mid, o) < d2(mid, foe))) foe = o;
    if (foe) b.lineFoe[q] = foe.id; else delete b.lineFoe[q];
    let dest: { x: number; z: number } | null = null;
    if (a) { // before what it keeps, facing the trouble
      const tx = foe ? foe.x - a.x : 0, tz = foe ? foe.z - a.z : 0, l = Math.hypot(tx, tz) || 1;
      const spots = free.map((u) => u.autoSpot).filter((p): p is { x: number; z: number } => !!p);
      if (foe) dest = { x: a.x + (tx / l) * STANCE.lineFront, z: a.z + (tz / l) * STANCE.lineFront };
      else if (!b.cart && spots.length) dest = { x: spots.reduce((n, p) => n + p.x, 0) / spots.length, z: spots.reduce((n, p) => n + p.z, 0) / spots.length }; // nobody left: back to where it was handed over
    } else if (foe) {
      const shooters = free.filter(keepsRange), stand = UNITS[foe.kind].ranged ? STANCE.lineCloseIn : shooters.length ? Math.min(STANCE.lineStandoffMax, Math.max(...shooters.map((u) => UNITS[u.kind].range)) * 0.7) : STANCE.lineCloseIn;
      // (a bowman of theirs will not come to the ranks: the ranks go to him)
      const dx = cx - foe.x, dz = cz - foe.z, l = Math.hypot(dx, dz) || 1;
      if (l <= stand + 0.8) continue; // drawn up within reach already: hold and let them come
      dest = { x: foe.x + (dx / l) * stand, z: foe.z + (dz / l) * stand };
    }
    // back from the player's errand: a man far from the body of his squad, into the ranks again
    const hub = free.reduce((h, u) => (free.filter((o) => d2(o, u) <= STANCE.lineRejoin).length > free.filter((o) => d2(o, h) <= STANCE.lineRejoin).length ? u : h), free[0]); // the man with the most of his squad about him
    const near = free.filter((u) => d2(u, hub) <= STANCE.lineRejoin), body = near.length ? { x: near.reduce((a, u) => a + u.x, 0) / near.length, z: near.reduce((a, u) => a + u.z, 0) / near.length } : mid;
    const strays = free.some((u) => !u.march && d2(u, body) > STANCE.lineRejoin);
    if (!dest && strays) dest = body;
    if (!dest) continue;
    const last = b.lineDest[q], marching = free.some((u) => u.march);
    if (last && d2(last, dest) < STANCE.lineResend && !strays && (marching || d2(mid, last) < 1.5)) continue; // still on its way, or there
    b.lineDest[q] = dest;
    const ids = free.map((u) => u.id);
    order(b, ids, dest, false, true);
    matchPace(b, ids);
    for (const u of free) u.lineMarch = true;
  }
}

/** Where trouble comes from: the nearest enemy, else the graves. */
function nearestThreat(b: Battle, from: Tile): Tile {
  const enemies = b.units.filter((u) => alive(u) && u.side === 'enemy').map((u) => u.tile);
  const pool = enemies.length ? enemies : b.island.graves;
  return pool.reduce((best, t) => (dist(t, from) < dist(best, from) ? t : best));
}

// ---------- heroes' skills ----------
export const has = (u: Unit, p: Perk) => !!u.perks?.has(p);
/** Does the army carry this relic into the fight? */
export const rel = (b: Battle, r: RelicId) => b.relics.has(r);
const soldier = (u: Unit) => u.side === 'ally' && !u.hero;

/** An auto skill fires if the hero has it and it is ready; then it waits out its cooldown. */
function fire(b: Battle, u: Unit, p: Perk) {
  if (!has(u, p) || b.t < (u.ready?.get(p) ?? 0)) return false;
  (u.ready ??= new Map()).set(p, b.t + PERKS[p].auto!);
  b.events.push({ type: 'perk', id: u.id, perk: p });
  return true;
}

/** 부대장: an ally hero leads the squad it is formed in, and what it gives others reaches that squad alone, wherever its soldiers stand
 *  (a hero formed apart, squad 0, leads no one but itself). A foe's hero still reaches whoever stands near it. */
const ledBy = (h: Unit, x: Unit) => x === h || (h.side === 'ally' ? (h.squad ?? 1) > 0 && (x.squad ?? 1) === (h.squad ?? 1) : true);
/** The hero with this skill who leads u (an ally: u's own squad leader; a foe: one within r), or null. */
function aura(b: Battle, u: Unit, p: Perk, r: number): Unit | null {
  for (const h of b.units) if (h.hero && alive(h) && h.side === u.side && has(h, p) && (h.side === 'ally' ? ledBy(h, u) : d2(h, u) <= r)) return h;
  return null;
}


/** A commanding skill grows with the soldiers of its kind it leads (its squad; a foe's hero, its side): +10% a head, at most +60%. */
const perHead = (b: Battle, h: Unit | null, kind: (k: UnitKind) => boolean, each = 0.1) =>
  !h ? 0 : Math.min(0.6, each * b.units.filter((x) => !x.hero && alive(x) && x.side === h.side && ledBy(h, x) && kind(x.kind)).length);
const SHIELDED = (k: UnitKind) => hasSkill(k, 'shield');
const SPEARS = (k: UnitKind) => hasSkill(k, 'antiCharge');

const XBOWS = { has: (k: UnitKind) => hasSkill(k, 'xbow') }; // 「쇠뇌」 ability
const rangeOf = (u: Unit) => UNITS[u.kind].range + (u.relicRange ?? 0) + (u.citadelSword ? 0 : gearFx(u.equipment).range ?? 0) + (has(u, 'longHaft') ? 0.4 : 0) + (has(u, 'farShot') ? 1.5 : 0) + (u.farBonus ?? 0) + (u.hb?.range ?? 0);
const foesNear = (b: Battle, u: Unit, r: number) => b.units.filter((o) => alive(o) && o.side !== u.side && o.rising <= 0 && d2(u, o) <= r);

/** The next foe behind o, seen from u, within `behind` of it. */
function behind(b: Battle, u: Unit, o: Unit, gap: number) {
  const dx = o.x - u.x, dz = o.z - u.z, l = Math.hypot(dx, dz) || 1;
  let best: Unit | null = null, bd = Infinity;
  for (const x of b.units) {
    if (x === o || !alive(x) || x.side !== o.side || x.rising > 0) continue;
    const ax = x.x - o.x, az = x.z - o.z, along = (ax * dx + az * dz) / l, d = Math.hypot(ax, az);
    if (along > 0.1 && d <= gap && along / d > 0.7 && d < bd) { best = x; bd = d; }
  }
  return best;
}

/** Auto skills that fire on their own, whatever the hero is doing. */
function autos(b: Battle, u: Unit) {
  const foe = u.foe && alive(u.foe) ? u.foe : null;
  if (foe && has(u, 'bash') && !shooting(u, foe) && inReach(u, foe, b) && fire(b, u, 'bash')) foe.stun = Math.max(foe.stun, 1.5);
  if (has(u, 'taunt') && foesNear(b, u, 6).length >= 2 && fire(b, u, 'taunt'))
    { for (const e of foesNear(b, u, 6)) { e.foe = u; e.tauntUntil = b.t + 4; } u.braceUntil = b.t + 4; } // the hero braces while it holds them
  // 찌르고 빠지기: a foe too close for the spear gets a step back and a hard thrust
  const close = foe && d2(u, foe) < 1.2 ? foe : null;
  if (close && has(u, 'riposte') && fire(b, u, 'riposte')) {
    const dx = u.x - close.x, dz = u.z - close.z, l = Math.hypot(dx, dz) || 1;
    place(b, u, u.x + (dx / l) * 0.5, u.z + (dz / l) * 0.5);
    hurt(b, close, UNITS[u.kind].dmg * u.power * 2, u, false);
  }
  if (has(u, 'whirl') && foesNear(b, u, 1.5).length >= 3 && fire(b, u, 'whirl'))
    for (const e of foesNear(b, u, 1.5)) hurt(b, e, UNITS[u.kind].dmg * u.power * 1.2, u, false);
}

// ---------- 장수: each hero's passive and automatic skill ----------
const HF = HERO_FX;
/** A skill's value (strengthened at 공훈 2). */
/** 총대장의 지휘 방식: its numbers for an ally of the army (not a hired company or the legion), while the commander stands and it is this way. */
const cmd = <K extends CommandId>(b: Battle, u: Unit, id: K): (typeof COMMAND_FX)[K] | null =>
  b.cmd?.way === id && !b.cmd.down && u.side === 'ally' && !u.merc && !u.legion ? COMMAND_FX[id] : null;
const cv = (b: Battle, v: readonly [number, number]) => v[b.cmd!.strong ? 1 : 0];
/** What the command adds to this blow (or takes off it) on this foe. */
function cmdAt(b: Battle, u: Unit, o: Unit, shoot: boolean): number {
  if (!b.cmd || b.cmd.down || o.side === u.side) return 0;
  const p = cmd(b, u, 'pincer');
  if (p) {
    if (shoot) return 0;
    if (attackArc(o, u) === 'front') return -p.cost;
    const f = o.foe;
    return f && f !== u && alive(f) && f.side === u.side && d2(f, o) <= p.reach ? cv(b, p.gain) : 0;
  }
  const f = cmd(b, u, 'focus'); if (f) return struckTogether(b, u, o) ? cv(b, f.gain) : -f.cost;
  const h = cmd(b, u, 'hunt'); if (h) return o.gen || o.captain || o.leader || o.hero ? cv(b, h.gain) : -h.cost;
  const s = cmd(b, u, 'hamper'); if (s) return o.stun > 0 || (o.rootUntil ?? 0) > b.t || (o.slowUntil ?? 0) > b.t ? cv(b, s.gain) : -s.cost;
  const m = cmd(b, u, 'mercy'); return m ? -m.cost : 0;
}
/** The standing part of the command, on each ally afresh every step; and the end of it when the commander falls. */
function cmdField(b: Battle, on: (x: Unit) => Unit) {
  const c = b.cmd;
  if (!c || c.down) return;
  const lead = b.units.find((u) => u.id === c.id);
  if (lead && !alive(lead) && rel(b, 'cloak')) { if (!c.kept) { c.kept = true; b.events.push({ type: 'relic', relic: 'cloak' }); } } // 장수의 망토: his way of fighting outlives him
  else if (!lead || !alive(lead)) { c.down = true; b.events.push({ type: 'command', down: true }); return; }
  const hold = COMMAND_FX.hold, br = COMMAND_FX.breach, rk = COMMAND_FX.ranks;
  if (c.way === 'hold') { for (const x of b.units) if (cmd(b, x, 'hold')) on(x).hMove! *= 1 - hold.slow; }
  else if (c.way === 'breach') { for (const x of b.units) if (cmd(b, x, 'breach') && cmdPace(b, x) === 'near') { // 강행군 with it: the better of the two, never both
    const doc = (x.docSt?.advUntil ?? 0) > b.t ? x.docFx?.march?.speed ?? 0 : 0;
    on(x).hMove! *= (1 + Math.max(doc, cv(b, br.speed))) / (1 + doc);
  } } else if (c.way === 'rotate') { for (const x of b.units) if (cmd(b, x, 'rotate') && cmdPace(b, x) === 'far' && x.hp < x.maxHp * COMMAND_FX.rotate.under) { // 가죽 장화 with it: the better of the two
    const boots = rel(b, 'boots') ? 1.25 : 1;
    on(x).hMove! *= Math.max(boots, 1 + cv(b, COMMAND_FX.rotate.speed)) / boots;
  } }
  else if (c.way === 'ranks') {
    const us = b.units.filter((x) => alive(x) && x.rising <= 0 && x.side === 'ally');
    for (const x of us) if (cmd(b, x, 'ranks')) {
      let n = 0, near = Infinity;
      for (const y of us) if (y !== x) { const d = d2(x, y); if (d <= rk.beside) n++; if (d < near) near = d; }
      if (n >= rk.two && (x.form ?? 'base') !== 'base') on(x).hDef! += cv(b, rk.def);
      else if (near > rk.alone) on(x).hTake! *= 1 + rk.take;
    }
  }
}
/** 강습·교대: whether its own steps bring it nearer the foe closest to it, or take it away (a foe's steps, and what it was ordered, count for nothing). */
function cmdPace(b: Battle, u: Unit): 'near' | 'far' | undefined {
  const p = u.stride ??= { x: u.x, z: u.z, t: b.t, until: -1 };
  if (b.t - p.t >= 0.25) {
    let e: Unit | undefined, d = Infinity;
    for (const o of b.units) if (o.side !== u.side && alive(o) && o.rising <= 0) { const n = d2(o, u); if (n < d) { d = n; e = o; } }
    const by = e ? d - Math.hypot(p.x - e.x, p.z - e.z) : 0;
    if (Math.abs(by) > 0.1) { p.way = by < 0 ? 'near' : 'far'; p.until = b.t + 0.4; }
    p.x = u.x; p.z = u.z; p.t = b.t;
  }
  return p.until > b.t ? p.way : undefined;
}
/** 집중: whether another of its side has struck this foe of late; and the blow noted for the next to ask. */
function struckTogether(b: Battle, u: Unit, o: Unit): boolean {
  const s = o.struck ??= [], since = b.t - COMMAND_FX.focus.within, with_ = s.some((x) => x.id !== u.id && x.t >= since);
  o.struck = [{ id: u.id, t: b.t }, ...s.filter((x) => x.id !== u.id)].slice(0, 2);
  return with_;
}
const sv = (u: Unit, v: number | readonly [number, number]) => fx(v, (u.merit ?? 0) >= 2);
/** A hero's attack skill: kind of blow says which gear counts. 투척 기술 (작살·연투): 투척 장비의 공격력만, 다른 장비 공격력은 안 붙는다. */
const heroBase = (u: Unit, kind: 'melee' | 'ranged' | 'thrown' = 'melee') => UNITS[u.kind].dmg * (kind === 'thrown' ? u.power / (1 + (u.gearDmgPct ?? 0)) * (1 + (u.gearThrowPct ?? 0)) : u.power) * (u.hb?.dmg ?? 1);
const alliesNear = (b: Battle, u: Unit, r: number) => b.units.filter((x) => alive(x) && x.side === u.side && x.rising <= 0 && d2(x, u) <= r);
/** Has it stood on the spot this long? */
const stillFor = (b: Battle, u: Unit, s: number) => b.t - (u.movedAt ?? -99) >= s;
/** Kinds that hold a line: with a shield or a spear, on foot, not a shooter. */
export const holdsLine = (k: UnitKind) => (UNITS[k].shield !== undefined || !!UNITS[k].antiCharge) && !UNITS[k].ranged && !UNITS[k].mounted;
/** Big game for 고래잡이: riders, the heavy, the bosses and captains. */
const bigFoe = (o: Unit) => !!UNITS[o.kind].mounted || massOf(o) >= 1.5 || !!o.gen || !!o.captain;
const SHIELD_KIT = ['shield', 'guard', 'wall', 'shieldWall', 'bigWall', 'pavise', 'cover'] as const;
const bareKit = new Map<UnitKind, UnitStats>();
/** A unit's own numbers: its kind's, less everything its shield gave once that shield is broken (도끼 부대). Every reading
 *  of a shield part on a unit goes through here, so a broken shield guards nothing anywhere. */
export function kitOf(u: Unit): UnitStats {
  if (!u.shattered) return UNITS[u.kind];
  let k = bareKit.get(u.kind);
  if (!k) { k = { ...UNITS[u.kind] }; for (const f of SHIELD_KIT) delete (k as Partial<UnitStats>)[f]; bareKit.set(u.kind, k); }
  return k;
}
const shielded = (o: Unit) => shieldSize(o.kind) !== undefined && !o.shattered;
/** Its gear's cut off arrows: a piece made for the shield goes with the shield. */
const gearArrow = (o: Unit) => (o.shattered && o.equipment && gearFit(o.equipment) === 'shield' ? 1 : o.gearShield ?? 1);
/** A shield up on its front: carried, or the 파비스 while it is planted. */
const bearsFront = (o: Unit) => kitOf(o).shield !== undefined || !!o.planted;
/** Its shield is where a blow up close meets it: not the 파비스 slung on the back. */
const shieldUp = (o: Unit) => shielded(o) && (UNITS[o.kind].pavise === undefined || !!o.planted);
/** How many times faster a blow of his wears the shield that stops it: the axe's whole gift, and what adds to it. */
function shieldWear(by: Unit, ranged: boolean): number {
  const own = by.side === 'enemy' ? foeBreak(by.kind) : UNITS[by.kind].shieldBreak ?? 1; // a heavy javelin sticks in the shield and drags it down
  if (ranged && by.kind !== 'axethrower') return UNITS[by.kind].ammo !== undefined ? own : 1;
  return Math.max(own, has(by, 'armorSplit') ? 2 : 1, by.hk === 'bran' ? sv(by, HF.bran.shieldWear) : 1) * (by.docFx?.shieldWear ?? 1);
}
/** 방패 체력: what the shield kept off its bearer comes off the shield (never a boss's). Called once the blow is done, so the one that
 *  breaks it is still stopped. At nothing the shield gives way: a stagger, and from now on it is a bare man. */
function wearShield(b: Battle, o: Unit, kept: number, by: Unit, ranged: boolean) {
  if (kept <= 0 || o.shieldMax === undefined || o.shattered || o.gen) return;
  const was = o.shieldHp!;
  o.shieldHp = Math.max(0, was - kept * shieldWear(by, ranged));
  if (o.shieldHp <= 0) {
    o.shattered = true; o.planted = false;
    o.stun = Math.max(o.stun, by.docFx?.shatterStun ?? SHIELD.stagger);
    if (by.docFx?.shieldWear) proc(by, 'shieldSplit');
    b.events.push({ type: 'shatter', id: o.id, by: by.id });
  } else if (was >= o.shieldMax / 2 && o.shieldHp < o.shieldMax / 2) b.events.push({ type: 'shieldCrack', id: o.id });
}
/** 군터·미라: nothing shoves them about. */
const unpushed = (u: Unit) => u.hk === 'gunter' || u.hk === 'mira' || !!u.docSt?.firm; // 진지 사수
/** Before a hero's front: within the half circle it faces (toward `at`). */
const ahead = (u: Unit, at: { x: number; z: number }, x: Unit, cos = 0.3) => Math.cos(Math.atan2(x.x - u.x, x.z - u.z) - Math.atan2(at.x - u.x, at.z - u.z)) > cos;
function guardFor(b: Battle, x: Unit, until: number, cut: number) {
  if ((x.hGuardUntil ?? 0) > b.t) { x.hGuardCut = Math.max(x.hGuardCut ?? 0, cut); x.hGuardUntil = Math.max(x.hGuardUntil!, until); }
  else { x.hGuardUntil = until; x.hGuardCut = cut; }
}
/** Slide a body toward a point in short steps, as far as the ground lets it (a cliff stops it). */
function drag(b: Battle, x: Unit, to: { x: number; z: number }) {
  const dx = to.x - x.x, dz = to.z - x.z, l = Math.hypot(dx, dz), n = Math.ceil(l / 0.25);
  for (let i = 1; i <= n; i++) {
    const t = tileAt(b, x.x + (dx / n), x.z + (dz / n));
    if (!t || (t !== x.tile && !linked(x.tile, t))) break;
    place(b, x, x.x + dx / n, x.z + dz / n);
  }
  x.kv = undefined; x.route = null;
}

/** The passives that shape those around a hero, worked out afresh each step. */
function heroField(b: Battle) {
  for (const u of b.units) if (u.hDef !== undefined) { u.hDef = 0; u.hTake = 1; u.hPace = 1; u.hMove = 1; u.hEva = 0; }
  const on = (x: Unit) => { if (x.hDef === undefined) { x.hDef = 0; x.hTake = 1; x.hPace = 1; x.hMove = 1; x.hEva = 0; } return x; };
  for (const h of b.units) {
    if (!h.hk || !alive(h) || h.rising > 0) continue;
    switch (h.hk) {
      case 'elin':
        if (stillFor(b, h, HF.elin.stillFor)) on(h).hTake! *= 1 - sv(h, HF.elin.stillCut);
        on(h).hDef! += HF.elin.def;
        break;
      case 'gunter': on(h).hDef! += sv(h, HF.gunter.def); break;
      case 'oswin': on(h).hDef! += HF.oswin.def; break;
      case 'kai': if (nearTree(b, h.x, h.z)) on(h).hEva! += sv(h, HF.kai.treeEva); break;
      case 'barak': if (foesNear(b, h, HF.barak.rageR).length >= 3) on(h).hTake! *= 1 + HF.barak.crowdTake; break;
      case 'marcel': on(h).hDef! += sv(h, HF.marcel.def); h.hMove! *= 1 - HF.marcel.slow; break;
      case 'odo': on(h).hPace! *= 1 - sv(h, HF.odo.stillPace); break; // 파비스: a crossbow is loosed standing anyway, so always
      case 'bayar': on(h).hMove! *= 1 + sv(h, HF.bayar.speed); break;
    }
  }
  cmdField(b, on);
  for (const x of b.units) if ((x.sunderUntil ?? 0) > b.t) on(x).hDef! -= HF.guillaume.sunder; // 갑옷 쪼개기: plate split open for a while
}

/** 방패 꿰기: say it once per stuck shield, not on every throw. */
const by_word = (o: Unit, b: Battle) => !((o.shieldOffUntil ?? 0) > b.t + 0.5);
/** A hero's own blow, made heavier by its passive against the foes it knows best. */
function heroBlow(b: Battle, u: Unit, o: Unit, shoot: boolean, dmg: number) {
  const ot = UNITS[o.kind];
  switch (u.hk) {
    case 'mira': if (o.tile.h < u.tile.h) dmg *= 1 + sv(u, HF.mira.lowDmg); break;
    case 'bran': if (nearTree(b, o.x, o.z)) dmg *= 1 + sv(u, HF.bran.treeDmg); break; // his shield-breaking: shieldWear
    case 'rena': if (o.hp < o.maxHp * HF.rena.below) dmg *= 1 + sv(u, HF.rena.lowDmg); break; // 약자 사냥
    case 'drek': if (o.gen || o.captain) dmg *= 1 + sv(u, HF.drek.bossDmg); break; // 선장의 원한
    case 'nessa': if (shoot && shielded(o)) { o.shieldOffUntil = b.t + sv(u, HF.nessa.breakFor); if (by_word(o, b)) b.events.push({ type: 'counter', id: o.id, word: '방패 꿰기' }); } break;
    case 'bern': if (ot.antiCharge) dmg *= 1 + sv(u, HF.bern.spearDmg); break;
    case 'guillaume': if (!shoot && (ot.def ?? 0) >= HF.guillaume.heavyDef) dmg *= 1 + sv(u, HF.guillaume.heavyDmg); if (!shoot) o.sunderUntil = b.t + HF.guillaume.sunderFor; break;
    case 'matilda': if (shoot && ot.mounted) dmg *= 1 + sv(u, HF.matilda.riderDmg); break;
    case 'barak': dmg *= 1 + Math.min(sv(u, HF.barak.rageMax), foesNear(b, u, HF.barak.rageR).length * sv(u, HF.barak.rageEach)); break;
  }
  return dmg;
}

/** 수호의 맹세: a blow that would fell 헤드윅 leaves her standing at 1, now and then. 구호: the first few of ours that would fall hold on at 1
 *  (each soldier once), and nothing gets through for a breath: time to pull him out. */
function pledge(b: Battle, o: Unit, dmg: number) {
  if (o.side !== 'ally' || o.hp - dmg > 0) return dmg;
  if (o.hk === 'hedwig' && b.t >= (o.pledgeAt ?? 0)) {
    o.pledgeAt = b.t + sv(o, HF.hedwig.pledgeEvery);
    b.events.push({ type: 'heroSkill', id: o.id, name: '수호의 맹세', passive: true });
    return Math.max(0, o.hp - 1);
  }
  const m = cmd(b, o, 'mercy');
  if (m && !o.hero && !o.spared && (b.cmd!.spared ?? 0) < cv(b, m.times)) {
    b.cmd!.spared = (b.cmd!.spared ?? 0) + 1; o.spared = true; o.standUntil = b.t + m.stand;
    b.events.push({ type: 'counter', id: o.id, word: '구호!' });
    return Math.max(0, o.hp - 1);
  }
  return dmg;
}

/** 개성 가운데 저절로 나가는 동작: each fires when its moment comes, then waits out its interval (HERO_DEFS every). */
const HERO_SKILLS: Partial<Record<HeroKey, (b: Battle, u: Unit, foe: Unit | null) => boolean>> = {
  ulric: (b, u, foe) => {
    const held = foesNear(b, u, sv(u, HF.ulric.tauntR)).filter((x) => !x.gen);
    if (held.length < 2) return false;
    for (const e of held) { e.foe = u; e.tauntUntil = b.t + HF.ulric.tauntFor; }
    guardFor(b, u, b.t + HF.ulric.tauntFor, HF.ulric.tauntCut);
    if (foe && !shooting(u, foe) && inReach(u, foe, b)) { b.events.push({ type: 'attack', id: u.id, target: foe.id }); hurt(b, foe, heroBase(u), u, false); }
    return true;
  },
  rowena: (b, u, foe) => {
    if (!foe || !shooting(u, foe) || d2(u, foe) > bowReach(u, foe)) return false;
    u.hShot = { ...u.hShot, fire: sv(u, HF.rowena.fireN) };
    return true;
  },
  sigrid: (b, u) => {
    let prey: Unit | null = null;
    for (const o of foesNear(b, u, HF.sigrid.reach)) if (d2(u, o) > 1.6 && sight(b, u, o) && (!prey || o.maxHp > prey.maxHp)) prey = o;
    if (!prey) return false;
    const dx = prey.x - u.x, dz = prey.z - u.z, l = Math.hypot(dx, dz) || 1;
    u.facing = Math.atan2(dx, dz);
    b.events.push({ type: 'attack', id: u.id, target: prey.id });
    if (!prey.gen && massOf(prey) < 3) drag(b, prey, { x: u.x + (dx / l) * 1.0, z: u.z + (dz / l) * 1.0 });
    hurt(b, prey, heroBase(u, 'thrown'), u, false); // 작살 던지기: 투척 기술
    if (alive(prey)) prey.stun = Math.max(prey.stun, sv(u, HF.sigrid.stun) * (prey.gen ? 0.5 : 1));
    return true;
  },
  kasim: (b, u, foe) => {
    if (!foe || shooting(u, foe) || !inReach(u, foe, b)) return false;
    const cut = foesNear(b, u, 1.9).sort((p, q) => d2(u, p) - d2(u, q)).slice(0, sv(u, HF.kasim.cutN));
    const dx = foe.x - u.x, dz = foe.z - u.z, l = Math.hypot(dx, dz) || 1;
    u.facing = Math.atan2(dx, dz);
    b.events.push({ type: 'attack', id: u.id, target: foe.id });
    for (const x of cut) { hurt(b, x, heroBase(u), u, false); if (alive(x)) x.slowUntil = b.t + HF.kasim.slowFor; }
    drag(b, u, { x: foe.x + (dx / l) * 0.6, z: foe.z + (dz / l) * 0.6 }); // through to its side
    return true;
  },
  laila: (b, u, foe) => {
    if (!foe || !shooting(u, foe) || d2(u, foe) > bowReach(u, foe)) return false;
    const marks = b.units.filter((o) => alive(o) && o.side !== u.side && o.rising <= 0 && d2(u, o) <= bowReach(u, o) && (o === foe || ahead(u, foe, o, HF.laila.arc)) && sight(b, u, o))
      .sort((p, q) => d2(u, p) - d2(u, q)).slice(0, sv(u, HF.laila.arrows));
    u.facing = Math.atan2(foe.x - u.x, foe.z - u.z);
    for (const o of marks) { b.events.push({ type: 'shoot', id: u.id, target: o.id }); hurt(b, o, heroBase(u), u, true); }
    return true;
  },
  magda: (b, u) => {
    const R = HF.magda.snareR, foes = b.units.filter((o) => alive(o) && o.side !== u.side && o.rising <= 0 && d2(u, o) <= HF.magda.reach && sight(b, u, o));
    let at: Unit | null = null, most = 1;
    for (const o of foes) { const n = foes.filter((x) => d2(x, o) <= R).length; if (n > most) { most = n; at = o; } }
    if (!at) return false;
    u.facing = Math.atan2(at.x - u.x, at.z - u.z);
    b.events.push({ type: 'shoot', id: u.id, target: at.id });
    const until = b.t + sv(u, HF.magda.snareFor);
    for (const o of foes) if (d2(o, at) <= R) { const t = o.gen ? b.t + (until - b.t) * 0.5 : until; o.rootUntil = Math.max(o.rootUntil ?? 0, t); o.slowUntil = Math.max(o.slowUntil ?? 0, t); o.kv = undefined; }
    return true;
  },
  urs: (b, u, foe) => {
    const prey = foe && !shooting(u, foe) && d2(u, foe) <= HF.urs.reach ? foe : foesNear(b, u, HF.urs.reach).sort((p, q) => d2(u, p) - d2(u, q))[0];
    if (!prey) return false;
    const dx = prey.x - u.x, dz = prey.z - u.z, l = Math.hypot(dx, dz) || 1;
    u.facing = Math.atan2(dx, dz);
    b.events.push({ type: 'attack', id: u.id, target: prey.id });
    if (!prey.gen && massOf(prey) < 3 && l > 1) drag(b, prey, { x: u.x + (dx / l) * 0.9, z: u.z + (dz / l) * 0.9 });
    hurt(b, prey, heroBase(u), u, false);
    if (alive(prey)) prey.stun = Math.max(prey.stun, sv(u, HF.urs.stun) * (prey.gen ? 0.5 : 1));
    return true;
  },
  sorkhan: (b, u, foe) => {
    const near = foesNear(b, u, HF.sorkhan.reach).sort((p, q) => d2(u, p) - d2(u, q));
    const prey = near.find((o) => UNITS[o.kind].mounted) ?? (foe && !shooting(u, foe) && d2(u, foe) <= HF.sorkhan.reach ? foe : near[0]);
    if (!prey) return false;
    u.facing = Math.atan2(prey.x - u.x, prey.z - u.z);
    b.events.push({ type: 'attack', id: u.id, target: prey.id });
    hurt(b, prey, heroBase(u) * HF.sorkhan.hookMul, u, false);
    if (alive(prey)) {
      prey.stun = Math.max(prey.stun, sv(u, HF.sorkhan.stun) * (prey.gen ? 0.5 : 1));
      if (UNITS[prey.kind].mounted) { prey.run = 0; prey.chargeCalled = false; b.events.push({ type: 'counter', id: prey.id, word: '낙마!' }); }
    }
    return true;
  },
  /** 응수: for a moment every blow at her is turned aside and answered. */
  isabel: () => false, // never by itself: it rises at the first blow that comes at her (see the hit, 응수)
  /** 피의 질주: onto the weakest within reach, two blows. */
  thorfinn: (b, u) => {
    // a leap, not a dash: up off the ground and down on the weakest, a ground it can land on, at a jump's own pace (leapStep)
    const prey = foesNear(b, u, HF.thorfinn.reach).filter((o) => sight(b, u, o) && d2(u, o) > 1.2).sort((p, q) => p.hp - q.hp)
      .find((o) => { const l = d2(u, o), t = tileAt(b, u.x + ((o.x - u.x) / l) * (l - 0.7), u.z + ((o.z - u.z) / l) * (l - 0.7)); return !!t && !t.wall && Math.abs(t.h - u.tile.h) <= 1; });
    if (!prey) return false;
    const dx = prey.x - u.x, dz = prey.z - u.z, l = Math.hypot(dx, dz), len = l - 0.7;
    u.facing = Math.atan2(dx, dz);
    u.leap = { fx: u.x, fz: u.z, tx: u.x + (dx / l) * len, tz: u.z + (dz / l) * len, t0: b.t, dur: 0.6 + 0.08 * len, prey: prey.id }; // a higher jump hangs a little longer in the air
    u.route = null; u.kv = undefined;
    return true;
  },
  /** 창끝 돌파: a straight ride at the foe ahead, the lance through everyone on the road. */
  /** 방패 쳐내기: the buckler's rim into the one at its sword, a shove and a stagger, and the crossbow up for a heavy shot. */
  nico: (b, u, foe) => {
    const o = foe && alive(foe) && d2(u, foe) <= HF.nico.reach ? foe : foesNear(b, u, HF.nico.reach).sort((p, q) => d2(u, p) - d2(u, q))[0];
    if (!o || !(u.citadelSword || u.citadelSwap?.toSword)) return false; // only from the sword: up close, the blade already out
    u.facing = Math.atan2(o.x - u.x, o.z - u.z);
    shove(o, o.x - u.x, o.z - u.z, o.gen ? HF.hagen.genPush : HF.nico.push, u);
    if (!o.gen) o.stun = Math.max(o.stun, sv(u, HF.nico.stun));
    u.citadelSwap = { toSword: false, start: b.t, end: b.t + CITADEL_SWAP.sheath * HF.nico.swap }; // the sword back, the crossbow up
    u.hShot = { ...u.hShot, mul: HF.nico.shotMul };
    u.think = 0;
    b.events.push({ type: 'counter', id: u.id, word: '방패 쳐내기!' });
    return true;
  },
  leopold: (b, u, foe) => {
    if (!foe || u.tile.ramp >= 0 || d2(u, foe) > HF.leopold.reach || d2(u, foe) < 1.2) return false;
    const dx = foe.x - u.x, dz = foe.z - u.z, l = Math.hypot(dx, dz) || 1, len = Math.min(HF.leopold.reach, l + 2.2); // rides on through and past the first
    // a real ride, not a leap: straight on at his own pace, past all orders, and only those he rides into are struck (lanceRide)
    u.facing = Math.atan2(dx, dz);
    u.lanceDash = { dx: dx / l, dz: dz / l, left: len, hit: [], n: sv(u, HF.leopold.lineN) };
    u.route = null; u.kv = undefined;
    return true;
  },
};
/** 피의 도약, step by step: carried along the arc's ground line; on landing the axes come down on the prey, and the shock of it on those around. */
function leapStep(b: Battle, u: Unit) {
  const L = u.leap!, k = Math.min(1, (b.t - L.t0) / L.dur);
  place(b, u, L.fx + (L.tx - L.fx) * k, L.fz + (L.tz - L.fz) * k);
  u.movedAt = b.t;
  if (k < 1) return;
  u.leap = undefined;
  const prey = b.units.find((o) => o.id === L.prey);
  if (prey && alive(prey)) {
    u.facing = Math.atan2(prey.x - u.x, prey.z - u.z);
    b.events.push({ type: 'attack', id: u.id, target: prey.id });
    hurt(b, prey, heroBase(u) * sv(u, HF.thorfinn.hitMul), u, false);
    b.events.push({ type: 'counter', id: prey.id, word: '내려찍기!' });
    u.foe = alive(prey) ? prey : null;
  }
  for (const o of foesNear(b, u, HF.thorfinn.slamR)) if (o !== prey) { hurt(b, o, heroBase(u) * HF.thorfinn.slamMul, u, false); if (alive(o) && !o.gen) o.stun = Math.max(o.stun, HF.thorfinn.slamStun); }
}
/** 창끝 돌파, step by step: on along the line at his walking pace; a foe he meets body to body takes the lance, each once. The ride stops at its end, at a cliff or water, or when the lance has struck its fill. */
function lanceRide(b: Battle, u: Unit, dt: number) {
  const L = u.lanceDash!, pace = UNITS[u.kind].speed * (u.hMove ?? 1) * relicPace(b, u);
  const step = Math.min(L.left, pace * dt), nx = u.x + L.dx * step, nz = u.z + L.dz * step, t = tileAt(b, nx, nz);
  u.facing = Math.atan2(L.dx, L.dz);
  let stop = !t || t.wall || (t !== u.tile && !linked(u.tile, t)) || step <= 0;
  if (!stop) { place(b, u, nx, nz); L.left -= step; u.movedAt = b.t; }
  const touch = BATTLE.unitRadius * 2 + 0.12;
  for (const o of b.units) {
    if (L.hit.length >= L.n) break;
    if (!alive(o) || o.side === u.side || o.rising > 0 || L.hit.includes(o.id) || d2(u, o) > touch) continue;
    L.hit.push(o.id);
    b.events.push({ type: 'attack', id: u.id, target: o.id, charge: true });
    hurt(b, o, heroBase(u) * HF.leopold.lineMul, u, false);
    if (alive(o) && !o.gen) { shove(o, o.x - u.x, o.z - u.z, 0.6, u); o.stun = Math.max(o.stun, HF.leopold.lineStun); } // thrown aside, out of the lance's road, reeling
  }
  if (stop || L.left <= 1e-3 || L.hit.length >= L.n) {
    if (L.hit.length) { b.events.push({ type: 'counter', id: u.id, word: '돌파!' }); }
    u.lanceDash = undefined;
  }
}
const DEF_OF = Object.fromEntries(HERO_DEFS.map((d) => [d.key, d])) as Record<HeroKey, HeroDef>;
function heroSkill(b: Battle, u: Unit) {
  const act = u.hk && HERO_SKILLS[u.hk];
  if (!act || b.t < (u.hReady ?? 0)) return;
  if (!act(b, u, u.foe && alive(u.foe) && u.foe.rising <= 0 ? u.foe : null)) return;
  const d = DEF_OF[u.hk!];
  u.hReady = b.t + d.every!;
  b.events.push({ type: 'heroSkill', id: u.id, name: d.trait.name });
}

/** Burning: a little damage twice a second until it goes out. */
function burning(b: Battle, u: Unit) {
  const f = u.burn!;
  if (b.t >= f.until) { u.burn = undefined; return; }
  if (b.t >= f.tick) {
    f.tick += 0.5;
    hurt(b, u, f.dps * 0.5, f.by, false, true);
    if (f.spread) { // 불화살: the fire catches on those beside it, once
      f.spread = false;
      for (const x of b.units.filter((x) => x !== u && alive(x) && x.side === u.side && !x.burn && d2(x, u) <= 1.2)) x.burn = { until: b.t + burnFor(b), dps: f.dps, by: f.by, tick: b.t + 0.5 };
    }
  }
}

/** How much faster (or slower) the army's spoils make it walk. */
/** A soldier's or hero's numbers as they will go into the next fight: gear, 부상, 숙련 and the relics that always hold
 *  (not those that come and go in the fight, like 피의 깃발). For the 편성 card: plain numbers beside these. */
export function readyStats(relics: readonly RelicId[], kind: UnitKind, o: { hero?: boolean; heroId?: number; power?: number; star?: boolean; hurt?: boolean; gear?: EquipmentId; mods?: TraitMods } = {}) {
  const m = o.mods ?? {}; // a soldier's 기질, scars and wound (its hurt then comes in here, not as the plain CAMPAIGN.injury)
  const hb = o.heroId !== undefined ? heroBody(o.heroId) : undefined;
  const st = UNITS[kind], has = (r: RelicId) => relics.includes(r), sold = !o.hero, g: EquipmentStats = o.gear ? EQUIPMENT[o.gear].stats : {};
  let pow = (o.power ?? 1) * (o.star ? MASTERY.power : 1) * (o.hurt ? CAMPAIGN.injury : 1);
  let hp = st.hp * pow * (1 + (g.hp ?? 0)) + (g.hpFlat ?? 0);
  if (hb) hp *= hb.hp;
  hp *= Math.max(0.2, 1 + (m.hp ?? 0));
  if (sold && meleeClass(kind) && has('canteen')) hp *= 1.1;
  if (sold && st.mounted && has('warhorse')) hp *= 1.2;
  let dmg = st.dmg * pow * (hb?.dmg ?? 1) * (1 + (g.dmg ?? 0)) * Math.max(0.2, 1 + (m.dmg ?? 0)) + (g.dmgFlat ?? 0);
  if (sold && !st.ranged && has('whetstone')) dmg *= 1.08;
  if (sold && st.antiCharge) dmg *= (has('spearhead') ? 1.12 : 1) * (has('coastFlag') ? 1.2 : 1);
  let cooldown = Math.max(0.25, st.cooldown * (hb?.cooldown ?? 1) * (1 - (g.cooldown ?? 0) - (m.cooldown ?? 0)) - (g.cooldownFlat ?? 0));
  if (sold && st.ranged && has('arrows')) cooldown *= 0.9;
  if (sold && XBOWS.has(kind) && has('crank')) cooldown *= 0.85;
  let speed = st.speed * (hb?.speed ?? 1) * (1 + (g.speed ?? 0) + (m.speed ?? 0)) + (g.speedFlat ?? 0);
  if (sold && st.origin === 'forest' && has('feather')) speed *= 1.15;
  if (sold && meleeClass(kind) && has('mail')) speed *= 0.85;
  return { hp, dmg, cooldown, speed, def: (st.def ?? 0) + (g.def ?? 0) + (m.def ?? 0) + (o.star ? MASTERY.def : 0) + (hb?.def ?? 0), eva: (st.eva ?? 0) + (g.eva ?? 0) + (m.eva ?? 0) + (hb?.eva ?? 0), range: st.range + (g.fx?.range ?? 0) + (hb?.range ?? 0) + (sold && st.ranged ? (has('royalBow') ? 1 : 0) + (XBOWS.has(kind) && has('siegeXbow') ? 1.5 : 0) : 0) };
}

/** 늑대기 기수: riders of its side close by ride this much faster. */
export { WOLF_BANNER, HOUNDS, LASSO } from './data.ts';
const wolfBannerPace = (b: Battle, u: Unit) => UNITS[u.kind].mounted && u.kind !== 'wolfBanner'
  && b.units.some((h) => h.kind === 'wolfBanner' && h.side === u.side && alive(h) && !h.flee && h.rising <= 0 && d2(h, u) <= WOLF_BANNER.reach) ? WOLF_BANNER.pace : 1;
/** 위험 병사: a soldier of ours low on health and caught (a foe at it), or half down and hemmed in by three: marked to be pulled out. */
export const DANGER = { low: 0.35, half: 0.6, reach: 2.2, crowd: 3, every: 0.25 };
function dangerStep(b: Battle) {
  if (b.t < (b.dangerAt ?? 0)) return;
  b.dangerAt = b.t + DANGER.every;
  const foes = b.units.filter((x) => x.side === 'enemy' && alive(x) && x.rising <= 0 && !x.flee);
  for (const u of b.units) {
    if (u.side !== 'ally' || u.hero || u.armyId <= 0 || !alive(u)) { u.danger = false; continue; }
    const r = u.hp / u.maxHp;
    if (r >= DANGER.half) { u.danger = false; continue; }
    let n = 0;
    for (const f of foes) if (d2(f, u) <= DANGER.reach * DANGER.reach) n++;
    u.danger = (r < DANGER.low && n >= 1) || n >= DANGER.crowd;
  }
}
/** 교리: the doctrines the run knows that the soldiers sent in turn on, all squads counted together, each at its step (the third
 *  only once awakened); the step's numbers set on the soldiers it counts. */
function setDoctrine(b: Battle, army: Army) {
  const sent = b.units.filter((u) => u.side === 'ally' && !u.hero && u.armyId > 0);
  if (DOCTRINE_TEST.off) return;
  if (!sent.length) { b.docs = []; return; }
  const known = armyDoctrines(army), kinds = sent.map((u) => u.kind);
  let list = activeDoctrines(kinds, known, army.doctrines ?? []);
  const fixed = army.developerMode ? army.devDocTier : undefined; // 개발자 패널: a step set by hand
  if (fixed) list = known.flatMap((id) => {
    const set = fixed[id];
    if (set === undefined) return list.filter((d) => d.id === id);
    return set > 0 ? [{ id, n: doctrineCount(id, kinds), tier: Math.min(set, 3) }] : []; // whoever it counts
  });
  b.docs = list;
  for (const u of sent) {
    u.docIn = true;
    const fx = list.filter((d) => DOCTRINES[d.id].counts(u.kind)).map((d) => DOCTRINES[d.id].steps[d.tier - 1][1]);
    if (!fx.length) continue;
    const f: DoctrineFx = u.docFx = Object.assign({}, ...fx); // each subject has its own numbers: nothing to weigh against another
    if (f.ammo && u.ammo !== undefined) u.ammo = Math.max(1, u.ammo + f.ammo);
    if (f.range) u.relicRange = (u.relicRange ?? 0) + f.range;
    u.docSt = { px: u.x, pz: u.z, ax: u.x, az: u.z, postT: b.t, stillT: b.t, walked: 0, ammo0: u.ammo };
  }
}
/** 교리: a soldier's own count of what its doctrines watch. */
interface DocState {
  px: number; pz: number; stillT: number; walked: number; // where it was last, since when it has not moved, how far it walked without a stop
  ax: number; az: number; postT: number; firm?: boolean; // 진지 사수: the ground it keeps, since when, and whether nothing shoves it off
  meleeAt?: number; again?: boolean; // 선제 강타
  duelId?: number; duelN?: number; keep?: number; // 난전
  runUntil?: number; runReady?: number; // 기동 사격
  closeAt?: number; closeD?: number; advUntil?: number; // 강행군
  killUntil?: number; riposteAt?: number; evaUntil?: number; mainStunAt?: number;
  main?: number; finishing?: boolean; // the foe this blow is aimed at; whether it is a 처형
  bashOn?: boolean; bashReady?: number;
  thrown?: number; dryUntil?: number; dryHit?: boolean; regainAt?: number; ammo0?: number;
}
const posted = (b: Battle, u: Unit) => !!u.docSt && b.t - u.docSt.postT >= DOC_RULE.holdAfter;
/** Each moment: where it stands and has walked, whether it closes on the foe, what it takes back up. */
function docTick(b: Battle, u: Unit, dt: number) {
  const f = u.docFx!, s = u.docSt;
  if (!s) return;
  const moved = Math.hypot(u.x - s.px, u.z - s.pz);
  s.px = u.x; s.pz = u.z;
  if (moved > 1e-4) s.stillT = b.t;
  if (f.hold) {
    if (Math.hypot(u.x - s.ax, u.z - s.az) > DOC_RULE.holdIn) { s.ax = u.x; s.az = u.z; s.postT = b.t; }
    s.firm = !!f.hold.firm && posted(b, u);
    if (f.hold.steady && posted(b, u)) { if (u.stun > 0) u.stun = Math.max(0, u.stun - dt); if ((u.slowUntil ?? 0) > b.t) u.slowUntil! -= dt; } // half as long
  }
  if (f.runShot) {
    if (b.t - s.stillT > 0.5) s.walked = 0;
    s.walked += moved;
    if (s.walked >= DOC_RULE.runFar) {
      const fresh = (s.runUntil ?? -1) <= b.t;
      s.runUntil = b.t + DOC_RULE.runFor;
      if (fresh && f.runQuick && (s.runReady ?? 0) <= b.t) { s.runReady = b.t + DOC_RULE.runEvery; u.cd = Math.min(u.cd, 0); u.bowAimAt = b.t; } // drawn as it ran
    }
  }
  if (f.march && b.t >= (s.closeAt ?? 0)) {
    let d = Infinity;
    for (const o of b.units) if (o.side !== u.side && alive(o) && o.rising <= 0) d = Math.min(d, d2(o, u));
    if (s.closeD !== undefined && d < s.closeD - 0.05 && b.t - s.stillT < 0.1) s.advUntil = b.t + (f.march.last ? DOC_RULE.marchLast : DOC_RULE.marchStay);
    s.closeD = d; s.closeAt = b.t + 0.25;
  }
  if (f.regain && u.ammo !== undefined && s.ammo0 !== undefined) {
    if (u.ammo >= s.ammo0 || foesNear(b, u, 2.5).length) s.regainAt = b.t + f.regain;
    else if (b.t >= (s.regainAt ??= b.t + f.regain)) { u.ammo++; s.regainAt = b.t + f.regain; proc(u, 'sparing'); }
  }
}
/** 교리: what this blow gains whoever it lands on, and what it gains on the foe it is aimed at. All of it added, never past DOC_RULE.capDmg. */
function docBlow(b: Battle, u: Unit, shoot: boolean, charging: boolean): number {
  const f = u.docFx, s = u.docSt;
  if (!f || !s) return 0;
  let m = 0;
  if (!shoot) {
    if (f.firstHit) {
      if (s.again || b.t - (s.meleeAt ?? -99) >= DOC_RULE.firstRest) { m += f.firstHit; proc(u, 'firstStrike'); }
      s.meleeAt = b.t; s.again = false;
    }
    if (charging && f.chargeDmg) { m += f.chargeDmg; proc(u, 'shockCharge'); }
    if (charging && f.runMul) proc(u, 'chainCharge');
    return m;
  }
  if (f.aim) { const t = Math.min(DOC_RULE.aimMax, b.t - s.stillT); if (t >= 1) { m += f.aim * Math.floor(t); proc(u, 'aimedShot'); } }
  if (f.runShot && (s.runUntil ?? -1) > b.t) { m += f.runShot * (UNITS[u.kind].mounted ? DOC_RULE.runRider : 1); proc(u, 'runShot'); }
  if (f.shotDmg) m += f.shotDmg;
  if (f.opening && (s.thrown ?? 0) < f.opening.n) { m += f.opening.dmg; proc(u, 'throwAll'); }
  return m;
}
function docAt(b: Battle, u: Unit, o: Unit, shoot: boolean): number {
  const f = u.docFx, s = u.docSt;
  if (!f || !s || shoot) return 0;
  let m = 0;
  if (f.duel) {
    if (s.duelId !== o.id) { s.duelId = o.id; s.duelN = s.keep ?? 0; s.keep = 0; }
    if (s.duelN) { m += f.duel * s.duelN; proc(u, 'brawl'); }
    s.duelN = Math.min(DOC_RULE.duelMax, (s.duelN ?? 0) + 1);
  }
  if (f.flank && attackArc(o, u) !== 'front') { m += f.flank; proc(u, 'vitalStrike'); }
  if (f.vsMounted && UNITS[o.kind].mounted) { m += f.vsMounted; proc(u, 'horseBane'); }
  if (f.bareDmg && o.shattered) { m += f.bareDmg; proc(u, 'shieldSplit'); }
  s.finishing = !!f.finish && o.hp <= o.maxHp * DOC_RULE.finishAt;
  if (s.finishing) { m += f.finish!; proc(u, 'execution'); }
  if (f.mainDmg) { m += f.mainDmg; proc(u, 'overhead'); }
  if (f.sunderBare && sundered(b, o) && Math.max(0, defOf(o) - sundered(b, o)) <= 0) m += f.sunderBare;
  return m;
}
const sundered = (b: Battle, o: Unit) => o.sunder && o.sunder.until > b.t ? o.sunder.n : 0;
/** 교리: what a landed blow leaves on the foe it was aimed at. */
function docLeaves(b: Battle, u: Unit, o: Unit, shoot: boolean) {
  const f = u.docFx, s = u.docSt;
  if (!f || !s || !alive(o)) return;
  if (shoot) { if (f.shotSlow) o.slowUntil = Math.max(o.slowUntil ?? 0, b.t + f.shotSlow); return; }
  const half = o.hero ? 0.5 : 1;
  if (f.sunder) { o.sunder = { n: Math.min(Math.max(f.sunder, sundered(b, o)), sundered(b, o) + 1), until: b.t + DOC_RULE.sunderFor }; proc(u, 'armorCrush'); }
  if (f.bash && s.bashOn && (s.bashReady ?? 0) <= b.t) {
    s.bashOn = false; s.bashReady = b.t + f.bash.every; proc(u, 'shieldBash');
    b.events.push({ type: 'counter', id: o.id, word: '방패 치기!' });
    if (!o.gen) o.stun = Math.max(o.stun, f.bash.stun * half);
    if (f.bash.open) o.openUntil = b.t + DOC_RULE.openFor;
  }
  if (o.gen) return; // a general is not stopped by these
  if (f.stunAdd && b.t >= (o.docStunAt ?? 0)) {
    o.docStunAt = b.t + DOC_RULE.stunEvery; o.stun += f.stunAdd * half; proc(u, 'subdue');
    if (f.stunSlow) o.slowUntil = Math.max(o.slowUntil ?? 0, b.t + o.stun + f.stunSlow);
  }
  if (f.mainStun && b.t >= (s.mainStunAt ?? 0)) { s.mainStunAt = b.t + DOC_RULE.mainStunEvery; o.stun = Math.max(o.stun, f.mainStun * half); }
  if (s.dryHit && (s.dryUntil ?? 0) > b.t) { s.dryHit = false; o.stun = Math.max(o.stun, DOC_RULE.dryStun * half); }
}
/** 편성 규칙 유물: a squad of one role alone (순혈 군기) or of three roles or more (혼성 군기), marked on its soldiers. */
function squadMake(b: Battle) {
  const by = new Map<number, Unit[]>();
  for (const u of b.units) if (u.side === 'ally' && !u.hero && !u.merc) { const q = u.squad ?? 1; by.set(q, [...(by.get(q) ?? []), u]); }
  for (const us of by.values()) {
    const roles = new Set(us.map((u) => roleOf(u.kind) ?? 'none'));
    for (const u of us) { u.pure = us.length >= SQUAD_MAKE.pureMin && roles.size === 1 && !roles.has('none'); u.mixed = roles.size >= SQUAD_MAKE.mixedRoles; }
  }
}
function proc(u: Unit, id: DoctrineId) {
  const counts = u.docEvents ??= {};
  counts[id] = (counts[id] ?? 0) + 1;
}
/** A relic's effect on one soldier: the army holds the relic. */
const relU = (b: Battle, _u: Unit, r: RelicId) => rel(b, r);
function relicPace(b: Battle, u: Unit) {
  if (u.side !== 'ally') return wolfBannerPace(b, u);
  let m = rel(b, 'boots') && u.hp < u.maxHp * 0.5 ? 1.25 : 1; // 가죽 장화: the hurt get away
  if ((u.hornUntil ?? 0) > b.t) m *= 1.25; // 기병대 나팔
  if (u.ammo !== undefined && u.ammo <= 0 && relU(b, u, 'sandDrum')) m *= 1.2; // 모래 군주의 전고: thrown dry, lighter on the feet
  if ((u.windUntil ?? 0) > b.t) m *= 1.35; // 초원의 바람 깃발
  if (u.docFx) { // 교리
    const f = u.docFx, s = u.docSt;
    m *= 1 + (f.speed ?? 0) + (f.march && (s?.advUntil ?? 0) > b.t ? f.march.speed : 0) + ((s?.killUntil ?? 0) > b.t ? f.killSpeed! : 0) + ((s?.dryUntil ?? 0) > b.t ? DOC_RULE.dryPace - 1 : 0);
  }
  if (b.t < b.drumUntil || (rel(b, 'drum') && b.t < DRUM.start)) m *= 1.3; // 군악대 북: the start and every wave
  if (soldier(u) && UNITS[u.kind].origin === 'forest' && rel(b, 'feather')) m *= 1.15;
  if (u.side === 'ally' && meleeClass(u.kind) && rel(b, 'mail')) m *= 0.85;
  if (rel(b, 'redSail') && b.t < 8) m *= 1.4; // 붉은 돛: into place before the foe is on them
  if (UNITS[u.kind].mounted) m *= wolfBannerPace(b, u);
  return m;
}
const burnFor = (b: Battle) => (rel(b, 'pitch') ? 5 : 3);

/** 명령 예약: an order kept for later. The same plan object is shared by everyone it was given to, so they take it up together. */
export type Plan = { kind: 'move' | 'amove' | 'patrol' | 'attack' | 'line' | 'hold' | 'stop'; at?: { x: number; z: number }; foe?: Unit; a?: { x: number; z: number }; c?: { x: number; z: number }; readyAt?: number };
/** Shift + an order: put it after whatever they are doing (and whatever they already have waiting). */
export function queueOrder(b: Battle, ids: number[], plan: Plan) {
  for (const u of b.units) if (ids.includes(u.id) && alive(u) && u.side === 'ally') (u.queue ??= []).push(plan);
}
/** An order given now: what was waiting is dropped. */
export function clearQueue(b: Battle, ids: number[]) {
  for (const u of b.units) if (ids.includes(u.id)) u.queue = undefined;
}
/** Done with its order: not walking to a post, not after a foe it was set on, not on a beat. */
const settled = (u: Unit) => !u.march && !(u.target && alive(u.target)) && !u.patrol;
/** Each plan at the head of a queue starts once everyone holding it is done (or most of them, a little after the first). */
function runQueues(b: Battle) {
  const heads = new Map<Plan, Unit[]>();
  for (const u of b.units) if (u.side === 'ally' && alive(u) && u.queue?.length) { const p = u.queue[0]; heads.set(p, [...(heads.get(p) ?? []), u]); }
  for (const [p, us] of heads) {
    const ready = us.filter(settled).length;
    if (!ready) continue;
    p.readyAt ??= b.t;
    if (ready < us.length && !(ready * 2 >= us.length && b.t - p.readyAt >= QUEUE_WAIT)) continue;
    for (const u of us) u.queue!.shift();
    const ids = us.map((u) => u.id);
    if (p.kind === 'attack') { if (p.foe && alive(p.foe)) attack(b, ids, p.foe); }
    else if (p.kind === 'hold') holdGround(b, ids, true); // Shift+H: 위치 사수 once there
    else if (p.kind === 'stop') stop(b, ids); // Shift+S
    else if (p.kind === 'line') lineOrder(b, ids, p.a!, p.c!);
    else order(b, ids, p.at!, false, p.kind !== 'move', p.kind === 'patrol');
  }
}
/** Seconds the first ones done wait for the rest of their group before a queued order goes on without the stragglers. */
const QUEUE_WAIT = 3;

export function step(b: Battle, dt: number) {
  if (b.phase === 'over' || dt <= 0) return;
  b.t += dt;
  b.dt = dt;
  if (b.flying?.length) { // arrows, bolts and javelins arriving now
    const due = b.flying.filter((f) => f.at <= b.t);
    if (due.length) { b.flying = b.flying.filter((f) => f.at > b.t); for (const f of due) f.run(); }
  }
  waves(b);
  dangerStep(b);
  autoLineStep(b);
  if (b.mercs?.arrived) mercStep(b);
  mercenaryMorale(b);
  updateEnemyCommands(b);
  updateEnemyOperations(b);
  updateWits(b);
  runQueues(b);
  goalStep(b);
  if (b.mode) modeStep(b);
  heroField(b);
  houndStep(b);
  dustStep(b);
  lassoStep(b);
  const was = new Map(b.units.map((u) => [u, [u.x, u.z] as const]));
  for (const u of b.units) if (alive(u)) {
    if (u.burn) burning(b, u);
    if (alive(u)) act(b, u, dt);
    // Only an actual attempted move can use the collision grace. An idle/stop,
    // stagger, slope or flee still ends the run immediately.
    if (UNITS[u.kind].mounted && UNITS[u.kind].charge && u.runAt !== b.t) {
      if (u.runTryAt === b.t && u.stun <= 0 && !u.flee && u.tile.ramp < 0) stallMountedRun(u,dt);
      else resetMountedRun(u);
    }
    if (u.bowAimAt !== b.t) u.bowAimAt = undefined;
  }
  drift(b, dt);
  // each body's own speed this step (walking and sliding), taken before bodies are pushed apart, so the pushing is not mistaken for speed
  const pace = new Map(b.units.map((u) => { const p = was.get(u); return [u, p ? [(u.x - p[0]) / dt, (u.z - p[1]) / dt] as const : [0, 0] as const]; }));
  separate(b, pace);
  for (const u of b.units) if (alive(u)) unwedge(b, u);
  if (b.shrine && b.shrine.hp > 0) clearCart(b); // 호송's cart, 거점 사수's chapel: nobody ends a step inside it, however they were shoved
  // Separation may push a rider back after its attempted move. Only the
  // surviving forward progress counts, and no external shove adds momentum.
  for (const u of b.units) if (u.runAt === b.t && u.runStep) {
    const start=was.get(u), v=u.runStep, length=Math.hypot(v.x,v.z);
    const progress=start?((u.x-start[0])*v.x+(u.z-start[1])*v.z)/length:0;
    if (u.stun>0 || u.fallen || u.tile.ramp>=0 || u.flee) { resetMountedRun(u); continue; }
    // A shove cannot add run-up; if separation mostly cancelled the step, it
    // counts as blocked rather than turning a small prop/crowd nudge into a reset.
    u.run=Math.max(0,(u.run??0)-Math.max(0,length-Math.max(0,progress)));
    if (progress < length*.25) {
      stallMountedRun(u,dt); u.runStep=u.runToward=undefined; continue;
    }
    u.runStall=0;
    const toward=u.runToward;
    const foe=toward && u.run>=BATTLE.chargeRun && b.units.find(o=>o.side!==u.side&&alive(o)&&o.rising<=0
      && d2(o,toward)<1.6&&d2(u,o)<BATTLE.chargeCall&&forwardCharge(u,o));
    if(foe&&!u.chargeCalled)b.events.push({type:'charging',id:u.id,target:foe.id});
    u.chargeCalled=!!foe; u.runStep=u.runToward=undefined;
  }

  const foes = b.units.some((u) => alive(u) && u.side === 'enemy');
  const g = b.goal ? goalState(b) : b.mode ? modeState(b) : null;
  // a boss island ends like any other: the boss down is not enough, every foe must fall
  if (!b.units.some((u) => alive(u) && u.side === 'ally' && !u.merc) || g?.lost) end(b, false); // hired blades alone do not hold the field
  else if (g ? g.done : !foes && b.wave >= b.waves.length) {
    // 주술사 사냥: with the last marked shaman down the rest of the dead crumble
    // 북방: with the goal won the raiders left take to the boats
    if (g) for (const u of b.units) if (alive(u) && u.side === 'enemy') { u.fallen = true; if (b.realm !== 'dead' && UNITS[u.kind].flees) { u.fled = true; b.events.push({ type: 'fled', id: u.id }); } else { u.hp = 0; b.events.push({ type: 'fall', id: u.id }); } }
    end(b, true);
  }
}

/** 개발자 모드: every foe left falls and the battle is won at once. */
export function forceWin(b: Battle) {
  if (b.phase === 'over') return;
  for (const u of b.units) if (alive(u) && u.side === 'enemy') { u.fallen = true; u.hp = 0; b.events.push({ type: 'fall', id: u.id }); }
  b.wave = b.waves.length;
  end(b, true);
}

function end(b: Battle, won: boolean) {
  b.phase = 'over';
  b.won = won;
  b.events.push({ type: 'end', won });
}

/** Waves rise one after another: mist gathers on the grave as a warning, then the dead climb out. A wave all down calls the next one sooner. */
function waves(b: Battle) {
  if (b.fog.size && b.t >= b.fogUntil) { b.fog.clear(); b.events.push({ type: 'fogLift' }); }
  if (b.wave >= b.waves.length) return;
  // 호송: after the first, a wave rises when the cart has rolled far enough, not on a clock
  if (b.mode === 'escort' && b.cart && b.wave > 0 && !b.hunt) {
    const due = cartProgress(b) >= escortWaveAt(b.wave, b.waves.length);
    if (!due) { b.nextWave = Infinity; return; }
    if (b.nextWave === Infinity) b.nextWave = b.t + BATTLE.waveWarning;
  }
  // 웨이브 겹침: the next wave is called once the field is down to a few of the last (not only when it is empty)
  const standing = b.units.filter((u) => alive(u) && u.side === 'enemy').length, last = b.waves[b.wave - 1]?.length ?? 0;
  const cleared = b.wave > 0 && standing <= Math.floor(last * BATTLE.waveOverlap);
  if (cleared) b.nextWave = Math.min(b.nextWave, b.t + BATTLE.waveWarning);
  if (!b.fog.size && b.t >= b.nextWave - BATTLE.waveWarning) {
    b.fog = new Set(wavePoints(b, b.wave).map((i) => key(b.island.graves[i])));
    b.fogUntil = Infinity;
    b.events.push({ type: 'fog', tiles: [...b.fog], last: b.wave === b.waves.length - 1 });
  }
  if (b.t >= b.nextWave) rise(b);
}

// Timed hybrids draw at their existing closeIn distance, not just when their current target is near.
/** 근접 병종: those who fight only hand to hand, and the throwers (javelins, slings, axes) who close in once they have thrown;
 *  원거리 병종: bows and crossbows. What a blow is (원거리 or 근접 공격) is a separate matter: by how it is dealt. */
export const meleeClass = (kind: UnitKind) => !UNITS[kind].ranged || UNITS[kind].ammo !== undefined;
export const hasSwordSwap = (kind: UnitKind) => SWORD_BOWS.has(kind) || kind === 'heroBuckler' || UNITS[kind].origin === 'citadel' || UNITS[kind].ammo !== undefined || (!!UNITS[kind].mounted && UNITS[kind].quiver !== undefined); // 궁기병: the blade on its back
export const CITADEL_SWAP = { draw: .75, sheath: .65 } as const;
export function citadelWeaponBlend(u: Unit, now: number) {
  const s = u.citadelSwap;
  if (!s) return u.citadelSword ? 1 : 0;
  const k = Math.max(0, Math.min(1, (now - s.start) / (s.end - s.start)));
  return s.toSword ? k : 1 - k;
}
function citadelWeapon(b: Battle, u: Unit): Unit | null {
  const st = UNITS[u.kind];
  if (!hasSwordSwap(u.kind) || !st.closeIn) return null;
  // A small exit margin prevents swordbow weapon chatter when enemies hover at the boundary.
  const bladeMode = u.citadelSwap?.toSword ?? !!u.citadelSword;
  const archer = st.quiver !== undefined; // 궁기병: draws only once the quiver is spent, sheathes once it is half full again (no chatter over one arrow)
  const exhausted = (st.ammo !== undefined && (u.ammo ?? 0) <= 0) || (archer && (u.arrows ?? 0) < (bladeMode ? (u.quiverMax ?? st.quiver!) * .5 : 1));
  let near: Unit | null = null, nearest = st.closeIn + (bladeMode ? .3 : 0);
  for (const o of b.units) {
    if (o.side === u.side || !alive(o) || o.rising > 0 || (u.tile !== o.tile && !linked(u.tile, o.tile))) continue;
    const d = d2(u, o);
    if (d < nearest) { near = o; nearest = d; }
  }
  if (u.citadelSwap && b.t >= u.citadelSwap.end) {
    u.citadelSword = u.citadelSwap.toSword;
    u.citadelSwap = undefined;
    u.think = 0;
    if (u.citadelSword && st.breakaway && exhausted && near && aiSteered(b, u)) beginEnemyWheel(b, u, near, false); // 빠졌다 치기: clear of whoever is on it before the blade comes back
  }
  const toSword = exhausted || (!!near && !archer);
  if (!u.citadelSwap && !!u.citadelSword !== toSword) {
    u.citadelSwap = { toSword, start: b.t, end: b.t + (toSword ? CITADEL_SWAP.draw * (gearFx(u.equipment).fastDraw ? 0.5 : 1) : CITADEL_SWAP.sheath) }; // 휘어진 기병도: the sabre out in half the time
  }
  return near;
}

/** After a formation breaks, a wave leader/captain advances behind its own
 * troops instead of sprinting through them. A flanking attacker in reach may
 * still be fought; when all escorts fall, normal combat resumes. */
function commandEscorts(b:Battle,u:Unit) {
  return u.rearGroup===undefined?[]:b.units.filter(o=>o!==u&&o.side==='enemy'&&alive(o)&&!commander(o)&&o.rearGroup===u.rearGroup&&o.rising<=0);
}
function rearCommand(b:Battle,u:Unit,dt:number) {
  if(u.side!=='enemy'||u.gen||u.home||(!u.leader&&!u.captain))return false;
  const escort=commandEscorts(b,u);
  if(!escort.length || (escort.length<BATTLE.leadEscort && escort.some(o=>o.engagedFoe && alive(o.engagedFoe))))return false; // stays behind the fight while it has men to send
  const enemies=b.units.filter(o=>o.side==='ally'&&alive(o)&&o.rising<=0).sort((a,c)=>d2(a,u)-d2(c,u));
  const threat=enemies[0];if(!threat)return false;
  const contact=enemies.find(o=>inReach(u,o,b));
  if(contact){u.foe=contact;strike(b,u,contact);return true;}
  const mid={x:escort.reduce((x,o)=>x+o.x,0)/escort.length,z:escort.reduce((z,o)=>z+o.z,0)/escort.length};
  const len=d2(threat,mid)||1,fx=(threat.x-mid.x)/len,fz=(threat.z-mid.z)/len;
  const projection=(o:{x:number;z:number})=>(o.x-mid.x)*fx+(o.z-mid.z)*fz;
  const rear=Math.min(...escort.map(projection))-1.3;
  const aim={x:mid.x+fx*rear,z:mid.z+fz*rear};
  u.foe=null;
  if(d2(u,aim)>.55){
    const tile=tileAt(b,aim.x,aim.z);
    if(tile&&!tile.wall&&clearOfCliffs(b,tile,aim.x,aim.z)){
      u.facing=Math.atan2(threat.x-u.x,threat.z-u.z);moveTo(b,u,aim,dt);
    } // no place farther back: hold, never walk through the screen to reach the target
  }
  return true;
}

/** Stage the formation a short walk behind its final entry slots. Check the entire
 * approach on the tactical grid, so an entrant never walks through a wall or off the map. */
function startLandWalk(b:Battle,u:Unit){
  if(u.rising<=0||u.entryAt===undefined)return;
  const home=toWorld(b.island.camp),x=u.x,z=u.z,dx=x-home.x,dz=z-home.z,len=Math.hypot(dx,dz)||1;
  for(const distance of entryOf(b)?[entryOf(b)!.walk,5.2,4.2,3.2,2.2,1.2]:[4.2,3.2,2.2,1.2]){
    let last=u.tile,valid=true;
    for(let i=1;i<=12;i++){
      const t=tileAt(b,x+dx/len*distance*i/12,z+dz/len*distance*i/12);
      if(!t||t.wall||(t!==last&&!linked(last,t))||!clearOfCliffs(b,t,x+dx/len*distance*i/12,z+dz/len*distance*i/12)){valid=false;break;}last=t;
    }
    if(!valid)continue;
    u.entryWalk={x,z};u.x=x+dx/len*distance;u.z=z+dz/len*distance;u.tile=last;
    u.facing=Math.atan2(-dx,-dz);return;
  }
  u.rising=0;
}
function act(b: Battle, u: Unit, dt: number) {
  if (u.rising > 0) {
    if(u.entryWalk){
      const k=Math.min(1,dt/u.rising),p=u.entryWalk;
      place(b,u,u.x+(p.x-u.x)*k,u.z+(p.z-u.z)*k);
      if(k===1)u.entryWalk=undefined;
    }
    u.rising=Math.max(0,u.rising-dt);return;
  }
  if (u.docFx) docTick(b, u, dt);
  if (u.stun > 0 && u.hk === 'gunter') u.stun = 0; // 바위 같은
  if ((u.slowUntil ?? 0) > b.t) breakCharge(u); // slowed by a foe: no charge
  // Interrupt a captain's wind-up on stun. A broadside already fired still lands on time.
  if (u.stun > 0 && u.gen?.islandMove) {
    if (u.gen.islandMove.kind === 'barrage') islandGeneral(b,u,u.gen);
    else { u.gen.islandMove = undefined; genEvent(b,u,'interrupted'); }
  }
  if (u.stun > 0) { u.lanceDash = undefined; if (u.leap) leapStep(b, u); if(u.commandMove)u.commandMove.at=undefined; breakCharge(u); if (u.wheelPhase) endEnemyWheel(b,u,true); u.stun -= dt; if (u.gen) { u.gen.windUntil = 0; u.gen.act = undefined; } u.lane = undefined; return; } // a stunned general drops its swing
  if (u.leap) { leapStep(b, u); return; } // 피의 도약: in the air, nothing else
  if (u.lanceDash) { lanceRide(b, u, dt); return; }
  if (kitOf(u).pavise && !u.planted && (u.stowUntil ?? 0) <= b.t && !u.flee && stillFor(b, u, PAVISE.after)) { u.planted = true; u.plantedAt = b.t; } // 파비스 세우기: a moment standing, and the board goes down // 창끝 돌파: no order, no other thought, till the ride ends
  if (u.perks && !(u.side === 'ally' && u.march && !u.amove)) autos(b, u);
  if (u.hk && !(u.side === 'ally' && u.march && !u.amove)) heroSkill(b, u);
  u.cd -= dt;
  u.think -= dt;
  const citadelNear = citadelWeapon(b, u);
  const quiver = UNITS[u.kind].quiver;
  if (quiver !== undefined && (u.arrows ?? 0) < (u.quiverMax ?? quiver)) { // 화살통: away from the fight it fills the quiver again, an arrow at a time
    const near = nearestActiveEnemy(b, u);
    if (near && d2(u, near) < QUIVER.calm) u.restock = b.t + QUIVER.every;
    else if (b.t >= (u.restock ??= b.t + QUIVER.every)) { u.arrows = (u.arrows ?? 0) + 1; u.restock = b.t + QUIVER.every; }
  }
  if (u.flee) { // a broken raider runs for its boat; there it is gone
    if (u.wheelPhase) endEnemyWheel(b,u,true);
    u.foe = null;
    const boat = u.merc && b.mercs?.home ? b.mercs.home : toWorld(b.island.graves[u.entryAt ?? u.landAt ?? (u.wave ?? 0) % b.island.graves.length]); // a broken hired man walks off the way it came
    if (d2(u, boat) < 0.7) { u.fallen = true; u.fled = true; b.events.push({ type: 'fled', id: u.id }); return; }
    return moveTo(b, u, boat, dt);
  }
  towerFull(b, u); // 망루 정원: the top filled before it got there (a hero's own walk too, which goes on below without this)
  if (u.lane && laneRide(b, u, dt)) return; // 횡대 돌격
  if (u.sqOf !== undefined && squareMarch(b, u, dt)) return; // 장창 방진
  if (u.gen && general(b, u, dt)) return;
  if (u.rushWith) { // 근위 돌진: after the boss, at its mark, quicker than a walk; once there it fights as ever
    const r = u.rushWith;
    if (b.t > r.until || !alive(r.foe) || u.stun > 0) u.rushWith = undefined;
    else if (d2(u, r.foe) > reach(u, r.foe)) { u.foe = r.foe; moveTo(b, u, r.foe, dt * GENERAL.escortPace); return; }
    else { u.foe = r.foe; u.rushWith = undefined; }
  }
  if (towerWatch(b, u, dt)) return; // 망루 수비: the tower's wave keeps its square under it
  if (u.band !== undefined && bandMarch(b, u, dt)) return; // 북방: still in its square
  if (baseOf(u.kind) === 'shaman') callUp(b, u);
  // Garrison response: only a detachment may leave the flag under ranged
  // pressure. Keep its mission independent of ordinary post-engagement pursuit.
  if (perchStep(b, u, dt)) return; // 망루: a shooter sent up to hold it
  if (u.guard && u.home && fortResponse(b,u,dt)) return;
  // A marked shaman still keeps its original post/activation rules.
  if (!u.guard && u.home && !b.units.some(o => alive(o) && o.side === 'ally' && d2(u,o) <= GOAL.huntHome)) {
    u.foe = null;
    if (d2(u,u.home) > .5) moveTo(b,u,u.home,dt);
    return;
  }
  if (rearCommand(b,u,dt)) return;
  // Only hostile cavalry may autonomously pass through and wheel for a fresh charge.
  if (aiSteered(b, u) && u.wheelPhase && enemyWheel(b,u,dt)) return;
  // 오두막: one of the dead with a hut close and no one living closer turns aside to burn it
  if (b.huts && u.side === 'enemy' && !u.gen && !UNITS[u.kind].ranged && u.rising <= 0) {
    if (u.think <= 0 && (u.hut === undefined || !b.huts[u.hut] || b.huts[u.hut].hp <= 0)) {
      const near = b.huts.filter((h) => h.hp > 0 && d2(u, h) <= HUTS.pull).sort((p, q) => d2(u, p) - d2(u, q))[0];
      const living = b.units.filter((o) => alive(o) && o.side === 'ally').reduce((m, o) => Math.min(m, d2(u, o)), Infinity);
      u.hut = near && d2(u, near) + 0.5 < living ? b.huts.indexOf(near) : undefined;
    }
    const h = u.hut !== undefined ? b.huts[u.hut] : undefined;
    if (h && h.hp > 0) turnOnCloseFoe(b, u); // a living man within its reach: it leaves the hut for him
    if (h && h.hp > 0 && !(u.foe && alive(u.foe) && d2(u, u.foe) <= GOAL.shrineGuard)) {
      if (u.think <= 0) u.think = 0.4;
      if (d2(u, h) > GOAL.shrineReach) { u.foe = null; return moveTo(b, u, h, dt); }
      u.facing = Math.atan2(h.x - u.x, h.z - u.z); // at the hut: keep facing it between blows
      u.atWork = b.t; // the view keeps it looking at what it hits, not at a passer-by
      if (u.cd <= 0) {
        u.cd = UNITS[u.kind].cooldown;
        h.hp = Math.max(0, h.hp - UNITS[u.kind].dmg * u.power);
        u.facing = Math.atan2(h.x - u.x, h.z - u.z);
        b.events.push({ type: 'hut', by: u.id, hut: u.hut!, burnt: h.hp <= 0 });
        if (h.hp <= 0) u.hut = undefined;
      }
      return;
    }
  }
  // 거점 사수: the dead go for the chapel, turning only on the living that stand close
  if (b.shrine && u.side === 'enemy' && !u.gen && u.kind !== 'shaman' && u.think <= 0) { u.think = 0.3; look(b, u); }
  if (b.shrine && u.side === 'enemy' && !u.gen && u.kind !== 'shaman') turnOnCloseFoe(b, u);
  if (b.shrine && u.side === 'enemy' && !u.gen && u.kind !== 'shaman' && !(u.foe && alive(u.foe) && d2(u, u.foe) <= GOAL.shrineGuard)) {
    const sh = b.shrine, reach = shrineReachOf(u);
    if (d2(u, sh) > reach) { u.foe = null; return moveTo(b, u, sh, dt); }
    u.facing = Math.atan2(sh.x - u.x, sh.z - u.z); // at the wall: keep facing it between blows
      u.atWork = b.t; // the view keeps it looking at what it hits, not at a passer-by
    if (u.cd <= 0 && !u.citadelSwap) {
      u.cd = UNITS[u.kind].cooldown;
      sh.hp = Math.max(0, sh.hp - UNITS[u.kind].dmg * u.power);
      u.facing = Math.atan2(sh.x - u.x, sh.z - u.z);
      b.events.push(shrineBlow(u));
    }
    return;
  }
  if (u.ghost) u.ghost = Math.max(0, u.ghost - dt);
  // a foe just fell: look for the next one now, not after a pause spent walking off
  if (u.think <= 0 || (u.foe && !alive(u.foe))) {
    u.think = 0.25 + b.rand() * 0.1;
    if (u.side === 'ally' && !u.hero && UNITS[u.kind].ranged && UNITS[u.kind].ammo === undefined) u.farBonus = aura(b, u, 'farShot', 5) ? 1 : 0; // 투척병은 장수 기술을 받지 않는다
    look(b, u);
    if (u.autoLine && !u.hold && !(u.target && alive(u.target)) && !((u.tauntUntil ?? 0) > b.t)) u.foe = linePick(b, u); // 진형 위임: only what comes up to the ranks, or a bowman's mark in range
    else if (inRanks(b, u)) u.foe = ranksPick(b, u); // 진형: only what comes up to the ranks
    else if (u.auto && !u.march && !u.hold && !(u.target && alive(u.target)) && !((u.tauntUntil ?? 0) > b.t)) u.foe = autoPick(b, u); // 부대 AI: the whole field, or what comes near what it keeps
  }

  // A drawn sword fights the nearest close threat; explicit attack and move orders still take priority.
  if (citadelNear && (u.citadelSword || u.citadelSwap?.toSword) && !u.target && !(u.march && !u.amove)) u.foe = citadelNear;

  if (UNITS[u.kind].mounted && UNITS[u.kind].ranged && !u.home && !u.hold && !u.march && (u.side === 'enemy' || b.hunt || u.auto) && (u.arrows ?? 1) > 0 && !u.citadelSword && !u.citadelSwap) {
    const near = u.auto ? (u.target && alive(u.target) ? u.target : autoPick(b, u) ?? undefined) : aimedAt(b,u) ?? nearestActiveEnemy(b,u);
    // 궁기병: rides round its mark and shoots while the quiver holds; cornered up close it draws its sabre, and with the quiver empty it rides in to fight
    if (near) {
      u.foe=near; const d=d2(u,near), range=bowReach(u,near), dx=(u.x-near.x)/(d||1), dz=(u.z-near.z)/(d||1);
      const desired=range*.82, radial=Math.max(-1,Math.min(1,(desired-d)/1.5));
      // at the field's edge (the mist) the way round is shut: it notices it has stopped and rides round back toward the middle a while
      if(!u.kiteCheck||b.t-u.kiteCheck.t>=1){ if(u.kiteCheck&&Math.hypot(u.x-u.kiteCheck.x,u.z-u.kiteCheck.z)<.25){u.kiteDir=-(u.kiteDir??1);u.kiteInward=b.t+1.8;} u.kiteCheck={x:u.x,z:u.z,t:b.t}; }
      const inward=(u.kiteInward??0)>b.t, cl=Math.hypot(u.x,u.z)||1, ix=-u.x/cl, iz=-u.z/cl; // the field's middle
      const side=u.kiteDir??1; const bend=(p:{x:number;z:number})=>inward?{x:p.x+ix*1.6,z:p.z+iz*1.6}:p;
      const aim=bend({x:u.x+(dx*radial-dz*side*.65)*2.2,z:u.z+(dz*radial+dx*side*.65)*2.2});
      const alt=bend({x:u.x+(dx*radial+dz*side*.65)*2.2,z:u.z+(dz*radial-dx*side*.65)*2.2});
      const valid=(p:{x:number;z:number})=>{const t=tileAt(b,p.x,p.z);return !!t&&!t.wall&&Math.abs(t.h-u.tile.h)<=1&&!edgeMist(b,t);};
      const round=()=>{ // neither way round open: any heading off the foe's line toward the middle, the nearest to straight away first
        for(const k of [.6,-.6,1.2,-1.2,1.8,-1.8]){const a=Math.atan2(ix+dx*.5,iz+dz*.5)+k*.5,p={x:u.x+Math.sin(a)*2.2,z:u.z+Math.cos(a)*2.2};if(valid(p))return p;}
        return null;
      };
      let r:{x:number;z:number}|null=null;
      if(valid(aim))moveTo(b,u,aim,dt); else if(valid(alt)){u.kiteDir=-side;moveTo(b,u,alt,dt);} else if((r=round()))moveTo(b,u,r,dt); else if(d>range)moveTo(b,u,near,dt);
      else if(!shooting(u,near)){if(inReach(u,near,b))strike(b,u,near);return;} // cornered with a foe at its side: the sabre
      if(d>=Math.min(3,range*.48)&&inReach(u,near,b)){const f=u.facing;strike(b,u,near);u.facing=f;} // 무빙샷: the horse runs on, the rider turns to shoot
      return;
    }
  }
  if (u.side === 'ally' && u.stance === 'follow') { // 따라와: its place beside the hero moves with him; a foe close by is fought first
    const lead = b.units.find((h) => h.id === u.followLead);
    if (!lead || !alive(lead)) { u.stance = undefined; u.post = offObstacles(b, { x: u.x, z: u.z }); }
    else {
      const spot = offObstacles(b, { x: lead.x + u.followOff!.x, z: lead.z + u.followOff!.z });
      u.post = spot;
      const busy = u.foe && alive(u.foe) && (inReach(u, u.foe, b) || d2(u, u.foe) < STANCE.followFight) && d2(u, spot) < STANCE.followLeash;
      if (!busy && d2(u, spot) > 0.9) { u.foe = null; return moveTo(b, u, spot, dt); }
    }
  }
  if ((b.hunt || u.stance === 'charge') && u.side === 'ally' && !u.march && !u.hold && (!u.target || !alive(u.target)) && !(u.foe && alive(u.foe) && d2(u, u.foe) < 3)) { // a skirmish: go after the nearest of the dead
    let n: Unit | null = null;
    for (const o of b.units) if (alive(o) && o.side === 'enemy' && o.rising <= 0 && (!n || d2(u, o) < d2(u, n))) n = o;
    u.target = n;
  }
  if (u.side === 'ally' && u.target) {
    const t = u.target;
    if (!alive(t)) { u.target = null; u.post = offObstacles(b, { x: u.x, z: u.z }); u.homing = false; } // done: hold here
    else {
      u.foe = t;
      if (inReach(u, t, b)) return strike(b, u, t);
      ridingShot(b, u);
      return moveTo(b, u, flankAim(b, u, t), dt);
    }
  }
  // 어택 땅: a foe met on the way is fought like any other; once none is left the march goes on
  // 궁기병: rides on with the march, an attack-move included, and shoots whatever comes in reach as it goes
  const rideShoot = movingShooter(u);
  if (u.side === 'ally' && u.march && (rideShoot || !(u.amove && u.foe && alive(u.foe)))) {
    if (d2(u, u.post!) < 0.3) {
      if (u.patrol) { const back = u.patrol; u.patrol = { x: u.post!.x, z: u.post!.z }; u.post = back; } // 순찰: turn back for the other end
      else { u.march = u.amove = false; if (u.lineFace !== undefined) { u.facing = u.lineFace; u.lineFace = undefined; } } // 선 대형: arrived, it turns to face the way the line was drawn
    }
    else { // a direct move is a retreat/relocation, never interrupted by an automatic attack (a mounted archer shoots as it rides)
      u.foe = null;
      u.halt = 0;
      if (rideShoot) ridingShot(b, u);
      return moveTo(b, u, u.post!, dt);
    }
  }
  // 남방: a blade steps back a moment after its blow; a thrower with throws left steps away from a foe on foot coming close
  const autoBack = (!!u.auto || (u.kind === 'banditArcher' && u.side === 'enemy' && !u.guard && !u.hold)) && !UNITS[u.kind].kite && keepsRange(u) && !UNITS[u.kind].mounted && b.t > (u.backUntil ?? 0) + STANCE.backRest; // 부대 AI: a bowman steps back from a blade come close, then shoots again a while
  if (aiSteered(b, u) && ((UNITS[u.kind].kite && (u.ammo ?? 0) > 0) || autoBack) && (u.backUntil ?? 0) <= b.t) {
    const near = b.units.find((o) => alive(o) && o.side !== u.side && o.rising <= 0 && !UNITS[o.kind].ranged && d2(u, o) <= FOE_KIT.kiteReach);
    if (near) { u.backUntil = b.t + FOE_KIT.kiteTime; u.backFrom = { x: near.x, z: near.z }; }
  }
  if (aiSteered(b, u) && u.backFrom && (u.backUntil ?? 0) > b.t) {
    const dx = u.x - u.backFrom.x, dz = u.z - u.backFrom.z, L = Math.hypot(dx, dz) || 1, to = { x: u.x + (dx / L) * 1.5, z: u.z + (dz / L) * 1.5 }, t = tileAt(b, to.x, to.z);
    if (t && !t.wall && Math.abs(t.h - u.tile.h) <= 1) return moveTo(b, u, to, dt);
    u.backUntil = 0; // nowhere to fall back to: stand and fight
  }
  const foe = u.foe && alive(u.foe) ? u.foe : null;
  if (slipStep(b,u,dt)) return;
  if (operationManoeuvre(b,u,dt)) return;
  if (commandManoeuvre(b,u,dt)) return;
  if (u.side==='enemy' && b.realm==='white' && !b.boss && !b.mode && !b.goal && !b.clash && !u.guard && !u.home && !u.roam && !commander(u) && !UNITS[u.kind].ranged && !UNITS[u.kind].mounted && !u.wheelPhase) {
    const close=b.units.some(x=>x.side!==u.side&&alive(x)&&x.rising<=0&&inReach(x,u,b)&&!shooting(x,u));
    if(!close && !u.regrouped && u.hp/u.maxHp<.45 && foe) {
      const mate=b.units.filter(x=>x!==u&&x.side===u.side&&alive(x)&&x.rising<=0&&!x.flee&&!UNITS[x.kind].ranged&&x.hp/x.maxHp>.6&&d2(u,x)>1&&d2(u,x)<3.5&&d2(x,foe)>d2(u,foe)+.7&&straightWay(b,u,x)).sort((a,c)=>d2(a,u)-d2(c,u))[0];
      if(mate){u.regrouped=true;u.regroup={at:{x:mate.x,z:mate.z},until:b.t+1.4};b.events.push({type:'counter',id:u.id,word:'재집결!'});}
    }
    if(u.regroup){
      if(!close&&b.t<u.regroup.until&&d2(u,u.regroup.at)>.6){u.foe=null;return moveTo(b,u,u.regroup.at,dt);}
      u.regroup=undefined;u.think=0;
    }
  }
  if (foe && inReach(u, foe, b)) return strike(b, u, foe);
  // Allied ranged troops and mounted lancers/knights are passive by default:
  // they may attack a foe already in reach, but only player orders can move them.
  // An explicit attack-move (or patrol) authorizes mounted melee pursuit during the march.
  // Idle riders still never chase and the enemy-only automatic wheel is unchanged.
  // 어택 땅: a thrower picks its foe from further than it can throw, so on an attack-move it walks up into range (never stands short of it)
  const manualOnly = u.side === 'ally' && !u.auto && (!!u.hold || (keepsRange(u) && !(u.march && u.amove))
    || (UNITS[u.kind].mounted && UNITS[u.kind].charge && !(u.march && u.amove)));
  if (manualOnly && !(u.hold && u.post && d2(u, u.post) > 0.6)) return;
  if (manualOnly) { u.foe = null; return moveTo(b, u, u.post!, dt); } // 위치 사수: shoved off the spot, walk straight back
  // close in to fight hand to hand; an undead archer walks up until it can shoot
  if (foe && (!shooting(u, foe) || u.side === 'enemy' || u.auto || UNITS[u.kind].ammo !== undefined)) {
    moveTo(b, u, flankAim(b, u, foe), dt);
    if (u.auto && !u.march && u.route?.none !== undefined) { (u.noWay ??= {})[foe.id] = b.t + STANCE.noWayFor; u.foe = null; } // 위임: no way to it: another, or it stands
    return;
  }
  if (u.autoLine && !foe && !u.hold) { // 진형 위임, nobody at the ranks: back to its place in them
    if (u.post && d2(u, u.post) > 0.5) return moveTo(b, u, u.post, dt);
    return;
  }
  if (u.auto && !foe && !u.hold) { // 부대 AI, nobody to fight: back by what it keeps, else stand
    const home = autoHome(b, u);
    if (home && d2(u, home) > 1) return moveTo(b, u, home, dt);
    if (home) u.post = home;
  }
  // idle: nudges from neighbours are fine; only walk back once properly pushed out of place (no endless shuffling)
  // Back to the post at a walk that still fights (not a march): a new foe near the post turns it round on the spot
  if (u.side === 'ally') {
    if (!manualOnly && u.post && d2(u, u.post) > 0.6) u.homing = true;
    if (!manualOnly && u.homing) { if (d2(u, u.post!) < 0.3) u.homing = false; else moveTo(b, u, u.post!, dt); }
    return;
  }
  if (u.roam) { // 대회전: nothing in sight, so on across the ridge to where it was sent
    u.foe = null;
    if (d2(u, u.roam) > 0.8) moveTo(b, u, u.roam, dt);
    return;
  }
  // Ordinary enemies keep advancing toward the nearest living ally. A previously abandoned
  // target is skipped only while it remains beyond this enemy's attack range plus a small margin.
  let best: Unit | null = null;
  for (const o of b.units) if (alive(o) && o.side === 'ally'
    && !(u.lostFoe === o && d2(u, o) > reach(u, o) + 1)
    && (!best || d2(u, o) < d2(u, best))) best = o;
  if (best) u.foe = best;
  else if (u.side === 'enemy') u.foe = null;
}

/** 측면 우회: a fighter on foot whose way to its foe is blocked by a friend already
 * in front walks round to an open spot beside the foe instead of only pushing from behind.
 * With no open spot within a short walk it keeps pressing straight on as before. */
function flankAim(b: Battle, u: Unit, foe: Unit): { x: number; z: number } {
  const st = UNITS[u.kind], R = BATTLE.unitRadius;
  if ((st.mounted && st.charge) || shooting(u, foe)) { u.flank = undefined; return foe; }
  const dFoe = d2(u, foe);
  if (dFoe > FLANK.look) { u.flank = undefined; return foe; }
  const ring = Math.max(R * 2 + 0.04, reach(u, foe));
  const spot = (a: number) => ({ x: foe.x + Math.sin(a) * ring, z: foe.z + Math.cos(a) * ring });
  // distance from p to the segment a→c
  const off = (p: { x: number; z: number }, a: { x: number; z: number }, c: { x: number; z: number }) => {
    const vx = c.x - a.x, vz = c.z - a.z, L = vx * vx + vz * vz || 1;
    const k = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.z - a.z) * vz) / L));
    return Math.hypot(a.x + vx * k - p.x, a.z + vz * k - p.z);
  };
  const near = b.units.filter((o) => o !== u && o !== foe && alive(o) && o.rising <= 0 && d2(o, foe) < dFoe + 1.5);
  const taken = (p: { x: number; z: number }) => near.some((o) => d2(o, p) < R * 2 * FLANK.room);
  const usable = (p: { x: number; z: number }) => {
    const t = tileAt(b, p.x, p.z);
    return !!t && !t.wall && (t === foe.tile || linked(t, foe.tile)) && (t === u.tile || linked(t, u.tile) || dist(t, u.tile) <= 2)
      && clearOfCliffs(b, t, p.x, p.z) && !solidsNear(b, p.x, p.z).some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + R);
  };
  // keep the side already chosen while it stays open, so it does not dither between the two
  const f = u.flank;
  if (f && f.foe === foe && f.until > b.t) { const p = spot(f.a); if (!taken(p) && usable(p)) return p; }
  const friends = near.filter((o) => o.side === u.side);
  const blocked = friends.some((o) => d2(o, foe) < dFoe - 0.1 && off(o, u, foe) < R * 2);
  const tactical = u.side==='enemy' && (b.realm==='south' || u.kind==='banditAssassin') && !!st.flank && !u.gen && !u.guard && !u.home && !u.roam && !b.boss && !b.goal && !b.mode && !b.clash
    && dFoe<=3.5 && friends.some(x=>x.foe===foe&&inReach(x,foe,b))
    && (!u.tacticalFlank || u.tacticalFlank.foe!==foe || u.tacticalFlank.until>b.t);
  if (!blocked && !tactical) { u.flank = undefined; return foe; }
  if(tactical && u.tacticalFlank?.foe!==foe)u.tacticalFlank={foe,until:b.t+1.6};
  let best: number | null = null, cost = Infinity;
  const base = Math.atan2(u.x - foe.x, u.z - foe.z);
  for (let i = 0; i < FLANK.spots; i++) {
    const a = base + (i / FLANK.spots) * Math.PI * 2, p = spot(a);
    if (taken(p) || !usable(p)) continue;
    const walkLen = d2(u, p);
    if (walkLen > dFoe + FLANK.detour) continue;
    const c = walkLen + friends.filter((o) => off(o, u, p) < R * 1.6).length * FLANK.crowd + (tactical && attackArc(foe,p)==='front'?1.5:0);
    if (c < cost) { cost = c; best = a; }
  }
  if (best === null) { u.flank = undefined; return foe; }
  u.flank = { foe, a: best, until: tactical ? Math.min(b.t + FLANK.hold,u.tacticalFlank!.until) : b.t + FLANK.hold };
  return spot(best);
}

/** Only ordinary campaign waves participate in command AI. Existing siege,
 * objective, boss, title/skirmish and independent commander scripts win. */
function commandEnabled(b:Battle) {
  return b.realm!=='dead'&&!b.boss&&!b.goal&&!b.mode&&!b.clash&&!b.street&&!b.hunt;
}
function commandMember(u:Unit) {
  return u.side==='enemy'&&alive(u)&&u.rising<=0&&!u.flee&&!u.guard&&!u.home&&!u.roam&&!commander(u)&&u.rearGroup!==undefined;
}
export function activeEnemyCommand(b:Battle,u:Unit) {
  if(!commandEnabled(b)||u.rearGroup===undefined||u.side!=='enemy')return undefined;
  const plan=b.enemyCommands?.[u.rearGroup];
  return plan&&b.t>=plan.readyAt&&b.t<plan.expires?plan:undefined;
}
export function updateEnemyCommands(b:Battle) {
  if(!commandEnabled(b)||b.t<(b.enemyCommandNext??0))return;
  b.enemyCommandNext=b.t+COMMAND.interval;
  const groups=new Map<number,Unit[]>();
  for(const u of b.units)if(commandMember(u)){
    const key=u.rearGroup!;const group=groups.get(key)??[];group.push(u);groups.set(key,group);
  }
  const allies=b.units.filter(u=>u.side==='ally'&&alive(u)&&u.rising<=0);
  const next:Record<number,EnemyCommandPlan>={};
  for(const [key,men] of groups){
    if(men.length<COMMAND.minGroup)continue;
    // Observe only units within local sight of an active scout, never reserves,
    // future waves, global army data or fogged units behind impassable terrain.
    const scouts=men.slice(0,6);
    const seen=allies.filter(o=>scouts.some(u=>d2(u,o)<=COMMAND.sight&&sight(b,{x:u.x,z:u.z,tile:u.tile},o)));
    if(seen.length<COMMAND.minObserved)continue;
    const profile=threatProfile(seen.map(o=>({kind:o.kind,ranged:shooting(o,null)})));
    const own=men.map(u=>({id:u.id,kind:u.kind,ranged:shooting(u,null)}));
    const doctrine=chooseDoctrine(b.realm,profile.dominant,own,Math.abs(key*37)%7);
    const old=b.enemyCommands?.[key];
    const same=old?.doctrine===doctrine&&old.threat===profile.dominant;
    const focus={x:seen.reduce((n,o)=>n+o.x,0)/seen.length,z:seen.reduce((n,o)=>n+o.z,0)/seen.length};
    next[key]={threat:profile.dominant,doctrine,roles:assignCommandRoles(doctrine,own,profile.dominant),focus,
      revision:same?old!.revision:b.t,readyAt:same?old!.readyAt:b.t+COMMAND.prep,expires:b.t+COMMAND.interval+.1,announced:same?old!.announced:false};
  }
  b.enemyCommands=next;
}

function announceCommand(b:Battle,u:Unit,plan:EnemyCommandPlan) {
  if(!plan.announced){plan.announced=true;b.events.push({type:'counter',id:u.id,word:DOCTRINE_LABEL[plan.doctrine]});}
}
/** Local opportunities, never a reason to wait or extend acquisition range. */
function commandVisible(b:Battle,u:Unit,o:Unit) {
  return alive(o)&&o.rising<=0&&d2(u,o)<=COMMAND.sight&&sight(b,u,o);
}
function commandPressure(b:Battle,u:Unit,o:Unit) {
  // The vanguard must actually be pinning this target, not just approaching.
  return b.units.find(m=>m!==u&&commandMember(m)&&d2(m,u)<7&&
    !shooting(m,o)&&!UNITS[m.kind].mounted&&m.stun<=0&&
    (m.foe===o||m.engagedFoe===o)&&inReach(m,o,b));
}
function commandExposed(b:Battle,u:Unit,o:Unit) {
  return commandVisible(b,u,o)&&shooting(o,null)&&!UNITS[o.kind].antiCharge&&
    !b.units.some(p=>p.side===o.side&&p!==o&&alive(p)&&p.rising<=0&&UNITS[p.kind].antiCharge&&d2(p,o)<2.5);
}
/** Approximate the actual useful damage of an available shot, not raw armour
 * class. It includes armour, facing, shields, cover, hit chance and overkill.
 * It only changes an AI's selection, never combat damage or combat RNG. */
export function commandShotValue(b:Battle,u:Unit,o:Unit,finishBonus=true) {
  const st=UNITS[u.kind],ot=kitOf(o);
  const pierce=Math.max(0,Math.min(1,(st.pierce??0)+(u.gearPierce??0)));
  const arc=attackArc(o,u);
  let raw=st.dmg*u.power;
  const hunter=COUNTERS[u.kind];if(hunter?.preys?.(o.kind))raw*=hunter.preyMul??1;
  let dmg=Math.max(raw*BATTLE.defFloor,raw-defOf(o)*(1-pierce));
  dmg*=directionalGuard(arc,((o.shieldOffUntil ?? 0) > b.t ? 1 : (ot.shield??1)*gearArrow(o)));
  if(has(o,'pavise'))dmg*=directionalGuard(arc,.4);
  if(o.tile.tree)dmg*=BATTLE.treeCover;
  if((o.standUntil??0)>b.t)return 0;
  const chance=Math.max(BATTLE.minHit,(st.acc??85)-(ot.eva??0))/100;
  // Finishing a soldier removes its attacks; avoid needless overkill.
  return (Math.min(o.hp,dmg)+(finishBonus&&dmg>=o.hp?Math.min(raw,o.maxHp*.15):0))*chance;
}

/** Reweight targets only when a concrete combat opportunity exists. */
export function commandTargetWeight(b:Battle,u:Unit,o:Unit):number {
  const plan=activeEnemyCommand(b,u);
  if(!plan||plan.doctrine==='normal'||!commandMember(u)||!plan.roles[u.id]||!commandVisible(b,u,o))return 1;
  const role=plan.roles[u.id],st=UNITS[u.kind],ot=UNITS[o.kind];
  // Already committed to contact, charge or a special pursuit: don't retarget.
  if(u.engagedFoe&&alive(u.engagedFoe)&&inReach(u,u.engagedFoe,b))return 1;
  if((u.run??0)>=BATTLE.chargeRun*.5||u.wheelPhase||u.lostFoe)return 1;
  if(shooting(u,o)&&inReach(u,o,b)){
    if(plan.doctrine==='armourFocus'||plan.doctrine==='screenedFire'||plan.doctrine==='rangedProbe'){
      // Relative yield among currently shootable targets only. Never march
      // toward an armoured victim when a useful shot is available here.
      const value=commandShotValue(b,u,o);
      if(u.commandShotAt!==b.t){
        u.commandShotAt=b.t;u.commandShotBest=value;
        for(const q of b.units)if(q.side==='ally'&&q!==o&&alive(q)&&q.rising<=0&&inReach(u,q,b)&&shooting(u,q))u.commandShotBest=Math.max(u.commandShotBest,commandShotValue(b,u,q));
      }
      const best=u.commandShotBest??value;
      if(best<=0)return 1;
      const useful=value/best;
      return useful>=.85? .68 : useful<.45 ? 1.25 : 1;
    }
    return 1;
  }
  if(!shooting(u,o)&&inReach(u,o,b))return 1;
  if(role==='flank'&&commandExposed(b,u,o)){
    // A real exposed shot is attractive only once another soldier pins
    // the front. Let existing cavalry charge AI finish the attack.
    if(b.units.some(q=>q.side==='ally'&&q!==o&&commandPressure(b,u,q)&&d2(q,o)<5)&&
       d2(u,o)<=d2(u,nearestActiveEnemy(b,u)??o)+2.5)return .72;
  }
  if((plan.doctrine==='closeRanks'||plan.doctrine==='shieldAdvance')&&role==='front'&&
    !st.mounted&&!shooting(u,o)&&d2(u,o)<=d2(u,nearestActiveEnemy(b,u)??o)+.8&&commandPressure(b,u,o))return .78;
  if((role==='screen'||role==='reserve')&&UNITS[u.kind].antiCharge&&ot.mounted&&
    b.units.some(m=>m.side===u.side&&m!==u&&commandMember(m)&&shooting(m,null)&&
      d2(m,o)<3.5&&d2(u,o)<=3.5))return .72;
  if(plan.threat==='spear'&&st.mounted&&ot.antiCharge&&
     b.units.some(q=>q.side==='ally'&&q!==o&&!UNITS[q.kind].antiCharge&&commandVisible(b,u,q)&&d2(u,q)<=d2(u,o)+1.5))return 1.15;
  return 1;
}

function safeCommandPoint(b:Battle,u:Unit,p:{x:number;z:number}) {
  return tileAt(b,p.x,p.z)?.h===u.tile.h&&straightWay(b,u,p)&&
    !solidsNear(b,p.x,p.z).some(o=>d2(o,p)<o.r+BATTLE.unitRadius);
}
// Operations coordinate nearby elements across arrival groups. They rely on
// existing orders/cooldowns, never put a unit on a waiting post or release a band.
const OPERATION={interval:.4,minLocal:6,minFront:2,minMobile:2,maxMobile:4,maxFire:3,window:2,walkWindow:1.1} as const;
function operationReady(u:Unit) {
  return commandMember(u)&&u.band===undefined&&u.stun<=0&&!u.raider&&!u.lostFoe&&!u.wheelPhase&&!u.regroup&&!u.citadelSwap;
}
function operationFree(b:Battle,u:Unit) {
  return operationReady(u)&&!(u.engagedFoe&&alive(u.engagedFoe))&&!u.coveringFoe&&
    (u.run??0)<BATTLE.chargeRun*.5&&(u.tauntUntil??0)<=b.t&&(u.backUntil??0)<=b.t&&(u.meleeRecoveryUntil??0)<=b.t;
}
function operationFront(b:Battle,u:Unit,target:Unit) {
  return operationReady(u)&&!UNITS[u.kind].mounted&&!shooting(u,target)&&
    (u.foe===target||u.engagedFoe===target)&&inReach(u,target,b);
}
function operationFrontNear(b:Battle,u:Unit,pinned:Unit) {
  const o=u.engagedFoe??u.foe;
  return !!o&&alive(o)&&d2(o,pinned)<3.2&&operationFront(b,u,o);
}
function operationFireReady(b:Battle,u:Unit,pinned:Unit) {
  // A ranged fighter that has already fired may participate at its next
  // normal reload, but never turn away from a melee engagement or a taunt.
  if(!operationReady(u)||u.cd>.7||u.coveringFoe||(u.tauntUntil??0)>b.t||
    !shooting(u,pinned)||!inReach(u,pinned,b))return false;
  const current=u.engagedFoe??u.foe;
  return !current||!alive(current)||!inReach(u,current,b)||shooting(u,current);
}
function operationMobile(u:Unit) {
  const st=kitOf(u);
  return !shooting(u,null)&&(!!st.mounted||st.speed>=2.25&&!st.antiCharge&&(st.shield??1)>.7);
}
function operationPinned(b:Battle,pinned:Unit,front:number[]) {
  return alive(pinned)&&front.some(id=>{const m=b.units.find(u=>u.id===id);return !!m&&operationFrontNear(b,m,pinned);});
}
function operationMobileIntact(b:Battle,op:EnemyOperation,target:Unit) {
  return op.mobile.filter(id=>{
    const m=b.units.find(u=>u.id===id);
    return !!m&&operationReady(m)&&commandVisible(b,m,target)&&!(m.operationMove?.id===op.id&&m.operationMove.failed);
  }).length>=OPERATION.minMobile;
}
function operationMember(b:Battle,u:Unit) {
  if(!commandEnabled(b)||b.enemyOperationNext===Infinity||u.side!=='enemy')return undefined;
  return b.enemyOperations?.find(op=>b.t<op.until&&(op.mobile.includes(u.id)||op.fire.includes(u.id)||op.front.includes(u.id)));
}
function operationAnnounce(b:Battle,u:Unit,op:EnemyOperation) {
  if(!op.announced){op.announced=true;b.events.push({type:'counter',id:u.id,word:op.kind==='flank'?'별동대 협공!':'집중 지원 사격!'});}
}
function operationThreat(b:Battle,u:Unit,target:Unit,p:{x:number;z:number}) {
  if(!UNITS[u.kind].mounted)return false;
  // Check the entire short approach rather than only its endpoint.
  const dx=p.x-u.x,dz=p.z-u.z,L=dx*dx+dz*dz||1;
  return b.units.some(o=>{
    if(o.side!=='ally'||!UNITS[o.kind].antiCharge||!commandVisible(b,u,o))return false;
    const t=Math.max(0,Math.min(1,((o.x-u.x)*dx+(o.z-u.z)*dz)/L));
    return d2(o,{x:u.x+dx*t,z:u.z+dz*t})<2.2||d2(o,target)<2.5;
  });
}
export function updateEnemyOperations(b:Battle) {
  if(!commandEnabled(b)||b.enemyCommandNext===Infinity||b.t<(b.enemyOperationNext??0))return;
  b.enemyOperationNext=b.t+OPERATION.interval;
  const troops=b.units.filter(operationReady),enemies=b.units.filter(o=>o.side==='ally'&&alive(o)&&o.rising<=0);
  const byId=new Map(troops.map(u=>[u.id,u]));
  const operations=(b.enemyOperations??[]).filter(op=>{
    const target=enemies.find(o=>o.id===op.target),pinned=enemies.find(o=>o.id===op.pinned);
    if(b.t>=op.until||!target||!pinned||!operationPinned(b,pinned,op.front))return false;
    if(op.kind==='flank')return operationMobileIntact(b,op,target);
    const ids=op.fire;
    return ids.filter(id=>{const m=byId.get(id);return m&&commandVisible(b,m,target);}).length>=2;
  });
  b.enemyOperations=operations;
  if(troops.length<OPERATION.minLocal)return;
  const occupied=new Set(operations.flatMap(op=>[...op.front,...op.mobile,...op.fire]));
  const used=b.enemyOperationUsed??=new Set();
  for(const pinned of enemies){
    if(operations.length>=2)break;
    const front=troops.filter(u=>!occupied.has(u.id)&&operationFrontNear(b,u,pinned));
    if(front.length<OPERATION.minFront||!front.some(u=>operationFront(b,u,pinned)))continue;
    const near=troops.filter(u=>!occupied.has(u.id)&&d2(u,pinned)<7);
    if(near.length<OPERATION.minLocal)continue;
    // A short, coherent sweep is released only once the vanguard is engaged.
    // Everybody in the mobile element must see the SAME unprotected shooter.
    const mobiles=near.filter(u=>operationFree(b,u)&&operationMobile(u)&&
      !enemies.some(o=>d2(u,o)<1.8||inReach(u,o,b)));
    let created:EnemyOperation|undefined;
    if(mobiles.length>=OPERATION.minMobile){
      for(const target of enemies.filter(o=>o!==pinned&&d2(o,pinned)<5&&shooting(o,null)).sort((a,c)=>d2(a,pinned)-d2(c,pinned)||a.id-c.id)){
        if(used.has('f'+target.id))continue;
        const candidates=mobiles.filter(u=>commandExposed(b,u,target)&&d2(u,target)>=2.5&&
          d2(u,target)<=d2(u,nearestActiveEnemy(b,u)??target)+2.5).sort((a,c)=>d2(a,target)-d2(c,target)||a.id-c.id);
        if(candidates.length<OPERATION.minMobile)continue;
        // Shared side selected for maximum safe participation, never an
        // individual left/right decision. Slots keep the element separated.
        const center={x:candidates.reduce((n,u)=>n+u.x,0)/candidates.length,z:candidates.reduce((n,u)=>n+u.z,0)/candidates.length};
        const dx=target.x-center.x,dz=target.z-center.z,L=Math.hypot(dx,dz)||1;
        for(const sign of [1,-1]){
          const points:EnemyOperation['points']={},members:number[]=[];
          for(const u of candidates){
            if(members.length>=OPERATION.maxMobile)break;
            const ux=target.x-u.x,uz=target.z-u.z,D=Math.hypot(ux,uz)||1;
            const p={x:u.x+ux/D*1.45+dz/L*sign*.55,z:u.z+uz/D*1.45-dx/L*sign*.55};
            if(d2(p,target)>D-.65||!safeCommandPoint(b,u,p)||operationThreat(b,u,target,p)||
              Object.values(points).some(q=>d2(q,p)<BATTLE.unitRadius*2))continue;
            points[u.id]=p;members.push(u.id);
          }
          if(members.length<OPERATION.minMobile)continue;
          created={id:b.enemyOperationSerial=(b.enemyOperationSerial??0)+1,kind:'flank',front:front.slice(0,3).map(u=>u.id),
            pinned:pinned.id,target:target.id,mobile:members,fire:[],points,started:b.t,until:b.t+OPERATION.window};
          used.add('f'+target.id);break;
        }
        if(created)break;
      }
    }
    // A support volley is a target assignment only: no cooldown reset, no
    // withholding a shot. Commit when 2+ ready weapons can finish a front foe.
    const shooters=near.filter(u=>operationFireReady(b,u,pinned))
      .filter(u=>{
        const value=commandShotValue(b,u,pinned);
        const best=enemies.reduce((n,o)=>shooting(u,o)&&inReach(u,o,b)?Math.max(n,commandShotValue(b,u,o)):n,0);
        return value>0&&value>=best*.8;
      }).sort((a,c)=>commandShotValue(b,c,pinned)-commandShotValue(b,a,pinned)||a.id-c.id);
    if(shooters.length>=2&&!used.has('v'+pinned.id)){
      const fire:number[]=[];let damage=0;
      for(const u of shooters.slice(0,OPERATION.maxFire)){
        fire.push(u.id);damage+=commandShotValue(b,u,pinned,false);
        if(fire.length>=2&&damage>=pinned.hp)break;
      }
      if(damage>=pinned.hp&&commandShotValue(b,shooters[0],pinned,false)<pinned.hp){
        if(created){created.fire=fire;used.add('v'+pinned.id);}
        else{created={id:b.enemyOperationSerial=(b.enemyOperationSerial??0)+1,kind:'volley',front:front.slice(0,3).map(u=>u.id),
          pinned:pinned.id,target:pinned.id,mobile:[],fire,points:{},started:b.t,until:b.t+OPERATION.window};used.add('v'+pinned.id);}
      }
    }
    if(created){
      operations.push(created);
      for(const id of [...created.front,...created.mobile,...created.fire])occupied.add(id);
    }
  }
}
function operationTargetWeight(b:Battle,u:Unit,o:Unit) {
  const op=operationMember(b,u);
  if(!op||!commandVisible(b,u,o))return 1;
  const pinned=b.units.find(q=>q.id===op.pinned);
  if(!pinned||!operationPinned(b,pinned,op.front))return 1;
  if(op.fire.includes(u.id)&&o===pinned&&operationFireReady(b,u,pinned))return .56;
  if(operationFree(b,u)&&op.mobile.includes(u.id)&&o.id===op.target&&operationMobileIntact(b,op,o)&&!(u.operationMove?.id===op.id&&u.operationMove.failed)&&commandExposed(b,u,o)&&
     d2(u,o)<=d2(u,nearestActiveEnemy(b,u)??o)+2.5&&!operationThreat(b,u,o,o))return .6;
  return 1;
}
function operationManoeuvre(b:Battle,u:Unit,dt:number) {
  const op=operationMember(b,u);
  if(!op||!op.mobile.includes(u.id)){if(u.operationMove)u.operationMove.done=true;return false;}
  const p=op.points[u.id],target=b.units.find(o=>o.id===op.target),pinned=b.units.find(o=>o.id===op.pinned);
  if(!p)return false;
  if(u.operationMove?.id!==op.id)u.operationMove={id:op.id,hp:u.hp,distance:d2(u,p),progressAt:b.t};
  const state=u.operationMove;
  const cancel=(failed=true)=>{state.done=true;state.failed=failed;return false;};
  if(state.done)return false;
  if(d2(u,p)<.4||(u.run??0)>=BATTLE.chargeRun*.5)return cancel(false);
  // Contacts, charges, damage, blocked paths and failed support never hold
  // the soldier back: this immediately returns to the old combat AI.
  if(!operationFree(b,u)||!target||!pinned||!operationMobileIntact(b,op,target)||!operationPinned(b,pinned,op.front)||
     !commandExposed(b,u,target)||b.t>=op.started+OPERATION.walkWindow||
     !safeCommandPoint(b,u,p)||operationThreat(b,u,target,p)||
     u.hp<state.hp-u.maxHp*.08||d2(p,target)>=d2(u,target)+.2||
     b.units.some(o=>o.side==='ally'&&alive(o)&&o.rising<=0&&(d2(u,o)<1.8||inReach(u,o,b))))return cancel();
  const gap=d2(u,p);
  if(gap<state.distance-.1){state.distance=gap;state.progressAt=b.t;}
  if(b.t-state.progressAt>.35)return cancel();
  operationAnnounce(b,u,op);u.foe=null;moveTo(b,u,p,dt);return true;
}

/** Select a short advance toward a real target/ally, never a blind sideways
 * step. A pinned vanguard and an exposed enemy are required for flanking. */
function commandWaypoint(b:Battle,u:Unit,role:CommandRole) {
  const enemies=b.units.filter(o=>o.side==='ally'&&commandVisible(b,u,o));
  const nearest=enemies.reduce((n,o)=>Math.min(n,d2(u,o)),Infinity);
  const mates=b.units.filter(m=>m!==u&&commandMember(m)&&d2(m,u)<5&&m.stun<=0);
  if(role==='flank'){
    for(const target of enemies.filter(o=>commandExposed(b,u,o)).sort((a,c)=>d2(u,a)-d2(u,c))){
      if(d2(u,target)>nearest+2.5||d2(u,target)<2.5)continue;
      const pinned=enemies.find(q=>q!==target&&d2(q,target)<5&&commandPressure(b,u,q));
      const support=pinned&&commandPressure(b,u,pinned);
      if(!support)continue;
      const dx=target.x-u.x,dz=target.z-u.z,L=Math.hypot(dx,dz);
      const advance=Math.min(1.7,L-1);
      const candidates=[1,-1].map(sign=>({x:u.x+dx/L*advance+dz/L*sign*.6,z:u.z+dz/L*advance-dx/L*sign*.6}));
      for(const p of candidates){
        if(d2(p,target)>=L-.8||!safeCommandPoint(b,u,p))continue;
        // Do not ride through the spears protecting the front.
        if(UNITS[u.kind].mounted&&enemies.some(q=>UNITS[q.kind].antiCharge&&d2(p,q)<2.2))continue;
        return {at:p,targetId:target.id,supportId:support.id};
      }
    }
  }else if(role==='screen'){
    // Intercept only an actual nearby threat to a friendly shooter; never
    // retreat to a notional formation position or leave a fight to do so.
    for(const support of mates.filter(m=>shooting(m,null)).sort((a,c)=>d2(u,a)-d2(u,c))){
      for(const target of enemies.filter(o=>d2(support,o)<3.5&&!shooting(o,null)).sort((a,c)=>d2(a,support)-d2(c,support))){
        const L=d2(support,target),gap=Math.min(1.3,L*.65);
        if(L<.5||d2(u,target)>nearest+1.3)continue;
        const p={x:support.x+(target.x-support.x)/L*gap,z:support.z+(target.z-support.z)/L*gap};
        if(d2(u,p)>.4&&d2(u,p)<=1.8&&d2(p,target)<d2(u,target)-.3&&safeCommandPoint(b,u,p))
          return {at:p,targetId:target.id,supportId:support.id};
      }
    }
  }
  // Reserves still advance with the group; no passive waiting/retreat.
  return undefined;
}

function commandManoeuvre(b:Battle,u:Unit,dt:number):boolean {
  const plan=activeEnemyCommand(b,u);
  const cancel=()=>{if(u.commandMove)u.commandMove.at=undefined;return false;};
  if(!plan||!commandMember(u)||u.band!==undefined||plan.doctrine==='normal'||u.raider||u.wheelPhase||
      u.engagedFoe||u.lostFoe||u.coveringFoe||u.regroup||(u.meleeRecoveryUntil??0)>b.t||(u.tauntUntil??0)>b.t||(u.backUntil??0)>b.t||
      (u.run??0)>=BATTLE.chargeRun*.5||u.citadelSwap)return cancel();
  const role=plan.roles[u.id];
  if(role!=='flank'&&role!=='screen')return cancel();
  if(b.units.some(o=>o.side==='ally'&&alive(o)&&o.rising<=0&&(d2(u,o)<1.8||inReach(u,o,b)))){
    u.commandMove={revision:plan.revision,role,until:0};return false;
  }
  let move=u.commandMove;
  if(move?.revision!==plan.revision||(!move.at&&move.until<0&&b.t>=-move.until)){
    const waypoint=commandWaypoint(b,u,role);
    // No opportunity yet: fight normally, check again after a short interval,
    // rather than standing idle or permanently missing the opening.
    if(!waypoint){u.commandMove={revision:plan.revision,role,until:-(b.t+.4)};return false;}
    move=u.commandMove={revision:plan.revision,role,until:b.t+Math.min(COMMAND.manoeuvre,1.1),...waypoint,hp:u.hp,gap:d2(u,waypoint.at),progressAt:b.t};
  }
  if(!move.at||move.role!==role||b.t>=move.until||d2(u,move.at)<.4||!safeCommandPoint(b,u,move.at))return cancel();
  const target=b.units.find(o=>o.id===move.targetId),support=b.units.find(o=>o.id===move.supportId);
  if(!target||!support||!commandVisible(b,u,target)||!commandMember(support)||support.stun>0||u.hp<(move.hp??u.hp)-u.maxHp*.08||
      (role==='flank'&&(!commandExposed(b,u,target)||!((support.foe&&alive(support.foe)&&inReach(support,support.foe,b))||(support.engagedFoe&&alive(support.engagedFoe)&&inReach(support,support.engagedFoe,b)))))||
      (role==='screen'&&(!shooting(support,null)||d2(support,target)>3.5))||
      d2(move.at,target)>=d2(u,target)+.2)return cancel();
  const gap=d2(u,move.at);
  if(gap<(move.gap??Infinity)-.1){move.gap=gap;move.progressAt=b.t;}
  if(b.t-(move.progressAt??b.t)>.35)return cancel();
  announceCommand(b,u,plan);u.foe=null;moveTo(b,u,move.at,dt);return true;
}

/** Local, role-based tactics. Never extends detection or pursuit and never
 * overrides special missions, leaders, garrisons or the player's own orders. */
export function realmTargetWeight(b:Battle,u:Unit,o:Unit): number {
  if(u.side!=='enemy'||u.gen||u.guard||u.home||u.roam||b.goal||b.mode||b.boss||b.clash||u.band!==undefined||commander(u))return 1;
  const st=UNITS[u.kind],ot=kitOf(o),d=d2(u,o);
  if(d>8||(b.realm==='dead'&&u.kind!=='banditAssassin'))return 1;
  if(!st.ranged && !st.mounted && inReach(u,o,b))return .65;
  const near=(x:Unit,r:number)=>alive(x)&&x.rising<=0&&d2(x,o)<=r;
  const screened=()=>b.units.some(x=>x.side===o.side&&x!==o&&near(x,2.4)&&!!UNITS[x.kind].antiCharge);
  const supported=()=>b.units.some(x=>x!==u&&x.side===u.side&&near(x,2.2)&&!UNITS[x.kind].mounted&&!UNITS[x.kind].ranged);
  const cavalry=!!st.mounted && !shooting(u,o);
  if(cavalry&&(b.realm==='lion'||b.realm==='wolf'||b.realm==='south')){
    if(ot.antiCharge||screened())return 1.45;
    if(ot.ranged)return .62;
    return attackArc(o,u)==='front'?1:.88;
  }
  if(b.realm==='north'&&!st.ranged&&!st.mounted)return supported()?.78:1;
  if((b.realm==='west'||b.realm==='white')&&!st.ranged){
    if(st.antiCharge&&(ot.mounted||ot.charge))return .65;
    const threatened=b.units.some(x=>x.side===u.side&&x!==u&&UNITS[x.kind].ranged&&near(x,3));
    return threatened?.72:supported()?.87:1;
  }
  if((b.realm==='south'||u.kind==='banditAssassin')&&!st.ranged&&st.flank)return attackArc(o,u)==='front'?1:.72;
  if((b.realm==='west'||b.realm==='white'||b.realm==='lion')&&st.ranged)
    return (ot.shield??1)<.7&&attackArc(o,u)==='front'?1.14:ot.ranged&&!screened()?.83:1;
  return 1;
}

const hasWit = (b: Battle, w: Wit) => !!b.wits?.includes(w);
const plainFoe = (u: Unit) => u.side === 'enemy' && alive(u) && u.rising <= 0 && !u.flee && !u.gen && !u.guard && !u.home && !u.roam && !u.towerPost && u.perch === undefined;
/** 상성 읽기: does this foe's weapon beat that man? A spear a rider, an axe a shield still whole, a hunter its prey. */
export const beats = (u: Unit, o: Unit) => (!UNITS[u.kind].ranged && !!UNITS[u.kind].antiCharge && !!UNITS[o.kind].mounted)
  || (foeBreak(u.kind) > 1 && (o.shieldHp ?? 0) > 0) || !!COUNTERS[u.kind]?.preys?.(o.kind);
function matchWeight(b: Battle, u: Unit, o: Unit) {
  if (u.side !== 'enemy' || !hasWit(b, 'match') || !plainFoe(u) || (u.engagedFoe && alive(u.engagedFoe)) || !beats(u, o)) return 1;
  const n = nearestActiveEnemy(b, u);
  return !n || d2(u, o) <= d2(u, n) + WITS.matchFar ? WITS.matchPull : 1;
}
/** 승천 3·4: who slips round the line's end, and whom the shooters take together. Only from what stands in sight on the field. */
function updateWits(b: Battle) {
  if (!b.wits?.length || b.t < (b.witNext ?? 0)) return;
  b.witNext = b.t + WITS.every;
  const foes = b.units.filter(plainFoe), us = b.units.filter((o) => o.side === 'ally' && alive(o) && o.rising <= 0);
  if (hasWit(b, 'flank') && b.t >= (b.slipNext ?? 0) && !foes.some((u) => u.slip)) {
    const held = foes.filter((u) => u.engagedFoe && alive(u.engagedFoe) && !UNITS[u.kind].ranged && d2(u, u.engagedFoe) <= reach(u, u.engagedFoe) + 0.3);
    if (held.length >= WITS.slipFront) { // only once the lines are locked: men who set out sooner are met alone and lost
      const free = foes.filter((u) => !held.includes(u) && !commander(u) && !u.raider && u.band === undefined && u.stun <= 0 && !UNITS[u.kind].ranged && !UNITS[u.kind].mounted && !UNITS[u.kind].antiCharge && !us.some((o) => d2(o, u) < 1.5))
        .sort((p, q) => UNITS[q.kind].speed - UNITS[p.kind].speed);
      let sent = 0;
      for (const u of free) {
        if (sent >= WITS.slipMen) break;
        const way = slipWay(b, u, us); if (!way) continue;
        u.slip = { ...way, until: b.t + WITS.slipMax }; u.foe = way.foe; sent++;
        if (sent === 1) b.events.push({ type: 'counter', id: u.id, word: '옆 돌기!' });
      }
      if (sent) b.slipNext = b.t + WITS.slipRest;
    }
  }
  if (b.aim && (b.t >= b.aim.until || !alive(b.aim.target))) { b.aim = undefined; b.aimNext = b.t + WITS.focusRest; }
  if (hasWit(b, 'focus') && !b.aim && b.t >= (b.aimNext ?? 0)) {
    const bows = b.units.filter((u) => u.side === 'enemy' && alive(u) && u.rising <= 0 && !u.flee && !u.gen && u.stun <= 0 && shooting(u, null) && !us.some((o) => !UNITS[o.kind].ranged && d2(o, u) < 1.8));
    let best: { o: Unit; ids: number[]; v: number } | null = null;
    for (const o of us) {
      const sh = bows.filter((u) => inReach(u, o, b)).map((u) => ({ u, v: commandShotValue(b, u, o, false) })).sort((p, q) => q.v - p.v).slice(0, WITS.focusMen);
      if (sh.length < 2) continue;
      const v = sh.reduce((n, x) => n + x.v, 0) / Math.max(o.hp, 1) * (1 + WITS.focusThreat * (UNITS[o.kind].dmg / UNITS[o.kind].cooldown) / 15); // the share of him a volley takes, and what he deals
      if (!best || v > best.v) best = { o, ids: sh.map((x) => x.u.id), v };
    }
    if (best) { b.aim = { target: best.o, ids: best.ids, from: b.t + WITS.focusWarn, until: b.t + WITS.focusWarn + WITS.focusFor }; b.events.push({ type: 'counter', id: best.o.id, word: '집중 사격!' }); }
  }
}
/** 집중 사격: the man this shooter and its fellows have agreed on, once the warning has run out and while it reaches him. */
const aimedAt = (b: Battle, u: Unit) => b.aim && b.t >= b.aim.from && alive(b.aim.target) && b.aim.ids.includes(u.id) && inReach(u, b.aim.target, b) ? b.aim.target : null;
/** A man of ours at blows with a foe before him: what his back is open to. */
const pinnedBy = (o: Unit) => o.foe && alive(o.foe) && !shooting(o, o.foe) && d2(o, o.foe) <= reach(o, o.foe) + 0.3 ? o.foe : null;
/** The shortest way round that no fighter of ours stands on, to the back of a man at blows or to a shooter: out past the line, then in. */
function slipWay(b: Battle, u: Unit, us: Unit[]): { foe: Unit; out: { x: number; z: number } } | null {
  const line = us.filter((o) => !shooting(o, u));
  const clear = (p: { x: number; z: number }, q: { x: number; z: number }, mark: Unit, r: number) => {
    const n = Math.max(1, Math.ceil(d2(p, q) / 0.5));
    for (let i = 1; i <= n; i++) {
      const at = { x: p.x + ((q.x - p.x) * i) / n, z: p.z + ((q.z - p.z) * i) / n }, t = tileAt(b, at.x, at.z);
      if (!t || t.wall || Math.abs(t.h - u.tile.h) > 1 || line.some((o) => o !== mark && d2(o, at) < r)) return false;
    }
    return true;
  };
  let best: { foe: Unit; out: { x: number; z: number } } | null = null, bd = Infinity;
  for (const o of us) {
    const d = d2(u, o), front = pinnedBy(o); if (d > WITS.slipLook || (!front && !shooting(o, null))) continue;
    const from = front ?? u, L = d2(o, from) || 1, dx = (o.x - from.x) / L, dz = (o.z - from.z) / L; // away from what he faces
    for (const wide of [WITS.slipOut, WITS.slipOut * 1.6]) for (const s of [1, -1]) {
      const out = { x: o.x - dz * s * wide + dx * 0.9, z: o.z + dx * s * wide + dz * 0.9 }, len = d2(u, out) + d2(out, o); // level with his back, out to one side
      if (len < bd && len < d + WITS.slipFar && clear(u, out, o, WITS.slipRoom) && clear(out, o, o, 0.7)) { bd = len; best = { foe: o, out }; }
    }
  }
  return best;
}
/** 빈 옆구리: out past the line's end, then in at his side. Met on the way he fights where he stands; his mark fallen, he takes the next. */
function slipStep(b: Battle, u: Unit, dt: number): boolean {
  const s = u.slip; if (!s) return false;
  const met = b.units.find((o) => o !== s.foe && o.side === 'ally' && alive(o) && !shooting(o, u) && (d2(o, u) < 0.8 || (o.foe === u && d2(o, u) < 1.2)));
  if (met || b.t >= s.until || u.stun > 0) { u.slip = undefined; u.foe = met ?? null; return false; }
  if (!alive(s.foe)) {
    const next = slipWay(b, u, b.units.filter((o) => o.side === 'ally' && alive(o) && o.rising <= 0));
    if (!next) { u.slip = undefined; u.foe = null; return false; }
    s.foe = u.foe = next.foe; s.out = next.out;
  }
  if (s.out && d2(u, s.out) < 0.5) s.out = null;
  if (!s.out && inReach(u, s.foe, b)) { u.slip = undefined; return false; }
  moveTo(b, u, s.out ?? s.foe, dt); return true;
}

/** Pick a target: the closest foe in range (shooters) or within the leash (everyone else). */
function targetScore(b: Battle, u: Unit, o: Unit, d: number, anchor: { x: number; z: number }, st: UnitStats, marching: boolean) {
  const spot = has(u, 'marksman') || (u.side === 'ally' && st.ranged && aura(b, u, 'marksman', 6));
  const mark = (spot && (baseOf(o.kind) === 'shaman' || o.kind === 'archerSkel' || o.kind === 'bowSkel' || o.kind === 'wraithArcher')) || (has(u, 'sniper') && (o.kind === 'general' || o.tier >= 3));
  let score = d * (mark ? 0.4 : 1);
  if (u.kind === 'lionHound' && UNITS[o.kind].ranged) score *= 0.4; // 사냥개: the shooters first
  if (u.side === 'ally' && soldier(u) && !st.ranged && !marching && !u.target && !UNITS[u.kind].mounted) {
    if (SPEARS(u.kind) && (UNITS[o.kind].mounted || UNITS[o.kind].charge)) score *= 0.48;
    else if (SHIELDED(u.kind)) {
      const postGap = d2(anchor, o);
      const threatensShooter = b.units.some((x) => alive(x) && x.side === u.side && UNITS[x.kind].ranged && d2(x, o) <= 3.2);
      score = d * 0.72 + postGap * 0.28;
      if (threatensShooter) score *= 0.82;
    } else {
      const pressure = b.units.filter((x) => x !== u && alive(x) && x.side === u.side
        && !UNITS[x.kind].ranged && !UNITS[x.kind].mounted && d2(x, o) <= 1.8).length;
      if (UNITS[o.kind].ranged) score *= 0.72;
      score *= pressure === 0 ? 0.78 : 1 + Math.min(0.28, pressure * 0.07);
      if (o.hp / o.maxHp < 0.45) score *= 0.9;
    }
  }
  return score * Math.max(.48,Math.min(1.8,realmTargetWeight(b,u,o)*commandTargetWeight(b,u,o)*operationTargetWeight(b,u,o)*matchWeight(b,u,o)));
}

/** Garrison-only behavior. Reserve units may fight locally, but never join
 * a long-range sortie. The shared threat expires even if the attacker lives. */
function fortResponse(b: Battle, u: Unit, dt: number): boolean {
  const home = u.home!, flag = b.flag ?? home;
  const threat = b.fortThreat;
  // whoever shot into the camp, however far off (a longbow on a hill outshoots the old reach): the sortie goes out after them
  const attacker = threat && threat.until > b.t && alive(threat.attacker) ? threat.attacker : null;
  const role = u.guardRole ?? 'reserve';
  const local = b.units.some(o => alive(o) && o.side === 'ally' && d2(home,o) <= MODE.holdReach);
  const fire = (b.clash && b.units.find(o => o.crew !== undefined && alive(o) && inReach(u,o,b))) || b.units.find(o => alive(o) && o.side === 'ally' && inReach(u,o,b)); // 공성: a ram's crew first
  if (fire) { u.foe = fire; strike(b,u,fire); return true; }
  // Chapter 4 garrison ranks keep their assigned frontage until the adapter releases them.
  if (!u.outpost && (u.kind==='crownShield'||u.kind==='crownPike'||u.kind==='crownCrossbow'||u.kind==='crownGuard'||u.kind==='crownHeavy'||u.kind==='crownKnight')) {
    u.foe=null;
    if (d2(u,home)>.35) moveTo(b,u,home,dt);
    return true;
  }
  // An attacker inside the camp: go for the nearest one that is inside too. (It used to hand over to the ordinary chase, which
  // could pick a foe outside the camp: one step after it, past the edge, back home, a step after it again: a guard that
  // stood trembling at the camp's edge.)
  // If the way to it runs out of the camp, or it gets no nearer (another guard in the way, a wall), it goes back to its post
  // for a while instead of pushing at the edge.
  if (local && (u.fortLeash ?? 0) <= b.t) {
    let near: Unit | null = null;
    for (const o of b.units) if (alive(o) && o.side === 'ally' && d2(home,o) <= MODE.holdReach && (!near || d2(u,o) < d2(u,near))) near = o;
    const chase = u.fortChase, gap = near ? d2(u,near) : 0;
    if (near && chase?.id === near.id && gap < chase.d - .3) { chase.d = gap; chase.t = b.t; }
    else if (near && chase?.id !== near.id) u.fortChase = { id: near.id, d: gap, t: b.t };
    if (near && (d2(u,home) > MODE.holdReach + .6 || b.t - u.fortChase!.t > 2)) { u.fortLeash = b.t + 4; u.fortChase = undefined; near = null; }
    if (near) { u.foe = near; moveTo(b,u,near,dt); return true; }
  }
  if (attacker && (role === 'sortie' || role === 'shooter')) {
    const cap = role === 'sortie' ? MODE.sortieReach + MODE.sortieFar : MODE.holdReach;
    if (d2(u,home) < cap) {
      u.foe = attacker;
      moveTo(b,u,attacker,dt);
      return true;
    }
  }
  if (attacker && role === 'screen') {
    const d = d2(home,attacker) || 1;
    const p = {x:home.x+(attacker.x-home.x)/d*MODE.screenReach,z:home.z+(attacker.z-home.z)/d*MODE.screenReach};
    // Do not order a shield screen off the terrain or over an impassable edge.
    const t = tileAt(b,p.x,p.z);
    if (t && !t.wall && d2(u,p) > .4) { u.foe = null; moveTo(b,u,p,dt); return true; }
    if (t && !t.wall) { u.foe = null; return true; }
  }
  u.foe = null;
  if (d2(u,home) > .5) moveTo(b,u,home,dt);
  return true;
}

/** A direct move away from this enemy, not an attack-move or a sideways reposition. */
function withdrawing(o: Unit, enemy: Unit) {
  return !!(o.march && !o.amove && o.post &&
    (o.post.x - o.x) * (o.x - enemy.x) + (o.post.z - o.z) * (o.z - enemy.z) > 0);
}
/** At a building (a hut, the chapel): the nearest of the other side within its striking reach becomes its foe, so a man
 *  who comes up beside it is fought, not walked past while it goes on hitting the wall. */
function turnOnCloseFoe(b: Battle, u: Unit) {
  if (u.foe && alive(u.foe) && d2(u, u.foe) <= GOAL.shrineGuard) return;
  let best: Unit | null = null, bd = Infinity;
  for (const o of b.units) {
    if (!alive(o) || o.side === u.side || o.rising > 0) continue;
    const d = d2(u, o);
    if (d < bd && d <= Math.max(GOAL.shrineGuard, reach(u, o))) { best = o; bd = d; }
  }
  if (best) u.foe = best;
}
function look(b: Battle, u: Unit) {
  // Pursuit is measured from the enemy's current position, not its spawn or first attack point.
  // Once the target is farther than the enemy's own attack reach plus a small margin, retarget.
  const aggro = BATTLE.aggro;
  const canAcquire = (o: Unit) => u.side !== 'enemy'
    || !(u.lostFoe === o && d2(u, o) > reach(u, o) + 1);
  if ((u.tauntUntil ?? 0) > b.t && u.foe && alive(u.foe)) return;
  if (u.side === 'enemy') {
    if (u.lostFoe && (!alive(u.lostFoe) || d2(u, u.lostFoe) <= reach(u, u.lostFoe) + 1
      || !b.units.some((o) => o !== u.lostFoe && alive(o) && o.side === 'ally'))) u.lostFoe = undefined; // the last one standing is never let be
    if (u.foe && alive(u.foe) && u.engagedFoe === u.foe && d2(u, u.foe) > reach(u, u.foe) + 1) {
      u.lostFoe = u.foe;
      u.foe = null;
      u.engagedFoe = undefined;
    }
  }
  if (u.side === 'enemy' && u.coveringFoe) {
    const guard = u.coveringFoe;
    if (alive(guard) && !withdrawing(guard, u) && inReach(u, guard, b) && !shooting(u, guard)) { u.foe = guard; return; }
    u.coveringFoe = undefined;
  }
  if (u.side === 'ally' && soldier(u) && UNITS[u.kind].mounted && UNITS[u.kind].charge && !(u.march && u.amove) && u.foe && alive(u.foe)) return; // idle/explicit-target lancers commit; attack-move uses ordinary target selection
  if (u.side === 'enemy' && !u.gen && !UNITS[u.kind].ranged) { // 철벽수호병: the dead close by go for it first
    const w = b.units.find((o) => o.kind === 'ironwall' && alive(o) && o.side === 'ally' && canAcquire(o) && d2(u, o) <= TAUNT_REACH);
    if (w) { u.foe = w; return; }
  }
  if (u.slip) { u.foe = u.slip.foe; return; } // 빈 옆구리: his mark is chosen
  const shared = aimedAt(b, u); if (shared) { u.foe = shared; return; } // 집중 사격
  if (u.raider) { // 기습: past the front for the nearest shooter, unless one of the living already stands in its way
    const block = u.foe && alive(u.foe) && canAcquire(u.foe) && d2(u, u.foe) <= 1.1 ? u.foe
      : b.units.find((o) => alive(o) && o.side === 'ally' && !UNITS[o.kind].ranged && canAcquire(o) && d2(u, o) <= 0.8);
    if (block) { u.foe = block; return; }
    let prey: Unit | null = null;
    for (const o of b.units) if (alive(o) && o.side === 'ally' && UNITS[o.kind].ranged
      && canAcquire(o) && (!prey || d2(u, o) < d2(u, prey))) prey = o;
    if (prey) { u.foe = prey; return; }
  }
  const st = { ...UNITS[u.kind], ranged: shooting(u, null) && UNITS[u.kind].ammo === undefined }; // a thrower seeks its foe like a fighter, then throws from where it stands
  const marching = u.side === 'ally' && u.march && !u.amove;
  if (marching) { u.foe = null; return; } // direct movement always takes precedence
  const spot = has(u, 'marksman') || (u.side === 'ally' && st.ranged && aura(b, u, 'marksman', 6)); // 명사수: its own eye, or the bow hero's call
  const anchor = u.side === 'ally' && u.post && !st.ranged && !u.march ? u.post : u;
  // Allies retain their original aggro rules and assigned post; enemy pursuit uses current distance.
  const targetAnchor = anchor;
  const cur = u.foe && alive(u.foe) && !marching && !u.hold ? u.foe : null;
  // 투척: a thrower with throws left also picks foes it can throw at from where it stands (below a cliff, say), not only ones it can walk to
  const throwAt = (o: Unit) => st.ammo !== undefined && !st.ranged && shooting(u, o) && d2(u, o) <= bowReach(u, o) && sight(b, u, o);
  const keep = cur && (u.side === 'enemy'
    ? (u.engagedFoe !== cur || d2(u, cur) <= reach(u, cur) + 1)
    : (d2(targetAnchor, cur) <= aggro * 1.5 && hops(b, u.tile, Math.ceil(aggro / 2) + 2).has(cur.tile)) || throwAt(cur));
  const near = st.ranged || marching ? null : hops(b, u.tile, Math.ceil(aggro / 2));
  let best: Unit | null = null, bd = Infinity;
  for (const o of b.units) {
    if (!alive(o) || o.side === u.side || o.rising > 0) continue;
    const d = d2(u, o);
    const manualOnly = u.side === 'ally' && !u.target && !u.march
      && (!!u.hold || keepsRange(u) || (UNITS[u.kind].mounted && UNITS[u.kind].charge));
    const ok = manualOnly ? inReach(u, o, b)
      : st.ranged ? d <= bowReach(u, o) && sight(b, u, o) && (u.side !== 'enemy' || canAcquire(o))
      : marching ? inReach(u, o, b) : ((d2(targetAnchor, o) <= aggro && near!.has(o.tile)) || throwAt(o))
        && canAcquire(o);
    if (!ok) continue;
    const score = targetScore(b, u, o, d, anchor, st, marching);
    if (score < bd) { best = o; bd = score; }
  }
  // shot at from beyond its leash with nothing closer to fight: go and get the shooter
  if (!best && !u.hold && !st.ranged && !marching && u.grudge && alive(u.grudge) && !(u.legion && u.grudge.tile.rampart)
    && (u.side !== 'enemy' || canAcquire(u.grudge))
    && d2(u, u.grudge) <= aggro * 2) { best = u.grudge; bd = d2(u, best); }
  // Ordinary enemies keep advancing toward the nearest living soldier even when outside local combat range.
  // Skip the target just abandoned while it remains beyond this enemy's attack reach plus a small margin.
  if (!best && u.side === 'enemy') {
    for (const o of b.units) if (alive(o) && o.side === 'ally' && (!u.roam || (o.rising <= 0 && d2(u, o) <= u.roam.sight))
      && !(u.lostFoe === o && d2(u, o) > reach(u, o) + 1)
      && (!best || d2(u, o) < d2(u, best))) best = o;
  }
  // stay on the current foe unless someone else is clearly closer (the margin stops it flipping between two)
  if (keep && !(best && best !== cur && bd < targetScore(b, u, cur!, d2(u, cur!), anchor, st, marching) - BATTLE.retarget)) return;
  u.foe = best;
  const plan=activeEnemyCommand(b,u);
  if(best&&plan&&!plan.announced&&commandTargetWeight(b,u,best)<1)announceCommand(b,u,plan);
  const op=operationMember(b,u);
  if(best&&op&&!op.announced&&operationTargetWeight(b,u,best)<1)operationAnnounce(b,u,op);
}

/** Tiles within n steps' walk. */
function hops(b: Battle, from: Tile, n: number) {
  const seen = new Set([from]);
  let edge = [from];
  for (let i = 0; i < n; i++) edge = edge.flatMap((t) => steps(b.island, t).filter((m) => !seen.has(m) && seen.add(m)));
  return seen;
}

/** Ground level (in levels) under a point; a ramp rises across its tile. */
function levelOf(b: Battle, x: number, z: number) {
  const t = tileAt(b, x, z);
  if (!t) return -1;
  if (t.ramp < 0) return t.h;
  const c = toWorld(t), d = toWorld(DIRS[t.ramp]);
  const along = ((x - c.x) * d.x + (z - c.z) * d.z) / (2 * TILE * TILE);
  return t.h + Math.min(1, Math.max(0, (along + 1) * 0.6));
}
const EYE = 0.8, CHEST = 0.4; // in levels: where a flat shot leaves from and where it must reach

/** Can a shot fly from u to o? Any building in between stops it, so does ground higher than both ends (a cliff), and a stand of trees (sightTrees wooded tiles).
 * Direct fire (DIRECT_FIRE) also needs the straight line from eye to chest clear of the ground: from below a plateau only its lip can be hit,
 * and from its top not the foot of the cliff. A bow lofts its arrow over such ground. */
export function sight(b: Battle, u: { x: number; z: number; tile: Tile; kind?: UnitKind }, o: { x: number; z: number; tile: Tile }) {
  const d = d2(u, o), n = Math.ceil(d / 0.2); // fine enough not to skip a cliff's corner
  const top = Math.max(u.tile.h, o.tile.h);
  // a flat shot from higher ground down onto lower is never caught by its own cliff's edge (the high ground's edge)
  if (u.kind && DIRECT_FIRE.has(u.kind) && levelOf(b, u.x, u.z) <= levelOf(b, o.x, o.z) + 0.25) {
    const y0 = levelOf(b, u.x, u.z) + EYE, y1 = levelOf(b, o.x, o.z) + CHEST;
    for (let i = 1; i < n; i++) if (levelOf(b, u.x + ((o.x - u.x) * i) / n, u.z + ((o.z - u.z) * i) / n) > y0 + ((y1 - y0) * i) / n) return false;
  }
  for (let i = 1; i < n; i++) {
    const t = tileAt(b, u.x + ((o.x - u.x) * i) / n, u.z + ((o.z - u.z) * i) / n);
    if (!t || t === u.tile || t === o.tile) continue;
    if ((t.wall && !t.low) || t.h > top) return false; // (a low wall: shot over)
  }
  // trees: each trunk the line passes close to catches the shot, not the ones the shooter or its mark stands beside
  const lx = o.x - u.x, lz = o.z - u.z, l2 = lx * lx + lz * lz || 1, pad = BATTLE.treeBlock;
  const x0 = Math.min(u.x, o.x) - pad, x1 = Math.max(u.x, o.x) + pad, z0 = Math.min(u.z, o.z) - pad, z1 = Math.max(u.z, o.z) + pad;
  let woods = 0;
  for (const p of treesOf(b.island)) {
    if (p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) continue;
    if (Math.hypot(p.x - u.x, p.z - u.z) <= BATTLE.treeNear || Math.hypot(p.x - o.x, p.z - o.z) <= BATTLE.treeNear) continue;
    const k = Math.max(0, Math.min(1, ((p.x - u.x) * lx + (p.z - u.z) * lz) / l2));
    if (Math.hypot(u.x + lx * k - p.x, u.z + lz * k - p.z) <= pad && ++woods >= BATTLE.sightTrees) return false;
  }
  return true;
}
/** Every tree's trunk on a field (island.ts propAt), worked out once. */
const TREES = new WeakMap<Island, { x: number; z: number }[]>();
/** Trees never change mid-battle; a test that moves them forgets the list. */
export const forgetTrees = (isl: Island) => TREES.delete(isl);
export const treesOf = (isl: Island) => { let t = TREES.get(isl); if (!t) TREES.set(isl, t = [...isl.tiles.values()].filter((x) => x.tree).map(propAt)); return t; };
/** What the ground gives at a spot: its level, a tree close by, mud (the HUD's terrain marks and the order note). */
export function terrainAt(b: Battle, x: number, z: number) {
  const t = tileAt(b, x, z);
  return { high: t?.h ?? 0, tree: nearTree(b, x, z), mud: !!t?.mud };
}
/** 나무 곁: close beside a tree's trunk (its own tile or the next), not merely inside a tile that has one somewhere. */
const WATCHES = new WeakMap<Island, Tile | null>();
const watchOf = (b: Battle) => { let w = WATCHES.get(b.island); if (w === undefined) WATCHES.set(b.island, (w = [...b.island.tiles.values()].find((t) => t.watch) ?? null)); return w; };
/** 망루: the foe's first shooters go up the watchtower and hold it, shooting all they reach; one that cannot get up in time
 *  (the top held, the ladder fought over) gives it up and fights as any other. */
function perchStep(b: Battle, u: Unit, dt: number): boolean {
  if (u.perch === undefined) {
    if (u.side !== 'enemy' || u.guard || u.gen || b.boss || b.mode || b.goal === 'hold' || b.shrine || b.island.escape || !UNITS[u.kind].ranged || (b.perchSent ?? 0) >= FEATURE.towerPerch) return false; // 0.246.1: not where the foe must come at the army or what it guards (거점 사수·성당, 호송 수레, 포위망·고지 사수 by mode, the training's harbor)
    const w = watchOf(b); if (!w) return false;
    u.perch = w; u.perchSince = b.t; b.perchSent = (b.perchSent ?? 0) + 1;
  }
  const w = u.perch; if (!w) return false;
  const fire = b.units.find((o) => alive(o) && o.side !== u.side && inReach(u, o, b));
  if (u.tile === w) { if (!u.perchedAt) { u.perchedAt = b.t; holdTower(b, u, w); } if (fire) { u.foe = fire; strike(b, u, fire); } else u.foe = null; return true; }
  if (b.t - (u.perchSince ?? b.t) > 30) { u.perch = null; return false; }
  u.foe = null; moveTo(b, u, toWorld(w), dt); return true;
}
/** 망루 수비: the tower taken, the rest of its shooter's wave forms a square at its foot on the side the army is, and keeps it. */
function holdTower(b: Battle, up: Unit, w: Tile) {
  if (up.wave === undefined) return;
  const men = b.units.filter((o) => o.side === 'enemy' && alive(o) && o !== up && o.wave === up.wave && o.perch === undefined && !o.gen && !o.guard && !o.home && !o.towerPost);
  if (!men.length) return;
  const tw = toWorld(w), c = toWorld(b.island.camp), len = Math.hypot(c.x - tw.x, c.z - tw.z) || 1;
  const fx = (c.x - tw.x) / len, fz = (c.z - tw.z) / len, sx = -fz, sz = fx; // facing the camp, and across
  const cols = Math.ceil(Math.sqrt(men.length)), gap = TOWER_WATCH.gap;
  men.forEach((o, i) => {
    const row = Math.floor(i / cols), col = i % cols, across = (col - (cols - 1) / 2) * gap, out = TOWER_WATCH.front + row * gap;
    o.towerPost = { x: tw.x + fx * out + sx * across, z: tw.z + fz * out + sz * across };
    o.band = undefined; o.form = 'square';
  });
  (b.notes ??= []).push('적 궁수가 망루를 점령했습니다. 그 무리가 망루 밑에 방진을 쳤습니다');
}
/** 망루 수비: keep the square; fight whoever comes within reach, or close to the tower; once none of the foe holds the top, march as before. */
function towerWatch(b: Battle, u: Unit, dt: number): boolean {
  const post = u.towerPost, w = watchOf(b);
  if (!post || !w || u.side !== 'enemy') return false;
  if (!b.units.some((o) => o.side === 'enemy' && alive(o) && o.perch === w && o.tile === w)) { u.towerPost = undefined; return false; } // the tower lost: the square breaks and comes on
  const fire = b.units.find((o) => alive(o) && o.side === 'ally' && inReach(u, o, b));
  if (fire) { u.foe = fire; strike(b, u, fire); return true; }
  const tw = toWorld(w);
  let near: Unit | null = null;
  for (const o of b.units) if (alive(o) && o.side === 'ally' && d2(tw, o) <= TOWER_WATCH.reach && (!near || d2(u, o) < d2(u, near))) near = o;
  if (near && d2(u, post) <= TOWER_WATCH.leash) { u.foe = near; moveTo(b, u, near, dt); return true; }
  u.foe = null;
  if (d2(u, post) > 0.3) moveTo(b, u, post, dt);
  else u.facing = Math.atan2(post.x - tw.x, post.z - tw.z); // at its place: looking out, away from the tower
  return true;
}
/** 돌담: a low wall stands close beside o, between it and the shooter (the shooter out past the wall). */
function behindLowWall(b: Battle, o: Unit, by: Unit) {
  const dx = by.x - o.x, dz = by.z - o.z, d = Math.hypot(dx, dz);
  if (d < 0.5) return false;
  for (const h of neighbours(o.tile)) {
    const t = b.island.tiles.get(key(h)); if (!t?.low) continue;
    const w = toWorld(t), wx = w.x - o.x, wz = w.z - o.z, wd = Math.hypot(wx, wz);
    if (wd <= FEATURE.coverReach && (wx * dx + wz * dz) / d > wd * 0.5 && d > wd + 0.5) return true;
  }
  return false;
}
export function nearTree(b: Battle, x: number, z: number) {
  const t = tileAt(b, x, z);
  if (!t) return false;
  for (const n of [t, ...DIRS.map((d) => b.island.tiles.get(key({ q: t.q + d.q, r: t.r + d.r })))]) {
    if (!n?.tree) continue;
    const p = propAt(n);
    if (Math.hypot(p.x - x, p.z - z) <= BATTLE.treeNear) return true;
  }
  return false;
}

/** Is it fighting at range against this foe right now? Throwers stop when out of throws; blade-and-bow draws the blade up close. */
function shooting(u: Unit, o: Unit | null) {
  const st = UNITS[u.kind];
  if (!st.ranged) return false;
  if (hasSwordSwap(u.kind)) return !u.citadelSword && (st.ammo === undefined || (u.ammo ?? 0) > 0) && (st.quiver === undefined || (u.arrows ?? 0) > 0);
  if (st.ammo !== undefined && (u.ammo ?? 0) <= 0) return false;
  if (st.quiver !== undefined && (u.arrows ?? 0) <= 0) return false; // the quiver is empty: the sabre
  return !(o && st.closeIn && d2(u, o) < st.closeIn);
}

/** 거점 사수: a bow or crossbow shoots at the chapel from its own range; a blade (or an empty quiver) must walk up to it. */
const shrineReachOf = (u: Unit) => Math.max(GOAL.shrineReach, shooting(u, null) ? UNITS[u.kind].range ?? 0 : 0);
function shrineBlow(u: Unit): Extract<BattleEvent, { type: 'shrine' }> {
  const ranged = shooting(u, null) && !u.citadelSwap;
  if (ranged && u.ammo !== undefined) u.ammo = Math.max(0, u.ammo - 1);
  if (ranged && u.arrows !== undefined) u.arrows = Math.max(0, u.arrows - 1);
  return ranged ? { type: 'shrine', by: u.id, ranged } : { type: 'shrine', by: u.id };
}
/** Levels a unit stands above another, for its shot's reach and weight: 공성's tall wall counts as one (it was built for cover, not reach). */
const liftOver = (u: Unit, o: Unit) => { const d = Math.max(0, u.tile.h - o.tile.h); return u.tile.curtain || u.tile.watch ? Math.min(1, d) : d; }; // 망루 too: one level's reach
const bowReach = (u: Unit, o: Unit) => rangeOf(u) * (u.dusty ? BOSS_OWN.sandLord.dustRange : 1) + liftOver(u, o) * BATTLE.heightRange * (has(u, 'farShot') ? 2 : 1) * (u.highShot ? 2 : 1);
const reach = (u: Unit, o: Unit) => (shooting(u, o) ? bowReach(u, o) : UNITS[u.kind].ranged ? MELEE : rangeOf(u));

function inReach(u: Unit, o: Unit, b: Battle) {
  if (shooting(u, o)) return d2(u, o) <= reach(u, o) && sight(b, u, o);
  return d2(u, o) <= reach(u, o) + BATTLE.unitRadius && (u.tile === o.tile || linked(u.tile, o.tile));
}

/** Read-only lookahead for animation; never starts an attack or changes the cooldown. */
export function attackAnticipation(b: Battle, u: Unit, window = .3): boolean | null {
  if (u.cd < 0 || u.cd > window || u.fallen || u.rising > 0 || u.stun > 0 ||
      u.citadelSwap || u.flee || (u.side === 'ally' && u.march && !u.amove) ||
      u.gen || u.band !== undefined || (u.backUntil ?? 0) > b.t) return null;
  const foe = u.foe;
  if (!foe || !alive(foe) || foe.rising > 0 || !inReach(u, foe, b)) return null;
  return shooting(u, foe);
}

/** Any hold put on it by a foe (기절·감속·밀려남) breaks a charge at once: a rider's run-up is lost, a foot charger's first rush is spent. */
function breakCharge(u: Unit) {
  const st = UNITS[u.kind];
  if (u.gen?.charge) { u.gen.charge = null; u.gen.chargeUntil = 0; } // a general's own rush (돌격 기술) too
  if (!st.charge) return;
  if (st.mounted) resetMountedRun(u);
  else { u.charged = true; u.run = 0; u.chargeCalled = false; }
}
function resetMountedRun(u: Unit) {
  if (!UNITS[u.kind].mounted || !UNITS[u.kind].charge) return;
  u.run = 0; u.runHeading = u.runIntent = undefined; u.runAt = u.runTryAt = undefined;
  u.runStep = u.runToward = undefined; u.runDetour = false; u.runStall=0; u.chargeCalled = false;
}
function stallMountedRun(u: Unit,dt:number) {
  u.runStall=(u.runStall??0)+dt;
  if (u.runStall >= BATTLE.chargeGrace - 1e-8) resetMountedRun(u);
}
/** An actual step changes the recent heading rather than keeping the very first
 * heading forever. An abrupt command reversal is never forgiven as a detour. */
export function recordMountedStep(u: Unit,heading:number,intent:number,moved:number,detour:boolean,t:number) {
  const sharp=(a:number,b:number,turn:number)=>Math.cos(a-b)<=Math.cos(turn)+1e-8;
  if ((u.runIntent!==undefined && sharp(intent,u.runIntent,BATTLE.chargeTurn))
    || (u.runHeading!==undefined && sharp(heading,u.runHeading,(detour||u.runDetour)?BATTLE.chargeAvoidTurn:BATTLE.chargeTurn))) resetMountedRun(u);
  u.runHeading=heading; u.runIntent=intent; u.runDetour=detour;
  u.run=(u.run??0)+moved*(u.docFx?.runMul??1); u.runAt=u.runTryAt=t;
}
function forwardCharge(u: Unit, o: Unit) {
  return u.runHeading !== undefined && Math.cos(Math.atan2(o.x - u.x, o.z - u.z) - u.runHeading) > Math.cos(BATTLE.chargeTurn);
}
/** The renderer reads this state, not an independent animation timer. */
export function mountedCharging(u: Unit) {
  return !!(UNITS[u.kind].mounted && UNITS[u.kind].charge && u.chargeCalled && (u.run ?? 0) >= BATTLE.chargeRun
    && !u.fallen && !u.flee && u.stun <= 0 && u.rising <= 0 && u.tile.ramp < 0);
}

/** Flat paths for hostile cavalry manoeuvres. Do not send them off the map,
 * up cliffs or through a knot of soldiers. Normal collision checks still apply. */
/** The field's rim, where the mist begins: a tile with a side open to nothing. A rider kiting round keeps off it. */
function edgeMist(b: Battle, t: Tile) { return DIRS.some((d) => !b.island.tiles.has(key({ q: t.q + d.q, r: t.r + d.r }))); }
function wheelLane(b:Battle,u:Unit,from:{x:number;z:number},to:{x:number;z:number},ignore?:Unit, units=true, offRim=false) {
  const len=d2(from,to), n=Math.max(1,Math.ceil(len/.65));
  for(let i=1;i<=n;i++){
    const x=from.x+(to.x-from.x)*i/n,z=from.z+(to.z-from.z)*i/n,t=tileAt(b,x,z);
    if(!t||t.wall||t.ramp>=0||t.h!==u.tile.h||!clearOfCliffs(b,t,x,z)||(offRim&&i===n&&edgeMist(b,t)))return false; // offRim: nor end at the rim's mist, where it would only stand // nor end out in the rim's mist, where it would only stand
    if(solidsNear(b,x,z).some(s=>Math.hypot(s.x-x,s.z-z)<s.r+BATTLE.unitRadius))return false;
    if(units&&b.units.some(o=>o!==u&&o!==ignore&&alive(o)&&o.rising<=0&&Math.hypot(o.x-x,o.z-z)<BATTLE.unitRadius*2+.08))return false;
  }
  return true;
}
function wheelPoint(b:Battle,u:Unit,o:Unit,pass:boolean) {
  const dx=o.x-u.x,dz=o.z-u.z,heading=Math.atan2(dx,dz);
  const side=u.id%2?1:-1;
  if(pass){
    // Continue past the mark, leaving enough lateral room to go around its
    // body. Check other soldiers: never ghost through a dense infantry line.
    for(const offset of [side*2.1,-side*2.1,side*3.3,-side*3.3]){
      const p={x:o.x+Math.sin(heading)*BATTLE.wheelPass+Math.cos(heading)*offset,z:o.z+Math.cos(heading)*BATTLE.wheelPass-Math.sin(heading)*offset};
      if(wheelLane(b,u,u,p,o))return p;
    }
    return null;
  }
  // Pick a flat staging point beyond the minimum run plus attack reach. A
  // sideways option is allowed, but the route back must also be flat.
  const distance=BATTLE.chargeRun/(u.docFx?.runMul??1)+rangeOf(u)+BATTLE.unitRadius+1.5;
  for(const offRim of [true,false]) for(const turn of [0,side*.5,-side*.5,side*1,-side*1,side*1.55,-side*1.55,side*2.2,-side*2.2]){ // a turn off the rim first, else any
    const a=heading+Math.PI+turn,p={x:o.x+Math.sin(a)*distance,z:o.z+Math.cos(a)*distance};
    if(wheelLane(b,u,u,p,o,true,offRim)&&wheelLane(b,u,p,o,o,false))return p;
  }
  return null;
}
function setEnemyWheel(b:Battle,u:Unit,o:Unit,phase:'pass'|'turn',p:{x:number;z:number}){
  u.wheelPhase=phase;u.wheelX=p.x;u.wheelZ=p.z;u.wheelTarget=o.id;
  u.wheelUntil=b.t+BATTLE.wheelTimeout;u.wheelProgressAt=b.t;u.wheelGap=d2(u,p);
  u.route=null;u.engagedFoe=undefined;u.lostFoe=undefined;resetMountedRun(u);
}
function endEnemyWheel(b:Battle,u:Unit,failed:boolean){
  u.wheelPhase=undefined;u.wheelX=u.wheelZ=u.wheelTarget=u.wheelProgressAt=u.wheelGap=undefined;
  u.wheelUntil=0;u.wheelRetryAt=failed?b.t+BATTLE.wheelRetry:b.t;
  resetMountedRun(u);u.foe=null;u.engagedFoe=undefined;u.lostFoe=undefined;u.think=0;
}
/** Riders that strike and ride off to come round again: lancers, and plain blade riders of the line too. */
export const wheels = (kind: UnitKind) => { const st = UNITS[kind]; return !!st.mounted && (!!st.charge || (st.tier !== undefined && !st.ranged && !st.herald)); };
/** ...and a horse archer once its blade is out: it rides in, cuts and wheels away like a lancer. */
const wheelsNow = (u: Unit) => wheels(u.kind) || (!!UNITS[u.kind].mounted && UNITS[u.kind].quiver !== undefined && !!u.citadelSword);
function beginEnemyWheel(b:Battle,u:Unit,o:Unit,charged:boolean){
  if(!aiSteered(b,u)||u.wheelPhase||(u.wheelRetryAt??0)>b.t||u.tile.ramp>=0||u.stun>0||u.home||((u.leader||u.captain)&&commandEscorts(b,u).length))return;
  const pass=charged?wheelPoint(b,u,o,true):null;
  if(pass){setEnemyWheel(b,u,o,'pass',pass);u.meleeRecoveryUntil=b.t;return;}
  const turn=wheelPoint(b,u,o,false);
  if(turn){setEnemyWheel(b,u,o,'turn',turn);return;}
  u.wheelRetryAt=b.t+BATTLE.wheelRetry; // no clear lane: fight normally rather than freeze
}
function enemyWheel(b:Battle,u:Unit,dt:number):boolean {
  if(!aiSteered(b,u)||!wheelsNow(u)){endEnemyWheel(b,u,true);return false;}
  const o=b.units.find(o=>o.id===u.wheelTarget&&alive(o)&&o.side!==u.side)
    ?? nearestActiveEnemy(b,u);
  if(!o||u.wheelX===undefined||u.wheelZ===undefined||b.t>(u.wheelUntil??0)||u.tile.ramp>=0){endEnemyWheel(b,u,true);return false;}
  const p={x:u.wheelX,z:u.wheelZ},gap=d2(u,p);
  if(gap<.6){
    if(u.wheelPhase==='pass'){
      const turn=wheelPoint(b,u,o,false);
      if(turn){setEnemyWheel(b,u,o,'turn',turn);return true;}
      endEnemyWheel(b,u,true);return false;
    }
    // Choose a fresh nearby target on re-entry; never pursue the previously
    // wounded, withdrawing soldier indefinitely.
    endEnemyWheel(b,u,false);
    u.foe=nearestActiveEnemy(b,u)??null;
    return false;
  }
  if(gap<(u.wheelGap??Infinity)-.12){u.wheelGap=gap;u.wheelProgressAt=b.t;}
  if(b.t-(u.wheelProgressAt??b.t)>=BATTLE.wheelStuck){endEnemyWheel(b,u,true);return false;}
  u.foe=null;moveTo(b,u,p,dt);return true;
}

/** Walk toward a point: straight when the way is open, else tile by tile. */
/** 직선 이동: whether a body can walk the straight line from u to p: every tile it crosses
 *  is open and joined to the one before (no cliff without a ramp, no building), and the body
 *  keeps clear of every cliff face, tree and rock on the way. */
function straightWay(b: Battle, u: Unit, p: { x: number; z: number }) {
  const L = d2(u, p), n = Math.max(1, Math.ceil(L / PATH.probe));
  let prev = u.tile;
  for (let i = 1; i <= n; i++) {
    const x = u.x + (p.x - u.x) * (i / n), z = u.z + (p.z - u.z) * (i / n), t = tileAt(b, x, z);
    if (!t || t.wall) return false;
    if (t !== prev && !linked(prev, t)) return false;
    if (!clearOfCliffs(b, t, x, z)) return false;
    if (solidsNear(b, x, z).some((o) => Math.hypot(o.x - x, o.z - z) < o.r + BATTLE.unitRadius && d2(p, o) > o.r + 0.5)) return false; // a tree or rock across the line
    prev = t;
  }
  return true;
}

/** The way a unit will walk to a point, as the order line shows it: moveTo's own steering played forward on empty ground
 *  (straight at the goal when it can be walked straight, else at the farthest tile of the path in sight, looked at again
 *  every PATH.recheck), so the line drawn is the line walked, bar shoving and stepping round trees. */
/** 공성: the stone stairs down the back of the wall are the Crown's own way up to its posts; the army and the coalition go no
 *  further than the wall's walk till the gate is broken (the way into the yard is through it). */
const barred = (b: Battle, u: Unit) => (b.clash && !b.clash.breached && u.side === 'ally' ? (t: Tile) => !!t.stair : undefined);
export function plannedWay(b: Battle, u: Unit, to: { x: number; z: number }): { x: number; z: number }[] {
  const goal = tileAt(b, to.x, to.z);
  const me = { x: u.x, z: u.z, tile: u.tile } as Unit;
  const out = [{ x: u.x, z: u.z }];
  if (!goal) return [...out, { x: to.x, z: to.z }];
  const path = goal === me.tile || linked(me.tile, goal) ? [] : walk(b.island, me.tile, (t) => t === goal, barred(b, u)) ?? [];
  const dt = 0.05, v = walkSpeed(u) * dt;
  let aim = to;
  for (let t = 0; t < 120 && d2(me, to) > 0.05; t += dt) {
    while (path.length && path[0] === me.tile) path.shift();
    if (Math.round(t / dt) % Math.round(PATH.recheck / dt) === 0) { // look again, as moveTo does
      aim = to;
      if (goal !== me.tile && !linked(me.tile, goal) && path.length && !straightWay(b, me, to)) {
        let far: Tile | undefined;
        for (let i = Math.min(path.length, PATH.look) - 1; !far && i >= 1; i--) if (straightWay(b, me, toWorld(path[i]))) far = path[i];
        far ??= path[0];
        aim = toWorld(far);
        if (far === path[0]) for (let f = 0.1; f < 1; f += 0.1) { // round a cliff corner: via its own tile's centre
          const px = me.x + (aim.x - me.x) * f, pz = me.z + (aim.z - me.z) * f, probe = tileAt(b, px, pz);
          if ((probe !== me.tile && probe !== far) || !clearOfCliffs(b, probe!, px, pz)) { aim = toWorld(me.tile); break; }
        }
      }
      const last = out[out.length - 1];
      if (Math.hypot(me.x - last.x, me.z - last.z) > 0.02) out.push({ x: me.x, z: me.z });
    }
    const d = d2(me, aim);
    if (d < 1e-4) { aim = to; continue; }
    const k = Math.min(1, v / d), nx = me.x + (aim.x - me.x) * k, nz = me.z + (aim.z - me.z) * k, nt = tileAt(b, nx, nz);
    if (!nt) break;
    me.x = nx; me.z = nz; me.tile = nt;
  }
  out.push({ x: to.x, z: to.z });
  // keep only the corners
  return out.filter((p, i) => i === 0 || i === out.length - 1 || (() => {
    const a = out[i - 1], c = out[i + 1], cross = (p.x - a.x) * (c.z - p.z) - (p.z - a.z) * (c.x - p.x);
    return Math.abs(cross) > 0.004;
  })());
}

/** 무빙 샷: the army's mounted archers loose from the saddle without stopping. */
const movingShooter = (u: Unit) => u.side === 'ally' && ((!u.hero && !!UNITS[u.kind].mounted && !!UNITS[u.kind].ranged && UNITS[u.kind].ammo === undefined)
  || u.hk === 'bayar'); // 달리며 쏘기: 바야르 shoots on the move like a horse archer
function ridingShot(b: Battle, u: Unit) {
  if (!movingShooter(u)) return;
  let mark = u.target && alive(u.target) && shooting(u, u.target) && d2(u, u.target) <= bowReach(u, u.target) && sight(b, u, u.target) ? u.target : null;
  if (!mark) for (const o of b.units) {
    if (!alive(o) || o.side === u.side || o.rising > 0 || !shooting(u, o)) continue;
    if (d2(u, o) <= bowReach(u, o) && sight(b, u, o) && (!mark || d2(u, o) < d2(u, mark))) mark = o;
  }
  if (!mark) return;
  const facing = u.facing;
  strike(b, u, mark);
  u.facing = facing; // it keeps riding the way it was going; the bow turns, not the horse
  u.rideMark = mark.id; u.rideMarkAt = b.t; // the view turns its body to the mark it shoots at on the move
}

function moveTo(b: Battle, u: Unit, to: { x: number; z: number }, dt: number) {
  if (kitOf(u).pavise) { // 파비스: a planted board is pulled up and slung on the back before a step is taken
    const far = Math.hypot(to.x - u.x, to.z - u.z) > 0.35;
    if (u.planted) { if (!far) return; u.planted = false; u.stowUntil = b.t + PAVISE.stow; }
    if ((u.stowUntil ?? 0) > b.t) { u.movedAt = b.t; return; } // slinging it: counts as on the move, so it is not planted again before the first step
  }
  // Only voluntary enemy walking is paused; stagger, knockback and allied orders still work.
  if (u.side === 'enemy' && !u.flee && (u.meleeRecoveryUntil ?? 0) > b.t) return;
  // Safety net: trees, cliff margins and crowds can wedge a unit; if it got nowhere, let it slip through for a moment.
  if (!u.prog || b.t - u.prog.t > 1.5) {
    if (u.prog && b.t - u.prog.t < 3 && d2(u, u.prog) < 0.3) u.ghost = 1;
    u.prog = { x: u.x, z: u.z, t: b.t };
  }
  const ghost = (u.ghost ?? 0) > 0;
  const st = UNITS[u.kind], rider = !!(st.mounted && st.charge);
  const intent = Math.atan2(to.x-u.x,to.z-u.z);
  if (rider && d2(u,to) > .01) {
    // A changed order or target sharply behind the horse breaks momentum even
    // if a pathfinder tries to take the first step sideways.
    if (u.runIntent !== undefined && Math.cos(intent-u.runIntent)<=Math.cos(BATTLE.chargeTurn)+1e-8) resetMountedRun(u);
    u.runTryAt=b.t;
    if (u.tile.ramp >= 0) resetMountedRun(u);
  }
  const goal = tileAt(b, to.x, to.z);
  let aim = to, detour = false;
  if (goal && goal !== u.tile && !linked(u.tile, goal)) {
    const k = key(goal);
    const failed = u.route && u.route.goal === k && u.route.from === u.tile && u.route.none !== undefined && b.t < u.route.none; // no way there from here: not searched again every step
    if (failed) return;
    const stale = !u.route || u.route.goal !== k || !u.route.path.length || (u.route.from !== u.tile && !u.route.path.includes(u.tile));
    if (stale) { const path = walk(b.island, u.tile, (t) => t === goal, barred(b, u)); u.route = { goal: k, from: u.tile, path: path ?? [], none: path ? undefined : b.t + 0.75 }; }
    const route = u.route!;
    while (route.path.length && route.path[0] === u.tile) { route.path.shift(); route.from = u.tile; }
    const next = route.path[0];
    if (!next) { if (route.none === undefined) u.route = null; return; } // a failed search is kept a moment
    if (next !== u.tile && !linked(u.tile, next)) { u.route = null; return; } // knocked off the path; re-plan next tick
    // 직선 이동: walk straight at the goal, or at the farthest tile of the path in plain sight,
    // instead of stepping from tile centre to tile centre (a zigzag on the hex grid).
    const sight = route.sight && route.sight.until > b.t && (route.sight.to === null || route.path.includes(route.sight.to)) ? route.sight : null;
    let far: Tile | null | undefined = sight ? sight.to : undefined;
    if (far === undefined) {
      far = straightWay(b, u, to) ? null : undefined;
      for (let i = Math.min(route.path.length, PATH.look) - 1; far === undefined && i >= 1; i--)
        if (straightWay(b, u, toWorld(route.path[i]))) far = route.path[i];
      if (far === undefined) far = next;
      route.sight = { to: far, until: b.t + PATH.recheck };
    }
    if (far === null) aim = to;
    else {
      aim = toWorld(far); detour = true;
      // Heading straight for the next tile would clip a third tile (round a cliff corner): go via our own centre.
      if (far === next) for (let f = 0.1; f < 1; f += 0.1) {
        const px = u.x + (aim.x - u.x) * f, pz = u.z + (aim.z - u.z) * f, probe = tileAt(b, px, pz);
        if ((probe !== u.tile && probe !== next) || !clearOfCliffs(b, probe, px, pz)) { aim = toWorld(u.tile); break; }
      }
    }
  }
  let dx = aim.x - u.x, dz = aim.z - u.z;
  let d = Math.hypot(dx, dz);
  if (d < 0.01) return;
  // Ground conditions affect actual movement, not just the terrain's appearance.
  // Mud is especially punishing for horses; woodland slows every formation slightly.
  const groundPace = u.side === 'ally' && rel(b, 'rope') ? 1 : (u.tile.mud ? (st.mounted ? 0.58 : 0.8) : 1) // 매듭 밧줄: mud, thicket and rock slow none of the army
    * (nearTree(b, u.x, u.z) ? (st.mounted ? 0.78 : 0.92) : 1)
    * (u.tile.rock ? (st.mounted ? 0.84 : 0.93) : 1)
    * (u.tile.stream && !u.tile.bridge ? (st.mounted ? FEATURE.wadeMounted : FEATURE.wade) : 1); // 개울: wading
  const own = walkSpeed(u), stride = Math.min(own, u.pace && (u.march || u.band !== undefined) ? u.pace : Infinity, ranksPace(b, u)); // a band's or a 진형's march goes at its slowest
  let ladderPace = 1;
  if (u.tile.ladder && !u.tile.stair && u.tile.ramp >= 0) {
    const dir = DIRS[u.tile.ramp], dw = toWorld(dir);
    if ((goal?.rampart || goal?.watch || u.route?.path[0]?.rampart || u.route?.path[0]?.watch) && u.scaling !== u.tile) {
      // onto the rungs only at the foot: one who came into the ladder's hex from the side walks round to its foot first,
      // instead of being lifted onto the ladder halfway up
      const l = siegeLadder(b.island, u.tile, true);
      const k = l ? ((u.x - l.foot.x) * (l.head.x - l.foot.x) + (u.z - l.foot.z) * (l.head.z - l.foot.z)) / (l.run * l.run) : 0;
      if (!l || k <= 0.2) u.scaling = u.tile;
      else if (!(u.tile.rampart || u.tile.watch)) {
        const f = { x: l.foot.x - (l.head.x - l.foot.x) / l.run * 0.15, z: l.foot.z - (l.head.z - l.foot.z) / l.run * 0.15 };
        dx = f.x - u.x; dz = f.z - u.z; d = Math.max(0.01, Math.hypot(dx, dz));
      }
    }
    if (u.scaling === u.tile && dx*dw.x+dz*dw.z > 0) ladderPace = CLASH.ladderPace;
  }
  const v = (u.rootUntil ?? 0) > b.t ? 0 : Math.min(d, (has(u, 'block') ? 0.8 : 1) * (u.hMove ?? 1) * ((u.slowUntil ?? 0) > b.t ? HF.kasim.slow : 1) * ((u.killRushUntil ?? 0) > b.t ? KILL_RUSH.move : 1) * relicPace(b, u) * stride * groundPace * ladderPace * (st.mounted && u.tile.ramp >= 0 && !(u.side === 'ally' && rel(b, 'rope')) ? BATTLE.slopeSlow : 1) * dt);
  // a tree in the way: walk around it instead of into it
  for (const o of ghost ? [] : [...solidsNear(b, u.x, u.z), ...solidsNear(b, u.x + (dx / d) * 0.6, u.z + (dz / d) * 0.6)]) {
    const ox = o.x - u.x, oz = o.z - u.z, od = Math.hypot(ox, oz);
    if (od > o.r + BATTLE.unitRadius + 0.15 || ox * dx + oz * dz <= 0 || d < od || d2(aim, o) < o.r + 0.5) continue; // not when it is the goal
    const side = ox * dz - oz * dx > 0 ? 1 : -1; // pass on the side the goal already leans to
    dx = (-oz * side) / od * d; dz = (ox * side) / od * d; detour = true;
    break;
  }
  let step = v;
  if (st.mounted && !ghost && d > BATTLE.horseSettle) {
    // 선회: a horse cannot spin on the spot. It turns along an arc no tighter than its turning circle,
    // and it reins in for a sharp turn, gathering speed again once it is pointed the right way.
    const want = Math.atan2(dx, dz), h = u.facing;
    const diff = Math.atan2(Math.sin(want - h), Math.cos(want - h)), sharpness = Math.min(1, Math.abs(diff) / (Math.PI / 2));
    const mine = u.side === 'ally', H = mine ? BATTLE.horseAlly : null; // the player's riders rein round tighter, so an order to turn does not carry them far forward first
    const minPace = H?.minPace ?? BATTLE.horseMinPace;
    const goal = 1 - (1 - minPace) * sharpness;
    let gait = b.t - (u.movedAt ?? -9) > 0.4 ? minPace : u.gait ?? 1; // from a standstill it starts at a walk
    gait += Math.max(-(H?.brake ?? BATTLE.horseBrake) * dt, Math.min(BATTLE.horseAccel * dt, goal - gait));
    u.gait = gait;
    const turn = Math.max(H?.minTurn ?? BATTLE.horseMinTurn, (own * gait) / (H?.turnRadius ?? BATTLE.horseTurnRadius)) * dt;
    const nh = h + Math.max(-turn, Math.min(turn, diff));
    dx = Math.sin(nh) * d; dz = Math.cos(nh) * d;
    step = v * Math.min(1, gait * own / Math.max(1e-6, stride)); // held back to a march's pace already: the horse's own reining in only bites once it is slower still
  }
  u.facing = Math.atan2(dx, dz);
  const x = u.x, z = u.z, before = u.tile;
  place(b, u, x + (dx / d) * step, z + (dz / d) * step);
  const mx = u.x - x, mz = u.z - z, moved = Math.hypot(mx, mz);
  if (st.mounted && st.charge) {
    // Count only displacement caused by movement, never an attempted step,
    // cliff recovery, knockback, collision separation, or teleport.
    if (before.ramp >= 0 || u.tile.ramp >= 0 || before.h !== u.tile.h || u.flee) resetMountedRun(u);
    else if (moved >= 1e-5) {
      recordMountedStep(u,Math.atan2(mx,mz),intent,moved,detour,b.t);
      u.runStep = {x:mx,z:mz}; u.runToward = {x:to.x,z:to.z};
    }
  } else if (st.charge) u.run = (u.run ?? 0) + v;
  if (moved > 1e-5) u.movedAt = b.t;
  else { // wedged against a cliff corner: step back toward the middle of its tile
    const c = toWorld(u.tile);
    place(b, u, x + (c.x - x) * 0.3, z + (c.z - z) * 0.3);
  }
}

const EDGE = BATTLE.unitRadius + 0.04; // the drawn body, so it never sinks into a cliff face
const CLIFF_PROBES = Array.from({ length: 12 }, (_, a) => ({
  x: Math.cos(a * 0.5236) * EDGE, z: Math.sin(a * 0.5236) * EDGE,
}));
const SAFE_TILE_RADIUS_SQ = (TILE - EDGE - 1e-8) ** 2;

/** 돌담 (0.244): the wall is a thin line through its hexes, not the whole hex; a body may stand inside a wall hex up to the
 *  stones' face (it still belongs to its own tile, so it never crosses). True when (px, pz) keeps clear of tile t's wall line. */
function clearOfLowWall(b: Battle, t: Tile, px: number, pz: number) {
  const c = toWorld(t), runs = DIRS.filter((d) => b.island.tiles.get(key({ q: t.q + d.q, r: t.r + d.r }))?.low);
  const ends = runs.length ? runs.map((d) => toWorld(d)) : [];
  if (runs.length === 1) { const w = toWorld(runs[0]); ends.push({ x: -w.x * 0.475, z: -w.z * 0.475 } as never); } // an end: the stones run on to near the edge
  if (!ends.length) return Math.hypot(px - c.x, pz - c.z) > TILE; // a lone stub: keep off it
  const need = 0.42 + EDGE;
  for (const e of ends) {
    const ex = e.x, ez = e.z, L2 = ex * ex + ez * ez, k = Math.max(0, Math.min(1, ((px - c.x) * ex + (pz - c.z) * ez) / L2));
    if (Math.hypot(px - c.x - ex * k, pz - c.z - ez * k) < need) return false;
  }
  return true;
}
/** Standing at a point on tile t keeps the body off higher ground it cannot climb (no sinking into a cliff wall). */
function clearOfCliffs(b: Battle, t: Tile, px: number, pz: number) {
  // TILE is the hex apothem: all probes are inside t when the entire body is in its inscribed circle.
  const c = toWorld(t), dx = px - c.x, dz = pz - c.z;
  if (dx * dx + dz * dz < SAFE_TILE_RADIUS_SQ) return true;
  for (const probe of CLIFF_PROBES) {
    const o = tileAt(b, px + probe.x, pz + probe.z);
    if (o && o !== t && o.low && o.h <= t.h && dist(o, t) === 1) { if (!clearOfLowWall(b, o, px, pz)) return false; continue; } // 돌담: up to its face
    if (o && o !== t && (o.h > t.h || o.wall) && !linked(t, o)) return false;
  }
  return true;
}

/** The nearest spot on the way to the middle of tile t where a body stands clear of its cliff faces. */
function clearSpot(b: Battle, t: Tile, p: { x: number; z: number }) {
  if (clearOfCliffs(b, t, p.x, p.z)) return p;
  const c = toWorld(t);
  for (let f = 0.1; f < 1; f += 0.1) {
    const q = { x: p.x + (c.x - p.x) * f, z: p.z + (c.z - p.z) * f };
    if (clearOfCliffs(b, t, q.x, q.z)) return q;
  }
  return { x: c.x, z: c.z };
}

/** A body inside a cliff face (set down there, or squeezed in) steps out toward the middle of its tile. */
function unwedge(b: Battle, u: Unit) {
  if (!u.tile) return;
  const q = clearSpot(b, u.tile, u);
  u.x = q.x; u.z = q.z;
}

/** 공성's scaling ladders take one man at a time on their rungs: a climber is held to the ladder's line (eased onto it in
 *  its first steps from the foot, so nobody jumps), and does not climb into the man above him. Off the line a crowd went up
 *  side by side, through one another, and came out at the top among the merlons beside the ladder. */
const LADDER_GAP = 0.75;
/** Whether a man's way goes up the ladder onto what it climbs to (a tower top, a rampart), not past it. */
const climbing = (b: Battle, u: Unit) => {
  const top = (s?: { watch?: boolean; rampart?: boolean } | null) => !!s && (!!s.watch || !!s.rampart);
  return u.route?.path?.length ? u.route.path.some(top) : !!u.post && top(tileAt(b, u.post.x, u.post.z)); // the way it walks now (after a foe, say), else where it was put
};
function onLadder(b: Battle, u: Unit, t: Tile, px: number, pz: number): [number, number] {
  const l = siegeLadder(b.island, t, true); if (!l) return [px, pz];
  const dx = l.head.x - l.foot.x, dz = l.head.z - l.foot.z, rr = l.run * l.run;
  const along = (x: number, z: number) => ((x - l.foot.x) * dx + (z - l.foot.z) * dz) / rr;
  const was = along(u.x, u.z), stride = Math.hypot(px - u.x, pz - u.z) / l.run;
  // up the rungs only for a man whose way goes over the top: one bound past the tower (the field beyond it) climbed back up
  // toward it, and met the men coming down the one ladder, all of them stuck on it for good
  const goesUp = climbing(b, u);
  // one man's width of rungs: a climber meeting a man coming down from the top gives way and goes back down to let him off
  const up = b.island.tiles.get(key({ q: t.q + DIRS[t.ramp].q, r: t.r + DIRS[t.ramp].r }));
  const meets = goesUp && b.units.some((o) => o !== u && alive(o) && o.side === u.side && !climbing(b, o) && (o.tile === up || (o.scaling === t && along(o.x, o.z) > was)));
  if (!goesUp || meets) { // not going up: straight down the rungs to the foot, and free of the ladder's line once there
    if (was <= 0.25) { u.scaling = undefined; return [px, pz]; } // the bottom rungs: off the line, or a step aside drew it back onto it for ever
    const k = Math.max(0, was - stride);
    return [l.foot.x + dx * k, l.foot.z + dz * k];
  }
  const want = along(px, pz);
  let k = want > was ? was + stride : want < was ? was - stride : want; // the whole step up or down the rungs, whichever way the goal lies off the ladder's line
  if (k > was) for (const o of b.units) {
    if (o === u || o.fallen || (o.scaling !== t && !(t.stair && o.tile === t))) continue;
    const ko = along(o.x, o.z);
    if (ko > was && (ko - k) * l.len < LADDER_GAP) k = Math.max(was, Math.min(k, ko - LADDER_GAP / l.len));
  }
  const ease = Math.min(1, Math.max(0, k / 0.2)); // how far onto the line: none at the foot, all of it a fifth of the way up
  const ox = px - (l.foot.x + dx * want), oz = pz - (l.foot.z + dz * want);
  return [l.foot.x + dx * k + ox * (1 - ease), l.foot.z + dz * k + oz * (1 - ease)];
}
/** Move a unit to a point if it may stand there (on the island, not across a cliff); otherwise slide along the edge. */
export function place(b: Battle, u: Unit, x: number, z: number) {
  const ok = (px: number, pz: number) => {
    let t = tileAt(b, px, pz);
    if (t && t.low && t !== u.tile && dist(t, u.tile) === 1 && t.h <= u.tile.h && clearOfLowWall(b, t, px, pz)) t = u.tile; // 돌담 칸 가장자리: 제 칸 소속 그대로 담 앞까지
    if (!t || (t !== u.tile && !linked(u.tile, t))) return null;
    if (t !== u.tile && barred(b, u)?.(t)) return null; // 공성: not down the Crown's stairs into the yard
    if (t !== u.tile && t.watch && b.units.filter((o) => o.tile === t && alive(o) && o.side === u.side).length >= FEATURE.towerCap) return null; // 망루: its top holds so many of one side; the foe still climbs up to fight them (it shut the foe out, and those up there could not be reached)
    return clearOfCliffs(b, t, px, pz) ? t : null;
  };
  // 사다리 위(0.246.9): the step is taken along the rungs first, and only that point decides the tile. A raw step that strayed
  // into the ground beside the ladder let a man halfway up walk off it in mid-air (and drop)
  let rungs = false;
  if (u.scaling === u.tile && u.tile.ladder && !u.tile.stair) {
    const [lx, lz] = onLadder(b, u, u.tile, x, z);
    if (u.scaling === u.tile) { x = lx; z = lz; rungs = true; }
  }
  for (const [px, pz] of rungs ? [[x, z]] : [[x, z], [x, u.z], [u.x, z]]) {
    const t = ok(px, pz);
    if (t) {
      if (t !== u.tile && (u.scaling || t.ladder))
        u.scaling = t.ladder && !t.stair && (u.tile.rampart || u.tile.watch) ? t : undefined;
      const [lx, lz] = !rungs && t === u.tile && (u.scaling === t || t.stair) ? onLadder(b, u, t, px, pz) : [px, pz];
      u.x = lx; u.z = lz; u.tile = t; return;
    }
  }
}

const massOf = (u: Unit) => (u.hk === 'gunter' || u.hk === 'mira' ? 6 : MASS[u.kind] ?? 1);

/** Give a body a shove: speed along (dx, dz), so it slides `dist` (for mass 1) before friction stops it. */
function shove(u: Unit, dx: number, dz: number, dist: number, by?: Unit) {
  if (unpushed(u)) return; // 바위 같은, 고갯길 사냥꾼
  if (by) u.shover = by;
  if (by && by.side !== u.side && dist >= 1) breakCharge(u); // thrown back by a foe's move (not the little give of an ordinary blow): the charge is broken
  const l = Math.hypot(dx, dz) || 1, v = (dist * BATTLE.friction) / massOf(u);
  u.kv = capKv({ x: (u.kv?.x ?? 0) + (dx / l) * v, z: (u.kv?.z ?? 0) + (dz / l) * v });
}

/** No shove faster than BATTLE.maxShove (a slide of at most maxShove / friction). */
function capKv(v: { x: number; z: number }) {
  const s = Math.hypot(v.x, v.z);
  return s > BATTLE.maxShove ? { x: (v.x / s) * BATTLE.maxShove, z: (v.z / s) * BATTLE.maxShove } : v;
}

/** Shoved bodies slide and slow; a cliff or the shore stops them dead. */
/** Off the shore: one of the dead sinks for good (a kill for whoever shoved it); a soldier swims back to camp, out of this fight. */
function overboard(b: Battle, u: Unit, x: number, z: number) {
  u.x = x; u.z = z; u.kv = undefined; u.sea = true; u.route = null;
  b.events.push({ type: 'sea', id: u.id });
  if (u.side === 'enemy') { u.raised = true; hurt(b, u, u.hp, u.shover && alive(u.shover) ? u.shover : u, false, true); return; }
  u.fallen = true;
  fell(b, u, u.shover ?? u);
}

function drift(b: Battle, dt: number) {
  const k = Math.exp(-BATTLE.friction * dt);
  for (const u of b.units) {
    if (u.kv && (u.rootUntil ?? 0) > b.t) u.kv = undefined; // 덫 사슬: chained where it stands, no sliding on
    if (!u.kv || !alive(u)) continue;
    const x = u.x, z = u.z, nx = u.x + u.kv.x * dt, nz = u.z + u.kv.z * dt;
    // shoved hard over a drop: over the edge it goes, and it hurts (a climb up is never made this way)
    const t = tileAt(b, nx, nz);
    if (t && t !== u.tile && t.h < u.tile.h && !t.wall && !linked(u.tile, t) && Math.hypot(u.kv.x, u.kv.z) >= BATTLE.dropSpeed) {
      const levels = u.tile.h - t.h;
      u.x = nx; u.z = nz; u.tile = t; u.route = null;
      u.stun = Math.max(u.stun, BATTLE.dropStun);
      u.kv.x *= 0.4; u.kv.z *= 0.4;
      b.events.push({ type: 'drop', id: u.id, levels });
      hurt(b, u, u.maxHp * BATTLE.dropDmg * levels, u.shover && alive(u.shover) ? u.shover : u, false, true);
      continue;
    }
    // shoved hard off the shore: into the sea
    if (!b.island.continental && !t && Math.hypot(u.kv.x, u.kv.z) >= BATTLE.seaSpeed && !u.gen) { overboard(b, u, nx, nz); continue; }
    place(b, u, nx, nz);
    if (u.x === x) u.kv.x = 0;
    if (u.z === z) u.kv.z = 0;
    u.kv.x *= k; u.kv.z *= k;
    if (Math.hypot(u.kv.x, u.kv.z) < 0.05) u.kv = undefined;
  }
}

/** Units push each other apart, and off trees. A unit busy fighting gives less ground.
 *  Bodies meeting fast (a shove, a rider at the gallop into the other side) knock each other on, by weight. */
export function separate(b: Battle, pace?: Map<Unit, readonly [number, number]>, gridThreshold = 128) {
  const r = BATTLE.unitRadius * 2, rSq = r * r;
  const live = b.units.filter((u) => alive(u) && u.rising <= 0);
  const firm = new Map(live.map((u) => [u, unpushed(u) || (u.rootUntil ?? 0) > b.t ? 0.06 : u.foe && alive(u.foe) && inReach(u, u.foe, b) ? BATTLE.engagedGive : 0.65]));
  // For large armies, index moving bodies by nearby cells. Query the lowest
  // remaining index after each shove, so contact order and same-step chain reactions
  // are identical to the original nested loop. Small fights avoid index overhead.
  const cellSize = r * 2;
  const buckets = live.length >= gridThreshold ? new Map<number, Set<number>>() : null;
  const cells: number[] = [];
  // World coordinates fit in a few dozen cells; a wide numeric stride avoids per-query string allocation.
  const cellKey = (x: number, z: number) => Math.floor(x / cellSize) * 65536 + Math.floor(z / cellSize);
  const updateCell = (i: number) => {
    if (!buckets) return;
    const u = live[i], next = cellKey(u.x, u.z), old = cells[i];
    if (next === old) return;
    if (old !== undefined) { const bucket = buckets.get(old)!; bucket.delete(i); if (!bucket.size) buckets.delete(old); }
    let bucket = buckets.get(next);
    if (!bucket) buckets.set(next, bucket = new Set());
    bucket.add(i); cells[i] = next;
  };
  if (buckets) for (let i = 0; i < live.length; i++) updateCell(i);
  const nextContact = (a: Unit, from: number) => {
    if (!buckets) return from;
    let best = live.length;
    for (let x = Math.floor((a.x - r) / cellSize); x <= Math.floor((a.x + r) / cellSize); x++)
      for (let z = Math.floor((a.z - r) / cellSize); z <= Math.floor((a.z + r) / cellSize); z++) {
        const bucket = buckets.get(x * 65536 + z);
        if (!bucket) continue;
        for (const j of bucket) {
          if (j < from || j >= best) continue;
          const o = live[j], dx = o.x - a.x, dz = o.z - a.z;
          if (dx * dx + dz * dz <= rSq) best = j;
        }
      }
    return best;
  };
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < live.length; i++) { // a second pass for pairs a cliff kept from parting
    const a = live[i];
    for (let j = buckets ? nextContact(a, i + 1) : i + 1; j < live.length; j = buckets ? nextContact(a, j + 1) : j + 1) {
      const o = live[j];
      const dx = o.x - a.x, dz = o.z - a.z;
      // Most pairs are nowhere near each other. Keep the original exact distance for contacts.
      if (dx * dx + dz * dz > rSq) continue;
      const d = Math.hypot(dx, dz);
      if (d >= r) continue;
      const nx = d ? dx / d : 1, nz = d ? dz / d : 0;
      if (pace && !pass) { // a collision: the closing speed along the line between them, own walking counted only against the other side
        const vel = (u: Unit, other: Unit) => (u.side !== other.side ? pace.get(u) ?? [0, 0] : [u.kv?.x ?? 0, u.kv?.z ?? 0]);
        const va = vel(a, o), vo = vel(o, a), close = (va[0] - vo[0]) * nx + (va[1] - vo[1]) * nz;
        if (close > BATTLE.bumpSpeed) {
          const ma = massOf(a), mo = massOf(o), j = (close * (1 + BATTLE.bounce)) / (1 / ma + 1 / mo) / 2;
          a.shover = o; o.shover = a;
          a.kv = capKv({ x: (a.kv?.x ?? 0) - (nx * j) / ma, z: (a.kv?.z ?? 0) - (nz * j) / ma });
          o.kv = capKv({ x: (o.kv?.x ?? 0) + (nx * j) / mo, z: (o.kv?.z ?? 0) + (nz * j) / mo });
        }
      }
      const overlap = r - d, wa = firm.get(a)!, wo = firm.get(o)!, sum = wa + wo;
      const ax = a.x, az = a.z;
      place(b, a, a.x - nx * overlap * (wa / sum), a.z - nz * overlap * (wa / sum));
      const left = overlap - ((ax - a.x) * nx + (az - a.z) * nz); // what a could not give, o gives
      place(b, o, o.x + nx * left, o.z + nz * left);
      if (buckets) { updateCell(i); updateCell(j); }
    }
    for (const c of a.ghost ? [] : solidsNear(b, a.x, a.z)) {
      const dx = a.x - c.x, dz = a.z - c.z, d = Math.hypot(dx, dz);
      const min = c.r + BATTLE.unitRadius;
      if (d < min) place(b, a, c.x + (d ? dx / d : 1) * min, c.z + (d ? dz / d : 0) * min);
    }
    if (buckets) updateCell(i);
  }
}

/** Nudge posts apart so no two bodies are told to stand in the same place (they'd shove each other forever). */
function spreadPosts(b: Battle, members: Unit[], to: Tile) {
  const ok = (p: { x: number; z: number }) => { const t = tileAt(b, p.x, p.z); return !!t && (t === to || linked(t, to) || (dist(t, to) === 2 && t.h === to.h)); };
  const gap = BATTLE.unitRadius * 2 + 0.04, gapSq = gap * gap;
  for (let it = 0; it < 20; it++) {
    let moved = false;
    for (let i = 0; i < members.length; i++)
      for (let j = i + 1; j < members.length; j++) {
        const a = members[i].post!, c = members[j].post!;
        let dx = c.x - a.x, dz = c.z - a.z;
        if (dx * dx + dz * dz > gapSq) continue;
        let d = Math.hypot(dx, dz);
        if (d >= gap) continue;
        if (d < 1e-6) { dx = Math.cos(i + j); dz = Math.sin(i + j); d = 1; }
        const push = (gap - d) / 2, nx = dx / d, nz = dz / d;
        const na = { x: a.x - nx * push, z: a.z - nz * push }, nc = { x: c.x + nx * push, z: c.z + nz * push };
        if (ok(na)) members[i].post = na;
        if (ok(nc)) members[j].post = nc;
        moved = true;
      }
    for (const u of members) { const p = offObstacles(b, u.post!); if (ok(p)) u.post = p; }
    if (!moved) break;
  }
}

/** 망루 정원 (0.246.2): sent up a watchtower whose top is full, the ones past its room stand round its foot instead of pushing at
 *  the ladder for good. Those already up keep their place; the rest go up in the order they were listed (the front first). */
function towerRoom(b: Battle, members: Unit[], w = watchOf(b)) {
  if (!w) return;
  const up = members.filter((u) => u.post && tileAt(b, u.post.x, u.post.z) === w);
  if (!up.length) return;
  const others = b.units.filter((o) => alive(o) && o.tile === w && !members.includes(o)).length;
  const keep = new Set([...up.filter((u) => u.tile === w), ...up.filter((u) => u.tile !== w)].slice(0, Math.max(0, FEATURE.towerCap - others)));
  const left = up.filter((u) => !keep.has(u));
  if (!left.length) return;
  footOf(b, w, left);
}
/** Spots on open ground round a tower's foot, the side nearest the men first, one each. */
function footOf(b: Battle, w: Tile, men: Unit[]) {
  const c = toWorld(w);
  const mx = men.reduce((a, u) => a + u.x, 0) / men.length, mz = men.reduce((a, u) => a + u.z, 0) / men.length;
  const toward = Math.atan2(mz - c.z, mx - c.x);
  const spots: { x: number; z: number }[] = [];
  for (const r of [TILE * 1.25, TILE * 1.8, TILE * 2.4, TILE * 3, TILE * 3.6]) for (let k = 0; k < 14; k++) {
    const a = toward + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 7);
    const p = offObstacles(b, { x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r }), t = tileAt(b, p.x, p.z);
    if (!t || t === w || t.wall || t.watch || t.ladder || t.h !== (w.watchBase ?? t.h)) continue;
    if (spots.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < BATTLE.unitRadius * 2 + 0.1)) continue;
    if (b.units.some((o) => !men.includes(o) && alive(o) && o.side === 'ally' && o.post && Math.hypot(o.post.x - p.x, o.post.z - p.z) < BATTLE.unitRadius * 2 + 0.1)) continue; // another's place
    spots.push(p);
  }
  // no open ground round it (cliffs, the others' places): back off the ladder's foot instead of waiting on its rungs
  const lad = [...b.island.tiles.values()].find((t) => t.ladder && !t.stair && t.ramp >= 0 && t.q + DIRS[t.ramp].q === w.q && t.r + DIRS[t.ramp].r === w.r);
  const l = lad && siegeLadder(b.island, lad, true);
  men.forEach((u, i) => {
    if (spots[i]) { u.post = spots[i]; return; }
    if (!l) return;
    const ux = (l.foot.x - l.head.x) / l.run, uz = (l.foot.z - l.head.z) / l.run, back = 0.5 + (i - spots.length) * 0.45;
    u.post = offObstacles(b, { x: l.foot.x + ux * back, z: l.foot.z + uz * back });
  });
}
/** On the way up a tower that filled meanwhile (others got there first): wait at its foot instead. */
function towerFull(b: Battle, u: Unit) {
  if (u.side !== 'ally' || !u.post) return; // (0.246.9: any order up, not a march's alone: the rest stood on the rungs for good)
  const w = watchOf(b);
  if (!w || u.tile === w || tileAt(b, u.post.x, u.post.z) !== w) return;
  if (b.units.filter((o) => alive(o) && o.tile === w).length < FEATURE.towerCap) return;
  footOf(b, w, [u]);
}

/** A spot to stand on, moved out of any tree it falls inside. */
function offObstacles(b: Battle, p: { x: number; z: number }) {
  const t = tileAt(b, p.x, p.z);
  for (const o of solidsNear(b, p.x, p.z)) {
    const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), min = o.r + BATTLE.unitRadius + 0.05;
    if (d >= min) continue;
    // straight out if that is standable ground, else the nearest way round that is (a tree can back onto a cliff)
    const a0 = d ? Math.atan2(dz, dx) : 0;
    for (let k = 0; k <= 12; k++) {
      const ang = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 12);
      const q = { x: o.x + Math.cos(ang) * min, z: o.z + Math.sin(ang) * min }, qt = tileAt(b, q.x, q.z);
      if (t && qt && (qt === t || linked(t, qt)) && clearOfCliffs(b, qt, q.x, q.z)) { p = q; break; }
    }
  }
  const at = tileAt(b, p.x, p.z);
  return at ? clearSpot(b, at, p) : p; // nor told to stand inside a cliff face
}

/** Solid things a body at this point could bump into: the tree or hut on its tile. Boulders are visual and slow their tile, but do not block movement. */
function solidsNear(b: Battle, x: number, z: number): { x: number; z: number; r: number }[] {
  const t = tileAt(b, x, z);
  const out: { x: number; z: number; r: number }[] = t?.tree ? [{ ...propAt(t), r: BATTLE.treeRadius }] : [];
  // a hut standing near (not only on this tile: one at a tile's edge is bumped into from the next tile too)
  if (b.huts) for (const h of b.huts) if (h.hp > 0 && Math.abs(h.x - x) < 1.6 && Math.abs(h.z - z) < 1.6) out.push({ x: h.x, z: h.z, r: HUTS.radius });
  // 진지 돌파's palisade and stores; 호송's cart, wherever it has rolled
  if (b.props) for (const o of b.props) if (Math.abs(o.x - x) < 1.3 && Math.abs(o.z - z) < 1.3) out.push(o);
  if (b.features) for (const f of b.features) if (Math.abs(f.x - x) < 1.8 && Math.abs(f.z - z) < 1.8) out.push(...f.parts);
  // 호송's cart, and 거점 사수's chapel (its walls stand while it does)
  if (b.shrine && b.shrine.hp > 0 && Math.abs(b.shrine.x - x) < 1.6 && Math.abs(b.shrine.z - z) < 1.6) out.push({ x: b.shrine.x, z: b.shrine.z, r: b.cart ? MODE.cartRadius : GOAL.shrineRadius });
  return out;
}

/** 명중 %: the attacker's 명중률 less the target's 회피 (a rider or charger in full gallop more), never under BATTLE.minHit. */
export function hitChance(b: Battle, u: Unit, o: Unit, shoot: boolean) {
  const st = UNITS[u.kind], ot = UNITS[o.kind];
  let acc = st.acc !== undefined && (shoot || !st.melee) ? st.acc : u.side === 'enemy' && !b.even ? 90 : 95;
  if (shoot && st.trueAim) return acc;
  if (shoot && u.hk === 'bayar' && b.t - (u.movedAt ?? -1) < 0.2) acc += HF.bayar.moveAcc; // 달리며 쏘기
  let eva = (ot.eva ?? 0) + (o.gearEva ?? 0);
  if ((ot.mounted || ot.charge) && b.t - (o.movedAt ?? -1) < 0.2) eva += BATTLE.moveEva;
  if (ot.rage && o.hp < o.maxHp * (o.kind === 'berserker' ? RAGE.berserkerAt : RAGE.at)) eva += RAGE.eva; // 분노
  eva += (o.hEva ?? 0) + (o.hb?.eva ?? 0) + ((o.docSt?.evaUntil ?? 0) > b.t ? o.docFx!.riposteEva! : 0); // 숲의 눈, 모래바람; the hero's own build
  return Math.max(BATTLE.minHit, acc - eva);
}

/** 방어력 of a unit: the dead in armour grow thicker with their tier; a general that threw its shield away has none. */
export function defOf(o: Unit) {
  if (o.gen?.raged) return 0;
  return (UNITS[o.kind].def ?? 0) + (o.planted ? PAVISE.def : 0) + (o.gearDef ?? 0) + (o.star ? MASTERY.def : 0) + (o.hDef ?? 0) + (o.hb?.def ?? 0);
}

const DRAW_BOW_KINDS = new Set<UnitKind>(['banditArcher','hunter','longbow','marksman','swordbow','horseArcher','heroBow','archerSkel','bowSkel','wraithArcher','nomadBow','nomadComposite','nomadEliteBow','nomadHorseBow','nomadEliteHorseBow']);
const BOW_DRAW_SECONDS = .6;
function strike(b: Battle, u: Unit, o: Unit) {
  const want=Math.atan2(o.x-u.x,o.z-u.z);
  // A foot soldier pivots rather than snapping 180 degrees on contact. Mounted
  // charges and moving shots keep their established heading/momentum rules.
  if (!u.gen && !UNITS[u.kind].mounted && !shooting(u,o) && d2(u,o)>.05 && (u.combatTurnTarget || u.hold)) {
    const delta=Math.atan2(Math.sin(want-u.facing),Math.cos(want-u.facing));
    if (u.combatTurnAt!==b.t) {
      const turn=8*Math.min(.1,b.dt || .05);
      u.facing+=Math.max(-turn,Math.min(turn,delta));
      u.combatTurnAt=b.t;
    }
    if (Math.cos(want-u.facing)<.5) return;
  } else u.facing=want;
  if(!shooting(u,o))u.combatTurnTarget=o;
  if (u.citadelSwap) return;
  const isBow = DRAW_BOW_KINDS.has(u.kind) && shooting(u,o);
  if (isBow) {
    // On first contact (or after an interrupted aim) provide time to nock and draw.
    // Continuous shots still use the normal weapon cooldown.
    if (u.bowAimAt === undefined) u.cd = Math.max(u.cd, BOW_DRAW_SECONDS);
    u.bowAimAt = b.t;
  }
  if (u.cd > 0) return;
  if ((b.realm === 'west' || ((b.realm === 'white' || b.realm === 'lion') && !shooting(u,o))) && u.side !== o.side) {
    if (u.side === 'enemy' && u.band !== undefined) breakBand(b, u.band);
    if (o.side === 'enemy' && o.band !== undefined) breakBand(b, o.band);
  }
  if (u.side === 'enemy') u.engagedFoe = o;
  const st = UNITS[u.kind];
  const shoot = shooting(u, o);
  if (u.side === 'enemy' && !shoot && !b.even) u.meleeRecoveryUntil = b.t + BATTLE.meleeRecovery;
  const blow = !shoot && st.melee ? st.melee : st; // a thrower or archer fighting hand to hand
  if (shoot && has(u, 'burst') && fire(b, u, 'burst')) u.burstUntil = b.t + 5;
  u.cd = Math.max(0.25, blow.cooldown * (u.hb?.cooldown ?? 1) * (1 - (u.gearCooldown ?? 0)) - (u.gearCooldownFlat ?? 0)) * (shoot ? 1 - (gearFx(u.equipment).shotCd ?? 0) : (u.sheathUntil ?? 0) > b.t ? 0.75 : 1) * (0.9 + b.rand() * 0.2) * pace(b, u, shoot); // 짧은 합성궁: the bow only
  const special = shoot && u.hShot ? u.hShot : null; // 화염 화살, 방패 쳐내기 뒤의 한 발: loosed with this shot
  if (special) u.hShot = undefined;
  const firstShot = shoot && u.hk === 'rothan' && u.firstShotWave !== b.wave; // 첫 발
  if (firstShot) u.firstShotWave = b.wave;
  const flame = (shoot && fire(b, u, 'fireArrow')) || !!special?.fire || (shoot && b.rand() < (gearFx(u.equipment).fire ?? 0) + (u.side === 'ally' && st.ammo === undefined && relU(b, u, 'pitch') ? 0.1 : 0)); // 불화살촉, 송진 항아리
  const charging = st.charge && !shoot && (st.mounted
    ? (u.run ?? 0) >= BATTLE.chargeRun && forwardCharge(u, o) && u.tile.h === o.tile.h && u.tile.ramp < 0 && o.tile.ramp < 0
    : !u.charged || (!!st.recharge && (u.run ?? 0) >= BATTLE.footChargeRun));
  const mountedImpact = !!(charging && st.mounted);
  if (st.mounted && st.charge) resetMountedRun(u);
  const shotEvent: Extract<BattleEvent, { type: 'shoot' }> | null = shoot ? { type: 'shoot', id: u.id, target: o.id, ...(flame ? { fire: true } : {}) } : null;
  b.events.push(shotEvent ?? { type: 'attack', id: u.id, target: o.id, ...(mountedImpact ? {charge: true} : {}) });
  if (shoot && u.ammo !== undefined) { // 아껴 던지기: now and then a throw costs nothing (the weapon kept back)
    if (u.docFx?.saveThrow && b.rand() < u.docFx.saveThrow) { proc(u, 'sparing'); b.events.push({ type: 'counter', id: u.id, word: '+1' }); }
    else u.ammo = Math.max(0, u.ammo - 1);
    if (u.ammo === 0 && u.side === 'ally' && !u.hero && !u.beltUsed && relU(b, u, 'throwBelt')) { u.beltUsed = true; u.ammo = 2; b.events.push({ type: 'relic', relic: 'throwBelt', id: u.id }); } // 투척병의 허리띠
    if (u.ammo === 0 && u.docFx?.dryRush && u.docSt) { u.docSt.dryUntil = b.t + DOC_RULE.dryFor; u.docSt.dryHit = true; } // 몰아 던지기: thrown dry, it runs in
  }
  if (shoot && u.arrows !== undefined) u.arrows = Math.max(0, u.arrows - 1); // 화살통: one draw, one arrow (a double draw too)
  const thrown = throwing(u, shoot); // 투척: 장비의 공격력도 붙지 않는다
  let dmg = ((thrown ? u.power / (1 + (u.gearDmgPct ?? 0)) * (1 + (u.gearThrowPct ?? 0)) : u.power) * blow.dmg * (u.hb?.dmg ?? 1) + (thrown ? 0 : u.gearDmgFlat ?? 0)) * (1 + liftOver(u, o) * BATTLE.heightDmg * (shoot && u.highShot ? 2 : 1) * (cmd(b, u, 'ground') ? cv(b, COMMAND_FX.ground.mul) : cmd(b, o, 'ground')?.cost ?? 1)) * might(b, u, shoot)
    * (shoot ? 1 : Math.max(BATTLE.uphillMin, 1 - Math.max(0, o.tile.h - u.tile.h) * BATTLE.uphillMelee * (cmd(b, u, 'ground')?.cost ?? 1))); // 오르막 근접: striking up a slope is harder
  if (!shoot && has(u, 'longHaft') && u.lastHit !== o.id) dmg *= 2;
  if (shoot && gearFx(u.equipment).boltDmg) dmg *= 1 + gearFx(u.equipment).boltDmg!; // 공성용 쇠뇌 틀
  if (thrown && u.side === 'ally' && rel(b, 'throwGrip')) dmg *= 1.2; // 무게추 손잡이: the throw alone
  if (u.arrows !== undefined && u.side === 'ally') { // 궁기병의 유물·장비·교리: arrows and the sabre apart
    if (shoot) {
      const moving = !stillFor(b, u, 0.3) ? (rel(b, 'hornRing') ? 0.25 : 0) : 0; // 뿔 깍지
      if (moving) dmg *= 1 + moving;
      if (u.arrows < 3 && relU(b, u, 'lastArrows')) dmg *= 2; // 마지막 화살: the quiver's last three (taken already: 0–2 left)
    } else if (u.citadelSword) dmg *= 1 + (gearFx(u.equipment).sabreDmg ?? 0); // 휘어진 기병도
  }
  u.lastHit = o.id;
  if (u.hk) dmg = heroBlow(b, u, o, shoot, dmg);
  if (special?.mul) dmg *= special.mul;
  if (firstShot) { dmg *= sv(u, HF.rothan.firstMul); b.events.push({ type: 'heroSkill', id: u.id, name: '첫 발', passive: true }); }
  if (shoot && has(u, 'marksman') && b.rand() < 0.2) dmg *= 2;
  if (!thrown && o.hp < o.maxHp * 0.3 && u.side === 'ally' && aura(b, u, 'execute', 5)) dmg *= 1.5; // 마무리 일격: the whole band finishes the wounded
  if (shoot && fire(b, u, 'sniper')) dmg *= 5;
  // Predict a likely final arrow before its visual flight; the actual kill event below is still required to trigger the camera.
  if (shotEvent && !b.goal && o.side === 'enemy' && b.units.filter((x) => alive(x) && x.side === 'enemy').length === 1 && dmg >= o.hp) shotEvent.finisherCandidate = true;
  if (shoot && has(u, 'pavise')) { // 큰 방패: planted behind the shield, it aims true
    if (u.aimX !== undefined && Math.hypot(u.x - u.aimX, u.z - (u.aimZ ?? 0)) < 0.2) dmg *= 1.5;
    u.aimX = u.x; u.aimZ = u.z;
  }

  if (charging) {
    u.run = 0;
    u.chargeCalled = false;
    u.charged = true;
    if ((o.braceReadyAt ?? 0) <= b.t && chargeBraced(b,o,u)) {
      o.braceReadyAt = b.t + BATTLE.braceCooldown;
      if (o.side === 'ally' && relU(b, o, 'whitePikes')) for (const x of b.units) if (x.side === 'ally' && alive(x) && d2(x, o) <= 16) x.pikeUntil = b.t + 5; // 백십자 장창 묶음: those near take heart
      if (o.docFx?.braceStun) proc(o, 'horseBane');
      u.stun = BATTLE.chargeStun + (o.side === 'ally' && aura(b, o, 'spearLine', 6) ? 1 : 0) + (o.docFx?.braceStun ?? 0) + (gearFx(o.equipment).braceStun ?? 0); if (o.side === 'ally' && relU(b, o, 'spearOrder')) o.braceGuardUntil = b.t + 5; // 기사 사냥 장창, 창벽 군령 // 창 대열, 창숲: held a moment longer
      b.events.push({ type: 'counter', id: u.id, word: '저지!' });
      if (o.side === 'ally' && !o.hero) o.stops = (o.stops ?? 0) + 1; // 활약: 돌격 저지
      b.events.push({ type: 'attack', id: o.id, target: u.id, brace: true }); // the spear thrusts into the horse's chest...
      o.facing = Math.atan2(u.x - o.x, u.z - o.z);
      shove(u, u.x - o.x, u.z - o.z, BATTLE.braceShove, o); // ...and the rider is thrown back off it
      hurt(b, u, UNITS[o.kind].dmg * o.power * BATTLE.spearVsChargeMul, o, false);
      if (o.docFx?.braceTwice && alive(u)) hurt(b, u, UNITS[o.kind].dmg * o.power * BATTLE.spearVsChargeMul, o, false); // 대기병창: and once more
      return;
    }
    dmg *= (st.mounted ? BATTLE.chargeHitMul : BATTLE.footChargeHitMul) * (1 + (gearFx(u.equipment).charge ?? 0)); // 돌격 박차
    if (u.docFx?.chargeStun) for (const x of b.units) if (x.side !== u.side && alive(x) && !x.gen && d2(x, o) <= 2.25) x.stun = Math.max(x.stun, u.docFx.chargeStun);
    if (u.side === 'ally' && st.mounted && rel(b, 'lionLance')) o.lanceMarkUntil = b.t + 4; // 사자 문장 마상창: the foot finish what the lance began
    if (u.side === 'ally' && st.mounted && relU(b, u, 'horseshoe')) for (const x of b.units) if (x.side === 'ally' && alive(x) && !UNITS[x.kind].mounted && d2(x, o) <= 16) x.hornUntil = b.t + 4; // 기병대 나팔: the foot run in behind
    if (u.side === 'ally') b.events.push({ type: 'counter', id: o.id, word: '돌격!' });
    if (o.hk === 'oswin') dmg *= 1 - sv(o, HF.oswin.chargeCut); // 방진 교관
    if (o.hk === 'matilda') dmg *= 1 - HF.matilda.chargeCut; // 말뚝 사수
  }
  // the rest is the blow landing: a shot is loosed at a living foe now and only lands when it gets there (the arrow's flight);
  // whatever is done to the target or the shooter meanwhile, a target already down by then is simply missed
  const own = docBlow(b, u, shoot, !!charging), sure = shoot && !!u.docFx?.aimSure && b.t - (u.docSt?.stillT ?? b.t) >= DOC_RULE.aimMax; // 교리: read as the blow is loosed
  dmg *= 1 + Math.min(DOC_RULE.capDmg, own);
  if (shoot && u.docSt) u.docSt.thrown = (u.docSt.thrown ?? 0) + 1;
  const land = () => {
    // Even a missed lance thrust carries the horse onwards. A spear counter above
    // stops it instead. Non-charge melee hits try a safe retreat for another run.
    if (aiSteered(b, u) && wheelsNow(u) && !shoot && !u.gen && !u.flee)
      beginEnemyWheel(b,u,o,mountedImpact);
    if (!firstShot && !special?.fire && !mountedImpact && !sure && b.rand() * 100 >= hitChance(b, u, o, shoot)) { // 기병 돌격: a lance at full gallop is never dodged
      b.events.push({ type: 'miss', id: o.id, by: u.id });
      return;
    }
    if (!shoot && o.hk === 'isabel' && alive(o) && (o.parryUntil ?? 0) <= b.t && b.t >= (o.hReady ?? 0) && o.stun <= 0) { // 응수: the first blow at her wakes it, and is itself turned aside
      o.parryUntil = b.t + sv(o, HF.isabel.parryFor);
      o.hReady = b.t + DEF_OF.isabel.every!;
      b.events.push({ type: 'heroSkill', id: o.id, name: DEF_OF.isabel.trait.name });
    }
    if (!shoot && o.hk === 'hagen' && alive(o) && o.stun <= 0 && attackArc(o, u) === 'front' && b.rand() < sv(o, HF.hagen.parry)) { // 막대술: the staff knocks a blow from the front aside
      b.events.push({ type: 'counter', id: o.id, word: '쳐냄!' });
      return;
    }
    if (!shoot && u.hk === 'hagen' && !o.gen && alive(o)) { shove(o, o.x - u.x, o.z - u.z, HF.hagen.push, u); o.stun = Math.max(o.stun, HF.hagen.stun); } // 막대술: every blow that lands knocks back and stops
    if (!shoot && (o.parryUntil ?? 0) > b.t && alive(o)) { // 응수: turned aside, and answered
      b.events.push({ type: 'counter', id: o.id, word: '응수!' }); // the view plays its own beat and riposte for it, not an ordinary blow
      hurt(b, u, heroBase(o) * HF.isabel.parryMul, o, false);
      return;
    }
    // 돌파 찌르기: everyone in a line in front, not just the one
    if (!shoot && fire(b, u, 'thrust')) {
      const line = foesNear(b, u, rangeOf(u) + 1.6).filter((x) => x === o || Math.cos(Math.atan2(x.x - u.x, x.z - u.z) - u.facing) > 0.85);
      for (const x of line.sort((p, q) => d2(u, p) - d2(u, q)).slice(0, 5)) hurt(b, x, dmg * 2, u, false);
      return;
    }
    // 곡도: a blow on a foe's side or back, while it faces someone else
    if (!shoot && st.flank && attackArc(o,u)!=='front') { dmg *= st.flank; b.events.push({ type: 'counter', id: o.id, word: '측면!' }); }
    // 일제사격: crossbows in a body loose together
    if (shoot && st.drill && b.units.filter((x) => x.side === u.side && alive(x) && UNITS[x.kind].drill && d2(x, u) <= FOE_KIT.drillReach).length >= FOE_KIT.drillCount) dmg *= st.drill;
    // 교리: what it gains on the foe it was aimed at, added to the rest (those beside and behind take the blow without it)
    const onto = dmg * (1 + Math.min(DOC_RULE.capDmg, own + docAt(b, u, o, shoot) + cmdAt(b, u, o, shoot))) / (1 + Math.min(DOC_RULE.capDmg, own));
    if (u.docSt) u.docSt.main = o.id;
    hurt(b, o, onto, u, shoot);
    if (u.docSt) u.docSt.main = u.docSt.finishing = undefined;
    if (mountedImpact && u.docFx?.chain && !alive(o) && alive(u)) { // 연속 돌격: through the fallen and on, still at the gallop
      if (u.wheelPhase) endEnemyWheel(b, u, false);
      u.run = BATTLE.chargeRun; u.runHeading = u.runIntent = u.facing; u.runAt = u.runTryAt = b.t; u.runStall = 0; u.cd = Math.min(u.cd, 0.15);
    }
    if (shoot && st.through) for (let x = behind(b, u, o, THROUGH.reach), left = st.through, seen = new Set([o]); x && left > 0 && !seen.has(x); left--) { seen.add(x); const next = behind(b, u, x, THROUGH.reach); hurt(b, x, dmg * THROUGH.share, u, true); x = next; } // 꿰뚫는 볼트
    if (!shoot && st.killRush && !alive(o)) u.killRushUntil = b.t + st.killRush; // 그림자 걸음
    if (!shoot && st.stunHit && alive(o) && !o.gen) { // 철퇴: the blow staggers
      o.stun = Math.max(o.stun, st.stunHit * (o.hero ? 0.5 : 1));
    }
    if (!shoot && st.slowHit && alive(o) && !o.gen && !o.hero) o.slowUntil = Math.max(o.slowUntil ?? 0, b.t + st.slowHit); // 다리 걸기
    docLeaves(b, u, o, shoot);
    if (!shoot && st.skirt && aiSteered(b, u) && b.rand() < 0.4) { u.backUntil = b.t + FOE_KIT.skirtTime; u.backFrom = { x: o.x, z: o.z }; } // 치고 빠지기
    if (u.cleave && !shoot) { // 휩쓸기: the swing carries on into whoever is packed beside the target, in front of the swinger
      const hit = b.units.filter((x) => x !== o && alive(x) && x.side === o.side && d2(x, o) <= TACTICS.cleaveReach && Math.cos(Math.atan2(x.x - u.x, x.z - u.z) - u.facing) > 0.2).slice(0, u.gearCleave ? EQUIP_CLEAVE.max : TACTICS.cleaveMax);
      if (hit.length) { b.events.push({ type: 'counter', id: u.id, word: '휩쓸기!' }); for (const x of hit) hurt(b, x, dmg * (u.gearCleave ? EQUIP_CLEAVE.dmg : TACTICS.cleaveDmg), u, false); }
    }
    if (shoot && st.ammo !== undefined && alive(o) && !o.gen) o.stun = Math.max(o.stun, (st.throwStun ?? BATTLE.throwStun) * (gearFx(u.equipment).throwStun ?? 1)); // 미늘 투창촉
    if (!shoot && alive(o) && !o.gen && UNITS[o.kind].mounted && gearFx(u.equipment).horseStun) o.stun = Math.max(o.stun, gearFx(u.equipment).horseStun!); // 갈고리 창
    u.bare = false;
    if (shoot && gearFx(u.equipment).bolt) { const x = behind(b, u, o, 3); if (x) hurt(b, x, dmg * gearFx(u.equipment).bolt!, u, true); } // 꿰뚫는 볼트
    if (flame) for (const x of [o, ...b.units.filter((x) => x !== o && alive(x) && x.side === o.side && x.rising <= 0 && d2(x, o) <= (special?.fire ? 1.8 : 1)).sort((p, q) => d2(o, p) - d2(o, q)).slice(0, special?.fire ?? Infinity)]) if (alive(x)) x.burn = { until: b.t + burnFor(b), dps: 4 * u.power, by: u, tick: b.t + 0.5, spread: !special?.fire };
    if (shoot && !throwing(u, shoot) && u.side === 'ally' && rel(b, 'goldQuiver') && alive(o) && b.rand() < 0.25) { // 궁수대장의 화살통: two on the string
      b.events.push({ type: 'shoot', id: u.id, target: o.id }, { type: 'relic', relic: 'goldQuiver', id: u.id });
      hurt(b, o, dmg, u, true);
    }
    if (u.docFx) { // 교리: 속사's second arrow, the shaft and the spear that go on through
      const f = u.docFx;
      if (shoot && f.extraShot && alive(o) && b.rand() < f.extraShot) { proc(u, 'rapidShot'); b.events.push({ type: 'shoot', id: u.id, target: o.id }); hurt(b, o, dmg, u, true); }
      if (shoot && f.shotThrough) { const x = behind(b, u, o, 3); if (x) { proc(u, XBOWS.has(u.kind) ? 'piercingBolt' : 'strongBow'); hurt(b, x, dmg * f.shotThrough * (UNITS[u.kind].mounted ? DOC_RULE.throughRider : 1), u, true); } }
      if (!shoot && f.spearPierce) { const hit = new Set([o]); for (let x = behind(b, u, o, 1.2); x && !hit.has(x) && hit.size <= (f.spearDeep ? 2 : 1); x = behind(b, u, x, 1.2)) { proc(u, 'pikeThrough'); hit.add(x); hurt(b, x, dmg * f.spearPierce, u, false); } }
    }
    if (shoot && u.side === 'ally' && XBOWS.has(u.kind) && rel(b, 'ballista')) { // 성벽 쇠뇌 부품: the bolt goes on through the whole line
      const hit = new Set([o]);
      for (let x = behind(b, u, o, 3); x && !hit.has(x); x = behind(b, u, x, 3)) { hit.add(x); hurt(b, x, dmg * 0.7, u, true); }
      if (hit.size > 1) b.events.push({ type: 'relic', relic: 'ballista', id: u.id });
    }
    const twin = (thrown && gearFx(u.equipment).doubleThrow && b.rand() < gearFx(u.equipment).doubleThrow! ? 1 : 0); // + 쌍날 투척도끼
    for (let v = 1; shoot && v < (st.volley ?? 1) + twin && alive(o); v++) { // a second arrow on the same string, two javelins in one throw
      b.events.push({ type: 'shoot', id: u.id, target: o.id });
      hurt(b, o, dmg, u, true);
    }
    if (shoot && fire(b, u, 'pierceBolt')) { const x = behind(b, u, o, 3); if (x) hurt(b, x, dmg, u, true); }
    // 꿰뚫는 볼트: the hero's crossbowmen drive their bolts on through, a little spent
    if (shoot && !u.hero && u.side === 'ally' && XBOWS.has(u.kind) && aura(b, u, 'pierceBolt', 6)) { const x = behind(b, u, o, 3); if (x) hurt(b, x, dmg * 0.6, u, true); }
    if (!shoot && has(u, 'skewer')) { const x = behind(b, u, o, 1); if (x) hurt(b, x, dmg * 0.6, u, false); }
    // 일제 사격 지휘: the shooters around loose one more each at the same mark
    if (shoot && alive(o) && fire(b, u, 'volley'))
      for (const x of b.units) {
        if (x === u || !alive(x) || x.side !== u.side || !ledBy(u, x) || !shooting(x, o) || d2(x, u) > 6 || d2(x, o) > bowReach(x, o) || !sight(b, x, o)) continue;
        b.events.push({ type: 'shoot', id: x.id, target: o.id });
        hurt(b, o, UNITS[x.kind].dmg * x.power, x, true);
      }
    // a great swing carries on into whoever else stands in front, within reach
    let caught = 1;
    const sweep = 1 + (u.docFx?.sweep ?? 0); // 휩쓸기: a wider swing
    for (let n = shoot ? 0 : (st.cleave ?? 0) + (u.docFx?.cleaveAdd ?? 0) + (has(u, 'wideSweep') ? 2 : 0), i = 0; n > 0 && i < b.units.length; i++) {
      const x = b.units[i];
      if (x === o || !alive(x) || x.side === u.side || x.rising > 0 || d2(u, x) > ((st.origin === 'citadel' ? MELEE : st.range) + BATTLE.unitRadius * 2) * sweep) continue;
      if (Math.cos(Math.atan2(x.x - u.x, x.z - u.z) - u.facing) < 0.3) continue;
      hurt(b, x, dmg * 0.6 * (u.docFx?.sideCut ?? 1), u, false);
      n--; caught++;
    }
    if (!shoot && u.docFx?.sweep && caught > 1) proc(u, 'wideSwing');
    if (!shoot && u.docFx?.cleaveReset && caught >= u.docFx.cleaveReset && alive(u)) { // 휩쓸기: three at once, and the next swing at once
      u.cd = Math.min(u.cd, 0.15);
      b.events.push({ type: 'counter', id: u.id, word: '연속 베기!' });
    }
  };
  if (shoot) (b.flying ??= []).push({ at: b.t + flightTime(u, o), run: () => { if (alive(o)) land(); } });
  else land();
}

/** How much faster than its kind's pace it strikes now (multiplier on the cooldown). */
function pace(b: Battle, u: Unit, shoot: boolean) {
  let m = 1;
  if (shoot && has(u, 'rapid')) m *= 0.67;
  if (!shoot && has(u, 'wideSweep')) m *= 1.15; // a wider swing takes longer
  if (u.side === 'ally' && XBOWS.has(u.kind) && aura(b, u, 'quickLoad', 6)) m *= 0.8;
  const thrown = throwing(u, shoot); // 투척: 장수 기술(집결·전투 함성)은 받지 않는다
  if (!thrown && (u.rallyUntil ?? 0) > b.t) m /= 1.3;
  if (u.gen?.raged) m *= GENERAL.ragePace; // two hands on the axe
  if (UNITS[u.kind].rage && u.hp < u.maxHp * (u.kind === 'berserker' ? RAGE.berserkerAt : RAGE.at)) m *= u.kind === 'berserker' ? RAGE.berserkerPace : RAGE.pace; // 분노 (광전사: sooner and harder)
  if ((u.side === 'ally' || b.realm !== 'dead') && !UNITS[u.kind].herald && b.units.some((h) => h.side === u.side && UNITS[h.kind].herald && alive(h) && !h.flee && h.rising <= 0 && d2(h, u) <= RAID.hornReach)) m *= RAID.hornPace; // 뿔나팔 (a captured herald sounds for the army)
  if (!shoot && (u.killRushUntil ?? 0) > b.t) m *= KILL_RUSH.pace; // 그림자 걸음
  if (shoot && (u.burstUntil ?? 0) > b.t) m /= 3;
  m *= u.hPace ?? 1; // 투기장 출신, 파비스
  if (u.side === 'ally' && XBOWS.has(u.kind) && aura(b, u, 'xbowDrill', 6)) m *= 0.85;
  if (shoot && u.side === 'ally' && rel(b, 'arrows') && !throwing(u, shoot)) m *= 0.9; // 화살 다발: 원거리만, 투척은 아님
  if (u.side === 'ally' && XBOWS.has(u.kind) && rel(b, 'crank')) m *= 0.85;
  if (shoot && u.docFx) m *= (1 + (u.docFx.shotCd ?? 0)) * (u.docFx.opening && (u.docSt?.thrown ?? 0) < u.docFx.opening.n ? 1 - u.docFx.opening.cd : 1); // 교리
  return m;
}

/** A thrower's throw: javelins, axes, sling stones. */
const throwing = (u: Unit, shoot: boolean) => shoot && UNITS[u.kind].ammo !== undefined;
/** Damage multiplier from its own skills and the heroes around it. */
function might(b: Battle, u: Unit, shoot: boolean) {
  let m = 1;
  if (shoot && has(u, 'rapid')) m *= 0.9;
  if (has(u, 'unyielding')) m *= 1 + 1.2 * (1 - u.hp / u.maxHp);
  if ((u.frenzyUntil ?? 0) > b.t) m *= BOSS_OWN.jarl.frenzyDmg; // 광전사 고함
  if (u.side !== 'ally') return m;
  if (throwing(u, shoot)) return m; // 투척병은 근접 병종: 투척 피해는 자기 능력치와 투척 피해 옵션만 받는다 (근접·원거리·공격력 보정 없음)
  if (rel(b, 'bloodFlag')) m *= 1 + 0.1 * Math.min(5, b.fury);
  if (u.side === 'ally' && !shoot && rel(b, 'whetstone')) m *= 1.08; // 숫돌: every blow struck hand to hand, a shooter's in close too
  if (u.side === 'ally' && UNITS[u.kind].antiCharge) m *= (rel(b, 'spearhead') ? 1.12 : 1) * (rel(b, 'coastFlag') ? 1.2 : 1);
  if (UNITS[u.kind].antiCharge) m *= 1 + perHead(b, aura(b, u, 'spearWall', 4), SPEARS, 0.15);
  if (XBOWS.has(u.kind)) m *= 1 + perHead(b, aura(b, u, 'xbowDrill', 6), (k) => XBOWS.has(k), 0.08);
  return m;
}

// ---------- the general ----------
const BOSSES = new Set<UnitKind>(['general', ...ISLE_BOSSES, ...(Object.keys(BOSS_KITS) as UnitKind[])]);
const genEvent = (b: Battle, u: Unit, move: GeneralMove) => { b.events.push({ type: 'boss', id: u.id, move, facing: u.facing }); };
const spearman = (b: Battle, x: Unit) => UNITS[x.kind].antiCharge || !!x.braced || (x.hBraceUntil ?? 0) > b.t || (x.side === 'ally' && !UNITS[x.kind].ranged && aura(b, x, 'spearLine', 6));

/** 분노한 보스: each move's next time comes ASC.bossHaste sooner; the wind-ups (…Until) keep their length. */
function hasten(b: Battle, g: General, dt: number) {
  const k = dt * ASC.bossHaste / (1 - ASC.bossHaste);
  for (const f of ['sweepAt', 'chargeAt', 'hornAt', 'cryAt', 'throwAt', 'wallAt', 'ambushAt'] as const) { const v = g[f]; if (v !== undefined && Number.isFinite(v) && v > b.t) g[f] = v - k; }
  if (g.at) for (const key in g.at) if (Number.isFinite(g.at[key]) && g.at[key] > b.t) g.at[key] -= k;
}
/** The general's own moves, before its ordinary fighting. True while a move holds it (it does nothing else). */
function general(b: Battle, u: Unit, dt: number): boolean {
  const g = u.gen!, G = GENERAL, J = !!BOSS_KITS[u.kind], K = bossKit(u.kind), st = UNITS[u.kind];
  if (asc(b.level, 8)) hasten(b, g, dt); // 분노한 보스
  if (isIsleBoss(u.kind)) return islandGeneral(b, u, g);
  if (J) {
    // 증원 선단: a boat lands its crew each time the jarl's health passes a mark
    if (g.ships! < K.shipsAt.length && u.hp < u.maxHp * K.shipsAt[g.ships!]) { g.ships!++; horn(b, u, true); }
    if (bossOwn(b, u, dt)) return true; // 보스 고유 패턴
    const uses = ownOf(u)?.uses ?? ['rush', 'throw', 'cry', 'wall'];
    // 함성: its men close by fight harder and stop running
    if (uses.includes('cry') && b.t >= g.cryAt! && foesNear(b, u, 6).length) {
      g.cryAt = b.t + K.cryEvery;
      genEvent(b, u, 'cry');
      for (const x of b.units) if (x.side === u.side && alive(x) && x !== u && d2(x, u) <= K.cryReach) { x.rallyUntil = b.t + K.cryTime; if (x.flee) { x.flee = false; } }
    }
    // 방패벽 호령: hurt past half, it has the shields raised all round it; arrows glance off them for a while
    if (uses.includes('wall') && g.wallAt === Infinity && u.hp < u.maxHp * K.wallAt) g.wallAt = b.t;
    if (uses.includes('wall') && b.t >= g.wallAt!) {
      g.wallAt = b.t + K.wallEvery;
      genEvent(b, u, 'shieldwall');
      for (const x of b.units) if (x.side === u.side && alive(x) && d2(x, u) <= K.wallReach) x.wallUntil = b.t + K.wallTime;
    }
    // 도끼 투척: a throwing axe marked on the ground where a man stood; it lands a moment later on whoever is still there
    if (g.throwUntil) {
      if (b.t < g.throwUntil) return true;
      const at = g.throwSpot!;
      g.throwUntil = 0;
      b.events.push({ type: 'boss', id: u.id, move: 'axe', x: at.x, z: at.z });
      for (const x of b.units) if (alive(x) && x.side !== u.side && x.rising <= 0 && d2(x, at) <= K.throwRadius) { hurt(b, x, st.dmg * u.power * K.throwDmg, u, true); if (alive(x) && !x.gen) x.stun = Math.max(x.stun, K.throwStun); }
      return true;
    }
    if (uses.includes('throw') && b.t >= g.throwAt! && !g.charge) {
      g.throwAt = b.t + 2;
      let mark: Unit | null = null;
      for (const o of b.units) {
        if (!alive(o) || o.side === u.side || o.rising > 0) continue;
        const d = d2(u, o);
        if (d < K.throwFrom || d > K.throwRange) continue;
        if (!mark || Number(!!UNITS[o.kind].ranged) > Number(!!UNITS[mark.kind].ranged) || (!!UNITS[o.kind].ranged === !!UNITS[mark.kind].ranged && d < d2(u, mark))) mark = o; // a shooter first
      }
      if (mark) {
        g.throwAt = b.t + K.throwEvery;
        g.throwUntil = b.t + K.throwWind;
        g.throwSpot = { x: mark.x, z: mark.z };
        u.facing = Math.atan2(mark.x - u.x, mark.z - u.z);
        b.events.push({ type: 'boss', id: u.id, move: 'throw', facing: u.facing, x: mark.x, z: mark.z });
        return true;
      }
    }
  } else {
    if (!g.raged && u.hp < u.maxHp * G.rageAt) { g.raged = true; g.hornAt = b.t + G.hornFirst; genEvent(b, u, 'rage'); }
    if (g.raged && g.horns < G.horns && b.t >= g.hornAt) { g.horns++; g.hornAt = b.t + G.hornEvery; horn(b, u); }
  }
  // 휩쓸기: the axe goes up, then comes round
  if (g.windUntil) {
    u.facing = g.windFacing;
    if (b.t < g.windUntil) return true;
    g.windUntil = 0;
    sweep(b, u);
    return true;
  }
  // 돌격: rams its mark, unless it runs onto a spear first
  if (g.charge) {
    const o = g.charge;
    if (!alive(o) || b.t > g.chargeUntil) { g.charge = null; return false; }
    const spear = b.units.find((x) => alive(x) && x.side !== u.side && x.rising <= 0 && spearman(b, x) && d2(u, x) <= 1.1);
    if (spear) {
      g.charge = null;
      u.stun = BATTLE.chargeStun * 1.3;
      hurt(b, u, UNITS[spear.kind].dmg * spear.power * BATTLE.spearVsChargeMul, spear, false);
      genEvent(b, u, 'stopped');
      return true;
    }
    if (d2(u, o) <= MELEE + BATTLE.unitRadius) {
      g.charge = null;
      u.cd = st.cooldown;
      u.facing = Math.atan2(o.x - u.x, o.z - u.z);
      b.events.push({ type: 'attack', id: u.id, target: o.id });
      hurt(b, o, st.dmg * u.power * (J ? K.rushDmg : G.chargeDmg), u, false);
      // 방패 돌진: the shield bowls over whoever stands by the one it hit
      if (J) for (const x of foesNear(b, o, K.rushSplash)) if (!x.hero || x === o) x.stun = Math.max(x.stun, K.rushStun);
      return true;
    }
    moveTo(b, u, o, dt * (J ? K.rushSpeed : G.chargeSpeed));
    return true;
  }
  const near = foesNear(b, u, G.sweepRadius + BATTLE.unitRadius);
  if (!J && b.t >= g.sweepAt && near.length) { // 휩쓸기 is the general's; the jarl throws instead
    // face the thick of them
    const cx = near.reduce((a, o) => a + o.x, 0) / near.length, cz = near.reduce((a, o) => a + o.z, 0) / near.length;
    g.windFacing = u.facing = Math.atan2(cx - u.x, cz - u.z);
    g.windUntil = b.t + G.windup;
    g.sweepAt = b.t + G.windup + (g.raged ? G.sweepEveryRaged : G.sweepEvery);
    genEvent(b, u, 'windup');
    return true;
  }
  if (b.t >= g.chargeAt && (!J || (ownOf(u)?.uses ?? ['rush']).includes('rush') || g.phase2)) {
    g.chargeAt = b.t + 2; // nobody to charge: look again shortly
    let mark: Unit | null = null;
    for (const o of b.units) {
      if (!alive(o) || o.side === u.side || o.rising > 0 || (!J && !shooting(o, null))) continue;
      const d = d2(u, o);
      // the general hunts the farthest shooter; the jarl rams the nearest man out of reach of its axe
      if (J ? d >= K.rushFrom && d <= K.rushRange && (!mark || d < d2(u, mark)) : d >= G.chargeFrom && d <= G.chargeRange && (!mark || d > d2(u, mark))) mark = o;
    }
    if (mark) {
      g.charge = mark;
      g.chargeUntil = b.t + G.chargeTime;
      g.chargeAt = b.t + (J ? K.rushEvery : G.chargeEvery);
      u.facing = Math.atan2(mark.x - u.x, mark.z - u.z);
      genEvent(b, u, 'charge');
      // 근위 돌진: its close guard runs in with it, so the charge breaks a hole in the line and is not a lone man to be swarmed
      const guard = b.units.filter((x) => x !== u && alive(x) && x.side === u.side && !x.gen && x.rising <= 0 && !UNITS[x.kind].ranged && d2(x, u) <= GENERAL.escortReach)
        .sort((p, q) => d2(p, u) - d2(q, u)).slice(0, GENERAL.escort);
      for (const x of guard) { x.rushWith = { foe: mark, until: b.t + G.chargeTime + 1.5 }; x.foe = mark; }
      return true;
    }
  }
  return false;
}

// ---------- 보스 고유 패턴 ----------
type Own = (typeof BOSS_OWN)[keyof typeof BOSS_OWN];
const ownOf = (u: Unit): Own | undefined => (BOSS_OWN as Record<string, Own>)[u.kind];
/** Whether a move's time has come (its first time `first` seconds after it is first asked). */
const due = (b: Battle, g: General, key: string, first: number) => { g.at ??= {}; g.at[key] ??= b.t + first; return b.t >= g.at[key]; };
const again = (b: Battle, g: General, key: string, s: number) => { g.at![key] = b.t + s; };
const byId = (b: Battle, id: number) => b.units.find((x) => x.id === id);
const pose = (b: Battle, g: General, p: General['pose'], s: number) => { g.pose = p; g.poseFrom = b.t; g.poseUntil = b.t + s; };
/** A rider run through a line: whoever it passes is struck and thrown down once; a set spear stops it dead. Null: stopped. */
function rideThrough(b: Battle, u: Unit, hit: Set<number>, dmg: number, stun: number, reach: number): boolean {
  const spear = b.units.find((x) => alive(x) && x.side !== u.side && x.rising <= 0 && spearman(b, x) && d2(u, x) <= 1.1 && !hit.has(x.id));
  if (spear) {
    u.stun = BATTLE.chargeStun * 1.3;
    hurt(b, u, UNITS[spear.kind].dmg * spear.power * BATTLE.spearVsChargeMul * (u.gen ? 0.5 : 1), spear, false); // a boss is stopped and thrown down, but not half killed by it
    genEvent(b, u, 'stopped');
    return false;
  }
  for (const o of foesNear(b, u, reach)) {
    if (hit.has(o.id)) continue;
    hit.add(o.id);
    b.events.push({ type: 'attack', id: u.id, target: o.id, charge: true });
    hurt(b, o, UNITS[u.kind].dmg * u.power * dmg, u, false);
    if (alive(o) && !o.gen) o.stun = Math.max(o.stun, stun);
  }
  return true;
}
/** The foe with the most of its fellows about it, between `from` and `to` away. */
function thickest(b: Battle, u: Unit, from: number, to: number) {
  let best: Unit | null = null, score = -1;
  for (const o of b.units) {
    if (!alive(o) || o.side === u.side || o.rising > 0) continue;
    const d = d2(u, o);
    if (d < from || d > to) continue;
    const n = b.units.filter((x) => alive(x) && x.side === o.side && d2(x, o) <= 2.2).length;
    if (n > score) { score = n; best = o; }
  }
  return best;
}
/** A point `len` on from `a` through `c`, pulled back to the last walkable spot on the way. */
function rideEnd(b: Battle, a: { x: number; z: number }, c: { x: number; z: number }, over: number) {
  const dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz) || 1, len = d + over;
  let x = a.x, z = a.z, last = tileAt(b, a.x, a.z);
  for (let s = 0.5; s <= len; s += 0.5) { // stops short of water, walls and a cliff it cannot ride down or up
    const t = tileAt(b, a.x + (dx / d) * s, a.z + (dz / d) * s);
    if (!t || t.wall || (last && t !== last && !linked(last, t))) break;
    last = t; x = a.x + (dx / d) * s; z = a.z + (dz / d) * s;
  }
  return { x, z };
}
const walkable = (b: Battle, x: number, z: number) => { const t = tileAt(b, x, z); return !!t && !t.wall; };
/** A summoned man of the boss's host, at a tier a step under its own. */
function bossMan(b: Battle, u: Unit, named: UnitKind, x: number, z: number) {
  const kind = foeAt(named, GENERAL.hornTier, b.rand);
  const n = addUnitAt(b, u.side, kind, x, z, foePower(kind, GENERAL.hornTier) * FOES.might);
  n.tier = GENERAL.hornTier; n.summoned = true; n.facing = u.facing;
  b.events.push({ type: 'rise', id: n.id });
  return n;
}

/** The two island captains use ordinary melee between their own telegraphed moves.
 * Lock the heading at wind-up. Resolve against current positions, never the old target. */
function islandGeneral(b: Battle, u: Unit, g: General): boolean {
  const crow = u.kind === 'varkan', M = ISLE_MOVES, move = g.islandMove;
  if (move) {
    if (move.kind !== 'barrage') u.facing = move.facing;
    if (b.t < move.at) return true;
    g.islandMove = undefined;
    if (move.kind === 'barrage') {
      const p = move.spots.shift()!;
      b.events.push({ type: 'boss', id: u.id, move: 'shellHit', ...p });
      for (const o of b.units)
        if (alive(o) && o.side !== u.side && o.rising <= 0 && d2(o, p) <= M.barrage.radius) hurt(b, o, M.barrage.damage * u.power, u, true);
      if (move.spots.length) {
        move.at += M.barrage.gap;
        g.islandMove = move;
      }
    } else if (move.kind === 'bolt' || move.kind === 'hook') {
      const shot = move.kind === 'bolt', p = M[move.kind];
      const dx = Math.sin(move.facing), dz = Math.cos(move.facing);
      const along = (o: Unit) => (o.x-u.x)*dx + (o.z-u.z)*dz;
      const hit = foesNear(b, u, p.reach + p.width)
        .filter(o => along(o) > 0 && along(o) <= p.reach && Math.abs((o.x-u.x)*dz - (o.z-u.z)*dx) <= p.width && sight(b,u,o))
        .sort((a,c) => along(a)-along(c))[0];
      const len = hit ? along(hit) : p.reach;
      b.events.push({ type: 'boss', id: u.id, move: shot ? 'boltFire' : 'grapple', facing: move.facing,
        x: hit?.x ?? u.x + dx*len, z: hit?.z ?? u.z + dz*len, len, target: hit?.id });
      if (hit) {
        hurt(b, hit, p.damage * u.power, u, shot);
        if (!shot && alive(hit) && !hit.gen && len > 1) {
          // Use normal displacement so a hook can't teleport a soldier through a wall.
          shove(hit, u.x-hit.x, u.z-hit.z, Math.min(len-1, M.hook.pull), u);
          hit.stun = Math.max(hit.stun, .45);
          g.sweepAt = b.t + .5;
        }
      }
    } else {
      const spin = move.kind === 'whirl', p = M[move.kind];
      genEvent(b, u, spin ? 'whirlHit' : 'bladeHit');
      for (const o of foesNear(b, u, p.reach)) {
        if (!spin && Math.cos(Math.atan2(o.x-u.x, o.z-u.z) - move.facing) < M.blades.arc) continue;
        if (sight(b,u,o)) hurt(b, o, p.damage * u.power, u, false);
      }
      if (!spin && !move.second) g.islandMove = { ...move, at: b.t + M.blades.gap, second: true };
      if (spin) {
        pose(b,g,'spin',.5);
        g.islandRest = b.t + M.whirl.recovery;
      }
    }
    u.cd = Math.max(u.cd, .5);
    return true;
  }
  if (b.t < (g.islandRest ?? 0)) return true;
  const foes = foesNear(b,u,M.barrage.reach).sort((a,c) => d2(u,a)-d2(u,c));
  if (!foes.length) return false;
  if (!g.phase2 && u.hp <= u.maxHp * .5) {
    g.phase2 = true;
    if (crow) {
      genEvent(b,u,'ravens');
      for (const side of [-1,1]) {
        const a = u.facing + side * Math.PI / 2;
        const p = rideEnd(b,u,{ x: u.x + 2*Math.sin(a), z: u.z + 2*Math.cos(a) },0);
        const man = addUnitAt(b,u.side,'banditAssassin',p.x,p.z,1);
        man.summoned = true; man.tier = UNITS[man.kind].tier!; man.facing = u.facing;
        man.rising = .8; man.walkIn = { x:u.x, z:u.z, t:man.rising };
        b.events.push({ type:'rise', id: man.id });
        b.events.push({ type:'boss', id:u.id, move:'ambush', x:p.x, z:p.z });
      }
      g.islandRest = b.t + .8;
    } else {
      const p = M.barrage, center = thickest(b,u,0,p.reach)!;
      const spots = [{ x:center.x, z:center.z }];
      // Prefer separate groups. Against one group, bracket its flanks instead of stacking shells.
      const add = (x: number, z: number) => {
        if (spots.length < 3 && walkable(b,x,z) && spots.every(s => d2(s,{x,z}) >= 2*p.radius)) spots.push({x,z});
      };
      for (const o of foes) add(o.x,o.z);
      for (const radius of [3.5,5,7]) for (let i=0; i<12 && spots.length<3; i++) {
        const angle = u.facing + Math.PI/2 + (i%2)*Math.PI + Math.floor(i/2)*Math.PI/6;
        add(center.x+Math.sin(angle)*radius, center.z+Math.cos(angle)*radius);
      }
      genEvent(b,u,'broadside');
      spots.forEach((s,i) => b.events.push({type:'boss', id:u.id, move:'shellAim', ...s, delay:p.wind + i*p.gap}));
      g.islandMove = { kind:'barrage', at:b.t+p.wind, spots };
    }
    return true;
  }
  const melee = crow ? 'blades' : 'whirl', ranged = crow ? 'bolt' : 'hook';
  const close = b.t >= g.sweepAt && d2(u,foes[0]) <= M[melee].reach;
  const target = close ? foes[0] : b.t >= g.chargeAt && (crow ? [...foes].reverse() : foes)
    .find(o => d2(u,o) > 2 && d2(u,o) <= M[ranged].reach && sight(b,u,o));
  if (!target) return false;
  const kind = close ? melee : ranged, p = M[kind];
  u.facing = Math.atan2(target.x-u.x, target.z-u.z);
  g.islandMove = { kind, at:b.t+p.wind, facing:u.facing };
  if (close) g.sweepAt = b.t + p.every;
  else g.chargeAt = b.t + p.every;
  genEvent(b,u,close ? (crow ? 'bladesAim' : 'whirlAim') : (crow ? 'boltAim' : 'grappleAim'));
  return true;
}

/** The boss's own moves, before the shared ones. True while one holds it. */
function bossOwn(b: Battle, u: Unit, dt: number): boolean {
  const g = u.gen!, st = UNITS[u.kind];
  switch (u.kind) {
    case 'jarl': {
      const P = BOSS_OWN.jarl;
      // 광전사 고함: hurt past half, its men throw their guard away and come on harder
      if (u.hp < u.maxHp * P.frenzyAt && due(b, g, 'frenzy', 0)) {
        again(b, g, 'frenzy', P.frenzyEvery);
        genEvent(b, u, 'frenzy');
        for (const x of b.units) if (x.side === u.side && alive(x) && d2(x, u) <= P.frenzyReach) { x.frenzyUntil = b.t + P.frenzyTime; x.rallyUntil = b.t + P.frenzyTime; x.flee = false; }
      }
      const a = g.act;
      if (a?.k === 'spin') { // 도끼 회전베기: the axe goes round and round as it wades in, then it reels
        if (b.t < a.wind) return true;
        if (b.t < a.until) {
          const near = nearestActiveEnemy(b, u);
          if (near && d2(u, near) > 0.9) moveTo(b, u, near, dt * P.spinPace);
          if (b.t >= a.tick) {
            a.tick += P.spinTick;
            b.events.push({ type: 'attack', id: u.id, target: u.id });
            for (const o of foesNear(b, u, P.spinRadius + BATTLE.unitRadius)) hurt(b, o, st.dmg * u.power * P.spinDmg * (kitOf(o).shield ? 0.6 : 1), u, false);
          }
          return true;
        }
        g.act = undefined;
        u.stun = P.spinDaze; // dizzy: the moment to strike back
        genEvent(b, u, 'daze');
        return true;
      }
      if (due(b, g, 'spin', P.spinFirst) && foesNear(b, u, P.spinRadius + 0.8).length >= 2) {
        again(b, g, 'spin', P.spinEvery);
        g.act = { k: 'spin', wind: b.t + P.spinWind, until: b.t + P.spinWind + P.spinTime, tick: b.t + P.spinWind };
        pose(b, g, 'spin', P.spinWind + P.spinTime);
        b.events.push({ type: 'boss', id: u.id, move: 'spinUp', r: P.spinRadius + BATTLE.unitRadius });
        return true;
      }
      return false;
    }
    case 'sandLord': {
      const P = BOSS_OWN.sandLord, a = g.act;
      if (a?.k === 'wheel') { // 선회 돌격: through their line, round, and through again
        if (b.t < a.rear) return true;
        if (b.t >= a.dust) { a.dust = b.t + P.dustEvery; (b.dust ??= []).push({ x: u.x, z: u.z, until: b.t + P.dustTime }); b.events.push({ type: 'boss', id: u.id, move: 'dust', x: u.x, z: u.z, r: P.dustRadius }); }
        if (!rideThrough(b, u, a.hit, P.wheelHit, P.wheelStun, P.wheelReach)) { g.act = undefined; return true; }
        const to = { x: a.ex, z: a.ez };
        moveTo(b, u, to, dt * P.wheelSpeed);
        if (d2(u, to) < 0.6 || b.t > a.until) {
          a.pass++;
          const m = a.pass < P.wheelPasses ? thickest(b, u, P.wheelFrom, P.wheelRange) : null;
          if (!m) { g.act = undefined; return false; }
          const e = rideEnd(b, u, m, P.wheelOver);
          Object.assign(a, { ex: e.x, ez: e.z, hit: new Set<number>(), rear: b.t + P.wheelTurn, until: b.t + P.wheelTurn + P.wheelLeg });
          u.facing = Math.atan2(m.x - u.x, m.z - u.z);
          b.events.push({ type: 'boss', id: u.id, move: 'wheel', x: e.x, z: e.z, facing: u.facing, len: d2(u, e) }); // the next run marked on the ground while it turns
          pose(b, g, 'rear', P.wheelTurn);
        }
        return true;
      }
      if (due(b, g, 'wheel', P.wheelFirst)) {
        again(b, g, 'wheel', 2);
        const m = thickest(b, u, 0, P.wheelRange); // in the thick of it too: it rides out through them
        if (m) {
          again(b, g, 'wheel', P.wheelEvery);
          const e = rideEnd(b, u, m, P.wheelOver);
          g.act = { k: 'wheel', rear: b.t + P.wheelRear, until: b.t + P.wheelRear + P.wheelLeg, ex: e.x, ez: e.z, pass: 0, hit: new Set(), dust: b.t + P.wheelRear };
          u.facing = Math.atan2(m.x - u.x, m.z - u.z);
          pose(b, g, 'rear', P.wheelRear);
          b.events.push({ type: 'boss', id: u.id, move: 'rear', x: e.x, z: e.z, facing: u.facing, len: d2(u, e) });
          return true;
        }
      }
      return false;
    }
    case 'ironMarshal': {
      const P = BOSS_OWN.ironMarshal;
      // 일제사격 명령: it points out one man, and every crossbow of its host looses at him at once
      if (g.volley && b.t >= g.volley.at) {
        const v = g.volley;
        g.volley = undefined;
        genEvent(b, u, 'volley');
        // the bolts come down on the marked ground, not on the man: whoever stepped out of the ring in time is spared
        const spot = { x: v.x, z: v.z };
        for (const s of b.units) if (s.side === u.side && alive(s) && s.rising <= 0 && UNITS[s.kind].ranged && d2(s, spot) <= rangeOf(s) + 3) {
          const inRing = b.units.filter((o) => alive(o) && o.side !== u.side && o.rising <= 0 && d2(o, spot) <= P.volleyRadius + BATTLE.unitRadius);
          const o = inRing.sort((p, q) => d2(p, spot) - d2(q, spot))[0];
          s.facing = Math.atan2(spot.x - s.x, spot.z - s.z); s.cd = UNITS[s.kind].cooldown;
          if (!o) continue;
          b.events.push({ type: 'shoot', id: s.id, target: o.id });
          hurt(b, o, UNITS[s.kind].dmg * s.power * P.volleyDmg, s, true);
        }
      }
      if (!g.volley && due(b, g, 'volley', P.volleyFirst)) {
        again(b, g, 'volley', 2);
        let mark: Unit | null = null, best = 0;
        for (const o of b.units) {
          if (!alive(o) || o.side === u.side || o.rising > 0 || d2(u, o) > P.volleyReach) continue;
          const n = b.units.filter((s) => s.side === u.side && alive(s) && s.rising <= 0 && UNITS[s.kind].ranged && d2(s, o) <= rangeOf(s) + 3).length;
          const score = n * (o.hero ? 1.5 : 1);
          if (n >= P.volleyMin && score > best) { best = score; mark = o; }
        }
        if (mark) {
          again(b, g, 'volley', P.volleyEvery);
          g.volley = { id: mark.id, at: b.t + P.volleyWind, x: mark.x, z: mark.z };
          pose(b, g, 'raise', 0.9);
          b.events.push({ type: 'boss', id: u.id, move: 'volleyMark', target: mark.id });
        }
      }
      // 처형: it walks up to a badly hurt man and brings the blade down on him
      const a = g.act;
      if (a?.k === 'exec') {
        const o = byId(b, a.id);
        if (!o || !alive(o)) { g.act = undefined; return false; }
        if (!a.wind) {
          if (d2(u, o) <= MELEE + 0.5) {
            a.wind = b.t + P.execWind;
            u.facing = Math.atan2(o.x - u.x, o.z - u.z);
            pose(b, g, 'raise', P.execWind);
            b.events.push({ type: 'boss', id: u.id, move: 'execWind', target: o.id, x: o.x, z: o.z, r: 1.1 });
            return true;
          }
          if (b.t > a.until) { g.act = undefined; return false; }
          moveTo(b, u, o, dt * 1.3);
          return true;
        }
        if (b.t < a.wind) { u.facing = Math.atan2(o.x - u.x, o.z - u.z); return true; }
        g.act = undefined;
        genEvent(b, u, 'exec');
        b.events.push({ type: 'attack', id: u.id, target: o.id });
        if (d2(u, o) <= MELEE + 1) hurt(b, o, o.hero ? o.maxHp * P.execHero : o.hp * 20 + 50, u, false, true); // stepped away in time: the blade bites the ground
        return true;
      }
      if (due(b, g, 'exec', P.execFirst)) {
        again(b, g, 'exec', 1.5);
        let o: Unit | null = null;
        for (const x of b.units) if (alive(x) && x.side !== u.side && x.rising <= 0 && x.hp < x.maxHp * P.execBelow && d2(u, x) <= P.execReach && (!o || x.hp / x.maxHp < o.hp / o.maxHp)) o = x;
        if (o) {
          again(b, g, 'exec', P.execEvery);
          g.act = { k: 'exec', id: o.id, until: b.t + P.execWalk, wind: 0 };
          b.events.push({ type: 'boss', id: u.id, move: 'execPick', target: o.id });
          return true;
        }
      }
      return false;
    }
    case 'whiteCaptain': {
      const P = BOSS_OWN.whiteCaptain;
      // 대검 근위: hurt past half, its greatswords step out in front of it
      if (!g.swords && u.hp < u.maxHp * P.swordsAt) {
        g.swords = true;
        genEvent(b, u, 'swords');
        const fx = Math.sin(u.facing), fz = Math.cos(u.facing);
        P.swords.forEach((k, i) => { const side = (i - (P.swords.length - 1) / 2) * 0.9, x = u.x + fx * 1.1 + fz * side, z = u.z + fz * 1.1 - fx * side; if (walkable(b, x, z)) bossMan(b, u, k, x, z); });
      }
      // 갈고리: a rider or a hero close by is hooked and dragged down
      if (due(b, g, 'hook', P.hookFirst)) {
        again(b, g, 'hook', 1);
        let o: Unit | null = null;
        for (const x of b.units) if (alive(x) && x.side !== u.side && x.rising <= 0 && !x.gen && (x.hero || UNITS[x.kind].mounted) && d2(u, x) <= P.hookReach && (!o || d2(u, x) < d2(u, o))) o = x;
        if (o) {
          again(b, g, 'hook', P.hookEvery);
          g.aimAt = { k: 'hook', id: o.id, at: b.t + P.hookWind, x: o.x, z: o.z };
          u.facing = Math.atan2(o.x - u.x, o.z - u.z);
          pose(b, g, 'hook', P.hookWind + 0.4);
          b.events.push({ type: 'boss', id: u.id, move: 'hookAim', target: o.id });
          return true;
        }
      }
      if (g.aimAt?.k === 'hook') {
        const o = byId(b, g.aimAt.id), spot = { x: g.aimAt.x, z: g.aimAt.z };
        if (b.t < g.aimAt.at) { u.facing = Math.atan2(spot.x - u.x, spot.z - u.z); return true; }
        g.aimAt = undefined;
        if (o && alive(o) && d2(o, spot) <= P.hookRing + BATTLE.unitRadius && d2(u, o) <= P.hookReach + 0.6) { // stepped out of the ring in time: the hook comes back empty
          const d = d2(u, o) || 1, pull = Math.min(P.hookPull, d - 0.9);
          if (pull > 0) place(b, o, o.x + ((u.x - o.x) / d) * pull, o.z + ((u.z - o.z) / d) * pull);
          o.stun = Math.max(o.stun, P.hookStun);
          u.facing = Math.atan2(o.x - u.x, o.z - u.z);
          pose(b, g, 'hook', 0.7);
          b.events.push({ type: 'boss', id: u.id, move: 'hook', target: o.id });
          b.events.push({ type: 'counter', id: o.id, word: '걸어 넘김!' });
          hurt(b, o, st.dmg * u.power * P.hookDmg, u, false);
        }
        return true;
      }
      // 장창 방진: its pikes close up in front of it, and the block walks on
      g.sq = (g.sq ?? []).filter((id) => { const x = byId(b, id); return !!x && alive(x) && x.sqOf === u.id; });
      if (g.sq.length < P.squareMin && due(b, g, 'square', P.squareFirst)) {
        again(b, g, 'square', 3);
        const pikes = b.units.filter((x) => x.side === u.side && alive(x) && x.rising <= 0 && !x.gen && x.sqOf === undefined && !UNITS[x.kind].ranged && !UNITS[x.kind].mounted && (UNITS[x.kind].antiCharge || x.kind.includes('Pike') || x.kind.includes('Halberd') || x.kind.includes('Spear')) && d2(x, u) <= P.squareGather)
          .sort((p, q) => d2(p, u) - d2(q, u)).slice(0, P.squareSize - g.sq.length);
        if (g.sq.length + pikes.length >= P.squareMin) {
          again(b, g, 'square', P.squareEvery);
          for (const x of pikes) { x.sqOf = u.id; x.band = undefined; g.sq.push(x.id); }
          g.sq.forEach((id, i) => { byId(b, id)!.sqSlot = i; });
          genEvent(b, u, 'square');
        }
      }
      if (g.sq.length >= P.squareMin) { // the block pushes on toward the nearest of them, the captain at its back
        const near = nearestActiveEnemy(b, u);
        if (!near || d2(u, near) <= MELEE + 0.6) return false;
        u.facing = Math.atan2(near.x - u.x, near.z - u.z);
        moveTo(b, u, near, dt * P.squarePace);
        return true;
      }
      return false;
    }
    case 'lionCommander': {
      const P = BOSS_OWN.lionCommander;
      // 결투 지목: it singles out the strongest hero and goes for it alone
      if (g.duel && (b.t > g.duel.until || !alive(byId(b, g.duel.id) ?? u) || byId(b, g.duel.id) === undefined)) g.duel = undefined;
      if (!g.duel && due(b, g, 'duel', P.duelFirst)) {
        again(b, g, 'duel', 2);
        let h: Unit | null = null;
        for (const x of b.units) if (alive(x) && x.side !== u.side && x.hero && x.rising <= 0 && d2(u, x) <= P.duelReach && (!h || x.maxHp * x.power > h.maxHp * h.power)) h = x;
        if (h) { again(b, g, 'duel', P.duelEvery); g.duel = { id: h.id, until: b.t + P.duelTime }; b.events.push({ type: 'boss', id: u.id, move: 'duel', target: h.id }); }
      }
      if (g.duel && !u.lane) { const h = byId(b, g.duel.id)!; u.foe = h; u.tauntUntil = g.duel.until; }
      if (u.lane) return laneRide(b, u, dt);
      // 기사 횡대 돌격: its knights dress a line abreast, the lanes are marked, then they all ride at once
      if (due(b, g, 'line', P.lineFirst)) {
        again(b, g, 'line', 2);
        const m = thickest(b, u, P.lineFrom, P.lineRange);
        if (m) {
          again(b, g, 'line', P.lineEvery);
          const riders = [u, ...b.units.filter((x) => x !== u && x.side === u.side && alive(x) && x.rising <= 0 && !x.gen && UNITS[x.kind].mounted && !UNITS[x.kind].ranged && !x.lane && d2(x, u) <= 10)
            .sort((p, q) => d2(p, u) - d2(q, u)).slice(0, P.lineRiders)];
          const dir = Math.atan2(m.x - u.x, m.z - u.z), fx = Math.sin(dir), fz = Math.cos(dir), go = b.t + P.lineWind;
          const order = riders.map((_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2)); // the commander in the middle, the knights out to either side
          riders.forEach((x, i) => {
            const off = order[i] * P.lineGap, ox = u.x + fz * off, oz = u.z - fx * off;
            const ok = rideEnd(b, u, { x: ox, z: oz }, 0); // its place in the line, short of a cliff or the water: else it rides from where it stands
            const sx = Math.hypot(ok.x - ox, ok.z - oz) < 0.3 ? ox : x.x, sz = Math.hypot(ok.x - ox, ok.z - oz) < 0.3 ? oz : x.z;
            const e = rideEnd(b, { x: sx, z: sz }, { x: sx + fx, z: sz + fz }, P.lineLen - 1);
            x.lane = { sx, sz, ex: e.x, ez: e.z, dir, go, until: go + P.lineLen / (UNITS[x.kind].speed * P.lineSpeed) + 1.5, hit: new Set(), by: u.id };
            x.band = undefined;
          });
          const span = (Math.max(...order) - Math.min(...order)) * P.lineGap + 1.8, mid = ((Math.max(...order) + Math.min(...order)) / 2) * P.lineGap;
          b.events.push({ type: 'boss', id: u.id, move: 'lanes', x: u.x + fz * mid, z: u.z - fx * mid, facing: dir, r: span / 2, len: P.lineLen });
          pose(b, g, 'lance', P.lineWind + 3);
          return laneRide(b, u, dt);
        }
      }
      return false;
    }
    case 'wolfKhan': {
      const P = BOSS_OWN.wolfKhan;
      if (!g.phase2 && u.hp < u.maxHp * P.chargeAt) { g.phase2 = true; genEvent(b, u, 'phase2'); g.chargeAt = b.t + 1; }
      // 올가미: a hero standing out is roped and dragged toward the khan
      if (due(b, g, 'lasso', P.lassoFirst)) {
        again(b, g, 'lasso', 1.5);
        let o: Unit | null = null;
        for (const x of b.units) if (alive(x) && x.side !== u.side && x.hero && x.rising <= 0 && d2(u, x) <= P.lassoReach && d2(u, x) > 2 && (!o || d2(u, x) < d2(u, o))) o = x;
        if (o) {
          again(b, g, 'lasso', P.lassoEvery);
          g.aimAt = { k: 'lasso', id: o.id, at: b.t + P.lassoWind, x: o.x, z: o.z };
          b.events.push({ type: 'boss', id: u.id, move: 'lassoAim', target: o.id });
        }
      }
      if (g.aimAt?.k === 'lasso' && b.t >= g.aimAt.at) { // the rope goes out at the one it was swung for; out of reach by then, it falls short
        const o = byId(b, g.aimAt.id), spot = { x: g.aimAt.x, z: g.aimAt.z };
        g.aimAt = undefined;
        if (o && alive(o) && d2(o, spot) <= P.lassoRing + BATTLE.unitRadius && d2(u, o) <= P.lassoReach + 1.5) { // stepped out of the ring in time: the rope falls short
          const d = d2(u, o) || 1;
          place(b, o, o.x + ((u.x - o.x) / d) * P.lassoPull, o.z + ((u.z - o.z) / d) * P.lassoPull);
          o.stun = Math.max(o.stun, P.lassoStun);
          b.events.push({ type: 'boss', id: u.id, move: 'lasso', target: o.id });
          b.events.push({ type: 'counter', id: o.id, word: '올가미!' });
          hurt(b, o, UNITS[u.kind].dmg * u.power * P.lassoDmg, u, false); // dragged over the ground
        }
      }
      if (g.phase2) return false; // below half: it rides in and fights hand to hand (the shared rush)
      // 위장 후퇴 → 매복: its riders turn and run; whoever comes after them meets more riders from the side
      if (due(b, g, 'feign', P.feignFirst)) {
        again(b, g, 'feign', P.feignEvery);
        const near = nearestActiveEnemy(b, u);
        if (near) {
          for (const x of b.units) if (x.side === u.side && alive(x) && (x === u || UNITS[x.kind].mounted) && d2(x, u) <= 6) { x.backUntil = b.t + P.feignTime; x.backFrom = { x: near.x, z: near.z }; }
          genEvent(b, u, 'feign');
          g.ambushAt = b.t + P.ambushCheck;
        }
      }
      if (g.ambushAt && b.t >= g.ambushAt) {
        g.ambushAt = 0;
        const chasers = foesNear(b, u, P.ambushNear);
        if (chasers.length >= 2 && (g.ambushes ?? 0) < P.ambushes) {
          const cx = chasers.reduce((a, o) => a + o.x, 0) / chasers.length, cz = chasers.reduce((a, o) => a + o.z, 0) / chasers.length;
          const dir = Math.atan2(u.x - cx, u.z - cz);
          for (const side of [1, -1]) {
            const x = cx + Math.cos(dir) * 6 * side, z = cz - Math.sin(dir) * 6 * side;
            if (!walkable(b, x, z)) continue;
            g.ambushes = (g.ambushes ?? 0) + 1;
            P.ambushRiders.forEach((k, i) => { if (walkable(b, x + i * 0.6, z)) { const n = bossMan(b, u, k, x + i * 0.6, z); n.facing = Math.atan2(cx - n.x, cz - n.z); } });
            b.events.push({ type: 'boss', id: u.id, move: 'ambush', x, z });
            break;
          }
        }
      }
      if ((u.backUntil ?? 0) > b.t) return false; // the feigned flight: the shared fall-back walk
      // 말 고르기: every so often its horse is spent and it stands and fights where it is: the moment to close in
      if ((g.at!.restUntil ?? 0) > b.t) return false;
      if (due(b, g, 'rest', P.restFirst)) { again(b, g, 'rest', P.restEvery); g.at!.restUntil = b.t + P.restTime; genEvent(b, u, 'rest'); return false; }
      // 뒤돌아 쏘기: it keeps its distance and shoots over its shoulder
      const near = nearestActiveEnemy(b, u);
      if (!near) return false;
      const d = d2(u, near);
      if (b.t >= (g.at!.shot ??= b.t + 1) && d <= P.shotReach) {
        g.at!.shot = b.t + P.shotEvery;
        g.aim = near.id;
        b.events.push({ type: 'shoot', id: u.id, target: near.id });
        hurt(b, near, st.dmg * u.power * P.shotDmg, u, true);
      }
      if (d < P.kiteNear) { // away from it, and round
        const ax = (u.x - near.x) / (d || 1), az = (u.z - near.z) / (d || 1);
        moveTo(b, u, { x: u.x + (ax - az * 0.6) * 3, z: u.z + (az + ax * 0.6) * 3 }, dt);
      } else if (d > P.kiteFar) moveTo(b, u, near, dt);
      else { const ax = (u.x - near.x) / d, az = (u.z - near.z) / d; moveTo(b, u, { x: u.x - az * 2, z: u.z + ax * 2 }, dt * 0.8); } // ride round it
      return true;
    }
  }
  return false;
}

/** 횡대 돌격: a rider dresses its place in the line, waits for the word, and rides its lane. */
function laneRide(b: Battle, u: Unit, dt: number): boolean {
  const L = u.lane!, P = BOSS_OWN.lionCommander;
  if (L.by !== u.id) { const lead = byId(b, L.by); if (!lead || !alive(lead)) { u.lane = undefined; return false; } } // the commander down: no word to ride, the line breaks up
  if (b.t < L.go) {
    const at = { x: L.sx, z: L.sz };
    if (d2(u, at) > 0.3) moveTo(b, u, at, dt * 1.4); else u.facing = L.dir;
    return true;
  }
  if (b.t > L.until) { u.lane = undefined; return false; }
  if (!rideThrough(b, u, L.hit, P.lineHit, P.lineStun, P.lineReach)) { u.lane = undefined; return true; }
  const to = { x: L.ex, z: L.ez };
  moveTo(b, u, to, dt * P.lineSpeed);
  if (d2(u, to) < 0.6) u.lane = undefined;
  return true;
}

/** 장창 방진: a pike of the captain's square keeps its place in front of it, and fights only what comes to its point. */
function squareMarch(b: Battle, u: Unit, dt: number): boolean {
  const c = byId(b, u.sqOf!);
  if (!c || !alive(c)) { u.sqOf = undefined; return false; }
  const P = BOSS_OWN.whiteCaptain, i = u.sqSlot ?? 0, row = Math.floor(i / 3), col = (i % 3) - 1;
  const fx = Math.sin(c.facing), fz = Math.cos(c.facing);
  const at = { x: c.x + fx * (1.5 - row * P.squareGap) + fz * col * P.squareGap, z: c.z + fz * (1.5 - row * P.squareGap) - fx * col * P.squareGap };
  const near = nearestActiveEnemy(b, u);
  if (near && d2(u, near) <= reach(u, near) + BATTLE.unitRadius + 0.2) return false; // something at the point: fight it
  if (d2(u, at) > 0.25) moveTo(b, u, at, dt * 1.2);
  u.facing = c.facing;
  return true;
}

/** 모래 군주's dust: shooters inside it see half as far; it settles after a while. */
function dustStep(b: Battle) {
  if (!b.dust) return;
  b.dust = b.dust.filter((d) => d.until > b.t);
  const r = BOSS_OWN.sandLord.dustRadius;
  for (const u of b.units) if (UNITS[u.kind].ranged && u.side === 'ally') u.dusty = alive(u) && b.dust.some((d) => Math.hypot(d.x - u.x, d.z - u.z) <= r);
  if (!b.dust.length) { b.dust = undefined; for (const u of b.units) u.dusty = false; }
}

function sweep(b: Battle, u: Unit) {
  const G = GENERAL;
  genEvent(b, u, 'sweep');
  b.events.push({ type: 'attack', id: u.id, target: u.id });
  for (const o of foesNear(b, u, G.sweepRadius + BATTLE.unitRadius)) {
    if (Math.cos(Math.atan2(o.x - u.x, o.z - u.z) - u.facing) < G.sweepArc && d2(u, o) > 0.4) continue;
    let dmg = UNITS[u.kind].dmg * u.power * G.sweepDmg * (1 + liftOver(u, o) * BATTLE.heightDmg);
    if (kitOf(o).shield) dmg *= 0.5; // a shield takes the edge off
    hurt(b, o, dmg, u, false);
  }
}

/** 뿔나팔: the general's guard climbs out of the grave nearest to it. */
function horn(b: Battle, u: Unit, ships = false) {
  const G = GENERAL, c = toWorld(b.island.camp);
  // a boat comes in at any landing; the general's guard climbs out of the grave nearest it
  const g = ships ? b.island.graves[Math.floor(b.rand() * b.island.graves.length)] : b.island.graves.reduce((best, t) => (d2(u, toWorld(t)) < d2(u, toWorld(best)) ? t : best));
  const inland = inlandRealm(b.realm), sea = ships && !inland;
  genEvent(b, u, sea ? 'ships' : 'horn');
  const crew: Unit[] = [], rearGroup=1000000+b.nextId;
  (ships ? bossKit(u.kind).shipCrew : REALMS[b.realm].guards).forEach((named, i) => {
    const kind = foeAt(named, G.hornTier, b.rand);
    const n = addUnit(b, 'enemy', kind, g, false, 0, foePower(kind, G.hornTier) * FOES.might);
    n.tier = G.hornTier; n.rearGroup=rearGroup; n.summoned = true;
    place(b, n, n.x + Math.cos(i * 2.4) * 0.4, n.z + Math.sin(i * 2.4) * 0.4);
    n.rising = inland ? 1.4 : sea ? RAID.sail + i * RAID.disembark + (n.wade = wadeFor(b, b.island.graves.indexOf(g))) : 1.2;
    if (inland) n.entryAt = b.island.graves.indexOf(g);
    if (sea) n.landAt = b.island.graves.indexOf(g);
    n.facing = Math.atan2(c.x - n.x, c.z - n.z);
    b.events.push({ type: 'rise', id: n.id });
    crew.push(n);
  });
  if ((inland || ships) && b.boss && crew.length >= 2) {
    crew[0].leader = true;
    if(sea) { const times=crew.map(n=>n.rising).sort((a,b)=>a-b); const {regular,chiefs}=rearOrder(b,crew); [...regular,...chiefs].forEach((n,i)=>n.rising=times[i]); }
    const at = toWorld(g); formBand(b, 100 + (u.gen?.ships ?? 0), crew, Math.atan2(c.x - at.x, c.z - at.z));
  } // the boat's crew lands in rank too
  if(inland)for(const n of crew)startLandWalk(b,n);
  if (sea) b.events.push({ type: 'land', grave: b.island.graves.indexOf(g), sail: RAID.sail });
}

/** 사냥개 조련사: once a fight is near, it slips two hounds off the leash, one at each side, to run down the shooters.
 * The hounds are summoned (no gold, no experience); our own houndmaster's hounds run in its squad. */
export const WOLF_KHAN = { feign: 2.5 };
/** 3장의 등장: each host comes on in its own way, from the map's edge (walk: how far out it starts) instead of out of the
 *  mist by its entry point. 백십자 marches in as one block to its drums; 황금사자's knights ride in ahead of the foot
 *  (horse / foot: seconds the walk in takes); 푸른늑대's riders gallop in together under their dust (spread: every entry at once, tried and left off: split, they came in piecemeal and fell easily). */
export const ENTRY = {
  white: { walk: 6, foot: 3.2, horse: 3.2, spread: false },
  lion: { walk: 6, foot: 3.6, horse: 2.0, spread: false },
  wolf: { walk: 6, foot: 3.0, horse: 1.7, spread: false },
} as const;
/** 상륙: how long a landing's men take from the boat's rail to the shore (at a walk, never less than RAID.wade). */
function wadeFor(b: Battle, at: number) {
  const t = b.island.graves[at];
  if (!t) return RAID.wade;
  const c = toWorld(t), sp = shipSpot(b.island, t);
  return Math.max(RAID.wade, (Math.hypot(sp.gx - c.x, sp.gz - c.z) + 0.6) / RAID.wadeSpeed);
}
const entryOf = (b: Battle) => (ENTRY as Partial<Record<string, (typeof ENTRY)[keyof typeof ENTRY]>>)[b.realm];
/** Seconds a host's entrant takes to walk in (the time it cannot yet be fought). */
const entryTime = (b: Battle, kind: UnitKind) => { const e = entryOf(b); return e ? (UNITS[kind].mounted && !BOSSES.has(kind) ? e.horse : e.foot) : 1.4; };
/** 궁기병 화살통: with no foe this near, an arrow comes back into the quiver every so many seconds. */
export const QUIVER = { calm: 10, every: 1.5 };
function houndStep(b: Battle) {
  for (const u of b.units) {
    if (baseOf(u.kind) !== 'lionHoundmaster' || u.houndsOut || !alive(u) || u.rising > 0) continue;
    if (!b.units.some((o) => alive(o) && o.side !== u.side && o.rising <= 0 && d2(u, o) <= HOUNDS.wake)) continue;
    u.houndsOut = true;
    const fx = Math.sin(u.facing), fz = Math.cos(u.facing);
    for (let i = 0; i < HOUNDS.count; i++) {
      const side = i % 2 ? -1 : 1, x = u.x + fz * 0.6 * side + fx * 0.4, z = u.z - fx * 0.6 * side + fz * 0.4;
      const t = tileAt(b, x, z), ok = t && !t.wall && (t === u.tile || linked(u.tile, t));
      const n = addUnitAt(b, u.side, 'lionHound', ok ? x : u.x, ok ? z : u.z, u.power);
      n.tier = u.tier; n.summoned = true; n.facing = u.facing; n.post = null;
      if (u.side === 'ally') { n.squad = u.squad; n.form = 'base'; }
    }
    b.events.push({ type: 'skill', id: u.id });
    b.events.push({ type: 'counter', id: u.id, word: '사냥개!' });
  }
}

/** 올가미 기수: now and then it throws its rope over a soldier standing a little apart, drags it a step and throws it down. */
function lassoStep(b: Battle) {
  for (const u of b.units) {
    if (baseOf(u.kind) !== 'wolfLasso' || !alive(u) || u.rising > 0 || u.stun > 0 || u.flee) continue;
    let best: Unit | undefined, score = Infinity;
    for (const o of b.units) {
      if (o.side === u.side || !alive(o) || o.rising > 0 || o.gen || o.hero || o.summoned) continue;
      const d = d2(u, o);
      if (d > LASSO.reach) continue;
      const crowd = b.units.filter((w) => w !== o && w.side === o.side && alive(w) && d2(w, o) <= LASSO.crowd).length; // the one standing alone first
      const sc = crowd * 3 + d;
      if (sc < score) { score = sc; best = o; }
    }
    if (!best) continue;
    if ((u.lassoAt ??= b.t + LASSO.first) > b.t) continue;
    u.lassoAt = b.t + LASSO.every;
    shove(best, u.x - best.x, u.z - best.z, LASSO.pull, u);
    best.stun = Math.max(best.stun, LASSO.stun);
    u.facing = Math.atan2(best.x - u.x, best.z - u.z);
    b.events.push({ type: 'skill', id: u.id });
    b.events.push({ type: 'counter', id: best.id, word: '올가미!' });
  }
}

/** A shaman calls one of the fallen dead nearby back up now and then, weaker, and only once each. */
function callUp(b: Battle, u: Unit) {
  if (b.t < (u.calls ??= b.t + FOES.raiseEvery) || (u.hushUntil ?? 0) > b.t) return; // struck: the chant breaks off
  const body = b.units.find((o) => o.fallen && o.side === u.side && !o.raised && !o.hero && o.kind !== 'general' && baseOf(o.kind) !== 'shaman' && d2(u, o) <= FOES.raiseRadius);
  if (!body) return;
  u.calls = b.t + FOES.raiseEvery;
  body.raised = true;
  const n = addUnit(b, u.side, body.kind, body.tile, false, 0, body.power);
  n.tier = body.tier;
  if (u.side === 'ally') { n.squad = u.squad; n.form = 'base'; } // our own shaman raises our fallen: a one-use body in its squad
  n.raised = true;
  n.raisedBy = u.id;
  n.summoned = true;
  n.hp = n.maxHp * FOES.raiseHp;
  place(b, n, body.x, body.z);
  n.rising = 1.2;
  n.facing = body.facing;
  b.events.push({ type: 'rise', id: n.id });
  b.events.push({ type: 'skill', id: u.id });
}


/** A pike rank has to be local, frontal and supported by two other living pikes.
 * It is not a passive armour bonus against archers or rear attacks. */
export function pikeRankSupported(b: Battle, u: Unit, foe: Unit) {
  if (!UNITS[u.kind].pikeRank || u.stun > 0 || !alive(u)) return false;
  if (Math.cos(Math.atan2(foe.x-u.x,foe.z-u.z)-u.facing) < .35) return false;
  return b.units.filter(a=>a!==u && a.side===u.side && alive(a) && a.rising<=0 && a.stun<=0 && UNITS[a.kind].pikeRank && d2(a,u)<=PIKE_RANK.reach && Math.cos(a.facing-u.facing)>.3).length>=PIKE_RANK.allies;
}
/** Direction is evaluated from the defender's actual facing, not the attacker's.
 * At overlapping positions there is no meaningful angle: treat it as frontal. */
export function attackArc(defender: Pick<Unit,'x'|'z'|'facing'>, attacker: {x:number;z:number}): 'front'|'side'|'rear' {
  const dx=attacker.x-defender.x,dz=attacker.z-defender.z;
  if (Math.hypot(dx,dz)<.05) return 'front';
  const dot=Math.cos(Math.atan2(dx,dz)-defender.facing);
  return dot>=.5?'front':dot<=-.5?'rear':'side';
}
/** What a shield stops of a blow from there. */
const ARC_SHARE = { front: 1, side: 0.5, rear: 0 } as const;
const directionalGuard = (arc: ReturnType<typeof attackArc>, multiplier: number) => 1 - (1 - multiplier) * ARC_SHARE[arc];
const chargeBraced = (b:Battle, defender:Unit, attacker:Unit) =>
  spearman(b,defender) && attackArc(defender,attacker)==='front';

/** Damage o. `plain`: burning, or a share taken for someone else: nothing pushes back, blocks or answers it. */
export function hurt(b: Battle, o: Unit, dmg: number, by: Unit, ranged: boolean, plain = false) {
  if (b.devGod && o.side === 'ally') return; // 개발자 패널: 아군 무적
  const ot = kitOf(o), bt = UNITS[by.kind];
  if (ranged && !plain && by.side !== o.side && !gearFx(o.equipment).guardArrows) { // 큰 방패 덮개: the big shield beside it takes the arrow
    const g = b.units.find((x) => x !== o && x.side === o.side && alive(x) && gearFx(x.equipment).guardArrows && d2(x, o) <= 2.25);
    if (g && b.rand() < gearFx(g.equipment).guardArrows!) { b.events.push({ type: 'counter', id: g.id, word: '막아섬!' }); return hurt(b, g, dmg, by, ranged, plain); }
  }
  // 기수 사냥: a hunted bearer struck calls the whole field down on whoever struck it
  if (o.marked && by.side === 'ally' && b.goal === 'hunt' && (o.calledAt ?? -99) + 3 < b.t) {
    o.calledAt = b.t;
    for (const u of b.units) if (alive(u) && u.side === 'enemy' && !u.marked && u.rising <= 0 && !u.flee) { u.home = undefined; u.braced = false; u.target = by; u.foe = by; u.march = false; u.amove = false; u.hold = false; u.homing = false; u.halt = 0; }
  }
  const arc = plain || o.side===by.side ? 'front' : attackArc(o,by);
  // Keep specialised flank bonuses as the strongest effect, not a second multiplier.
  // Ranged weapons gain directional shield bypass, not extra base damage.
  if (!plain && !ranged && o.side!==by.side && !by.gen && !bt.flank && by.hk!=='kasim' && arc!=='front') {
    dmg *= arc==='rear'?BATTLE.arcRear:BATTLE.arcSide;
    // told only when our side lands it, once per foe in a while and at most one call at a time across the field: a cue, not a shower
    if (by.side==='ally' && (o.lastArcNotice ?? -Infinity)+BATTLE.arcNoticeEach <= b.t && (b.arcNoticeAt ?? -Infinity)+BATTLE.arcNoticeGap <= b.t) {
      o.lastArcNotice=b.t; b.arcNoticeAt=b.t;
      b.events.push({type:'counter',id:o.id,word:arc==='rear'?'후방!':'측면!'});
    }
  }
  if (b.realm === 'west' || b.realm === 'white' || b.realm === 'lion') {
    if (o.side !== by.side && ((b.realm !== 'white' && b.realm !== 'lion') || !ranged)) {
      if (o.side === 'enemy' && o.band !== undefined) breakBand(b, o.band);
      if (by.side === 'enemy' && by.band !== undefined) breakBand(b, by.band);
    }
  } else if (o.band !== undefined && !(b.boss && ranged)) breakBand(b, o.band); // 북방: a square struck breaks and charges (the jarl's own host takes arrows and keeps its ranks)
  if (!plain && !ranged && by.side !== o.side) {
    if (pikeRankSupported(b,by,o)) dmg *= PIKE_RANK.front;
    if (pikeRankSupported(b,o,by)) dmg *= PIKE_RANK.take;
  }
  if (!plain && by.side !== o.side) { // 상성 (COUNTERS): a bane's blow on the dead it beats, the dead's blow on its prey
    const bane = b.even ? counterOf(o.kind) : undefined, hunter = b.even ? counterOf(by.kind) : by.side === 'enemy' ? COUNTERS[by.kind] : undefined;
    const beat = b.even ? (bane?.mul && bane.hits(by.kind) ? bane.mul : 1) : by.side === 'ally' ? foeBane(o.kind, by.kind, ranged) : 1;
    if (beat > 1) { dmg *= beat; b.events.push({ type: 'counter', id: o.id, word: '상성!' }); }
    if (hunter?.preys?.(o.kind)) dmg *= hunter.preyMul ?? 1;
  }
  if (!plain && (o.openTill ?? 0) > b.t) dmg *= o.side === 'ally' ? WITS.backTake : BATTLE.routTake; // 대열 붕괴: caught out of its guard
  let kept = 0, spared = 0, warden: Unit | undefined; // 방패 체력: what the shield alone took off this blow; what a friend's planted shield did
  const pierce0 = has(by, 'bodkin') || by.bare ? 1 : Math.max(Math.min(1, ((!ranged ? bt.meleePierce ?? bt.pierce : bt.pierce) ?? 0) + (by.gearPierce ?? 0)), has(by, 'armorSplit') ? 0.4 : 0);
  const bf = by.docFx, aimed = by.docSt?.main === o.id;
  const pierce = Math.min(1, pierce0 + (bf ? ranged ? bf.shotPierce ?? 0 : (arc !== 'front' ? bf.flankPierce ?? 0 : 0) + (aimed ? bf.mainPierce ?? 0 : 0) : 0)); // 교리
  // 방패 밀집: wall-bearers shoulder to shoulder are the harder to get through
  const locked = ot.wall && arc !== 'rear' ? (arc==='side'?.5:1)* Math.min(FOE_KIT.wallMax, b.units.filter((w) => w !== o && w.side === o.side && kitOf(w).wall && alive(w) && d2(w, o) <= FOE_KIT.wallReach).length) : 0;
  const guard = Math.max(0, defOf(o) - sundered(b, o) - (o.planted ? PAVISE.def * (1 - ARC_SHARE[arc]) : 0)) * ((o.openUntil ?? 0) > b.t ? 0.5 : 1); // 갑옷 분쇄, 방패 치기
  if (!plain) dmg = Math.max(dmg * BATTLE.defFloor, dmg - (guard + locked) * (1 - pierce)); // 방어력: off every blow, a small one most of all
  if (ranged && !has(by, 'bodkin') && !gearFx(by.equipment).ignoreShield && !((o.shieldOffUntil ?? 0) > b.t)) { const d = dmg; dmg *= directionalGuard(arc, 1 - (1 - (ot.shield ?? 1) * gearArrow(o)) * (1 - (bf?.shieldThrough ?? 0))); if (ot.shield !== undefined) kept += d - dmg; }
  if (ranged) o.grudge = by;
  if (ranged && by.hk !== 'kai' && nearTree(b, o.x, o.z)) dmg *= 1 - (1 - BATTLE.treeCover) * (cmd(b, o, 'ground') ? cv(b, COMMAND_FX.ground.mul) : 1);
  if (ranged && o.tile.rampart && (b.clash || b.island.street)) dmg *= CLASH.wallCover; // 공성: the parapet takes most of what is shot up at the wall
  if (ranged && o.tile.watch) dmg *= FEATURE.towerCover; // 망루: its railing takes some
  if (ranged && behindLowWall(b, o, by)) dmg *= FEATURE.lowCover; // 돌담: shot at from across it
  if (o.tile.stream && !o.tile.bridge) dmg *= FEATURE.wadeHurt; // 개울: caught wading
  if (ranged && o.cover) dmg *= CLASH.ramCover; // 공성: a ram's crew under the army's shields // 숲의 눈 sees through
  if (ranged && o.guard && (b.mode === 'breach'||o.kind.startsWith('crown')) && o.side !== by.side) {
    const dx = by.x-o.x, dz = by.z-o.z, d = Math.hypot(dx,dz);
    if (d > .2 && b.units.some(w => {
      if (w === o || !alive(w) || w.side !== o.side || w.guardRole !== 'screen' || w.shattered) return false;
      const x=w.x-o.x,z=w.z-o.z,len=Math.hypot(x,z);
      return len > .1 && len <= 1.8 && (x*dx+z*dz)/(len*d) > .8;
    })) dmg *= .8;
  }
  if (ranged && (o.wallUntil ?? 0) > b.t) dmg *= JARL.wallCut; // 족장 방패벽, 모래바람 // the trees take some of the arrows
  if ((!ranged || by.kind === 'axethrower') && shieldUp(o)) {
    if (by.side === 'ally' && shieldWear(by, ranged) > 1) b.events.push({ type: 'counter', id: o.id, word: '방패 깨기' });
  }
  if (ranged && has(o, 'pavise')) dmg *= directionalGuard(arc,.4);
  if (ranged && o.side === 'ally') dmg *= 1 - perHead(b, aura(b, o, 'shieldDrill', 4), SHIELDED, 0.15);
  if (!ranged && has(o, 'spearWall')) dmg *= 0.8;
  if (!ranged && !plain && by.side !== o.side && shieldUp(o)) { const d = dmg; dmg *= directionalGuard(arc, shieldMelee(o.kind)); kept += d - dmg; } // 방패 막기: every shield turns some of a blow up close
  if ((o.standUntil ?? 0) > b.t) dmg = 0; // 최후의 저항: nothing gets through
  if (!ranged && !plain && cmd(b, o, 'breach')) dmg *= 1 + COMMAND_FX.breach.take; // 강습: the price of pressing on
  if (o.hp < o.maxHp * COMMAND_FX.hold.under && cmd(b, o, 'hold')) dmg *= 1 - cv(b, COMMAND_FX.hold.cut); // 버티기: the hurt stand longer
  if (has(o, 'guardian') || has(o, 'unyielding')) dmg *= has(o, 'guardian') ? 1.1 : 1.15; // the price of guarding others, of fighting on
  if ((o.braceUntil ?? 0) > b.t) dmg *= 0.5;
  dmg *= (o.hTake ?? 1) * ((o.hGuardUntil ?? 0) > b.t ? 1 - (o.hGuardCut ?? 0) : 1); // 성문지기, 도발 일격, 광전
  if (ranged && o.hk === 'marcel') dmg *= 1 - HF.marcel.arrowCut;
  if (ranged && o.hk === 'odo') dmg *= 1 - HF.odo.arrowCut; // 파비스: the board on his back takes the arrows
  if (o.side === 'ally') { // the army's spoils that guard whoever has the ability, heroes too
    if (ot.shield !== undefined) dmg *= (rel(b, 'strap') ? 0.9 : 1) * (rel(b, 'clanShield') ? 0.8 : 1);
    if (meleeClass(o.kind) && rel(b, 'mail')) dmg *= 0.8;
  }
  if (soldier(o) && rel(b, 'royalBanner') && b.units.some((h) => h.hero && h.side === o.side && alive(h) && ledBy(h, o))) dmg *= 0.85; // 왕의 군기: in a squad its hero leads
  if (ranged && cmd(b, o, 'breach') && cmdPace(b, o) === 'near') dmg *= 1 - Math.max(0, cv(b, COMMAND_FX.breach.arrow) - ((o.docSt?.advUntil ?? 0) > b.t ? o.docFx?.march?.arrow ?? 0 : 0)); // 돌파; 강행군 with it: the better of the two
  if (o.docFx) { // 교리: what it guards, on its own soldiers alone
    const f = o.docFx, s = o.docSt;
    let cut = -(f.taken ?? 0);
    if (f.hold && posted(b, o)) { cut += f.hold.cut; proc(o, 'holdGround'); }
    if (!ranged && f.meleeTaken) { cut += f.meleeTaken; proc(o, 'nearLine'); }
    if (ranged && f.march && (s?.advUntil ?? 0) > b.t) { cut += f.march.arrow; proc(o, 'forcedMarch'); }
    if (ranged && f.calmArrow && !foesNear(b, o, DOC_RULE.calmReach).length) { cut += f.calmArrow; proc(o, 'farLine'); }
    if (f.crowdCut && foesNear(b, o, BATTLE.unitRadius * 2 + 1.2).length >= DOC_RULE.crowdAt) { cut += f.crowdCut; proc(o, 'heavyHorse'); }
    dmg *= 1 - cut;
  }
  if (ranged && o.planted) { const d = dmg; dmg *= directionalGuard(arc, 1 - (ot.pavise ?? 0)); kept += d - dmg; } // 파비스: behind the planted board (no shield at all till then)
  if (ranged && !plain && o.side === 'ally' && ot.shield !== undefined && by.side !== o.side && alive(by) && relU(b, o, 'helm')) hurt(b, by, dmg * 0.3, o, false, true); // 되받는 방패: the arrow's sting goes back
  if (o.side === 'ally' && !o.hero && SHIELDED(o.kind) && o.hp < o.maxHp * 0.5 && relU(b, o, 'gateShield')) dmg *= 0.65; // 성문 방패
  if ((o.braceGuardUntil ?? 0) > b.t) dmg *= 0.7; // 창벽 군령
  if (!ranged && gearFx(o.equipment).meleeTaken) dmg *= 1 - gearFx(o.equipment).meleeTaken!; // 강철 마갑
  if (!ranged && o.side === 'ally' && o.arrows !== undefined) { // 궁기병, struck up close
    if (relU(b, o, 'steppeBanner') && b.t >= (o.windReady ?? 0)) { o.windUntil = b.t + 2; o.windReady = b.t + 6; b.events.push({ type: 'relic', relic: 'steppeBanner', id: o.id }); } // 초원의 바람 깃발
  }
  if (o.side === 'ally' && o.mixed && rel(b, 'mixedBanner')) dmg *= 1 - SQUAD_MAKE.mixedCut; // 혼성 군기
  if (o.side === 'ally' && rel(b, 'marshalBaton') && stillFor(b, o, 0.6)) dmg *= 0.75; // 원수의 지휘봉: holding still
  if (ranged && o.side === 'ally' && rel(b, 'wolfPelt') && !stillFor(b, o, 0.3)) dmg *= 0.65; // 칸의 늑대 가죽: on the move
  if (by.side === 'ally' && o.side === 'enemy') { // the boss spoils that sharpen the blow
    if ((b.tombUntil ?? 0) > b.t) dmg *= 1.2; // 왕릉의 군령패
    if (rel(b, 'drum') && (b.t < b.drumUntil || b.t < DRUM.start)) dmg *= 1 + DRUM.dmg; // 군악대 북
    if (by.pure && rel(b, 'pureBanner')) dmg *= 1 + SQUAD_MAKE.pureDmg; // 순혈 군기
    if (rel(b, 'crowCloak') && o.hp >= o.maxHp) dmg *= 1.6; // 까마귀 두목의 망토: the first blow on an untouched foe
    if (!ranged && by.ammo !== undefined && by.ammo <= 0 && relU(b, by, 'sandDrum')) dmg *= 1.2; // 모래 군주의 전고: the throwers, thrown dry, close in
    if (ranged && by.ammo === undefined && relU(b, by, 'royalBow') && stillFor(b, by, 0.6)) dmg *= 1.25; // 왕실 장궁: a steady loose
    if (!ranged && o.stun > 0 && relU(b, by, 'hammer')) dmg *= 1.3; // 명장의 망치: on the reeling
    if ((by.pikeUntil ?? 0) > b.t) dmg *= 1.2; // 백십자 장창 묶음
    if ((o.boltMarkUntil ?? 0) > b.t) dmg *= 1.2; // 철왕국 공성 쇠뇌: marked by a bolt
    if (!UNITS[by.kind].mounted && (o.lanceMarkUntil ?? 0) > b.t) dmg *= 1.3; // 사자 문장 마상창
    if (!plain && rel(b, 'ram')) { let n = 0; for (const x of b.units) if (x.side === by.side && alive(x) && d2(x, o) <= 2.6) n++; if (n >= 3) dmg *= 1.25; } // 파성추 쇠머리: hemmed in
    if (ranged && XBOWS.has(by.kind) && relU(b, by, 'siegeXbow')) o.boltMarkUntil = b.t + 3;
  }
  if ((o.frenzyUntil ?? 0) > b.t) dmg *= BOSS_OWN.jarl.frenzyTake; // 광전사 고함: no guard
  if (!ranged && o.sqOf !== undefined && Math.cos(Math.atan2(by.x - o.x, by.z - o.z) - o.facing) > 0.3) dmg *= BOSS_OWN.whiteCaptain.squareFront; // 장창 방진: the pikes' front
  if (by.gen?.duel?.id === o.id) dmg *= BOSS_OWN.lionCommander.duelDmg; // 결투 지목
  // 높은 안장: a camel rider over men on foot
  if (!ranged && by.side !== o.side) {
    if (bt.highSaddle && !ot.mounted) dmg *= HIGH_SADDLE.dealt;
    if (ot.highSaddle && !bt.mounted) dmg *= HIGH_SADDLE.taken;
  }
  // 거목 방벽: the great shield planted after standing a second, for itself and those close by
  // 방벽 묶음: 거목 방벽 (self 60%, near 50%) > 파비스 엄호 (30%) > 방패벽 (25%): only the strongest applies; no aura stacking. 파비스 세우기 (its own board) multiplies apart.
  if (ranged) {
    const near = (r: number, is: (w: Unit) => boolean) => b.units.filter((w) => w !== o && w.side === o.side && alive(w) && d2(w, o) <= r && is(w));
    const lee = (w: Unit, mul: number) => { const d = dmg; dmg *= directionalGuard(attackArc(w, by), mul); warden = w; spared = d - dmg; }; // what a planted shield keeps off a friend comes off that shield
    let w: Unit | undefined;
    if (ot.bigWall && stillFor(b, o, BIG_WALL.after)) { const d = dmg; dmg *= directionalGuard(arc, BIG_WALL.self); kept += d - dmg; }
    else if ((w = near(BIG_WALL.reach, (x) => !!kitOf(x).bigWall && stillFor(b, x, BIG_WALL.after) && attackArc(x, by) !== 'rear').sort((x, y) => ARC_SHARE[attackArc(y, by)] - ARC_SHARE[attackArc(x, by)])[0])) lee(w, BIG_WALL.near);
    else if ((w = near(PAVISE.coverReach, (x) => !!x.planted && !!kitOf(x).cover && d2(by, x) < d2(by, o) && attackArc(x, by) !== 'rear').sort((x, y) => kitOf(y).cover! - kitOf(x).cover!)[0])) lee(w, 1 - kitOf(w).cover!); // 파비스 엄호: in the lee of a planted board, the shooter on the far side
    else if (o.side === 'ally' && !ot.shieldWall && b.units.some((w) => w !== o && kitOf(w).shieldWall && alive(w) && w.side === o.side && d2(w, o) <= SHIELD_WALL_REACH)) dmg *= BATTLE.wallCut;
  }
  if (!plain && by.side !== o.side && ot.mounted) dmg *= 1 + (gearFx(by.equipment).antiHorse ?? 0); // 창날 덧쇠, 갈고리 창
  if (!plain && !ranged && by.side !== o.side && gearFx(o.equipment).thorns && alive(by)) hurt(b, by, dmg * gearFx(o.equipment).thorns!, o, false, true);
  if (!plain && by.side !== o.side && arc === 'front' && o.docFx && bearsFront(o)) { // 방패 교리: only what the shield faced
    const back = ranged ? o.docFx.arrowThorns : o.docFx.thorns;
    if (back && alive(by)) { proc(o, 'ironWall'); hurt(b, by, dmg * back * (by.gen || by.captain ? DOC_RULE.bossThorns : 1), o, false, true); }
    if (o.docFx.bash && o.docSt) o.docSt.bashOn = true;
  }
  if (!plain && !ranged && has(o, 'block') && Math.cos(Math.atan2(by.x - o.x, by.z - o.z) - o.facing) > 0 && b.rand() < 0.3) dmg = 0;
  // 수호자: a hero close by takes near a third of a soldier's blow
  if (!plain && o.side === 'ally' && !o.hero) {
    const g = b.units.find((h) => h.hero && alive(h) && h.side === o.side && has(h, 'guardian') && ledBy(h, o) && d2(h, o) <= 3 && h.hp >= h.maxHp * 0.4);
    if (g) { hurt(b, g, dmg * 0.25, by, ranged, true); dmg *= 0.75; }
    // 근위병 호위: one standing at its shoulder takes a share of the blow
    const k = o.kind === 'guardsman' ? null : b.units.find((w) => w.kind === 'guardsman' && alive(w) && w.side === 'ally' && d2(w, o) <= 1.6 && w.hp >= w.maxHp * 0.3);
    if (k) { const share = BATTLE.guardShare; hurt(b, k, dmg * share, by, ranged, true); dmg *= 1 - share; }
  }
  if (o.hp - dmg <= 0 && o.hero && o.side === 'ally' && rel(b, 'generalHelm') && b.cmd?.id === o.id && !o.helmSaved) { // 장군의 검은 투구: once a fight, the 총대장 holds on
    o.helmSaved = true;
    dmg = Math.max(0, o.hp - o.maxHp * 0.5);
    if (o.hp < o.maxHp * 0.5) { o.hp = o.maxHp * 0.5; dmg = 0; }
    b.events.push({ type: 'relic', relic: 'generalHelm', id: o.id });
  }
  if (o.hp - dmg <= 0 && has(o, 'lastStand') && !o.stood) { // a blow that would end it, once a battle: it holds on at 1 and nothing gets through for 5s
    o.stood = true;
    o.standUntil = b.t + 3;
    dmg = Math.max(0, o.hp - 1);
    b.events.push({ type: 'perk', id: o.id, perk: 'lastStand' });
  }
  // A nearby melee ally can screen a withdrawing comrade without needing to
  // win the usual nearest-target margin. Do not interrupt taunts or boss abilities.
  const old = o.foe;
  if (!plain && !ranged && dmg > 0 && o.side === 'enemy' && by.side === 'ally' && !o.gen &&
      !o.flee && old && old !== by && alive(old) && o.engagedFoe === old &&
      (o.tauntUntil ?? 0) <= b.t && withdrawing(old, o) && !withdrawing(by, o) &&
      !shooting(o, by) && inReach(o, by, b) && alive(by)) {
    o.foe = o.coveringFoe = by;
    o.think = 0;
  }
  if (dmg > 0 && ranged && o.guard && o.side === 'enemy' && by.side === 'ally' && b.mode === 'breach')
    b.fortThreat = { attacker: by, until: b.t + MODE.sortieTime };
  dmg = pledge(b, o, dmg);
  if (dmg > 0 && b.tally && o.side !== by.side) { // a pledge or a last stand already taken off: what truly got through
    const got = Math.min(dmg, Math.max(0, o.hp));
    by.dealt = (by.dealt ?? 0) + got; o.got = (o.got ?? 0) + got;
    if (o.side === 'ally') recordDamage(b.tally, by, o.kind, ranged, plain ? undefined : arc, got, b.t);
  }
  if (o.side === 'ally' && !o.hero && dmg > 0 && !ranged && o.side !== by.side) o.meleeTaken = (o.meleeTaken ?? 0) + Math.min(dmg, Math.max(0, o.hp)); // 활약: 전열 유지
  o.hp -= dmg;
  if (o.side === 'ally' && !o.hero && dmg > 0) o.lowHp = Math.min(o.lowHp ?? 1, Math.max(0, o.hp) / o.maxHp); // 활약: 위기 생환
  if (o.side === 'ally' && !o.hero && o.hp > 0 && o.hp < o.maxHp * 0.25 && !o.rumDrunk && (b.rumCups ?? 0) < 3 && rel(b, 'rumKeg')) { // 붉은돛 럼주통: three cups a fight, one to a soldier
    o.rumDrunk = true; b.rumCups = (b.rumCups ?? 0) + 1; o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.25);
    b.events.push({ type: 'relic', relic: 'rumKeg', id: o.id });
  }
  if (!plain && dmg > 0 && by.side === 'ally' && o.side === 'enemy') {
    if (!ranged && by.side === 'ally' && soldier(by) && rel(b, 'jarlMace') && mauls(by.kind) && (by.maceHits = (by.maceHits ?? 0) + 1) >= 3 && (o.mauledAt ?? -9) + 3 <= b.t) { // 족장의 철퇴: an axe or hammer's every third blow
      by.maceHits = 0; o.mauledAt = b.t;
      o.stun = Math.max(o.stun, 0.8 * (o.gen ? 0.5 : 1));
      b.events.push({ type: 'relic', relic: 'jarlMace', id: by.id });
    }
    if (ranged && by.ammo === undefined && relU(b, by, 'khanBow') && b.rand() < 0.2) o.slowUntil = b.t + 1; // 칸의 뿔활
  }
  b.events.push({ type: 'hit', id: o.id, by: by.id, dmg, ranged });
  if (!plain && !ranged && arc === 'rear' && o.hp > 0 && by.side === 'ally' && !b.even) breakRank(b, o, by);
  else if (!plain && !ranged && arc === 'rear' && o.hp > 0 && WITS.backStun && hasWit(b, 'flank') && by.side === 'enemy' && o.side === 'ally' && soldier(o) && pinnedBy(o) && pinnedBy(o) !== by && b.t - (o.brokeAt ?? -99) >= WITS.backEvery) { // 뒤를 잡힘 (승천 3): the same blow in the back, on the one man
    o.brokeAt = b.t; o.stun = Math.max(o.stun, WITS.backStun); o.openTill = b.t + WITS.backStun; b.events.push({ type: 'counter', id: o.id, word: '뒤를 잡힘!' });
  }
  if (kept > 0 && o.hp > 0) wearShield(b, o, kept, by, ranged);
  if (warden && by.side !== o.side) wearShield(b, warden, spared, by, ranged);
  if (!plain && !ranged && o.docFx && o.docSt && o.hp > 0 && o.side !== by.side) { // 교리: what being struck up close brings on
    const f = o.docFx, s = o.docSt;
    if (f.slip && b.t >= (o.windReady ?? 0)) { o.windUntil = b.t + 2; o.windReady = b.t + 8; } // 전진 배치
    if (f.riposte && o.stun <= 0 && alive(by) && b.t >= (s.riposteAt ?? 0) && b.rand() < f.riposte) { // 받아치기
      s.riposteAt = b.t + DOC_RULE.riposteEvery; proc(o, 'riposte');
      if (f.riposteEva) s.evaUntil = b.t + DOC_RULE.evaFor;
      b.events.push({ type: 'attack', id: o.id, target: by.id }, { type: 'counter', id: o.id, word: '받아치기!' });
      hurt(b, by, UNITS[o.kind].dmg * o.power * DOC_RULE.riposteDmg, o, false);
    }
  }
  // a heavy melee blow sends the target sliding back, by its weight; drift() keeps it off cliffs
  const firm = has(o, 'unyielding') && o.hp < o.maxHp * 0.5;
  if (!plain && !firm && o.hp > 0 && !ranged && (dmg >= BATTLE.heavyHit || MACE_KINDS.has(by.kind)))
    shove(o, o.x - by.x, o.z - by.z, BATTLE.knockback * Math.min(1.5, Math.max(MACE_KINDS.has(by.kind) ? 0.7 : 0, dmg / BATTLE.heavyHit)), by);
  if (baseOf(o.kind) === 'shaman' && by.side !== o.side && dmg > 0) o.hushUntil = b.t + FOES.raiseHush;
  if (o.hp <= 0 && !o.fallen) {
    o.hp = 0;
    o.fallen = true;
    if (o.side === 'enemy' && by.side === 'ally') {
      const remaining = b.units.some((u) => u.side === 'enemy' && alive(u));
      if (!b.goal && ((!remaining && b.wave >= b.waves.length) || (b.boss && !!o.gen))) b.events.push({ type: 'finisher', id: o.id, by: by.id, ranged });
    }
    // a shaman down: those it called back up fall with it, for good
    if (baseOf(o.kind) === 'shaman') for (const r of b.units) if (r.raisedBy === o.id && alive(r)) { r.hp = 0; r.fallen = true; b.events.push({ type: 'fall', id: r.id }); }
    if (o.side === 'ally' && !o.summoned) { b.fury++; if (rel(b, 'bloodFlag') && b.fury <= 5) b.events.push({ type: 'relic', relic: 'bloodFlag' }); }
    if (by.blood && alive(by) && by.hp < by.maxHp) { by.hp = Math.min(by.maxHp, by.hp + by.maxHp * TRAIT_FX.bloodHeal); b.events.push({ type: 'counter', id: by.id, word: '피에 굶주림' }); }
    if (!plain && !ranged && !o.summoned && o.side === 'enemy' && by.side === 'ally') {
      if (rel(b, 'crownHelm') && (b.helmReady ?? 0) <= b.t) {
        const slowed = b.units.filter((x) => alive(x) && x.side === 'ally' && (x.stun > 0 || (x.slowUntil ?? 0) > b.t));
        if (slowed.length) {
          for (const x of slowed) { x.stun = 0; x.slowUntil = 0; }
          b.helmReady = b.t + 10;
          b.events.push({ type: 'counter', id: by.id, word: '재집결' });
        }
      }
    }
    if (!o.summoned) by.kills++; // a summoned foe pays nothing: no gold, no experience
    { const t = o.foe; // 활약: 아군 보호 — the foe was on a bowman, a hero or a comrade near death
      if (by.side === 'ally' && !by.hero && o.side === 'enemy' && !o.summoned && t && t !== by && t.side === 'ally' && !t.fallen && !UNITS[o.kind].ranged && d2(o, t) <= DEEDS.saveReach ** 2 && (UNITS[t.kind].ranged || t.hero || t.hp < t.maxHp * DEEDS.nearDeath)) by.saves = (by.saves ?? 0) + 1; }
    if (!ranged && by.side === 'ally' && !by.hero && meleeClass(by.kind) && relU(b, by, 'battleSheath')) by.sheathUntil = b.t + 3; // 백전의 칼집
    if (!plain && by.docFx && by.docSt && o.side !== by.side) { // 교리: what a kill brings on
      const f = by.docFx, s = by.docSt;
      if (!ranged && f.firstAgain) s.again = true;
      if (!ranged && f.duelKeep && s.duelId === o.id) { s.keep = (s.duelN ?? 0) / 2; s.duelId = undefined; }
      if (f.killSpeed) { s.killUntil = b.t + DOC_RULE.killFor; proc(by, 'lightHorse'); }
      if (s.finishing && f.finishAgain) by.cd = Math.min(by.cd, 0.15);
      if (ranged && f.reload) { by.cd = Math.min(by.cd, 0.15); proc(by, 'quickLoad'); }
    }
    if (b.felled && o.side === 'enemy' && by.side === 'ally' && !o.summoned && !by.summoned && !o.gen && !o.captain && !o.marked) b.felled.push({ kind: o.kind, tier: o.tier });
    if (has(by, 'momentum')) // 함성: the hero's kill fires up the blades around it
      for (const a of b.units) if (!a.hero && alive(a) && a.side === by.side && ledBy(by, a) && !UNITS[a.kind].ranged && d2(a, by) <= 4) a.rallyUntil = b.t + 5;
    if (!o.summoned) for (const a of b.units) if (a !== by && alive(a) && a.side === by.side && d2(a, o) <= CAMPAIGN.nearRadius) a.near++;
    // the killing blow throws the body: further for a heavy blow and a light body, a little for an arrow
    const dx = o.x - by.x, dz = o.z - by.z, l = Math.hypot(dx, dz) || 1;
    const H = BATTLE.homerun, homer = !ranged && dmg >= BATTLE.heavyHit * H.ratio && massOf(o) <= H.maxMass;
    const fly = o.sea ? 0 : (0.75 + 0.5 * b.rand()) * (homer ? H.fly : Math.min(BATTLE.launchMax, (BATTLE.launch * Math.min(2.5, Math.max(0.3, dmg / BATTLE.heavyHit)) * (ranged ? 0.35 : 1)) / massOf(o)));
    o.kv = undefined;
    const x0 = o.x, z0 = o.z;
    for (let s = 0.3; s < fly + 0.3; s += 0.3) {
      const px = x0 + (dx / l) * Math.min(s, fly), pz = z0 + (dz / l) * Math.min(s, fly);
      if (!tileAt(b, px, pz)) { o.x = px; o.z = pz; o.sea = true; o.raised = true; b.events.push({ type: 'sea', id: o.id }); break; } // over the shore: into the sea
      place(b, o, px, pz); // tile by tile, stopped by a cliff
    }
    b.events.push({ type: 'fall', id: o.id, fly: Math.hypot(o.x - x0, o.z - z0), ...(homer ? { homer: true } : {}) });
    fell(b, o, by);
  }
}

/** 대열 붕괴: a foe busy with one of ours to its front and struck from behind reels, and the nearest of its rank in the fight with it. */
function breakRank(b: Battle, o: Unit, by: Unit) {
  const held = (x: Unit) => !!x.engagedFoe && alive(x.engagedFoe) && x.engagedFoe !== by;
  const ready = (x: Unit) => x.side === 'enemy' && alive(x) && !x.gen && x.rising <= 0 && (x.brokeAt ?? -99) + BATTLE.routEvery <= b.t;
  if (!ready(o) || !held(o)) return;
  const horse = UNITS[by.kind].mounted ? BATTLE.routHorse : 1; // riders in the back of a line scatter more of it
  const rank = b.units.filter((x) => x !== o && ready(x) && held(x) && d2(x, o) <= BATTLE.routReach * horse).sort((p, q) => d2(p, o) - d2(q, o)).slice(0, Math.round(BATTLE.routMax * horse) - 1);
  for (const x of [o, ...rank]) { x.brokeAt = b.t; x.stun = Math.max(x.stun, BATTLE.routStun); x.openTill = b.t + BATTLE.routStun; }
  b.events.push({ type: 'counter', id: o.id, word: '대열 붕괴!' });
}

/** A fall: when a leader (or a banner, a horn) goes down its band breaks its march, and the men near it lose their heads a moment. */
function fell(b: Battle, o: Unit, by: Unit) {
  if (o.side === 'ally' || by.side !== 'ally') return;
  if (o.leader && o.band !== undefined) breakBand(b, o.band);
  if (!(o.leader || o.captain || UNITS[o.kind].herald)) return;
  const men = b.units.filter((x) => x.side === 'enemy' && alive(x) && !x.gen && x.rising <= 0 && d2(x, o) <= BATTLE.leadReach);
  for (const x of men) { x.stun = Math.max(x.stun, BATTLE.leadStun); x.openTill = b.t + BATTLE.leadStun; }
  if (men.length) b.events.push({ type: 'counter', id: men[0].id, word: '지휘관 전사!' });
}

/** Set the 진형 of some allies, and have them form it up where they stand now. */
export function setFormation(b: Battle, ids: number[], f: Formation) {
  const us = b.units.filter((u) => u.side === 'ally' && ids.includes(u.id) && alive(u));
  if (!us.length) return;
  for (const u of us) u.form = f;
  // an order under way stands: those sent at a foe keep after it; those on the march take the new shape where they were sent
  const going = us.filter((u) => !(u.target && alive(u.target)));
  if (!going.length) return;
  const marching = going.filter((u) => u.march && u.post);
  if (marching.length * 2 > going.length) {
    const dest = { x: marching.reduce((a, u) => a + u.post!.x, 0) / marching.length, z: marching.reduce((a, u) => a + u.post!.z, 0) / marching.length };
    const fight = marching.filter((u) => u.amove).length * 2 > marching.length, patrols = new Map(going.map((u) => [u, u.patrol]));
    order(b, going.map((u) => u.id), dest, false, fight, false, true);
    for (const [u, p] of patrols) if (p) { u.patrol = p; u.amove = true; }
    return;
  }
  // where they stand: their middle, or the nearest of them to it when the middle is off the island
  const mid = { x: us.reduce((a, u) => a + u.x, 0) / us.length, z: us.reduce((a, u) => a + u.z, 0) / us.length };
  const at = tileAt(b, mid.x, mid.z) && !tileAt(b, mid.x, mid.z)!.wall ? mid : us.reduce((a, u) => (d2(u, mid) < d2(a, mid) ? u : a));
  order(b, going.map((u) => u.id), { x: at.x, z: at.z }, false, false, false, true);
}

/** The shape a group takes: the one most of them keep. */
function groupForm(us: Unit[]): Formation {
  const n = new Map<Formation, number>();
  for (const u of us) n.set(u.form ?? 'base', (n.get(u.form ?? 'base') ?? 0) + 1);
  return [...n].sort((a, c) => c[1] - a[1])[0][0];
}

export function result(b: Battle): BattleResult {
  // only those the army keeps: a raised body or a hired man (no army id) earns nothing and is not counted after the fight
  const allies = b.units.filter((u) => u.side === 'ally' && !u.summoned && u.armyId > 0);
  return {
    won: !!b.won,
    kills: new Map([...allies.filter((u) => !u.hero).map((u): [number, number] => [u.armyId, u.kills])]),
    xp: new Map(allies.filter((u) => !u.hero).map((u) => [u.armyId,
      Math.round(CAMPAIGN.participationXp + u.kills * CAMPAIGN.xpPerKill + u.near * CAMPAIGN.xpNear)])),
    heroKills: new Map(allies.filter((u) => u.hero).map((u) => [u.armyId, u.kills])),
    fallen: allies.filter((u) => u.fallen && !u.hero && !(u.sea && u.hp > 0)).map((u) => u.armyId), // a swimmer lived
    fallenHeroes: allies.filter((u) => u.fallen && u.hero).map((u) => u.armyId),
    ...(b.mercs ? { mercs: { n: b.mercs.kinds.length, came: !!b.mercs.arrived, lost: b.units.filter((u) => u.merc && u.fallen && !u.fled).length, routed: !!b.mercs.routed, alive: b.units.filter((u) => u.merc && alive(u)).map((u) => u.kind) } } : {}),
    ...(b.shrine ? { shrine: b.shrine.hp / b.shrine.max } : {}),
    ...(b.sig?.gold ? { sigGold: b.sig.gold } : {}),
    ...(b.huts?.length ? { huts: [b.huts.filter((h) => h.hp > 0).length, b.huts.length] as [number, number] } : {}),
    ...(b.felled ? { felled: b.felled } : {}),
    ...(() => { const deeds = new Map(allies.filter((u) => !u.hero).map((u) => [u.armyId, deedsOf(u)] as [number, Deeds]).filter(([, d]) => d.stops || d.saves || d.held || d.clutch)); return deeds.size ? { deeds } : {}; })(),
    ...(b.docs ? { docs: b.docs } : {}),
  };
}

/** 활약: what one soldier did in this fight beyond its kills (army.ts DEEDS sets the bars). */
const deedsOf = (u: Unit): Deeds => ({
  stops: u.stops ?? 0, saves: u.saves ?? 0,
  held: !u.fallen && !UNITS[u.kind].ranged && (u.meleeTaken ?? 0) >= u.maxHp * DEEDS.held,
  clutch: !u.fallen && (u.lowHp ?? 1) < DEEDS.clutch,
});
/** For the tests: one blow of u on o, as in a fight. */
export const strikeFor = (b: Battle, u: Unit, o: Unit) => strike(b, u, o);
/** For the tests: how much longer than usual u takes between blows (below 1: quicker). */
export const paceFor = (b: Battle, u: Unit, shoot = false) => pace(b, u, shoot);

