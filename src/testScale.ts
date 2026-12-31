/** 테스트 표본 크기: `npm run test:full`(배포 전 검사)은 많은 표본, 평소 `npm test`는 적은 표본으로 같은 검사를 한다. */
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
export const FULL = env.npm_lifecycle_event === 'test:full' || env.TEST_FULL === '1';
export const sample = (full: number, quick: number) => (FULL ? full : quick);
