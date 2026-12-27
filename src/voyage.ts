// 항해: when a chapter begins, the wide sea chart of the whole campaign. The ship sails from the last island to the
// one this chapter drew, a red pen rings it as if marking a page, and a black curtain falls from the top into the
// chapter's story. The chart is wider than the screen: it follows the ship, showing about the chapter before and after.
import { CH1_EXTRA_LIVE, type Realm } from './data.ts';

export type Isle = Realm | 'lion' | 'wolf' | 'capital' | 'ruin';
export type Spot = { x: number; y: number; w: number; chapter: number };
/** The islands of each chapter: the one the run went to (or goes to) sits in the middle, the others above and below. */
const COLUMNS: Isle[][] = [['bandits', 'dead', 'pirates'], ['north', 'west', 'south'], ['white', 'lion', 'wolf'], ['capital']];
const COL_X = [2.0, 3.15, 4.3, 5.45], ISLE_W = 0.8, STACK = 0.58; // in screen heights; the stacked ones are cut off at the edge
export const WORLD_W = 6.3; // the chart's width in screen heights
/** 폐허가 된 대륙: the ruined homeland the army sets out from. Its picture (4:3) is the continent's eastern shore, the
 * land running off its left, top and bottom: it stands at the chart's left edge, the screen's full height. */
const HOME_W = 4 / 3;
const HOME: Spot = { x: HOME_W / 2, y: 0.5, w: HOME_W, chapter: 0 };
/** Off the end of the homeland's pier (lower right of its shore), as a share of its picture's width and height. */
const PIER = [0.7, 0.8] as const;
/** Where every island lies for this run (in screen heights: x, y of its centre, w its width). route[c] is chapter c+1's island, if known. */
export function chart(route: Isle[]): Record<Isle, Spot> {
  const out = { ruin: HOME } as Record<Isle, Spot>;
  COLUMNS.forEach((all, c) => {
    const col = c === 0 && !CH1_EXTRA_LIVE ? all.filter((id) => id === 'dead' || id === route[0]) : all; // 꺼 둔 1장 세력의 섬은 그 길로 간 원정(개발자 이동)에만
    const mid = route[c] && col.includes(route[c]) ? route[c] : col[Math.floor(col.length / 2)];
    const rest = col.filter((id) => id !== mid);
    out[mid] = { x: COL_X[c], y: 0.5, w: ISLE_W, chapter: c + 1 };
    rest.forEach((id, k) => { out[id] = { x: COL_X[c], y: 0.5 + (k === 0 ? -STACK : STACK), w: ISLE_W, chapter: c + 1 }; });
  });
  return out;
}
const ISLE_LIST = COLUMNS.flat();

/** The ship's course from one place to the next: off the last island's shore, round the bend, to the new one's. */
export function course(from: Isle | null, to: Isle, isles: Record<Isle, Spot>): [number, number][] {
  const a = isles[from ?? 'ruin'], b = isles[to];
  // off the homeland's harbour pier (lower right of its picture), else off the last island's shore
  const p0: [number, number] = from ? [a.x + a.w * 0.36, a.y + 0.04] : [a.x - a.w / 2 + a.w * PIER[0], a.y - 0.5 + PIER[1]];
  const p3: [number, number] = [b.x - b.w * 0.42, b.y + 0.05];
  const bend = (p3[1] - p0[1]) * 0.25 + 0.08; // a little curve on the open sea
  const c1: [number, number] = [p0[0] + (p3[0] - p0[0]) * 0.35, p0[1] + bend];
  const c2: [number, number] = [p0[0] + (p3[0] - p0[0]) * 0.7, p3[1] + bend * 0.6];
  return Array.from({ length: 121 }, (_, i) => {
    const t = i / 120, u = 1 - t;
    return [u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1]];
  });
}

/** A ring drawn by hand round a box (in px): a little tilted, not closed true, the end running past the start. */
function penRing(cx: number, cy: number, rx: number, ry: number): [number, number][] {
  const turns = 1.1 + Math.random() * 0.09, tilt = -0.28 + Math.random() * 0.22, start = -0.95 + Math.random() * 0.35, ph = Math.random() * 6;
  const n = 200, pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = start + t * turns * Math.PI * 2;
    const grow = 1 + (t > 0.82 ? (t - 0.82) * 0.5 : 0) - (t < 0.08 ? (0.08 - t) * 0.6 : 0); // starts inside, ends outside
    const wob = 1 + Math.sin(a * 2 + ph) * 0.045 + Math.sin(a * 7 + ph) * 0.012;
    const x = Math.cos(a) * rx * grow * wob, y = Math.sin(a) * ry * grow * wob;
    pts.push([cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]);
  }
  return pts;
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Sail to this chapter's island. Resolves once the curtain is down, with a function that takes the chart away
 * (call it when the story has covered the screen).
 */
export function sail(chapter: number, to: Isle, past: Isle[], names: Partial<Record<Isle, string>>): Promise<() => void> {
  const from = past.length ? past[past.length - 1] : null;
  const ISLES = chart([...past, to]);
  const base = import.meta.env.BASE_URL, art = (n: string) => `${base}assets/voyage/${n}.webp`;
  const still = document.documentElement.hasAttribute('data-reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  return new Promise((resolve) => {
    const H = innerHeight, V = innerWidth, W = WORLD_W * H;
    const root = document.createElement('div'); root.className = 'voyage'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', `${chapter}장 항해`);
    const world = document.createElement('div'); world.className = 'voyage-world';
    world.style.width = `${W}px`; world.style.backgroundImage = `url("${art('sea')}")`;
    const seen = new Set<Isle>([to, ...past]);
    const isleEls = new Map<Isle, HTMLImageElement>();
    for (const id of ISLE_LIST) {
      const d = ISLES[id]; if (!d) continue;
      const img = document.createElement('img');
      img.src = art(id); img.alt = ''; img.className = 'voyage-isle';
      img.onerror = () => { img.onerror = null; img.src = art('dead'); }; // an island with no picture yet: 1장's own stands in
      if (!seen.has(id)) img.classList.add('fog'); // ahead, or not this run's road
      if (id === to) img.classList.add('fog', 'goal');
      img.style.left = `${(d.x - d.w / 2) * H}px`; img.style.width = `${d.w * H}px`; img.style.top = `${d.y * H}px`;
      world.append(img); isleEls.set(id, img);
    }
    { // the ruined homeland, always in plain view
      const d = ISLES.ruin, img = document.createElement('img');
      img.src = art('ruin'); img.alt = ''; img.className = 'voyage-isle home';
      img.onerror = () => img.remove();
      img.style.left = `${(d.x - d.w / 2) * H}px`; img.style.width = `${d.w * H}px`; img.style.top = `${d.y * H}px`;
      world.append(img);
    }
    const ship = document.createElement('img'); ship.className = 'voyage-ship'; ship.src = `${base}assets/map/ship.webp`; ship.alt = '';
    ship.style.width = `${0.13 * H}px`;
    world.append(ship);
    const caption = document.createElement('div'); caption.className = 'voyage-caption';
    caption.innerHTML = `<small>${chapter}장</small><b></b>`; caption.querySelector('b')!.textContent = names[to] ?? '';
    const curtain = document.createElement('div'); curtain.className = 'voyage-curtain';
    const hint = document.createElement('button'); hint.type = 'button'; hint.className = 'story-skip voyage-skip'; hint.textContent = 'ESC 건너뛰기'; // as the story's: top right, a press skips too
    root.append(world, caption, hint, curtain);
    document.body.append(root);

    const path = course(from, to, ISLES).map(([x, y]) => [x * H, y * H] as [number, number]);
    const last = path.length - 1;
    const at = (f: number): [number, number] => { const i = Math.min(last - 1, Math.floor(f)), t = f - i; return [path[i][0] + (path[i + 1][0] - path[i][0]) * t, path[i][1] + (path[i + 1][1] - path[i][1]) * t]; };
    const camAt = (x: number) => Math.max(0, Math.min(W - V, x - V / 2));
    const goal = ISLES[to], img = isleEls.get(to)!, goalX = goal.x * H;
    // the ink (wake and pen ring): a canvas over just the stretch of sea sailed, moving with the chart, and only
    // ever added to: nothing is redrawn, so the GPU is sent a fresh copy only when a dot or a stroke is added
    const left = Math.min(path[0][0], goal.x * H - goal.w * H * 0.75) - 20, right = Math.max(path[last][0], goal.x * H + goal.w * H * 0.75) + 20;
    const dpr = Math.min(devicePixelRatio || 1, 2), cw = right - left;
    const ink = document.createElement('canvas'); ink.className = 'voyage-ink';
    ink.width = Math.round(cw * dpr); ink.height = Math.round(H * dpr); ink.style.width = `${cw}px`; ink.style.height = `${H}px`; ink.style.left = `${left}px`;
    world.insertBefore(ink, ship);
    const g = ink.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, -left * dpr, 0);
    let cam = 0, wake = -1, ringPts: [number, number][] | null = null, ringW: number[] = [], ringDrawn = 0;
    const dotsTo = (upto: number) => {
      g.fillStyle = 'rgba(70, 52, 34, .55)';
      const r = Math.max(1.4, H * 0.0032);
      for (let i = wake + 1; i <= upto; i++) if (i % 3 === 0) { const [x, y] = path[i]; g.beginPath(); g.arc(x, y + 0.012 * H, r, 0, 7); g.fill(); }
      wake = Math.max(wake, upto);
    };
    const ringTo = (upto: number) => {
      if (!ringPts) return;
      g.strokeStyle = 'rgba(166, 26, 22, .9)'; g.lineCap = 'round';
      for (let i = Math.max(1, ringDrawn + 1); i <= upto; i++) { g.lineWidth = ringW[i]; g.beginPath(); g.moveTo(...ringPts[i - 1]); g.lineTo(...ringPts[i]); g.stroke(); }
      ringDrawn = Math.max(ringDrawn, upto);
    };
    const put = (f: number) => {
      const [x, y] = at(f), [nx, ny] = at(Math.min(last, f + 2)), [px, py] = at(Math.max(0, f - 2));
      const tilt = Math.atan2(ny - py, nx - px) * 0.25 + Math.sin(performance.now() / 260) * 0.035; // leans a little into the turn, rocks on the swell
      ship.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -78%) rotate(${tilt}rad)`;
      const t = f / last;
      cam = camAt(x + (goalX - x) * t * t); // eases from the ship onto the island
      world.style.transform = `translate3d(${-cam}px, 0, 0)`;
      if (Math.floor(f) > wake) dotsTo(Math.floor(f));
    };
    const makeRing = () => {
      const ih = img.naturalWidth ? goal.w * H * img.naturalHeight / img.naturalWidth : goal.w * H * 0.62;
      ringPts = penRing(goal.x * H, goal.y * H, goal.w * H * 0.56, ih * 0.62);
      ringW = ringPts.map((_, i) => { const t = i / (ringPts!.length - 1); return (t < 0.06 ? 0.4 + (t / 0.06) * 0.6 : 1 - t * 0.55) * H * 0.0095 * (0.92 + Math.random() * 0.16); });
    };
    let skipped = false, done = false;
    const finish = async () => {
      if (done) return; done = true;
      removeEventListener('keydown', key, true);
      if (skipped) curtain.style.transitionDuration = '.36s';
      curtain.classList.add('down');
      await wait(skipped ? 380 : 720);
      resolve(() => root.remove());
    };
    const skip = () => {
      if (skipped || done) return; skipped = true; hint.remove();
      cancelAnimationFrame(raf);
      if (!ringPts) makeRing();
      put(last); ringTo(ringPts!.length - 1);
      img.classList.remove('fog'); caption.classList.add('on');
      void finish();
    };
    // a click does nothing; Esc alone skips: the ship arrives at once and the curtain falls
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopImmediatePropagation(); if (e.key === 'Escape') skip(); } };
    addEventListener('keydown', key, true);
    hint.addEventListener('click', (e) => { e.stopPropagation(); skip(); hint.remove(); });

    let raf = 0;
    put(0);
    if (still) { skip(); return; }
    const SAIL = 2900;
    let t0 = 0;
    const step = (now: number) => {
      if (skipped) return;
      if (!t0) t0 = now + 350;
      const u = Math.max(0, Math.min(1, (now - t0) / SAIL));
      put(ease(u) * last);
      if (u < 1) { raf = requestAnimationFrame(step); return; }
      img.classList.remove('fog');
      void circle();
    };
    const circle = async () => {
      await wait(250);
      if (skipped) return;
      makeRing();
      const n = ringPts!.length - 1, DUR = 900;
      let t1 = 0;
      await new Promise<void>((r) => {
        const go = (now: number) => {
          if (skipped) return r();
          if (!t1) t1 = now;
          const u = Math.min(1, (now - t1) / DUR);
          ringTo(Math.round(ease(u) * n));
          if (u < 1) raf = requestAnimationFrame(go); else r();
        };
        raf = requestAnimationFrame(go);
      });
      caption.classList.add('on');
      await wait(900);
      if (!skipped) void finish();
    };
    // the pictures are decoded before the ship moves, so no frame waits on a big image
    const pics = [...isleEls.values(), ship].map((im) => im.decode().catch(() => undefined));
    void Promise.race([Promise.all(pics), wait(1500)]).then(() => { if (!skipped) raf = requestAnimationFrame(step); });
  });
}
