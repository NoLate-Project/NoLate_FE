# 공유함과 설정의 차콜 확인

design_md_read_at `2026-12-08T22:46:13+09:00` · iPhone 17 시뮬레이터 · 기본 글자 크기 · 한국어 · NoLate 기본 문체

## omd:designer-review

| 판정 | 위치 | 확인 결과 |
| --- | --- | --- |
| WARN 해소 | ShareInboxFilters.tsx 165–175, 285–292, ShareInboxLibraryView.tsx 222–235 | [기존 필터](before-filters.png)에서 연한 파랑 위의 흰 글자가 흐렸다. [수정한 필터](filters.png)는 적용 버튼에 짙은 파랑을 쓰고, 정렬 체크와 [적용 개수](applied.png)는 모드별 배경색으로 표시한다. |
| WARN 해소 | app/share/inbox.tsx 310–324, 792–807 | [필터를 다시 열면](reopened.png) 적용한 두 항목이 유지된다. 외부 링크로 [알림](notifications.png)을 열 때 공유함 필터가 남던 현상을 재현한 뒤, 공유함을 벗어나면 필터가 닫히는 것을 같은 순서로 확인했다. |
| WARN 해소 | safety.tsx 70–76, blocked.tsx 388–405, reports.tsx 341–349 | [기존 제목](before-safety.png)은 21pt 왼쪽 정렬이었다. [공유 안전 관리](safety.png), [차단한 사용자](blocked.png), [내 신고 내역](reports.png)은 공유함과 같은 16pt 제목을 가운데 놓는다. |
| WARN 해소 | ProfileAppSettings.tsx 55, 90–105, 114–120, categories.tsx 730–734 | [기존 테마 선택](before-theme.png)과 [기존 카테고리](before-categories.png)의 밝은 사각형이 도드라졌다. [화면 테마](theme-settings.png)와 [도착 여유시간](lead.png)에는 모서리가 둥근 카드를 쓴다. [카테고리 목록](categories.png)은 구분선으로 행을 나누고 [설정](categories-open.png)은 그 자리에서 펼친다. |

검토 결과 PASS · 남은 BLOCK 0건, WARN 0건.

## omd:final-qa

| 항목 | 판정 | 근거 |
| --- | --- | --- |
| 브랜드 | PASS | darkSurfaces.ts 3–6 기준으로 [공유 일정](inbox.png), [캘린더 탭](inbox-cal.png), 알림, [프로필](profile.png), [내 장소](places.png), [캘린더 관리](calendars.png)와 위의 연결 화면을 합쳐 12개 상태에서 캡처 픽셀을 표본 검사했다. 각 화면의 주 배경은 `#16181D`였다. |
| 글자 위계 | PASS | typography.ts 5–12와 inbox.styles.ts 331–393을 기준으로 화면 제목 16pt, 필터 구분 14pt, 정렬과 적용 15pt를 확인했다. |
| 문구 | PASS | ShareInboxFilters.tsx 71–86, 156–176에서 ‘초기화’와 ‘적용’을 분리하고 각 선택 직후 상태를 표시한다. |
| 이미지 | PASS | 모든 비교 화면은 예시 계정으로 촬영했다. 사용자 첨부 사진은 포함하지 않았다. |
| 언어 | PASS | [밝은 공유함](inbox-light.png), [필터](filters-light.png), [테마 선택](theme-light.png)에서도 기본 크기의 한글 선택지와 버튼을 읽을 수 있다. |
| 접근성 | PASS | shareInboxModel.ts 27, inbox.styles.ts 332–355, 384–393 기준으로 흰색 적용 문구 대비가 2.04 대 1에서 5.92 대 1로 높아졌다. 초기화와 필터 선택지는 최소 44pt, 적용은 최소 52pt다. |
| 성능 | PASS | app/share/inbox.tsx 310–324의 기존 화면 이탈 처리에서 필터를 닫는다. 새 통신이나 타이머를 추가하지 않았다. |
| 링크 | PASS | 이 검토와 변경 기록에 추가한 로컬 링크의 파일 존재 여부를 검사했다. |

공유함의 일정 탭은 받은 일정 한 건, 캘린더 탭과 차단·신고 목록은 빈 상태로 확인했다. 운영 계정과 실기기, Android는 검토 범위에 포함하지 않았다.
