// Pure input routing: a mouse gesture that ends over the HUD is never a battlefield command.
export const primaryPress = (button: number) => button === 0;
export type MouseAction = 'ignore' | 'aim-cancel' | 'aim-target' | 'line' | 'command' | 'box' | 'select';
export function mouseReleaseAction(button: number, aiming: boolean, box: boolean, line: boolean, onField: boolean): MouseAction {
  if (button === 2 && line && !aiming) return 'line'; // begun on the field: let go over the HUD it still counts
  if (!onField) return 'ignore';
  if (aiming) return button === 2 ? 'aim-cancel' : primaryPress(button) ? 'aim-target' : 'ignore';
  if (button === 2) return line ? 'line' : 'command';
  if (primaryPress(button)) return box ? 'box' : 'select';
  return 'ignore';
}

// Track completed battlefield clicks instead of a native dblclick: the locked cursor
// forwards pointer events, and drags, HUD input and orders must not count as clicks.
export interface UnitClick { id: number; x: number; y: number; at: number }
export function unitDoubleClick(first: UnitClick | null, second: UnitClick): boolean {
  return first !== null && first.id === second.id && second.at >= first.at
    && second.at - first.at <= 400 && Math.hypot(second.x - first.x, second.y - first.y) <= 24;
}
/** A right click that follows a drawn line at once, where the line ended, is the button bouncing, not a new order. */
export const lineBounce = (end: { x: number; y: number; at: number }, x: number, y: number, now: number) => now - end.at < 220 && Math.hypot(x - end.x, y - end.y) < 40;
