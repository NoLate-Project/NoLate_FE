# 일정 입력 세 화면 디자인 검토

2026-12-07 · omd:designer-review · design_md_read_at 2026-12-07T23:58:35+09:00

DESIGN.md 19–21, 30–31, 48행과 [승인한 시안](../../2026-12-07-time-editor-proposal/grouped/flow.png)을 기준으로 실제 앱을 대조했다. 파일명은 src/modules/schedule 아래 구현을 가리킨다.

| 판정 | 내용 | 근거 |
|---|---|---|
| WARN 해소 | 정보 경계가 모호했던 화면을 네 영역으로 묶었다. 시간 행과 조절기에 배경을 덧씌우지 않았다. | ScheduleFormGroup.tsx 6–20행, ScheduleAddModal.tsx 523·646·695행, ScheduleAddDateTimeSection.tsx 34행, ScheduleEditScreen.tsx 261·382·447·483행, QuickSchedulePreviewStep.tsx 266–429행, [세 화면](../dark-closed.png) |
| WARN 해소 | 첫 캡처에서 날짜가 우측 화살표보다 위에 놓였다. 줄바꿈이 가능한 행 안에서 세로 중앙에 맞췄다. | ScheduleTimeEditor.tsx 279–300행, [펼친 상태](../dark-open.png) |
| FYI | 시안에서 생략했던 종일·종료 날짜 설정을 등록과 수정의 더보기 안에 보존했다. 여러 날의 일정은 처음부터 양쪽 날짜를 표시한다. | ScheduleTimeEditor.tsx 101–105, 187–238행, [종일 전환](../options.png) |
| FYI | 미리보기에서 종료를 누르면 전용 편집기가 열린다. 적용하면 시작과 출발은 그대로 두고 길이만 바꾼다. | useQuickScheduleDraftController.ts 226–274행, [시각 선택](../pickers.png) |

미해결 BLOCK 0건, WARN 0건, FYI 2건.
