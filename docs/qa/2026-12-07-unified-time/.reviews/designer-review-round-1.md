# 출발과 시작을 한곳에서 읽는 일정 입력 화면

2026-12-07 · omd:designer-review · design_md_read_at 2026-12-07T18:52:54+09:00
워크스페이스의 `DESIGN.md` 14, 19–21, 24, 29–30, 44–45행을 적용했다. 등록·수정·빠른 일정 미리보기의 같은 리허설 예시를 비교했다.

| 판정 | 관찰과 조치 | 확인한 위치 |
|---|---|---|
| WARN 해소 | [이전 두 화면](../before.png)에서는 경로 위의 시작과 아래의 출발을 따로 찾아야 했다. [세 화면](../forms.png)에 같은 순서로 날짜와 ‘출발 → 시작’을 배치했다. 두 시각의 역할을 글자로도 표시한다. | ScheduleTravelTimes.tsx 68–96행, ScheduleDateTimeFields.tsx 151–164행, QuickSchedulePreviewStep.tsx 275–285, 379–396행 |
| WARN 해소 | 첫 구현의 파란 시각이 위로 떴고 375pt에서 ‘오늘’이 혼자 줄을 차지했다. 두 시각을 16pt로 맞추고 내부 여백을 조정했다. [작은 화면](../small.png)의 날짜·출발·시작은 모두 같은 높이에 있다. | ScheduleTravelTimes.tsx 57–58, 69–93, 168–176행, ScheduleDateTimeFields.tsx 166–174행 |
| WARN 해소 | [시작을 편집할 때](../time.png) 여유시간이나 다른 출발 행이 남지 않는다. [출발을 눌렀을 때](../flow.png)만 도착 목표·이동시간·여유시간을 읽는다. [5분 증가](../lead.png) 뒤에도 일정 시작은 오후 9시다. | ScheduleDateTimeFields.tsx 128–164행, ScheduleTravelTimes.tsx 96–111행, scheduleEditRouteReturn.test.tsx 744–800행 |
| FYI | [다크 모드](../dark.png)에서도 출발은 파랑, 시작은 기본 글자색이다. [이동 없는 일정](../empty.png)은 일시만 보이고 종료 시간과 종일을 따로 켤 수 있다. 여러 날짜에 걸친 일정과 날짜·시간 재확인 경고가 있는 미리보기는 날짜 범위와 경고를 유지한다. | ScheduleDateTimeFields.tsx 34–40, 92–149행, QuickSchedulePreviewStep.tsx 225–285행 |

미해결 BLOCK 0건, WARN 0건. iPhone 시뮬레이터에서 육안과 접근성 트리로 확인했다. 처음 쓰는 사람을 대상으로 한 이해도 조사와 VoiceOver 음성 검증은 수행하지 않았다.
