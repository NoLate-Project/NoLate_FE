# 캘린더와 일정 화면의 다크 모드 및 글자 위계

design_md_read_at `2026-12-08T22:16:00+09:00` · iPhone 17 시뮬레이터 · 한국어 · 기본 글자 크기

## omd:designer-review

| 판정 | 위치 | 관찰과 조치 |
| --- | --- | --- |
| WARN 해소 | ThemeContext.tsx 36–52, darkSurfaces.ts 2–7 | [기존 상세](before-detail.png)에서 보이던 검은 바탕과 [기존 수정](before-edit.png)의 짙은 바탕을 같은 차콜로 맞췄다. [월간](home.png)에서는 일정 시트가 한 단계 밝다. |
| WARN 해소 | ScheduleEditScreen.styles.ts 99–113, ScheduleSharingInformation.tsx 101–103, preview.ts 162–163 | [수정](edit.png)과 [상세](detail.png)의 두 줄 메모, [빠른 등록](quick.png)의 한 줄 메모를 동일한 본문 스타일로 표시한다. |
| WARN 해소 | ScheduleEditScreen.tsx 488–514, ScheduleAddModal.tsx 699–724, QuickScheduleEditStep.tsx 126–135 | iOS의 여러 줄 입력란에 이전 테마의 글자색이 남았다. 테마가 바뀌면 입력란을 다시 만들고 작성 중인 값을 전달한다. 열린 수정 화면에서 [라이트](edit-light.png)와 [다크](edit.png) 사이를 왕복해 본문 색과 값을 확인했다. |
| WARN 해소 | notifications.styles.ts 9–25, inbox.styles.ts 12–36 | [기존 알림](before-alerts.png)과 [기존 공유함](before-inbox.png) 제목이 버튼 위치에 따라 치우쳤다. [알림](alerts.png)과 [공유함](inbox.png) 제목을 화면 중앙에 맞췄다. |
| WARN 해소 | CalendarGlassSurface.tsx 188–192, CalendarGlassSurface.styles.ts 18–20 | [내 장소](places.png)의 기본주소 카드에 검은 틴트가 남아 있었다. 불투명 카드의 배경과 틴트에 공통 카드색을 사용했다. |

## omd:final-qa

| 항목 | 판정 | 근거 |
| --- | --- | --- |
| 브랜드 | PASS | DESIGN.md 19, 30–32행에 따라 [프로필](profile.png), [캘린더 관리](calendars.png), [카테고리](categories.png)에 같은 시스템 글꼴과 색상 단계를 적용했다. |
| 글자 위계 | PASS | typography.ts 4–14, ShareViewController.swift 112–123, 967–993에서 화면 제목 16pt, 필드명 14pt, 메모 15pt로 정리했다. |
| 문구 | PASS | [iOS 공유 미리보기](ext.png)에서 캘린더와 카테고리는 각각 한 줄이며, 일정 저장이 주요 행동이다. |
| 이미지 | PASS | 캡처는 예제 계정과 일정만 사용했다. 위 링크는 검토 대상과 변경 전후 상태를 구별한다. |
| 언어 | PASS | [밝은 공유 화면](ext-light.png)의 한국어 날짜, 장소, 두 줄 메모와 선택값을 확인했다. |
| 접근성 | PASS | darkSurfaces.ts 3–6과 ThemeContext.tsx 38–43의 색으로 계산한 메모 본문과 카드의 대비는 12.02 대 1, 보조 글자와 카드의 대비는 7.26 대 1이다. |
| 성능 | PASS | 시스템 글꼴과 기존 전환을 유지한다. 글자 스타일은 정적 값이며, 키 변경은 테마 전환에만 적용한다. |
| 링크 | PASS | 이 문서 및 변경 기록에 추가한 로컬 링크의 파일 존재 여부를 검사했다. |

앱은 로컬 API와 연결했다. 공유 확장은 UIKit 테스트 앱에서 예제 응답으로 실행했다. 실제 공유 시트, 운영 서버, Android 기기의 렌더링은 확인 범위에 포함하지 않았다.
