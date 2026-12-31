// 병종 특수 기술: what a kind's stats do in a fight, with the real numbers, for the codex and the roster.
import { baseOf, BIG_WALL, THROUGH, KILL_RUSH, TAUNT_REACH, SHIELD_WALL_REACH, RAGE, PIKE_RANK, HIGH_SADDLE, WOLF_BANNER, HOUNDS, LASSO, FOES, PAVISE, BATTLE, FOE_KIT, RAID, TACTICS, UNITS, type UnitKind } from './data.ts';

export type SkillKey = 'pavise' | 'cover' | 'shield' | 'guard' | 'pierce' | 'trueAim' | 'shieldBreak' | 'cleave' | 'charge' | 'antiCharge' | 'mounted'
  | 'xbow' | 'flank' | 'stunHit' | 'slowHit' | 'through' | 'killRush' | 'breakaway' | 'rage' | 'volley' | 'throw' | 'quiver' | 'closeIn'
  | 'skirt' | 'kite' | 'pikeRank' | 'wall' | 'drill' | 'herald' | 'recharge' | 'flees' | 'taunt' | 'highSaddle' | 'bigWall' | 'escort' | 'shieldWall' | 'rally' | 'lasso' | 'hounds' | 'raise';

const pct = (v: number) => `${Math.round(v * 100)}%`;
const cut = (mul: number) => `${Math.round((1 - mul) * 100)}%`;

/** Every skill: its name and what it does in general (the 기술 codex). The numbers that differ by kind are in skillsOf. */
export const SKILL_INFO: Record<SkillKey, { name: string; about: string }> = {
  shield: { name: '방패', about: '화살·투척 무기에 받는 피해가 줄어든다. 병종마다 줄어드는 정도가 다르다.' },
  guard: { name: '방패 막기', about: '근접 공격으로 받는 피해가 줄어든다.' },
  pierce: { name: '관통', about: '공격할 때 상대 방어력의 일부를 무시한다. 중갑 상대에 강하다.' },
  trueAim: { name: '명궁', about: '화살이 상대의 회피를 무시하고 명중률 그대로 맞는다.' },
  shieldBreak: { name: '방패 깨기', about: '방패를 든 상대에게 피해가 배로 들어간다.' },
  cleave: { name: '휩쓸기', about: `근접 공격이 대상 옆의 적까지 함께 벤다. 추가로 맞는 적은 ${pct(TACTICS.cleaveDmg)} 피해.` },
  charge: { name: '돌격', about: `기병은 평지에서 달려와 친 타격이 ×${BATTLE.chargeHitMul}이고 회피할 수 없음, 보병 돌격은 첫 타격이 ×${BATTLE.footChargeHitMul}. 돌격 저지 병종에게 막히면 ${BATTLE.chargeStun}초 멈춘다.` },
  antiCharge: { name: '돌격 저지', about: `달려오는 돌격을 멈춰 세우고, 돌격해 온 상대에게 반격 피해 ×${BATTLE.spearVsChargeMul}.` },
  xbow: { name: '쇠뇌', about: '쇠뇌로 쏜다. 볼트가 묵직하고 장전이 느리다. 쇠뇌 장비와 유물의 효과를 받는다.' },
  mounted: { name: '기마', about: `이동이 빠르지만 비탈에서는 ${pct(BATTLE.slopeSlow)} 느려진다.` },
  flank: { name: '측면 공격', about: '상대의 옆이나 뒤를 치면 피해가 배로 들어간다.' },
  stunHit: { name: '경직', about: '때릴 때마다 상대를 잠깐 멈춰 세운다.' },
  slowHit: { name: '다리 걸기', about: '때릴 때마다 상대의 이동을 잠깐 절반으로 늦춘다. 달려오던 돌격도 끊긴다. 장수와 우두머리에게는 듣지 않는다.' },
  through: { name: '꿰뚫는 볼트', about: `볼트가 맞은 적을 지나 바로 뒤의 적까지 꿰뚫는다. 뒤의 적은 ${pct(THROUGH.share)} 피해.` },
  killRush: { name: '그림자 걸음', about: `적을 쓰러뜨리면 잠깐 이동이 ${Math.round((KILL_RUSH.move - 1) * 100)}% 빨라지고 공격 간격이 ${cut(KILL_RUSH.pace)} 짧아진다.` },
  breakaway: { name: '빠졌다 치기', about: '화살을 다 쓰면 붙은 적에게서 먼저 빠져나간 뒤 칼을 들고 돌아온다. 직접 명령을 받는 동안에는 명령을 따른다.' },
  rage: { name: '분노', about: `체력이 ${pct(RAGE.at)} 아래로 떨어지면 공격 간격이 ${cut(RAGE.pace)} 짧아지고 회피가 +${RAGE.eva} 오른다. 광전사는 체력 ${pct(RAGE.berserkerAt)} 아래부터 공격 간격 ${cut(RAGE.berserkerPace)} 단축.` },
  volley: { name: '연사', about: '한 번 쏠 때 화살이나 투창을 두 발 날린다.' },
  throw: { name: '투척', about: '정해진 횟수만큼 던진 뒤, 다 쓰거나 적이 붙으면 칼을 뽑아 근접전을 한다.' },
  quiver: { name: '화살통', about: '화살을 다 쓰면 칼을 뽑아 치고 빠지며, 적에게서 떨어져 화살을 절반 채우면 다시 활을 든다.' },
  closeIn: { name: '근접 전환', about: '적이 가까이 붙으면 활·쇠뇌 대신 칼로 싸운다.' },
  skirt: { name: '치고 빠지기', about: `때린 뒤 ${FOE_KIT.skirtTime}초 동안 물러난다.` },
  kite: { name: '견제', about: `던질 것이 남아 있을 때 보병이 ${FOE_KIT.kiteReach} 안으로 붙으면 ${FOE_KIT.kiteTime}초 물러나며 던진다.` },
  pikeRank: { name: '장창 대열', about: `같은 방향을 보는 장창 대열 병종 ${PIKE_RANK.allies}명 이상이 ${PIKE_RANK.reach} 거리 안에 있으면 정면 근접 공격 +${Math.round((PIKE_RANK.front - 1) * 100)}%, 정면에서 받는 근접 피해 -${cut(PIKE_RANK.take)}.` },
  taunt: { name: '도발', about: '가까이 있는 근접 적(장군 제외)이 다른 병사보다 이 병사를 먼저 노린다.' },
  highSaddle: { name: '높은 안장', about: `보병에게 주는 근접 피해 +${Math.round((HIGH_SADDLE.dealt - 1) * 100)}%, 보병에게 받는 근접 피해 -${cut(HIGH_SADDLE.taken)}. 기병끼리는 효과 없음.` },
  pavise: { name: '파비스 세우기', about: `${PAVISE.after}초 서 있으면 등의 파비스를 앞에 세운다. 세운 동안 받는 화살·투척 피해가 줄고(종사 50%, 석궁병 60%, 근위대 70%) 방어력 +${PAVISE.def}. 세우기 전에는 방패 효과가 없다. 자기 방패라 방벽 효과(거목 방벽·파비스 엄호·방패벽)와는 따로 곱해진다. 이동 명령을 받으면 ${PAVISE.stow}초 동안 파비스를 등에 멘 뒤 움직인다.` },
  cover: { name: '파비스 엄호', about: `파비스를 세운 동안, ${PAVISE.coverReach} 거리 안에서 그 뒤에 선 아군(쏘는 적 반대편)이 받는 화살·투척 피해가 줄어든다(근위대 30%). 방벽 효과(거목 방벽·파비스 엄호·방패벽)는 서로 중첩되지 않고 가장 강한 하나만 적용(거목 방벽 > 파비스 엄호 > 방패벽).` },
  bigWall: { name: '거목 방벽', about: `${BIG_WALL.after}초 이상 멈춰 서면 큰 방패를 땅에 박는다. 자신이 받는 화살·투척 피해 -${cut(BIG_WALL.self)}, ${BIG_WALL.reach} 거리 안 아군 -${cut(BIG_WALL.near)}. 방벽 효과(거목 방벽·파비스 엄호·방패벽)는 서로 중첩되지 않고 가장 강한 하나만 적용.` },
  escort: { name: '호위', about: `가까이 있는 아군이 맞으면 그 피해의 ${pct(BATTLE.guardShare)}를 대신 받는다(체력 30% 이상일 때).` },
  shieldWall: { name: '방패벽', about: `${SHIELD_WALL_REACH} 거리 안 방패벽 병종이 아닌 아군의 화살·투척 피해 ${cut(BATTLE.wallCut)} 감소. 방벽 효과(거목 방벽·파비스 엄호·방패벽)는 서로 중첩되지 않고 가장 강한 하나만 적용.` },
  rally: { name: '기수 깃발', about: `반경 ${WOLF_BANNER.reach} 안 같은 편 기병의 이동 속도 +${Math.round((WOLF_BANNER.pace - 1) * 100)}%.` },
  lasso: { name: '올가미', about: `${LASSO.every}초마다(첫 던지기는 ${LASSO.first}초 뒤) ${LASSO.reach} 거리 안에서 홀로 떨어진 병사(장수 제외)를 ${LASSO.pull} 거리 끌어당겨 ${LASSO.stun}초 쓰러뜨린다.` },
  hounds: { name: '사냥개 풀기', about: `적이 ${HOUNDS.wake} 거리 안에 들어오면 사냥개 ${HOUNDS.count}마리를 풀어놓는다(한 번만).` },
  raise: { name: '망자 일으키기', about: `${FOES.raiseEvery}초마다 ${FOES.raiseRadius} 거리 안의 쓰러진 아군 하나를 체력 ${pct(FOES.raiseHp)}로 다시 일으킨다. 맞으면 ${FOES.raiseHush}초 동안 주문이 끊기고, 쓰러지면 일으킨 망자도 함께 쓰러진다.` },
  wall: { name: '방패 밀집', about: `붙어 선 방패병마다 방어력 +1 (최대 +${FOE_KIT.wallMax}).` },
  drill: { name: '일제사격', about: `쇠뇌병 ${FOE_KIT.drillCount}명 이상이 ${FOE_KIT.drillReach} 안에 모이면 사격 피해가 오른다.` },
  herald: { name: '지휘', about: `반경 ${RAID.hornReach} 안의 같은 편 공격 간격이 ${cut(RAID.hornPace)} 짧아진다.` },
  recharge: { name: '재돌격', about: `${BATTLE.footChargeRun}만큼 다시 달리면 또 돌격 타격을 넣는다.` },
  flees: { name: '도주', about: '부대가 무너지면 싸움을 버리고 배나 진영으로 달아난다.' },
};

/** 쇠뇌를 쏘는 병종: the 「쇠뇌」 ability (장비·유물·장수 기술이 이것으로 판정). */
export const XBOW_KINDS = new Set<UnitKind>(['heroBuckler', 'alpineRetainer', 'alpineHalberd', 'alpineGuard', 'crossbow', 'arbalest', 'siegeArbalest', 'repeater', 'paviseGuard', 'heroXbow', 'marshCrossbow', 'crownCrossbow', 'ironXbow', 'heavyXbow', 'whiteXbow', 'whiteVeteranXbow', 'whitePavise', 'ironRetainer', 'ironOathguard', 'ironHouseGuard']);
const skillSets = new Map<UnitKind, Set<SkillKey>>();
/** Whether a kind has an ability (방패, 돌격 저지, 쇠뇌, 기마, 투척, ...): what 전용 장비, 유물 and 장수 기술 go by. */
export function hasSkill(k: UnitKind, key: SkillKey): boolean {
  let s = skillSets.get(k);
  if (!s) { s = new Set(skillsOf(k).map((x) => x.key)); skillSets.set(k, s); }
  return s.has(key);
}
/** The order skills are shown in, the ones allies can have first. */
export const SKILL_LIST = Object.keys(SKILL_INFO) as SkillKey[];

/** One kind's skills, each with its own numbers. */
export interface UnitSkill { key: SkillKey; name: string; text: string; val?: number }
/** How a skill's number reads, one kind's value or the range over many (the 도감's 수치 범위). Skills with none have fixed numbers. */
export const SKILL_RANGE: Partial<Record<SkillKey, (lo: number, hi: number) => string>> = {
  shield: (lo, hi) => `원거리 피해 ${span(lo, hi, '%')} 감소`,
  guard: (lo, hi) => `근접 피해 ${span(lo, hi, '%')} 감소`,
  pierce: (lo, hi) => `방어력 ${span(lo, hi, '%')} 무시`,
  shieldBreak: (lo, hi) => `방패 든 상대에게 ×${span(lo, hi)}`,
  cleave: (lo, hi) => `옆의 적 ${span(lo, hi, '명')}`,
  flank: (lo, hi) => `옆·뒤 공격 ×${span(lo, hi)}`,
  stunHit: (lo, hi) => `상대 ${span(lo, hi, '초')} 멈춤`,
  slowHit: (lo, hi) => `상대 ${span(lo, hi, '초')} 느려짐`,
  through: (lo, hi) => `뒤의 적 ${span(lo, hi, '명')}`,
  killRush: (lo, hi) => `처치 뒤 ${span(lo, hi, '초')}`,
  volley: (lo, hi) => `한 번에 ${span(lo, hi, '발')}`,
  throw: (lo, hi) => `투척 ${span(lo, hi, '회')}`,
  quiver: (lo, hi) => `화살 ${span(lo, hi, '발')}`,
  closeIn: (lo, hi) => `근접 공격력 ${span(lo, hi)}`,
  drill: (lo, hi) => `사격 피해 ×${span(lo, hi)}`,
};
const span = (lo: number, hi: number, unit = '') => lo === hi ? `${lo}${unit}` : `${lo}${unit} ~ ${hi}${unit}`;
/** One kind's value of a skill, in the units SKILL_RANGE reads. */
export function skillValue(k: UnitKind, key: SkillKey): number | undefined {
  const st = UNITS[k], r = (v: number) => Math.round(v * 100) / 100;
  switch (key) {
    case 'shield': return st.shield === undefined ? undefined : Math.round((1 - st.shield) * 100);
    case 'guard': return st.guard === undefined ? undefined : Math.round((1 - st.guard) * 100);
    case 'pierce': { const v = Math.max(st.pierce ?? 0, st.meleePierce ?? 0); return v ? Math.round(v * 100) : undefined; }
    case 'shieldBreak': return st.shieldBreak && r(st.shieldBreak);
    case 'cleave': return st.cleave;
    case 'flank': return st.flank && r(st.flank);
    case 'stunHit': return st.stunHit && r(st.stunHit);
    case 'slowHit': return st.slowHit && r(st.slowHit);
    case 'through': return st.through;
    case 'killRush': return st.killRush;
    case 'volley': return st.volley;
    case 'throw': return st.ammo;
    case 'quiver': return st.quiver;
    case 'closeIn': return st.melee?.dmg;
    case 'drill': return st.drill && r(st.drill);
    default: return undefined;
  }
}

export function skillsOf(k: UnitKind): UnitSkill[] {
  const st = UNITS[k], out: UnitSkill[] = [];
  const add = (key: SkillKey, text: string, name = SKILL_INFO[key].name) => out.push({ key, name, text, val: skillValue(k, key) });
  if (st.shield !== undefined) add('shield', `화살·투척 피해 ${cut(st.shield)} 감소 (받는 피해 ${pct(st.shield)})`);
  if (st.guard) add('guard', `근접 피해 ${cut(st.guard)} 감소 (받는 피해 ${pct(st.guard)})`);
  if (st.meleePierce !== undefined) add('pierce', `사격은 방어력 ${pct(st.pierce ?? 0)}, 근접은 ${pct(st.meleePierce)} 무시`);
  else if (st.pierce) add('pierce', `상대 방어력 ${pct(st.pierce)} 무시`, st.origin === 'noble' ? '철퇴' : SKILL_INFO.pierce.name);
  if (st.trueAim) add('trueAim', '화살이 상대 회피를 무시');
  if (st.shieldBreak) add('shieldBreak', `방패 든 상대에게 피해 ×${st.shieldBreak}`);
  if (st.cleave) add('cleave', `대상 옆의 적 ${st.cleave}명까지 ${pct(TACTICS.cleaveDmg)} 피해`);
  if (st.charge) add('charge', st.mounted ? `평지에서 달려와 친 타격 ×${BATTLE.chargeHitMul}, 회피 불가. 돌격 저지에 막히면 ${BATTLE.chargeStun}초 멈춤` : `첫 타격 ×${BATTLE.footChargeHitMul}`);
  if (st.recharge) add('recharge', `${BATTLE.footChargeRun}만큼 다시 달리면 또 돌격`);
  if (st.antiCharge) add('antiCharge', `돌격을 멈추고 돌격해 온 상대에게 반격 ×${BATTLE.spearVsChargeMul}`);
  if (XBOW_KINDS.has(k)) add('xbow', '쇠뇌로 쏨. 쇠뇌 장비·유물 적용');
  if (st.mounted) add('mounted', `이동이 빠름. 비탈에서 ${pct(BATTLE.slopeSlow)} 느려짐`);
  if (st.flank) add('flank', `옆·뒤를 치면 피해 ×${st.flank}`);
  if (st.stunHit) add('stunHit', `맞은 상대 ${st.stunHit}초 멈춤`);
  if (st.slowHit) add('slowHit', `맞은 상대 ${st.slowHit}초간 이동 절반`);
  if (st.through) add('through', `뒤의 적 ${st.through}명까지 ${pct(THROUGH.share)} 피해`);
  if (st.killRush) add('killRush', `처치하면 ${st.killRush}초간 이동 +${Math.round((KILL_RUSH.move - 1) * 100)}%, 공격 간격 -${cut(KILL_RUSH.pace)}`);
  if (st.breakaway) add('breakaway', '화살을 다 쓰면 빠졌다가 칼로 돌아와 침');
  if (st.rage) add('rage', SKILL_INFO.rage.about);
  if (st.volley && st.volley > 1) add('volley', `한 번에 ${st.volley}발`);
  if (st.ammo) add('throw', `${st.ammo}회 던진 뒤, 또는 적이 붙으면 칼 (근접 공격력 ${st.melee!.dmg}), 투척 적중 시 경직 ${st.throwStun ?? BATTLE.throwStun}초`);
  else if (st.quiver) add('quiver', `화살 ${st.quiver}발. 다 쓰면 칼로 치고 빠짐 (근접 공격력 ${st.melee!.dmg}), 떨어져서 절반 채우면 다시 활`);
  else if (st.closeIn) add('closeIn', `적이 ${st.closeIn} 안으로 붙으면 칼 (근접 공격력 ${st.melee!.dmg})`);
  if (st.skirt) add('skirt', SKILL_INFO.skirt.about);
  if (st.kite) add('kite', SKILL_INFO.kite.about);
  if (st.pikeRank) add('pikeRank', SKILL_INFO.pikeRank.about);
  if (k === 'ironwall') add('taunt', `${TAUNT_REACH} 거리 안의 근접 적(장군 제외)이 다른 병사보다 이 병사를 먼저 노림`); // battle.ts: the dead close by go for it first
  if (st.highSaddle) add('highSaddle', `보병에게 근접 피해 ×${HIGH_SADDLE.dealt}, 보병에게 받는 근접 피해 ×${HIGH_SADDLE.taken}`);
  if (st.pavise) add('pavise', `${PAVISE.after}초 서 있으면 파비스를 세운 동안만 화살·투척 피해 -${pct(st.pavise)}, 방어력 +${PAVISE.def}. 이동 시 ${PAVISE.stow}초 회수`); // battle.ts: 파비스
  if (st.cover) add('cover', `파비스 뒤 ${PAVISE.coverReach} 거리 안 아군 화살·투척 피해 ${pct(st.cover)} 감소 (거목 방벽·방패벽과 중첩 없음)`);
  if (st.bigWall) add('bigWall', `${BIG_WALL.after}초 멈추면 자신 원거리 피해 -${cut(BIG_WALL.self)}, ${BIG_WALL.reach} 거리 안 아군 -${cut(BIG_WALL.near)} (파비스 엄호·방패벽과 중첩 없음)`);
  if (k === 'guardsman') add('escort', `1.6 거리 안 아군이 받는 피해 ${pct(BATTLE.guardShare)}를 대신 받음`); // battle.ts: 근위병 호위
  if (st.shieldWall) add('shieldWall', `${SHIELD_WALL_REACH} 거리 안 방패벽 병종이 아닌 아군 원거리 피해 ${cut(BATTLE.wallCut)} 감소 (거목 방벽·파비스 엄호와 중첩 없음)`); // battle.ts: 방패벽
  if (k === 'wolfBanner') add('rally', SKILL_INFO.rally.about);
  if (baseOf(k) === 'wolfLasso') add('lasso', SKILL_INFO.lasso.about);
  if (baseOf(k) === 'lionHoundmaster') add('hounds', SKILL_INFO.hounds.about);
  if (baseOf(k) === 'shaman') add('raise', SKILL_INFO.raise.about);
  if (st.wall) add('wall', SKILL_INFO.wall.about);
  if (st.drill) add('drill', `쇠뇌병 ${FOE_KIT.drillCount}명 이상 모이면 사격 피해 ×${st.drill}`);
  if (st.herald) add('herald', SKILL_INFO.herald.about);
  if (st.flees) add('flees', SKILL_INFO.flees.about);
  return out;
}
