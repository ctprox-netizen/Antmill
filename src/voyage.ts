// 항해: when a chapter begins, the wide sea chart of the whole campaign. The ship sails from the last island to the
// one this chapter drew, a red pen rings it as if marking a page, and a black curtain falls from the top into the
// chapter's story. The chart is wider than the screen: it follows the ship, showing about the chapter before and after.
import type { Realm } from './data.ts';

export type Isle = Realm | 'lion' | 'wolf' | 'capital';
/** Where each island lies, in screen heights: x, y of its centre, w its width. */
export const ISLES: Record<Isle, { x: number; y: number; w: number; chapter: number }> = {
  dead: { x: 1.0, y: 0.5, w: 0.8, chapter: 1 },
  north: { x: 2.05, y: 0.21, w: 0.54, chapter: 2 },
  west: { x: 2.42, y: 0.52, w: 0.54, chapter: 2 },
  south: { x: 2.05, y: 0.83, w: 0.54, chapter: 2 },
  white: { x: 3.45, y: 0.21, w: 0.54, chapter: 3 },
  lion: { x: 3.82, y: 0.52, w: 0.54, chapter: 3 },
  wolf: { x: 3.45, y: 0.83, w: 0.54, chapter: 3 },
  capital: { x: 4.95, y: 0.5, w: 0.84, chapter: 4 },
};
export const WORLD_W = 5.75; // the chart's width in screen heights
const ENTRY = { x: 0.12, y: 0.6 }; // the open sea the army first comes from
const ISLE_LIST = Object.keys(ISLES) as Isle[];

/** The ship's course from one place to the next: off the last island's shore, round the bend, to the new one's. */
export function course(from: Isle | null, to: Isle): [number, number][] {
  const a = from ? ISLES[from] : null, b = ISLES[to];
  const p0: [number, number] = a ? [a.x + a.w * 0.36, a.y + 0.04] : [ENTRY.x, ENTRY.y];
  const p3: [number, number] = [b.x - b.w * 0.42, b.y + 0.05];
  const bend = (p3[1] - p0[1]) * 0.25 + (p0[1] < 0.5 ? 0.1 : -0.1); // a little curve, away from the middle island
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
      const d = ISLES[id], img = document.createElement('img');
      img.src = art(id); img.alt = ''; img.className = 'voyage-isle';
      if (!seen.has(id)) img.classList.add('fog'); // ahead, or not this run's road
      if (id === to) img.classList.add('fog', 'goal');
      img.style.left = `${(d.x - d.w / 2) * H}px`; img.style.width = `${d.w * H}px`; img.style.top = `${d.y * H}px`;
      world.append(img); isleEls.set(id, img);
    }
    const dpr = Math.min(devicePixelRatio || 1, 2, 8000 / W);
    const ink = document.createElement('canvas'); ink.className = 'voyage-ink';
    ink.width = Math.round(W * dpr); ink.height = Math.round(H * dpr); ink.style.width = `${W}px`; ink.style.height = `${H}px`;
    const g = ink.getContext('2d')!; g.scale(dpr, dpr);
    const ship = document.createElement('img'); ship.className = 'voyage-ship'; ship.src = `${base}assets/map/ship.webp`; ship.alt = '';
    ship.style.width = `${0.13 * H}px`;
    world.append(ink, ship);
    const caption = document.createElement('div'); caption.className = 'voyage-caption';
    caption.innerHTML = `<small>${chapter}장</small><b></b>`; caption.querySelector('b')!.textContent = names[to] ?? '';
    const curtain = document.createElement('div'); curtain.className = 'voyage-curtain';
    const hint = document.createElement('div'); hint.className = 'voyage-hint'; hint.textContent = '눌러서 건너뛰기';
    root.append(world, caption, hint, curtain);
    document.body.append(root);

    const path = course(from, to).map(([x, y]) => [x * H, y * H] as [number, number]);
    const camAt = (x: number) => Math.max(0, Math.min(W - V, x - V / 2));
    const goalX = ISLES[to].x * H;
    const put = (i: number) => {
      const [x, y] = path[i], [nx, ny] = path[Math.min(path.length - 1, i + 2)], [px, py] = path[Math.max(0, i - 2)];
      const tilt = Math.atan2(ny - py, nx - px) * 0.25 + Math.sin(performance.now() / 260) * 0.035; // leans a little into the turn, rocks on the swell
      ship.style.transform = `translate(${x}px, ${y}px) translate(-50%, -78%) rotate(${tilt}rad)`;
      const t = i / (path.length - 1);
      world.style.transform = `translateX(${-camAt(x + (goalX - x) * t * t)}px)`; // eases from the ship onto the island
    };
    // the wake: a dotted ink line behind the ship
    let drawn = 0;
    const trail = (upto: number) => {
      g.fillStyle = 'rgba(70, 52, 34, .55)';
      for (; drawn <= upto; drawn++) if (drawn % 3 === 0) { const [x, y] = path[drawn]; g.beginPath(); g.arc(x, y + 0.012 * H, Math.max(1.4, H * 0.0032), 0, 7); g.fill(); }
    };
    const goal = ISLES[to], img = isleEls.get(to)!;
    const ring = () => {
      const ih = img.getBoundingClientRect().height || goal.w * H * 0.62;
      return penRing(goal.x * H, goal.y * H, goal.w * H * 0.56, ih * 0.62);
    };
    const pen = (pts: [number, number][], from: number, upto: number) => {
      g.strokeStyle = 'rgba(166, 26, 22, .9)'; g.lineCap = 'round';
      for (let i = Math.max(1, from); i <= upto; i++) {
        const t = i / (pts.length - 1), w = (t < 0.06 ? 0.4 + (t / 0.06) * 0.6 : 1 - t * 0.55) * H * 0.0095 * (0.92 + Math.random() * 0.16);
        g.lineWidth = w; g.beginPath(); g.moveTo(...pts[i - 1]); g.lineTo(...pts[i]); g.stroke();
      }
    };
    let skipped = false, done = false;
    const finish = async () => {
      if (done) return; done = true;
      document.removeEventListener('keydown', key, true);
      if (skipped) curtain.style.transitionDuration = '.36s';
      curtain.classList.add('down');
      await wait(skipped ? 380 : 720);
      resolve(() => root.remove());
    };
    const skip = () => {
      if (skipped || done) return; skipped = true;
      cancelAnimationFrame(raf);
      trail(path.length - 1); put(path.length - 1);
      img.classList.remove('fog'); caption.classList.add('on');
      if (!ringDone) pen(ring(), 1, 200);
      void finish();
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopImmediatePropagation(); skip(); } };
    root.addEventListener('click', skip);
    document.addEventListener('keydown', key, true);

    let raf = 0, ringDone = false;
    put(0);
    if (still) { skip(); return; }
    const SAIL = 2900, t0 = performance.now() + 450;
    const step = (now: number) => {
      if (skipped) return;
      const u = Math.max(0, Math.min(1, (now - t0) / SAIL)), i = Math.round(ease(u) * (path.length - 1));
      put(i); trail(i);
      if (u < 1) { raf = requestAnimationFrame(step); return; }
      img.classList.remove('fog');
      void circle();
    };
    const circle = async () => {
      await wait(250);
      if (skipped) return;
      const pts = ring(), t1 = performance.now(), DUR = 900;
      let k = 1;
      await new Promise<void>((r) => {
        const go = (now: number) => {
          if (skipped) return r();
          const u = Math.min(1, (now - t1) / DUR), upto = Math.round(ease(u) * (pts.length - 1));
          pen(pts, k, upto); k = upto + 1;
          if (u < 1) raf = requestAnimationFrame(go); else r();
        };
        raf = requestAnimationFrame(go);
      });
      ringDone = true;
      caption.classList.add('on');
      await wait(900);
      if (!skipped) void finish();
    };
    raf = requestAnimationFrame(step);
  });
}
