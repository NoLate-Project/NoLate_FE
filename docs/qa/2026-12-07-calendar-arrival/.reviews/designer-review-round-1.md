# Designer review — round 1

2026-12-07T13:37:11+09:00 · 루트 DESIGN.md 재검토 · iPhone 402 × 874pt · 일반 글자 크기

대상은 CalendarScopeSheet.tsx, CalendarArrivalSettings.tsx, ArrivalLeadControl.tsx, RouteSelectScreenContent.tsx다.

- **PASS** · BLOCK 0 · WARN 0 · FYI 1
- CalendarScopeSheet.tsx 350–372행에서 기존 보기 설정과 같은 크기의 동작을 추가했다. 달력 범위 변경, 공유, 뒤로 가기와 구분된다. CalendarArrivalSettings.tsx 70–110행의 캘린더 이름과 시간은 16pt와 15pt다. 개인 및 공연 캘린더를 함께 열어 저장과 초기화를 확인했다.
- ArrivalLeadControl.tsx 11–48행에서 시간과 분은 8pt 간격, 12pt 둥근 모서리, 최소 48pt 터치 영역을 사용한다. 현재 값, 증감 단위, 비활성 여부를 접근성 트리에 전달한다. 저장 중 재입력 방지와 실패 시 재시도는 CalendarArrivalSettings.tsx 39–65행에서 처리한다.
- RouteSelectScreenContent.tsx 67–81행의 목표 도착 시각은 확인 버튼을 가리지 않는다. 21시 일정에서 150분과 145분을 선택했을 때 각각 18시 30분과 18시 35분을 표시했다.
- 테마의 명목색으로 계산한 라이트와 다크 명암비는 보조 글자 5.07과 6.44, 저장 7.82와 13.15, 조절 숫자 19.61과 13.94다.
- **FYI** · ArrivalLeadControl.tsx 12행과 CalendarArrivalSettings.tsx 16행의 좁은 화면 및 큰 글자 세로 배치는 코드로 검토했다. 375pt 기기 및 실기기 VoiceOver는 별도 확인이 필요하다.
