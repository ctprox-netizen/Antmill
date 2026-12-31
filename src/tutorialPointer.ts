import { cursorImageSource } from './cursorState.ts';

export interface GuidePoint { x: number; y: number }
export interface GuideGesture {
  from: GuidePoint;
  to?: GuidePoint;
  box?: boolean;
  secondary?: boolean;
  rect?: DOMRect; // a button or card: framed as it is, instead of a ring on the ground
}

export function guidePoint(selector: string): GuidePoint | undefined {
  return guideTarget(selector)?.from;
}
/** One thing on the page to press: its middle, and its outline when it is a plain box. */
export function guideTarget(selector: string): GuideGesture | undefined {
  const target = document.querySelector(selector);
  if (!target?.getClientRects().length) return;
  const box = target.getBoundingClientRect();
  return { from: { x: box.left + box.width / 2, y: box.top + box.height / 2 }, ...(target instanceof HTMLElement ? { rect: box } : {}) };
}

/** 끌기 시범의 한 바퀴: fade in at the start, press and wait, glide, wait, let go, then a rest before the next. Shares of DRAG_MS. */
export const DRAG_MS = 3800;
export function dragPose(t: number) {
  const part = (a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  const g = part(.2, .62);
  return { travel: g * g * (3 - 2 * g), alpha: Math.min(part(0, .08), 1 - part(.76, .86)), pressed: t >= .13 && t < .72 };
}

const MOUSE = (right: boolean) => `<svg viewBox="0 0 30 42" width="24" height="34" aria-hidden="true"><rect x="2" y="2" width="26" height="38" rx="13" fill="#2a1d10" stroke="#ffd86a" stroke-width="2.4"/><path d="M15 2 V17 M2 17 H28" stroke="#ffd86a" stroke-width="2"/><path class="tp-button" d="${right ? 'M15 3.5 Q26.5 4 26.5 15.8 L15 15.8 Z' : 'M15 3.5 Q3.5 4 3.5 15.8 L15 15.8 Z'}" fill="#ff8a2a"/></svg>`;

/** A visual demonstration only. It never dispatches input or takes focus.
 *  A press is shown standing still: the place itself is marked (a ring on the ground, a frame round a button) with a small mouse beside
 *  it whose button blinks. Only a drag moves, slowly, with the game's own cursor. It steps aside while the player's own button is down. */
export class TutorialPointer {
  private root = document.createElement('div');
  private cursor = document.createElement('img');
  private tag = document.createElement('em');
  private mark = document.createElement('i');
  private box = document.createElement('div');
  private animation = 0;
  private started = 0;
  private last = 0;
  private shape = '';
  private at: { from: GuidePoint; to: GuidePoint } | null = null;
  private busy = false;
  private quietUntil = 0;

  constructor() {
    this.root.className = 'tutorial-pointer';
    this.root.setAttribute('aria-hidden', 'true');
    this.root.hidden = true;
    this.cursor.className = 'tp-cursor';
    this.cursor.alt = '';
    this.cursor.src = cursorImageSource('iron-arrow');
    this.tag.className = 'tp-tag';
    this.box.className = 'tp-box';
    this.root.append(this.box, this.mark, this.cursor, this.tag);
    document.body.append(this.root);
    window.addEventListener('pointerdown', () => { this.busy = true; }, true);
    for (const up of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(up, () => {
      if (this.busy) { this.busy = false; this.quietUntil = performance.now() + 1200; }
    }, true);
  }

  show(getGesture: () => GuideGesture | undefined) {
    this.hide();
    this.started = this.last = performance.now();
    this.at = null;
    const paint = (now: number) => {
      this.animation = requestAnimationFrame(paint);
      const gesture = getGesture(), dt = Math.min(.1, (now - this.last) / 1000);
      this.last = now;
      const away = this.busy || now < this.quietUntil;
      this.root.hidden = !gesture || !!document.querySelector('#settings:not([hidden]), #help:not([hidden])') || (away && !!gesture.to);
      if (!gesture || this.root.hidden) { this.started = now; return; }
      // what it points at sways (men on their feet): follow it softly, but jump with a real change of place
      const want = { from: gesture.from, to: gesture.to ?? gesture.from }, k = 1 - Math.exp(-dt * 7);
      const soft = (a: GuidePoint, b: GuidePoint) => Math.hypot(a.x - b.x, a.y - b.y) > 160 ? { ...b } : { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      this.at = this.at ? { from: soft(this.at.from, want.from), to: soft(this.at.to, want.to) } : want;
      const { from, to } = this.at, touch = matchMedia('(pointer: coarse)').matches;
      const drag = !!gesture.to, right = !!gesture.secondary;
      const shape = `${touch ? 'touch' : right ? 'right' : 'left'}-${drag ? 'drag' : 'press'}`;
      if (shape !== this.shape) {
        this.shape = shape;
        this.tag.innerHTML = `${touch ? '' : MOUSE(right)}<b>${drag ? '끌기' : touch ? '터치' : right ? '우클릭' : '클릭'}</b>`;
      }
      this.cursor.hidden = !drag;
      this.mark.hidden = drag;
      this.tag.hidden = false;
      this.box.hidden = !gesture.box;
      if (!drag) {
        const r = gesture.rect;
        this.mark.className = r ? 'tp-frame' : `tp-ring${right ? ' right' : ''}`;
        this.mark.style.cssText = r ? `left:${r.left - 5}px;top:${r.top - 5}px;width:${r.width + 10}px;height:${r.height + 10}px` : `left:${from.x}px;top:${from.y}px`;
        this.tag.style.opacity = '1';
        this.placeTag(r ? r.right - 30 : from.x + 38, r ? r.bottom - 8 : from.y - 20);
        return;
      }
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const pose = reduced ? { travel: 1, alpha: 1, pressed: true } : dragPose(((now - this.started) % DRAG_MS) / DRAG_MS);
      const x = from.x + (to.x - from.x) * pose.travel, y = from.y + (to.y - from.y) * pose.travel;
      this.cursor.classList.toggle('press', pose.pressed);
      this.cursor.style.transform = `translate(${x}px, ${y}px)`;
      this.cursor.style.opacity = this.tag.style.opacity = this.box.style.opacity = String(pose.alpha);
      this.placeTag(x + 40, y + 26);
      if (gesture.box) {
        this.box.style.left = `${Math.min(from.x, x)}px`; this.box.style.top = `${Math.min(from.y, y)}px`;
        this.box.style.width = `${Math.abs(x - from.x)}px`; this.box.style.height = `${Math.abs(y - from.y)}px`;
      }
    };
    this.animation = requestAnimationFrame(paint);
  }

  /** Beside what it names, never off the screen. */
  private placeTag(x: number, y: number) {
    this.tag.style.transform = `translate(${Math.max(6, Math.min(x, innerWidth - 112))}px, ${Math.max(6, Math.min(y, innerHeight - 50))}px)`;
  }

  hide() {
    cancelAnimationFrame(this.animation);
    this.root.hidden = true;
  }
}
