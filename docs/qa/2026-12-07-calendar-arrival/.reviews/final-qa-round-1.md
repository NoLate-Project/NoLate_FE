# Final QA — round 1

2026-12-07T13:37:40+09:00 · 루트 DESIGN.md 재검토 · NoLate 한국어 앱 · iPhone 시뮬레이터

이전 검토는 같은 폴더의 designer-review-round-1.md에 기록했다. 대상은 CalendarScopeSheet.tsx, CalendarArrivalSettings.tsx, ArrivalLeadControl.tsx, RouteSelectScreenContent.tsx다.

| 항목 | 결과 | 근거 |
|---|---|---|
| 브랜드 | PASS | CalendarArrivalSettings.tsx 58–60행은 테마 기본색과 기존 프로필 선택 색을 사용한다. |
| 글자 위계 | PASS | CalendarScopeSheet.tsx 205–208행의 제목을 유지했다. 목록은 16pt 이름과 15pt 값으로 구성한다. |
| 문체 | PASS | CalendarArrivalSettings.tsx 71행에서 새 일정에 적용되는 범위와 변경 가능 여부를 알린다. |
| 이미지 | PASS | ArrivalLeadControl.tsx 18–23행의 아이콘은 이름이 있는 버튼 안에서 보조기술의 중복 읽기를 막는다. 새 이미지가 없다. |
| 언어 | PASS | 한국어 단일 화면에서 0분은 약속 시간, 150분은 2시간 30분 전으로 표시한다. |
| 접근성 | PASS | 기본 글자 크기에서 보조 글자 대비 최소 5.07 대 1, 조절 버튼 48pt, 저장 후 초점 복귀와 비활성 상태가 있다. |
| 성능 | PASS | 설정을 열 때만 기기 저장소를 읽는다. 시간 변경 시 교통 API 요청이나 추가 애니메이션이 없다. |
| 연결 | PASS | 하단 캘린더에서 설정 열기, 값 저장, 뒤로 가기, 일정 입력과 수정, 기본값 복원을 확인했다. 새 외부 링크가 없다. |

**PASS** · 로컬 테스트 API와 연결한 iOS 개발 빌드로 확인했다. 운영 서버와 Android 실기기는 검증 범위에 포함하지 않았다.
