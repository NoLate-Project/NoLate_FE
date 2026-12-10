# 도착 여유시간 설정 점검

2026년 12월 9일 · iPhone 17 시뮬레이터 · 로컬 예시 계정 · 라이트와 다크

[시뮬레이터 비교](index.html) · [진입 경로](../../design-changelog.md)

## omd:designer-review

| 중요도 | 발견한 문제 | 조치 |
| --- | --- | --- |
| WARN | 새 일정에 적용되는 시간이 프로필과 캘린더에 나뉘어 있었다. | [캘린더 하단 411행](../../../src/modules/schedule/components/calendar/CalendarScopeSheet.tsx#L411)에서 기본값과 카테고리별 설정을 함께 연다. |
| WARN | 앱 기본값을 따르는 모든 행에 같은 시간이 반복됐다. | [목록 238행](../../../src/modules/schedule/components/calendar/CategoryArrivalSettings.tsx#L238)에서 개별 설정만 시간을 강조한다. 캘린더별 화면과 화면 읽기에서는 상속한 시간도 전달한다. |
| WARN | 0분이 정시와 시작 시각 두 가지로 표시됐다. | [표시 형식 21행](../../../src/modules/schedule/components/calendar/CategoryArrivalSettings.tsx#L21)에서 ‘정시’로 맞췄다. |

## omd:final-qa

| 항목 | 결과 | 근거 |
| --- | --- | --- |
| 브랜드 | PASS | [앱 기본값 169행](../../../src/modules/schedule/components/calendar/CategoryArrivalSettings.tsx#L169)에 테마별 선택색과 윤곽선 체크를 썼다. |
| 정보 순서 | PASS | [19행](index.html#arrival)에서 앱 기본값과 카테고리별 예외를 순서대로 확인했다. |
| 문구 | PASS | [136행](../../../src/modules/schedule/components/calendar/CategoryArrivalSettings.tsx#L136)에 해제 후 적용할 시간을 표시한다. |
| 화면 자료 | PASS | [9행](index.html#overview)부터 비교 4개, 캡션과 대체 문구가 있는 화면 12개를 확인했다. |
| 언어 | PASS | [한국어 문서 2행](index.html)과 한국어 설정이 일치한다. |
| 접근성 | PASS | [선택 상태 172행](../../../src/modules/schedule/components/calendar/CategoryArrivalSettings.tsx#L172)과 [48pt 버튼 270행](../../../src/modules/schedule/components/calendar/CategoryArrivalSettings.tsx#L270)을 확인했다. 선택 글자 대비는 라이트 5.22 대 1, 다크 6.86 대 1이다. |
| 이미지 크기 | PASS | [비교 자료 10행](index.html#overview)의 이미지는 지연 로딩하며 각 파일은 500KB 미만이다. |
| 링크 | PASS | [화면 비교 8행](index.html)부터 링크 16개와 실제 파일을 대조했다. |

기본 글자 크기에서 두 테마로 변경, 재진입, 앱 기본값 복원을 확인했다. [저장과 재시도 테스트 89행](../../../__tests__/calendarScopeSheet.test.tsx#L89)에서 이전 저장값과 저장 실패를 검증했다. TypeScript 검사와 Jest 4,539개 테스트가 통과했다. 실제 기기와 Android에서는 확인하지 않았다.
