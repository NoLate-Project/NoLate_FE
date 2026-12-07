# Final QA — round 1

2026-12-07 · 루트 DESIGN.md 재검토 · designer-review-round-1.md 확인

| 항목 | 결과 | 근거 |
|---|---|---|
| 브랜드 | PASS | CalendarScopeSheet.tsx 350–372행은 기존 목록의 오른쪽에 Ionicons settings-outline을 배치한다. 각 캘린더의 선택 표시와 소유자 공유 동작을 유지한다. |
| 글자 위계 | PASS | ScheduleStartArrival.tsx 24–39행과 79–83행은 15pt 시작과 12pt 약속 시각을 구분한다. 일찍 도착하지 않는 경우에는 원래 시간 한 줄만 보인다. |
| 문체 | PASS | CalendarArrivalSettings.tsx 88–94행은 적용 시점과 개별 변경 방법을 두 문장으로 알려 준다. |
| 이미지 | PASS | CalendarScopeSheet.tsx 368행의 장식 아이콘을 접근성 트리에서 제외했다. 실제 화면 캡처를 변경 기록에 연결했다. |
| 언어 | PASS | ScheduleStartArrival.tsx 24–29행은 자정을 넘는 약속에 다음 날을 표시한다. 한국어 단일 화면이다. |
| 접근성 | PASS | CalendarScopeSheet.tsx 126–142행, 350–372행, 528–529행에 캘린더별 이름, 48pt 터치 영역, 돌아올 위치와 초점 복원이 있다. 명목 대비는 원래 약속 시각 4.74 이상, 설정 아이콘 5.07 이상이다. |
| 성능 | PASS | CalendarArrivalSettings.tsx 34–51행에서 바로 연 대상의 설정만 조회한다. 목록을 여는 것만으로 추가 요청을 하지 않는다. |
| 연결 | PASS | calendarScopeSheet.test.tsx 104–132행에서 개별 저장과 취소, 기본값 복원, 다른 캘린더 격리와 목록 복귀를 확인했다. scheduleEditRouteReturn.test.tsx 693–717행은 시각 조절 후 약속을 보존하는지 확인한다. |

**PASS** · iOS 개발 빌드와 로컬 테스트 API로 확인했다. 빠른 일정은 자동화 테스트로 확인했다. 다크 모드 대비 조정 후에는 색상값으로 재검증했다. Android 실기기와 운영 서버는 확인하지 않았다.
