# Final QA — round 2

2026-12-07 · 루트 DESIGN.md와 designer-review-round-2.md 재검토

| 항목 | 결과 | 근거 |
|---|---|---|
| 브랜드 | PASS | ScheduleEditScreen.tsx 426–489행에서 기존 일시 카드와 시작 행을 유지했다. |
| 글자 위계 | PASS | ScheduleStartArrival.tsx 31–40행과 79–81행에서 실제 시작을 굵은 첫 줄로, 도착 목표를 작은 두 번째 줄로 표시한다. |
| 문체 | PASS | ScheduleStartArrival.tsx 24–29행에서 시각에 ‘도착 목표’를 붙이고 여유시간이 0이면 보조 문구를 생략한다. |
| 이미지 | PASS | ScheduleEditScreen.tsx 478행의 기존 시계 아이콘을 유지했다. 변경 기록에서 전후 캡처를 확인할 수 있다. |
| 언어 | PASS | ScheduleStartArrival.tsx 27–28행에서 날짜를 넘기는 도착 목표에 ‘전날’을 붙인다. |
| 접근성 | PASS | ScheduleEditScreen.tsx 459–461행에서 버튼 이름에 시작 시각을 넣고 도착 목표를 값으로 제공한다. 밝고 어두운 테마 모두 두 시각이 구분된다. |
| 성능 | PASS | scheduleFormDate.ts 128–134행과 ScheduleStartArrival.tsx 24–29행에서 종료 시각과 도착 목표를 로컬에서 계산한다. |
| 연결 | PASS | scheduleEditRouteReturn.test.tsx 693–746행, scheduleAddModalCloseFlow.test.tsx 676행 이후, quickScheduleModalFlow.test.tsx 776–799행에서 시간 변경과 여유시간 조절, 날짜 경계 및 저장을 확인했다. |

**PASS** · iOS 개발 빌드에서 로컬 API로 145분 저장 요청을 확인했다. 관련 테스트 8개 묶음 201개와 타입 검사가 통과했다. Android 실기기와 운영 환경은 검증하지 않았다.
