// 화살과 피해 짝짓기: a blow that lands is shown when an arrow from that shooter at that target lands, the oldest one not yet
// carrying a blow (it once took the newest, so 연속 사격's arrows, one still flying as the next was loosed, handed every blow
// on to the last arrow and all of them landed at once when the burst ended).
export interface BoltLike { t: number; shooterId: number; targetId: number; held?: unknown[]; carries?: boolean }
export function boltFor<T extends BoltLike>(bolts: T[], by: number | undefined, target: number): T | undefined {
  if (by === undefined) return [...bolts].reverse().find((x) => x.t < 1 && x.targetId === target && !!x.held?.length); // a fall follows the blow it came from
  const mine = bolts.filter((x) => x.t < 1 && x.targetId === target && x.shooterId === by);
  return mine.find((x) => !x.carries) ?? mine[mine.length - 1];
}
