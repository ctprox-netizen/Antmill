export interface GuidePoint { x: number; y: number }
export interface GuideGesture {
  from: GuidePoint;
  to?: GuidePoint;
  box?: boolean;
  secondary?: boolean;
}

export function guidePoint(selector: string): GuidePoint | undefined {
  const target = document.querySelector(selector);
  if (!target?.getClientRects().length) return;
  const box = target.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

const ARROW = `<svg viewBox="0 0 40 52" width="52" height="68" aria-hidden="true"><path d="M3 3 L3 41 L13 32 L20 48 L27 45 L20 29 L34 29 Z" fill="#ffd86a" stroke="#1a1006" stroke-width="3.2" stroke-linejoin="round"/><path d="M7 11 L7 32 L13 27" fill="none" stroke="#fff6d0" stroke-width="2" stroke-linecap="round" opacity=".85"/></svg>`;
const MOUSE = (right: boolean) => `<svg viewBox="0 0 30 42" width="30" height="42" aria-hidden="true"><rect x="2" y="2" width="26" height="38" rx="13" fill="#2a1d10" stroke="#ffd86a" stroke-width="2.4"/><path d="M15 2 V17 M2 17 H28" stroke="#ffd86a" stroke-width="2"/><path d="${right ? 'M15 3.5 Q26.5 4 26.5 15.8 L15 15.8 Z' : 'M15 3.5 Q3.5 4 3.5 15.8 L15 15.8 Z'}" fill="#ff8a2a"/></svg>`;

/** A visual demonstration only. It never dispatches input or takes focus.
 *  A big gold arrow with a dark rim (seen on any ground), that eases in, presses down and sends a ripple from where it presses;
 *  a right click also shows a little mouse with its right button lit and the word 우클릭. */
export class TutorialPointer {
  private root = document.createElement('div');
  private cursor = document.createElement('span');
  private tag = document.createElement('em');
  private ripple = document.createElement('i');
  private box = document.createElement('div');
  private animation = 0;
  private started = 0;
  private shape = '';

  constructor() {
    this.root.className = 'tutorial-pointer';
    this.root.setAttribute('aria-hidden', 'true');
    this.root.hidden = true;
    this.cursor.className = 'tp-cursor';
    this.tag.className = 'tp-tag';
    this.ripple.className = 'tp-ripple';
    this.root.append(this.box, this.ripple, this.cursor);
    document.body.append(this.root);
  }

  show(getGesture: () => GuideGesture | undefined) {
    this.hide();
    this.started = performance.now();
    const paint = (now: number) => {
      this.animation = requestAnimationFrame(paint);
      const gesture = getGesture();
      this.root.hidden = !gesture || !!document.querySelector('#settings:not([hidden]), #help:not([hidden])');
      if (!gesture || this.root.hidden) return;
      const { from, to = from, secondary, box } = gesture;
      const touch = matchMedia('(pointer: coarse)').matches;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const moving = to.x !== from.x || to.y !== from.y;
      const cycle = moving ? 2400 : 1500;
      const time = reduced ? .6 : ((now - this.started) % cycle) / cycle;
      // a drag: come in, press at the start, glide (eased) to the end, let go; a click: hover in, press, ripple, rest
      const ease = (t: number) => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      const travel = moving ? ease(Math.min(1, Math.max(0, (time - .25) / .5))) : 0;
      const approach = reduced ? 0 : Math.max(0, 1 - time / .18); // drifts in from below right at each start
      const x = from.x + (to.x - from.x) * travel + approach * 46;
      const y = from.y + (to.y - from.y) * travel + approach * 46;
      const pressed = moving ? time >= .2 && time < .8 : time >= .3 && time < .5;
      const shape = touch ? 'touch' : secondary ? 'right' : 'left';
      if (shape !== this.shape) {
        this.shape = shape;
        this.cursor.innerHTML = touch ? '<b class="tp-finger"></b>' : ARROW;
        if (secondary && !touch) { this.tag.innerHTML = `${MOUSE(true)}<b>우클릭</b>`; this.cursor.append(this.tag); }
      }
      this.cursor.classList.toggle('press', pressed);
      this.cursor.style.transform = `translate(${x}px, ${y}px)`;
      this.cursor.style.opacity = String(reduced ? 1 : Math.min(1, time / .1, (1 - time) / .08));
      // the ripple: from the press point, for a moment after it goes down
      const since = moving ? time - .2 : time - .3;
      const rippling = !reduced && since >= 0 && since < .35;
      this.ripple.hidden = !rippling;
      if (rippling) {
        const k = since / .35, at = moving ? from : { x, y };
        this.ripple.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%) scale(${.3 + k * 1.4})`;
        this.ripple.style.opacity = String(1 - k);
        this.ripple.classList.toggle('right', !!secondary);
      }
      this.box.hidden = !box || time < .2;
      if (!this.box.hidden) {
        this.box.style.cssText = `left:${Math.min(from.x, x)}px;top:${Math.min(from.y, y)}px;width:${Math.abs(x - from.x)}px;height:${Math.abs(y - from.y)}px`;
      }
    };
    this.animation = requestAnimationFrame(paint);
  }

  hide() {
    cancelAnimationFrame(this.animation);
    this.root.hidden = true;
  }
}
