// Local, seamless deformation of the user's original title painting.
// All coordinates are in the 1672 × 941 source painting. Never move the
// composition, menu, fixed poles, stonework or characters' bodies.
export const ART_WIDTH = 1672, ART_HEIGHT = 941;
type Region = {
  x: number; y: number; w: number; h: number;
  mask: (x: number, y: number) => number;
  dx: number; dy: number; speed: number; travelX: number; travelY: number; phase: number;
};
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t);
};
function curve(x: number, points: readonly (readonly [number, number])[]) {
  for (let n = 1; n < points.length; n++) {
    const [a, b] = points[n - 1], [c, d] = points[n];
    if (x <= c) return b + (d - b) * clamp((x - a) / (c - a));
  }
  return points[points.length - 1][1];
}
function ellipse(x: number, y: number, cx: number, cy: number, rx: number, ry: number) {
  return 1 - smooth(.25, 1, Math.hypot((x - cx) / rx, (y - cy) / ry));
}
const flagTop = [[125, 214], [170, 232], [212, 251], [246, 270], [280, 289], [327, 309]] as const;
const flagBottom = [[125, 356], [170, 355], [213, 365], [245, 380], [312, 402], [327, 370]] as const;
const regions: Region[] = [
  { x: 111, y: 195, w: 250, h: 226, dx: 3.0, dy: 10, speed: 2.8, travelX: .045, travelY: .009, phase: 0,
    mask: (x, y) => smooth(127, 287, x) * (1 - smooth(323, 347, x))
      * smooth(curve(x, flagTop) - 14, curve(x, flagTop) + 7, y)
      * (1 - smooth(curve(x, flagBottom) - 8, curve(x, flagBottom) + 16, y)) },
  { x: 205, y: 450, w: 255, h: 265, dx: 5.2, dy: 2.6, speed: 1.85, travelX: .023, travelY: .028, phase: 1.4,
    mask: (x, y) => ellipse(x, y, 326, 617, 116, 96) * smooth(485, 625, y) * (1 - smooth(384, 441, x)) },
  // Existing mist plumes only: soft, slow local advection, not added fog over buildings.
  { x: 629, y: 365, w: 151, h: 112, dx: 3.8, dy: 1.6, speed: .53, travelX: .016, travelY: .011, phase: 2.7,
    mask: (x, y) => ellipse(x, y, 704, 421, 65, 39) },
  { x: 919, y: 311, w: 211, h: 142, dx: 4.3, dy: 1.8, speed: .47, travelX: .011, travelY: .017, phase: 4.3,
    mask: (x, y) => ellipse(x, y, 1028, 380, 89, 51) },
  { x: 1430, y: 516, w: 160, h: 112, dx: 3.5, dy: 3.7, speed: .78, travelX: .021, travelY: .038, phase: 3.1,
    mask: (x, y) => ellipse(x, y, 1503, 567, 60, 44) },
  { x: 476, y: 48, w: 315, h: 165, dx: 2.6, dy: .8, speed: .23, travelX: .008, travelY: .012, phase: 1.2,
    mask: (x, y) => ellipse(x, y, 629, 130, 143, 73) },
];

/** Same cover crop as the existing title's CSS (center; mobile 43%). */
export function titleCover(width: number, height: number, mobile: boolean) {
  const scale = Math.max(width / ART_WIDTH, height / ART_HEIGHT);
  return { scale, x: (width - ART_WIDTH * scale) * (mobile ? .43 : .5), y: (height - ART_HEIGHT * scale) * .5 };
}
type Patch = {
  region: Region; canvas: HTMLCanvasElement; context: CanvasRenderingContext2D;
  original: Uint8ClampedArray; frame: ImageData;
  indices: Uint32Array; weights: Float32Array; phaseSin: Float32Array; phaseCos: Float32Array;
  fineSin: Float32Array; fineCos: Float32Array;
};
function makePatch(region: Region, source: HTMLImageElement): Patch {
  const canvas = document.createElement('canvas');
  canvas.width = region.w; canvas.height = region.h;
  canvas.style.left = region.x + 'px'; canvas.style.top = region.y + 'px';
  const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  if (!context) throw new Error('2D canvas unavailable');
  context.drawImage(source, region.x, region.y, region.w, region.h, 0, 0, region.w, region.h);
  const frame = context.getImageData(0, 0, region.w, region.h);
  const indices: number[] = [], weights: number[] = [], phaseSin: number[] = [], phaseCos: number[] = [];
  const fineSin: number[] = [], fineCos: number[] = [];
  for (let y = 0; y < region.h; y++) for (let x = 0; x < region.w; x++) {
    // Boundaries and nearby the very edge always match the unchanged illustration exactly.
    const weight = region.mask(x + region.x, y + region.y)
      * smooth(2, 15, x) * (1 - smooth(region.w - 15, region.w - 2, x))
      * smooth(2, 15, y) * (1 - smooth(region.h - 15, region.h - 2, y));
    if (weight < .005) continue;
    const phase = region.phase - x * region.travelX - y * region.travelY;
    const fine = phase * 1.76 + y * .013;
    indices.push(y * region.w + x); weights.push(weight);
    phaseSin.push(Math.sin(phase)); phaseCos.push(Math.cos(phase));
    fineSin.push(Math.sin(fine)); fineCos.push(Math.cos(fine));
  }
  return { region, canvas, context, original: new Uint8ClampedArray(frame.data), frame,
    indices: Uint32Array.from(indices), weights: Float32Array.from(weights), phaseSin: Float32Array.from(phaseSin), phaseCos: Float32Array.from(phaseCos),
    fineSin: Float32Array.from(fineSin), fineCos: Float32Array.from(fineCos) };
}
function paint(patch: Patch, elapsed: number) {
  const { region: r, original: src, frame, indices, weights, phaseSin, phaseCos, fineSin, fineCos } = patch;
  const out = frame.data, w = r.w, h = r.h;
  const t = elapsed * r.speed, s = Math.sin(t), c = Math.cos(t), fs = Math.sin(t * 1.67), fc = Math.cos(t * 1.67);
  // Two harmonics travelling along the textile, with a smoothly pinned root.
  // The displacement field includes the frayed edge, rather than moving an opaque cut-out.
  for (let k = 0; k < indices.length; k++) {
    const i = indices[k], x = i % w, y = Math.floor(i / w), gain = weights[k];
    const wave = s * phaseCos[k] + c * phaseSin[k], cross = c * phaseCos[k] - s * phaseSin[k];
    const fine = fs * fineCos[k] + fc * fineSin[k];
    const nx = Math.max(0, Math.min(w - 1.001, x + gain * r.dx * (.76 * cross + .24 * fine)));
    const ny = Math.max(0, Math.min(h - 1.001, y + gain * r.dy * (.78 * wave + .22 * fine)));
    const ix = Math.floor(nx), iy = Math.floor(ny), fx = nx - ix, fy = ny - iy;
    const a = (iy * w + ix) * 4, b = a + w * 4, to = i * 4;
    for (let channel = 0; channel < 3; channel++) {
      const top = src[a + channel] + (src[a + 4 + channel] - src[a + channel]) * fx;
      const bottom = src[b + channel] + (src[b + 4 + channel] - src[b + channel]) * fx;
      out[to + channel] = top + (bottom - top) * fy;
    }
  }
  patch.context.putImageData(frame, 0, 0);
}

/** No video, no additional asset, no full-screen per-frame canvas redraw.
 * Only small, visible sections are updated, at 24 fps. Off-screen or reduced
 * motion users keep the original image. The old 3D menu demo can sleep. */
export class TitleMotion {
  private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly mobile = matchMedia('(max-width: 700px)');
  private readonly image = new Image();
  private readonly plane = document.createElement('div');
  private readonly layer = document.createElement('div');
  private readonly patches: Patch[] = [];
  private raf = 0; private last = 0; private elapsed = 0; private budget = 0;
  private ready = false; private animated = false; private attempted = false;
  private visiblePatches: Patch[] = [];
  private readonly title: HTMLElement;
  constructor(title: HTMLElement, url: string) {
    this.title = title;
    this.layer.className = 'title-art-motion'; this.layer.setAttribute('aria-hidden', 'true');
    this.layer.hidden = true; this.plane.className = 'title-art-plane';
    this.image.alt = ''; this.image.draggable = false;
    this.plane.append(this.image); this.layer.append(this.plane); title.prepend(this.layer);
    this.image.addEventListener('load', () => {
      if (this.image.naturalWidth !== ART_WIDTH || this.image.naturalHeight !== ART_HEIGHT) return;
      this.ready = true; this.layer.hidden = false;
      this.sync();
    }, { once: true });
    this.image.src = url;
    new MutationObserver(() => this.sync()).observe(title, { attributes: true, attributeFilter: ['hidden'] });
    new ResizeObserver(() => this.sync()).observe(title);
    document.addEventListener('visibilitychange', () => this.sync());
    this.reduced.addEventListener('change', () => this.sync());
    this.mobile.addEventListener('change', () => this.sync());
  }
  get covering() { return this.ready && !this.title.hidden; }
  private sync() {
    const width = this.title.clientWidth, height = this.title.clientHeight;
    // Avoid allocating or reading pixel buffers until the user can see motion.
    if (this.covering && width && height && !document.hidden && !this.reduced.matches && !this.attempted) {
      this.attempted = true;
      // Fail closed: the exact original illustration remains if pixel readback is blocked.
      try {
        for (const region of regions) { const patch = makePatch(region, this.image); this.patches.push(patch); this.plane.append(patch.canvas); }
        this.animated = true;
      } catch {
        for (const p of this.patches) p.canvas.remove(); this.patches.length = 0;
      }
    }
    if (this.ready && width && height) {
      const { scale, x, y } = titleCover(width, height, this.mobile.matches);
      this.plane.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
      this.visiblePatches = this.patches.filter(({ region: r }) =>
        x + (r.x + r.w) * scale > 0 && x + r.x * scale < width &&
        y + (r.y + r.h) * scale > 0 && y + r.y * scale < height);
    }
    for (const { canvas } of this.patches) canvas.hidden = this.reduced.matches;
    const running = this.covering && this.animated && !document.hidden && !this.reduced.matches && this.visiblePatches.length > 0;
    if (running && !this.raf) {
      this.last = performance.now(); this.budget = 1000 / 24;
      this.raf = requestAnimationFrame(this.tick);
    } else if (!running && this.raf) {
      cancelAnimationFrame(this.raf); this.raf = 0;
    }
  }
  private tick = (now: number) => {
    this.raf = 0;
    if (!this.covering || document.hidden || this.reduced.matches) return;
    const delta = Math.max(0, Math.min(100, now - this.last));
    this.last = now; this.elapsed += delta / 1000; this.budget += delta;
    if (this.budget >= 1000 / 24) {
      this.budget %= 1000 / 24;
      try { for (const p of this.visiblePatches) paint(p, this.elapsed); }
      catch { this.animated = false; for (const p of this.patches) p.canvas.remove(); return; }
    }
    this.raf = requestAnimationFrame(this.tick);
  };
}
