import { CURSOR_ART } from './cursorArt.ts';
// A single cursor policy for desktop mouse and the browser's confined cursor.
export type GameCursor = 'iron-arrow' | 'gauntlet' | 'move' | 'sword' | 'ranged' | 'shield' | 'grab' | 'forbidden' | 'hourglass';
export type CursorAim = 'attack' | 'move' | 'patrol' | null;
export type CursorUI = 'none' | 'blocked' | 'hold' | 'drag' | 'action';
export const CURSOR_HOTSPOTS: Record<GameCursor, [number, number]> = {
  'iron-arrow': [1, 1], gauntlet: [1, 1], move: [16, 16], sword: [1, 1], ranged: [16, 16],
  shield: [16, 16], grab: [1, 1], forbidden: [16, 16], hourglass: [16, 16],
};
export const CURSOR_FALLBACK: Record<GameCursor, string> = {
  'iron-arrow': 'default', gauntlet: 'pointer', move: 'move', sword: 'crosshair', ranged: 'crosshair',
  shield: 'pointer', grab: 'grabbing', forbidden: 'not-allowed', hourglass: 'wait',
};
export interface CursorState {
  loading: boolean; nativeDrag: boolean; gesture: 'none' | 'pan' | 'box' | 'line' | 'card';
  ui: CursorUI; field: boolean; selected: boolean; aim: CursorAim;
  ground: boolean; foe: boolean; ally: boolean; rangedOnly: boolean;
}
export function resolveCursor(s: CursorState): GameCursor {
  if (s.loading) return 'hourglass';
  if (s.nativeDrag || s.gesture === 'pan' || s.gesture === 'box') return 'grab';
  if (s.gesture === 'line') return s.field && s.selected && s.ground ? 'move' : 'forbidden';
  const attack = s.rangedOnly ? 'ranged' : 'sword';
  if (s.gesture === 'card') {
    if (s.ui === 'drag') return 'grab';
    return s.field && s.selected && (s.foe || s.ground) ? attack : 'forbidden';
  }
  if (s.ui === 'blocked') return 'forbidden';
  if (s.ui === 'hold') return s.selected ? 'shield' : 'forbidden';
  if (s.ui === 'drag') return 'grab';
  if (s.ui === 'action') return 'gauntlet';
  if (!s.field) return 'iron-arrow';
  if (s.aim) {
    if (!s.selected) return 'forbidden';
    if (s.aim === 'attack') return s.foe || s.ground ? attack : 'forbidden';
    return s.ground ? 'move' : 'forbidden';
  }
  if (s.selected && s.foe) return attack;
  if (s.ally) return 'gauntlet';
  // Selection alone is not a movement order; keep the neutral cursor over empty terrain.
  return 'iron-arrow';
}
/** Keep assets relative to the game's actual deployment base, not the host's root. */
export function cursorAsset(base: string, cursor: GameCursor): string {
  return `${base}assets/cursors/${cursor}.png`;
}
export function nativeCursor(base: string, cursor: GameCursor): string {
  const [x,y] = CURSOR_HOTSPOTS[cursor];
  const cur = cursorAsset(base, cursor).replace(/\.png$/, '.cur');
  const neutral = cursor === 'iron-arrow' ? '' : `url("${cursorAsset(base, 'iron-arrow').replace(/\.png$/, '.cur')}") 1 1, url("${CURSOR_ART['iron-arrow']}") 1 1, `;
  return `url("${cur}") ${x} ${y}, url("${CURSOR_ART[cursor]}") ${x} ${y}, url("${cursorAsset(base, cursor)}") ${x} ${y}, ${neutral}${CURSOR_FALLBACK[cursor]}`;
}

export function cursorImageSource(cursor: GameCursor) { return CURSOR_ART[cursor]; }
