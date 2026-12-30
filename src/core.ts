// 시험판 2 — 최소 구성판 (2026-12-30). 남기는 것: 병사, 병종, 모집, 편성, 승급, 전투, 지휘, 부상과 전사, 원정, 자원.
// 잠시 끄는 것: 유물, 장비, 교리(묶음·각성 포함), 가문 병사, 숨은 기질, 특전, 길 위의 사건, 장수 추가 영입, 전설의 용사.
// 이 판의 단 하나의 질문: 이 기능이 나만의 군대를 만들고 지휘하는 재미를 얼마나 높여주는가?
// 시스템을 다시 켤 때는 아래 목록에서 하나씩 빼고, 그 판에서 재미가 늘었는지 본다.
/** On in the game; the original game's tests run with ISLES_CORE=0 (npm test does both: the suite as the full game, then core.test as this). */
export const CORE = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env?.ISLES_CORE !== '0';
/** 입문 해금 중 이 판에서 열린 채로 두는 것: 모집(마을), 위임(지휘), 진형(편성). 나머지는 끝까지 닫혀 있다. */
export const CORE_OPEN = ['hire', 'delegate', 'formation'] as const;
