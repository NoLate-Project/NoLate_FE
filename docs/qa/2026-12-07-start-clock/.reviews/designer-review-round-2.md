# Designer review — round 2

2026-12-07 · 루트 DESIGN.md 재검토 · iPhone 시뮬레이터 402 × 874pt · 기본 글자 크기

**PASS** · BLOCK 0 · WARN 0 · FYI 1

- 1차 화면에서 도착 목표가 실제 시작보다 커서 어떤 시간을 편집하는지 모호했다. ScheduleStartArrival.tsx 24–40행과 79–81행에서 실제 시작을 15pt 굵게 표시하고 ‘오후 6:30 도착 목표’를 12pt로 분리했다. 전날이면 ‘전날’을 붙이고 여유시간이 없으면 보조 문구를 생략한다.
- ScheduleEditScreen.tsx 426–489행과 611행, ScheduleAddDateTimeSection.tsx 131–237행과 396행의 날짜와 시간 선택기는 첫 줄의 일정을 편집한다. QuickSchedulePreviewStep.tsx 330–341행에서도 실제 일정 범위를 먼저 읽는다.
- primary-edit.png와 primary-picker.png 모두 오후 9시를 가리킨다. primary-shifted.png에서 오후 10시로 바꾸면 도착 목표는 오후 7시 30분, 종료는 오후 11시다. primary-dark.png에서 여유시간을 5분 줄이면 도착 목표만 오후 7시 35분으로 변한다.
- 기본 입력 배경 대비 보조 글자의 명암비는 라이트 4.74 대 1, 다크 6.30 대 1이다. 시간 버튼은 46pt, 증감 버튼은 48pt다. 기존 카드, 활성 배경, 시계 아이콘을 유지했다.
- **FYI** · 빠른 일정은 자동화 테스트로 확인했다. Android 실기기와 큰 글자 배치는 검증하지 않았다.
