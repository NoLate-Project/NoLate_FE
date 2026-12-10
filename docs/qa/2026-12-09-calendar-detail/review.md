# 약속 시간과 예상 출발을 구분하는 일정 상세

[전체 화면 모음](index.html)에는 시뮬레이터 캡처 61장과 디자인 시안 22개가 있다. 앱 화면과 영상은 예시 데이터로 촬영했다.

## 일정 수정과 기기 권한

[출발 알림 세 가지 상태](compare-permission-focus.png) · [전체 화면](compare-permission.png) · [경로 없는 일정](compare-reminder.png) · [알림 방식](compare-edit-modes.png) · [시간과 분류, 큰 글자](compare-edit-flow.png)

- 월간 → 공연 리허설 → 연필 → 일정 수정에서 경로가 있는 일정(`nolate://schedule/88`)과 경로를 정하기 전인 일정(`nolate://schedule/90`)을 비교했다. 출발 알림, 일정 알림 → 5분 전에서 각각 ‘설정에서 허용’을 눌러 설정이 열리는지 확인했다. 권한을 변경하지 않고 돌아와도 일정 시각과 알림 선택은 유지됐다.
- iOS 27.0 시뮬레이터의 시스템 로그에서 NoLate용 알림 설정 주소 수신과 알림 메뉴 숨김을 확인했다. [설정 첫 화면](edit-simulator-settings.png)까지 표시됐고 [편집 화면으로 돌아왔다](edit-return.png). 실제 기기에서 알림 허용 스위치가 있는 화면까지 열리는지와 실제 푸시 수신은 미검증이다. 첫 요청 전과 허용 후 캡처는 개발 앱의 권한 응답만 대체했다. 실사용자 기기 설정은 변경하지 않았다.
- departureAlarm.ts 446–458행과 NoLateAlarmCoordinator.swift 1577–1588행에서 [iOS 앱별 알림 설정](https://developer.apple.com/documentation/uikit/uiapplication/opennotificationsettingsurlstring)과 [Android 앱별 알림 설정](https://developer.android.com/reference/android/provider/Settings#ACTION_APP_NOTIFICATION_SETTINGS)을 요청한다. 전용 설정 열기가 실패하면 앱 설정으로 연결한다. Android는 기기 실행 없이 단위 테스트로 확인했다. startReminder/gateway.ts 23–31행에서 정확한 알람 권한만 부족할 때에만 해당 설정을 요청한다.

## 앱에 적용한 일정 상세와 수정 진입

[선택 동작 영상](menu-selection.mp4) · [카테고리 변경](compare-quick-menu.png) · [캘린더 이동](compare-quick-move.png) · [이동 완료](selected-light-moved.png)

[경로 설정 전후](compare-selected.png) · [참여자와 다크 모드](compare-selected-dark.png) · [상세와 수정](compare-screen-pair.png) · [다크 모드에서 수정](compare-dark-pair.png) · [큰 글자](compare-menu-access.png) · [읽기 전용](selected-readonly.png)

iPhone 17 시뮬레이터 iOS 27.0에서 월간 → 공연 리허설 → 일정 상세로 진입한 상태를 예시 데이터와 개발용 링크로 재현했다. 경로 설정 전은 `nolate://schedule/90`, 설정 후는 `nolate://schedule/88`이다. 참여자 2명, 카테고리 → 정기 연습, 캘린더 → 동아리 → 공연 → 일정 옮기기, 연필 → 일정 수정을 확인했다. 상세와 수정 비교에서 기기 알림 권한은 거절 상태다. `nolate://schedule/94`는 일정만 직접 공유받은 경우다. 동영상은 개발 도구로 앱의 누르기 동작을 호출해 시뮬레이터 화면을 녹화했다. 실제 손가락 입력과 운영 환경은 시험하지 않았다.

### omd:designer-review

- **WARN 해소** · ScheduleEditScreen.tsx 263, 283–334, 425–535행에서 제목과 장소, 분류, 약속 일시, 예상 출발 순으로 정리했다. 다크 모드로 전환한 뒤 입력 글자가 검게 남고 글자 확대 시 날짜와 설정 링크가 잘리던 현상을 수정하고 같은 일정으로 재확인했다. scheduleFormPlace.ts 66–72행에서 직접 입력한 장소와 경로에서 만든 장소를 구분한다.
- **WARN 해소** · NotificationSettingsCard.tsx 86–134, 178–260행에서 권한이 없을 때 켜진 스위치와 거절 문구가 동시에 나오던 문제를 해결했다. NotificationPermissionAction.tsx 15–39행과 ScheduleStartReminderRow.tsx 25–35, 51–68행에서 알림 두 종류에 같은 동작과 글자색, 최소 48pt 높이를 적용했다. 권한을 주지 않아도 일정별 알림을 끌 수 있다.
- **확인** · notificationSettingsCard.test.tsx 378–461행에서 첫 요청과 거절, 연속 탭, 앱 설정으로의 대체 이동, 복귀 후 허용과 취소를 검증했다. scheduleStartReminderRow.test.tsx 37–63행에서는 저장 전 선택한 알림 시각과 권한 안내가 각각 유지되거나 사라지는지 확인했다.

- **WARN 해소** · 첫 메뉴 캡처에서 배경의 날짜와 참여자 글자가 비쳤다. ScheduleAssignmentRows.tsx 198–248행에서 테마 표면색을 적용한 뒤 두 테마와 큰 글자에서 다시 촬영했다. 바깥 영역은 그대로 보여 눌렀던 항목과 메뉴의 관계가 드러난다.
- **확인** · PlainScheduleDetailView.tsx 237–322행에서 경로 설정 전후에 참여자 행이 같은 자리에 남는다. ScheduleDetailBackground.tsx 125–127, 239–249행에서 일정만 공유하는 경우에 개인 경로와 타인의 출발 상태를 구분한다. 이동 권한이 없는 사람에게는 분류 선택 화살표가 없다. 일정만 직접 받은 사람에게는 작성자의 개인 분류가 보이지 않는다.
- **확인** · ScheduleAssignmentRows.tsx 133–186행에서 카테고리를 직접 골라야 저장한다. 공유 대상이 바뀔 수 있는 새 공유 캘린더 또는 공유 카테고리를 선택하면 누구에게 보이는지 확인한다. 같은 항목 재선택과 취소는 저장을 요청하지 않는다.

### omd:final-qa

| 항목 | 확인한 결과 |
| --- | --- |
| 브랜드 | PASS · PlainScheduleDetailView.tsx 237–322행과 DepartureMapCard.tsx 30–75행에서 약속 시간과 내 경로를 분리하고 파란 주요 버튼을 한 개로 제한했다. |
| 글자 위계 | PASS · ScheduleAssignmentRows.tsx 38–46, 252–282행의 이름과 항목명을 구분했다. 글자 확대 시 선택 항목은 세로로 놓인다. |
| 문구 | PASS · ScheduleAssignmentRows.tsx 207–226행의 확인 문구에는 새로 볼 수 있는 대상과 ‘일정 옮기기’가 함께 있다. 캘린더 아래에 추가 문구가 없다. |
| 이미지 | PASS · index.html 5–66행의 신규 화면을 포함한 96개 그림에서 캡션과 별도의 대체 텍스트, 원본 파일을 확인했다. |
| 언어 | PASS · index.html 1–4행에 한국어를 지정했다. 두 테마에서 같은 항목명을 쓰고 상세의 긴 요일과 공유 초대 요약의 짧은 요일을 구분했다. |
| 접근성 | PASS · ScheduleAssignmentRows.tsx 66–87, 187–247행에서 항목명, 역할, 펼침과 선택 상태, 동작 줄이기를 확인했다. 설정 동작 글자색의 명암비는 밝은 카드에서 5.53 대 1, 어두운 카드에서 8.83 대 1이다. 기기 VoiceOver 낭독은 미검증이다. |
| 용량 | PASS · 최대 이미지 크기는 322,555바이트다. 약 11초의 무음 H.264 영상은 링크로 제공해 갤러리를 열 때 자동 재생하지 않는다. |
| 링크 | PASS · index.html의 130개 링크에서 원본 경로와 페이지 내부 대상을 모두 확인했다. |

### 동작과 저장 검증

앱 전체 400개 테스트 묶음에서 4,532개가 통과했다. 타입 검사도 통과했다. 변경 범위의 ESLint 오류는 0개이며 기존 경고 6개가 남아 있다. 메뉴 테스트에는 중복 저장 방지, 빈 목록, 저장 실패와 재시도, 권한 회수, 오래된 분류 충돌이 포함된다. 시뮬레이터에서는 로컬 예시 응답을 사용했다. 서버의 7개 테스트 묶음에서 106개가 통과했다. 별도 Spring 통합 테스트로 이동 권한, 개인 경로와 알림 보존, 충돌을 확인했다. 새 앱에서 저장하려면 서버에 `PATCH /api/schedules/{scheduleId}/assignment`가 먼저 적용되어야 한다.

아래는 결정 과정에서 보존한 이전 시안과 당시 검수 결과다. 이전 시안에서 읽기 전용이었던 분류는 위의 앱 화면처럼 권한에 따라 바뀐다.

## 이전 시안 · 공유 일정의 참여자와 분류를 첫 카드에서 확인하는 안

[채택한 시안](compare-visible.png) · [라이트 모드](compare-visible-light.png) · [변경 전 앱](compare-participants-app.png) · [공유 범위별 앱 화면](compare-scope-app.png)

직전 시안은 개인 리허설과 팀 회의를 비교해 경로를 정하면 참여자가 사라지는 것처럼 보였다. 이번에는 같은 리허설에서 경로 설정 전후와 명단을 펼친 상태를 나란히 놓았다. 캘린더와 카테고리를 메모 아래에서 첫 카드로 옮겼다. 이름이 길거나 큰 글자를 쓰는 경우에는 두 항목을 각각 한 행에 배치하는 것이 구현 기준이다. 이번 정적 시안은 기본 글자 크기에서 두 이름이 한 줄에 들어가는 경우만 보여 준다.

### 변경 전 앱에서 확인한 참여자 표시 조건

‘일정과 경로’로 공유한 이동 일정에 나를 포함해 이동 참여자가 2명 이상이면 내 경로 설정 전후 모두 인원수가 표시된다. 펼치면 이름과 출발 상태가 나온다. 캘린더 전체 멤버 수와는 다를 수 있다. ‘일정만’ 공유했을 때는 [내 경로만 보인다](sim-schedule-only.png). ScheduleDetailBackground.tsx 125–126, 244–250행과 ScheduleDetailLayout.tsx 70–72행에서 참여자 표시 조건과 중복 제외 기준을 확인했다.

iPhone 17 시뮬레이터의 iOS 27.0에서 같은 내용을 가진 로컬 예시 3개를 각각 열었다. 월간 → 공유 일정 상세로 이동해 [출발지 선택 전](sim-shared-pending.png)(90), [내 경로가 있는 상태](sim-shared-route.png)(88), [참여자 펼침](sim-shared-expanded.png)(88), 일정만 공유한 상태(94)를 확인했다. 실제 저장이나 알림 발송은 하지 않았다. 상세 화면 관련 Jest 테스트 2개 모음 61건을 다시 실행해 모두 통과했다.

### 편집용 원본과 검수

- 다크 모드 · [경로 설정 전](visible-dark-pending.svg) · [설정 후](visible-dark-travel.svg) · [참여자 펼침](visible-dark-open.svg)
- 라이트 모드 · [경로 설정 전](visible-light-pending.svg) · [설정 후](visible-light-travel.svg) · [참여자 펼침](visible-light-open.svg)

omd:designer-review에서 참여자 명단을 날짜 카드에 넣은 안과 제목 카드에 넣은 안을 비교했다. 날짜 옆에는 개인 일정 알림을 두고, 명단은 기본 정보에 속하도록 정리했다. visible-dark-open.svg 29–59행의 분류와 참여자 위치는 내 경로 유무에 따라 바뀌지 않는다. 66–79행의 이동 카드 내부는 이전 시안과 동일하다. Figma 도구의 Starter 호출 한도로 수정안은 로컬 SVG로 제작했다.

| omd:final-qa 항목 | 정적 시안 확인 결과 |
| --- | --- |
| 브랜드 | PASS · visible-dark-open.svg 23–46, 60–79행에서 차콜 카드와 16pt 간격, 파란 주요 버튼 하나를 확인했다. |
| 글자 위계 | PASS · 같은 파일 25–38행의 제목은 24pt, 두 이름은 16pt, 항목명은 14pt다. index.html 3–24행에서 페이지 제목과 각 비교 제목을 구분했다. |
| 문구 | PASS · visible-dark-pending.svg 59–67행의 ‘출발지 선택’과 visible-dark-open.svg 74–78행의 ‘길안내 앱 선택’이 각각 열릴 화면을 설명한다. |
| 이미지 | PASS · index.html 5–24행을 포함해 갤러리 60개 항목의 원본과 대체 텍스트, 캡션을 대조했다. |
| 언어 | PASS · 한국어 한 언어만 제공한다. 상태별 라이트·다크 SVG의 표시 문구가 일치한다. |
| 접근성 | PASS · visible-dark-open.svg 29–38행과 밝은 화면에서 이름 대비는 각각 13.96 대 1, 19.61 대 1이다. 항목명은 8.44 대 1, 6.20 대 1이다. index.html 1–2행에 한국어와 키보드 포커스 스타일이 있다. 실제 앱의 새 배치와 VoiceOver는 검증 대상에 포함하지 않았다. |
| 용량 | PASS · 새 비교와 캡처를 포함한 갤러리에서 가장 큰 단일 이미지가 234,266바이트다. |
| 링크 | PASS · index.html의 로컬 링크 80개와 SVG 22개의 문서 구조, 문서별 ID 중복 여부를 검사했다. |

## 이전 시안에서 다음 행동을 강조한 배치

[다크 모드 비교](compare-focus.png) · [라이트 모드 비교](compare-focus-light.png)

제목과 장소, 약속 날짜와 시간, 예상 출발을 세 카드로 구분한다. 리허설은 오후 12시 30분에 시작하고 오전 8시 59분에 출발하면 된다. 만날 장소는 콘서트홀 1층 로비이고 길안내 목적지는 예술의전당이다. 출발 카드 바로 아래에 입구에 관한 메모를 놓고, 캘린더와 카테고리는 하단에서 확인한다.

[토스의 라이팅 원칙](https://toss.tech/article/21022)을 참고해 누르면 열릴 화면을 버튼 이름에 나타냈다. [토스 디자인 시스템](https://tossmini-docs.toss.im/tds-mobile/components/button/)에서 주요 행동을 강조하는 방법을 참고해 NoLate의 파란 채움 버튼을 한 화면에 하나만 두었다. 시각, 문구, 배치는 NoLate 일정 상세의 동작에 맞춰 정했다.

| 상태 | 다음 동작 | 확인 근거 |
| --- | --- | --- |
| 경로가 있는 리허설 | 길안내 앱 선택 | ScheduleDetailBackground.tsx 203, 275행에서 수동으로 여는 선택창과 ExternalMapChooser.tsx 47–65, 95행의 제목을 확인했다. 알림으로 진입해 저장한 앱을 바로 여는 경우와 구분한다. |
| 도착지만 정한 회의 | 출발지 선택 | detailRouteEntry.ts 7–17행과 기존 [출발지 선택 화면](dark-origin.png)을 대조했다. 목적지를 먼저 정해야 하는 경우에는 도착지 선택을 쓴다. |

- 편집용 다크 모드 원본 · [리허설](focus-dark-travel.svg) · [회의](focus-dark-meeting.svg)
- 편집용 라이트 모드 원본 · [리허설](focus-light-travel.svg) · [회의](focus-light-meeting.svg)

이 시안은 402 × 874pt 기준의 정적 SVG다. Figma 호출 한도로 기존 캔버스를 수정하지 못했다. 아래의 앱 테스트와 시뮬레이터 기록은 앞서 적용한 기능에 해당하며 이 시안의 터치 동작과 글자 확대를 검증한 결과로 볼 수 없다.

## 제목과 날짜를 분리한 안

[다크 모드 비교](compare-split.png) · [라이트 모드 비교](compare-split-light.png)

첫 카드에서 무슨 일정인지, 어디서 만나는지 읽고 다음 카드에서 날짜와 약속 시간을 확인한다. 출발 카드는 40pt 아래로 이동했다. 402 × 874pt 예시에서 길찾기 버튼은 화면 위에서 513pt, 메모 카드는 743pt 지점에서 끝난다. 두 예시에서는 모두 스크롤 없이 보인다. 긴 제목과 큰 글자를 적용한 실제 앱의 높이는 달라질 수 있다.

- 다크 모드 원본 · [이동 일정](split-dark-travel.svg) · [경로 없는 일정](split-dark-meeting.svg)
- 라이트 모드 원본 · [이동 일정](split-light-travel.svg) · [경로 없는 일정](split-light-meeting.svg)

## 앞서 비교한 한 카드 배치

[다크 모드 비교](compare-grouped.png) · [라이트 모드 비교](compare-grouped-light.png) · [현재 앱과 처음 검토한 배치](compare-proposal.png)

앞선 시안에서는 제목, 따로 입력한 만날 장소, 날짜와 약속 시간을 첫 카드에 모았다. 다음 카드의 예상 출발은 가장 큰 시각으로 유지한다. 예시 일정에서 오전 8시 59분은 출발할 때이고 오후 12시 30분은 리허설이 시작될 때다. 약속 장소인 콘서트홀 1층 로비와 길찾기 목적지인 예술의전당은 서로 다른 정보다.

제목을 카드 밖에 둔 첫 시안과 한 카드에 모은 시안에서 출발 카드는 같은 높이에서 시작한다. 제목 카드에는 파란 버튼을 추가하지 않았다. 미니 시간표나 연락처를 상시 노출하지 않고 경로가 없을 때는 실제로 가능한 동작을 보여 준다. 이 비교는 월간에서 들어온 단일 날짜 예시다. 상단의 월 표시와 하단의 캘린더·카테고리 묶음은 제안에만 포함했다.

- 편집용 SVG 원본 · [이동 일정](grouped-dark-travel.svg) · [경로 없는 일정](grouped-dark-meeting.svg) · [밝은 이동 일정](grouped-light-travel.svg) · [밝은 일반 일정](grouped-light-meeting.svg)
- Figma 작업 절차에 따라 기존 파일과 라이브러리를 확인했다. Starter의 MCP 호출 한도로 캔버스 조회가 거절되어 Figma 파일에는 변경이 없다. 로컬 SVG는 앱의 Ionicons 글리프와 편집 가능한 텍스트를 사용했다. 시안의 터치 동작과 Figma 가져오기는 검증하지 않았다.

## 실제 앱에서 확인한 변경

- [공유 캘린더](compare-members.png)에서 처음에는 멤버 수와 초대만 보인다. 명단을 접거나 캘린더를 바꾸면 열어 둔 권한 편집도 닫힌다. 명단은 접은 채 초대할 수 있다.
- [직접 초대](compare-invite.png)에서는 받는 사람이 권한과 공유 범위 앞에 온다. 링크 초대에는 받는 사람 입력란이 없다. 테스트에서 탭을 왕복해도 입력한 값이 유지된다.
- [일정 상세](compare-detail.png)에서는 실제 약속 시간을 제목 아래에 남기고 예상 출발을 길찾기 카드에서 강조한다. 일반 일정 알림과 경로 선택은 독립된 동작이다. 상세 하단의 공유자·권한·범위와 해당 영역만을 위한 조회를 없앴다. 상단의 공유와 참여자 명단은 유지했다.
- [보기 전용 공유 일정](dark-private.png)에서도 내 경로의 [출발지 선택](dark-origin.png)이 가능하다. 참여자에게 알리는 기능은 출발 상태를 공유할 수 있는 일정에서만 노출한다.
- [긴 제목](native-dark-long.png)과 접근성 글자 크기에서 [멤버 수와 초대](xl-closed.png), [약속 시간](xl-detail.png), [길찾기 카드](xl-travel.png)를 확인했다. 긴 제목은 줄을 바꾸고, 큰 글자에서는 명단과 초대 버튼이 위아래로 놓인다.

## 디자인 검수

- FYI · focus-dark-travel.svg 23–47행에서 제목은 24pt, 약속 시각은 20pt, 예상 출발은 28pt로 구분한다. 길안내 앱 선택은 52pt, focus-dark-meeting.svg 40–48행의 출발지 선택은 44pt 높이다. 각 화면의 파란 버튼은 하나이며 버튼의 흰 글자 대비는 5.92 대 1이다. 메모의 본문은 두 상태 모두 15pt 중간 굵기다. 밝은 화면과 어두운 화면에서 정보 순서와 문구가 같다.

- FYI · split-dark-travel.svg 19–29행에서 제목과 일시를 16pt 간격으로 나눴다. 두 테마에서 30–42행의 출발 카드와 기존 한 카드 시안의 해당 요소를 대조했다. 위치를 제외한 내용, 색, 크기, 아이콘이 같다. split-dark-meeting.svg 30행부터는 기존 경로 선택과 일정 알림이 그대로 이어진다. 이 네 화면은 정적 시안이다.

- omd:designer-review · BLOCK 없음. 이전 검수에서 지적한 동작명과 첫 화면 불일치, 실제 시작 시각 누락, 초대 입력 순서를 수정했다. 근거는 detailRouteEntry.ts 7–17행, PlainScheduleDetailView.tsx 370–380행과 420–441행, ShareInvitationSheet.tsx 354–385행이다.
- FYI · calendars.tsx 817–857행과 calendars.styles.ts 47–51행에서 명단 전환과 초대는 별도 버튼이다. 펼침 상태는 접근성 속성과 화살표 방향에 함께 반영한다. 접으면 명단 행을 렌더링하지 않는다. 처음 불러오는 멤버 조회는 유지한다.
- FYI · grouped-dark-travel.svg 19–37행에서 제목과 일시를 첫 카드에 넣었다. 제목이 카드 밖에 있는 proposal-dark-travel.svg 19–36행과 같은 위치에 출발 카드가 있다. 이 비교는 정적 시안에 한한다.

## 최종 점검

| 항목 | 확인 결과 |
| --- | --- |
| 브랜드 | DESIGN.md 11, 28, 30–32행의 정보 순서와 앱의 차콜, 파란 길찾기 영역, Ionicons 윤곽선을 대조했다. |
| 글자 위계 | 시안의 제목 24pt, 약속 시간 19pt, 출발 시간 28pt를 비교했다. 앱에서는 큰 글자와 긴 제목이 겹치지 않았다. |
| 문구 | 출발지 선택, 도착지 선택, 경로 확인과 예외적인 일정 수정 진입을 구분했다. |
| 이미지 | index.html의 캡션, 대체 텍스트와 원본 경로를 검사했다. 앱 캡처와 별도 시안을 구분했다. |
| 언어 | 한국어 화면만 검토했다. 다른 언어의 비교 대상은 없다. |
| 접근성 | 명단 전환의 최소 높이는 44pt다. 앱의 어두운 카드 보조 글자 대비는 8.44 대 1, 길찾기 글자는 6.86 대 1, 밝은 바탕의 파란 글자는 5.92 대 1이다. 실제 VoiceOver 낭독은 확인하지 않았다. |
| 용량 | 캡처와 비교 이미지의 개별 크기는 모두 500KB 미만이다. 외부 글꼴을 요청하지 않는다. |
| 링크 | 갤러리의 원본 링크와 섹션 이동, SVG 문서 구조를 로컬에서 검사했다. |

iPhone 17 시뮬레이터의 iOS 27.0과 로컬 API로 검증했다. Jest 399개 모음의 4,506개 테스트, TypeScript 검사와 공백 검사를 통과했다. 변경 경로의 ESLint 오류는 0개이며 기존 경고 8개가 남아 있다. Android, 실기기, 실제 초대와 알림 전송, 운영 배포는 이번 검증 범위에 포함하지 않았다.
