# NoLate 화면 재점검 · 2026년 12월 9일

[전체 화면 갤러리](index.html)에서 이미지를 누르면 원본을 볼 수 있다. iOS 27.0의 iPhone 17 시뮬레이터에서 로컬 예시 계정으로 촬영했다. 비교 이미지에는 원본 화면을 같은 비율로 배치하고 바깥에 제목만 붙였다. 앱 동작, 공유 권한, 운영 데이터와 Figma는 변경하지 않았다.

## 일정 상세에서 구분할 두 동작

[참여자 접힘·펼침과 보기 전용](compare-detail.png) · [출발 알림 설정을 눌렀을 때](compare-setup.png)

- 내 경로가 없는 공유 일정에는 날짜 아래에 개인용 ‘출발 알림 설정’이 남아 있다. 이 행을 누르면 내 출발지를 고르는 화면으로 이동한다. ‘일정만’으로 공유받은 보기 전용 일정에서도 수정 버튼 없이 이 화면에 들어갈 수 있었다. 개인 설정을 여는 것만으로 출발 사실을 전송하지 않는다.
- 다른 사람에게 보내는 ‘참여자에게 출발 알리기’는 경로를 공유하는 예시에서 참여자 명단을 펼쳐야 보였다. ‘일정만’으로 공유받은 예시에서는 나타나지 않았다. 경로가 있는 일정은 길찾기 시트에서 동작을 구분한다. 이번 재점검에서는 출발 정보를 보내거나 알림을 저장하지 않았다.
- 근거는 루트 DESIGN.md 9–14행, src/modules/schedule/components/detail/PlainScheduleDetailView.tsx 401–415, 445–456행, src/routeSupport/schedule/ScheduleDetailBackground.tsx 123–145, 251–274행, src/routeSupport/schedule/useScheduleDetailController.tsx 721–767행, __tests__/plainScheduleDetailPresentation.test.tsx 580–620행이다.

## 토스의 원칙을 참고한 검토

[토스의 8가지 라이팅 원칙들](https://toss.tech/article/8-writing-principles-of-toss)에서 설명하는 명료함과 간결함, [Value first, Cost later](https://toss.tech/article/21023)의 ‘사용자에게 돌아가는 가치를 먼저 설명한다’는 기준을 참고했다. 아래 평가는 NoLate에서 실제로 확인한 화면에 대한 판단이다.

| 우선순위 | 확인한 화면 | 판단 |
| --- | --- | --- |
| 높음 | [개인 출발 알림](compare-setup.png) | 일정 알림과 출발 알림이 나란히 있지만 출발 알림은 먼저 출발지를 묻는다. 행 이름으로 다음 단계와 개인 설정이라는 점을 짐작하기 어렵다. 보기 전용 사용자의 개인 경로 진입점도 함께 고려해야 한다. |
| 높음 | [경로가 있는 일정](compare-plan.png) | 리허설 시작은 낮 12시 30분인데 상세에 보이는 시각은 예상 출발 오전 8시 59분이다. 예상 출발과 약속 시작을 한눈에 구분하기 어렵다. 같은 정보를 반복하지 않는 원칙과 함께 확인할 부분이다. |
| 보통 | [공유 캘린더 관리와 초대](compare-sharing.png) | 권한과 캘린더 전체 공개 범위가 받는 사람보다 먼저 나온다. 직접 일정 공유와 입력 순서가 다르다. 전체 멤버의 경로 공개에 관한 안내는 설정 가까이에서 읽을 수 있다. |
| 양호 | [등록·미리보기·수정](compare-create.png) | 캘린더 행 밑에 중복 설명이 없고 제목과 메모가 굵기로 구분된다. 필수 입력 전에는 저장이 비활성이고 미리보기에서는 저장이 가장 선명하다. |

## omd:designer-review

- WARN · 출발 알림 설정과 실제로 열리는 출발지 선택의 차이는 PlainScheduleDetailView.tsx 401–415행과 useScheduleDetailController.tsx 765–767행에서 재현된다.
- WARN · PlainScheduleDetailView.tsx 236, 373–395행에서 이동 카드에 시각이 있을 때 날짜만 남긴다. DepartureMapCard.tsx 36–49행은 하나의 이동 시각을 선택한다. 이 조합에서 일정 시작 시각을 찾기 어렵다.
- WARN · src/modules/schedule/components/share/ShareInvitationSheet.tsx 353–391행에서 직접 공유 입력 위치가 일정과 캘린더 사이에 달라진다.
- FYI · src/modules/theme/typography.ts 5–17행과 actions.ts 4–50행을 기준으로 두 테마의 제목, 본문, 비활성 버튼, 기본 버튼을 비교했다. 긴 제목은 [공유함](dark-inbox.png)에서 줄이고 [상세](dark-long.png)에서 세 줄로 모두 표시했다. 큰 글자의 [상세](xl-detail.png)와 [수정](xl-edit.png)에서 제목과 오른쪽 동작이 겹치지 않았다.

## omd:final-qa

| 항목 | 판정 | 근거 |
| --- | --- | --- |
| 브랜드 | PASS | DESIGN.md 39–45행과 월간 화면의 색, 유리 조작부, 보조 화면의 화살표를 비교했다. |
| 글자 위계 | REVISE | 경로가 있는 상세에서 개인 출발 시각과 약속 시작을 함께 확인하기 어렵다. |
| 문구 | REVISE | 개인 출발 알림으로 들어갈 때 출발지부터 고른다는 점을 예상하기 어렵다. |
| 이미지 | PASS | 예시 데이터로 찍은 원본 29장을 보존했다. 비교용 제목은 앱 화면 바깥에만 있다. |
| 한국어 | PASS | 긴 한글 제목과 두 줄 메모, 읽은 알림과 읽지 않은 알림을 확인했다. |
| 접근성 | PASS | 기본 크기와 접근성 글자 크기의 일정 상세·수정을 비교했다. __tests__/appTypography.test.ts 47행 이후의 버튼 크기와 대비 검사도 통과했다. |
| 성능 | PASS | 이번 기록은 문서에만 포함된다. 앱 번들과 런타임에는 변화가 없다. |
| 연결 | REVISE | 개인 설정 진입과 명단 펼치기는 동작한다. 캘린더를 직접 공유할 때 받는 사람의 위치가 일정 공유와 다르다. |

Jest 399개 모음 4,500개 검사와 TypeScript 검사를 통과했다. Android와 실기기, 운영 API, 실제 수신·발송, 외부 지도 앱, iOS 공유 확장 실행은 이번 범위에 포함하지 않았다.
