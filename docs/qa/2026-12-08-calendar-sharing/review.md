# 공유 캘린더와 저장 위치 검토

design_md_read_at `2026-12-08T22:02:27+09:00` · 한국어 · iPhone 17 시뮬레이터 · 기본 글자 크기

## omd:designer-review

| 판정 | 위치 | 관찰 및 반영 |
| --- | --- | --- |
| WARN 해소 | ShareViewController.swift 112–165, 922–1019 | 좁은 중앙 폼에서는 필드명이 선택값 아래에 붙었다. 제목과 날짜를 상단으로 옮기고 왼쪽 필드명과 오른쪽 선택값을 한 행에 정렬했다. 하단 저장 버튼은 본문과 별개로 고정했다. |
| WARN 해소 | ScheduleSwipeActions.tsx 71–92, 205–211 | 연속 드래그 때 이전 행을 초기화했다. 첫 시뮬레이터 검수에서 제목 앞 글자가 잘려 버튼 두 개를 각각 44×48pt로 조정했다. 행 간격을 유지하고 파란색과 빨간색을 아이콘·텍스트에 적용했다. |
| WARN 해소 | ScheduleAgendaCard.tsx 231–233, 261–263 및 DayEventReturnHighlight.tsx 3–13 | 저장 후 돌아온 일정의 강조 배경에 반경을 명시했다. 어떤 다른 화면에서 사각형이 보였는지는 특정되지 않았다. |
| FYI | calendars.tsx 818–893, CalendarsSettingsComponents.tsx 126–205 | 멤버를 누르면 역할 설명과 선택 상태가 나온다. 변경을 저장하는 동작을 소유권 이전이나 내보내기와 분리했다. |

## omd:final-qa

| 항목 | 판정 | 근거 |
| --- | --- | --- |
| 브랜드 | PASS | DESIGN.md 19, 30, 43 및 ShareViewController.swift 954–980에서 시스템 글꼴, 기존 테마와 하나의 파란 저장 버튼을 사용한다. |
| 정보 위계 | PASS | calendars.tsx 818–893의 멤버, 경로 공개 범위, 설정이 분리된다. 공유 미리보기는 제목과 날짜가 선택 영역보다 먼저 보인다. |
| 문구 | PASS | ScheduleCalendarSelectBox.tsx 44–111의 캘린더 행은 정상 상태에 보조 문구가 없다. 잠금은 접근성 레이블에서 안내한다. |
| 이미지 | PASS | comparison.svg에 title과 desc를 넣고 Quick Look에서 렌더링했다. 아래 링크 이름은 해당 화면과 확인 대상을 표시한다. |
| 언어 | PASS | 한국어 단일 화면이다. ShareViewController.swift 925–933에서 날짜와 시각은 한국어와 서울 시간대로 표시한다. |
| 접근성 | PASS | DestinationRow 112–165에서 이름·값을 구분한다. 큰 글자에서도 두 행을 확인했다. 수정·삭제의 네 가지 전경·배경 대비는 5.65–7.26 대 1, 저장 버튼은 5.92 대 1이다. |
| 성능 | PASS | 캡처는 각각 270 KB 미만이다. 새 외부 폰트나 애니메이션 의존성이 없다. |
| 링크 | PASS | 이 문서와 변경 기록의 추가 링크를 로컬 파일 기준으로 점검했다. |

## 검증 범위

- [관리 화면 라이트](light.png) · [관리 화면 다크](dark.png) · [캘린더 선택](selector.png) · [초대](invite.png) · [역할 변경](roles-dark.png)
- [캘린더 전환](cal-options.png) → [카테고리 선택](cat-options.png) → [빠른 일정 저장 전](chosen.png). 테스트 API 요청에서 캘린더 51과 카테고리 74를 확인했다.
- [편집자 잠금](edit-locked.png) → [공동 소유자 선택 목록](co-owner.png) → [변경한 일정](co-moved.png). 같은 일정의 수정 요청에서 캘린더 52와 카테고리 78을 확인했다. 서버의 두 계정 통합 테스트에서도 이동 권한을 검증했다.
- [공유 확장 라이트](ext-selected.png) · [다크](ext-dark.png) · [메뉴](ext-menu.png) · [테스트 완료 상태](ext-saved.png). 테스트 앱이 네트워크와 입력을 대체했다. 실제 확장 호출과 실기기 전송을 보증하지 않는다.
- [빠른 연속 스와이프](swipe.png). 마지막 일정에만 두 동작이 표시되고 접근성 트리에도 마지막 일정의 동작만 남았다.
