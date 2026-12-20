# 4장 1번 노드 — 해안 상륙전 지형 초안 (독립 시안)
- 0.193.0 main 기준. 기존 캠페인, 저장, 전투 및 UI 파일은 수정하지 않음.
- 기존 Island/Tile 구조와 이동 판정을 이용한 지형 데이터. 해안 집결지, 3개 접근로, 2단계 방어선과 최종 목표 지형.
- 중앙 길과 양 측면 우회로; 0~2 높이와 명시적 경사로, 통과 불가 성벽 타일. 방어 구조물은 별도 메타데이터.
- 임시 이름, 방어선 배치 및 지형 수치는 시안. 병력, AI, 승패/점령 및 상륙 연출은 아직 미연결.
- Blender 프리뷰는 같은 데이터에서 생성한 독립 렌더링(실제 게임 화면이 아님). 선박, 군기, 수목 및 성벽 모델은 시안 전용.

검증: node --test src/chapter4Coast.test.ts (3개 통과), 신규 지형 모듈 TypeScript 검사 통과.

재현 (Node 24+, Blender 4.3+):
```sh
node tools/chapter4-coast/export.mjs
blender -b -P tools/chapter4-coast/render.py
```
결과 PNG는 tools/chapter4-coast/에 생성된다. 생성 JSON/PNG는 커밋하지 않는다.
