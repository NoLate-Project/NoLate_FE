# 미리 도착 버튼 최종 검수

2026-12-07 · omd:final-qa · 1차 · design_md_read_at 2026-12-07T22:55:41+09:00

[화면 검토](designer-review-round-1.md)와 [일정 입력 기준](../../../schedule-input-design.md)을 대조했다. iOS 27.0 시뮬레이터에서 한국어와 기본 글자 크기를 사용했다.

| 기준 | 판정 | 확인 근거 |
|---|---|---|
| 브랜드 | PASS | DESIGN.md 19–21, 30–31행 및 ScheduleTravelTimes.tsx 55–57, 69, 104–106행. 기존 테마의 파랑과 Ionicons outline을 쓰고 날짜 아래에 출발과 시작을 붙여 두었다. |
| 글자 위계 | PASS | ScheduleTravelTimes.tsx 171–181행. 버튼은 14pt, 시각은 16pt다. [기본 상태](../forms.png)에서 숫자를 추가하지 않았다. |
| 문체 | PASS | ScheduleTravelTimes.tsx 70–76, 98–108행. ‘미리 도착’으로 목적을 표시하고 ‘이 일정에 얼마나 일찍 도착할지 정해요.’를 접근성 힌트로 제공한다. |
| 이미지 | PASS | [변경 비교](../flow.png), [세 화면 펼침](../expanded.png), [시간 변경](../change.png)은 테스트용 일정에서 직접 캡처했다. 일정 입력 기준 7–22행의 설명과 그림 내용을 대조했다. |
| 언어 | PASS | scheduleAddModalCloseFlow.test.tsx 752–782행 및 quickScheduleModalFlow.test.tsx 806–836행. 한국어 오전·오후와 전날 표기, 0분의 시작 시각 기준을 확인했다. |
| 접근성 | PASS | ScheduleTravelTimes.tsx 70–75, 98–117행. 세 화면에서 접근성 트리의 버튼 크기가 약 91 × 44pt였다. 펼침 상태와 목표가 바뀐다. 버튼 글자와 바탕의 계산 대비는 라이트 5.53 대 1, 다크 약 6.1 대 1이다. |
| 성능 | PASS | ScheduleTravelTimes.tsx 125–139행 및 QuickScheduleModal.tsx 398–410행. 조절기는 펼쳤을 때만 그리며 기존 미리보기의 높이 전환을 사용한다. 비교 이미지 네 장은 각각 200KB 미만이다. |
| 연결 | PASS | scheduleEditRouteReturn.test.tsx 744–784행, scheduleAddModalCloseFlow.test.tsx 684–749행. 5분을 추가하면 출발과 도착 목표가 앞당겨지고 실제 일정 시간은 유지된다. 여러 날짜와 종일 전환, 미확정 경로와 읽기 전용 상태도 확인했다. |

**PASS** · 관련 Jest 13개 모음 285개 테스트, TypeScript, 변경 범위 공백 검사를 통과했다. ESLint 오류 0건, 기존 QuickScheduleModal.tsx 경고 8건. 배포 빌드와 실기기, 실제 사용자 대상 발견성은 이 검수 범위에 포함되지 않았다.
