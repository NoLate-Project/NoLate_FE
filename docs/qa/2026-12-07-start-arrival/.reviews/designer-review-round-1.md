# Designer review — round 1

2026-12-07T13:53:27+09:00 · 루트 DESIGN.md 재검토 · iPhone 402 × 874pt · 일반 글자 크기

**PASS** · BLOCK 0 · WARN 0 · FYI 1

- ScheduleEditScreen.tsx 428–485행과 ScheduleAddDateTimeSection.tsx 133–236행에서 날짜와 시각을 기존 시작 칸에 유지했다. 21시 약속의 150분 전은 오후 6시 30분이다. 접힌 상태에는 추가 항목이 없으며 출발 알림 설정에는 장소와 이동수단만 남는다. RouteSelectScreenContent.tsx 52–63행에서 확인 버튼까지의 흐름을 확인했다.
- ScheduleStartArrival.tsx 39–65행은 시간을 누르면 약속 시각과 15pt 안내, 8pt 간격의 증감 컨트롤을 표시한다. ArrivalLeadControl.tsx 11–48행의 버튼은 최소 48pt이며 현재 값, 증감 단위와 비활성 상태를 읽을 수 있다. 두 테마에서 시각 및 증감 버튼이 잘리지 않는다.
- quickSchedulePresentation.ts 149–173행과 QuickScheduleEditStep.tsx 190–214행의 시각 편집은 빠른 일정 미리보기와 편집 테스트로 확인했다. 약속과 종료 시각을 보존하고 조절한 값만 저장한다.
- **FYI** · Android 시스템 시간 선택기 종료 후 조절 영역과 빠른 일정의 좁은 화면은 실기기에서 추가 확인이 필요하다.
