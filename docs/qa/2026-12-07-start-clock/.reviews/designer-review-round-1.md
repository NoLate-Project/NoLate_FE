# Designer review — round 1

2026-12-07 · 루트 DESIGN.md 재검토 · iPhone 시뮬레이터 402 × 874pt · 일반 글자 크기

**PASS** · BLOCK 0 · WARN 0 · FYI 1

- ScheduleEditScreen.tsx 426–489행과 ScheduleAddDateTimeSection.tsx 131–237행은 여유시간이 있을 때 도착 시각을 먼저 보여주고 그 아래 실제 시작을 명시한다. 여유시간이 없을 때는 시작 한 줄만 유지한다. ScheduleStartArrival.tsx 24–40행에서 날짜가 다르면 다음 날을 붙인다.
- 시간 버튼을 누르면 실제 시작과 같은 값으로 선택기를 연다. ScheduleEditScreen.tsx 611행과 ScheduleAddDateTimeSection.tsx 396행에서 확인했다. 21시에서 22시로 바꾼 후 도착은 19시 30분, 종료는 23시로 보인다.
- 같은 크기와 테마 색을 유지했다. 기본 입력 배경 대비 12pt 보조 글자의 명목 명암비는 라이트 4.74 대 1, 다크 6.30 대 1이다. 시간 버튼은 46pt, 증감 버튼은 48pt다. 선택 상태는 기존 배경과 시간 아이콘으로 표시한다.
- **FYI** · 빠른 일정은 자동화 테스트로 검증했다. Android 실기기와 큰 글자 배치는 이번 검증에 포함하지 않았다.
