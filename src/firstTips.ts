// 처음 마주칠 때 안내: a short card the first time a player meets each system, never again after (a setting turns them off
// or shows them all again). Two lines at most: what it is and what to do about it, told at the moment it matters.
export type TipId = 'village' | 'hidden' | 'noble' | 'wound' | 'death' | 'recover' | 'scar' | 'promote' | 'relic' | 'gear' | 'hero' | 'perk' | 'shop' | 'delegate';

export interface Tip { crest: string; kicker: string; title: string; lines: string[] }

export const TIPS: Record<TipId, Tip> = {
  village: { crest: '⚑', kicker: '처음 온 마을', title: '병사 모집', lines: ['칸을 한 번 누르면 그 병사의 강점과 기질이 칸에 보이고, 한 번 더 누르면 고용합니다.', '아래 「정보 보기」를 켜면 모든 칸에 강점과 기질이 보입니다.'] },
  shop: { crest: '⚒', kicker: '처음 본 장비 상점', title: '장비 상점', lines: ['장비는 병사 한 명에게 입히는 물건입니다. 병종마다 입을 수 있는 장비가 다릅니다.', '필요 없는 장비는 마을에서 반값에 팔 수 있습니다.'] },
  hidden: { crest: '?', kicker: '처음 본 숨은 기질', title: '숨은 기질', lines: ['물음표는 아직 드러나지 않은 기질입니다.', '첫 전투를 치르면 드러납니다. 좋을 수도, 나쁠 수도 있습니다.'] },
  noble: { crest: '♛', kicker: '처음 본 귀족 병종', title: '귀족 가문의 병사', lines: ['가문의 정예입니다. 처음부터 2티어 이상이라 강하지만 값이 비쌉니다.', '대신 승급에 드는 경험치는 일반 병사보다 적습니다.'] },
  wound: { crest: '✚', kicker: '처음 입은 부상', title: '부상', lines: ['쓰러진 병사가 부상을 입었습니다. 부상 중에는 약해지고, 또 쓰러지면 죽습니다.', '대기로 빼 두거나 야영지에서 쉬면 회복할 기회가 커집니다.'] },
  death: { crest: '✝', kicker: '처음 잃은 병사', title: '전사', lines: ['부상 중에 다시 쓰러진 병사는 돌아오지 않습니다.', '부상병은 전투에서 빼 두는 것도 방법입니다.'] },
  recover: { crest: '✚', kicker: '처음 회복한 병사', title: '부상 회복', lines: ['전투에서 이길 때마다 부상병이 회복할 기회가 있습니다.', '싸운 병사는 10%, 대기 중인 병사는 30%입니다.'] },
  scar: { crest: '⚔', kicker: '처음 남은 흉터', title: '흉터', lines: ['부상이 나으면서 흉터가 남았습니다. 흉터는 기질처럼 계속 남습니다.', '병사 정보창에서 효과를 볼 수 있습니다.'] },
  promote: { crest: '▲', kicker: '처음 승급 가능', title: '승급', lines: ['경험치가 찬 병사 카드에 「승급」 버튼이 생겼습니다.', '누르면 갈래를 골라 더 강한 병종으로 올립니다.'] },
  relic: { crest: '◆', kicker: '처음 얻은 유물', title: '유물', lines: ['유물은 이번 원정이 끝날 때까지 부대 전체에 효과를 줍니다.', '유물 그림에 마우스를 올리면 효과가 보입니다.'] },
  gear: { crest: '⚒', kicker: '처음 얻은 장비', title: '장비', lines: ['부대 편성 화면에서 장비를 병사 카드에 끌어다 놓으면 입힙니다.', '장비마다 입을 수 있는 병종이 정해져 있습니다.'] },
  hero: { crest: '★', kicker: '처음 얻은 장수', title: '장수', lines: ['장수가 부대에 합류했습니다. 장수는 고유한 능력을 가지고 공훈을 쌓아 강해집니다.', '쓰러져도 죽지 않지만, 부상을 입으면 한동안 약해집니다.'] },
  delegate: { crest: '⚙', kicker: '손을 덜어 주는 기능', title: '위임', lines: ['부대를 고르고 R, 또는 Alt+숫자·부대 카드 우클릭이면 한 번에 맡깁니다.', '누를 때마다 진형 → 돌진 → 해제. 깃발·무덤 같은 목표 지점에는 직접 보내야 합니다.'] },
  perk: { crest: '✦', kicker: '처음 얻은 특전', title: '특전', lines: ['1장 보스까지 와서 특전을 얻었습니다.', '다음 원정을 시작할 때 하나를 골라 가지고 갑니다.'] },
};

const KEY = 'isles.tips';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function tipsSeen(store: Store): Set<TipId> {
  try { return new Set(JSON.parse(store.getItem(KEY) ?? '[]') as TipId[]); } catch { return new Set(); }
}
export function markTip(store: Store, id: TipId) {
  const seen = tipsSeen(store); seen.add(id);
  try { store.setItem(KEY, JSON.stringify([...seen])); } catch { /* storage full or blocked: the tip may show again */ }
}
export function resetTips(store: Store) { try { store.setItem(KEY, '[]'); } catch { /* ignore */ } }
const OFF = 'isles.tipsOff';
export const tipsOff = (store: Pick<Storage, 'getItem'>) => store.getItem(OFF) === '1';
export function setTipsOff(store: Store, off: boolean) { try { store.setItem(OFF, off ? '1' : '0'); } catch { /* ignore */ } }
