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

/** A visual demonstration only. It never dispatches input or takes focus. */
export class TutorialPointer {
  private root = document.createElement('div');
  private cursor = document.createElement('span');
  private box = document.createElement('div');
  private animation = 0;
  private started = 0;

  constructor() {
    this.root.className = 'tutorial-pointer';
    this.root.setAttribute('aria-hidden', 'true');
    this.root.hidden = true;
    this.root.append(this.box, this.cursor);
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
      const time = reduced ? .75 : ((now - this.started) % 2100) / 2100;
      const travel = Math.min(1, Math.max(0, (time - .2) / .55));
      const x = from.x + (to.x - from.x) * travel;
      const y = from.y + (to.y - from.y) * travel;
      this.cursor.textContent = touch ? '●' : secondary ? '↖ 우클릭' : '↖';
      this.cursor.classList.toggle('press', time >= .2 && time < .8);
      this.cursor.style.transform = `translate(${x}px, ${y}px)`;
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
