// Pure input routing: a mouse gesture that ends over the HUD is never a battlefield command.
export const primaryPress = (button: number) => button === 0;
export type MouseAction = 'ignore' | 'aim-cancel' | 'aim-target' | 'line' | 'command' | 'box' | 'select';
export function mouseReleaseAction(button: number, aiming: boolean, box: boolean, line: boolean, onField: boolean): MouseAction {
  if (!onField) return 'ignore';
  if (aiming) return button === 2 ? 'aim-cancel' : primaryPress(button) ? 'aim-target' : 'ignore';
  if (button === 2) return line ? 'line' : 'command';
  if (primaryPress(button)) return box ? 'box' : 'select';
  return 'ignore';
}
