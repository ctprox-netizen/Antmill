# Isles (작업용 제목)

안개에서 올라오는 망자 군단으로부터 작은 섬을 지키는 쿼터뷰 3D 전술 로그라이트.
장수 하나와 병사 둘을 뽑아 시작해, 병사를 키우고 RTS처럼 한 명 한 명 움직이며 섬을 하나씩 넘어간다.

설계: [docs/design.md](docs/design.md)

## 실행

```bash
npm install
npm run dev
npm test
```

## 조작

- 드래그로 병사 여럿 선택, 병사를 누르면 한 명 선택 → 갈 곳을 누름. 두 손가락으로 화면 이동
- 카드 옆 버튼: 장수 기술
- 끌기: 화면 이동, 두 손가락·휠: 확대, ⟲⟳: 90도 회전, Ⅱ: 일시정지
- PC: 왼쪽 드래그 선택, 오른쪽 드래그 화면 이동, WASD 화면 이동, Ctrl+A 전체 선택, Esc 선택 해제, Q·E 회전, Space 일시정지

## 출처

3D 모델: [KayKit](https://kaylousberg.com) by Kay Lousberg (CC0) — Medieval Hexagon 팩 (집, 나무, 바위). 병사는 코드로 만든 단순한 도형
