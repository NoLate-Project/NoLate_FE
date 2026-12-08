# 차콜 밝기와 일정 화면 검토

design_md_read_at `2026-12-08T22:32:16+09:00` · 한국어 · iPhone 17 시뮬레이터 · 기본 글자 크기 · NoLate 기본 문체

## omd:designer-review

| 판정 | 위치 | 관찰과 조치 |
| --- | --- | --- |
| WARN 해소 | darkSurfaces.ts 2–7, CalendarScopeFilters.tsx 52–53 | [이전 수정](../2026-12-08-typography/edit.png)에서 배경과 카드가 모두 밝았다. [수정](edit.png)과 [월간](home.png)의 바탕을 낮추고 선택한 필터에는 푸른색을 남겼다. |
| WARN 해소 | ScheduleAddModal.tsx 352–373, 624–665, useScheduleCreationDestination.ts 40–66 | [이전 등록](before-add.png)에는 저장할 캘린더가 보이지 않았다. [등록](add.png)과 [밝은 등록](add-light.png)에서 [캘린더를 펼치고](add-pick.png) [카테고리를 선택](add-chosen.png)했다. 키보드가 열린 [메모 입력](add-typing.png)에서도 저장 버튼을 확인했다. |
| WARN 해소 | PlainScheduleDetailView.tsx 312–325, 356–400, 507–512, 720–743 | [이전 공유 상세](before-shared.png)의 메모는 왼쪽 열만큼 폭이 좁았다. [이전 개인 상세](before-personal.png)와 비교해 [공유 상세](shared.png)와 [개인 상세](personal.png)의 카드와 메모 너비를 통일했다. [경로가 있는 일정](route.png)과 [메모가 없는 일정](empty-memo.png)에서도 출발 또는 도착 시각은 한 번만 보인다. |
| WARN 해소 | ShareViewController.swift 937–1024, 1044–1075 | [이전 미리보기](../2026-12-08-typography/ext-light.png)의 일정·메모가 흰 바탕에 흩어졌다. [라이트](ext-light.png)와 [다크](ext-dark.png)에서 카드 단위로 구분했다. 다음 날 끝나는 일정의 시각이 잘려 보이던 문제는 [시작과 종료](ext-long.png)를 두 묶음으로 나눠 해결했다. [메모의 끝](ext-end.png)까지 스크롤해 저장 버튼과 겹치지 않는지 확인했다. |

판정 PASS · 남은 BLOCK 0건, WARN 0건. 앱의 등록 요청은 로컬 API에 캘린더 51과 카테고리 74로 도착했다. 공유 확장의 [선택 메뉴](ext-menu.png)에서 보기 전용 캘린더는 제외됐다. 테스트 앱에서 같은 두 식별자를 검증한 뒤 [저장 완료](ext-saved.png) 화면을 표시했다.

## omd:final-qa

| 항목 | 판정 | 근거 |
| --- | --- | --- |
| 브랜드 | PASS | DESIGN.md 19–23, 30–31행과 darkSurfaces.ts 3–6, ShareViewController.swift 490–498에 따라 공통 차콜과 카드색을 두 구현에 맞췄다. |
| 글자 위계 | PASS | typography.ts 5–11, ShareViewController.swift 112–122에서 제목 16pt, 필드명 14pt, 메모 15pt 중간 굵기를 확인했다. |
| 문구 | PASS | ScheduleAddModal.tsx 642–665의 캘린더 아래에 별도 설명이 없다. ShareViewController.swift 1024–1035의 주요 동작은 ‘일정 저장’이다. |
| 이미지 | PASS | 앞의 전후 비교는 예제 일정으로 촬영했고 사용자 첨부 사진이나 계정 정보는 포함하지 않았다. |
| 언어 | PASS | 한국어 화면에서 [공유 일정](shared-light.png)의 날짜·시간·장소와 ShareViewController.swift 993–1007의 자정 경과 표시를 점검했다. |
| 접근성 | PASS | ThemeContext.tsx 37–45의 본문과 보조 글자는 카드와 각각 13.96 대 1, 8.44 대 1이다. ShareViewController.swift 159, 498, 1062에서 선택 행은 최소 56pt, 저장은 최소 52pt이며 흰 글자와 버튼의 대비는 5.92 대 1이다. |
| 성능 | PASS | useScheduleCreationDestination.ts 40–57은 이미 받은 목록을 필터링한다. ScheduleIndexScreenContent.tsx 697–725에서 등록과 빠른 일정에 같은 목록을 전달해 별도 요청을 추가하지 않았다. |
| 링크 | PASS | 이번 변경 기록과 검토 문서에 추가한 모든 상대 경로의 파일을 확인했다. |

검토 범위는 로컬 API를 사용하는 앱과 공유 확장의 화면 코드를 실행한 별도 UIKit 테스트 앱이다. 실제 외부 앱의 공유 시트, 실기기, Android 렌더링과 운영 서버 저장은 확인하지 않았다.
