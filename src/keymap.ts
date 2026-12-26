// 전투 단축키 설정: every key the battle answers to (but the squad numbers and their Ctrl/Shift/Alt chords, Esc and the
// mouse) can be set in 설정 → 조작. Keys are kept by KeyboardEvent.code, so a Korean keyboard layout (ㅁ for A) still works.

export type KeyAction =
  | 'attack' | 'move' | 'patrol' | 'stop' | 'hold' | 'delegate' | 'pace' | 'prison'
  | 'form1' | 'form2' | 'form3' | 'form4' | 'all'
  | 'panUp' | 'panDown' | 'panLeft' | 'panRight' | 'rotL' | 'rotR' | 'zoomIn' | 'zoomOut'
  | 'pause' | 'terrain' | 'lock' | 'help';

/** In the order the settings list shows them, each with its name and its keys out of the box. */
export const KEY_ACTIONS: { id: KeyAction; name: string; keys: string[] }[] = [
  { id: 'attack', name: '공격 이동', keys: ['KeyA'] },
  { id: 'move', name: '이동', keys: ['KeyM'] },
  { id: 'patrol', name: '순찰', keys: ['KeyP'] },
  { id: 'stop', name: '정지', keys: ['KeyS'] },
  { id: 'hold', name: '위치 사수', keys: ['KeyH'] },
  { id: 'delegate', name: '위임', keys: ['KeyR'] },
  { id: 'pace', name: '발걸음 맞춤', keys: ['KeyG'] },
  { id: 'prison', name: '포로 부대 호출', keys: ['KeyT'] },
  { id: 'form1', name: '진형: 자유', keys: ['F1'] },
  { id: 'form2', name: '진형: 밀집 방진', keys: ['F2'] },
  { id: 'form3', name: '진형: 넓은 방진', keys: ['F3'] },
  { id: 'form4', name: '진형: 돌파', keys: ['F4'] },
  { id: 'all', name: '전체 선택', keys: ['Backquote'] },
  { id: 'panUp', name: '화면 위로', keys: ['ArrowUp'] },
  { id: 'panDown', name: '화면 아래로', keys: ['ArrowDown'] },
  { id: 'panLeft', name: '화면 왼쪽으로', keys: ['ArrowLeft'] },
  { id: 'panRight', name: '화면 오른쪽으로', keys: ['ArrowRight'] },
  { id: 'rotL', name: '화면 회전 (왼쪽)', keys: ['KeyQ'] },
  { id: 'rotR', name: '화면 회전 (오른쪽)', keys: ['KeyE'] },
  { id: 'zoomIn', name: '확대', keys: ['Equal', 'NumpadAdd'] },
  { id: 'zoomOut', name: '축소', keys: ['Minus', 'NumpadSubtract'] },
  { id: 'pause', name: '일시정지', keys: ['Space'] },
  { id: 'terrain', name: '지형 보기', keys: ['KeyV'] },
  { id: 'lock', name: '마우스 가두기', keys: ['KeyL'] },
  { id: 'help', name: '단축키 보기', keys: ['Slash'] },
];

/** Keys no action may take: the squad numbers, Esc, Enter and the modifiers keep their own work. */
export const RESERVED = new Set(['Escape', 'Enter', 'F5', 'F11', 'F12', 'NumpadEnter', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'ContextMenu',
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `Digit${n}`)]);

export type KeyMap = Record<KeyAction, string[]>;
const STORE = 'isles.keys';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

export const defaultKeys = (): KeyMap => Object.fromEntries(KEY_ACTIONS.map((a) => [a.id, [...a.keys]])) as KeyMap;

/** The saved map over the defaults (an action not saved, or saved wrong, keeps its own). */
export function loadKeys(store: Store): KeyMap {
  const map = defaultKeys();
  try {
    const saved = JSON.parse(store.getItem(STORE) ?? '{}') as Partial<Record<string, unknown>>;
    for (const a of KEY_ACTIONS) {
      const v = saved[a.id];
      if (Array.isArray(v) && v.every((k) => typeof k === 'string' && !RESERVED.has(k))) map[a.id] = v as string[];
    }
  } catch { /* a broken save: the defaults */ }
  return map;
}
export function saveKeys(store: Store, map: KeyMap) { try { store.setItem(STORE, JSON.stringify(map)); } catch { /* blocked: this visit only */ } }

/** Give an action one key. Another action that had it gets this one's old key instead (a swap), so nothing is left on two
 *  actions; returns that other action, if any. A reserved key is refused (null map change, returns false). */
export function bindKey(map: KeyMap, action: KeyAction, code: string): KeyAction | null | false {
  if (RESERVED.has(code)) return false;
  const old = map[action];
  const other = KEY_ACTIONS.find((a) => a.id !== action && map[a.id].includes(code))?.id ?? null;
  if (other) map[other] = [...map[other].filter((k) => k !== code), ...old.filter((k) => !map[other].includes(k))].slice(0, 2);
  map[action] = [code];
  return other;
}

/** The action a key press means, if any. */
export function actionOf(map: KeyMap, code: string): KeyAction | null {
  for (const a of KEY_ACTIONS) if (map[a.id].includes(code)) return a.id;
  return null;
}

const NAMES: Record<string, string> = {
  Space: 'Space', Backquote: '~', Minus: '-', Equal: '=', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'",
  Comma: ',', Period: '.', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Tab: 'Tab', CapsLock: 'Caps', Backspace: '⌫', Delete: 'Del',
  Insert: 'Ins', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *',
  NumpadDivide: 'Num /', NumpadDecimal: 'Num .', Digit0: '0', Lang1: '한/영', Lang2: '한자', IntlBackslash: '\\',
};
/** How a key is written on screen: KeyA → A, Numpad5 → Num 5. */
export function keyName(code: string): string {
  if (NAMES[code]) return NAMES[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Numpad\d$/.test(code)) return `Num ${code.slice(6)}`;
  if (/^Digit\d$/.test(code)) return code.slice(5);
  return code;
}
/** An action's keys as the player reads them: “= / Num +”. */
export const keysOf = (map: KeyMap, action: KeyAction) => map[action].map(keyName).join(' / ') || '없음';
