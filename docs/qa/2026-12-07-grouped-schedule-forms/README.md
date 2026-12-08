# 일정 등록·수정·미리보기 적용 결과

iOS 27.0 시뮬레이터에서 한국어, 402 × 874pt, 기본 글자 크기로 실제 앱의 세 화면을 열었다. 개발용 진입 경로와 로컬 예시 일정을 사용했다. [이전 화면](../2026-12-07-arrival-control/forms.png) · [승인한 시안](../2026-12-07-time-editor-proposal/grouped/flow.png)

| 상태 | 다크 모드 | 라이트 모드 |
|---|---|---|
| 날짜와 시간 요약 | [세 화면](dark-closed.png) | [세 화면](light-closed.png) |
| 날짜·시각 편집 | [시간 펼치기](dark-open.png) | [시간 펼치기](light-open.png) |
| 도착 여유 5분 늘리기 | [오후 5시 45분 출발](dark-lead.png) | [오후 5시 45분 출발](light-lead.png) |
| 카테고리 지정값이 없어 앱 기본값 10분으로 복원 | [오후 8시 10분 출발](dark-reset.png) | [오후 8시 10분 출발](light-reset.png) |
| 복원 후 접기 | [결과](dark-restored.png) | [결과](light-restored.png) |

개발용 경로 `nolate://internal/schedule-ui-preview?view=create&example=arrival`에서 등록을 열고 같은 경로의 view를 edit, quick으로 바꿔 수정과 미리보기를 확인했다. 시작 오후 9시, 종료 오후 10시, 자차 40분, 일정별 도착 여유 2시간 30분이다. 캡처에서 시작·종료는 그대로 유지됐다. 세 화면의 시간 요약, 출발 계산, 접근성 이름과 펼침 상태를 대조했다.

[빈 일정과 종일 전환](options.png)은 `view=create`에서 example을 생략하고 시간 → 더보기 → 종료 시간 또는 종일 순서로 확인했다. [시각 선택과 여유 조절](pickers.png)은 수정 화면의 시작 → 도착 여유와 미리보기의 종료를 각각 눌렀다. 변경된 값의 저장 요청은 Jest에서 확인했다. 운영 서버나 사용자 일정에는 쓰지 않았다.

[디자인 검토](.reviews/designer-review-round-1.md) · [최종 확인](.reviews/final-qa-round-1.md)
