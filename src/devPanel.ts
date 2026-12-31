// 개발자 패널 (0.246.7): 개발 원정에서 언제든 장비·유물·기질·부상·교리·다음 전투·전투 중 상황을 마음대로 만든다.
// 일반 원정에는 보이지 않는다 (army.developerMode 일 때만 열림).
import type { Army, Soldier, Hero } from './army.ts';
import { take } from './army.ts';
import { RELICS, TRAITS, WOUNDS, UNITS, GOALS, MODES, ELITES, SIG_OF, type RelicId, type TraitId, type WoundId, type UnitKind, type GoalKind, type BattleMode, type EliteKind, type Realm } from './data.ts';
import { EQUIPMENT, type EquipmentId } from './equipment.ts';
import { DOCTRINES, DOCTRINE_LIST, opposite, stepsAt, type DoctrineId } from './doctrine.ts';
import { SIGS } from './signature.ts';
import { DEV_FEATURES } from './features.ts';
import { addUnitAt, hurt, forceWin, type Battle, type Unit } from './battle.ts';
import type { Place } from './route.ts';

export interface DevCtx {
  army: () => Army | null;
  battle: () => Battle | null;
  save: () => void;
  refresh: () => void; // 지금 화면(편성·지도)을 다시 그린다
  opened?: () => void; closed?: () => void; // 전투 중이면 열려 있는 동안 멈춘다
  label: (s: Soldier | Hero) => string;
  groups: [string, UnitKind[]][];
  realm: () => Realm;
  allowed: () => boolean;
  act: (name: string, arg?: unknown) => void; // 전투 조작: 버그 제보 기록에 남도록 이 길로만
  replay: { open: (text: string) => string | null; status: () => { calls: number; total: number; rush: number } | null; rush: (n: number) => void; save: () => void };
}

/** 개발자 패널의 전투 조작 (기록·재생되는 명령). 난수는 b.rand 만. */
export function devAct(b: Battle, name: string, arg?: unknown) {
  const alive = (u: Unit) => !u.fallen;
  const allies = () => b.units.filter((u) => u.side === 'ally' && alive(u)), foes = () => b.units.filter((u) => u.side === 'enemy' && alive(u));
  const centre = (us: Unit[]) => us.length ? { x: us.reduce((s, u) => s + u.x, 0) / us.length, z: us.reduce((s, u) => s + u.z, 0) / us.length } : { x: 0, z: 0 };
  switch (name) {
    case 'god': b.devGod = !b.devGod; break;
    case 'heal': for (const u of allies()) u.hp = u.maxHp; break;
    case 'halfFoes': for (const o of foes()) o.hp = Math.max(1, o.hp / 2); break;
    case 'killFoes': for (const o of foes()) hurt(b, o, 1e9, o, false, true); break;
    case 'win': forceWin(b); break;
    case 'wipe': b.devGod = false; for (const u of allies()) hurt(b, u, 1e9, u, false, true); break;
    case 'spawn': {
      const { kind, side } = arg as { kind: UnitKind; side: 'enemy' | 'ally' };
      const a = centre(allies()), f = foes().length ? centre(foes()) : { x: -a.x, z: -a.z };
      const dx = f.x - a.x, dz = f.z - a.z, d = Math.hypot(dx, dz) || 1, k = side === 'enemy' ? Math.min(6, d) : 1.5;
      const u = addUnitAt(b, side, kind, a.x + dx / d * k + (b.rand() - 0.5) * 1.2, a.z + dz / d * k + (b.rand() - 0.5) * 1.2);
      u.summoned = true; break;
    }
  }
}

type El = HTMLElement;
const h = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string)[]) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) (e as unknown as Record<string, unknown>)[k] = v;
  e.append(...kids);
  return e;
};

const TABS = ['장비', '유물', '병사', '교리', '지도', '전투', '기록'] as const;
type Tab = typeof TABS[number];

export function openDevPanel(ctx: DevCtx, start: Tab = '장비') {
  const maybe = ctx.army(), army = maybe as Army; // 군대가 없으면(타이틀) '기록' 탭만
  if (!ctx.allowed() || document.querySelector('.dev-panel-overlay')) return;
  let tab: Tab = !maybe ? '기록' : ctx.battle() && ctx.battle()!.phase !== 'over' ? '전투' : start;
  let picked = maybe?.soldiers[0]?.id ?? maybe?.heroes[0]?.id;
  let spawnGroup = 0, spawnSide: 'enemy' | 'ally' = 'enemy';
  const overlay = h('div', { className: 'game-confirm-overlay dev-panel-overlay' });
  const box = h('section', { className: 'game-confirm-dialog dev-panel', role: 'dialog', ariaModal: 'true', ariaLabel: '개발자 패널' });
  const tabs = h('div', { className: 'test-groups dev-panel-tabs' }), body = h('div', { className: 'dev-panel-body' }), note = h('small', { className: 'dev-panel-note' });
  const changed = (msg: string) => { ctx.save(); note.textContent = msg; render(); };
  const chip = (text: string, on: boolean, click: () => void, title = '') => h('button', { type: 'button', className: `dev-chip${on ? ' on' : ''}`, title, onclick: click }, text);
  const section = (title: string, ...kids: El[]) => h('div', { className: 'dev-sec' }, h('h3', {}, title), h('div', { className: 'dev-chips' }, ...kids));

  const equipTab = () => {
    const inv = army.equipmentInventory ??= {};
    const byTier = new Map<number, El[]>();
    for (const id of Object.keys(EQUIPMENT) as EquipmentId[]) {
      const d = EQUIPMENT[id], n = inv[id] ?? 0;
      const c = chip(`${d.name}${n ? ` ×${n}` : ''}`, n > 0, () => { inv[id] = (inv[id] ?? 0) + 1; changed(`${d.name} 1개를 보관함에 넣었습니다`); }, d.note);
      c.oncontextmenu = (e) => { e.preventDefault(); if (inv[id]) { inv[id]!--; changed(`${d.name} 1개를 뺐습니다`); } };
      byTier.set(d.tier, [...(byTier.get(d.tier) ?? []), c]);
    }
    return [h('p', { className: 'dev-help' }, '좌클릭: 보관함에 1개 추가 · 우클릭: 1개 빼기. 착용은 편성 화면의 장비 칸에서 합니다.'),
      ...[...byTier.keys()].sort().map((t) => section(`${t}등급`, ...byTier.get(t)!))];
  };

  const relicTab = () => {
    const byTier = new Map<string, El[]>();
    for (const id of Object.keys(RELICS) as RelicId[]) {
      const d = RELICS[id], on = army.relics.includes(id);
      const c = chip(d.name, on, () => {
        if (on) army.relics = army.relics.filter((r) => r !== id); else take(army, id);
        changed(`${d.name} ${on ? '뺌' : '얻음'}`);
      }, d.note);
      const key = d.boss ? '보스 유물' : `${d.tier}등급`;
      byTier.set(key, [...(byTier.get(key) ?? []), c]);
    }
    return [h('p', { className: 'dev-help' }, '눌러서 얻기 / 다시 눌러서 빼기'), ...[...byTier.keys()].sort().map((k) => section(k, ...byTier.get(k)!))];
  };

  const soldierTab = () => {
    const all: (Soldier | Hero)[] = [...army.heroes, ...army.soldiers];
    const who = all.find((s) => s.id === picked) ?? all[0];
    const list = section('병사 고르기', ...all.map((s) => chip(`${ctx.label(s)}${s.hurt ? ' (부상)' : ''}`, s.id === who?.id, () => { picked = s.id; render(); })));
    if (!who) return [h('p', { className: 'dev-help' }, '아직 병사가 없습니다. 편성 화면의 "병종 추가"로 넣을 수 있습니다.')];
    const isHero = army.heroes.includes(who as Hero), sol = who as Soldier;
    const wound = section('부상', chip('없음', !who.hurt, () => { who.hurt = undefined; if (!isHero) sol.wound = undefined; changed('부상 없앰'); }),
      ...(isHero ? [chip('부상', !!who.hurt, () => { who.hurt = true; changed('장수 부상'); })]
        : (Object.keys(WOUNDS) as WoundId[]).map((w) => chip(WOUNDS[w].name, !!sol.hurt && sol.wound === w, () => { sol.hurt = true; sol.wound = w; changed(`${WOUNDS[w].name} 지정`); }, WOUNDS[w].note))));
    if (isHero) return [list, wound, h('p', { className: 'dev-help' }, '장수는 기질 대신 특성을 씁니다.')];
    const groups: [string, (t: TraitId) => boolean][] = [['좋은 기질', (t) => TRAITS[t].good && !TRAITS[t].rare && !TRAITS[t].scar], ['나쁜 기질', (t) => !TRAITS[t].good && !TRAITS[t].scar && !TRAITS[t].mixed], ['양면 기질', (t) => !!TRAITS[t].mixed], ['희귀 기질', (t) => !!TRAITS[t].rare], ['흉터', (t) => !!TRAITS[t].scar]];
    const seen = new Set<TraitId>();
    const traitSecs = groups.map(([name, f]) => section(name, ...(Object.keys(TRAITS) as TraitId[]).filter((t) => !seen.has(t) && f(t)).map((t) => {
      seen.add(t);
      const on = !!sol.traits?.includes(t);
      return chip(TRAITS[t].name, on, () => { sol.traits = on ? sol.traits!.filter((x) => x !== t) : [...(sol.traits ?? []), t]; changed(`${TRAITS[t].name} ${on ? '뗌' : '붙임'}`); }, TRAITS[t].note);
    })));
    return [list, wound, ...traitSecs];
  };

  const doctrineTab = () => {
    const held = army.doctrines ??= [], tiers = army.devDocTier ??= {};
    const without = (d: DoctrineId) => { const o = opposite(d); delete tiers[o]; army.docSet = army.docSet?.filter((x) => x !== o); return held.filter((x) => x !== o && x !== d); }; // 반대 교리는 함께 못 쓴다
    return [h('p', { className: 'dev-help' }, '왼쪽: 보유 여부 · 오른쪽: 단계 직접 지정 (자동 = 출전 인원으로 계산). 효과는 그 교리의 대상 병사에게만 붙습니다.'),
      ...DOCTRINE_LIST.map((d) => {
        const on = held.includes(d), steps = stepsAt(d).length;
        return h('div', { className: 'dev-doc-row' },
          chip(DOCTRINES[d].name, on, () => { army.doctrines = on ? held.filter((x) => x !== d) : [...without(d), d]; changed(`${DOCTRINES[d].name} ${on ? '각성 해제' : '각성'}`); }, DOCTRINES[d].who),
          h('span', { className: 'dev-chips' }, chip('자동', tiers[d] === undefined, () => { delete tiers[d]; changed(`${DOCTRINES[d].name} 단계 자동`); }),
            ...Array.from({ length: steps + 1 }, (_, i) => chip(`${i}단계`, tiers[d] === i, () => { if (i > 0) army.doctrines = [...without(d), d]; tiers[d] = i; changed(`${DOCTRINES[d].name} ${i}단계 고정`); }))));
      })];
  };

  const mapTab = () => {
    const r = army.route, next = r.rows[r.row + 1] ?? [];
    const fights = (p: Place) => ['battle', 'elite', 'goal', 'boss'].includes(p.type);
    const set = (label: string, f: (p: Place) => void) => chip(label, false, () => {
      const targets = next.filter(fights);
      if (!targets.length) { note.textContent = '다음 칸에 전투가 없습니다'; return; }
      for (const p of targets) { const q = p as Place & Record<string, unknown>; delete q.goal; delete q.mode; delete q.sig; delete q.elite; f(p); }
      ctx.refresh(); changed(`다음 칸 전투 ${targets.length}곳을 ${label}(으)로 바꿨습니다`);
    });
    const sig = SIG_OF[ctx.realm()];
    const force = (k: 'tower' | 'wall' | 'stream', name: string) => section(name,
      chip('무작위', DEV_FEATURES[k] === undefined, () => { delete DEV_FEATURES[k]; changed(`${name} 무작위`); }),
      chip('항상', DEV_FEATURES[k] === true, () => { DEV_FEATURES[k] = true; changed(`${name} 항상`); }),
      chip('없음', DEV_FEATURES[k] === false, () => { DEV_FEATURES[k] = false; changed(`${name} 없음`); }));
    return [h('p', { className: 'dev-help' }, '다음 줄의 전투 칸을 모두 바꿉니다. 지도에서 바로 보입니다.'),
      section('기본', set('일반 전투', (p) => { p.type = 'battle'; }), set('정예', (p) => { p.type = 'elite'; (p as { elite?: EliteKind }).elite = Object.keys(ELITES)[0] as EliteKind; }), set('보스', (p) => { p.type = 'boss'; })),
      section('목표 전투', ...(Object.keys(GOALS) as GoalKind[]).map((g) => set(GOALS[g].name, (p) => { p.type = 'goal'; p.goal = g; }))),
      section('전투 유형', ...(Object.keys(MODES) as BattleMode[]).map((m) => set(MODES[m].name, (p) => { p.type = 'battle'; p.mode = m; }))),
      ...(sig ? [section('세력 전투', set(SIGS[sig].name, (p) => { p.type = 'battle'; p.sig = sig; }))] : []),
      h('p', { className: 'dev-help' }, '지형 구조물 (1~3장 일반 전투, 다음 전투부터 적용)'),
      force('tower', '망루'), force('wall', '돌담'), force('stream', '개울')];
  };

  const battleTab = () => {
    const b = ctx.battle();
    if (!b || b.phase === 'over') return [h('p', { className: 'dev-help' }, '전투 중에만 쓸 수 있습니다.')];
    const act = (name: string, msg: string, arg?: unknown) => { ctx.act(name, arg); changed(msg); };
    const [gname, kinds] = ctx.groups[spawnGroup];
    return [
      h('p', { className: 'dev-help' }, '여기서 한 조작도 버그 제보 기록에 남아 재생 때 똑같이 들어갑니다.'),
      section('상황', chip('아군 무적', !!b.devGod, () => act('god', `아군 무적 ${b.devGod ? '끔' : '켬'}`)),
        chip('아군 전원 회복', false, () => act('heal', '아군 체력 가득')),
        chip('적 체력 절반', false, () => act('halfFoes', '적 체력 절반')),
        chip('지금 있는 적 처치', false, () => act('killFoes', '지금 있는 적 처치 (남은 웨이브는 그대로)')),
        chip('즉시 승리', false, () => act('win', '승리 처리')),
        chip('아군 전멸 (패배)', false, () => act('wipe', '아군 전멸'))),
      section('소환 쪽', chip('적', spawnSide === 'enemy', () => { spawnSide = 'enemy'; render(); }), chip('아군', spawnSide === 'ally', () => { spawnSide = 'ally'; render(); })),
      section('병종 묶음', ...ctx.groups.map(([n], i) => chip(n, i === spawnGroup, () => { spawnGroup = i; render(); }))),
      section(`${gname}: 눌러서 1명 소환 (아군 앞 6칸)`, ...kinds.map((k) => chip(UNITS[k].name, false, () => act('spawn', `${UNITS[k].name} ${spawnSide === 'enemy' ? '적' : '아군'}으로 소환`, { kind: k, side: spawnSide })))),
    ];
  };

  const recordTab = () => {
    const st = ctx.replay.status(), file = h('input', { type: 'file', accept: '.json,application/json' }) as HTMLInputElement;
    file.style.display = 'none';
    file.onchange = async () => {
      const f = file.files?.[0]; if (!f) return;
      const err = ctx.replay.open(await f.text());
      if (err) { note.textContent = err; return; }
      overlay.remove(); ctx.closed?.();
    };
    return [
      h('p', { className: 'dev-help' }, '버그 제보 파일: 전투 중 F8 (또는 퇴각 메뉴)로 누구나 저장합니다. 여기서 열면 그 전투를 처음부터 기록대로 다시 돌려, 저장한 순간에 멈춥니다.'),
      section('파일', chip('버그 제보 파일 열기', false, () => file.click()), ...(ctx.battle() ? [chip('지금 전투 저장 (F8)', false, () => ctx.replay.save())] : [])), file,
      ...(st ? [section(`재생 중: ${st.calls} / ${st.total} 프레임`, chip('보통 속도', st.rush === 0, () => { ctx.replay.rush(0); render(); }), chip('8배', st.rush === 7, () => { ctx.replay.rush(7); render(); }),
        chip('끝 직전까지 감기', st.rush > 100, () => { ctx.replay.rush(1e6); render(); }, '저장한 순간 몇 프레임 전까지 한꺼번에 돌리고 보통 속도로 돌아옵니다'))] : []),
      h('p', { className: 'dev-help' }, '재생 중에는 손으로 명령할 수 없고, 원정은 저장되지 않습니다. 퇴각 메뉴의 지도·메인 메뉴로 나가면 원래 상태로 돌아옵니다.'),
    ];
  };

  const render = () => {
    tabs.replaceChildren(...TABS.filter((t) => maybe || t === '기록').map((t) => h('button', { type: 'button', className: t === tab ? 'on' : '', onclick: () => { tab = t; note.textContent = ''; render(); } }, t)));
    const top = body.scrollTop;
    body.replaceChildren(...({ 장비: equipTab, 유물: relicTab, 병사: soldierTab, 교리: doctrineTab, 지도: mapTab, 전투: battleTab, 기록: recordTab }[tab])());
    body.scrollTop = top;
  };
  const close = () => { overlay.remove(); ctx.closed?.(); ctx.refresh(); };
  box.append(h('div', { className: 'dev-units-head' }, h('h2', {}, '개발자 패널'), note, h('button', { type: 'button', className: 'primary', onclick: close }, '닫기')), tabs, body);
  overlay.append(box); document.body.append(overlay); ctx.opened?.(); box.tabIndex = -1; box.focus();
  overlay.onclick = (e) => { if (e.target === overlay) close(); };
  overlay.onkeydown = (e) => { if (e.key === 'Escape' || e.key === 'F10') { e.preventDefault(); e.stopPropagation(); close(); } };
  render();
}
