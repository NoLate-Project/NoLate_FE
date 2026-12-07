# 시작 시간과 도착 목표 편집 검토

2026-12-07 · omd:designer-review · 2차 · iPhone 시뮬레이터 iOS 27.0 · 402 × 874pt

워크스페이스의 `DESIGN.md` 19–21, 29–30, 43–45행을 적용했다. 같은 공연 리허설을 [세 화면의 기본 상태](../schedule-forms.png), [시작 시간 선택](../time-only.png), [도착 목표 조절](../target-controls.png), [다크 모드](../arrival-dark.png)에서 비교했다.

## 수정 후 확인

- **해결 · 편집 범위**. 시작 시간을 고를 때 여유시간 조절도 열려 무엇을 바꾸는지 불분명했다. ScheduleDateTimeFields.tsx 39–59행과 QuickScheduleEditStep.tsx 168–205행은 일정 일시만 다룬다. ScheduleTravelTimes.tsx 61–93행은 ‘도착 목표’를 눌러야 조절 버튼을 보인다. ‘일찍 도착’ 행과 중복 편집 영역을 제거했다.
- **해결 · 전환**. ScheduleAddModal.tsx 704–708행과 ScheduleEditScreen.tsx 469–473행에서 도착 목표를 열면 날짜나 시간 선택기가 닫힌다. 반대로 날짜나 시간을 누르면 ScheduleTravelTimes.tsx 29–32행에서 조절을 접는다. QuickScheduleModal.tsx 354–361, 400–410행에서 미리보기의 펼침 상태와 시간 편집창 높이를 따로 관리한다. 저장·적용 버튼을 가리지 않는다.
- **해결 · 위계와 여백**. ScheduleTravelTimes.tsx 46–55, 64–110행에서 파란 예상 출발과 본문색 도착 목표를 한 줄로 읽는다. 기존 14pt 이름과 17pt 시각, 연필 아이콘을 유지한다. ArrivalLeadControl.tsx 27–49행은 8pt 간격, 12pt 모서리, 48pt 증감 버튼을 쓴다. 회색 배경 위에 놓이는 미리보기에서 증감 버튼은 안쪽 배경과 구분된다. 적용 범위 문구는 조절 영역 아래에 한 번만 보인다.
- **해결 · 결과와 예외**. [오후 9시 시작](../edit-time.png) → [도착 목표 오후 6시 30분](../edit-adjust.png) → [5분 줄이기](../edit-override.png)를 확인했다. 시작·종료를 유지한 채 예상 출발과 도착 목표가 5분씩 늦어졌다. 0분과 전날 도착은 quickScheduleModalFlow.test.tsx 806–864행, scheduleAddModalCloseFlow.test.tsx 715–752행에서 확인했다.

미해결 BLOCK 0건, WARN 0건, FYI 1건.

- **FYI · 검증 환경**. ScheduleTravelTimes.tsx 48, 98–109행과 ArrivalLeadControl.tsx 12, 42–49행에서 작은 화면과 큰 글씨는 세로 배치한다. 이번 캡처는 보통 크기 글씨다. Android 실기기와 VoiceOver 음성은 확인하지 않았다.
