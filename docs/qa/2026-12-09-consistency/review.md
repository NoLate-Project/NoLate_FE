# 글꼴과 버튼 일관성 검수

design_md_read_at = 2026-12-09T19:24:06+09:00

iOS 27의 독립 iPhone 17 시뮬레이터에서 로컬 API와 예제 계정을 사용했다. 같은 화면을 라이트·다크 모드로 비교하고 일부 화면은 접근성 글자 크기로 다시 확인했다. 앱에 포함되는 React Native 화면을 수정했다. iOS 공유 확장은 Swift 타입 검사를 거쳤다. 이번 검수에서 실제 공유 확장 실행, 실기기, Android, 외부 지도 앱과 계정 제공사 연결은 확인하지 않았다.

## 변경 전후

| 화면 | 이전 | 현재 |
| --- | --- | --- |
| 멤버 초대 | [밝은 파랑과 어두운 글자](before-consistent-cal.png) | [공통 행 버튼과 뒤로 가기](dark-schedule-calendars.png) |
| 기본 출발지 | [어두운 아이콘과 다른 저장 버튼](before-consistent-places.png) | [밝은 아이콘과 52pt 버튼](dark-settings-places.png) |
| 초대 링크 오류 | [옅은 파랑과 검은 글자](before-consistent-token.png) | [파란 바탕과 흰 글자](dark-share-bad.png) |

## 주요 화면

| 진입 경로 | 라이트 | 다크 |
| --- | --- | --- |
| 월간 캘린더 | [월간](light-home.png) | [월간](final-home.png) |
| 캘린더 → 공유 캘린더 관리 | [멤버와 권한](light-schedule-calendars.png) | [멤버와 권한](dark-schedule-calendars.png) · [초대 시트](dark-invite.png) |
| 캘린더 → 개인 카테고리 | [목록](light-schedule-categories.png) | [목록](dark-schedule-categories.png) |
| 내 장소 → 기본 출발지 | [장소 설정](light-settings-places.png) | [장소 설정](dark-settings-places.png) |
| 공유함 → 일정 | [빈 공유함](light-share-inbox.png) | [빈 공유함](dark-share-inbox.png) |
| 알림 → 전체 | [빈 알림함](light-notifications.png) | [빈 알림함](dark-notifications.png) |
| 프로필 | [설정과 계정](light-profile.png) | [설정과 계정](dark-profile.png) |
| 초대 → 유효하지 않은 링크 | [복귀](light-share-bad.png) | [복귀](dark-share-bad.png) |
| 이동 정보가 있는 일정 | [길찾기](light-schedule-88.png) | [길찾기](dark-schedule-88.png) |
| 경로가 없는 공유 일정 | [상세](light-schedule-90.png) · [수정](light-schedule-90-edit.png) | [상세](dark-schedule-90.png) · [수정](dark-schedule-90-edit.png) |
| 빠른 일정 → 미리보기 | [저장](light-preview.png) | [저장](dark-preview.png) · [텍스트](input.png) · [사진](photo.png) · [음성](voice.png) |
| 새 일정과 가져오기 |  | [직접 입력](dark-manual.png) · [기기 캘린더 선택 전](dark-import.png) |

## omd:designer-review

| 판정 | 문제와 조치 | 확인 위치 |
| --- | --- | --- |
| WARN 해결 | 캘린더 초대, 카테고리 저장, 장소 설정, 로그인, 공유 수락에서 서로 다른 바탕색과 글자색을 썼다. 주요 동작과 행 안의 동작을 나누고 비활성일 때 글자까지 흐려지는 처리를 줄였다. | src/modules/theme/actions.ts 3–50행, app/schedule/calendars.tsx 824행, src/modules/auth/components/AuthScreen.tsx 348–355행 |
| WARN 해결 | 프로필의 작은 계정명과 시트 제목이 모두 과하게 굵었다. 제목·본문·입력값·버튼에 시스템 글꼴의 크기와 굵기를 역할별로 적용했다. | src/modules/theme/typography.ts 5–17행, src/routeSupport/profile.styles.ts 94, 139, 160–176행 |
| WARN 해결 | 보조 화면의 뒤로 가기 버튼마다 유리 배경, 테두리, 크기가 달랐다. 22pt 화살표와 44pt 터치 영역을 적용하고 캘린더 상하단 조작부의 유리 효과는 보존했다. | src/routeSupport/share/inbox.styles.ts 24–25행, app/settings/places.tsx 185행, app/schedule/categories.tsx 638행 |
| WARN 해결 | 다크 모드에서 지도 위치 확정 글자가 파란 배경 위에 어두운 색으로 남았다. 표시 상태에 맞는 글자색과 배경을 함께 선택한다. | src/routeSupport/schedule/RouteSelectMapPickerSheet.tsx 239–245행 |
| WARN 해결 | 큰 글자에서 ‘선택하세요’와 ‘링크를’이 중간에 끊겼다. 한글 단어 경계에서 줄을 바꾸고 가운데 정렬했다. | app/settings/places.tsx 483행, app/share/[token].tsx 399행 · [내 장소](xl-places.png) · [초대 링크](xl-token.png) |

## omd:final-qa

| 검수 항목 | 판정 | 검수 근거 |
| --- | --- | --- |
| 브랜드 | PASS | DESIGN.md 39–44행의 글꼴과 강조색을 따랐다. 로고, 카테고리 색과 월간 구조를 유지했다. |
| 글자 위계 | PASS | __tests__/appTypography.test.ts 17–32, 48–68행에서 메모, 상단 제목, 기본 버튼과 행 버튼의 스타일을 대조했다. |
| 문구 | PASS | 입력 전에는 ‘일정 저장’이 비활성으로 보이고 초대 링크 오류에서는 ‘캘린더로 돌아가기’가 활성으로 보인다. [초대 시트](dark-invite.png)는 권한과 받는 사람을 구분한다. |
| 화면 자료 | PASS | 예제 데이터로 촬영한 화면을 모드별로 구분했다. 위 표에서 원본 비율의 캡처를 열 수 있다. |
| 언어 | PASS | 한국어 시스템 글꼴과 한글 단어 줄바꿈을 확인했다. 기존 제공사 명칭은 유지했다. |
| 접근성 | PASS | actions.ts 4–20행의 텍스트 대비는 기본 5.92, 누름 7.99, 비활성 라이트 5.32·다크 6.81, 선택 영역 라이트 5.22·다크 6.86이다. 확대 상태의 [멤버 관리](xl-cal.png), [상세](xl-detail.png), [수정](xl-edit.png)에서 버튼과 글자가 겹치지 않았다. |
| 성능 | PASS | 정적 스타일을 재사용한다. 새 폰트, 런타임 패키지, 화면 전환 효과와 네트워크 요청을 추가하지 않았다. 캡처는 문서에만 포함된다. |
| 연결 | PASS | 직접 입력 열기·닫기, 미리보기에서 입력으로 돌아가기, 사진·음성 탭 전환, 멤버 초대 열기를 확인했다. 초대를 발송하거나 저장하지 않았다. |

일반 버튼과 별도로 삭제·오류, 소셜 로그인 제공사, 울리는 알람, 교통 노선에는 의미가 있는 고유색을 사용한다. 네이티브 공유 확장의 기본 동작은 ShareViewController.swift 638–645행, TrainTicketReviewController.swift 451–462행에서 확인할 수 있다.
