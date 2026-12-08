# 캘린더 일정 시각 디자인 검토

2026-12-08 · omd:designer-review · design_md_read_at 2026-12-08T00:49:12+09:00

DESIGN.md 10·14·30–31·48행과 iPhone 17 Pro 기본 글자 크기의 월간 캘린더를 대조했다.

| 판정 | 관찰 | 근거 |
|---|---|---|
| WARN 해소 | 종료가 저장돼도 설명 문구만 보였다. 출발과 종료를 기존 12pt 숫자 두 줄로 정렬했다. | ScheduleAgendaCard.tsx 63–70·126–151행, ScheduleAgendaCard.styles.ts 149–184행, [변경 전](../before.png) · [변경 후](../dark.png) |
| WARN 해소 | 좁은 열에서 오전·오후가 날짜와 같은 줄에 남았다. 날짜 뒤에서 줄을 바꿔 오전·오후와 시각을 함께 읽게 했다. | ScheduleAgendaCard.tsx 105–112행, [자정 종료](../midnight.png) · [전날 출발](../yesterday.png) |
| FYI | 시트에서 출발·종료의 명암 대비는 라이트 5.99·5.07 대 1, 다크 7.94·5.22 대 1이다. 기존 테마의 글자색과 표면색으로 계산했다. | ThemeContext.tsx 36–66행, ScheduleAgendaViews.tsx 628행, ScheduleAgendaCard.tsx 87–89·145행 |
| FYI | 시트를 열고 닫아도 제목, 장소, 시간 열 및 하단 버튼이 겹치지 않는다. 행 누르기와 스와이프를 유지하고 새 버튼이나 배경을 추가하지 않았다. | ScheduleAgendaCard.tsx 157–208행, [펼친 시트](../expanded.png) · [목록형](../list.png) |

미해결 BLOCK 0건, WARN 0건. 운영 계정 데이터와 실기기에서는 확인하지 않았다.
