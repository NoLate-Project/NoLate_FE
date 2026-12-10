# NoLate 디자인 원칙과 변경 기록

## 2026-12-10 · 앱 점검 결과 적용

[수정 후 화면 19장과 전후 비교](qa/2026-12-10-app-fixes/index.html) · [이전 점검 보고서](qa/2026-12-09-app-review/index.html)

- [초대와 범위 변경](qa/2026-12-10-app-fixes/invite.png) · 캘린더 관리, 일정 목록, 공유함의 멤버 초대에서 전체 공유 범위 저장을 분리했다. 직접 초대와 링크 생성 실패 후에도 입력을 유지한다. 소유자가 관리 화면에서 전체 범위를 변경할 때 영향과 취소 동작을 제공한다. 로그인 후에도 초대를 자동 수락하지 않는다. 서버에서 미리보기 정보를 읽고 사용자가 수락해야 참여한다.
- [일정 수정과 사용법](qa/2026-12-10-app-fixes/events.png) · 캘린더와 카테고리 이름이 함께 들어가지 않으면 두 행에 배치한다. 사용법은 실제 약속 시각과 예상 출발 카드의 순서를 따른다. [iOS 공유](qa/2026-12-10-app-fixes/extension.png)에서 분석을 마치지 못하면 원문, 저장 위치와 해석된 값을 유지한다. 제안된 시작 시각을 바꾸지 않고 저장할 때 다시 확인한다.
- [공유함과 설정](qa/2026-12-10-app-fixes/settings.png) · 전체 개수와 미확인 수를 구별했다. 카테고리 옆에 도착 여유 설정을 표시한다. 차단 해제 후 달라지는 점을 안내하고, 탈퇴가 제한된 소유자는 캘린더 관리로 연결한다.
- [가입과 도움말](qa/2026-12-10-app-fixes/account.png) · 간편 로그인과 이메일 문의 방법을 구분했다. 가입 시 첫 오류로 초점을 옮기고, 기기 저장 실패와 인증 오류에 다른 안내를 제공한다. 개인정보 동의 원문과 용어 설명을 분리했다.
- 알람은 참여자에게 알려지는 경우 수신 대상을 버튼에 표시하고, 대상을 모르면 기록 전 확인한다. Android 알람의 빈 영역에서 길안내가 열리지 않도록 했다. 잠금 화면 한 줄 위젯은 오늘이 아닌 종일 일정에 날짜를 표시한다.

### 검수 기준과 진입 경로

- Oh My Design의 omd:apply와 DESIGN.md로 기존 카드, 강조색, 버튼 순서를 유지했다. UI UX Pro Max로 좁은 폭과 입력 초점을, Impeccable로 문구와 복구 경로를 검토했다. Lucian UX/UI는 확인·취소·재시도 상태, Libraries.dev는 처리 중 중복 탭과 동작 줄이기에서의 오류 위치 이동에 참고했다.
- omd:designer-review와 omd:final-qa에서 원본 화면과 비교했다. 일정 수정의 행 분리(`ScheduleEditScreen.tsx` 157–159행), 범위 변경 확인(`app/schedule/calendars.tsx` 871–890행), 로그인 후 미리보기(`app/share/[token].tsx` 258–269행), 제안 시각 확인(`ShareViewController.swift` 1154–1169행)을 중심으로 확인했다. 같은 시각을 다시 골라도 값 변경 이벤트가 오지 않는 경우를 위해 별도 확인창을 추가했다.
- iPhone 17 개발 빌드와 로컬 예시 API에서 `schedule/calendars` → 멤버 초대 → 직접 공유 → 회원 추가 실패 → 관리 화면 재진입, 공유 범위 → 일정만 → 확인창을 촬영했다. 실패 시 범위 변경 요청이 없었고 가입된 멤버 12명과 ‘일정과 경로’가 유지됐다. `share/[token]` → 로그인 상태에서 수락 전 정보, `share/inbox?tab=calendar`, `share/blocked` → 차단 해제 확인 경로도 촬영했다.
- `schedule/90?mode=edit`, `schedule/categories`, `onboarding/product-tour` → 출발 준비 보기, `profile` → 회원 탈퇴 → 소유자 제한 응답, `auth/login` → 비밀번호 문의 방법, `auth/signup` → 빈 양식에서 다음, `legal/privacy-collection-consent`에서 확인했다. `settings/places` → 기본 출발지 선택에서 즐겨찾기 두 곳이 보였다. 키보드를 띄운 상태의 실기기 비교는 남아 있다.
- iOS 공유 확장은 별도 시뮬레이터 호스트에서 예시 초안 → 날짜 확인 → 시각 미변경 확인창을 촬영했다. 개발 빌드에서 공유 키체인 저장 오류가 있어 외부 앱부터 실제 일정 저장까지는 검증하지 못했다. 로컬 테스트는 FE 61개 묶음 727건, BE 4개 묶음 23건과 TypeScript 및 공유 확장 Swift 타입 검사를 통과했다. Android SDK 36 부재로 전체 빌드는 수행하지 못했다. 실기기 알람, 위젯, 실제 초대 발송과 계정 삭제는 검증 범위에서 제외했다. 운영 적용 시 초대 미리보기 API와 탈퇴 오류 코드 M010을 제공하는 서버가 먼저 필요하다.

## 2026-12-09 · 알림과 공유함 기준 정리 및 앱 전체 점검

- 루트 DESIGN.md에 알림의 받은 시각과 공유 일정의 약속 시각, 읽지 않은 표시, 검색·필터와 빈 목록, 큰 글자에서의 배치 기준을 정리했다. 한 사람을 초대할 때 전체 설정이 바뀌지 않는지, 사용법이 실제 화면과 일치하는지, 실패 후 입력을 복구할 수 있는지도 검수 기준에 추가했다.
- [사용자 경로 21개와 화면 39장](qa/2026-12-09-app-review/index.html)에서 화면별 관찰과 코드에서 찾은 위험을 분리했다. [초대 실패 전후](qa/2026-12-09-app-review/compare-scope.png)와 [일정 상세·수정 및 사용법 비교](qa/2026-12-09-app-review/compare-visual.png)를 함께 남겼다. 이번에는 문서와 점검 기록만 변경했다.
- omd:apply와 DESIGN.md로 같은 정보의 위치와 이름을 비교했다. UI UX Pro Max로 글자 잘림과 아이콘만 있는 버튼을, Impeccable과 Product Design의 audit로 실제 과업과 오류 복구 과정을 확인했다. Lucian UX/UI에서는 검색 결과 없음과 최초 빈 목록의 동작을, Libraries.dev에서는 상태 전환 뒤 선택과 실패 피드백이 남는지를 참고했다. 추가 효과는 제안하지 않았다.
- iPhone 17 독립 시뮬레이터와 예시 API를 사용했다. 로그인·비밀번호 도움말과 가입은 `auth/login`, `auth/signup`에서, 동의와 안내는 `legal/privacy-collection-consent`, `legal/privacy-policy`, `legal/terms-of-service`에서 확인했다. `onboarding/calendar-import`와 `onboarding/product-tour` → 출발 준비 보기에서 예시를 확인했다.
- `schedule` → 추가 → 직접 입력 → 출발지·도착지 추가(`schedule/route-select`), 추가 → 빠른 일정 → 미리보기, `schedule/90`과 `schedule/88` → 수정(`?mode=edit`)을 비교했다. iOS 공유 확장은 Swift 화면을 별도 테스트 앱에서 열고 예시 초안과 날짜 확인이 필요한 오류를 주입했다.
- `notifications`, `share/inbox` → 캘린더, `share/[token]` → 예시 수락, `schedule/calendars` → 멤버 펼치기와 초대 → 범위 선택 → 회원 추가 실패 → 관리 화면 재진입, `share/safety` → `share/blocked`와 `share/reports`를 확인했다. `profile`, `settings/places` → 기본 출발지 선택, `schedule/categories`, 유효하지 않은 `alarm` 진입도 기록했다. 운영 데이터와 실제 초대, 알람 수신은 사용하지 않았다.
- omd:designer-review와 omd:final-qa로 브랜드와 정보 위계(보고서 02·06), 문구와 이미지(03·05), 한국어 날짜·시간 표기(03·04), 접근성(02·08), 보고서 이미지 지연 로딩과 링크(목차 및 원본)를 검토했다. 앱 성능 측정, 전 화면 VoiceOver, Android 실기기와 다른 언어는 이번 검증 범위에서 제외했다.

## 2026-12-09 · 알림과 공유함 목록 다듬기

- [iPhone 17 시뮬레이터에서 촬영한 화면 24장](qa/2026-12-09-inbox-polish/index.html)에 직전 버전, 라이트·다크 모드, 큰 글자, 검색과 필터, 읽음 처리, 빈 목록을 모았다. 예시 계정으로 네이티브 화면을 확인했다.
- omd:apply와 DESIGN.md 13·37행을 바탕으로 받은 시각은 제목 아래 오른쪽에 두고, 약속 시각은 일정 제목 바로 아래에 뒀다. Impeccable로 반복 화살표와 구분선을 덜어 냈다. Lucian UX/UI의 밑줄 탭과 검색 동작을 참고해 두 화면의 탭을 통일하고 검색은 필요할 때 펼친다. 탭을 바꿀 때 검색어는 유지하고 키보드는 닫는다.
- UI UX Pro Max를 참고해 버튼은 최소 44pt로 두고, 글자를 키우면 날짜를 제목 아래로 옮긴다. Libraries.dev의 피드백 원칙에 따라 탭 변경에는 기존의 짧은 전환과 동작 줄이기를 유지하고 필터 적용 수를 아이콘에 표시한다.
- 하단 종 아이콘(`nolate://notifications`) → 동아리 → 뒤로 → 읽지 않음 → 모두 읽음, 하단 편지 아이콘(`nolate://share/inbox`) → 검색 → 이름 입력 → 결과 없음 → 취소 → 필터 → 받은 공유 → 적용, 공유함 → 캘린더(`nolate://share/inbox?tab=calendar`)를 확인했다. iOS의 접근성 큰 글자에서도 알림, 일정, 캘린더와 필터를 확인했다.
- omd:designer-review에서 긴 알림 제목 끝에 떨어져 보이던 미확인 점을 아이콘에 고정했다(`notifications.tsx` 744–768행). 다음 약속의 시각이 잘려 제목과 시각을 분리했다(`ShareInboxRows.tsx` 338–355행). 큰 글자에서 필터가 겹치지 않게 세로로 배치하고 선택지를 스크롤할 수 있게 했다(`ShareInboxFilters.tsx` 91–162·218–248행).
- omd:final-qa에서 읽는 순서, 문구, 타이포그래피, 두 테마의 대비, 탭 선택 상태와 터치 범위, 로딩·빈 목록·검색 결과, 큰 글자 배치, 접근성 레이블과 초점 복귀를 점검했다(`InboxTabs.tsx` 16–71행, `ShareInboxLibraryView.tsx` 205–301행, `notifications.tsx` 466–490·730–770행). TypeScript, 변경한 앱·테스트 파일의 ESLint 및 전체 Jest 402개 스위트의 4,555개 테스트가 통과했다.

## 2026-12-09 · 알림과 공유함

- [시뮬레이터 화면 18장과 변경 전후](qa/2026-12-09-inbox-update/index.html)에서 라이트·다크 모드, 캘린더 이동, 읽음 처리, 이름 검색, 빈 목록을 확인할 수 있다.
- 알림은 제목 옆에 미확인 표시를 두고 긴 제목에 최대 세 줄을 쓴다. 공유 캘린더 알림은 캘린더 ID를 유지해 해당 캘린더로 연결한다. 공유함은 오늘·다가오는 일정·지난 일정으로 묶어 제목, 일시, 장소, 보낸 사람 순으로 표시한다. 공유한 사람이 사용하는 SNS 내부 주소는 숨긴다. 캘린더의 공동 소유자는 목록과 관리 화면에서 같은 이름으로 표시한다.
- omd:apply와 DESIGN.md 13·37행에 따라 프로필의 목록 배경과 타이포그래피를 맞췄다. Impeccable로 중복된 일정 수를 덜어 내고 UI UX Pro Max로 터치 영역과 긴 제목을 확인했다. Lucian UX/UI의 목록·검색 상태를 참고해 비어 있는 탭에서 검색을 감추고 검색 결과가 없을 때는 검색어 지우기를 유지했다. Libraries.dev의 피드백 원칙에 따라 기존 읽음 전환과 동작 줄이기를 유지했다.
- iPhone 17 시뮬레이터에서 로컬 예시 계정과 기본 글자 크기로 확인했다. 알림(`nolate://notifications`) → 동아리 → 뒤로 → 읽지 않음 → 모두 읽음, 공유함(`nolate://share/inbox`) → 이름 검색 → 검색어 지우기, 공유함 → 캘린더(`nolate://share/inbox?tab=calendar`)를 확인했다. 프로필 → 화면 테마에서 라이트와 시스템 설정을 전환했다. 외부 푸시 발송과 운영 계정 변경은 하지 않았다.
- omd:designer-review에서 빈 공유함 안내가 상단에 붙은 점을 확인해 목록 가운데로 옮겼다. omd:final-qa에서는 알림 행과 글자 위계(`notifications.styles.ts` 80–116행), 공유함의 검색 복구와 그룹 구분(`ShareInboxLibraryView.tsx` 241–243·419–478행), 역할과 화면 읽기 문구(`ShareInboxRows.tsx` 336–385행)를 재확인했다. 한국어 비교 페이지의 제목 단계, 이미지 설명, 파일 크기와 모든 로컬 링크를 검사했다.

## 2026-12-10 · 프로필 레이아웃과 SNS 계정 표시

- [프로필 변경 전후와 계정별 비교](qa/2026-12-10-profile-layout/index.html)에서 이름, 이메일, 로그인 방식, NoLate ID 복사를 한곳에 모은 결과를 볼 수 있다. 앱 설정에는 내 장소, 화면 테마, 외부 캘린더에서 일정 가져오기를 둔다. 문의와 안내 아래에 로그아웃과 회원 탈퇴를 분리했다.
- 내부용 이메일은 표시하지 않는다. 이메일 가입 계정만 비밀번호를 변경할 수 있고 탈퇴 확인 시에도 같은 기준을 사용한다. 카카오 테스트 계정에서는 탈퇴 안내와 확인 동작만 보인다. 화면 확인 후 취소했으며 계정 변경을 요청하지 않았다.
- omd:apply와 DESIGN.md 13–14, 38–40행을 바탕으로 로그인 방식별 노출 범위를 정했다. Impeccable로 반복되는 이메일과 빈 연결 상태를 줄였고 UI UX Pro Max로 큰 글자에서의 줄바꿈과 터치 범위를 점검했다. Lucian UX/UI를 참고해 이동과 펼치기 아이콘을 구분했다. Libraries.dev의 피드백 원칙을 적용해 ID 복사 표시와 편집창을 닫은 후의 초점 복귀를 유지했다. [omd:designer-review와 omd:final-qa 점검 기록](qa/2026-12-10-profile-layout/review.md)
- iPhone 17 시뮬레이터와 로컬 예시 계정에서 하단 프로필(`nolate://profile`) → 표시 이름 수정 → 닫기, 화면 테마 → 접기, 문의하기 및 답변 확인 → 접기, 내 장소 관리로 진입했다. 카카오와 이메일 계정에서 각각 프로필 → 회원 탈퇴 → 닫기를 확인했고 이메일 계정에서는 비밀번호 변경 → 닫기도 확인했다. 라이트, 다크, iOS 접근성 글자 크기에서 긴 이름과 이메일을 점검했다.
- Figma 편집 스킬로 기존 파일에 접근했으나 Starter 플랜 호출 한도로 새 비교안을 저장하지 못했다. 앱 코드를 직접 수정하고 로컬 시뮬레이터 캡처를 비교했다.

## 2026-12-09 · 도착 여유시간을 캘린더 설정에 통합

- [프로필과 캘린더 변경 전후](qa/2026-12-09-arrival-settings/index.html)에서 새 위치와 설정 해제 과정을 확인할 수 있다. 새 이동 일정에 적용할 시간은 하단 캘린더 → 도착 여유시간에서 정한다.
- 앱 기본값은 정시, 5분 전, 10분 전 중 하나를 누르면 저장된다. 별도로 지정한 카테고리에는 시간을 표시하고 나머지 행에는 ‘기본값’을 표시한다. 각 캘린더의 설정에서는 해당 카테고리만 다룬다. 기기 내 계정별 저장값과 일정 → 카테고리 → 앱 기본값 순서를 유지했다.
- omd:apply와 DESIGN.md 13, 20, 29행을 바탕으로 캘린더 메뉴를 재사용했다. Impeccable로 반복되는 시간 표기를 줄이고 UI UX Pro Max로 터치 영역과 대비를 확인했다. Lucian UX/UI의 단일 선택 패턴을 참고해 체크 표시와 화면 읽기 상태를 함께 제공했다. Libraries.dev의 피드백 원칙에 따라 선택 즉시 상태를 갱신하고 저장 중 중복 입력을 막았다. [omd:designer-review와 omd:final-qa 점검 기록](qa/2026-12-09-arrival-settings/review.md)
- iPhone 17 시뮬레이터의 로컬 예시 계정으로 라이트와 다크에서 확인했다. 월간 일정(`nolate://schedule`) → 하단 캘린더 → 도착 여유시간 → 5분 전 → 개인 → 5분 늘리기 → 저장 → 정시로 진행했다. 캘린더 선택으로 돌아가 개인 일정의 톱니바퀴 → 개인 → 앱 기본값 사용 후 다시 도착 여유시간을 열었다. 프로필(`nolate://profile`) → 화면 테마의 펼침 상태도 확인했다.

## 2026-12-09 · 프로필과 내 장소 재점검

- [프로필과 출발지 비교](qa/2026-12-09-profile-places/index.html)에서 기본 출발지 저장 전후와 이번 경로에 내 위치를 사용하는 흐름을 비교할 수 있다. 프로필의 ‘내 장소’ 행에는 처음에 기능을 안내하고 저장 후에는 선택한 장소를 표시한다. 기본 출발지는 즐겨찾기 분류 위에 따로 둔다.
- 장소를 두 글자 이상 입력하면 검색할 수 있다. 즐겨찾기가 있으면 목록부터 보여 주고, 입력한 주소를 저장하지 못하면 검색어와 결과를 유지한다. 위치 권한을 거절하면 ‘설정 열기’를 제공한다. 경로 선택에서 비어 있는 기본 주소 탭과 중복 관리 동작을 없앴다.
- omd:apply와 프로젝트 DESIGN.md 13, 29, 38–40행을 기준으로 용어와 정보 순서를 정했다. Impeccable로 중복 문구를 줄이고 UI UX Pro Max로 44pt 터치 영역과 대비를 확인했다. Lucian UX/UI의 선택·비활성 상태와 Libraries.dev의 피드백 원칙을 적용해 현재 선택 표시와 저장 대기 동작을 확인했다. omd:designer-review와 omd:final-qa 결과는 [점검 기록](qa/2026-12-09-profile-places/review.md)에 남겼다.
- iPhone 17 시뮬레이터에서 로컬 테스트 계정과 기본 글자 크기를 사용했다. 하단 프로필(`nolate://profile`) → 표시 이름 수정, 도착 여유시간, 화면 테마 → 내 장소(`nolate://settings/places`) → 기본 출발지 선택 → 집 → 출발지 변경 → 프로필 복귀를 라이트와 다크에서 확인했다.
- 로컬 일정 상세(`nolate://schedule/90`) → 내 경로 → 출발지 선택 → 내 위치로 진입했다. ‘집’이 이미 입력된 경우 출발지 행을 한 번 더 눌렀다. 위치 권한 거절 시 안내창을 확인했다. 기기 설정에서 실제로 권한을 바꾼 뒤의 GPS 수신과 운영 서버 동기화는 검사 범위에서 제외했다.

## 2026-12-09 · 일정 등록부터 공유함과 설정까지

- [8개 화면의 변경 전후](qa/2026-12-09-screen-audit/index.html)에서 라이트와 다크 모드를 비교할 수 있다. 새 일정과 빠른 일정은 제목 아래에 캘린더와 카테고리를 표시한다. 좁은 화면에서는 누른 행 아래에 목록을 펼친다. iOS 공유는 제목·장소·저장 위치와 약속 일시를 분리했다.
- 경로가 없는 미리보기에서 ‘출발 알림 없음’을 없앴다. 장소와 시각이 정해지면 ‘경로 설정’으로 바로 이동하고 돌아오면 출발 알림을 수정할 수 있다. 등록과 빠른 일정의 알림 편집은 수정 화면과 같은 권한 동작을 쓴다.
- 월간에서 두 줄의 제목을 유지할 여유가 있는 경우 하단 일정에 더 많은 높이를 준다. 공유함은 약속 장소와 오전·오후 시각을 표시하고 알림 목록은 오늘 받은 알림을 상대 시각으로 표시한다. 프로필에서는 로그인 방식을 알 수 없을 때 보조 문구를 생략한다. 내 장소에서 기본 출발지의 효과를 한 번 설명한다.
- omd:apply와 프로젝트 DESIGN.md 30–38, 43, 54행으로 정보 순서와 권한 기준을 정했다. Impeccable로 불필요한 상태 문구를 덜고 UI UX Pro Max로 긴 제목과 선택 행의 터치 영역을 검토했다. Lucian UX/UI로 현재 선택과 접힘 상태를 구분하고 Libraries.dev로 기존 전환과 동작 줄이기 처리를 확인했다. omd:designer-review와 omd:final-qa의 [검수 기록](qa/2026-12-09-screen-audit/review.md)을 남겼다.
- iPhone 17 시뮬레이터의 iOS 27.0에서 기본 글자 크기와 로컬 예시 계정을 사용했다. 월간(`nolate://schedule`) → 추가 → 직접 입력 → 캘린더 → 팀 일정 → 카테고리, 빠른 일정(`nolate://schedule?quickAdd=1&quickMode=text`) → 예시 입력 → 일정 미리보기에서 촬영했다.
- 하단 공유함(`nolate://share/inbox`), 알림(`nolate://notifications`), 프로필(`nolate://profile`) → 내 장소(`nolate://settings/places`)도 확인했다. 공유함 예시 응답에는 표시 이름이 있다. 현재 서버처럼 이름이 없으면 이메일 또는 회원 번호를 사용한다.
- iOS 공유는 별도 시뮬레이터 테스트 앱 → ShareViewController → 예시 일정 미리보기로 촬영했다. 실제 공유 호스트에서 로그인·저장하는 과정은 검증하지 않았다. 기존 네이티브 화면을 수정했고 Figma와 배포본은 변경하지 않았다.

## 2026-12-09 · 일정 수정과 기기 알림 권한

- [일정 상세와 수정](qa/2026-12-09-calendar-detail/compare-screen-pair.png)에서 같은 정보가 같은 순서로 보이도록 맞췄다. 제목 아래에는 따로 입력한 장소명을 유지하고, 캘린더와 카테고리 다음에 약속 일시를 보여 준다. 예상 출발과 소요 시간은 경로 카드에서 확인한다. 경로를 누르면 수정하고 더보기에서 지울 수 있다.
- [출발 알림의 세 가지 상태](qa/2026-12-09-calendar-detail/compare-permission-focus.png)를 구분했다. iOS에서 처음 요청할 때는 ‘알림 허용’을 표시한다. 이미 거절했다면 ‘설정에서 허용’에서 NoLate 알림 설정을 요청한다. 경로 없는 일정에서도 알림 시각과 설정 버튼을 함께 보여 준다. 앱으로 돌아오면 권한을 다시 읽는다. 거절하더라도 기존 선택과 편집 중인 내용을 유지한다.
- omd:apply와 DESIGN.md 28–34행을 기준으로 정보 순서를 정했다. Impeccable은 중복 경고 제거, UI UX Pro Max는 버튼의 터치 영역과 글자 확대, Lucian UX/UI는 알림 방식 선택과 시스템 권한 동작의 분리, Libraries.dev는 연속 탭 방지와 확인 중 표시를 정하는 데 참고했다. omd:designer-review에서 테마 전환 후 입력 글자색과 확대 시 잘림을 찾아 고쳤다. omd:final-qa로 [접힘과 펼침, 테마, 권한과 저장 동작](qa/2026-12-09-calendar-detail/review.md)을 검수했다.
- iPhone 17 시뮬레이터의 iOS 27.0에서 개발 앱과 로컬 예시 데이터를 사용했다. 월간 → 공연 리허설(`nolate://schedule/88`) → 연필 → 일정 수정 → 출발 알림 → 설정에서 허용 → iOS 설정 → NoLate 복귀를 확인했다. 같은 화면에서 카테고리와 시간을 펼치고 다크 모드와 큰 글자로 전환했다. 경로 설정 전(`nolate://schedule/90`)에는 연필 → 일정 알림 → 5분 전 → 설정에서 허용 순으로 확인했다.
- iOS가 NoLate 알림 설정 주소를 받은 기록을 확인했다. 이 시뮬레이터는 알림 메뉴를 숨겨 설정 홈까지만 열렸다. 최초 요청 전과 허용 후 이미지는 테스트 응답으로 재현했다. Android 설정 호출은 단위 테스트로 확인했다. 실제 기기와 푸시 수신은 검증하지 않았다. 로컬 앱과 문서에 반영했으며 Figma 원본과 배포본은 그대로다.

## 2026-12-09 · 일정 상세에서 캘린더와 카테고리 바로 변경

- 사용자가 고른 [경로 설정 전후와 참여자 배치](qa/2026-12-09-calendar-detail/compare-selected.png)를 앱에 적용했다. 첫 카드의 캘린더와 카테고리에서 [영상처럼](qa/2026-12-09-calendar-detail/menu-selection.mp4) 누른 항목 바로 옆에 메뉴가 열린다. 기존 시안의 읽기 전용 표시를 이동 권한에 따라 나눴다. 항목을 그대로 두거나 바깥을 누르면 저장하지 않는다. 캘린더를 바꾸면 새 카테고리를 고르고, 공유 캘린더나 공유 카테고리에 새로 들어갈 때에만 공개 대상을 확인한다.
- omd:apply와 DESIGN.md의 정보 위계에 맞춰 약속 시간과 출발 시각을 분리했다. Impeccable과 UI UX Pro Max로 짧은 동작 문구, 색에만 의존하지 않는 체크 표시, 큰 글자에서의 두 줄 배치를 점검했다. Lucian UX/UI의 선택 메뉴 동작과 Libraries.dev의 짧은 상태 전환을 참고했다. 동작 줄이기 설정에서는 즉시 표시한다. omd:designer-review에서 겹쳐 보이던 배경 글자를 수정하고 omd:final-qa로 [두 테마와 연결 화면](qa/2026-12-09-calendar-detail/review.md)을 검수했다.
- iPhone 17 시뮬레이터 iOS 27.0에서 로컬 개발 앱과 예시 데이터를 사용했다. 월간 → 공유 일정 상세 → 경로 설정 전(`nolate://schedule/90`), 설정 후(`nolate://schedule/88`) → 참여자 2명 펼치기, 카테고리 → 정기 연습 → 다시 열기, 캘린더 → 동아리 → 공연 → 일정 옮기기, 연필 → [일정 수정](qa/2026-12-09-calendar-detail/compare-screen-pair.png) 순서로 확인했다. 직접 받은 읽기 전용 일정은 `nolate://schedule/94`에서 확인했다. [다크 모드](qa/2026-12-09-calendar-detail/compare-dark-pair.png)와 [글자 확대](qa/2026-12-09-calendar-detail/compare-menu-access.png)도 촬영했다.
- 저장은 분류만 갱신하는 서버 API로 분리했다. 앱 시연은 로컬 예시 서버, 저장 권한과 데이터 보존 검증은 별도 Spring 통합 테스트로 진행했다. Figma Starter 호출 한도로 원본 파일은 그대로 유지했다. 이번 변경은 로컬 앱과 서버 코드, 디자인 문서와 검수 자료에 반영했다.

## 2026-12-09 · 공유 일정의 캘린더, 카테고리와 참여자

- [어두운 화면](qa/2026-12-09-calendar-detail/compare-visible.png)과 [밝은 화면](qa/2026-12-09-calendar-detail/compare-visible-light.png)에서 같은 리허설을 비교했다. 제목 카드의 장소 아래에 캘린더와 카테고리를 나란히 두고 색상과 굵은 이름으로 구분했다. 그 아래의 참여자 수를 누르면 이름과 출발 상태가 펼쳐진다. 날짜와 약속 시간은 별도 카드에 두고 직전 시안의 예상 출발 카드를 유지했다.
- omd:apply와 DESIGN.md 11, 28, 30, 40–44행을 바탕으로 개인 경로와 참여자 정보를 분리했다. Impeccable과 UI UX Pro Max로 첫 화면의 정보 순서와 글자 대비를 확인했다. Lucian UX/UI와 Libraries.dev를 참고해 명단과 화살표만 함께 전환하도록 정하고 캘린더와 카테고리는 읽기 전용으로 표시했다. omd:designer-review와 omd:final-qa의 근거는 [검수 기록](qa/2026-12-09-calendar-detail/review.md)에 담았다.
- [iPhone 17 시뮬레이터](qa/2026-12-09-calendar-detail/compare-participants-app.png)에서 월간 → 공유 일정 상세 → 경로 설정 전(`nolate://schedule/90`), 설정 후(`nolate://schedule/88`) → 참여자 2명 펼치기, [일정만 공유한 예시](qa/2026-12-09-calendar-detail/sim-schedule-only.png)(`nolate://schedule/94`)를 촬영했다. iOS 27.0 다크 모드와 상태별 로컬 예시 데이터를 사용했다. Figma Starter 호출 한도로 비교안은 편집용 SVG 6개와 갤러리에 반영했다. 앱과 Figma 원본은 변경하지 않았다.

## 2026-12-09 · 일정 상세에서 다음 행동을 강조한 시안

- [다크 모드 비교](qa/2026-12-09-calendar-detail/compare-focus.png) · [라이트 모드 비교](qa/2026-12-09-calendar-detail/compare-focus-light.png). 제목과 약속 일시는 독립된 카드로 유지했다. 길안내에 쓸 앱을 고르는 일정과 출발지를 먼저 정하는 일정에서 각각 다음 동작 하나만 파란색으로 강조했다. 이동에 필요한 메모가 캘린더와 카테고리보다 먼저 보인다.
- omd:apply와 DESIGN.md 28, 30, 41–44행으로 색과 크기를 정했다. [토스의 라이팅 원칙](https://toss.tech/article/21022)과 Impeccable로 버튼 문구를 다음 화면에 맞췄다. [토스 디자인 시스템의 버튼](https://tossmini-docs.toss.im/tds-mobile/components/button/)과 UI UX Pro Max를 참고해 주요 동작과 보조 동작을 구분했다. Lucian UX/UI와 Libraries.dev로 참여자 펼침과 선택 피드백을 검토했다. 읽기 전용 카드에 누름 표시나 모션을 추가하지 않았다. omd:designer-review와 omd:final-qa 결과는 [검수 기록](qa/2026-12-09-calendar-detail/review.md)에 남겼다.
- 비교 기준은 월간 → 이동 일정(`nolate://schedule/88`) → 길안내 앱 선택과 공유 일정(`nolate://schedule/90`) → 내 경로 → 출발지 선택(`nolate://schedule/route-select`)이다. 기존 화면과 전환 코드를 대조했다. Figma Starter 도구 한도로 로컬 SVG 4개와 비교 이미지, 갤러리만 갱신했다. 앱 코드 변경과 새 시뮬레이터 촬영은 없었다.

## 2026-12-09 · 제목과 약속 날짜를 나눈 상세 시안

- [다크 모드](qa/2026-12-09-calendar-detail/compare-split.png) · [라이트 모드](qa/2026-12-09-calendar-detail/compare-split-light.png). 첫 카드에 제목과 장소를, 다음 카드에 날짜와 약속 시간을 담았다. 두 카드의 간격은 16pt다. 기존 길찾기 카드의 크기와 내용은 그대로 유지하고 40pt 아래로 옮겼다.
- omd:apply와 DESIGN.md 28, 30행을 기준으로 약속 시간과 출발 시간을 구별했다. Impeccable과 UI UX Pro Max로 제목, 약속 시간, 출발 시각의 크기와 카드 간격을 대조했다. Lucian UX/UI와 Libraries.dev에서 다루는 동작 구분 원칙에 따라 읽기 전용 카드에는 누름 표시나 전환 효과를 추가하지 않았다. omd:designer-review와 omd:final-qa의 확인 결과는 [검수 기록](qa/2026-12-09-calendar-detail/review.md)에 남겼다.
- 월간 → 이동 일정(`nolate://schedule/88`)과 경로 없는 회의(`nolate://schedule/90`)의 기존 예시를 사용했다. Figma Starter 호출 한도로 편집용 SVG와 비교 이미지에만 반영했다. 앱 변경이나 새 시뮬레이터 캡처는 없다.

## 2026-12-09 · 일정 상세의 약속 시간과 공유 캘린더 멤버

- [앱 캡처와 별도 시안](qa/2026-12-09-calendar-detail/index.html) · [검수 기록](qa/2026-12-09-calendar-detail/review.md). 로컬 앱에는 실제 약속 시각과 내 경로 진입점, 멤버 명단 접기와 초대 순서를 반영했다. 일정 상세 하단의 공유자·권한·공유 범위 표시는 제거했다.
- [제목을 한 카드에 넣은 안과 바깥에 둔 안](qa/2026-12-09-calendar-detail/compare-grouped.png)은 SVG 시안이다. 장소와 일시를 한 카드에 묶어도 출발 카드의 위치와 정보는 같다. Figma Starter의 MCP 호출 한도로 새 프레임을 저장하지 못했다. 이 배치는 앱에 적용하지 않았다.
- Oh My Design의 omd:apply와 DESIGN.md 11, 28, 30–32행, Impeccable의 정보 위계 기준에 따라 약속 시간과 출발 시간을 구분했다. UI UX Pro Max로 터치 영역과 큰 글자를 점검했다. Lucian UX/UI의 펼침 상태 구분을 멤버 명단과 권한 편집에 적용했다. Libraries.dev의 피드백 지침에 따라 앱에서 쓰던 160ms 전환과 동작 줄이기를 유지했다. omd:designer-review와 omd:final-qa로 실제 앱과 두 테마의 시안을 따로 검토했다.
- iPhone 17 시뮬레이터, iOS 27.0, 로컬 예시 계정에서 공유 캘린더 관리(`nolate://schedule/calendars`) → 멤버 12명 → 편집자 권한 → 접기 → 멤버 초대 → 직접 공유·링크 초대를 확인했다.
- 월간 캘린더 → 이동 일정(`nolate://schedule/88`, 별도 장소 유무), 공유 일정(`nolate://schedule/90`) → 참여자, 긴 제목(`nolate://schedule/93`), 보기 전용 일정(`nolate://schedule/94`) → 내 경로 → 출발지 선택(`nolate://schedule/route-select`)을 확인했다. 시안은 월간에서 진입한 경우를 가정했다.

## 2026-12-09 · 출발 알림과 공유 화면 재점검

- [비교 이미지와 검수 결과](qa/2026-12-09-recheck/review.md) · [시뮬레이터 화면 29장](qa/2026-12-09-recheck/index.html). iPhone 17, iOS 27.0의 예시 계정에서 원본을 촬영했다. 이번에는 검수 문서와 캡처만 추가했다.
- Oh My Design의 omd:apply와 DESIGN.md 9–14, 30–32, 39–45행으로 개인 설정과 다른 사람에게 알리는 동작을 구분했다. UI UX Pro Max로 확대 글자와 버튼을, Impeccable과 토스의 공개 원칙으로 주요 정보와 다음 동작의 명확성을 점검했다. Lucian UX/UI로 참여자 명단과 초대 설정 순서를, Libraries.dev로 전환이 끝난 뒤 선택·비활성 상태를 확인했다. omd:designer-review와 omd:final-qa에 문구와 순서가 어긋나는 지점을 기록했다.
- 월간 캘린더(`nolate://schedule`) → 추가 → 직접 입력, 빠른 일정(`/schedule?quickAdd=1&quickMode=text`) → 미리보기, 공유 일정(`/schedule/90`) → 참여자 펼치기와 수정(`/schedule/90?mode=edit`), 경로가 있는 일정(`/schedule/88`), 긴 제목(`/schedule/93`), 보기 전용 일정(`/schedule/94`) → 출발 알림 설정 → 출발지 선택(`/schedule/route-select`)을 확인했다.
- 공유 캘린더 관리(`/schedule/calendars`) → 멤버 초대, 공유함(`/share/inbox`), 알림(`/notifications`), 개인 카테고리(`/schedule/categories`), 내 장소(`/settings/places`)를 열었다. 공유함과 알림은 항목이 있는 상태로 확인했다. 실기기, Android, 실제 알림 발송과 운영 환경은 이번에 점검하지 않았다.

## 2026-12-09 · 글꼴과 버튼 통일

- [화면 비교와 검수 결과](qa/2026-12-09-consistency/review.md)에 라이트·다크, 글자 확대, 주요 버튼의 활성·비활성 상태를 기록했다. 앱의 기존 구조를 유지하고 React Native 화면과 iOS 공유 확장 코드를 수정했다.
- Oh My Design의 omd:apply로 DESIGN.md 39–44행을 반영하고 Impeccable로 과도한 굵기와 중복된 버튼 장식을 줄였다. UI UX Pro Max로 44pt 터치 영역과 명암비를 검사했다. Lucian UX/UI로 접힌 설정과 열린 설정의 선택 상태를 비교하고 Libraries.dev를 참고해 누름 피드백은 색 변화 위주로 두었다. omd:designer-review와 omd:final-qa에서 수정 전후를 대조했다.
- 독립 iPhone 17 시뮬레이터의 로컬 예제 계정으로 월간(`nolate://schedule`) → 추가 → 직접 입력, 빠른 일정(`/schedule?quickAdd=1&quickMode=text`) → 예제 미리보기 → 일정 수정 → 입력 내용 수정 → 사진·음성 탭을 확인했다. 경로가 있는 일정(`/schedule/88`), 공유 일정(`/schedule/90`)과 수정(`/schedule/90?mode=edit`)을 비교했다.
- 공유 캘린더 관리(`/schedule/calendars`) → 멤버 초대, 개인 카테고리(`/schedule/categories`), 알림(`/notifications`), 공유함(`/share/inbox`), 유효하지 않은 링크(`/share/bad`), 프로필(`/profile`), 내 장소(`/settings/places`), 기기 캘린더 가져오기(`/onboarding/calendar-import`)를 확인했다. 글자 확대는 공유 캘린더 관리, 내 장소, 초대 오류, 상세와 수정에서 확인했다.

## 2026-12-09 · 화면에 필요한 문구와 동작

- [시작 화면](qa/2026-12-09-context-audit/launch-dark.png)과 [프로필 이용 안내](qa/2026-12-09-context-audit/profile-dark.png)에서 현재 기능과 관계없는 출처 문구와 링크 행을 제거했다. 이전 기록의 표시 위치는 더 이상 사용하지 않는다. 다른 화면에 새 항목을 추가하지 않았다.
- Oh My Design의 omd:apply로 DESIGN.md 7–14, 46행을 적용했다. Impeccable과 Product Design의 audit 절차로 같은 데이터의 변경 전후를 비교했다. UI UX Pro Max로 버튼 크기, 글자 확대와 명암비를 확인했다. Lucian UX/UI의 알림 설정 펼침 사례 023을 참고해 참여자 동작을 명단 안에 두고 Libraries.dev의 피드백 원칙에 맞춰 기존 전환과 동작 줄이기를 유지했다.
- iOS 27 독립 iPhone 시뮬레이터에서 로컬 예제 데이터로 시작 → 월간(`nolate://schedule`) → 상세(`/schedule/90`) → 참여자 접기·펼치기 → 수정(`/schedule/90?mode=edit`), 경로가 있는 상세(`/schedule/88`), 빠른 일정(`/schedule?quickAdd=1&quickMode=text`), 공유 캘린더·카테고리(`/schedule/calendars`, `/schedule/categories`)를 열었다. 아래 경로도 같은 앱 스킴을 사용한다.
- 알림(`/notifications`), 프로필(`/profile` → 이용 안내까지 스크롤), 내 장소(`/settings/places`), 공유함(`/share/inbox`, `/share/inbox?tab=calendar`), 안전 관리(`/share/safety`, `/share/blocked`, `/share/reports`), 잘못된 초대(`/share/bad`)와 열 수 없는 알람(`/alarm?isPreview=true&previewId=test-audit`)을 확인했다.
- 캘린더 가져오기와 사용법(`/onboarding/calendar-import`, `/onboarding/product-tour`), 빈 문서 응답에서의 복구(`/legal/privacy-policy`, `/legal/terms-of-service`, `/legal/privacy-collection-consent`)를 확인했다. 기본 글자에서 라이트·다크를 비교한 뒤 상세와 프로필은 접근성 글자 크기로도 확인했다.
- [omd:designer-review와 omd:final-qa 기록](qa/2026-12-09-context-audit/review.md)에 화면별 근거와 재현 범위를 정리했다. Jest 399개 모음 4,496개 테스트, TypeScript, iOS 공유 확장 Swift 타입 검사와 공백 검사를 통과했다. ESLint는 오류 0건, 경고 53건이다.

## 2026-12-09 · 공유 일정 상세와 수정 실패 안내

- [변경 전](qa/2026-12-09-shared-detail/baseline.png)에 붙어 있던 출발 알림 설정과 참여자에게 출발 알리기를 분리했다. [다크 모드](qa/2026-12-09-shared-detail/detail-dark.png)와 [라이트 모드](qa/2026-12-09-shared-detail/detail-light.png)에서 개인 알림은 날짜 아래에 모았다. [참여자를 펼친 화면](qa/2026-12-09-shared-detail/participants.png)에서도 출발을 알리는 버튼은 명단 다음에 온다.
- Oh My Design의 omd:apply와 DESIGN.md 12, 19, 21, 30–31, 47–48행에 맞춰 제목과 시각을 먼저 읽게 했다. Impeccable로 중복된 꺼짐 문구와 작은 중첩 버튼을 정리했다. UI UX Pro Max로 누름 영역과 대비를 점검했다. Lucian UX/UI #023을 참고해 참여자 펼침 상태를 유지하고 Libraries.dev 기준으로 저장 확인 시 기존 모션과 동작 줄이기를 유지했다.
- iOS 27 독립 iPhone 시뮬레이터의 로컬 예제 일정에서 `nolate://schedule/90` → 참여자 펼치기와 접기 → [시스템 글자 확대](qa/2026-12-09-shared-detail/detail-large.png)를 검증했다. `nolate://schedule/90?mode=edit` → 저장에서 로컬 API가 기존 409/M009를 반환하도록 해 [수정 실패 안내](qa/2026-12-09-shared-detail/save-conflict.png)를 확인했다. 실제 회원에게 알림을 발송하지 않았다.
- [omd:designer-review와 omd:final-qa 기록](qa/2026-12-09-shared-detail/review.md)에 변경 위치, 대비 측정과 검증 범위를 남겼다.

## 2026-12-08 · 공유함과 설정의 차콜 확인

- [공유함](qa/2026-12-08-inbox-theme/inbox.png), [알림](qa/2026-12-08-inbox-theme/notifications.png), [프로필](qa/2026-12-08-inbox-theme/profile.png), [내 장소](qa/2026-12-08-inbox-theme/places.png), [공유 캘린더 관리](qa/2026-12-08-inbox-theme/calendars.png)에서 배경색 `#16181D`를 확인했다. [필터](qa/2026-12-08-inbox-theme/filters.png)의 적용 버튼과 선택 표시 대비를 높였다. 화면을 떠나면 열린 필터를 닫는다. 공유 안전 관리, 차단한 사용자, 내 신고 내역의 제목을 중앙에 맞췄다.
- Oh My Design의 omd:apply와 DESIGN.md 19, 30–31, 48행에 따라 기존 화면과 공통 색을 유지했다. UI UX Pro Max로 버튼 대비와 누름 영역을 점검했다. Impeccable로 개인 카테고리의 사각 배경을 없애고 설정 선택지에 14pt 모서리를 적용했다. Lucian UX/UI에서 참고한 단일 선택 표시는 글자색과 체크를 함께 쓴다. Libraries.dev의 피드백 원칙을 따라 선택과 초기화에 별도 애니메이션을 추가하지 않았다. [omd:designer-review와 omd:final-qa 기록](qa/2026-12-08-inbox-theme/review.md)
- iPhone 17 시뮬레이터의 로컬 테스트 계정에서 공유함(`/share/inbox`) → 일정·캘린더 → 목록 필터, 공유 안전 관리(`/share/safety`) → 차단한 사용자·내 신고 내역(`/share/blocked`, `/share/reports`)을 열었다. 필터를 열고 알림 링크(`/notifications`)로 이동했다. 프로필(`/profile`) → 화면 테마·도착 여유시간·내 장소(`/settings/places`), 공유 캘린더 관리(`/schedule/calendars`), 개인 카테고리(`/schedule/categories`) → 도착 여유시간도 확인했다. 앱 코드를 수정했고 Figma에는 변경 사항이 없다.

## 2026-12-08 · 차콜 밝기 조정과 일정 등록·상세·공유 미리보기

- [기존 수정 화면](qa/2026-12-08-typography/edit.png)에서 밝게 느껴지던 차콜을 낮췄다. [월간 캘린더](qa/2026-12-08-schedule-tone/home.png)와 [일정 수정](qa/2026-12-08-schedule-tone/edit.png)의 배경은 `#16181D`, 카드는 `#24272E`, 카드 안의 선택지는 `#30343D`다.
- [직접 입력](qa/2026-12-08-schedule-tone/add-chosen.png)에서도 저장할 캘린더와 카테고리를 고른다. [개인 일정](qa/2026-12-08-schedule-tone/personal.png)과 [공유받은 일정](qa/2026-12-08-schedule-tone/shared.png)은 일시, 장소, 메모를 같은 형식으로 보여 준다. [iOS 공유 미리보기](qa/2026-12-08-schedule-tone/ext-light.png)는 일정 정보, 저장 위치, 메모를 구분하고 긴 메모를 읽는 동안에도 저장 버튼을 유지한다.
- Oh My Design의 omd:apply와 DESIGN.md 19–23, 30–31, 43, 48행에 따라 기존 화면에 14pt 모서리와 16pt 여백을 적용했다. UI UX Pro Max로 터치 영역과 대비를 점검했다. Impeccable로 제목을 중앙에 맞추고 메모를 본문 굵기로 통일했다. Lucian UX/UI의 단일 선택 방식에 따라 캘린더와 카테고리는 하나씩 펼친다. Libraries.dev의 피드백 원칙에 따라 선택값은 즉시 바꾸고 새 동작 효과는 추가하지 않았다. [omd:designer-review와 omd:final-qa 결과](qa/2026-12-08-schedule-tone/review.md)
- iPhone 17 시뮬레이터에서 월간(`/schedule`) → 일정 추가 → 직접 입력 → 팀 일정 → 회의 → 저장을 로컬 API로 확인했다. 일정 상세는 공유(`/schedule/90`), 개인(`/schedule/92`), 이동 정보(`/schedule/93`), 빈 메모(`/schedule/91`)와 공유 일정 수정(`/schedule/90?mode=edit`)을 확인했다. iOS 공유 확장은 별도 UIKit 테스트 앱에서 일정 미리보기 → 팀 일정 → 회의 → 일정 저장 → 완료까지 예제 데이터로 실행했다. 기존 앱과 iOS 확장 코드를 수정했고 Figma에는 변경 사항이 없다.

## 2026-12-08 · 캘린더와 일정의 글자 위계, 다크 모드 밝기

- [월간 캘린더](qa/2026-12-08-typography/home.png)와 [일정 수정](qa/2026-12-08-typography/edit.png)에 같은 차콜 바탕을 적용했다. 카드와 카드 안 선택 영역의 밝기를 단계별로 높였다. [이전 수정 화면](qa/2026-12-08-typography/before-edit.png)과 달리 [공유받은 일정 상세](qa/2026-12-08-typography/detail.png), 등록, [빠른 일정](qa/2026-12-08-typography/quick.png)에서 같은 메모가 같은 15pt 중간 굵기와 22pt 줄 높이로 보인다. 상단 제목은 16pt 굵게, 필드명은 14pt 중간 굵기로 정리했다.
- Oh My Design의 omd:apply와 DESIGN.md 19, 21–25, 30–32, 48행을 따라 기본 글꼴과 화면 구성을 유지했다. UI UX Pro Max로 글자 대비와 누름 영역을 확인하고 Impeccable로 제목 정렬과 메모 강조를 정리했다. Lucian UX/UI로 선택·비선택 배경을 비교하고 Libraries.dev를 참고해 짧은 선택 피드백과 동작 줄이기 설정을 유지했다. [omd:designer-review와 omd:final-qa 검토 기록](qa/2026-12-08-typography/review.md)에 전후 화면을 첨부했다.
- iPhone 17 시뮬레이터와 로컬 예제 데이터를 사용했다. 월간 → 일정 → 상세 → 수정(`/schedule`, `/schedule/90`, `/schedule/90?mode=edit`), 빠른 일정 → 예시 넣기 → 미리보기 → 팀 일정 → 회의(`/schedule?quickAdd=1&quickMode=text`), 하단 알림·공유함·프로필(`/notifications`, `/share/inbox`, `/profile`), 프로필 → 내 장소(`/settings/places`), 공유 캘린더 관리와 개인 카테고리(`/schedule/calendars`, `/schedule/categories`)를 확인했다. iOS 공유 미리보기는 별도 UIKit 테스트 앱에서 확인했다. 기존 앱 스타일을 수정했으며 Figma에는 변경 사항이 없다.

## 2026-12-08 · 공유 캘린더 권한과 일정 저장 위치

- [기존 관리 화면](qa/2026-12-08-calendar-sharing/before.png)에서 캘린더 이름과 역할이 반복되고 초대와 멤버 관리가 떨어져 있었다. [편집 가능한 두 배치](qa/2026-12-08-calendar-sharing/comparison.svg)를 비교해 멤버가 먼저 나오는 A안을 앱에 적용했다. Figma Starter의 MCP 호출 한도로 Figma에는 변경 사항이 없다.
- [공유 캘린더 관리](qa/2026-12-08-calendar-sharing/dark.png)는 캘린더 선택 → 멤버와 초대 → 경로 공개 범위 → 캘린더 설정 순이다. [역할 선택](qa/2026-12-08-calendar-sharing/roles-light.png)과 권한 저장을 구분했다. 일반 멤버 관리와 일정·카테고리 이동은 공동 소유자에게 열고, 소유권 이전·공동 소유자 지정·보관은 소유자에게 남겼다. 일정만 공유해도 각자 경로와 출발 알림을 저장한다.
- [빠른 일정](qa/2026-12-08-calendar-sharing/chosen.png)과 [iOS 공유 미리보기](qa/2026-12-08-calendar-sharing/ext-selected.png)에서 캘린더별 카테고리를 선택한다. 공유 확장은 제목, 일시, 장소와 저장할 메모를 먼저 확인할 수 있도록 하고 저장 버튼을 아래에 고정했다. 캘린더 아래에 상시 설명을 붙이지 않는다. [편집자](qa/2026-12-08-calendar-sharing/edit-locked.png)는 자물쇠와 접근성 레이블로 이동 제한을 확인하고 [공동 소유자](qa/2026-12-08-calendar-sharing/co-owner.png)는 이동할 캘린더를 선택한다.
- [일정 스와이프](qa/2026-12-08-calendar-sharing/swipe.png)는 마지막으로 민 행에만 수정·삭제를 노출한다. 시간 열이 사라져도 제목 앞이 잘리지 않도록 간격을 조절했다. 목록과 일간 타임라인의 복귀 강조는 카드 모서리에 맞췄다.
- Oh My Design(omd:apply)과 프로젝트 DESIGN.md로 기존 월간 구조, 대표 동작 한 개와 Ionicons outline을 유지했다. UI UX Pro Max로 터치 영역과 대비를 확인했다. Impeccable로 선택값 아래 중복 설명을 덜어냈다. Lucian UX/UI의 단일 선택·접기 패턴과 Libraries.dev의 피드백 원칙을 검토해 펼침·선택 상태를 즉시 갱신하고 추가 모션을 줄였다. [omd:designer-review와 omd:final-qa 검토 기록](qa/2026-12-08-calendar-sharing/review.md)
- iPhone 17 시뮬레이터에서 로컬 API로 확인했다. 캘린더 → 공유 캘린더 관리 → 멤버 → 공동 소유자 또는 멤버 초대(`/schedule/calendars`), 빠른 일정 → 예시 넣기 → 미리보기(`/schedule?quickAdd=1&quickMode=text`), 월간 → 12월 8일 → 두 행 연속 스와이프 및 일정 수정(`/schedule/90?mode=edit`) 경로다. iOS 공유는 별도 UIKit 테스트 앱에서 실제 공유 확장의 선택 화면과 완료 화면을 실행했다. 실제 타 앱의 공유 시트, 기기 알림 수신, 운영 서버 배포는 검증 범위 밖이다.

## 2026-12-08 · 경로 없는 일정 전용 일반 알림 설계

- 복구 보완: 사용자 제안대로 캘린더 진입·재진입 시 일반 알림의 서버/복구 사본과 OS 예약 목록을 대조하는 절차를 추가했다. 누락·변경된 미래 예약만 반영하고, 화면의 현재 월 목록을 전체 알림 목록으로 오인하지 않는다. 오프라인·동시 실행·부분 응답·지난 시각의 처리 기준을 기능 설계에 명시했다. 설계 변경이며 앱 동작을 구현한 것은 아니다.

- 후속 선정: 사용자가 더 깔끔하다고 평가한 **A안**을 선택했다. 기존 날짜·시간 묶음 안에 일반 알림 행을 두고 네 묶음을 유지한다. B안은 비교 기록으로 보관한다. ‘경로 없는 일정 전용’과 ‘기기 로컬 예약’ 범위는 유지하며 신규 기본값·자동 복원은 이번 화면 선택으로 확정하지 않았다. 앱 구현 승인을 의미하지 않는다.

- 일반 알림은 경로 없는 일정에만 표시하고, 경로가 있는 일정은 기존 출발 알림만 사용한다. 기기에 미리 예약하는 오프라인 방식으로 사용자와 범위를 확정했다. 일반 알림 설정·예약은 별도 모듈로 설계하고 경로 저장 성공 후 활성 조건을 맞춘다. [기능·데이터 설계](../../NoLate_BE/docs/schedule/route-free-start-reminder-design.md)
- 기존 날짜·시간 묶음 아래에 두는 A안과 독립 묶음의 B안을 비교했다. A안을 추천하며 아직 화면 배치 승인은 아니다. Oh My Design·DESIGN.md로 기존 네 묶음·아이콘·테마·간격을 유지했다. UI UX Pro Max로 필드 라벨·실패 피드백을 정하고 Impeccable로 기존 네이티브 구조와 실제 예약 상태를 보존했다. Lucian UX/UI #023의 세부 설정 펼침 원칙을 참고했고 Libraries.dev 검토 후 추가 효과를 넣지 않았다. [시안·디자인 근거](design/schedule-start-reminder/README.md)
- Figma는 Starter 플랜 MCP 호출 한도로 프레임을 생성하지 못했다. 로컬 SVG와 Quick Look 미리보기에서 라이트·다크, 경로 있음·없음, 선택 목록·권한 거절 상태를 검토했다. 앱 구현·시뮬레이터 캡처·실기기 예약·배포는 하지 않았다. 향후 캘린더 → 일반 등록 / 일정 상세 → 수정 / 빠른 일정 → 미리보기 진입 경로로 확인한다. [디자인 검토](design/schedule-start-reminder/.reviews/designer-review-round-1.md) · [최종 QA](design/schedule-start-reminder/.reviews/final-qa-round-1.md)

## 2026-12-08 · 사진 일정의 시간 부재 표시

- 사진에 시각이 없으면 초기값 오후 7시 대신 `시간 선택`을 표시한다. 기존 미확정 배지·선택기·저장 전 확인 흐름을 유지하고 접힌 요약, 펼친 시작 행, 접근성 값에 함께 적용했다. 메모는 서버에서 OCR 원문을 받는다.
- Oh My Design·DESIGN.md로 기존 그룹과 토큰을 유지하고 UI UX Pro Max의 명시적 라벨·빈 상태 안내, Impeccable의 사실에 근거한 값 표시를 적용했다. Lucian UX/UI의 입력 상태·시간 선택 패턴을 참고했고 Libraries.dev 검토 후 추가 효과 없이 즉시 갱신한다. [디자인 검토](qa/2026-12-08-photo-calendar-parsing/.reviews/designer-review-round-1.md) · [최종 QA](qa/2026-12-08-photo-calendar-parsing/.reviews/final-qa-round-1.md)
- 관련 Jest 158개, 타입 검사·변경 파일 린트 통과. iOS 빌드는 완료되지 않아 실제 화면 캡처는 미확인이다. 재현 경로 `nolate://internal/schedule-ui-preview?view=quick&example=photo-date-only`와 사용자 진입 경로·남은 확인 범위를 [검증 기록](qa/2026-12-08-photo-calendar-parsing/README.md)에 남겼다.
- 제목 추가 수정: 회사명을 날짜로 바꾸기 전에 제목 원문을 분리했다. 업무 화면의 저신뢰도 제목에는 간섭 무늬 완화 OCR을 비교하고, 작은 원본의 재확대를 피한다. 추가 레이아웃·문구·아이콘·모션 변경은 없다. 같은 디자인 기준의 사실에 근거한 표시 원칙을 유지했다. Mac의 실제 사진 재현 → 서버 파싱에서 사용자가 정정한 제목 전체를 확인했고 iOS 네이티브 문법 검사·사진 추출 테스트 30개가 통과했다. iPhone 전체 흐름 검증은 미확인이다.
- 추가 재검증: iOS 전체 빌드는 성공했다. 사용자가 원본에도 `주긴보고`라고 적혀 있음을 최종 확인해, 시뮬레이터 앱 OCR 결과 `오알켐 구미공장 주긴보고`는 원문 일치로 판정한다. Mac의 `주간보고` 결과를 정답으로 취급하지 않는다. 파서의 날짜 라벨·괄호 요일·두 줄 제목 처리도 보완했고 관련 자동 테스트 총 308개가 통과했다. 원문 오타 보존 회귀 테스트를 추가했다. 새 화면·스타일·모션 변경은 없고 사용자 조작 흐름의 화면 QA는 여전히 미확인이다. [최신 결과](qa/2026-12-08-photo-calendar-parsing/README.md)

## 12월 8일 캘린더의 출발·종료 시각

- 이동 일정의 왼쪽 시간 열에서 [‘예상 출발’ 문구](qa/2026-12-08-agenda-end-time/before.png)를 [일정 종료 시각](qa/2026-12-08-agenda-end-time/dark.png)으로 바꿨다. 이동시간과 도착 여유는 파란 출발 시각에만 반영한다. 종료를 지정하지 않으면 종료 줄을 비운다. 화면 읽기에서는 각 시각에 ‘예상 출발’과 ‘종료’를 붙인다.
- Oh My Design과 DESIGN.md에 따라 기존 시간 열, 카테고리 점, 제목과 장소를 유지했다. Impeccable로 반복 문구를 줄이고 UI UX Pro Max로 두 테마의 대비와 접근성 이름을 확인했다. Lucian UX/UI의 일정 목록과 Libraries.dev의 즉시 갱신 원칙을 검토하고 기존 시트 전환과 동작 줄이기를 유지했다. [디자인 검토](qa/2026-12-08-agenda-end-time/.reviews/designer-review-round-1.md) · [최종 확인](qa/2026-12-08-agenda-end-time/.reviews/final-qa-round-1.md)
- iPhone 17 Pro 시뮬레이터의 iOS 27.0, 기본 글자 크기에서 로컬 예시 일정으로 확인했다. 홈 → 12월 19일 → [접힌 시트](qa/2026-12-08-agenda-end-time/light.png) → 날짜 제목을 눌러 [펼친 시트](qa/2026-12-08-agenda-end-time/expanded.png)를 확인했다. 12월 20일에는 [종료 미설정과 다음 날 자정 종료](qa/2026-12-08-agenda-end-time/midnight.png), 21일에는 [전날 출발](qa/2026-12-08-agenda-end-time/yesterday.png)을 확인했다. 홈 → 하단 캘린더 → 보기 설정 → [목록형](qa/2026-12-08-agenda-end-time/list.png)에서 같은 일정을 비교했다.

## 12월 7일 지도 확인 푸시와 출발 알림

일정의 도착 여유시간만 예상 출발 계산에 반영한다. 지도 확인은 그 출발시각의 5분 전에 일반 푸시로 한 번 안내한다. 출발 시각에는 사용자가 고른 푸시 또는 출발 알람을 사용한다. [계산 예시와 재조회 정책](../../NoLate_BE/docs/schedule/departure-eta-goal.md)

- 일정 상세 → 이동 카드에는 ‘푸시 알림 · 출발 5분 전 지도 확인’처럼 방식과 확인 시점을 표시한다. 일정 작성·수정 → 출발 알림을 펼치면 ‘출발 5분 전에 지도 확인 알림을 보내요.’를 한 번 보여 준다. 빠른 일정 → 미리보기에는 선택한 방식만, 출발 알림 편집에는 같은 안내를 표시한다. 10분·30분·1시간 교통 확인 선택지는 제거했다.
- 알림 제목은 ‘출발 5분 전이에요’, 본문은 ‘지도 앱에서 가는 길을 확인해 보세요.’다. 이 알림에는 출발 완료나 미루기 동작을 붙이지 않는다. 탭하면 이동수단별로 저장한 지도 앱 또는 지도 선택창으로 연결한다. 출발을 직접 기록하기 전까지 출발 알림이 유지된다.
- 푸시·출발 알람 모두 지도 확인은 일반 푸시로 전달한다. 앱 동기화는 새 출발 단독 예약과 기존 네 건 전체를 검증한 뒤 M0만 기기에 예약한다. 이전 M15·M10·M5를 취소하도록 식별자는 유지한다. 앱 업데이트 후 동기화가 필요하다.
- Oh My Design(omd:apply)과 DESIGN.md로 기존 이동 카드의 정보 위계를 유지했다. UI UX Pro Max와 Impeccable로 시간 선택지, 선행 시간과 출발 액션의 중복을 줄였다. Lucian UX/UI의 알림 상태와 Libraries.dev의 짧은 전환 지침을 검토해 기존 시스템 알림과 동작 줄이기를 지원하는 전환을 유지했다. 새 효과나 컴포넌트는 추가하지 않았다.
- omd:designer-review와 omd:final-qa에서 `plainScheduleDetailPresentation.ts` 61–64행, `NotificationSettingsCard.tsx` 291–295행, `QuickScheduleEditStep.tsx` 281–299행을 점검했다. 안내는 13pt, 줄 높이 18pt다. 카드 배경과 안내 글자 대비는 라이트 5.07 대 1, 다크 5.22 대 1이다. 빠른 일정의 알림 켜기, 방식 선택, 소리 설정과 상세에서 경로와 메모가 가려지지 않았다. 라디오의 접근성 이름과 선택 상태를 유지했다. 새 이미지, 외부 링크, 번역이나 런타임 의존성은 없다.
- iOS 27 ‘NoLate 지도 앱 연결 검증’ 시뮬레이터에 개발용 별도 앱을 설치해 실제 상세와 빠른 일정 편집 컴포넌트에 예시 일정 데이터를 전달했다. `qaView=detail`은 일정 상세 → 내 이동 카드이고 `qaView=quick`은 빠른 일정 → 미리보기 → 출발 알림 편집이다. `qaStage=transit`은 대중교통·푸시, `qaStage=car`는 자차·출발 알람이다. [대중교통 상세](qa/2026-12-07-map-check/detail-light.png) · [자차 상세](qa/2026-12-07-map-check/detail-dark.png) · [푸시 선택](qa/2026-12-07-map-check/quick-light.png) · [알람 선택](qa/2026-12-07-map-check/quick-dark.png)
- 화면 검증 후 별도 앱을 제거했다. 실제 기기에서의 원격 수신이나 외부 지도 앱 실행은 이번 캡처에 포함되지 않는다. Figma 변경은 없다.

## 12월 7일 대중교통 공급자 정리

- 앱과 서버의 개인정보처리방침 6절에서 더 이상 연결하지 않는 ODsay를 뺐다. 이전 경로의 시간표를 다시 요청하던 코드와 대기 문구를 제거했다. 저장 중 중복 탭 방지와 이전에 저장한 시각의 표시를 유지한다. 내부 점검용 버스 화면에는 저장된 노선·정류장 정보의 확인 여부만 표시한다.
- 확인 경로는 로그인 → 개인정보처리방침 → 목차 → 6. 개인정보의 제3자 제공 및 외부 서비스 이용이다. iOS 시뮬레이터 ‘NoLate 독립 길안내 1204’에 별도 앱을 설치해 오프라인 문서의 [밝은 화면](qa/2026-12-07-tmap-only/privacy-light.png)과 [어두운 화면](qa/2026-12-07-tmap-only/privacy-dark.png)을 확인했다. 검증용 화면에서 인증·탐색을 생략하고 6절을 자동으로 열었다. 서버 응답과 실제 로그인 경로는 캡처 범위에 포함되지 않는다. 확인 뒤 별도 앱을 제거하고 테마를 복원했다. 기존 구현의 문구와 연결 상태를 바꿨으며 Figma는 수정하지 않았다.
- Oh My Design(omd:apply)과 DESIGN.md의 정보 위계를 유지했다. UI UX Pro Max와 Impeccable로 출처가 보이는 곳과 내부용 문구를 검토했다. Lucian UX/UI와 Libraries.dev를 참고해 더 이상 요청하지 않는 상태의 대기 표시만 없앴다. 새 전환이나 시각 효과를 추가하지 않았다.
- omd:designer-review와 omd:final-qa에서 `src/api/legal.ts` 179–185행과 `LegalAgreementDocumentScreen.tsx` 149–167행, 353–380행, 451–457행을 대조했다. 제목 16pt와 본문 15pt, 줄 높이 23pt, 펼침 버튼 최소 높이 44pt 및 접근성 상태를 유지한다. 두 테마의 본문은 흰색과 검정으로 대비가 21 대 1이다. 한글 문단이 가리지 않고 줄바꿈되며 새 번역, 링크, 이미지, 폰트나 런타임 의존성은 없다. 오프라인 문서와 저장·오류 상태는 테스트로 보완했다.

## 12월 7일 출발시각 문구와 교통 조회

달력과 이동 카드, 수정 화면에 ‘예상 출발’을 표시한다. 조회 단계나 계산 방식에 관한 문구는 넣지 않는다. 실제 출발을 기록하면 이동 카드는 ‘출발 완료’와 기록한 시각을 보여 준다. 서버가 보낸 출발시각은 분 단위로 반올림한 이동시간으로 다시 계산하지 않는다. 공유 일정은 내 이동 계획의 시각을 사용한다.

- 앱 확인 경로는 달력 → 일정 상세 → 이동 카드, 일정 상세 → 연필 → 출발 알림이다. 기존 네이티브 화면을 수정했고 Figma는 변경하지 않았다.
- iOS 시뮬레이터 ‘NoLate 독립 길안내 1204’에 별도 검증용 앱을 설치했다. `qaView=detail`은 `PlainScheduleDetailView`, `qaView=form`은 `NotificationSettingsCard`를 직접 렌더링했다. `qaStage=car`와 `qaStage=transit`에 12월 14일 오후 2시 약속, 도착 여유 10분, 모의 이동시간 40분을 넣었다. 자차 오후 1시 10분 17초와 대중교통 오후 1시 10분이 두 화면 모두 오후 1시 10분으로 표시됐다. 상단 내비게이션, 서버 연결과 알림 수신은 캡처에 포함하지 않았다. 촬영 뒤 검증용 앱을 제거하고 원래 설치 앱과 테마를 유지했다.
- 밝은 화면의 [자차 상세](qa/2026-12-07-departure-estimates/detail-car.png)와 [자차 수정 카드](qa/2026-12-07-departure-estimates/form-car.png), 어두운 화면의 [대중교통 상세](qa/2026-12-07-departure-estimates/detail-transit.png)와 [대중교통 수정 카드](qa/2026-12-07-departure-estimates/form-transit.png)를 비교했다.
- Oh My Design(omd:apply)과 DESIGN.md에 따라 기존 카드와 출발시각의 위계를 유지했다. Impeccable로 반복 설명을 덜고 UI UX Pro Max에 따라 색에 의존하지 않는 제목을 사용했다. Lucian UX/UI의 상태 표시와 Libraries.dev의 피드백 방식을 검토해 별도 배지나 모션 없이 출발 기록 유무만 구분했다.
- omd:designer-review에서 수정 화면 다크 모드의 보조 글자 대비가 4.27 대 1인 점을 확인해 출발시각 주변 설명과 이동시간을 13pt로 맞추고 어두운 배경에서 기본 글자색을 사용했다. 상세 카드의 한글 줄바꿈과 길찾기 버튼 48pt를 유지했다. 보조 글자는 14pt보다 작아 실기기에서 접근성 글자 크기 확인이 남아 있다.
- omd:final-qa로 구조와 위계는 `DepartureMapCard.tsx` 30–52행, 문구와 상태는 `departureAlarmInputs.ts` 4행, `NotificationSettingsCard.tsx` 233·290행을 확인했다. 기존 한국어 화면이며 새 번역이나 외부 링크는 없다. 글자 대비는 상세에서 밝은 화면 5.07 대 1, 어두운 화면 5.22 대 1이고 수정 요약은 각 4.74 대 1 이상이다. 새 원격 폰트나 런타임 이미지가 없고 캡처는 각각 200KB 미만이다. 관련 Jest 253건과 TypeScript 검사를 통과했다. ESLint 오류는 없고 기존 테스트의 변수 이름 중복 경고가 2건 남아 있다.

## 12월 6일 A안 적용과 길찾기 이정표

- [Figma에서 이정표와 접힌 지도 비교](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=66-183) · [비교 이미지](qa/2026-12-06-departure-confirmation/sign-map.png). A안의 화살표가 비행기로 보인다는 의견을 반영해 방향을 안내하는 이정표(`trail-sign-outline`)를 골랐다. ‘길찾기’를 누르면 기존 지도 선택창이 열린다. 공유 일정에는 사람 두 명(`people-outline`)과 ‘참여자에게 출발 알리기’를 표시한다. 개인 일정은 ‘출발했어요’를 유지한다.
- iOS ‘NoLate 지도 앱 연결 검증’ 설치 앱의 `nolate://internal/schedule-ui-preview?view=route-detail&transport=car` → 길찾기 → 참여자에게 출발 알리기에서 [일정 상세](qa/2026-12-06-departure-confirmation/a-detail.png), [선택창](qa/2026-12-06-departure-confirmation/a-chooser.png), [완료 시각](qa/2026-12-06-departure-confirmation/a-complete.png)을 확인했다. 같은 주소에서 `transport=transit`으로 진입해 [다크 모드 상세](qa/2026-12-06-departure-confirmation/a-transit-dark.png), [지도 선택](qa/2026-12-06-departure-confirmation/a-transit-chooser.png), [큰 글자](qa/2026-12-06-departure-confirmation/a-large.png)를 확인했다. 미리보기에서 실제 참여자에게 푸시를 보내지 않았다.
- Oh My Design과 DESIGN.md의 Ionicons outline과 기존 위계를 유지했다. Impeccable로 출발 알림 수신자를 명시하고 UI UX Pro Max로 접근성 이름과 48·52pt 터치 높이를 점검했다. Lucian UX/UI와 Libraries.dev를 참고해 처리 중 중복 탭 방지와 동작 줄이기를 유지했다. designer-review와 final-qa에서 `DepartureMapCard.tsx` 49–56행, `DepartureButton.tsx` 17–28행의 문구와 아이콘을 검토했다. 기본 버튼 글자 대비는 밝은 테마 5.66:1, 어두운 테마 7.37:1이다. 관련 34개 테스트 모음의 383개 테스트와 타입 검사를 통과했다.

## 12월 6일 길찾기와 출발 공유 문구 비교

- [편집 가능한 Figma 비교안](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=65-120)과 [세 가지 화면](qa/2026-12-06-departure-confirmation/figma-action-comparison.png)에 현재 문구와 두 후보를 놓았다. A안은 방향 화살표와 ‘길찾기’, 사람 둘과 ‘참여자에게 출발 알리기’를 묶었다. B안은 접힌 지도와 ‘지도 앱 선택’, 말풍선과 ‘출발 소식 보내기’를 묶었다. A안은 출발 소식을 받는 사람을 버튼에서 바로 확인할 수 있다.
- Oh My Design과 DESIGN.md에 맞춰 기존 카드와 선택창의 배치를 유지했다. Impeccable로 지도 선택과 알림 전송의 뜻을 구분했다. UI UX Pro Max로 48·52pt 버튼 높이를 확인했다. Lucian UX/UI와 Libraries.dev의 상태 전환 지침을 참고해 기존 처리 중 표시와 완료 시각을 유지하고 새 모션은 제안하지 않았다. designer-review와 final-qa에서 A안(65:181), B안(65:244)의 벡터 아이콘, 한 줄 문구, 글자 대비 5.66:1을 검토했다.
- 기존 iOS 캡처 경로는 `nolate://internal/schedule-ui-preview?view=route-detail&transport=car` → 지도 앱 열기다. 이번 비교는 Figma에서만 진행했다. 기존 Figma 화면과 같은 Noto Sans KR을 썼으며 앱 코드와 개인 일정 문구는 그대로다.

## 12월 6일 지도 앱 선택창에서 출발 알리기

- 이동 카드에 [두 버튼을 나란히 놓은 화면](qa/2026-12-06-departure-confirmation/previous-chooser.png)과 [지도 앱 열기만 남긴 화면](qa/2026-12-06-departure-confirmation/shared-before-depart.png)을 비교했다. 지도 앱 선택창 아래에 공유 일정은 ‘출발 알리기’, 개인 일정은 ‘출발했어요’를 둔다. 내 경로가 없어 선택창을 열 수 없는 공유 일정에서는 상세에서 출발을 알릴 수 있다.
- 지도 앱을 열거나 선택창을 닫아도 출발이 기록되지 않는다. 알림을 눌러 저장해 둔 지도 앱을 바로 열 때도 같다. 직접 출발을 기록하면 선택창에 완료 시각이 표시되고 지도 앱을 고를 수 있다.
- iOS ‘NoLate 지도 앱 연결 검증’에서 `nolate://internal/schedule-ui-preview?view=route-detail&transport=car` → 지도 앱 열기 → 출발 알리기 → 닫기 → 참여자 3명으로 확인했다. [공유 일정의 선택창](qa/2026-12-06-departure-confirmation/shared-chooser.png) · [출발 완료](qa/2026-12-06-departure-confirmation/shared-complete.png) · [참여자별 상태](qa/2026-12-06-departure-confirmation/shared-after-depart.png). 공유 화면은 미리보기이며 다른 사람의 기기로 푸시를 보내지 않았다.
- 같은 시뮬레이터에 설치된 앱에서 격리 서버의 `nolate://schedule/9`와 `nolate://schedule/10` → 지도 앱 열기 → 출발했어요로 확인했다. 자차 출발 전 두 일정에 각각 4건이 예약돼 있었다. 자차 출발 후에는 자차 0건, 대중교통 4건이었고 대중교통 출발 후에는 두 일정 모두 0건이었다. 자차 일정을 다시 열어도 오후 9:04가 유지됐다. 검증용 두 일정은 삭제했다. [자차 선택창](qa/2026-12-06-departure-confirmation/car-before-depart.png) · [다시 연 상세](qa/2026-12-06-departure-confirmation/car-after-depart.png) · [대중교통 다크 모드](qa/2026-12-06-departure-confirmation/transit-before-depart.png) · [큰 글자](qa/2026-12-06-departure-confirmation/transit-large.png) · [대중교통 출발 완료](qa/2026-12-06-departure-confirmation/transit-after-depart.png)
- Oh My Design과 DESIGN.md의 기존 지도 버튼 색과 정보 순서를 유지했다. Impeccable로 공유 여부에 맞게 동사를 구분하고 UI UX Pro Max로 터치 높이 52pt를 확보했다. Lucian UX/UI #438의 처리 중 중복 입력 방지와 Libraries.dev의 동작 줄이기 지침을 적용했다. designer-review와 final-qa에서 `DepartureButton.tsx` 16–36행의 처리·재시도와 `ExternalMapChooser.tsx` 90–148행의 닫기, 지도 선택, 완료 상태를 점검했다. 완료 아이콘의 글리프가 별도 항목으로 읽히지 않도록 시각과 상태를 하나로 묶었다. 버튼 글자 대비는 라이트 5.66:1, 다크 7.37:1이다.

## 12월 5일 자차 일정의 추천 출발시각

- 동작역 → 신림역 자차 일정의 약속은 오전 2:00, 도착 여유는 10분이다. 격리 서버의 모의 TMAP 응답이 28분에서 38분으로 바뀌면서 추천 출발이 오전 1:22에서 1:12로 앞당겨졌다. 이후 응답이 만료돼도 알림은 1:12를 유지했다. 상세는 이 값을 표시했지만 수정 화면은 최초 저장 시각 1:22와 28분을 표시했다. [수정 전 상세](qa/2026-12-05-car-departure/detail-before.png) · [수정 전 편집](qa/2026-12-05-car-departure/edit-before.png)
- 네이티브 FE에서 두 화면이 같은 출발 상태 응답으로 추천 시각을 결정한다. 출발시각만 유효한 경우에는 해당 시각을 표시한다. 편집 화면은 이때 종전 소요시간과 그 값으로 계산한 도착 예정시각을 숨긴다. [수정 후 상세](qa/2026-12-05-car-departure/detail-after.png) · [수정 후 편집](qa/2026-12-05-car-departure/edit-after.png)
- iOS ‘NoLate 지도 앱 연결 검증’ 설치 앱에서 `nolate://schedule/2` → 일정 수정 → 닫기, 달력 → `nolate://schedule/2?mode=edit`로 확인했다. 모두 오전 1:12였다. 시작 날짜만 12월 6일로 바꾸면 기존 추천이 사라지고, 저장하지 않고 나가면 12월 5일의 추천이 다시 보였다. 검증 중 외부 교통사 추가 호출은 없었다. 38분은 재조회 상황을 재현한 모의 주행시간이다.
- Oh My Design과 DESIGN.md의 시각 우선순위를 유지하고, Impeccable로 오래된 보조 문구를 덜어냈다. UI UX Pro Max와 Lucian UX/UI로 편집·취소 상태를, Libraries.dev로 기존 화면 전환을 점검했다. designer-review와 final-qa에서 시뮬레이터 캡처와 접근성 트리의 출발시각, 이동수단, 알림 조작부를 함께 확인했다.

## 12월 5일 일정 상세의 참여자와 이동 카드

- 참여자는 일시와 별도 약속 장소 아래에 둔다. 명단과 이동 계획을 회원별로 합쳐 센 인원수를 표시하고, 행을 누르면 명단이 열린다. 한 명인 일정에는 참여자 행이 없다. 참여자를 기본 정보에 둔 안과 카드 안에 둔 안을 비교해 기본 정보 배치를 채택했다. [편집 가능한 Figma 비교안](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=61-57)
- 내 이동 카드에 추천 출발시각, 출발지·도착지, 알림 방식과 교통 확인 시작 시점, ‘지도 앱 열기’를 모았다. 경로와 겹치는 장소는 한 번만 표시하고 별도로 입력한 장소는 기본 정보에 표시한다. 메모는 카드 바로 아래에서 읽는다. 경로 없는 일정은 켜진 알림을 기본 정보에서 확인한다.
- iOS ‘NoLate 지도 앱 연결 검증’에서 달력 → 신림역 약속(`nolate://schedule/4`)과 출발 알림 검증 자동차(`nolate://schedule/2`) → 지도 앱 열기를 확인했다. 대중교통 선택창을 띄운 채 자차 일정으로 이동하면 이전 선택창이 닫히고, 자차 카드에서는 티맵을 포함한 네 개의 앱이 보인다. 공유 일정은 개발용 상세(`nolate://internal/schedule-ui-preview?view=route-detail&transport=car`)에서 3명의 이름과 출발 상태, 접기와 펼치기를 확인했다. [이전 상세](qa/2026-12-05-detail-participants/before-expanded.png) · [접힌 명단](qa/2026-12-05-detail-participants/collapsed.png) · [펼친 명단](qa/2026-12-05-detail-participants/expanded.png) · [대중교통](qa/2026-12-05-detail-participants/personal-transit.png) · [자차](qa/2026-12-05-detail-participants/personal-car.png)
- Oh My Design과 DESIGN.md로 일정과 개인 이동 정보를 묶었다. Impeccable의 정보 위계를 적용해 장소와 알림 중복을 없앴다. UI UX Pro Max와 Lucian UX/UI로 참여자를 펼치는 행의 터치 영역과 접근성 상태를 검토하고 Libraries.dev로 동작 줄이기에서의 전환을 점검했다. designer-review와 final-qa에서 Ionicons 선 두께, 글자 확대와 다크 모드, 메모 위치와 읽기 순서를 확인했다. 타입 검사와 관련 테스트 80개가 통과했다. [다크 모드에서 큰 글자로 본 이동 카드](qa/2026-12-05-detail-participants/large-dark.png)
- 이동 카드의 알림 줄은 읽기 전용이다. 자차 상세 오른쪽 위 연필 → 일정 수정 → 출발 알림에서 스위치, 푸시 알림·출발 알람 선택과 소리 및 진동을 확인했다. 값을 저장하지 않았다. 같은 검증 일정에서 상세의 추천 출발은 오전 1:12, 수정 화면의 권장 출발 시각은 오전 1:22로 표시되어 10분 차이를 기록했다. [수정 첫 화면](qa/2026-12-05-detail-participants/edit-first.png) · [출발 알림 설정](qa/2026-12-05-detail-participants/edit-alert.png)

## 12월 5일 지도 버튼 아래 일정 메모

- 대중교통과 자동차 일정 상세에서 ‘지도 앱 열기’ 바로 아래, 참여자 이동 계획 위에 메모를 둔다. 수정 권한이 있고 메모가 비어 있으면 같은 자리에 ‘메모 추가’가 보인다. 누르면 기존 일정 수정 화면이 메모 입력칸으로 스크롤하고 키보드가 열린다.
- iOS 시뮬레이터 ‘NoLate 지도 앱 연결 검증’에서 달력 → 출발 알림 검증 자동차(`nolate://schedule/2`) → 메모 추가를 눌러 확인했다. 신림역 약속(`nolate://schedule/4`)에서도 버튼 순서를 확인했다. 메모가 있는 경우는 개발용 자차 상세(`nolate://internal/schedule-ui-preview?view=route-detail&transport=car`)에서 확인했다. [빈 메모](qa/2026-12-05-detail-map/memo-empty-detail.png) · [본문과 참여자 목록](qa/2026-12-05-detail-map/memo-filled-detail.png) · [입력 화면](qa/2026-12-05-detail-map/memo-focused.png)
- Oh My Design과 DESIGN.md로 본문 순서를 정하고, Impeccable과 Lucian UX/UI로 빈 상태의 동작을 ‘메모 추가’ 하나로 줄였다. UI UX Pro Max로 48pt 터치 영역을 확인하고 Libraries.dev의 동작 줄이기 지침을 적용해 자동 스크롤에 애니메이션을 넣지 않았다. designer-review와 final-qa에서 빈 상태, 본문, 키보드가 열린 화면을 검토했다. 키보드가 입력칸 하단을 가리던 문제를 수정한 뒤 다시 캡처했다.
- 네이티브 FE 타입 검사와 상세 레이아웃·표시·편집 관련 테스트 65개가 통과했다. Figma는 수정 요청과 후속 조회에서 내부 오류를 반환해 채택안의 반영 여부를 확인하지 못했다.

## 12월 5일 일정 상세의 추천 출발과 지도 버튼

- 일정 상세에서 ‘이동 정보’ 행을 추천 출발시각과 지도 버튼으로 구성했다. 시각은 크게, 이동수단은 오른쪽에 표시하고, 아래의 ‘지도 앱 열기’ 행 전체를 누를 수 있다. 새로 확인한 시각과 맞는 소요시간이 있을 때에만 이동수단 옆에 표시한다. 격리 서버의 자차 일정에서 저장 당시 28분이 재조회 후 추천 시각과 붙어 보이지 않는지 확인했다. [대중교통 상세](qa/2026-12-05-detail-map/transit.png) · [자차 상세](qa/2026-12-05-detail-map/car.png)
- Figma에서 가로형과 세로형을 비교해 긴 글자에도 버튼의 터치 영역을 확보하는 세로형을 채택했다. 기존 일정 상세 Figma 원본과 로컬 SVG에서도 상단 ‘공유’ 글자를 Ionicons의 공유 아이콘으로 교체하고 DESIGN.md에 반영했다. [편집 가능한 비교안](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=56-63)
- iOS ‘NoLate 지도 앱 연결 검증’ 설치 앱에서 달력 → 신림역 약속 또는 출발 알림 검증 자동차 → 지도 앱 열기로 진입했다. 상세 주소는 `nolate://schedule/4`와 `nolate://schedule/2`다. 상단 ‘일정 공유’ 버튼은 44pt이고 탭하면 ‘직접 공유’와 ‘링크 초대’가 열린다. 채팅에서 사용하던 지도 선택 이미지도 이번 캡처로 교체했다. 과거 알림 탭 검증 원본은 해당 날짜의 기록에서 볼 수 있다. [자차 지도 선택](qa/2026-12-05-detail-map/car-chooser.png) · [대중교통 지도 선택](qa/2026-12-05-detail-map/transit-chooser.png)
- Oh My Design과 DESIGN.md로 색과 아이콘을 맞추고 Impeccable로 시각의 읽기 순서를 정했다. UI UX Pro Max와 Lucian UX/UI로 행 전체의 터치와 글자 확대를 검토했다. Libraries.dev의 동작 줄이기 지침에 따라 눌림 피드백은 배경색으로 표현했다. designer-review와 final-qa에서 48pt 이상 버튼, 이동수단 줄바꿈, 버튼 텍스트 대비, 상단 공유·편집 접근성 이름, 지도 선택 연결을 확인했다. [다크](qa/2026-12-05-detail-map/dark.png) · [큰 글자](qa/2026-12-05-detail-map/large-text.png)

## 12월 5일 출발 알림 설정 문구

- 캘린더 → ＋ → 직접 입력 → 출발지·도착지 추가에서 동작역과 신림역을 선택했다. 새 일정에서 이동 정보 반영 안내, 출발시각 저장 안내, 교통 변동 안내를 덜어냈다. 알림이 꺼져 있으면 스위치만 보인다. 켜면 확인 시작 시점과 두 가지 알림 방식이 보인다. 현재 값에 변화가 있는 경우에만 ‘추천 설정 적용’을 제공한다. [변경 전](qa/2026-12-05-route-walkthrough/07-save.png) · [꺼짐](qa/2026-12-05-departure-settings/off.png) · [켜짐](qa/2026-12-05-departure-settings/on.png)
- 일정 편집에서 알림에 쓰는 출발시각을 다시 계산해 도착 여유 10분을 잃던 문제를 수정했다. ‘신림역 약속’ 편집 화면에서 저장된 오전 8시 40분 출발과 9시 20분 도착 예정을 확인했다. 이동 조건을 바꿔 기존 결과가 맞지 않으면 저장 전까지 이전 추천을 숨긴다. [저장된 일정 편집](qa/2026-12-05-departure-settings/edit.png)
- 빠른 일정의 두 알림 방식에서 이름 아래 반복되던 설명과 알림을 끈 상태의 안내를 뺐다. 스크린리더에서 각 방식의 차이와 선택 상태를 확인할 수 있도록 접근성 힌트와 라디오 상태를 유지했다. 설치 앱에서 편집은 `nolate://schedule/4?mode=edit`, 빠른 일정은 개발용 `nolate://internal/schedule-ui-preview?view=quick&field=notification`으로 열었다. [빠른 일정 알림](qa/2026-12-05-departure-settings/quick.png)
- DESIGN.md와 Oh My Design의 기존 폼 위계에 맞춰 스위치와 선택 행을 유지했다. Impeccable의 clarify·distill로 중복 문장을 제거했다. UI UX Pro Max와 Lucian UX/UI의 토글 상태를 참고해 누르기 쉬운 행 높이와 접근성 상태를 확인했다. Libraries.dev의 동작 줄이기 원칙에 따라 이 문구 변경에는 애니메이션을 추가하지 않았다. designer-review·final-qa에서 설치 앱의 꺼짐·켜짐·편집·빠른 일정을 대조하고, 권한 오류 복구와 알람 방식 전환은 기존 컴포넌트 테스트로 확인했다.

## 12월 5일 출발 알림 설정과 지도 앱 선택

- 일정 추가·수정의 ‘출발지·도착지 추가’에서 장소 두 곳과 ‘대중교통’ 또는 ‘자동차’를 고른다. 약속 시각과 도착 여유시간은 기존 일정 및 프로필 설정을 사용한다.
- 일정 상세는 추천 출발시각과 ‘지도 앱 열기’를 표시한다. 이동수단에 맞춰 대중교통은 네이버지도·카카오맵·구글 지도, 자동차는 티맵까지 제공한다. 지도 앱을 기억하는 선택은 이동수단별로 저장한다.
- Oh My Design과 DESIGN.md로 기존 캘린더·일정 폼의 위계를 유지했다. UI UX Pro Max·Lucian UX/UI로 이동수단의 선택 상태와 접근성 레이블을 점검했다. Impeccable로 장소 행의 반복 문구를 줄였고 Libraries.dev로 전환과 동작 줄이기 설정을 검토했다. Oh My Design의 designer-review·final-qa로 실제 설정·상세·선택 화면을 검토했다. [편집 가능한 Figma 비교안](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=52-57)
- iOS 시뮬레이터 ‘NoLate 지도 앱 연결 검증’에서 일정 장소 편집기를 열고 검색을 닫은 뒤 이동수단을 각각 선택했다. 설정 캡처의 진입 경로는 개발용 `nolate://internal/schedule-ui-preview?view=route`이다. [대중교통](qa/2026-12-04-departure-alert-only/transit.png) · [자동차](qa/2026-12-04-departure-alert-only/car.png)
- 격리 BE에 저장한 두 일정은 달력에서 일정 상세(`nolate://schedule/1`, `nolate://schedule/2`)를 열어 확인했다. [대중교통 상세](qa/2026-12-04-departure-alert-only/detail-1.png) · [자동차 상세](qa/2026-12-04-departure-alert-only/detail-2.png) · [지도 앱 선택 화면](qa/2026-12-04-departure-alert-only/map-chooser.png)
- 일정 상세 상단의 ‘공유’ 글자를 없애고 공유 아이콘을 편집 아이콘과 같은 크기의 버튼에 배치했다. 위 디자인 검토에서 버튼의 터치 영역과 접근성 이름을 함께 확인했다. 설치 앱에서 자동차 일정 상세(`nolate://schedule/2`)를 열어 ‘일정 공유’ 버튼의 44×44pt 영역을 확인했고, 탭하면 ‘직접 공유’와 ‘링크 초대’가 열렸다. [수정한 상단 버튼](qa/2026-12-04-departure-alert-only/detail-2.png)
- 대중교통 일정 편집(`nolate://schedule/1?mode=edit`)에서 저장한 출발지·도착지와 출발 알림 스위치를 확인했다. [등록한 일정 편집](qa/2026-12-04-departure-alert-only/registered-alarm-edit.png)
- 시뮬레이터 알림 센터에서 각 일정의 출발 알림을 눌러 지도 목록으로 이동했다. 자동차 알림에서는 네이버지도를 기억한 뒤 다음 알림으로 선택 화면을 건너뛰고 검증용 수신 앱에 같은 장소가 전달되는 것도 확인했다. 다음은 알림을 누른 당시에 찍은 원본이다. [대중교통 알림 탭](qa/2026-12-04-departure-alert-only/notification-1-at-test.png) · [자동차 알림 탭](qa/2026-12-04-departure-alert-only/notification-2-at-test.png) · [상태·기기 예약·지도 링크 기록](qa/2026-12-04-departure-alert-only/verification.json)

## 12월 4일 프로필의 앱 설정 목록

프로필을 열면 사용자 이름 아래에서 도착 여유시간, 내 장소, 화면 테마를 바로 찾을 수 있다. 도착 여유시간과 화면 테마는 각 행 오른쪽에 현재 값을 표시한다. 행을 누르면 그 자리에서 선택지가 펼쳐지고, 값을 고르면 저장 후 다시 접힌다. 세 가지 선택지를 살펴보면서도 프로필의 맥락을 유지할 수 있어 이 배치를 앱에 적용했다. 개인정보처리방침·이용약관·철도 선로 데이터 출처는 ‘이용 안내’로 모았다. Figma에는 실제 변경 전 캡처, 접힌 목록, 펼친 목록, 하단 시트 대안을 함께 두었다. 설정 행·문구·선택 표시를 편집할 수 있다. Figma 편집 레이어는 커넥터에서 사용 가능한 Noto Sans KR로 제작했고 설치 앱은 iOS 시스템 글꼴을 사용한다. [Figma 비교 시안](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=47-2)

Oh My Design과 DESIGN.md의 기존 프로필 서체·색상에 맞추고 Impeccable의 레이아웃 지침으로 자주 쓰는 항목을 앞에 모았다. UI UX Pro Max의 터치 영역과 Lucian UX/UI의 펼침 상태를 검토해 행 전체를 누를 수 있게 하고 한 번에 한 설정만 펼친다. Libraries.dev의 짧은 동작 지침을 적용해 선택 직후 현재 값과 체크 표시로 응답한다. omd:designer-review와 omd:final-qa에서 행·선택지 높이(52pt·48pt), 선택 상태의 색과 체크 표시, 실제 글자 확대를 확인했다. 확대 도중 일부 제목과 값이 잘리는 현상을 수정해 설정이 열린 상태에서 글자 크기를 바꿔도 다시 측정된다. [설정 행과 선택 상태](../src/modules/profile/ProfileAppSettings.tsx)

별도 iPhone 17 Pro 시뮬레이터(iOS 27) 설치 앱에서 프로필(`nolate://profile`) → 앱 설정 → 도착 여유시간 → 5분 전 → 내 장소 → 프로필로 돌아가는 경로로 저장된 값을 확인했다. 테마를 다크로 전환하고 다시 시스템으로 돌렸고, 도착 여유시간도 기본 10분으로 복원했다. 라이트·다크와 iOS 큰 글씨(`accessibility-medium`)를 확인했다. 이번 검증에는 교통 조회가 필요하지 않았다. [처음 열었을 때](qa/2026-12-04-profile-settings/collapsed.png) · [펼친 설정](qa/2026-12-04-profile-settings/expanded.png) · [다크 모드](qa/2026-12-04-profile-settings/dark.png) · [큰 글씨](qa/2026-12-04-profile-settings/large-final.png)

## 12월 4일 도착 여유시간을 프로필로 이동

새 자차·대중교통 일정은 기본으로 약속 10분 전에 도착할 경로를 찾는다. 경로 선택 화면의 질문을 없애고 프로필의 ‘앱 설정 → 도착 여유시간’에서 ‘약속 시간’, ‘5분 전’, ‘10분 전’ 중 하나를 고르도록 했다. 선택은 기기의 로그인 계정별로 저장하며 새 일정에 적용한다. 예를 들어 오전 9시 약속은 달력에 9시로 남고, 5분을 선택하면 8시 55분 도착을 목표로 경로를 찾는다.

기존 네이티브 프로필과 길찾기 화면을 수정했다. Oh My Design의 DESIGN.md와 Impeccable을 적용해 반복되는 질문과 보조 설명을 덜었다. UI UX Pro Max와 Lucian UX/UI의 단일 선택 상태를 적용해 라디오 버튼이 선택값을 읽고 각 항목에 최소 44pt 터치 영역을 둔다. Libraries.dev의 피드백 지침에 따라 저장 성공 시 선택 색과 글자 굵기로 결과를 알린다. omd:designer-review와 omd:final-qa에서 프로필의 선택 전·후, 길찾기 진입, 저장 일정의 출발·도착 행을 검토했다.

iPhone 17 Pro 시뮬레이터(iOS 27)의 설치 앱에서 프로필 → 앱 설정(`nolate://profile`)의 기본 10분을 확인하고 5분으로 바꾼 다음 다시 열었다. 경로 선택(`nolate://internal/schedule-ui-preview?view=route` → 장소 검색 닫기)에서 도착 여유시간 질문 없이 경로를 선택할 수 있었다. 저장 일정 상세(`nolate://schedule/3?openRouteDetail=1`, 같은 주소의 일정 4)에서 새 출발시각을 확인했다. [기본값](qa/2026-12-04-arrival-preferences/default.png) · [다크 모드](qa/2026-12-04-arrival-preferences/dark.png) · [설정을 다시 연 화면](qa/2026-12-04-arrival-preferences/five.png) · [경로 선택](qa/2026-12-04-arrival-preferences/route.png) · [자차 상세](qa/2026-12-04-arrival-preferences/car.png) · [대중교통 상세](qa/2026-12-04-arrival-preferences/transit.png) · [서버와 iOS 예약 대조](../../NoLate_BE/e2e/evidence/2026-12-04-arrival-preferences/verification.json)

## 12월 4일 출발 알림을 일상적인 말로 안내

일정 상세에는 ‘11:24 출발 예정’처럼 시각을 먼저 표시한다. 예상 도착이 약속보다 늦으면 ‘14:08 도착 예상 · 약속 13:46’처럼 두 시각을 나란히 쓴다. 날짜를 넘겨 도착하면 도착 날짜도 표시한다. 추천 출발 시각이 7분 지났는데 출발 기록이 없으면 알림 제목은 ‘출발하셨나요?’다. 처음 선택한 경로로 예상했을 때는 ‘등록한 경로’, 열차 시간표를 썼을 때는 ‘운행 시간표’라고 덧붙인다. 빠른 일정의 기존 교통 확인 설정은 ‘출발 몇 분 전에 교통 상황을 확인할까요?’로 바꿨다. 사용자가 약속보다 몇 분 먼저 도착하고 싶은지 고르는 기능은 별도다.

Oh My Design과 DESIGN.md, Impeccable의 문구 지침을 적용해 출발·도착시각과 지각 가능성을 먼저 읽도록 했다. UI UX Pro Max와 Lucian UX/UI로 라디오 선택과 음성 안내를 확인했고, Libraries.dev로 검토한 선택 피드백은 기존 동작을 사용한다. omd:designer-review와 omd:final-qa에서 iPhone 17 Pro 시뮬레이터(iOS 27)의 라이트·다크 알림 설정, 일정 상세의 펼친 시트를 확인했다. 알림 설정은 `nolate://internal/schedule-ui-preview?view=quick&field=notification`, 일정 상세는 `nolate://internal/schedule-ui-preview?view=route-detail&sheet=expanded`로 진입했다. 두 시각을 나란히 표시하는 문구는 대중교통·자차의 일정 상세 테스트와 서버 알림 테스트에서 확인했다. 별도 시뮬레이터에 모의 푸시를 보낸 검증은 전송 시간이 초과되어 바뀐 알림 배너를 확인하지 못했다. [알림 설정](qa/2026-12-04-departure-copy/reminder-light.png) · [다크 모드](qa/2026-12-04-departure-copy/reminder-dark.png) · [일정 상세](qa/2026-12-04-departure-copy/schedule-detail.png)

## 12월 4일 지도 앱 아이콘으로 길안내 선택

일정 상세와 출발 알림에서 여는 네이티브 선택 시트에 출발지·목적지를 표시했다. 일반 글자 크기에서는 앱 아이콘과 이름을 가로로 배치한다. 대중교통은 세 앱, 자차는 네 앱이다. 큰 글씨나 좁은 화면은 세로 목록을 사용한다. 앱을 열 수 없으면 선택지 바로 아래에 안내한다. [네이티브 선택 시트](../src/routeSupport/schedule/ExternalMapChooser.tsx) · [아이콘 출처와 라이선스](../assets/map-apps/attribution.md)

Oh My Design과 DESIGN.md에 따라 기존 불투명 시트와 NoLate 출발 마크를 사용했다. UI UX Pro Max와 Impeccable의 접근성 기준을 적용해 닫기 버튼의 터치 영역을 48pt로 확보하고, 출발지와 목적지를 스크린 리더에서 한 문장으로 읽도록 했다. Lucian UX/UI와 Libraries.dev를 참고해 누른 앱에만 열기 피드백을 주고 시스템의 동작 줄이기 설정을 반영했다. omd:reference-capture로 스토어의 앱 식별 요소를 참고했고, 앱에 포함한 PNG는 map_launcher 배포본에서 가져왔다.

omd:designer-review와 omd:final-qa에서는 별도 iPhone 17 Pro 시뮬레이터(iOS 27)의 대중교통 라이트, 자차 다크, 열기 실패, 큰 글씨 상태를 확인했다. 대중교통은 `nolate://internal/schedule-ui-preview?view=route-detail&sheet=compact`, 자차는 같은 주소에 `&transport=car`를 추가해 일정 상세 → 길안내 앱 선택으로 진입했다. 선택창을 연 채 글자 크기를 바꾼 뒤와 큰 글씨로 다시 열었을 때 모두 제목, 두 역 이름, 네 가지 선택지를 읽을 수 있었다. [대중교통](qa/2026-12-04-map-app-chooser/transit-light.png) · [자차](qa/2026-12-04-map-app-chooser/car-dark.png) · [큰 글씨](qa/2026-12-04-map-app-chooser/large-type.png) · [열기 실패](qa/2026-12-04-map-app-chooser/unavailable.png)

## 12월 4일 출발 알림에서 길안내 앱 선택

일정 상세의 출발 버튼과 출발 알림 본문 탭에서 같은 ‘길안내 앱 선택’ 시트를 연다. 본인의 이동 계획에 저장한 양쪽 좌표를 전달한다. 대중교통에는 네이버지도·카카오맵·구글 지도를, 자차에는 티맵까지 표시한다. 기존 NoLate 안내를 시작할 수 있는 경로는 목록에서도 선택할 수 있다. 지도 선택과 취소는 출발을 기록하지 않는다. 앱을 열지 못하면 같은 목록에서 다시 고른다. 카카오맵은 모바일 웹으로도 연결되며 구글 지도는 앱과 웹이 공유하는 길찾기 링크를 사용한다. [네이버 지도](https://guide.ncloud-docs.com/docs/application-maps-url-scheme-vpc) · [카카오맵](https://apis.map.kakao.com/ios_v2/docs/getting-started/urlscheme/) · [티맵 자동차 앱 연결 사례](https://openapi.sk.com/qnaCommunity/716) · [Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started)

Oh My Design과 DESIGN.md 기준에 따라 기존 출발 버튼 하나를 유지했다. UI UX Pro Max와 Impeccable의 터치·접근성 기준을 적용해 선택 행은 최소 52pt, 닫기는 48pt로 구성했다. Lucian UX/UI와 Libraries.dev의 선택·피드백 기준을 검토해 목록을 누르면 바로 열고, 실패하면 원래 선택지 아래에서 회복 방법을 안내한다. 디자이너 리뷰와 최종 QA에서 기존 경로 상세와 라이트·다크 선택 시트, 취소·실패 후 재선택, 큰 글씨를 위한 스크롤 구조를 검토했다. [선택 화면 구현](../src/routeSupport/schedule/ExternalMapChooser.tsx) · [일정과 알림 진입점](../src/routeSupport/schedule/ScheduleDetailRouteSheet.tsx)

별도 iPhone 17 Pro 시뮬레이터(iOS 27)에서 저장된 개발용 일정의 실제 상세 컴포넌트를 열었다. 대중교통 진입은 `nolate://internal/schedule-ui-preview?view=route-detail&sheet=compact`, 자차는 같은 주소에 `&transport=car`를 추가한 뒤 ‘길안내 앱 선택’을 탭했다. 세 커스텀 스킴은 시뮬레이터의 시험용 수신 앱에서 전달된 URL과 좌표를 읽었다. 구글 지도 HTTPS 링크, 안드로이드 티맵 파라미터, 출발 알림의 1회 소비는 자동 테스트로 확인했다. 네 공급자 앱 내부의 실제 경로 표시와 주행은 실기기 검증 항목이다. [대중교통 선택](qa/2026-12-04-external-map-handoff/transit-light.png) · [자차 선택](qa/2026-12-04-external-map-handoff/car-dark.png) · [앱을 열 수 없을 때](qa/2026-12-04-external-map-handoff/unavailable.png)

## 12월 4일 원격 출발 알림에서 일정 길안내 열기

- 17:55 약속의 출발 배너에서 시작한 같은 길안내로 동작역부터 신림역 주변까지 모의 이동을 진행했다. 사당에서는 열차 입력을 확인하지 못했고, 마지막 도보 후 18:05:57에 신림역 목적지 마커와 ‘목적지에 도착했어요’를 확인했다. [마지막 도보 후 화면](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1755-final-screen.png)
- 보조 iOS의 17:55 약속은 일정 추가 → 동작역·신림역 대중교통 → 저장 → 홈 → ‘18:03 도착 예상 · 8분 지각 예상’ 배너 한 번 탭으로 확인했다. 같은 일정의 지도에 4호선→2호선 경로가 표시되고 위치 안내가 시작됐다. [홈 배너](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1755-home-banner-notification.png) · [한 번 탭 후 길안내](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1755-home-banner-armed.png)
- 같은 17:29 약속에서 신림역 주변 마지막 도보를 모의 입력하고 17:42에 목적지 마커와 ‘목적지에 도착했어요’를 확인했다. 사당 환승 중에는 ‘위치 확인 중’이 표시됐다. [환승 중 화면](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1729-home-banner-tracking-quality.png) · [신림 도착 화면](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1729-final-screen.png)
- 보조 iOS 앱의 17:29 약속은 달력 → 등록한 일정 → 길안내 시작으로 확인했다. 2호선 환승의 공식 역 순서를 대조한 뒤 지도에 동작역 출발 위치와 4호선→2호선 경로가 표시되고, 시트에는 ‘동작에서 4호선 승차 · 승강장으로 이동하세요’가 표시됐다. 이 실행에서는 홈 배너를 탭하는 동작을 확인하지 못했다. [위치 안내 화면](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1729-home-banner-manual-armed.png)
- 보조 iOS 설치 앱의 일정 추가 → 동작역·신림역 대중교통 → 저장 → 홈 → 출발 푸시 본문 탭으로 확인했다. 16:45 약속에서 기존 알림은 정시 도착을 암시하고 일정 상세까지만 열었다. 16:55 약속에서는 ‘지금 출발하세요’ 아래에 등록 경로 기준 도착시각과 8분 지각 예상을 표시했고 한 번 탭으로 그 일정의 길안내 화면이 열렸다. 공식 역 순서를 확인할 수 없었던 이 실행에서는 화면에 ‘다른 경로 찾기’가 표시됐다. [기존 알림](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1645-remote-reminder.png) · [수정 후 배너](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1655-remote-reminder.png) · [연결된 길안내 화면](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1655-guidance-error.png)
- Oh My Design과 DESIGN.md의 지도·다음 행동 우선순위에 따라 알림에서 기존 길안내로 연결했다. UI UX Pro Max와 Impeccable은 알림 본문과 권장 행동의 일치, Lucian UX/UI와 Libraries.dev는 시스템 알림에서 돌아올 때 한 번의 탭에 한 번만 반응하는 동작을 검토하는 데 사용했다. omd:designer-review와 omd:final-qa에서 iOS 홈의 배너, 지도 시트와 복구 행동을 확인했다.

## 12월 4일 대중교통 출발이 이미 임박한 일정의 도착 예상

- 보조 iOS 설치 앱에서 일정 추가 → 동작역·신림역 선택 → ODsay 지하철 경로 선택 → 16:35 약속 저장 → 일정 상세 → 시트 펼치기 → 달력 순서로 확인했다. 등록 직후와 실시간 정보 호출 한도가 발생한 첫 자동 재조회 뒤 모두 16:24 출발과 ‘16:42 도착 예상 · 7분 지각 예상 · 등록 시 경로 추정’을 읽을 수 있다. 열차 시간표나 차량 위치로 확인된 도착에는 해당 문구를 사용하지 않는다. [등록 직후](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1635-registered.png) · [재조회 직후](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1635-rechecked.png) · [달력](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1635-calendar.png)
- Oh My Design과 DESIGN.md의 지도·시트 구조에 맞춰 기존 보조 문장 한 곳에 도착 예상과 계산 근거를 함께 표시했다. UI UX Pro Max와 Impeccable은 출발과 도착 정보의 순서, Lucian UX/UI와 Libraries.dev는 펼침과 재조회 전환을 검토하는 데 사용했다. omd:designer-review와 omd:final-qa에서 접힌 요약·펼친 구간·다음 행동·달력의 추천을 대조했다. 앱 프로필 → 화면 테마 → 다크 → 같은 일정 상세에서도 추정 문장이 한 줄로 보이고 펼친 시트에서 첫 도보와 동작역 승차를 읽을 수 있었다. [라이트 펼침](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1635-expanded.png) · [다크 접힘](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1635-dark-compact.png) · [다크 펼침](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1635-dark-expanded.png)

## 12월 4일 자차 일정의 첫 교통 조회 전 지각 안내

- 보조 iOS 설치 앱에서 미래 일정 등록 → 동작역·신림역 선택 → 자차 경로 저장 → 일정 상세 → 경로 시트 펼치기로 진입했다. 같은 TMAP 저장 응답을 전후 서버 계산에 넣고 두 결과를 저장한 일정에 표시했다. 수정 후 시트에는 권장 출발 13:33, 도착 예상 14:08, 약속 대비 22분과 ‘저장 경로 기준’이 함께 보인다. 실제 교통 재조회가 끝나면 14:04 도착 및 18분 지각으로 바뀐다. [이전 화면](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1346-before.png) · [접힌 시트](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1346-saved.png) · [펼친 시트](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1346-saved-expanded.png) · [실시간 조회 후](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1346-live.png)
- 일반 등록 화면에서 새 14:11 자차 일정을 저장하고 앱의 다크 테마로 확인했다. 접힌 상태의 저장 경로 예상과 펼친 상태의 첫 교통 예상 모두 지각 분 수가 한 줄에 표시됐다. 달력으로 돌아가 갱신된 13:55 출발도 확인했다. [다크 모드 등록 직후](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1411-registered.png) · [다크 모드 재조회 후](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1411-updated.png)
- 라이트 모드에서는 일정 등록 → 14:20 자차 상세(접힘) → 열린 상태의 첫 자동 재조회 → 상세 펼치기 → 이전 화면 → 달력으로 확인했다. 상세에는 저장 경로의 19분 지각에서 최신 교통의 18분 지각으로 바뀌었고 달력에도 14:04 출발이 보였다. [접힌 상세](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1420-updated.png) · [펼친 상세](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1420-expanded.png) · [달력](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1420-calendar.png)
- 대중교통 등록 → 일정 상세 → 경로 시트 펼치기에서 기존 도착 안내 자리에 ‘15:21 도착 예상 · 저장 시간표 기준’을 표시했다. Oh My Design과 DESIGN.md의 지도 중심 구조, UI UX Pro Max와 Impeccable의 정보 위계에 따라 소요·출발 다음에 예상을 한 번만 읽도록 했다. Lucian UX/UI와 Libraries.dev를 참고해 현재 시트의 열림·접힘 동작을 사용했다. 디자이너 리뷰와 최종 QA에서 경로 버튼, 노선별 표시, 출발시각이 두 시트 상태에서 유지되는지 보조 설치 앱으로 확인했다. [접힌 상태](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1522-saved.png) · [펼친 상태](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1522-saved-expanded.png)
- Oh My Design과 DESIGN.md에 따라 출발시각을 가장 크게 유지했다. UI UX Pro Max·Impeccable 검수로 기존 보조 문장과 접근성 요약에 약속 대비 차이와 계산 기준을 넣었다. Lucian UX/UI의 시트 손잡이와 Libraries.dev의 상태 전환 지침을 검토해 같은 위치에서 문장을 갱신했다. omd:designer-review·omd:final-qa로 위 네 화면의 한국어, 줄 잘림과 지도·다음 행동의 위계를 확인했다.


## 공통 원칙

- 캘린더는 LiveNote의 선택 주와 시간순 하루 일정 흐름, Apple Calendar의 월간 일정 제목·간결한 표시·오늘 이동을 참고한다. 권장 출발 시각은 관련 일정 곁에 둔다.
- 길찾기는 지도에서 경로를 보고, 접힌 요약을 펼쳐 승차·환승·하차 순서로 읽는다. 네이버지도 레퍼런스의 정보 위계와 화면 흐름을 참고하고 NoLate의 색상과 구성으로 구현한다.
- 토스처럼 가장 중요한 정보와 다음 행동을 먼저 보여 준다. 같은 정보는 한 번만 표시하고, 부연설명은 결정에 필요한 경우에만 붙인다.
- 길찾기 시트는 불투명하게 유지한다. Liquid Glass는 합의한 캘린더 컨트롤에 적용한다. 기본 아이콘은 Ionicons outline, 편집은 `pencil-outline`, 길찾기 도보는 사용자가 제공한 실루엣, 로딩은 동일한 파란 NoLate 출발 마크를 쓴다.
- 경로 요약바는 접힌 상태에 둔다. 펼친 시트는 구간별 색상 레일·승차 시각·도착 정보·중간 정류장을 표시한다. 진행 안내의 고정 하단 바는 도착 예상과 설정 진입을 담당한다.
- 화면 판단은 실제 사용 경로의 전후 이미지로 남긴다. 테스트 통과와 시각 검토를 따로 기록하고, 실패·미지원·표시하지 않은 상태를 구분한다. 큰 글씨 화면은 이번 디자인 검토 범위에서 제외한다.

## 2026-12-04 · 알림으로 시작한 경로의 시간표

- 지정 앱의 13:35 약속에서 13:06 출발 알림 → 동작 승차 → 사당 하차·환승 순서로 이동했다. 위치만으로 탑승을 확인하기 어려운 동안 다음 행동에 ‘시간표 기준’을 붙였다. 하차 시각을 지난 뒤 ‘13:13 사당 하차’가 ‘13:21 사당 환승’으로 바뀌었고, 펼친 시트의 두 승차 행에는 각각 승·하차 시각이 남았다. [하차 직전](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1335-sadang-alight.png) · [환승 도보 중](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1335-transfer.png)

- 13:12 약속의 저장 경로 상세에서 약속보다 늦게 도착하는 시간표를 재생했다. 도착시각 옆에서 ‘5분 지각 예상’을 읽고 다음에 예측 근거와 탑승 여부를 확인할 수 있다. Oh My Design과 DESIGN.md의 정보 순서, UI UX Pro Max와 Impeccable의 읽기 순서를 적용했다. Lucian UX/UI와 Libraries.dev를 참고해 기존 시트 펼침과 시간표 갱신 동작을 유지했다. 보조 설치 앱의 해당 일정 상세 → 접힌 시트 → 손잡이로 펼친 시트에서 디자이너 리뷰와 최종 QA를 진행했다. 프로필의 라이트·다크 테마에서 각각 시각, 지각 분 수, 시간표 근거가 보였고 원래 라이트 설정으로 복원했다. [접힌 시트](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1312-late-compact.png) · [펼친 시트](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1312-late-expanded.png) · [다크 요약](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1312-late-compact-dark.png) · [다크 상세](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1312-late-expanded-dark.png)

- 지정 시뮬레이터에서 12월 4일 12:54 대중교통 일정의 12:25:30 출발 알림을 눌러 저장 경로를 열고 시트를 펼쳤다. 알림이 갱신된 경로 시작보다 30초 일러, 길안내가 같은 경로의 두 열차 시각을 버리고 도착 예상을 10분 13초 앞당기는 경우를 확인했다. 기존 시계 배지와 시간표 표시를 재사용해 정상적으로 탈 수 있는 편을 유지한다. 같은 응답으로 수정 후 예상 도착 12:53:13을 검증했다. 수정 전 설치 화면에서 사당 환승 중 다음 행동은 ‘위치 확인 중’이었다. 수정된 지정 앱에서 확인한 사당 환승 화면은 위 13:35 약속에 기록했다. [설치 앱과 재생 결과](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1254-earlier-alarm-replay.json)

- 지정 iOS 앱의 달력에서 동작역→신림역 미래 일정을 저장하고, iOS 출발 알림 본문을 한 번 누른 뒤 ‘저장 경로 보기’를 펼쳤다. 11:55 일정의 같은 API 응답을 재생해 두 승차 구간의 표시가 ‘계획 기준’에서 ‘시간표 기준’으로 바뀌는지 확인했다. 12:11 일정의 설치 앱에서도 동작 승차와 사당 환승 시각에 이 기준이 표시됐다. 열차 탑승이 확인되기 전까지 그 상태를 구분한다. [수정 전](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1155-old-schedule-basis.png) · [지정 앱 수정 후](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1211-timetable-guidance.png)
- Oh My Design과 DESIGN.md, UI UX Pro Max, Impeccable을 적용해 시간표 기준을 해당 승차 행의 시각 옆에 배치했다. Lucian UX/UI의 시트 펼침 동작과 Libraries.dev의 상태 피드백을 검토해 기존 손잡이와 고정 하단 안내를 유지했다. 디자이너 리뷰와 최종 QA에서 실제 지도의 경로, 승차 행의 줄바꿈, ‘정보 없음’과 시간표의 동시 표시를 대조했다. 사당역 모의 환승에서 현재 행동이 ‘위치 확인 중’으로 남는 문제는 검증 중이다. [사당역 모의 환승 화면](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1211-at-sadang.png)

동작역→신림역 출발 알림 본문 → 같은 일정의 길안내에서 현재 ODsay 소요 시간이 승차·환승 시각을 지우는 현상을 확인했다. 도보로 첫 열차를 탈 수 있으면 서버가 확인한 시간표를 유지하도록 수정했다. 10:28 출발 때의 예상 도착은 같은 응답 재생에서 10:46:00에서 10:47:43으로 바뀌었다. 수정된 화면의 지정 앱 재확인은 남아 있다. [안내 시작 입력과 표시 전후](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1056-navigation-clock-replay.json)

## 2026-12-04 · 출발 알림 이후 다시 연 지하철 일정

- 보조 iOS 설치 앱에서 월간 달력 → 12월 4일 09:11 일정 → 경로 시트 접기·펼치기로 진입했다. 달력과 두 시트의 출발시각을 실제로 전달된 08:36 알림과 대조했다. 운행 재확인 중에는 등록 당시 08:53 출발과 08:54 승차를 표시하지 않는다. 출발시각은 요약에 한 번, 첫 승차 정보는 해당 승차 행에서 읽는다. [달력](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-0911-calendar.png) · [접힌 시트](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-0911-after-collapsed.png) · [펼친 시트](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-0911-after-expanded.png)
- Oh My Design의 DESIGN.md, UI UX Pro Max, Impeccable을 적용해 기존 시각 배지와 출발 안내의 정보 순서를 유지했다. Lucian UX/UI의 대중교통 경로 선택 패턴과 Libraries.dev의 피드백·모션을 검토했고, 운행 시각 재확인은 기존 상태 문구로 표시했다. 네이티브 경로 계산에는 사당역 환승 통로의 실제 굴곡을 반영했다. [같은 입력의 보행선 비교](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-0911-walking-replay.json)
- 디자이너 리뷰와 최종 QA에서 밝은 테마의 달력, 경로 요약·상세, 길안내 시작 실패 화면을 검토했다. 원래 시각이 남는 현상을 한 차례 추가 수정한 뒤 같은 응답과 설치 앱 화면에서 출발시각 일치를 확인했다. 색상 레일, 지도 조작부, 하단 행동 버튼을 확인했다. 이 일정은 첫 도보가 짧아 길안내 진입이 남아 있어 이동 중 환승 화면 검증은 보류했다. [표시 전후와 고정 응답](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-0911-clock-replay.json) · [시작 실패 화면](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-0911-guidance-result.png)

## 변경 이력

| 범위 | 변경과 이유 | 근거 |
| --- | --- | --- |
| 캘린더 | 월간·일간 구조와 출발 권장 시각을 유지하고, 상단 보기 버튼을 모드 아이콘 하나로 정리했다. 열린 메뉴에 아이콘·보기 이름·체크만 표시한다. 검색과 추가 버튼 옆의 화살표, 메뉴 부연설명과 중첩 배경을 제거했다. | [실제 캘린더 검토](../../output/full-design-audit-20261127/검증표.md), [수정 후 캡처](../../output/calendar-menu-cleanup-20261130/calendar-changes.png) |
| 로딩 | 여러 화면의 로딩 표시를 파란 출발 마크로 통일했다. | [로딩 상태별 검증](../../output/full-design-audit-20261127/검증표.md) |
| 경로 보기 | 지도를 먼저 보여 주고 같은 시트에 상세 구간을 펼친다. 상단 ‘길찾기’ 중복 동작과 불필요한 설명을 정리했다. 열차·시외버스 시간표나 승차권 정보는 관련 경로에만 표시한다. | [요약 시트 수정 근거](../../output/route-summary-20261127/분석과수정.md), [경로 데이터와 표시 근거](../../output/route-truth-20261127/데이터출처와수정.md) |
| 안내 시작·설정 | 지원 경로의 ‘길안내 시작’ 한 번으로 이어지도록 준비 단계와 중복 버튼을 줄였다. 상단 경로 칩은 내용 폭으로 맞추고 설정은 안내 중 햄버거에 배치했다. 시작이 거부된 경로는 짧은 오류와 다른 경로 동작을 제공한다. | [안내 시작 흐름](../../output/route-direct-start-20261130/changes.md), [실제 접힘·상세·설정](../../output/calendar-menu-cleanup-20261130/navigation-changes.png), [거부 화면 전후](../../output/calendar-menu-cleanup-20261130/navigation-error-comparison.png) |
| 도착 정보 | 안내 중 시트를 펼치면 앞으로 탈 버스와 지하철의 승차 행에서 기존 공급자 도착 정보를 조회한다. 검증된 진행 구간을 기준으로 지난 승차 행을 제외한다. 버스는 남은 시간·행선지, 지하철은 남은 시간·도착 시각·행선지를 같은 구조로 배치한다. 급행·저상·막차는 보조 정보로 표시한다. | 11월 30일 첨부 네이버지도 사진 3~6의 승차 행과 도착 목록 |
| 임박 표시 | 공급자 시각으로부터 남은 시간이 120초 이하이면 ‘곧 도착’으로 표시한다. 수치가 제공되면 공급자 문구보다 수치를 우선한다. 수치 없이 임박 상태만 제공된 경우에도 ‘곧 도착’을 사용한다. 도착이 확인된 차량은 ‘도착’으로 구분한다. 유효기간이 끝난 행은 제거하고 임박 상태에만 강조색을 쓴다. | 기존 서울 버스·지하철 유효성 검사와 120초 경계 테스트 |
| 교통 아이콘 | 지도 노선 라벨과 타임라인의 버스·지하철·도보 표식을 outline 계열로 맞췄다. 지도 라벨은 테마에 맞는 불투명 배경과 작은 노선색 테두리를 사용하며 기존 좌표와 줌별 표시 조건을 따른다. | 11월 30일 첨부 네이버지도 사진 1·5·6의 지도 노선 표식과 구간 레일 |

새 제안 비교가 필요한 경우 Figma를 사용한다. 이번 변경은 첨부 레퍼런스를 근거로 기존 컴포넌트를 수정했으며, 시뮬레이터 캡처로 검토한다.

## 2026-11-30 도착 정보 확인

- 독립 iPhone 17 Pro 시뮬레이터의 검토 계정에서 11월 27일 → 남산공원 402번 검토 일정 → 길안내 시작 → 저장 경로 보기로 진입했다. 다음 두 버스의 도착 정보와 저상 표시, 지도 노선 아이콘을 확인했다.
- 같은 계정에 별도 지하철 검토 일정을 만들었다. 오늘 → 봉천 → 낙성대 도착정보 검토 → 길안내 시작 → 저장 경로 보기에서 2호선 도착 시각과 행선지를 확인했다. 라이트 검토 중 실제 응답의 ‘곧 도착’을 캡처했고, 다크 테마에서 최종 설치본의 지도 라벨과 지하철 도착 행을 촬영했다. 출발 확인 이전의 세션까지 조작했고, 테스트 세션은 모두 종료했다.
- 버스와 지하철의 120초 경계는 자동 테스트로 확인했다. 121초의 열차가 재조회 없이 120초에 ‘곧 도착’으로 바뀌는 경우, 탑승 후 지난 정류장의 도착 정보를 숨기는 경우와 오래된 관측을 제거하는 경우를 확인했다. 관련 9개 테스트 모음 100개와 타입 검사를 통과했다.
- 첫 네이티브 Release 빌드를 완료했고, 시각 검토 후의 문구·정렬 미세 조정은 같은 네이티브 실행 파일에 최신 Release JS 번들을 갱신해 다시 설치했다. 설치된 실행 파일과 번들 해시를 대조했다. Figma 파일은 이번에 변경하지 않았다.
- [변경 전 캡처](../../output/route-transit-arrivals-20261130/before.png) · [최종 버스·지하철 캡처](../../output/route-transit-arrivals-20261130/transit-arrivals-after.png) · [시뮬레이터 검토 중 열차 임박 캡처](../../output/route-transit-arrivals-20261130/subway-arriving-soon.png)

## 버스·지하철 도착 상세

- 네이버지도 첨부 화면의 승차 행과 도착 목록 구조를 참고했다. NoLate는 두 교통수단에 동일한 목록을 쓰고, 기본 화면에는 가까운 두 편의 남은 시간·행선지·차량 특성과 갱신 시각을 표시한다.
- 상세를 열면 공급자가 반환한 도착편을 최대 6개까지 표시한다. 확인 가능한 예정 시각과 접근 상태를 행선지 아래에 추가한다. 시간표 시각이나 차량 선택 동작을 실시간 조회 화면에 추정해서 넣지 않는다.
- 첫 기기 검토에서 상세 버튼이 지하철 출구 정보와 고정 하단 바 사이에 가려질 수 있었다. 목록 상단으로 옮겼으며, 도착 목록이 갱신 사이에 잠시 비어도 같은 경로·승차 지점의 열림 상태를 유지한다.
- 독립 iPhone 17 Pro의 402번 버스(라이트)와 봉천역 2호선(다크)에서 일정 → 길안내 시작 → 저장 경로 보기 → 상세 보기 → 접기 순서로 확인했다. 실제 버스와 열차 응답에서 ‘곧 도착’을 확인했고, 두 테스트 세션 모두 종료했다. [이전 화면](../../output/route-transit-arrivals-20261130/transit-arrivals-after.png) · [새 요약 화면](../../output/route-arrival-details-20261130/arrival-preview.png) · [새 상세 화면](../../output/route-arrival-details-20261130/arrival-details.png)

## 지하철 출구와 빠른 환승

| 구간 | 변경과 근거 |
| --- | --- |
| 승차 전 도보 | 기존 승차 행의 출구 칩을 도보 끝 안내로 옮겼다. ‘9-1번 출구로 진입’처럼 이동 방향을 함께 표시한다. |
| 승차 | 첨부 레퍼런스처럼 방면 아래, 실시간 도착 정보 위에 객차와 문 번호를 한 줄로 둔다. ODsay `door`가 환승 위치를 뜻하므로 ‘빠른 환승 1-1’로 표시한다. |
| 하차 후 도보 | 첨부 레퍼런스처럼 하차역 다음 도보 구간의 첫 줄에 ‘2-1번 출구에서’를 표시한다. ODsay `endExitNo`를 경로에 보존하며, 별도의 도보 행이 없으면 하차 행에 함께 표시한다. 진입·진출 방향은 [ODsay API 명세](https://lab.odsay.com/guide/releaseReference)를 따른다. |
| 공급자 데이터 공백 | 미확인 출구는 숨긴다. 목적지 출구에 가장 가까운 빠른 하차 칸과 내리는 문 방향은 현재 경로 응답에서 확인되지 않았다. [서울교통공사 빠른하차 API](https://www.data.go.kr/data/15143840/openapi.do)는 현재 검증 자격으로 HTTP 403을 반환해 실제 응답을 검증하지 못했다. |

- UI UX Pro Max의 정보 구분 원칙과 Impeccable의 정보 밀도 검토 기준을 적용했다. 출구와 환승 위치는 색이나 아이콘을 해석할 필요 없이 문장으로 읽힌다. 출구 안내를 도보 행의 접근성 이름에도 포함했다.
- 서울역 → 동대문역사문화공원 → 잠실의 실제 ODsay 응답을 독립 iPhone 17 Pro의 검토 일정으로 저장했다. 캘린더 → 11월 30일 → 서울역 · 잠실역 경로 검토 → 시트 펼치기에서 전후 배치를 비교했다. 최종 설치본의 접근성 트리에서도 `9-1번 출구로 진입`, `빠른 환승 1-1`, `2-1번 출구에서`를 확인했다. [변경 전](../../output/route-exit-guide-20261130/before.png) · [변경 후](../../output/route-exit-guide-20261130/after.png) · [접힌 요약](../../output/route-exit-guide-20261130/05-after-collapsed.png)
- 길안내 시작 후 펼친 시트에도 같은 값이 표시됐다. 이 환승 경로는 보행 경로 재조회가 실패해 실시간 이동 안내까지 검증할 수 없었다. [안내 진입 화면](../../output/route-exit-guide-20261130/06-guidance-entry.png)
- 관련 자동 테스트 8개 모음 중 108개와 타입 검사를 통과했다. 기존 iOS Release 실행 파일에 최신 JS 번들을 다시 패키징하고 설치본과 대조했다. Figma 파일 변경 없이 기존 앱의 노선 상세에 적용했다.

## 출발·도보 아이콘과 지도 초점

- 레퍼런스의 방향 화살표와 걷는 사람 표식을 참고했다. 경로 레일의 출발점은 파란 원 안의 Ionicons 방향 화살표, 도보는 더 큰 흰색 걷기 아이콘으로 구분했다. 환승 도보 행에도 걷기 아이콘을 표시하고, 그 앞의 하차 행은 하차 표시를 사용한다.
- 지도에는 공급자가 제공한 도보 선형이나 안내용으로 받아 온 도보 선형 위에 같은 계열의 걷기 아이콘을 표시한다. 확대 수준에서 출발·도착 핀이나 교통수단 표식과 겹치면 보행 표식을 숨긴다. 도보 행을 탭하면 출발점에만 초점을 맞추던 동작에서 해당 선형 전체가 시트 위의 지도에 들어오도록 변경했다.
- 독립 iPhone 17 Pro에서 11월 30일 서울역 · 잠실역 경로와 11월 27일 남산도서관 → 숭례문 402번 경로를 각각 열고 시트 펼치기 → 첫 도보 행 선택으로 지도 표시를 확인했다. 서울역 일정의 수정 → 이동 경로 수정 → 지도에서 보기 → 경로 상세에서 출발·도보 아이콘도 확인했다. 광역 탐색 지도에서는 짧은 도보 표식이 생략됐다. [변경 전](../../output/route-walk-icons-20261130/before.png) · [지하철 도보 지도](../../output/route-walk-icons-20261130/after-subway.png) · [버스 도보 지도](../../output/route-walk-icons-20261130/after-bus.png) · [경로 탐색 상세](../../output/route-walk-icons-20261130/after-planner.png)
- 남산공원 402번 검토 일정에서 길안내 시작 → 저장 경로 보기 → 도보 선택으로 안내 중 지도 표식을 확인했다. 테스트 세션은 설정에서 종료했다. [안내 중 화면](../../output/route-walk-icons-20261130/after-active-bus.png)
- 관련 자동 테스트 144개와 타입 검사를 통과했다. 기존 iOS Release 실행 파일에 최신 JS 번들을 패키징하고 설치본과 대조했다. 변경은 기존 앱에 직접 적용했다.

## 디자인 레퍼런스 재적용

| 레퍼런스 | 변경과 판단 | 실제 화면 |
| --- | --- | --- |
| Apple Calendar | 월간 칸에서 교통 아이콘을 덜어 일정 제목에 한 글자라도 더 공간을 주었다. 날짜와 일정 개수, 카테고리 표식은 유지한다. | [월간 전후](../../output/design-references-20261130/month-comparison.png) |
| LiveNote | 선택 주와 하루의 시간표 흐름을 유지한다. 일정 카드는 과한 카테고리 배경색과 화살표를 걷어 내고, 권장 출발 시각은 별도 행의 방향 아이콘으로 구분한다. | [하루 일정 전후](../../output/design-references-20261130/day-comparison.png) |
| 네이버지도·Lucian #336 | 지도를 먼저 읽고 같은 시트를 펼쳐 구간을 확인한다. 지도 위의 꺾쇠를 높이 5pt의 손잡이로 바꿨고, 기존 시트 스냅과 접근성 동작을 사용한다. | [경로 요약 전후](../../output/design-references-20261130/route-comparison.png) · [펼친 구간 상세](../../output/design-references-20261130/after-route-detail.png) |
| 토스·Libraries.dev | 안내 시작 버튼은 한 문구로 표시한다. 처리 상태는 버튼 안에서 알리고, 대기가 길어지면 같은 파란 NoLate 마크를 사용한다. Libraries.dev의 대기 시간별 표시 규칙을 기존 네이티브 로딩 컴포넌트에 적용했다. | [경로 요약 전후](../../output/design-references-20261130/route-comparison.png) |

- `oh-my-design-cli` 2.0.6의 적용·디자인 검토·최종 검수 스킬과 Libraries.dev, Lucian UX/UI 스킬을 프로젝트에 설치했다. [NoLate 디자인 기준](../../DESIGN.md)에서 레퍼런스의 역할과 적용 범위를 관리한다.
- 독립 iPhone 17 Pro의 일반 글자·라이트 테마에서 월간 → 11월 27일 → 남산도서관에서 숭례문 402번 → 경로 시트 펼치기를 확인했다. 버튼 처리 중 라벨과 긴 대기 표시 설정은 자동 테스트로 확인했다. 관련 테스트 47개와 타입 검사가 통과했다.
- 사용자 지정에 따라 `NoLate · 캘린더와 경로 디자인` 파일 전체를 Figma 휴지통으로 옮겼다. 휴지통 목록에서 해당 항목을 확인했다.

## 사용자 제공 도보 아이콘

- 11월 30일 첨부 사진 1의 실루엣에서 흰 배경을 제거하고 원래 자세와 비율을 유지했다. 경로 요약과 상세, 도보 지시, iOS 지도와 WebView 지도에서 하나의 이미지 자산을 사용한다. 출발점은 방향 화살표, 이동 구간은 걷는 실루엣으로 구분한다.
- 네이버지도 첨부 화면처럼 도보 선형에 표식을 둔다. Lucian UX/UI #262의 지도와 목록 선택 연동을 참고해 도보 행을 선택하면 해당 선형에 초점을 맞추는 흐름을 확인했다. 겹치는 표식을 줄이는 지도 표시 기준을 유지했다.
- Oh My Design의 `DESIGN.md` 적용과 디자인 검토·최종 검수, UI UX Pro Max의 형태 및 대비 기준, Impeccable의 시각적 위계 기준을 적용했다. Libraries.dev의 상태 피드백 기준으로 검토한 결과, 지속 표시되는 교통 표식은 정적인 실루엣으로 정했다. [필수 디자인 스킬](../../AGENTS.md#required-design-skills)

| 독립 iPhone 17 Pro 확인 경로 | 실제 캡처 |
| --- | --- |
| 캘린더 → 11월 27일 → 남산도서관에서 숭례문 402번 검토 → 경로 시트 펼치기 → 도보 121m 선택 | [변경 전후 비교](../../output/custom-walk-icon-20261130/walk-icon-comparison.png) · [상세](../../output/custom-walk-icon-20261130/bus-detail.png) · [지도](../../output/custom-walk-icon-20261130/bus-map.png) |
| 캘린더 → 11월 30일 → 서울역 · 잠실역 경로 검토 → 경로 시트 펼치기 → 도보 277m 선택 | [이전 지도](../../output/route-walk-icons-20261130/after-subway.png) · [상세](../../output/custom-walk-icon-20261130/subway-detail.png) · [지도](../../output/custom-walk-icon-20261130/subway-map.png) |
| 캘린더 → 11월 27일 → 남산공원 402번 검토 일정 → 길안내 시작 → 저장 경로 보기 → 도보 124m 선택 | [이전 안내 중 지도](../../output/route-walk-icons-20261130/after-active-bus.png) · [상세](../../output/custom-walk-icon-20261130/active-detail.png) · [지도와 첫 걷기 안내](../../output/custom-walk-icon-20261130/active-map.png) |

- 일반 글자 크기의 라이트 테마에서 지도의 흰 실루엣과 상세의 도보 거리·시간을 함께 읽을 수 있음을 확인했다. 첫 ‘정류장까지 걷기’에도 같은 실루엣을 적용하고 최종 설치본에서 확인했다. 테스트 세션은 설정에서 종료했다.
- iOS 네이티브 Release 빌드와 타입 검사, 관련 테스트 10개 모음 168개가 통과했다. 설치된 네이티브 실행 파일과 최종 JS 번들을 대조했다. WebView는 자동 테스트 범위이며, 위 캡처는 iOS 네이티브 지도에서 촬영했다.

## 펼친 경로 시트 시각 검토

- 독립 iPhone 17 Pro의 일반 글자·라이트 테마에서 11월 27일 남산도서관 → 숭례문 402번 일정과 11월 30일 서울역 → 잠실역 일정을 열어 시트를 펼쳤다. 요약바는 접힌 화면에 표시됐다. 펼친 화면의 출발 화살표, 도보 실루엣, 승차 레일, 출구·빠른 환승 안내는 구분돼 보였다. [접힌 버스 시트](../../output/expanded-route-sheet-review-20261130/bus-collapsed.png) · [펼친 버스 시트](../../output/expanded-route-sheet-review-20261130/bus-expanded.png) · [펼친 지하철 시트](../../output/expanded-route-sheet-review-20261130/subway-expanded.png)
- 첫 화면에서는 다음 구간의 글자나 아이콘 일부가 고정 하단 바 위에서 잘려 보였다. 시트 내부를 위로 밀면 마지막 도보와 도착 행 전체를 읽을 수 있었다. 구간 끝을 가리지 않도록 고정 바 위의 표시 경계를 정리할 필요가 있다. [버스 스크롤 끝](../../output/expanded-route-sheet-review-20261130/bus-expanded-end.png) · [지하철 스크롤 끝](../../output/expanded-route-sheet-review-20261130/subway-expanded-transfer.png)
- 버스 상세에서 저장된 09:26 승차 시각과 현재 조회의 12:08 도착 예정이 같은 승차 행에 표시됐다. 출발 계획과 지금 조회를 더 일찍 구분할 필요가 있다. 시트 손잡이의 터치 영역은 44pt이고 라이트 화면의 손잡이와 인접 배경 대비는 캡처 픽셀 기준 약 1.95:1이었다. [버스 도착 정보 펼침](../../output/expanded-route-sheet-review-20261130/bus-arrivals-expanded.png)
- 남산공원 402번 일정 → 길안내 시작 → 저장 경로 보기 → 햄버거 메뉴로 진행했다. 설정을 닫으면 펼친 경로로 돌아갔고, 검토용 세션은 종료했다. [안내 중 시트](../../output/expanded-route-sheet-review-20261130/active-expanded.png) · [설정 모달](../../output/expanded-route-sheet-review-20261130/active-options.png)
- Oh My Design과 Impeccable의 화면 위계·대비 관점, UI UX Pro Max의 44pt 터치 기준, Lucian #336의 시트 전환, Libraries.dev의 즉각적 동작에 별도 로딩 효과를 추가하지 않는 기준을 적용해 검토했다.

## 길안내 타임라인 간격

- 네이버지도 첨부 사진 1~4의 세로 레일과 승차 정보 묶음을 참고했다. 일반 글자 크기의 펼친 시트에서 레일 열을 56pt에서 48pt로, 주요 단계 표식은 32pt에서 28pt로 조정했다. 구분선 위 여백을 12pt에서 8pt로 줄여 승차·하차·도보 행이 끊기지 않게 했다.
- 도보와 하차 뒤 보행은 회색 점선, 승차부터 하차까지는 6pt 노선색 실선으로 표시한다. 경유지 점, 승하차 시각, 도보 실루엣은 같은 축에 맞췄다. 승차 이름·방면·빠른 환승을 모아 읽을 수 있도록 하고 실시간 도착 목록 앞에 12pt를 뒀다.
- Oh My Design과 Impeccable로 수평 정렬과 정보 위계를 검토했고 UI UX Pro Max의 터치 크기 기준을 적용했다. 경유지 펼침과 실시간 도착 상세의 44pt 영역을 유지했다. Lucian #336의 시트 동작을 참고하고 Libraries.dev 기준으로 즉각 펼쳐지는 동작에 별도 효과를 추가하지 않았다.

| 독립 iPhone 17 Pro 확인 경로 | 캡처 |
| --- | --- |
| 11월 27일 → 남산도서관에서 숭례문 402번 검토 → 시트 펼치기 → 도착 상세·경유지 펼치기 → 도착까지 스크롤 | [전후](../../output/route-rail-spacing-20261130/bus-comparison.png) · [도착 상세](../../output/route-rail-spacing-20261130/bus-arrivals-expanded.png) · [경유지·하차·도보](../../output/route-rail-spacing-20261130/bus-stops-end.png) |
| 11월 30일 → 서울역 · 잠실역 경로 검토 → 시트 펼치기 → 열차 도착·경유지 확인 → 잠실 하차 뒤 출구 | [전후](../../output/route-rail-spacing-20261130/subway-comparison.png) · [열차 도착 상세](../../output/route-rail-spacing-20261130/subway-arrivals-expanded.png) · [하차 뒤 출구](../../output/route-rail-spacing-20261130/subway-exit.png) |
| 서울역 · 잠실역 경로 검토 → 수정 → 이동 경로 수정 → 지도에서 경로 보기 → 상세 펼치기 | [경로 탐색 상세](../../output/route-rail-spacing-20261130/planner-expanded.png) |
| 봉천 → 낙성대 도착정보 검토 → 길안내 시작 → 저장 경로 보기 → 하차까지 스크롤 | [안내 중 시트](../../output/route-rail-spacing-20261130/subway-active-expanded.png) · [안내 중 하차](../../output/route-rail-spacing-20261130/subway-active-end.png) |

- 시각 검토는 일반 글자·라이트 테마에서 했다. 서울역 경로는 첫 화면에서 환승 도보 행까지 읽을 수 있었고, 402번 경로는 아래로 스크롤해 마지막 도보와 도착을 확인했다. 테스트용 지하철 안내는 종료했다.
- 기존 네이티브 Release 실행 파일에 최신 JS 번들을 패키징해 설치하고 실행 파일과 번들을 대조했다. 타입 검사와 관련 테스트 157개가 통과했다.

## 위치 중심 길안내와 하차 출구

- 네이버지도 첨부 화면의 지도와 다음 행동 중심 구성을 참고했다. 상단에는 노선, 접힌 시트에는 다음 행동과 거리, 펼친 시트 하단에는 현재 행동 한 줄을 표시한다. 진행 위치는 위치 관측을 기준으로 표시한다.
- 안내 중 출발 기준 시각, 승하차·최종 도착 예정 시각, 구간별 계획 시간 배지, 하단 계획 이동량과 요금 요약을 제거했다. 일정과 경로 미리보기는 계획을 확인하는 화면으로 사용한다. 승차 행의 실시간 버스·열차 도착 정보는 별도로 표시한다.
- 하차 표시는 Ionicons `exit-outline`을 사용한다. 출구 데이터가 있는 지하철 구간에는 ‘낙성대 하차, 8번 출구로 나가기’처럼 하차역과 출구를 묶는다. 확인된 다음 하차역에 접근하거나 하차 후 도보 구간으로 들어가면 해당 노선과 역에 일치하는 출구를 다음 행동에 표시한다.
- Oh My Design과 Impeccable로 상단 칩, 시트 및 하단의 정보 중복을 점검했다. UI UX Pro Max의 상태 구분 기준을 하차 아이콘과 출구 문구에 적용했다. Lucian #336으로 접힘과 펼침 전환을 점검했고, Libraries.dev의 피드백 기준을 검토했다.

| 독립 iPhone 17 Pro 확인 경로 | 캡처 |
| --- | --- |
| 봉천 → 낙성대 도착정보 검토 → 길안내 시작 → 저장 경로 보기 → 낙성대 하차까지 스크롤 | [접힌 화면](../../output/position-guidance-20261130/subway-active-collapsed.png) · [펴진 화면](../../output/position-guidance-20261130/subway-active-expanded.png) · [하차 전후 비교](../../output/position-guidance-20261130/subway-comparison.png) |
| 남산공원 402번 검토 일정 → 길안내 시작 → 저장 경로 보기 | [미리보기](../../output/position-guidance-20261130/bus-preview.png) · [접힌 화면](../../output/position-guidance-20261130/bus-active-collapsed.png) · [펴진 화면](../../output/position-guidance-20261130/bus-active-expanded.png) |

- 일반 글자 크기·라이트 테마에서 두 경로와 실시간 도착 정보, 낙성대 하차 행에 출구가 한 번 읽히는 접근성 상태를 확인했다. 하차 직전과 하차 뒤 도보 상태에서 다음 행동에 출구를 표시하는 로직은 자동 테스트로 확인했다. 시뮬레이터의 테스트 세션은 종료했다.
- 타입 검사와 관련 테스트 143개를 통과했다. 기존 네이티브 Release 실행 파일에 최신 JS 번들을 패키징해 독립 시뮬레이터의 설치본과 대조했다.

## 네이버지도 1대1 비교와 길안내 화면 개선

비교는 사용자가 첨부한 네이버지도의 다크 테마와 독립 iPhone 17 Pro에서 촬영한 NoLate 라이트 테마를 안내 단계별로 맞췄다. 레퍼런스와 NoLate의 노선 및 도착 조회 시각은 서로 다르다.

| 안내 단계 | 네이버지도와 NoLate의 차이 | 앱에 적용한 변경 |
| --- | --- | --- |
| 접힌 안내 | 네이버지도는 지도 하단에 작은 지도 조작 버튼과 고정 진행바를 둔다. 기존 NoLate는 다음 행동과 진행바가 별도 영역을 차지했고 글자가 붙은 현재 위치 버튼이 경로 공간을 가렸다. | 다음 행동·도보 거리·진행바·설정을 하나의 하단 영역에 배치했다. 지도 캡처 상단부터 시트가 시작하는 높이가 화면의 약 77%에서 81%로 늘었다. 현재 위치는 접근성 이름이 있는 44pt 아이콘 버튼으로 표시한다. [비교 이미지](../../output/nav-redesign-20261130/collapsed-comparison.jpg) |
| 승차·실시간 도착 | 네이버지도는 승차역과 방면 뒤에 도착 목록을 두어 읽는 순서가 분명하다. 기존 NoLate는 승차 행 안의 별도 박스와 조회 시각까지 첫 화면에 보여 줬다. | 버스·열차 도착 목록을 승차 행과 같은 축에 배치했다. 조회 시각은 상세나 데이터 지연 상태에 표시한다. 2분 이하의 ‘곧 도착’ 규칙은 공통으로 적용한다. [비교 이미지](../../output/nav-redesign-20261130/boarding-comparison.jpg) |
| 하차·출구 | 네이버지도는 하차역에서 출구와 다음 도보로 이어진다. 기존 NoLate의 출구 표시는 같은 타임라인에 있었고 펼친 화면에서는 현재 위치 조작이 사라졌다. | 하차역과 확인된 출구 번호를 한 행에서 읽고 다음 도보로 이어지는 구성을 유지했다. 현재 위치 버튼은 시트가 움직이는 동안 지도 위에 남는다. [비교 이미지](../../output/nav-redesign-20261130/alighting-comparison.jpg) |

- Oh My Design의 디자인 기준 적용·리뷰·최종 검수, Impeccable의 시각적 위계, UI UX Pro Max의 44pt 터치 영역, Lucian UX/UI #336의 스냅 시트와 #218의 고정 하단 조작부를 적용했다. Libraries.dev의 즉각적인 동작 피드백 원칙에 맞춰 시트를 여는 동작은 기존 전환으로 처리했다.
- Figma MCP의 Starter 호출 한도에 걸린 뒤 사용자가 열어 둔 데스크톱 초안에서 세 상태를 직접 배치했다. 지도는 NoLate 캡처를 사용했고 화면 그룹과 제목의 개별 선택을 확인했다. [편집용 Figma](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho) · [Figma 앱 캡처](../../output/nav-redesign-20261130/figma-desktop.png)

| 독립 iPhone 17 Pro 실제 확인 경로 | 캡처 |
| --- | --- |
| 캘린더 → 11월 30일 → 봉천 → 낙성대 도착정보 검토 → 길안내 시작 | [접힘](../../output/nav-redesign-20261130/subway-collapsed.png) |
| 저장 경로 보기 → 열차 도착 상세 → 하차까지 스크롤 | [승차](../../output/nav-redesign-20261130/subway-expanded.png) · [열차 도착 상세](../../output/nav-redesign-20261130/subway-arrivals.png) · [낙성대 하차와 8번 출구](../../output/nav-redesign-20261130/subway-alighting.png) |
| 길안내 옵션 열기 → 길안내 종료 | [안내 설정 모달](../../output/nav-redesign-20261130/subway-settings.png) |
| 캘린더 → 11월 27일 → 남산공원 402번 검토 일정 → 길안내 시작 → 저장 경로 보기 → 버스 도착 상세 | [접힘](../../output/nav-redesign-20261130/bus-active-collapsed.png) · [승차](../../output/nav-redesign-20261130/bus-active-expanded.png) · [버스 도착 상세](../../output/nav-redesign-20261130/bus-arrivals.png) |
| 캘린더 → 11월 27일 → 남산도서관에서 숭례문 402번 검토 → 길안내 시작 | [안내 시작 불가 상태](../../output/nav-redesign-20261130/bus-collapsed.png) |

- 시각 검증은 일반 글자·라이트 테마에서 수행했다. 하차 캡처는 실제 이동 없이 경로 상세를 스크롤한 화면이다. 시뮬레이터의 시스템 테마를 바꿨을 때 앱은 라이트로 표시되어 다크 테마의 시각 검증은 남아 있다. 시뮬레이터의 시스템 테마를 라이트로 돌려 두었다.
- 기존 네이티브 Release 실행 파일에 수정된 JS 번들을 패키징해 설치본과 대조했다. 타입 검사와 관련 테스트 8개 모음 99개를 통과했다.

## 길안내 승차 전 간격, 하차 표식과 종료 동작

| 확인한 문제 | 앱에 적용한 수정 | 사진 |
| --- | --- | --- |
| 일반 글자의 안내 시트에서 출발·첫 도보·승차가 44pt 간격에 모여 점선 구간이 짧았다. | 출발 및 첫·마지막 도보 행에 최소 56pt를 확보했다. 행 사이 여백은 기존 레일이 채우므로 점선이 계속 이어진다. | [출발과 승차 전후](../../output/nav-rail-spacing-20261130/boarding-before-after.jpg) |
| 402번의 하차 표식과 이름 높이가 어긋나고, 하차가 중간 정류장과 비슷한 비중으로 보였다. | 하차를 노선색 링과 아래 화살표로 표시하고 이름과 같은 높이에 맞췄다. 노선 실선은 하차 표식까지 이어지고, 다음 도보는 회색 점선으로 연결된다. 확인된 지하철 출구는 하차역 바로 아래에 표시한다. | [402번과 2호선 하차](../../output/nav-rail-spacing-20261130/alighting-before-after.jpg) |
| 직접 종료하거나 만료된 안내의 접힌 시트에 다음 행동 없이 진행바만 남았다. | 해당 세션이 종료되면 같은 일정의 경로 미리보기로 복귀한다. 목적지 도착 완료 표시는 자동 테스트로 검증했다. | [종료 전후](../../output/nav-rail-spacing-20261130/stop-before-after.jpg) |

- 네이버지도 첨부 화면의 노선 종료 지점과 하차 뒤 보행 연결을 참고했다. Oh My Design 적용·리뷰·최종 검수, Impeccable의 시각적 여백과 행 정렬, UI UX Pro Max의 인접 조작부 간격을 검토했다. Lucian #336의 한 시트 안에서 접힘과 펼침이 이어지는 방식과 Libraries.dev의 짧은 동작 피드백 기준을 점검했다.
- 독립 iPhone 17 Pro, 일반 글자·라이트 테마에서 캘린더 → 11월 27일 → 남산공원 402번 검토 일정 → 길안내 시작 → 저장 경로 보기 → 하차까지 스크롤을 확인했다. 설정 → 길안내 종료 → 같은 일정 → 재시작도 확인했다. [버스 승차](../../output/nav-rail-spacing-20261130/bus-boarding.png) · [하차](../../output/nav-rail-spacing-20261130/bus-alighting.png) · [종료 후](../../output/nav-rail-spacing-20261130/bus-after-stop.png)
- 11월 30일 → 봉천 → 낙성대 도착정보 검토 → 길안내 시작 → 저장 경로 보기 → 하차까지 스크롤로 낙성대 하차, 8번 출구, 도보 304m를 확인했다. 두 시뮬레이션 세션을 종료했다. [지하철 승차](../../output/nav-rail-spacing-20261130/subway-boarding.png) · [낙성대 하차](../../output/nav-rail-spacing-20261130/subway-exit.png)
- 기존 iOS Release에 수정한 번들을 패키징해 독립 시뮬레이터에 설치했다. 타입 검사와 테스트 9개 모음 143개를 통과했다. 이번 간격 및 종료 동작은 앱에 직접 적용했다.

## 길안내 간격 조정과 일정 메모 접근

- 일반 글자 크기에서 출발지와 첫·마지막 도보 행의 최소 높이를 56pt에서 64pt로, 하차 행을 52pt에서 60pt로 조정했다. 하차 표식은 하차역 이름과 정렬하고 출구 안내를 같은 행에 둔다. 펼친 시트의 첫 화면에서 승차역과 실시간 도착을 함께 읽을 수 있는지 확인했다.
- 기존 메모 버튼은 접힌 경로 시트 높이를 기준으로 고정돼 펼치면 시트 뒤로 가렸다. 일반 글자의 메모 버튼을 시트의 실제 이동 위치에 맞췄다. 저장된 메모가 있는 일정에 ‘메모’와 문서 아이콘을 표시하고 기존 메모 시트를 연다.
- Oh My Design과 DESIGN.md의 4·8pt 간격, Impeccable의 정보 묶음과 행 정렬, UI UX Pro Max의 터치 간격을 적용했다. Lucian #336의 시트 이동 위치를 공유하고 Libraries.dev의 즉시 반응 기준에 맞춰 메모 버튼을 기존 시트 동작에 연결했다. [전후 및 메모 캡처](../../output/nav-roomier-spacing-20261130/spacing-and-memo.jpg)
- 독립 iPhone 17 Pro의 일반 글자·라이트 테마에서 남산공원 402번 검토 일정과 봉천 → 낙성대 도착정보 검토 일정의 길안내 → 저장 경로 보기 → 하차를 확인했다. [버스 승차](../../output/nav-roomier-spacing-20261130/bus-boarding.png) · [버스 하차](../../output/nav-roomier-spacing-20261130/bus-alighting.png) · [지하철 승차](../../output/nav-roomier-spacing-20261130/subway-boarding.png) · [지하철 하차](../../output/nav-roomier-spacing-20261130/subway-alighting.png)
- 402번 검토 일정에 임시 메모를 넣어 접힌 시트, 펼친 시트, 안내 중 메모 열기와 닫기를 확인했다. 두 검증 세션을 종료하고 임시 메모를 제거했다. [접힘](../../output/nav-roomier-spacing-20261130/memo-collapsed.png) · [펼침](../../output/nav-roomier-spacing-20261130/memo-expanded.png) · [안내 중 메모](../../output/nav-roomier-spacing-20261130/memo-during-guidance.png)
- iOS Release 설치본과 수정 번들을 대조했다. 타입 검사와 관련 테스트 113개가 통과했다.

## 경로 구간 사이의 여백 확대

- 기존 64pt 기준은 일부 도보 행에만 적용돼 경유지와 하차가 붙어 보였다. 일반 글자 크기의 펼친 안내에서 출발·도보·환승 행의 최소 높이를 88pt, 경유지와 경유지 펼침 행을 52pt, 하차 행을 72pt로 조정했다. 저장 경로의 일반 글자 미리보기에서는 출발·도보·환승 행에 최소 72pt를 둔다. [승차 비교](../../output/nav-leg-spacing-20261130/boarding-before-after.jpg) · [하차 비교](../../output/nav-leg-spacing-20261130/alighting-before-after.jpg)
- 펼친 안내 시트의 높이 한도를 화면의 54%에서 59%로 높였다. 승차역·방면·실시간 도착은 기존 묶음을 따라 읽게 했다. 접힌 안내에서 다시 펼칠 수 있고, 아래로 스크롤하면 하차·도보·도착을 확인할 수 있다.
- Figma 데스크톱의 기존 개선안에 ‘길안내 · 구간 간격’ 페이지를 만들고 64pt와 88pt, 하차·출구 비교를 편집 가능한 레이어로 배치했다. Oh My Design 적용·리뷰·최종 검수, Impeccable의 시각적 단위 구분, UI UX Pro Max의 인접 조작 간격을 적용했다. Lucian #336 스냅 시트의 접힘·펼침 관계와 Libraries.dev의 즉시 동작 피드백을 점검했다. [Figma 페이지](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=1-150) · [데스크톱 캡처](../../output/nav-leg-spacing-20261130/figma-desktop.png)
- 독립 iPhone 17 Pro의 일반 글자·라이트 테마에서 11월 27일 → 남산공원 402번 검토 일정 → 시트 펼치기 → 길안내 시작 → 저장 경로 보기 → 경유지 펼치기와 하차까지 확인했다. [저장 경로](../../output/nav-leg-spacing-20261130/bus-preview-expanded.png) · [접힌 안내](../../output/nav-leg-spacing-20261130/bus-collapsed.png) · [안내 중 승차](../../output/nav-leg-spacing-20261130/bus-boarding.png) · [경유지 펼침](../../output/nav-leg-spacing-20261130/bus-with-stops.png) · [하차와 도착](../../output/nav-leg-spacing-20261130/bus-alighting.png)
- 11월 30일 → 봉천 → 낙성대 도착정보 검토 → 길안내 시작 → 저장 경로 보기에서 열차 도착과 하차·8번 출구·마지막 도보를 확인했다. 버스와 지하철 검증 세션은 각각 종료했다. [승차](../../output/nav-leg-spacing-20261130/subway-boarding.png) · [하차와 출구](../../output/nav-leg-spacing-20261130/subway-exit.png)
- 수정 번들의 독립 iPhone Release 설치본을 대조했다. 타입 검사와 관련 테스트 133개가 통과했다.

## 길안내 시작 전 저장 경로 미리보기

- 첨부 화면은 펼친 저장 경로 미리보기였다. 앞선 수정에서 도보 간격 일부만 반영됐고 하차 표식, 출구 위치와 도착 목록은 안내 중에만 바뀌었다. 미리보기에도 같은 구간 여백을 적용하고 실시간 도착을 승차 행과 같은 축에 두었다. [첨부와 최종 앱 화면 비교](../../output/nav-preview-spacing-20261130/preview-before-after.jpg)
- 미리보기의 승·하차 시각 칩을 각 행 오른쪽에 배치했다. 상단 요약과 동일한 출발 시각은 한 번만 표시한다. ‘상세 보기’를 펼치거나 정보 갱신이 지연되면 도착 조회 시각을 표시한다.
- 하차역과 같은 높이에서 노선색 실선이 끝나고 회색 도보 점선이 시작되게 했다. 기존 출구 데이터가 없으면 같은 공급자 경로, 노선 및 승·하차역이 일치하는 경우에만 출구를 표시한다. 저장 시각과 알림의 시간 기준은 유지한다.
- Oh My Design, UI UX Pro Max, Impeccable의 여백·정보 위계 기준과 앞서 만든 Figma 구간 간격 비교안을 미리보기에 적용했다. Lucian #336의 시트 안에서 경로와 세부 정보를 함께 보는 방식, Libraries.dev의 즉시 펼침 피드백 기준을 유지했다.
- 독립 iPhone 17 Pro, 일반 글자·라이트 테마에서 캘린더 → 11월 30일 → 봉천 → 낙성대 도착정보 검토 → 경로 시트 펼치기 → 열차 도착 상세와 하차·8번 출구를 확인했다. [펼친 경로](../../output/nav-preview-spacing-20261130/subway-preview-expanded.png) · [열차 도착 상세](../../output/nav-preview-spacing-20261130/subway-preview-arrivals.png) · [하차·출구·마지막 도보](../../output/nav-preview-spacing-20261130/subway-preview-exit.png)
- 최종 JS 번들의 독립 iPhone Release 설치본을 대조했다. 타입 검사와 관련 테스트 143개가 통과했다.

## 저장 경로 미리보기 디자인 비교

- 독립 iPhone 17 Pro의 캘린더 → 11월 30일 → 봉천 → 낙성대 도착정보 검토 → 경로 시트 펼치기에서 확보한 캡처로 지도, 요약, 타임라인, 실시간 도착, 하차·출구, 고정 버튼을 분석했다. [분석과 캡처](../../output/nav-design-audit-20261130/design-review.md)
- Oh My Design CLI와 공개 카탈로그의 621개 레퍼런스를 같은 경로에 대입했다. 공개 기준의 적용 범위와 기본값을 기록했다. [전체 시각 비교](../../output/nav-design-audit-20261130/catalog-comparison.html)
- Oh My Design 적용·디자인 검토·최종 검수, UI UX Pro Max, Impeccable을 사용했다. Lucian #336의 시트 흐름과 Libraries.dev의 버튼 피드백을 검토했다. 토스·야놀자 NOL·컬리의 세부 시안을 데스크톱 Figma에서 편집 레이어로 확인했다. [편집용 Figma](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=1-273) · [세부 비교](../../output/nav-design-audit-20261130/reference-comparison.png)

## 토스안 후속 다듬기와 길찾기 진입 검증

- 저장 대중교통의 펼친 미리보기에서 지도 여백을 조정해 출발·도착 핀을 함께 표시했다. 상단에는 일정 시각, 출발 요약에는 실제 출발 또는 계획을 두고, 실제 출발 시각이 있으면 출발 위치 행의 계획 시각을 생략했다. 하차 출구의 글자 위계를 높였다. [402번 전후와 길안내 진입](../../output/nav-toss-refinement-20261130/bus-comparison.jpg)
- 기존 버스 도착 목록의 남은 시간·행선지·저상 정렬을 사용했다. Oh My Design, UI UX Pro Max, Impeccable로 정보 위계와 터치 영역을 확인하고 Lucian #336 및 Libraries.dev의 시트·피드백 지침을 대조했다. [토스안 후속 Figma](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=3-2)
- 독립 iPhone 17 Pro에서 402번과 봉천 → 낙성대의 저장 경로, 길안내 진입 후 펼침, 도착 상세, 하차 출구를 확인했다. 두 일정의 수정 화면에서 길찾기 후보와 지도·경로 상세도 확인했다. 최종 번들 일치, 타입 검사, 관련 테스트 173건을 확인했다. [실제 진입 경로와 캡처](../../output/nav-toss-refinement-20261130/verification.md)

## 주소에서 KTX 일정 등록

- 새 일정의 주소 영역에 ‘기차’를 추가했다. 출발·도착 주소에서 철도 구간을 찾으면 경로 결과의 주소 바로 아래에서 시간표를 열 수 있다. 기존 후보 안쪽의 중복 진입을 합쳤다. [실제 앱 전후 비교](../../output/ktx-quick-entry-20261130/before-after.jpg)
- 경로에서 확인된 승하차역과 일정 날짜를 시간표에 이어 준다. ‘전체’와 ‘KTX’ 탭으로 고르고, 운행편 행에서 시각과 운행편 번호, 제공된 요금을 확인한다. 코레일 예매 이동은 별도 행동으로 제공한다.
- 첨부 레퍼런스의 주소→철도 구간 흐름과 출발역·도착역·날짜의 정보 단위를 대조했다. Oh My Design, UI UX Pro Max, Impeccable과 Lucian UX/UI의 시트, Libraries.dev의 동작 피드백 지침을 참고했다. [편집용 Figma 비교](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=3-159)
- 서버 검증의 승차 전 여유 허용 범위를 앱과 일치시켰다. 고른 열차의 시각은 그대로 저장하고 역까지의 이동은 예상으로 유지한다. [화면별 판단 근거와 확인 경로](../../output/ktx-quick-entry-20261130/verification.md)
- 독립 iPhone 17 Pro에서 12월 1일 서울역 → 부산역 KTX 00037편을 저장하고, 앱 재실행 후 같은 운행편과 13:18 → 15:59 시각을 확인했다. [주소 입력부터 저장까지](../../output/ktx-quick-entry-20261130/ktx-simulator-flow.jpg)

## 철도 구간 옆 기차 시간표와 예매

- 새 일정에서 기본 주소 입력으로 대중교통 경로를 검색한다. 철도 후보는 경로 카드에 접근 대중교통, 승하차역, 공공 시간표와 운임, ‘예매’를 표시한다. 철도 구간이 포함된 결과에는 ‘기차’ 필터가 표시된다. [실제 화면 전후](../../output/train-card-booking-20261130/before-after.jpg)
- ‘예매’는 해당 열차와 날짜를 받은 조회 화면을 연다. 다른 열차를 조회하거나 코레일 공식 승차권 화면으로 이동할 수 있다. [조회와 예매 화면](../../output/train-card-booking-20261130/train-booking-flow.jpg)
- Oh My Design, UI UX Pro Max, Impeccable, Lucian UX/UI 및 Libraries.dev를 적용했다. 철도 카드의 첫 화면에서 여러 줄로 쌓이던 진행 막대를 접근 교통수단 한 줄로 정리했다. [Figma에서 전후 비교](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=5-330)
- 독립 iPhone 17 Pro의 기본 글자·라이트 테마에서 새 일정 → 출발지와 도착지 추가 → 성남 정자일로 248 → 부산역 → 기차 카드의 예매 → 열차 조회 → 코레일에서 예매를 확인했다. 타입 검사와 자동 테스트 70건을 통과했다. [진입 경로와 화면별 캡처](../../output/train-card-booking-20261130/verification.md)

## 기차 조회·예매 화면 정리

- 경로 카드의 예매에서 출발역·도착역, 운행일, ‘시간표 조회’ 순으로 읽히는 전체 화면을 열었다. 선택한 열차의 시각·편명과 ‘일정에 연결’, ‘코레일에서 예매’를 같은 카드에 모았다. [실제 앱 전후 이미지](../../output/train-booking-polish-20261130/before-after.jpg)
- 시간표 조회 결과에 다른 운행편과 출처를 표시한다. 역과 운행일을 바꿔 조회할 수 있고, 카드에서 받은 운행편도 해당 조회 시각으로 검증해 일정 경로에 연결할 수 있다.
- Oh My Design, UI UX Pro Max, Impeccable과 Lucian UX/UI, Libraries.dev를 참고했다. Figma 편집 레이어와 독립 iPhone 17 Pro의 실제 앱 경로에서 검토했다. [편집용 Figma](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=5-480) · [화면별 근거와 검증 캡처](../../output/train-booking-polish-20261130/verification.md)

## 기차 시간표 기본 필터

- 경로 카드의 KTX 예매에서 시간표를 열면 KTX 탭이 먼저 선택돼 같은 역을 지나는 ITX와 무궁화호도 결과에서 빠졌다. 예매 진입의 기본값을 ‘전체’로 바꿨다. KTX 탭은 원하는 경우 선택할 수 있다.
- Oh My Design, UI UX Pro Max, Impeccable로 필터의 기본 선택과 결과 수를 검토했다. Lucian UX/UI의 탭 상태와 Libraries.dev의 조회 피드백 기준을 기존 선택선, 접근성 선택 상태, NoLate 로더와 대조했다.
- 독립 iPhone 17 Pro에서 일정 추가 → 출발지와 도착지 입력 → 기차 경로 → 서울역·부산역 구간의 예매 → 시간표 조회로 확인했다. 12월 1일 서울역 → 부산역의 일반·고속열차와 KTX 탭 전환을 캡처했다. [수정 전후와 조회 근거](../../output/train-lookup-all-20261130/verification.md)

## 기차 시간표의 출발 시각과 열차 종류

- 기차 예매 진입에서 운행일과 출발 시각을 고른다. 조회 후에는 역·날짜, 열차 종류, 시간 범위와 운행편 목록을 먼저 보여 준다. ‘조건 변경’으로 기존 출발역·도착역 선택을 다시 연다.
- 열차별 출도착 시각, 소요 시간, 제공 운임을 같은 행에 뒀다. 자정을 넘긴 도착에는 날짜를 표시하고, 각 행의 예매에서 코레일 공식 승차권 조회를 연다. 빈 결과에는 필터 초기화를 제공한다.
- Oh My Design, UI UX Pro Max, Impeccable과 Lucian UX/UI, Libraries.dev로 조건 선택, 조회 결과, 빈 상태를 검토했다. [편집용 Figma](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=6-557) · [독립 iPhone 진입 경로와 전후 이미지](../../output/train-timetable-filters-20261130/verification.md)

## 기차 경로의 지도 미리보기

- 기차 후보의 ‘지도에서 경로 보기’에서 전국 경로와 출발·도착 핀을 먼저 보여 준다. 접힌 시트에 예상 소요 시간, 출발·도착 시각, 공급자 운임, 실제 승하차역을 모았다. 이동수단별 소요 시간은 구간 막대에서 읽는다.
- 같은 시트를 펼치면 출발부터 승차·하차까지 기존 구간 레일을 따라 확인한다. 지도 시트의 ‘기차 예매’에서 승하차역과 날짜가 채워진 시간표를 열고, 운행편을 일정 경로에 연결하거나 코레일로 이동할 수 있다.
- 철도 공급자가 두 역의 좌표만 보낸 경우 개략 구간을 점선으로 표시한다. 연결 경로의 출발·도착 예상과 선택한 열차의 공공 시간표를 서로 구분한다.
- 첨부 네이버지도의 지도·요약·예매·상세 순서와 NoLate의 접힘·펼침 규칙을 비교했다. Oh My Design, UI UX Pro Max, Impeccable을 적용하고 Lucian UX/UI와 Libraries.dev의 시트·조회 피드백 기준을 검토했다. [편집용 Figma](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=6-661) · [iPhone 전후 캡처와 검증](../../output/rail-map-booking-20261130/verification.md)

## 장거리 철도 선형 교정

- 두 역을 직선으로 잇는 점선을 제거했다. 수서↔부산 고속열차는 수서평택고속선과 경부고속선의 공개 선형을 따라 표시한다. 다른 구간은 공급자가 제공한 선형을 사용한다. 두 역 좌표만 있고 사용할 선형이 없으면 역 위치를 지도에 표시한다.
- 공개 선형이 보이는 지도에 OpenStreetMap 출처를 표시했다. 접힌 시트와 펼친 시트에서 지도 시작·끝 핀이 상단 조작부와 하단 패널 사이에 들어오도록 철도 선형에 맞춰 카메라를 조정했다. [철도 데이터 출처와 라이선스](../src/modules/map/railData/README.md) · [실제 화면 전후](../../output/rail-track-correction-20261130/verification.md)

## 철도 지도 문구와 경로 전환

- 경로 후보와 지도·상세에서 선로 출처 문구를 뺐다. 출처 안내는 앱 시작 화면과 프로필의 ‘철도 선로 데이터 출처’에 뒀다. 철도 지도 요약과 상세에서는 출발·도착 예상 시각과 구간 시각 표시를 제거했다. 총 소요 시간, 운임, 기차 예매 동작을 이용할 수 있다. [검증 기록](../../output/route-cleanup-20261130/verification.md)
- Oh My Design과 Impeccable로 전체 화면의 정보 위계와 모션 범위를 비교했다. UI UX Pro Max의 터치 피드백을 적용했다. Lucian UX/UI의 시트 #336에서 드래그 저항과 놓을 때의 스프링을, 탭 #039에서 선택 방향을 짧게 드러내는 전환을 가져왔다. Libraries.dev의 피드백 기준을 검토해 조회에는 기존 파란 NoLate 로더를 사용했다.

## 실제 길안내 중 움직임

- 접힌 시트의 다음 행동과 펼친 시트 하단의 안내 문구는 구간이나 상태가 바뀌면 280ms 동안 짧게 이동한다. 남은 거리나 차량 도착 정보가 갱신될 때는 전환을 반복하지 않는다. [Lucian UX/UI #042](https://lucianlabs.dev/uxui-prompt/#042)
- 확인된 위치가 바뀌면 진행바의 파란 화살표와 이동한 구간의 색이 같은 위치 값을 따라 340ms 동안 함께 움직인다. 위치를 확인할 수 없으면 색으로 채운 진행 표시와 현재 위치 화살표를 내린다. iOS 동작 줄이기에서는 위치와 다음 행동을 즉시 갱신한다. [Lucian UX/UI #087](https://lucianlabs.dev/uxui-prompt/#087)
- Oh My Design, UI UX Pro Max, Impeccable 기준으로 지도와 다음 행동의 위계를 확인했다. Libraries.dev의 짧은 상태 피드백 기준을 검토했다. [iPhone 검증과 녹화](../../output/guidance-motion-20261130/verification.md)

## 길안내 현재 위치와 저장 경로 요약

- 출발 지점에 원형 표식을 사용한다. 현재 위치는 확인된 도보·지하철·버스 구간에 맞춰 지도와 진행바에서 같은 종류의 아이콘을 보여 준다. 승차 대기에는 원형 위치 표시를 사용한다. 도보는 사용자가 제공한 실루엣을, 버스와 지하철은 Ionicons outline을 사용한다.
- 이동 중인 도보 구간의 고정 도보 아이콘과 내 위치에 겹치는 노선 라벨·통과 정류장 표식을 정리해 현재 위치가 읽히도록 했다.
- 저장 경로 미리보기의 접힌 시트에서 도보 합계와 운임을 총 소요 시간 아래, 구간 막대 위에 배치했다. Oh My Design, UI UX Pro Max, Impeccable의 정보 위계 기준과 Lucian UX/UI #087, Libraries.dev의 짧은 상태 피드백 기준을 검토했다. [전후 화면과 진입 경로](../../output/guidance-mode-20261130/verification.md)

## 도보 길안내 카메라

- 전체 경로를 보던 상태에서 길안내를 시작하면, 첫 확인 위치에 맞춰 카메라가 700ms 동안 32° 도보 추적 시점으로 전환된다. 위치 표시는 보이는 지도 아래쪽에 두고 확인된 도보 경로의 앞쪽을 위에 보여 준다. 작은 위치·방향 변화는 따라 돌지 않는다.
- 하차 행을 누르면 하차 지점과 이어지는 도보 쪽을 평면 지도로 보여 준다. 지도 이동이나 확대, 하차 지점 확인 중에는 추적을 멈추고 ‘내 위치’에서 다시 이어갈 수 있다. iOS의 동작 줄이기를 켜면 전환을 즉시 반영한다.
- Oh My Design, UI UX Pro Max, Impeccable로 정보 위계와 모션을 검토했다. Lucian UX/UI #381에서 확대 전후의 지리적 맥락이 이어지는 방식을, Libraries.dev에서 짧은 조작 피드백 기준을 참고했다. [iPhone 전후 화면과 녹화](../../output/guidance-camera-20261130/verification.md)

## 2026-11-30 · 미래 일정의 경로 재조회와 서울 출발시각

- 일정 상세에서 경로 재조회 실패와 선택 경로 미발견을 구분한다. 기존 상태 행에 짧은 문장을 표시하고 그 위에 저장된 출발시각을 둔다. Oh My Design과 `DESIGN.md`의 정보 위계, Impeccable의 오류 문구 지침, UI UX Pro Max의 텍스트 피드백 지침을 적용했다. Lucian UX/UI #072의 인라인 상태 패턴과 Libraries.dev의 대기 피드백 기준을 검토했다. 완료된 조회의 결과이므로 정적 텍스트로 보여 준다.
- 지정 설치 앱의 달력 → 일정 상세 → 경로 시트 펼치기에서 22:11 출발과 조회 실패 사유를 함께 확인했다. 같은 일정이 회복된 뒤 상세에 다시 들어가 22:51 도착 예상을 확인했다. 시뮬레이터에서 길찾기 → 동작역 인근·신림역 인근 → 22:20 출발 → 경로 시트 펼치기로 4호선·2호선의 예상시각을 대조했다. 서울 시차가 있는 링크와 UTC 링크가 같은 시각을 표시한다. [실패 전 화면](qa/2026-11-30-departure-recheck/unavailable-before.jpg) · [수정 후](qa/2026-11-30-departure-recheck/unavailable-after.jpg) · [펼친 상세](qa/2026-11-30-departure-recheck/unavailable-expanded.jpg) · [회복 후](qa/2026-11-30-departure-recheck/recovered.jpg) · [서울 시각 수정 전](qa/2026-11-30-departure-recheck/dongjak-offset-before.jpg) · [수정 후 경로](qa/2026-11-30-departure-recheck/dongjak-offset-after.jpg)
- Oh My Design designer-review와 final-qa에서 기존 출발시각 아래 상태 행, 접힘·펼침에서의 한 줄 표시, 한국어 종결, 접근성 트리의 상태 텍스트와 회복 시 전환을 검수했다. 상태 행은 `RouteSheetOverview.tsx` 19행의 기존 테마와 `accessibilityLiveRegion`을 사용한다. 로케일·이미지·링크·동작 부하는 추가하지 않았다. 검증 대상은 로컬 iOS 27 시뮬레이터의 네이티브 개발 앱과 일반 글자 크기다.

## 2026-12-01 · 캘린더 주간과 하루 일정

- 월간 제목·카테고리 표식·추가 일정 수와 하단 ‘오늘’을 유지하고, 접근성에서 표시 중인 일정 제목도 읽도록 했다. 일간의 날짜 줄을 좌우로 밀면 같은 요일의 이전·다음 주를 연다.
- 일간은 그날의 첫 시간 일정이 보이는 위치에서 시작한다. 기존 종일 영역과 시간순 배열을 유지한다. 이동 예정 카드에는 ‘권장 출발’을 명시하고, 좁은 카드에서는 시각을 우선한다.
- Oh My Design, UI UX Pro Max, Impeccable의 위계·터치·대비 기준, Lucian UX/UI #431의 선택 상태와 Libraries.dev의 짧은 상호작용 원칙을 적용했다. 독립 iPhone 17 Pro에서 월간·일간·주간 이동·보기 메뉴·오늘을 검증했다. [진입 경로와 전후 캡처](../../output/calendar-flow-20261201/verification.md) · [Figma 비교안](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=9-740)

## 2026-12-01 · 연간·월간·일간 캘린더

- 연간은 선택한 달을 중립색 배경으로 묶고 오늘과 일정이 있는 날에 파란색 계열을 적용했다. 공개 LiveNote에서 확인한 월간·일간 흐름을 참고해 NoLate의 12개월 탐색에 연결했다.
- 월간은 일반 글자 크기에서 일정 없는 주를 60pt로 줄이고, 일정이 있는 주의 제목과 추가 개수를 보이게 했다. 일정 띠는 카테고리 색을 옅게 반영한다.
- 일간은 종일 일정을 위에 모으고, 시작 시각순으로 시각과 카드가 이어진다. 겹치는 일정도 한 행씩 읽을 수 있다. 장소와 권장 출발은 해당 카드에서 확인한다.
- Oh My Design, UI UX Pro Max, Impeccable을 적용하고 Lucian UX/UI 및 Libraries.dev의 날짜 선택·전환·상태 피드백을 검토했다. 일반 글자 크기의 독립 iPhone 17 Pro에서 라이트·다크와 연간 → 월간 → 일간을 확인했다. [전후 이미지와 진입 경로](../../output/daily-agenda-20261201/verification.md) · [편집용 Figma](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=10-1019)

## 2026-12-01 · 날짜 선택 상태와 일간 여백

- 연간·월간·일간 날짜 줄에 ‘오늘’과 ‘선택한 오늘’의 공통 색을 적용했다. 다크 테마의 선택한 오늘 숫자는 어두운 글자색으로 대비를 높였다. 일반 글자 크기의 네 상태 모두 5.9:1 이상의 대비를 확인했다.
- 올해의 일간 제목에서 연도를 덜고 시간 열을 4pt 좁혔다. 다른 해의 날짜 제목과 접근성 이름은 연도를 포함한다. 일정 제목·장소·권장 출발을 연결해 읽을 수 있도록 카드 너비를 확보했다.
- Oh My Design, UI UX Pro Max, Impeccable 기준으로 위계와 대비를 검토했다. Lucian UX/UI의 날짜 상태와 Libraries.dev의 짧은 전환 지침을 적용했다. [iPhone 검수와 전후 이미지](../../output/calendar-polish-20261201/verification.md) · [Figma 날짜 상태](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=10-1518)

## 2026-12-01 첫 캘린더 큐레이션

- iPhone 미러링에서 LiveNote의 첫 기능 예시, 이어지는 설정 이유, 단계별 조작 안내를 직접 확인했다. 첫 단계에서 제품이 쓰이는 모습을 보여주고, 선택과 권한 안내는 다음 화면으로 넘기는 순서를 참고했다.
- NoLate는 강남역 오후 3시 약속과 오후 2시 20분 권장 출발을 예시 카드로 보여준다. 사용자는 캘린더를 선택하거나 일정 없이 시작할 수 있다. 예시 시각은 미리보기 전용이며 저장 payload에 들어가지 않는다. [첫 화면 구현](../src/routeSupport/onboarding/CalendarImportEarlySteps.tsx#L84)
- Oh My Design과 DESIGN.md를 적용해 파랑을 진행 상태, 출발 시각, 주 버튼에 사용하고 Ionicons outline을 유지했다. Impeccable의 기능 예시 우선 원칙과 UI UX Pro Max의 선택적 온보딩, 44pt 조작 영역 지침을 적용했다. Lucian UX/UI #042에서는 진행 상태를 다음 행동과 함께 알리는 방식을 검토했다. Libraries.dev의 짧은 화면 전환 지침에 따라 기존 전환과 동작 줄이기 분기를 사용했다.
- 독립 iPhone 17 Pro iOS 27 시뮬레이터의 Release 검증 설치본에서 온보딩 → 첫 화면 → 캘린더 선택 → 앱 권한 안내와 이전 단계 복귀를 확인했다. ‘일정 없이 시작하기’ → 제품 안내를 확인했고, 프로필에서 재진입했을 때 기존 가져오기 안내와 프로필 복귀를 확인했다. QA 계정에서 온보딩 경로에 진입했으며 이 검토에서는 OS 캘린더 권한을 승인하거나 일정을 가져오지 않았다.
- Oh My Design 디자인 검토와 최종 QA 기준으로 제목·카드·CTA 위계, 예시 표기, 터치 크기, 테마 대비를 확인했다. 흰 CTA 글자 4.56:1, 예시 출발 글자 라이트 5.40:1·다크 7.84:1이다. 예시 데이터는 접근성 트리에서 한 번에 읽히는 이름을 확인했다. VoiceOver 음성 검증은 수행하지 않았다. 타입 검사, 관련 Jest 13개 스위트 57개 테스트와 `git diff --check`를 통과했다.
- Figma Starter 연결의 MCP 호출 한도로 공유 캔버스 편집이 막혔다. 작업공간에 SVG 시안과 실제 앱 전후 캡처를 남겼다. [SVG](../../output/onboarding-curation-20261201/NoLate-onboarding.svg) · [전후 및 테마 비교](../../output/onboarding-curation-20261201/comparison.jpg) · [권한 안내](../../output/onboarding-curation-20261201/after-permission.png) · [건너뛰기](../../output/onboarding-curation-20261201/after-skip-tour.png) · [프로필 진입](../../output/onboarding-curation-20261201/after-profile-intro.png)


## 2026-12-01 자차 일정의 출발 알림과 주행 화면

- 설치 앱에서 일간 달력 → 노원역·신림역 자차 일정 → 일정 상세를 열었다. 달력의 일정 카드와 접힌 경로 시트에 모두 권장 출발 21:23이 표시됐다. Oh My Design의 `DESIGN.md`, UI UX Pro Max, Impeccable 기준에 따라 출발시각과 주행 시작 버튼의 위계를 유지했다. [달력](../../NoLate_BE/e2e/evidence/2026-12-01-driving-schedule/guidance-calendar.png) · [일정 상세](../../NoLate_BE/e2e/evidence/2026-12-01-driving-schedule/guidance-detail.png)
- iOS 출발 알림 → 경로 보기 → 지금 출발 → 경로 이탈 후 새 주행 경로에서 다음 회전과 남은 거리·시간을 읽었다. Lucian UX/UI와 Libraries.dev에서 확인한 상태 전환 원칙을 기존 하단 도착 요약에 적용했다. 저장한 경로로 대체할 때의 ‘저장 경로’ 표시는 같은 줄을 사용한다. 이번 시뮬레이터 주행에서는 새 경로 조회가 성공했다. [알림에서 연 경로](../../NoLate_BE/e2e/evidence/2026-12-01-driving-schedule/guidance-alarm-route.png) · [재탐색 후 주행](../../NoLate_BE/e2e/evidence/2026-12-01-driving-schedule/guidance-reroute.png)
- Oh My Design 디자인 리뷰와 최종 QA에서 지정 iOS 시뮬레이터의 라이트 테마·기본 글자 크기 캡처를 검토했다. 달력 카드의 파란 출발시각, 펼친 시트의 출발 버튼과 구간 목록, 주행 화면의 다음 회전과 하단 도착 요약을 확인했다. 이번 확인 환경은 실제 TMAP 응답과 모의 위치를 사용한 설치 개발 앱이다.

### 12월 1일 자차 일정 상세의 최종 도착시각

- 펼친 자차 경로에서 ‘도착’ 지시와 목적지 행이 연이어 나올 때 목적지 이름과 예상 시각을 한 행에서 읽도록 했다. 공급자가 제공한 회전 지시는 유지한다. 같은 재조회 응답으로 ‘도착, 예상 22:14’와 시각 없는 신림역 행이 ‘도착, 신림역, 예상 22:15’로 바뀐 것을 확인했다. [수정 전후 재생](../../NoLate_BE/e2e/evidence/2026-12-01-driving-schedule/arrival-display-replay.json)
- 지정 iOS 27 설치 앱 → 12월 2일 08:30 자차 일정 상세 → 경로 펼치기 → 마지막 행까지 스크롤했다. ‘신림역’에 08:30 시각 배지가 붙고 바로 위의 좌회전 안내에는 08:29가 남았다. Oh My Design과 DESIGN.md의 경로 시트 원칙, UI UX Pro Max와 Impeccable의 정보 위계, Lucian UX/UI의 행 선택 상태와 Libraries.dev의 모션 기준을 적용했다. Oh My Design designer-review와 final-qa에서 상단 일정·출발 행동과 하단 도착 배지, 표시 순서와 접근성 이름을 확인했다. [시뮬레이터 화면](../../NoLate_BE/e2e/evidence/2026-12-02-overnight-schedules/driving-destination-row.png)

- 대중교통 365번 일정의 iOS 알림 → 경로 보기에서 마지막 도보까지 포함된 요약과 마지막 도보가 빠진 저장 구간 목록을 확인했다. 시간표 미리보기가 출구 도보를 검증한 경우에만 기존 도보 행 양식으로 시각·거리를 표시하도록 변경했다. 이 상태의 수정 후 시뮬레이터 화면과 위치 길안내 시작은 미검증이다. [수정 전 설치 앱](../../NoLate_BE/e2e/evidence/2026-12-01-imminent-transit/route-after-notification.png)

## 2026-12-01 캘린더 큐레이션 후속과 월간 보기

- LiveNote는 첫 기능 예시 뒤에 설정 이유를 설명하고, 단계마다 다음 조작을 바로 보여 줬다. NoLate 가져오기에서도 캘린더 선택 → 권한 안내 → 일정 선택 → 카테고리 선택 → 결과를 실제 행동 이름으로 연결했다. 권한 화면의 큰 장식 아이콘과 완료 화면의 중복 표제를 덜었다. 가져오기 성공·일부 성공 후에는 캘린더를 바로 연다. 가져오기를 건너뛰면 기존 제품 안내로 이동한다.
- LiveNote 월간의 밀도와 선택일 목록을 참고해 월 표시 행을 줄이고, 기존 월간 패널에 일간과 같은 시간 열, 카테고리 점, 카드 간격을 썼다. 종일 일정은 먼저 보여주고 권장 출발 시각은 관련 카드 안에 표시한다. 보기 메뉴에서 월간을 맨 위에 두고 스택형과 사용자가 저장한 보기 설정도 유지했다.
- Oh My Design과 DESIGN.md의 정보 위계, UI UX Pro Max의 접근성과 44pt 조작 영역, Impeccable의 한 단계 한 행동 원칙을 적용했다. Lucian UX/UI #042의 진행 표시와 #279의 날짜에 따른 정보 전환을 검토했다. Libraries.dev의 짧은 화면 전환 가이드를 적용해 기존 모션과 동작 줄이기 분기를 사용했다. Figma MCP는 Starter 호출 한도로 캔버스를 열지 못했다.
- iPhone 17 Pro iOS 27 독립 시뮬레이터의 Release에서 검증했다. 시뮬레이터의 Apple 캘린더에 만든 ‘팀 회의’를 온보딩 경로에서 검색한 뒤 한 건만 선택해 저장했다. 완료 → ‘캘린더에서 보기’ → 12월 4일을 열어 가져온 일정을 확인했다. 월간 보기 메뉴, 일정이 있는 날과 빈 날, 라이트·다크 월간, 다크 일간, 다크 권한 상세를 확인했다. 이번 가져오기 검증은 Apple 캘린더 경로에서 수행했다.
- 디자인 검토에서 월간의 종일·시간순 위계, 권장 출발 표시, 액션 문구 일치와 권한 상세 펼침을 확인했다. 흰 CTA 글자의 대비는 4.56:1이다. 이번에는 앱의 기본 한국어 화면과 접근성 트리를 검토했다. VoiceOver 음성 검증은 수행하지 않았다. 네이티브 Release 빌드, TypeScript, 관련 Jest 21개 스위트 300개 테스트, `git diff --check`를 통과했다.
- [온보딩 앱 캡처](../../output/curation-calendar-20261201/onboarding-flow.jpg) · [월간 전후·LiveNote 비교](../../output/curation-calendar-20261201/calendar-comparison.jpg) · [가져온 일정](../../output/curation-calendar-20261201/after-imported-event.png) · [다크 월간](../../output/curation-calendar-20261201/after-month-dark.png) · [다크 권한 상세](../../output/curation-calendar-20261201/after-permission-dark-detail.png)

### 12월 1일 신림역 일정의 도착시각과 길안내 시작

- 지정 시뮬레이터의 12월 1일 23:07 노원역→신림역 일정 → 경로 시트 펼치기 → 길안내 시작에서 확인했다. 2호선의 정차역 전체 순서가 일치할 때 요약과 구간별 시각을 같은 계획으로 표시한다. 같은 응답에서 권장 출발은 21:56이고, 시간표의 신림역 예상 도착이 23:03에서 요약에 표시된 23:09로 바뀌었다.
- 마지막 도보가 생략된 저장 경로에서도 기존 하단 ‘길안내 시작’을 사용할 수 있다. 서버가 도보 경로를 제공하지 못한 경우 기존 재시도 동작을 확인했다. OMD·DESIGN.md와 UI UX Pro Max로 추천 출발과 다음 행동의 위치를 점검했다. Impeccable과 Lucian UX/UI로 시트·시작·실패 후 재시도 상태를 검토했고 Libraries.dev 및 OMD 디자인 리뷰·최종 QA에서 기존 전환과 불투명 시트를 유지했다. 이번 캡처는 네이티브 개발 앱에서 확인한 결과다. 열차 탑승과 목적지 도착 검증은 남아 있다. [시간표 수정 전](../../NoLate_BE/e2e/evidence/2026-12-01-imminent-transit/line2-clock-before.png) · [수정 후](../../NoLate_BE/e2e/evidence/2026-12-01-imminent-transit/line2-clock-corrected.png) · [도보 재시도](../../NoLate_BE/e2e/evidence/2026-12-01-imminent-transit/walking-retry.png)

## 2026-12-01 월간 상단 버튼 정리

- 월간 상단은 검색과 일정 추가 두 버튼으로 줄였다. 월간·목록형·스택형은 하단 캘린더 → 보기 설정에 모았다. 각 항목의 선택 상태는 텍스트와 접근성 상태로 확인할 수 있다.
- Oh My Design의 화면 위계와 Impeccable의 중복 조작 정리 기준을 적용했다. UI UX Pro Max의 조작 영역과 선택 상태 지침을 적용하고, Lucian UX/UI의 보조 메뉴 원칙 및 Libraries.dev의 짧은 전환 지침을 검토했다. 기존 설정 시트와 모션을 사용했다.
- 독립 iPhone 17 Pro iOS 27 시뮬레이터에서 상단 검색 열기·닫기, 일정 추가 메뉴, 하단 보기 설정 → 스택형 → 월간 복귀를 확인했다. 기존 iOS Release 실행 파일에 최신 JS 번들을 패키징했다. 타입 검사, 관련 테스트 125개와 `git diff --check`를 통과했다.
- [변경 전](../../output/calendar-toolbar-20261201/before-month.png) · [변경 후](../../output/calendar-toolbar-20261201/after-month.png) · [보기 설정](../../output/calendar-toolbar-20261201/after-settings.png) · [일정 추가](../../output/calendar-toolbar-20261201/after-add-menu.png)

## 2026-12-02 월간 캘린더 하단 일정 시트

- LiveNote 녹화의 6초와 28~32초를 비교했다. 시트가 낮을 때도 선택일 일정이 보이고, 끌어올리면 달력 위에서 목록 공간이 늘어난다. NoLate의 월간을 같은 조작 순서로 바꿔 날짜 탭은 시트의 날짜와 일정을 바꾸고, 손잡이·헤더 탭과 세로 드래그는 시트 높이를 바꾸게 했다.
- 기존 분할 화면은 선택일 패널이 달력 격자 바로 아래에 고정돼 있었다. 월간의 날짜 행에 공간을 더 주고 일정 시트를 별도 표면으로 배치했다. 낮은 상태와 펼친 상태에서 일정 상세에 진입할 수 있고, 공통 시간 열과 카테고리 점을 사용한다. 빈 날짜는 일정 수와 중복되는 문구를 줄였다.
- Oh My Design과 DESIGN.md로 정보 위계와 두 테마를 검토했다. Impeccable과 UI UX Pro Max의 상태·조작 영역 지침을 적용했고, Lucian UX/UI #336에서 손잡이와 높이 전환을 참고했다. Libraries.dev의 짧은 화면 전환 원칙과 앱의 동작 줄이기 처리를 적용했다. Figma MCP는 Starter 호출 한도로 캔버스를 열지 못했다.
- 독립 iPhone 17 Pro iOS 27 시뮬레이터의 현행 Release 실행 파일에 새 JS 번들을 설치했다. 월간 → 12월 4일 → 손잡이 드래그로 펼치기 → 다시 내리기 → 12월 5일 빈 상태 → 12월 4일 복귀를 확인했다. 라이트·다크 시트를 각각 확인했다. TypeScript, 관련 Jest 7개 스위트 226개 테스트, `git diff --check`를 통과했다.
- [변경 전](../../output/calendar-agenda-sheet-20261202/before-month.png) · [시트 낮은 높이와 펼친 상태](../../output/calendar-agenda-sheet-20261202/agenda-sheet-states.png) · [실제 앱 녹화](../../output/calendar-agenda-sheet-20261202/sheet-demo-final.mp4) · [다크 모드](../../output/calendar-agenda-sheet-20261202/after-expanded-dark.png)

### 월간 일정 시트의 선택 주 강조

- LiveNote 녹화의 00:26~00:32에서 시트가 올라가면 선택한 주가 요일 가까이에 남고, 내려가면 전체 달력이 돌아오는 흐름을 확인했다. 이전 NoLate에서는 12월 26일을 선택해 시트를 펼치면 해당 주가 시트 뒤에 가려졌다. [변경 전 펼친 화면](../../output/calendar-week-focus-20261202/before-expanded.png)
- 시트를 화면 좌우와 하단에 맞추고 위쪽 모서리만 둥글게 했다. 헤더와 일정 카드를 같은 기준선에 정렬했다. 시트의 이동 높이에 맞춰 선택 주와 선택일 강조를 함께 올리고, 주변 주의 iOS 블러는 경계를 점차 투명하게 처리했다. [시트 높이와 전환](../src/modules/schedule/components/list/ScheduleIndexScreenContent.tsx#L249) · [주 단위 블러](../src/modules/schedule/components/calendar/CalendarWeekBlur.tsx#L20)
- Oh My Design과 `DESIGN.md`를 적용해 선택일과 일정의 위계를 정리했다. UI UX Pro Max의 드래그 대체 탭과 동작 줄이기 지침, Impeccable의 과한 장식과 경계 정리, Lucian UX/UI #336의 손잡이와 손가락을 따르는 시트, Libraries.dev의 상태 전환에 모션을 사용하는 원칙을 적용했다. Oh My Design 디자인 리뷰의 글자·색·모서리·상태 기준으로 확인하고, 첫 시뮬레이터 캡처에 나타난 블러 띠를 두 번째 검토에서 완화했다. [Lucian UX/UI #336](https://lucianlabs.dev/uxui-prompt/#336)
- 독립 iPhone 17 Pro iOS 27 시뮬레이터 Release 앱에서 캘린더 → 월간 → 12월 26일 → 손잡이를 위로 밀기 → 다시 내리기를 확인했다. 선택 주의 상단이 380pt에서 182pt로 이동했고 시트를 내리면 제자리로 돌아왔다. 12월 4일 첫 주의 탭 펼치기, 12월 5일 빈 일정, 12월 11일 다크 모드도 확인했다. Figma Starter MCP 호출 한도로 편집 가능한 시안 갱신은 막혔다.
- TypeScript, 관련 Jest 7개 스위트 226개 테스트, iOS Release 빌드, `git diff --check`를 통과했다. [변경 전 접힌 화면](../../output/calendar-week-focus-20261202/before-resting.png) · [변경 후 접힌 화면](../../output/calendar-week-focus-20261202/after-resting.png) · [펼치기 전후와 이동 중](../../output/calendar-week-focus-20261202/comparison.png) · [접기 복귀](../../output/calendar-week-focus-20261202/after-collapsed.png) · [다크 모드](../../output/calendar-week-focus-20261202/after-expanded-dark.png) · [빈 일정](../../output/calendar-week-focus-20261202/after-expanded-empty.png) · [실제 앱 전환](../../output/calendar-week-focus-20261202/week-focus-demo.mp4)

### 펼친 월간 시트에 선택한 주 한 줄 표시

- 이전 캡처에서는 시트를 끝까지 펼쳐도 선택한 주 위아래로 주변 주의 블러가 남았다. 이동 중에만 주변 주를 흐리게 표시하고, 정착하면 달력 표시 영역을 선택한 주 한 줄로 좁혔다. 화면 낭독과 터치도 보이는 날짜 범위에 맞췄다. [이전 펼친 화면](../../output/calendar-week-focus-20261202/after-expanded.png) · [월간 격자](../src/modules/schedule/components/calendar/DetailMonthPagerGrid.tsx#L313)
- Oh My Design과 `DESIGN.md`를 적용해 월간 상단 버튼과 요일 사이 여백을 6pt에서 18pt로 늘렸다. Impeccable과 UI UX Pro Max 기준으로 버튼 묶음과 달력의 시각적 간격을 확인했다. Lucian UX/UI #336과 Libraries.dev에서는 드래그에서 정착으로 이어지는 전환 원칙을 참고했다. [Lucian UX/UI #336](https://lucianlabs.dev/uxui-prompt/#336)
- 독립 iPhone 17 Pro의 iOS Release 앱에서 월간 → 12월 26일 → 손잡이를 올리기 → 다시 내리기를 확인했다. 펼쳤을 때 20~26일만 보이고, 접으면 5주가 돌아온다. 12월 4일 첫 주의 탭 전환과 12월 11일 다크 모드도 확인했다. Oh My Design 디자인 리뷰 및 최종 QA에서 선택 주만 보이는 상태와 상단 여백을 실제 캡처로 검토했다. [전후 비교](../../output/calendar-single-week-20261202/comparison.png) · [접힌 화면](../../output/calendar-single-week-20261202/resting.png) · [다크 모드](../../output/calendar-single-week-20261202/expanded-dark.png) · [실제 앱 전환](../../output/calendar-single-week-20261202/sheet-motion.mp4)

### 월간 캘린더의 전체 간격과 열 정렬

- 12월 4일 실제 앱에서 요일 줄과 첫 주 사이 간격이 22pt였고 양끝 요일과 날짜 열의 중심이 약 10pt 어긋났다. 요일과 날짜를 같은 7열에 맞추고 요일 줄 아래를 12pt로 조정했다. 일반 월간 주 행은 72pt에서 68pt로 정리해 첫 일정과 다음 일정이 함께 보일 공간을 확보했다. [접힌 상태 전후 비교](../../output/calendar-spacing-20261202/comparison.png)
- 접힌 시트 높이는 실제 달력 마지막 행을 기준으로 계산하고, 펼친 높이는 선택한 주의 실제 높이를 기준으로 계산한다. 시트 날짜 제목과 일정의 좌우 여백을 16pt로 맞췄다. 작은 화면의 6주 달에서도 기본 일정 한 줄을 위한 공간을 확보하도록 패널과 달력 높이 계산에 같은 여백을 사용한다. [펼친 상태 전후 비교](../../output/calendar-spacing-20261202/comparison-expanded.png)
- Oh My Design과 `DESIGN.md`의 공통 기준, UI UX Pro Max의 간격·터치 지침, Impeccable의 그룹 간 간격 원칙을 적용했다. Lucian UX/UI #336과 Libraries.dev의 시트 전환 원칙을 참고했다. Oh My Design 디자인 리뷰와 최종 QA에서 날짜 열 정렬, 일정 제목 공간과 시트 전환을 캡처로 확인했다. [Lucian UX/UI #336](https://lucianlabs.dev/uxui-prompt/#336)
- 독립 iPhone 17 Pro iOS 27 시뮬레이터의 Release 실행 파일에 새 JS 번들을 설치했다. 월간 → 12월 4일 → 시트 드래그 펼치기·접기, 12월 26일 → 일간, 연간 → 2월·8월 → 월간과 라이트·다크를 확인했다. 4·5·6주 모두 접힌 시트는 마지막 행에서 약 16pt 떨어져 있다. TypeScript와 관련 Jest 10개 스위트 245개, `git diff --check`를 통과했다. [4주 달](../../output/calendar-spacing-20261202/after-four-weeks.png) · [6주 달](../../output/calendar-spacing-20261202/after-six-weeks.png) · [다크 모드](../../output/calendar-spacing-20261202/after-expanded-dark.png)

### 월간 일정 시트와 경로 설정 버튼

- 실제 앱의 12월 4일 다크 모드에서 주황색 경로 설정 버튼이 별도 줄을 차지해 오전 일정만 높아지고, 접힌 시트에서 세 번째 일정이 밀렸다. 시간 열·카테고리 점·제목·장소를 얇은 선으로 구분한 행으로 정리했다. 날짜 헤더의 요일은 읽기 쉽게 키우고 일정 개수는 보조 정보로 낮췄다. [다크 모드 전후](../../output/calendar-agenda-route-action-20261202/comparison-dark.png)
- 경로 설정이 필요한 일정에만 오른쪽 파란 텍스트 버튼을 둔다. 이번 예시의 누르는 영역은 64×44pt다. 일정 본문과 경로 설정은 각각 별도 버튼으로 동작한다. 기존 권장 출발 시각은 해당 일정의 아래 보조 정보로 읽힌다. [일정 행 구현](../src/modules/schedule/components/list/ScheduleAgendaCard.tsx)
- Oh My Design과 `DESIGN.md`의 정보 위계, UI UX Pro Max의 터치 영역·색으로만 구분하지 않는 조작부, Impeccable의 목록 그룹과 면 정리 원칙을 적용했다. Lucian UX/UI의 목록 행 조작과 Libraries.dev의 상태 전환 기준을 검토했다. Oh My Design 디자인 리뷰 및 최종 QA에서 양쪽 테마의 제목·보조 정보·클릭 영역과 실제 화면 전환을 확인했다. 경로 설정 글자의 대비는 라이트 5.99:1, 다크 7.94:1이다. Figma에서 페이지 목록을 열었으나 Starter MCP 한도로 상세 조회와 시안 편집이 막혔다.
- 독립 iPhone 17 Pro iOS 27 시뮬레이터 Release 앱에서 월간 → 12월 4일 → 시트 펼치기, ‘프로젝트 회의 경로 설정’ → 출발지 검색, ‘팀 점심’ → 일정 상세, 12월 5일 → 빈 일정 화면을 확인했다. [라이트 접힘](../../output/calendar-agenda-route-action-20261202/after-resting-light.png) · [라이트 펼침](../../output/calendar-agenda-route-action-20261202/after-expanded-light.png) · [다크 펼침](../../output/calendar-agenda-route-action-20261202/after-expanded-dark.png) · [경로 설정 진입](../../output/calendar-agenda-route-action-20261202/route-setup-opened.png) · [일정 상세](../../output/calendar-agenda-route-action-20261202/schedule-detail-opened.png) · [빈 일정](../../output/calendar-agenda-route-action-20261202/after-empty.png)

### 12월 2일 동작역 일정의 길안내 시작

동작역 인근에서 신림역 인근으로 가는 저장 일정에서 접근 도보 경로 검사가 끝나도 시작 버튼의 로딩이 계속됐다. 해당 도보 경로를 안내할 수 없다는 결과를 받으면 기존 오류 문구와 ‘다른 경로’ 버튼을 표시한다. 버튼을 누르면 같은 출발지와 도착지가 입력된 길찾기가 열린다. [수정 전](../../NoLate_BE/e2e/evidence/2026-12-01-imminent-transit/guidance-start-stalled.png) · [수정 후](../../NoLate_BE/e2e/evidence/2026-12-01-imminent-transit/guidance-replan.png) · [다른 경로 선택 후](../../NoLate_BE/e2e/evidence/2026-12-01-imminent-transit/guidance-other-routes.png)

Oh My Design과 DESIGN.md, UI UX Pro Max, Impeccable의 기존 경로 시트·행동 우선순위 기준을 적용했다. Lucian UX/UI의 오류 복구 상태와 Libraries.dev의 로딩 종료 기준을 참고했다. Oh My Design 디자인 리뷰와 최종 QA에서는 보조 iOS 시뮬레이터의 설치 앱에서 달력 → 12월 2일 00:35 대중교통 일정 → 길안내 시작 → 다른 경로 순서로 확인했다. 확인한 화면은 라이트 테마다.

## 2026-12-03 월간 일정 연결선과 상단 유리 버튼

- LiveNote 녹화의 00:06과 00:28에서 일정 시각 옆 색 점들이 얇은 세로선으로 이어지는 것을 확인했다. NoLate 월간 일정 시트에서 시간 일정의 첫 점부터 마지막 점까지 중립색 선으로 연결했다. 종일 일정은 구분선 위에 두고, 시간 일정이 한 건이면 점만 표시한다. [종일과 시간 일정](../../output/calendar-glass-rail-20261203/after-all-day-light.png) · [일정 한 건](../../output/calendar-glass-rail-20261203/after-single-dark.png)
- 기존 상단 버튼은 일반 유리 효과 위에 여러 하이라이트가 겹쳤다. 접힌 연월·검색·추가 버튼에 맑은 네이티브 유리 효과와 얇은 외곽선을 사용하고 앱의 라이트·다크 테마를 전달했다. 다크 모드 앱 캡처의 상단 버튼 안쪽 샘플 두 곳은 RGB 116에서 42로 낮아졌다. [다크 모드 전후](../../output/calendar-glass-rail-20261203/comparison-dark.png) · [라이트 모드 전후](../../output/calendar-glass-rail-20261203/comparison-light.png)
- Oh My Design과 `DESIGN.md`의 정보 위계, Impeccable의 목록 그룹과 효과 절제, UI UX Pro Max의 44pt 조작 영역을 적용했다. Lucian UX/UI의 세로 타임라인 패턴과 Libraries.dev의 상태 전환 원칙을 검토했다. Oh My Design 디자인 리뷰와 최종 QA에서 연결선 시작과 끝, 두 테마의 가독성, 검색·추가 메뉴의 실제 조작을 확인했다.
- 독립 iPhone 17 Pro iOS 27 시뮬레이터의 새 Release 빌드에서 월간 → 12월 4일 → 접힌 시트와 펼친 시트, 12월 2일 종일·시간 일정, 12월 26일 단일 일정, 상단 검색 열기·닫기, 일정 추가, 연간 보기와 월간 복귀를 확인했다. iOS Release 빌드, TypeScript, 관련 Jest 9개 스위트 234개 테스트, `git diff --check`를 통과했다. [다크 모드 펼침](../../output/calendar-glass-rail-20261203/after-expanded-dark.png) · [검색](../../output/calendar-glass-rail-20261203/search-open-light.png) · [일정 추가](../../output/calendar-glass-rail-20261203/add-open-light.png)

### 캘린더 하단 유리 버튼과 저장된 경로 표시 확인

- 상단에 적용한 맑은 유리 기준을 하단 ‘오늘’ 버튼과 캘린더·알림·공유·설정 아이콘 바에도 적용했다. 아이콘 바의 겹친 글로우를 걷고 얇은 외곽선을 사용했다. Oh My Design과 `DESIGN.md`, Impeccable의 효과 절제, UI UX Pro Max의 44pt 터치 기준을 적용했다. Lucian UX/UI의 조작부 그룹과 Libraries.dev의 상태 전환 지침을 확인했다. Oh My Design 디자인 리뷰와 최종 QA를 두 테마의 접힌 시트와 펼친 시트에서 수행했다. [다크 전후](../../output/calendar-bottom-glass-20261203/comparison-dark.png) · [라이트 전후](../../output/calendar-bottom-glass-20261203/comparison-light.png)
- 독립 iPhone 17 Pro iOS 27 시뮬레이터 Release 앱에서 하단 ‘오늘’ 이동과 캘린더 선택 열기·닫기를 확인했다. 별도 QA 계정에 경로를 저장한 12월 4일 ‘고객 미팅’ 예시를 실제 앱에서 열어 장소 아래 ‘권장 출발 오후 3:40’을 확인했다. 같은 날 경로 미설정 ‘프로젝트 회의’에는 ‘경로 설정’이 보인다. TypeScript와 관련 Jest 7개 스위트 156개 테스트, `git diff --check`를 통과했다. [저장된 경로와 미설정 일정](../../output/calendar-bottom-glass-20261203/confirmed-and-pending-light.png)

### 월간 일정의 목적지와 권장 출발 시각 정렬

- 시트에 경로가 저장된 일정과 미설정 일정을 함께 두고 검토했다. 이전 화면에서 권장 출발 안내가 별도 줄과 아이콘을 사용해 일정 하나만 더 높고 두 파란 요소가 모두 조작처럼 보였다. 목적지와 권장 출발 안내를 같은 보조 정보 행에 놓고, 권장 시각만 파란색으로 강조했다. 두 일정 예시의 행 높이는 모두 64pt로 확인했다. [같은 일정 전후 비교](../../output/calendar-inline-departure-20261203/comparison-light.png)
- Oh My Design과 `DESIGN.md`의 정보 위계, Impeccable의 요소 묶음, UI UX Pro Max의 좁은 공간에서 줄바꿈 원칙을 적용했다. Lucian UX/UI의 목록 패턴과 Libraries.dev의 읽기 흐름 중심 원칙을 검토했다. Oh My Design 디자인 리뷰 및 최종 QA에서 일반 목적지와 긴 목적지, 미설정 버튼, 라이트·다크의 보조 정보 대비를 확인했다. [다크 시트](../../output/calendar-inline-departure-20261203/expanded-dark.png)
- 독립 iPhone 17 Pro iOS 27 시뮬레이터 Release 앱에서 월간 → 12월 4일 → 접힌 시트와 펼친 시트를 확인했다. 글자 크기를 한 단계 올린 12월 11일 예시에서는 긴 목적지를 두 줄로 읽고 다음 줄의 권장 출발 시각을 확인했다. 기기의 글자 크기는 기본값으로 복원했다. TypeScript와 관련 Jest 4개 스위트 137개 테스트, `git diff --check`를 통과했다. [긴 목적지와 큰 글자](../../output/calendar-inline-departure-20261203/expanded-long-destination.png)

### 월간 캘린더 필터와 빠른 일정

- 기존 월간 화면에서는 하단 캘린더 버튼을 열어야 현재 범위를 알 수 있었다. LiveNote 녹화 00:06의 상단 필터 위치를 참고해 NoLate의 전체·개인·공유 캘린더를 월간 상단에서 고를 수 있게 했다. 선택 시 날짜 칸의 일정과 선택일 시트가 같이 갱신된다. 색은 선택 배경과 공유 캘린더의 작은 점에만 썼다. 하단 캘린더 버튼에서 공유와 보기 설정을 열 수 있다. [월간 전후](../../output/calendar-filter-quick-20261203/calendar-comparison.png)
- 상단에 필터를 먼저 넣은 빌드에서는 마지막 주의 제목이 시트에 가릴 수 있었다. 필터 높이를 고정 요일 줄과 월간 그리드가 함께 사용하도록 반영했다. 12월 마지막 주 일정과 펼친 상태에서 선택 주만 보이는 동작을 확인했다. [12월 마지막 주](../../output/calendar-filter-quick-20261203/after-calendar-last-week.png) · [1월 여섯 주](../../output/calendar-filter-quick-20261203/after-calendar-six-weeks.png) · [공유 캘린더 펼침](../../output/calendar-filter-quick-20261203/after-calendar-shared-expanded.png)
- 빠른 일정은 기존 입력·미리보기 캡처에서 확인한 중복 제목과 입력 전 글자 수를 줄였다. 텍스트 입력과 예시는 같은 묶음으로 배치하고 사진을 고르기 전에는 ‘사진 선택하기’를 표시한다. 미리보기의 날짜와 시간은 공간이 충분하면 한 줄에 놓고 두 항목을 독립적으로 수정할 수 있게 했다. 보조 정보의 아이콘은 채도를 낮추고 ‘일정 저장’을 파란 버튼으로 유지했다. [입력과 미리보기 전후](../../output/calendar-filter-quick-20261203/quick-schedule-comparison.png) · [사진·음성 전후](../../output/calendar-filter-quick-20261203/quick-media-comparison.png)
- Oh My Design은 NoLate의 글자·색·간격 기준과 정보 위계에, Impeccable은 중복 요소와 입력 화면 밀도에, UI/UX Pro Max는 iOS의 44pt 터치 영역과 조작 간격에 적용했다. Lucian UX/UI #416의 탭 선택 피드백을 검토해 기존 전환을 유지했다. Libraries.dev의 짧은 상태 전환 지침과 NoLate의 공통 로딩 기준에 따라 새 로딩 효과를 추가하지 않았다. 필터의 선택 글자는 라이트 5.61:1, 다크 8.57:1, 빠른 일정의 파란 버튼 글자는 4.56:1이다.
- 독립 iPhone 17 Pro iOS 27에서 월간 → 전체·개인·디자인팀, 펼친 시트, 검색 진입을 확인했다. 같은 앱의 월간 → + → 빠른 일정 생성 → 텍스트·사진·음성 탭과 미리보기 → 날짜 수정 → 일정 저장 → 캘린더 복귀를 확인했다. 라이브 음성 입력과 사진 인식은 관련 자동 테스트에서 확인했다. 시뮬레이터에서는 두 입력 탭의 초기 상태를 촬영했다. Figma는 Starter 플랜의 MCP 호출 한도로 편집할 수 없어 이번 검증은 앱 화면을 기준으로 진행했다. [날짜 수정](../../output/calendar-filter-quick-20261203/after-quick-edit-date.png) · [저장 완료](../../output/calendar-filter-quick-20261203/after-quick-saved.png) · [캘린더 복귀](../../output/calendar-filter-quick-20261203/after-quick-calendar-return.png)
- 추가 확인에서 5주와 6주 월의 마지막 행이 일정 시트 위에 들어왔고, 개인 범위에서 저장된 경로의 권장 출발 시각을 확인했다. TypeScript, 관련 Jest 7개 스위트 248개 테스트, `git diff --check`를 통과했다. [권장 출발 시각](../../output/calendar-filter-quick-20261203/after-calendar-personal-expanded.png) · [다크 모드](../../output/calendar-filter-quick-20261203/dark-comparison.png)

### 빠른 일정 미리보기의 수정 표시

- 변경 전에는 제목·날짜·시간·장소·출발 알림·메모에 같은 연필 아이콘이 반복됐다. 기본 미리보기에서 이 표시를 걷고 하단의 ‘일정 수정’ 한 곳에 Ionicons `pencil-outline`을 배치했다. ‘일정 저장’은 파란 버튼으로 유지했다. ‘일정 수정’을 누르면 ‘수정할 항목’ 제목과 행별 화살표가 나타나며 하단의 ‘입력 수정’으로 입력 원문을 다시 열 수 있다. [라이트 전후](../../output/quick-preview-edit-20261203/preview-comparison.png) · [다크 전후](../../output/quick-preview-edit-20261203/dark-comparison.png)
- Oh My Design과 NoLate 디자인 기준의 정보 위계, Impeccable의 중복 제거, UI/UX Pro Max의 44pt 터치 영역을 적용했다. Lucian UX/UI의 문맥 내 편집과 Libraries.dev의 즉시 전환 기준을 검토했다. Oh My Design 디자인 리뷰와 최종 QA에서 기본 미리보기·항목 선택·장소 편집·입력 복귀 화면을 따로 확인했다. [수정 항목 선택](../../output/quick-preview-edit-20261203/select-edit-field.png)
- 독립 iPhone 17 Pro iOS 27에서 월간 → + → 빠른 일정 생성 → 일정 미리보기 → 일정 수정 → 장소 수정과 입력 수정 진입을 확인했다. 미리보기와 수정 항목 선택은 라이트·다크에서 촬영했다. TypeScript와 관련 Jest 4개 스위트 102개 테스트, `git diff --check`를 통과했다. Figma는 Starter 플랜 MCP 호출 한도로 편집이 막혔다. [장소 수정](../../output/quick-preview-edit-20261203/edit-location.png) · [입력 복귀](../../output/quick-preview-edit-20261203/return-to-source.png)

### 빠른 일정 사진 스캔과 음성 인식 모션

- 스캔선이 사진을 왕복하고 여러 후광이 겹치던 화면에서 고정 모서리와 아래로 지나가는 파란 스캔선으로 정리했다. 사진 선택 → 읽는 중 → 편집 가능한 문장으로 이어진다. 읽는 중에는 NoLate 출발 마크와 상태 문구를 한 줄로 표시한다. Lucian #079의 한 방향 스윕과 결과 전환을 참고했고 사진 데이터가 있는 영역에만 적용했다. [Lucian #079](https://lucianlabs.dev/uxui-prompt/#079) · [실제 사진 스캔](../../output/quick-media-motion-20261203/photo-scan.mp4)
- 음성은 원형의 48개 막대를 정지 버튼 옆 9개 파형과 녹음 시간으로 정리했다. 최신 입력 음량이 파형을 움직이고, 정지한 뒤에는 NoLate 출발 마크를 거쳐 인식 문장을 고칠 수 있다. Lucian #457의 정지 버튼·파형·타이머 묶음과 Libraries.dev Voice의 음량 반응 방식을 참고해 앱의 기존 음량 데이터에 연결했다. 동작 줄이기에서는 스캔선을 숨기고 음성 파형은 정적으로 표시한다. [Lucian #457](https://lucianlabs.dev/uxui-prompt/#457) · [테스트 음량을 사용한 음성 화면 녹화](../../output/quick-media-motion-20261203/voice-motion.mp4)
- Oh My Design과 Impeccable 기준으로 겹치는 광원과 움직이는 장식을 줄이고 UI/UX Pro Max의 상태 문구·44pt 정지 조작·동작 줄이기를 검토했다. iPhone 17 Pro iOS 27에서 월간 → + → 빠른 일정 생성 → 사진 → 사진 앱에서 선택 → Vision 문자 인식 결과를 실제 입력으로 확인했다. 음성은 같은 앱 경로의 라이트·다크에서 테스트 음량과 인식 문장을 사용했다. 시뮬레이터의 한국어 음성 인식 서비스가 열리지 않아 실제 마이크 받아쓰기는 확인하지 못했다. TypeScript와 관련 Jest 5개 스위트 86개 테스트, `git diff --check`를 통과했다.


## 2026-12-03 출발 후 지하철 환승 예보 만료

- 일정 상세의 접힌 시트와 펼친 시트에서 서울시 운행 정보가 더 이상 뒷받침하지 않는 등록 당시 열차의 시각과 총 소요시간을 숨긴다. 권장 출발, 역·도보 순서, 지도, 하단 행동은 그대로 사용할 수 있다. 서버가 확인한 경로를 받으면 기존 시각 배지에 승차·하차와 도착을 표시한다.
- omd:apply와 루트 DESIGN.md의 지도 중심 위계와 불투명 시트를 따랐다. UI UX Pro Max의 화면 낭독 기준으로 행의 접근성 이름을 실제 배지와 대조했다. Impeccable의 기존 화면 개선 기준에 따라 상태 안내를 한 줄로 유지했다. Lucian UX/UI의 시트 손잡이 상태와 Libraries.dev의 비동기 피드백 기준을 검토해 기존 펼침·접힘과 상태 문구를 사용했다.
- 진입 경로는 보조 iPhone 시뮬레이터의 설치 앱 로그인 → 20:31 일정 상세 → 경로 시트 손잡이다. 등록 당시 열차가 되살아난 화면과 수정 후 같은 응답의 화면을 비교했다. 이후 마지막 확인 경로가 돌아오면 총 76분과 첫 승차 19:19를 확인했다. 제공기관·앱 시계를 맞춘 별도 재생에서는 사용자의 조작 없이 환승 재확인 안내가 새 경로로 바뀌었다. 기본 글자 크기와 라이트 모드에서 검증했다.
- omd:designer-review와 omd:final-qa에서 같은 진입 경로의 접힘·펼침·만료·복구 화면을 검토했다. 브랜드·글자·문구·접근성은 기존 시스템과 대조했다. 기존 이미지·번역·외부 링크·모션을 그대로 사용했다. [상태별 접근성 및 API 기록](../../NoLate_BE/e2e/evidence/2026-12-03-imminent-subway/departed-status-api-and-app.json) · [수정 전](../../NoLate_BE/e2e/evidence/2026-12-03-imminent-subway/departed-expired-saved-clock-before.png) · [수정 후](../../NoLate_BE/e2e/evidence/2026-12-03-imminent-subway/departed-expired-saved-clock-after.png)

### 빠른 일정 Voice Ring

- 음성 인식 화면의 막대 파형을 정지 버튼 둘레의 파란 링으로 교체했다. 마이크에서 전달되는 현재 음량이 커지면 윤곽과 후광이 넓어지고, 작아지면 기본 크기로 돌아온다. 녹음 시간과 상태 문구는 링 아래에서 읽고, 정지 버튼은 같은 위치와 크기를 유지한다. Libraries.dev Voice Ring의 음량 반응을 기존 React Native 화면에 적용했다. [Voice Ring](https://libraries.dev/voice-ring) · [미리보기 전후](../../output/quick-voice-ring-20261203/comparison.png)
- Oh My Design·Impeccable로 상태 위계와 모션을 정리하고, UI/UX Pro Max 기준으로 정지 버튼의 터치 영역과 동작 줄이기를 검토했다. Lucian #457에서 참고한 정지·타이머·인식 문장 순서를 유지했다. 동작 줄이기에서 링은 정적으로 표시되고 타이머는 갱신된다.
- 독립 iPhone 17 Pro iOS 27에서 월간 → + → 빠른 일정 생성 → 음성 → 녹음 → 정지로 이어지는 라이트·다크 상태를 확인했다. 시뮬레이터에서 한국어 음성 서비스가 열리지 않아 영상에는 측정한 한국어 샘플의 음량을 앱의 음량 이벤트로 전달했다. TypeScript와 관련 Jest 4개 스위트 80개 테스트, `git diff --check`를 통과했다. [시뮬레이터 영상](../../output/quick-voice-ring-20261203/voice-ring.mp4) · [다크 화면](../../output/quick-voice-ring-20261203/ring-listening-dark.png)

### Libraries.dev 공식 Voice Ring 적용

- iOS 빠른 일정의 음량 표시를 Libraries.dev의 공식 React `voice-ring@0.2.0`으로 교체했다. 앱의 기존 WebView 안에서 로컬 번들을 불러오고, 기존 녹음이 측정한 음량 값만 공식 렌더러에 전달한다. 음성 탭을 열 때 렌더러를 준비하고 녹음 중에만 움직인다. 버전은 두 패키지 잠금 파일에 고정했다. [Libraries.dev Voice Ring](https://libraries.dev/voice-ring)
- Oh My Design과 Impeccable의 시각 검토에서 초기 표시 지연과 타이머에 가까웠던 후광을 확인했다. 링을 음성 탭에서 미리 준비하고 지름과 후광을 조절했다. UI/UX Pro Max로 조작 영역과 동작 줄이기를 검토했다. Lucian #457의 정지·타이머·입력 순서는 NoLate에서 사용 중인 배치에 적용돼 있으며 이번에도 동일한 순서로 읽힌다. [변경 전후](../../output/official-voice-ring-20261203/comparison.png)
- 독립 iPhone 17 Pro iOS 27의 월간 → + → 빠른 일정 생성 → 음성에서 라이트·다크, 녹음·정지·문장 표시를 확인했다. 시뮬레이터에서는 한국어 샘플에서 측정한 음량으로 링을 움직이고 확인 뒤 일반 앱 빌드를 다시 설치했다. `build:voice-ring`, TypeScript, 관련 Jest 80개, 두 패키지 잠금 파일과 `git diff --check`를 확인했다. [시뮬레이터 영상](../../output/official-voice-ring-20261203/voice-ring.mp4) · [다크 화면](../../output/official-voice-ring-20261203/ring-listening-dark.png)

### 빠른 일정 음성 조작과 입력 상자

- 링 중앙의 아이콘과 녹음 시간은 재생 화면처럼 보였다. Oh My Design과 Impeccable 기준으로 링은 음량에 반응하고 녹음 중에 ‘듣고 있어요’를 표시한다. ‘말하기 시작’, ‘녹음 종료’, ‘다시 말하기’는 말한 내용 입력 상자 오른쪽 위에 고정했다. 기존 Libraries.dev 공식 렌더러를 사용했고 Lucian #457의 녹음·정지·받아쓴 문장 흐름을 참고했다. [변경 전후](../../output/voice-controls-outside-20261203/comparison.png)
- 독립 iPhone 17 Pro에서 월간 → + → 빠른 일정 생성 → 음성으로 진입했다. 라이트·다크에서 링과 텍스트가 겹치지 않는지, 말한 내용이 같은 상자에 이어지는지, 대기·녹음·처리·완료에서 조작 위치가 유지되는지 확인했다. UI/UX Pro Max 기준으로 종료 버튼의 조작 영역 84×44pt를 확인했다. 캡처에서 측정한 조작·상태·입력 제목의 글자 대비는 5.71:1 이상이다. [대기](../../output/voice-controls-outside-20261203/voice-idle.png) · [다크 녹음](../../output/voice-controls-outside-20261203/ring-listening-dark.png) · [처리 중](../../output/voice-controls-outside-20261203/voice-processing.png) · [완료](../../output/voice-controls-outside-20261203/voice-result.png)
- 시뮬레이터 녹음 흐름은 한국어 샘플에서 측정한 음량과 인식 문장을 입력한 검증 빌드로 촬영했다. 검증 후 일반 앱 빌드를 복원했다. TypeScript, Jest 4개 스위트 80개 테스트, `git diff --check`를 통과했다. [녹음 흐름 영상](../../output/voice-controls-outside-20261203/voice-controls.mp4)

### 빠른 일정 음성 상태 문구 정리

- Oh My Design과 Impeccable 기준으로, 녹음 중인 링과 ‘녹음 종료’ 버튼이 이미 보여 주는 ‘듣고 있어요’를 뺐다. Libraries.dev 링의 음량 반응과 Lucian #457에서 참고한 조작·전사 흐름을 유지했다. UI/UX Pro Max의 접근성 기준에 따라 종료 버튼에 ‘녹음 중’ 값을 제공한다. [변경 전후](../../output/voice-ring-clean-20261204/comparison.png)
- 독립 iPhone 17 Pro에서 월간 → + → 빠른 일정 생성 → 음성으로 진입했다. Oh My Design 검토에서 라이트·다크 녹음 화면의 중앙, 대기·처리·완료 화면의 표시, 종료 버튼 84×44pt, 접근성 트리의 ‘녹음 중’ 값을 확인했다. 녹음 화면은 한국어 샘플로 재현했다. TypeScript, 관련 Jest 80개, `git diff --check`를 확인했다. [대기](../../output/voice-ring-clean-20261204/voice-idle.png) · [다크 녹음](../../output/voice-ring-clean-20261204/ring-listening-dark.png) · [처리](../../output/voice-ring-clean-20261204/voice-processing.png) · [완료](../../output/voice-ring-clean-20261204/voice-result.png)

### 캘린더에서 일정 상세와 공유까지

- 월간 그리드와 일정 시트의 간격을 16pt로 조정하고 선택한 주에 옅은 면을 적용했다. 펼쳤을 때 보이는 날짜 7개와 선택 상태를 확인했다. 월간 시트와 일간에서 장소와 권장 출발 시각이 같은 줄에 들어가고, 공간이 좁으면 줄을 바꾼다. [월간 전후](../../output/calendar-detail-sharing-20261204/verification.md)
- 소요 시간만 남은 경로 미설정 일정은 읽을 수 있는 일정 상세로 열고 ‘경로 설정’을 표시한다. 저장된 대중교통 경로는 실제로 가능한 동작을 하단에 표시한다. 일정 상세 헤더에는 ‘공유’를 표기하고, 받은 일정은 장소 다음에 메모를 보여 준다.
- 일정 보내기와 초대 수락 뒤 받는 화면에 같은 제목·일시·장소 요약을 사용한다. 권한과 공유 범위는 요약 아래에 배치했다. 받는 화면은 수락한 계정으로 일정 정보를 조회한다.
- Oh My Design 적용·디자인 검토·최종 검수, UI/UX Pro Max의 터치·줄바꿈 지침, Impeccable의 정보 위계, Lucian UX/UI의 시트 상태, Libraries.dev의 상태 피드백 기준을 적용했다. Figma 데스크톱에서 편집 가능한 전후 시안을 확인했다. 독립 iPhone 17 Pro iOS 27에서 실제 연간·월간·일간, 일정 상세, 직접 공유·링크 초대, 초대 수락·받은 상세를 확인했다. TypeScript, 관련 Jest 294개, `git diff --check`를 통과했다. [Figma 비교](https://www.figma.com/design/v7Hm2F525AzHvXcfuUhvho?node-id=25-1591) · [캡처와 진입 경로](../../output/calendar-detail-sharing-20261204/verification.md)

## 2026-12-03 미래 일정 시간표와 출발 후 일정 카드

- 실시간 열차 조회 범위 밖이어도 서버가 확인한 미래 시간표가 있으면 접힌 상세에 목적지 도착과 ‘시간표 기준’을 표시한다. 보조 설치 앱의 같은 응답에서 노원역 첫 승차가 23:11에서 23:03으로, 최종 도착이 00:13에서 00:04로 바뀌었다. [시간표 전후 증거](qa/2026-12-03-transit-forecast-summary/same-response.json)
- 추천보다 일찍 출발한 별도 재생에서 달력은 ‘실제 출발 오후 11:04’, 상세는 실제 23:04 출발과 00:34 계획 도착을 표시했다. 펼친 카드에는 ‘계획 기준 · 탑승 미확인’과 ‘23:28 경로 출발 · 00:34 도착 예상’이 보인다. 접근 도보·승차 대기·하차 시각은 구간 행에서 읽는다. [이른 출발 전후](qa/2026-12-03-transit-forecast-summary/early-departure.json) · [달력과 상세](qa/2026-12-03-transit-forecast-summary/calendar-and-detail.json)
- omd:apply로 DESIGN.md의 지도 중심 시트와 달력 위계를 적용했다. Impeccable을 적용해 구간별 안내를 되풀이하던 문단을 제거했고 UI UX Pro Max의 화면 낭독 기준으로 카드와 구간의 접근성 이름을 대조했다. Lucian UX/UI #336의 손잡이 상태와 Libraries.dev 피드백 기준을 검토해 기존 펼침·접힘과 데이터 갱신 동작을 유지했다. omd:designer-review와 omd:final-qa에서 밝은 테마의 예측 시각 대비를 높였다. 최종 캡처에서 라이트는 5.27대 1, 다크는 7.07대 1이었다. [디자인 리뷰](qa/2026-12-03-transit-forecast-summary/.reviews/designer-review-round-1.md) · [최종 QA](qa/2026-12-03-transit-forecast-summary/.reviews/final-qa-round-2.md)
- 보조 iPhone 시뮬레이터의 설치 앱에서 12월 4일 선택 → 노원역·신림역 일정 → 상세 시트 펼치기로 진입했다. 프로필 → 화면 테마 → 다크를 선택해 같은 흐름을 확인한 뒤 시스템 테마로 복원했다. 최신 코드에서 TypeScript, Jest 10개 스위트 220개 테스트, 달력으로 실제 일정을 열어 카드와 구간 시각을 대조하는 XCTest 1건이 통과했다. 기존 로그인용 시나리오는 경로를 연 뒤 과거 길안내 버튼 이름을 찾다가 종료됐다. 이번 XCTest는 달력에서 별도로 진입해 검증했다. [라이트](qa/2026-12-03-transit-forecast-summary/final-light-expanded.png) · [다크](qa/2026-12-03-transit-forecast-summary/final-dark-expanded.png)

## 2026-12-04 실시간 도착정보 조회 한도에 도달한 지하철 일정

- 보조 iOS 시뮬레이터에서 12월 4일 → ‘격리 실제 ODsay 지하철 경로’ → 노원역·신림역 일정 상세 → 시트 손잡이로 진입했다. 같은 시간표를 재생했을 때 접힌 카드의 ‘도착정보 API 한도 초과 · 저장 경로 기준’이 ‘07:52 도착 예상 · 시간표 기준’으로 바뀌었다. 펼친 시트에서는 06:42 첫 열차를 타기까지 148m 도보와 1분 30초 대기를 각 구간에서 확인했다. [수정 전](qa/2026-12-04-rate-limited-timetable/before-compact.png) · [수정 후](qa/2026-12-04-rate-limited-timetable/after-compact.png) · [펼친 상세](qa/2026-12-04-rate-limited-timetable/after-expanded.png)
- omd:apply와 DESIGN.md의 기존 지도·불투명 시트를 적용했다. Impeccable의 문구 검토로 예측 근거를 도착시각과 한 줄에 두었다. UI UX Pro Max로 버튼 이름과 글자 대비를 확인했다. Lucian UX/UI의 상태 피드백 사례 #072와 Libraries.dev를 검토하고, 시간표가 들어올 때 기존 요약 문구만 바뀌도록 했다. 하단의 ‘길안내 시작’은 접힌 상태와 펼친 상태 모두에서 접근할 수 있다.
- omd:designer-review에서 추천 출발시각과 경로 소요가 어긋난 중간 빌드를 발견했다. omd:final-qa에서 06:38 출발부터 07:52 도착까지 1시간 14분과 예측 문구 대비 4.55대 1을 확인했다. 이번 캡처의 범위는 라이트 테마·일반 글자 크기다. [리뷰](qa/2026-12-04-rate-limited-timetable/.reviews/designer-review-round-1.md) · [최종 QA](qa/2026-12-04-rate-limited-timetable/.reviews/final-qa-round-2.md)

### 12월 4일 동작역 출발 알림에서 승차 안내까지

- 지정 iOS 시뮬레이터에서 10:13 신림역 약속의 09:45:30 출발 알림 → 일정 상세 → 길안내 시작을 확인했다. 최초 시도에서는 경로를 열었지만 안내가 시작되지 않았다. 같은 일정에 다시 진입한 뒤 접힌 지도에 ‘동작에서 4호선 승차’와 ‘승강장으로 이동하세요’가 나타났다. 당시 실시간 열차 정보는 일일 한도 초과로 확인할 수 없었다. [최초 시작 화면](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1013-navigation-unconfirmed.png) · [재진입 후 승차 안내](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1013-retry-armed.png)
- omd:apply와 DESIGN.md에 따라 기존 지도, 접힌 불투명 시트, 노선 색상과 첫 승차역을 유지했다. Impeccable과 UI UX Pro Max로 승차역·노선·다음 행동을 읽는 순서를 점검했다. Lucian UX/UI와 Libraries.dev의 탭 전환·대기 피드백 기준을 적용해 실제 출발 시각 알림은 저장 일정을 읽은 뒤 기존 길안내를 시작하도록 연결했다. omd:designer-review와 omd:final-qa에서 재진입 후의 지도와 승차 안내를 확인했다. 같은 지정 앱의 새 10:56 약속에서 iOS 출발 알림 본문을 10:28:01에 한 번 누른 후 10:28:08에 안내가 시작됐다. 단독 알람 화면을 거치지 않고 지도 하단의 첫 승차 안내로 이어졌다. 실시간 정보 중단 중 목적지까지 안내되는지는 별도로 기록한다. [알림 탭 직후 지도](../../NoLate_BE/e2e/evidence/2026-12-04-designated-imminent/dongjak-1056-navigation-started.png)

### 12월 4일 앱 전체 문구 검토

- 캘린더와 일정 상세, 빠른 일정, 지도·길찾기, 공유, 알림함, 프로필·설정, 로그인과 캘린더 가져오기의 문구를 검토했다. 빠른 일정의 예시와 입력 설명을 한 곳으로 모았고, 알림함의 빈 화면에서 목록의 역할을 반복하던 안내를 제거했다. 일정 공유의 입력칸은 ‘받는 사람’, 실행 버튼은 ‘공유하기’로 읽힌다.
- 캘린더 가져오기는 ‘N개 중 M개 완료’로 진행률을 전달한다. 길찾기 오류에선 조회 실패와 검색 결과 없음을 구분한다. 권한이 미치는 범위, 연결 오류의 해결 방법, 시외버스 조회 가능 날짜, 선택한 열차의 운행 시각처럼 사용자가 결정할 때 필요한 정보는 유지했다.
- Oh My Design은 DESIGN.md의 정보 위계와 같은 행동에 같은 용어를 쓰는 기준에 적용했다. Impeccable과 UI/UX Pro Max 기준으로 중복 설명, 빈 화면, 오류 후 행동을 검토했다. Lucian UX/UI의 입력·복구 구조와 Libraries.dev의 피드백 기준을 검토해 예시와 상태 메시지는 입력칸이나 기존 로딩 화면에서 읽히도록 했다. omd:designer-review와 omd:final-qa에서 기존 시각 토큰, 버튼 이름, 상태 문구와 접근성 이름을 확인했다.
- iPhone 17 Pro, iOS 27에서 캘린더 → 빠른 일정 생성 → 텍스트·사진·음성의 문구와 버튼을 확인했다. 일정 상세 → 공유, 하단 알림함과 프로필의 문구도 앱에서 확인했다. 이번 캡처는 일반 글자 크기와 라이트 테마 기준이다. 온보딩의 외부 계정 연동, 초대 수락 오류, 길찾기 공급자 오류는 코드와 관련 테스트로 점검했다. TypeScript와 관련 Jest 44개 스위트 427개 테스트, `git diff --check`를 통과했다. [빠른 일정 전후](../../output/app-copy-review-20261204/quick-comparison.png) · [일정 공유 전후](../../output/app-copy-review-20261204/sharing-comparison.png) · [알림함 전후](../../output/app-copy-review-20261204/notifications-comparison.png)
- 같은 iPhone에서 프로젝트 회의 → 일정 수정 → 이동 경로 수정 → 출발지 검색으로 진입했다. 입력칸의 역할, 기본 출발지 설정, 최근 검색의 빈 상태를 읽는 순서를 실제 화면에서 확인했다. [출발지 검색](../../output/app-copy-review-20261204/after-route-search.png)

### 12월 4일 일정 상세·공유함·온보딩 문구 후속 검토

- 캘린더 → 프로젝트 회의 → 일정 상세 → 경로 시트 펼치기에서 헤더와 카드에 동시에 나오던 일시를 헤더에서 한 번 읽도록 정리했다. 이동 시간만 저장된 일정에는 ‘예상 이동 시간’, ‘경로가 없어요’, ‘경로 설정’을 각각 정보, 상태, 동작에 사용했다. 캘린더 → 공유함 → 받은 일정에서는 ‘내 이동 경로’ 위의 ‘이동 계획’을 덜어냈다. [경로 시트 전후](../../output/copy-followup-20261204/compare-detail-expanded.png) · [받은 일정 상세 전후](../../output/copy-followup-20261204/compare-received-detail.png)
- 캘린더 → 공유함 → 필터의 일정 정렬 이름을 실제 기준인 ‘일정 시작순’으로 바꾸고 정렬 설명의 반복을 줄였다. 캘린더 탭에서는 빈 상태와 겹치는 0개 표기를 숨기고 ‘전체 관리’를 ‘캘린더 관리’로 구체화했다. [필터 전후](../../output/copy-followup-20261204/compare-inbox-filter.png) · [캘린더 탭 전후](../../output/copy-followup-20261204/compare-inbox-calendar.png)
- 온보딩 → 캘린더 선택 → 동의 → 일정 선택 → 카테고리 → 완료에서, 건너뛰기 버튼의 범위를 ‘가져오기’로 명시했다. 동의 화면은 원본을 그대로 두고 선택한 일정만 복사한다는 내용을 상단에 한 번만 두었다. 체크 전후에도 다음 행동의 이름을 유지했다. 저장 화면에서는 몇 개의 캘린더에서 몇 개의 일정을 가져오는지 문장으로 표시했다. [첫 화면 전후](../../output/copy-followup-20261204/compare-onboarding-intro.png) · [캘린더 선택 전후](../../output/copy-followup-20261204/compare-onboarding-provider.png) · [동의 전후](../../output/copy-followup-20261204/compare-onboarding-permission.png) · [카테고리 전후](../../output/copy-followup-20261204/compare-onboarding-category.png) · [완료 화면](../../output/copy-followup-20261204/after-onboarding-complete.png)
- Oh My Design과 DESIGN.md로 같은 정보를 반복하는지 확인하고, Impeccable과 UI/UX Pro Max로 행동 이름, 빈 상태, 줄바꿈, 동의 전후를 살폈다. Lucian UX/UI의 단계별 입력과 동의 구조, Libraries.dev의 상태 피드백 기준을 검토했다. omd:designer-review와 omd:final-qa 단계에서 캡처의 정보 순서, 테마, 액션 이름과 잘림을 비교했다.
- iPhone 17 Pro iOS 27 독립 시뮬레이터에서 수정 전후 동일한 진입 경로를 밟았다. 테스트 계정으로 각 빌드에서 Apple 캘린더의 공휴일 일정 하나를 가져와 완료 후 캘린더로 돌아갔다. 캡처는 라이트 테마와 일반 글자 크기다. Google 계정 연동은 이번 실기 흐름과 별도로 코드 기준으로 확인했다. TypeScript, 관련 Jest 26개 스위트 147개 테스트, `git diff --check`를 통과했다.

### 12월 4일 iOS 빠른 일정 생성 위젯

- 홈 화면 소형과 잠금 화면 원형·직사각형에 ‘빠른 일정 생성’을 추가했다. 홈 화면은 파란색 Ionicons `flash-outline`, 동작 이름, 사용 가능한 입력 방식만 표시한다. 잠금 화면 원형은 번개 아이콘, 직사각형은 번개 아이콘과 동작 이름을 시스템 색상으로 표시한다. 두 잠금 화면 형태 모두 VoiceOver에서 동작 이름을 읽는다.
- 위젯 전체를 누르면 캘린더에 내장된 빠른 일정 입력창이 열린다. 쓰기 권한을 기존 앱과 같은 방식으로 확인한다. 이미 열려 있는 작성 폼은 위젯을 다시 눌러도 닫히지 않는다.
- Oh My Design과 DESIGN.md로 기존 일정 위젯과 빠른 일정 동작의 일관성을 맞췄다. Impeccable·UI/UX Pro Max 기준으로 단일 동작, 터치 영역, VoiceOver 이름을 검토했다. Lucian UX/UI와 Libraries.dev의 진행 피드백 기준을 확인하고 고정 위젯에는 상태 애니메이션을 추가하지 않았다. WidgetKit에서 홈·잠금 화면의 시스템 색상과 가족별 표시를 구현했다.
- 독립 iPhone 17 Pro 시뮬레이터(iOS 27)에서 홈 화면 편집 → 위젯 추가 → NoLate → 빠른 일정 생성 소형을 배치했다. 잠금 화면 사용자화 → 위젯 추가 → NoLate에서 직사각형과 원형을 배치했다. 세 위젯을 각각 눌러 ‘빠른 일정’의 텍스트 입력칸이 열리는 것을 확인했다. 직사각형은 앱 종료 상태에서도 확인했다. [홈·잠금 화면 캡처](../../output/quick-widget-20261204/home-and-lock.png) · [잠금 화면에서 열린 입력창](../../output/quick-widget-20261204/opened-from-lock-rectangle.png)
- iOS WidgetKit Release 시뮬레이터 타깃 빌드, TypeScript 검사, 위젯·빠른 일정 Jest 4개 스위트 54개 테스트와 `git diff --check`를 통과했다.
- 홈 화면 기본색과 다크 모드에서 제목, 입력 방식과 아이콘을 읽을 수 있는지 확인했다. [홈 화면 다크 모드](../../output/quick-widget-20261204/home-dark.png)

### 12월 4일 빠른 일정 중형 위젯과 작성 재개

- LiveNote 참고 이미지의 좌우 구성을 홈 화면 중형 위젯에 적용했다. 왼쪽에서 다음 일정과 권장 출발 시간을 읽고 해당 일정으로 이동한다. 오른쪽은 Ionicons 번개와 ‘빠른 일정 생성’으로 기존 작성창을 연다.
- 잠금 화면의 작성 카드는 입력 내용이 있을 때 시작한다. ‘작성 중인 일정’과 ‘이어서 작성’만 표시하고 일정 제목, 장소, 메모는 앱 내부에서 복원한다. 저장하거나 작성을 취소하면 카드를 닫는다.
- Oh My Design과 DESIGN.md로 다음 일정과 출발 시간의 위계를 유지했다. UI/UX Pro Max와 Impeccable을 적용해 두 동작의 위치, 터치 영역과 문구를 점검했다. Lucian UX/UI의 상태별 동작과 Libraries.dev의 피드백 패턴을 비교해 작성 상태는 시스템 Live Activity로 표현했다.
- omd:designer-review와 omd:final-qa 검토에서 같은 날을 가리키는 날짜가 일정과 권장 출발에 반복되어 작은 위젯에서 두 줄로 밀리는 것을 확인했다. 두 날짜가 같으면 권장 출발에는 시각만 표시하고, 자정을 넘는 경로는 출발 날짜도 표시한다.
- iPhone 17 Pro 시뮬레이터(iOS 27)에서 홈 화면 편집 → 위젯 추가 → NoLate → 빠른 일정 생성 중형을 배치했다. 카드 왼쪽에서 다음 일정 상세로, 오른쪽에서 빠른 일정 입력으로 들어갔다. 경로가 설정된 일정에는 ‘권장 출발 09:10’이 한 줄로 표시됐다. [홈과 잠금 화면](../../output/resume-widget-20261204/home-and-lock.png) · [전후 비교](../../output/resume-widget-20261204/before-and-after.png)
- 빠른 일정 입력 → 잠금 화면 → ‘이어서 작성’에서 앱이 실행 중일 때와 종료됐을 때 같은 입력을 복원했다. 작성 취소와 일정 저장을 각각 실행해 로컬 초안과 잠금 화면 카드가 사라지는 것을 확인했다. [앱 종료 후 복원](../../output/resume-widget-20261204/draft-resumed.png) · [작성 취소 후](../../output/resume-widget-20261204/draft-cleared.png) · [일정 저장 후](../../output/resume-widget-20261204/draft-saved-lock.png)
- Release 시뮬레이터 앱·위젯 빌드, TypeScript 검사, 관련 Jest 13개 스위트 151개 테스트와 `git diff --check`를 통과했다.

### 12월 4일 빠른 일정 위젯 미니 달력

- 첨부된 잠금 화면의 왼쪽 7열 달력과 오른쪽 작성 영역을 홈 화면 중형 위젯과 잠금 화면 카드에 적용했다. 이전 홈 위젯의 일정 요약과 잠금 화면의 한 줄 카드 대신 오늘 날짜를 파란색으로 표시하고, 얇은 구분선 옆에 연필과 작성 동작을 배치했다. 기존 ‘다음 일정과 출발’ 위젯에서 권장 출발 시각을 확인할 수 있다.
- ‘보기 설정 → 잠금 화면 달력’을 켜면 작성 전에도 새 일정을 열 수 있다. 초안이 생기면 오른쪽에 ‘이어서 작성’이 표시되고, 저장하거나 취소하면 같은 카드의 ‘새 일정 쓰기’로 돌아간다. 잠금 화면 카드의 월간 달력에는 일정 제목이나 초안 내용이 들어가지 않는다.
- Oh My Design과 DESIGN.md로 오늘 표시와 Ionicons 사용을 맞췄다. UI/UX Pro Max의 터치 영역 기준과 Impeccable의 정보 위계를 적용해 달력과 작성 영역을 각각 한 번에 누를 수 있도록 구성했다. Lucian UX/UI #431의 7열 요일·날짜 정렬을 참고했다. Libraries.dev의 피드백 기준에 따라 별도 모션 없이 실제 작성 상태가 문구에 반영된다.
- iPhone 17 Pro 시뮬레이터(iOS 27)에서 홈 화면 중형 위젯의 달력과 빠른 일정이 각각 열리는 것을 확인했다. 캘린더 하단 → 캘린더 선택 → 보기 설정 → 잠금 화면 달력에서 카드를 켰다. 잠금 화면에서 새 일정을 열고, 앱을 종료한 뒤 같은 초안을 복원했다. 작성을 취소하면 달력 카드의 오른쪽이 ‘새 일정 쓰기’로 돌아갔고, 설정을 끄면 카드가 사라졌다. [홈과 잠금 화면](../../output/mini-calendar-widget-20261204/home-and-lock.png) · [참고 이미지와 잠금 화면 전후](../../output/mini-calendar-widget-20261204/lock-reference-comparison.png) · [초안 복원](../../output/mini-calendar-widget-20261204/draft-restored.png)
- omd:designer-review와 omd:final-qa로 좌우 비율, 날짜 정렬, 배경 투명도, 일반 글자 크기의 문구와 진입 동작을 전후 캡처에서 확인했다. 설정에서 작동 범위를 표시하고 켜기와 끄기에 각각 최소 44pt 터치 높이를 적용했다. Release 시뮬레이터 빌드, TypeScript 검사, 관련 Jest 14개 스위트 153개 테스트, `git diff --check`를 통과했다.

### 12월 4일 빠른 일정 위젯 입력 방식 선택

- 홈 중형과 잠금 화면 카드의 오른쪽에 텍스트, 사진, 음성을 세로 목록으로 배치했다. 큰 배경과 별도 화살표를 걷어내고 아이콘과 글자를 한 줄에 놓았다. 왼쪽 연월과 오른쪽 제목을 같은 높이에 맞췄다. 오늘 표시는 홈 화면에서 옅은 NoLate 파랑, 잠금 화면에서 밝은 바탕과 어두운 숫자로 표시한다.
- 위젯의 세 항목은 기존 빠른 일정 작성 화면의 해당 탭을 바로 연다. 사진 선택과 음성 녹음은 작성 화면의 버튼에서 시작한다. 잠금 화면에서 작성 중인 일정이 있으면 ‘이어서 작성’으로 복원한다.
- Oh My Design과 DESIGN.md로 정보 위계, 왼쪽 달력 구조와 Ionicons outline을 맞췄다. UI/UX Pro Max로 세로 터치 영역과 글자 대비를, Impeccable로 회색 버튼 묶음과 반복되던 시각 요소를 검토했다. Lucian UX/UI #431의 달력 정렬을 참고하고, Libraries.dev의 피드백 기준에 따라 입력 버튼은 시스템 진입 동작을 사용했다.

### 12월 4일 빠른 일정 위젯 달력 중심 구성

- 홈 중형과 잠금 화면 카드에서 간격과 구분선을 제외한 폭을 달력 80%, 빠른 일정 20%로 배분했다. 요일과 날짜 글자를 키우고 입력 방식 선택을 빠른 일정 버튼 뒤에 두었다. 좁은 위젯에서도 버튼 너비는 44pt 이상이다.
- 빠른 일정 버튼이 열면 텍스트, 사진, 음성을 단일 목록으로 표시한다. 항목을 누르면 빠른 일정의 해당 입력 탭에 들어간다. 잠금 화면에 초안이 있으면 ‘이어서 작성’으로 해당 작성 내용을 연다.
- Oh My Design과 DESIGN.md로 오늘 표시와 구분선을 적용했다. Impeccable과 UI/UX Pro Max 기준으로 위젯 한 화면에서 달력과 빠른 일정의 우선순위를 나누고 입력 선택의 터치 영역을 확보했다. Lucian UX/UI의 요일·날짜 정렬과 Libraries.dev의 피드백 기준을 참고했다.
- iPhone 17 Pro 시뮬레이터(iOS 27)의 홈 중형과 잠금 화면 카드에서 8:2 배치와 입력 방식 선택을 확인했다. 홈 화면에서 세 가지 방식을 각각 열었고, 잠금 화면에서는 텍스트 작성 후 ‘이어서 작성’이 입력 선택 화면을 건너뛰고 같은 초안을 여는 것을 확인했다. omd:designer-review와 omd:final-qa 검토에서 밝은 테마의 입력 아이콘 대비를 발견해 빠른 일정의 파란색으로 조정했다. [실제 위젯과 입력 선택](../../output/widget-calendar-focus-20261204/widget-and-picker.png) · [초안 다시 열기](../../output/widget-calendar-focus-20261204/resume-draft.png)
- Release 시뮬레이터 빌드, TypeScript 검사, 관련 Jest 14개 스위트 157개 테스트와 `git diff --check`를 통과했다.

### 12월 4일 Siri 빠른 일정과 캘린더 첫 화면

- 캘린더 선택 → 보기 설정에 상세형과 목록형을 표시한다. 기존 저장 값이 스택형 또는 내부 주간 값이면 첫 실행에서 상세형으로 전환해 저장한다. 목록형은 다음 실행에서도 복원한다. 상세형의 선택일 시트는 기존 방식으로 펼치고 접을 수 있다.
- iOS 단축어 → 보관함 → NoLate → ‘빠른 일정 열기’에서 캘린더의 빠른 일정 입력 선택 모달을 연다. ‘말로 일정 추가’가 받은 문장은 앱 내 일정 미리보기로 보낸다. 두 단축어는 iOS 로컬 기기 인증을 사용한다. 일정은 사용자가 미리보기에서 확인한 뒤 저장한다.
- Oh My Design과 DESIGN.md로 보기 이름과 선택 색상을 맞췄다. UI/UX Pro Max와 Impeccable을 적용해 두 선택지의 폭, 선택 상태, 스크롤과 접근성 동작을 확인했다. Lucian UX/UI의 선택 상태와 Libraries.dev의 상호작용 피드백을 검토해 기존 선택 컴포넌트와 시스템 전환을 사용했다. omd:designer-review와 omd:final-qa로 캘린더 첫 화면, 보기 설정, 입력 방식 선택을 실제 캡처에서 확인했다.
- iPhone 17 Pro 시뮬레이터(iOS 27)에서 이전 앱으로 스택형을 저장한 뒤 업데이트 앱을 실행해 상세형 전환을 확인했다. 변경된 보기 설정에서 목록형을 선택하고 앱 종료 후 다시 열어 복원을 확인했다. [캘린더 전후](../../output/siri-quick-schedule-20261204/calendar-compare.png) · [보기 설정 전후](../../output/siri-quick-schedule-20261204/settings-compare.png)
- 같은 시뮬레이터의 iOS 단축어 앱에서 NoLate ‘빠른 일정 열기’를 앱 실행 중과 종료 상태에서 각각 실행했다. ‘말로 일정 추가’는 시스템 입력에서 테스트 문장을 받아 앱 미리보기에 날짜와 시간을 표시하고, 격리 테스트 서버에 일정을 저장했다. 실제 잠금 상태 Siri 음성 호출과 생체 인증은 실기기 검증이 남아 있다. [단축어에서 미리보기까지](../../output/siri-quick-schedule-20261204/shortcut-flow.png) · [일정 저장 완료](../../output/siri-quick-schedule-20261204/shortcut-saved.png)
- Release iOS 시뮬레이터 빌드, 한국어 App Shortcut 문구 생성, TypeScript 검사와 관련 Jest 17개 스위트 289개 테스트를 통과했다.

### 12월 4일 위젯에서 빠른 일정 탭 바로 열기

- 홈 화면과 잠금 화면의 빠른 일정은 캘린더 상단 ＋ → 빠른 일정 생성과 같은 작성 모달을 연다. 처음에는 텍스트 입력이 보이고, 같은 줄에서 사진과 음성으로 전환한다. 작성 중인 초안은 같은 모달에서 복원된다. 이전 위젯 링크도 기존 작성 모달로 연결한다.
- 위젯의 별도 입력 방식 선택창과 iOS 단축어 등록을 제거했다. 홈 화면 위젯과 잠금 화면 카드에서 NoLate를 직접 연다.
- 캘린더와 빠른 일정의 상단 카테고리 경고를 제거했다. 캘린더 필터와 요일 줄의 위치가 조회 상태에 따라 움직이지 않는다. 저장에 사용할 카테고리가 없고 조회도 실패했을 때는 저장 동작에서 ‘다시 불러오기’를 제공한다.
- Oh My Design과 DESIGN.md로 기존 입력 탭과 조작 위치를 확인했다. UI/UX Pro Max의 오류 회복 기준과 Impeccable의 정보 위계를 적용해 카테고리 오류를 관련 동작으로 옮겼다. Lucian UX/UI #416의 3분할 입력 전환을 참고해 기존의 선택 상태를 사용했다. Libraries.dev의 피드백 기준을 검토해 위젯 진입에는 기존 모달 전환과 음성 탭 효과를 사용했다.
- iPhone 17 Pro 시뮬레이터(iOS 27)에서 캘린더 상단 ＋ → 빠른 일정 생성, 홈 화면 중형 위젯 → 빠른 일정, 잠금 화면 달력 카드와 원형 위젯 → 빠른 일정을 실제로 눌렀다. 모두 같은 텍스트 탭이 열렸고, 사진·음성 탭을 확인했다. 잠금 화면의 ‘이어서 작성’에서 앱을 종료한 뒤에도 입력 문장이 복원됐다. [빠른 일정 전후와 앱 내 진입](../../output/direct-quick-schedule-20261204/quick-schedule-compare.png) · [잠금 화면 진입](../../output/direct-quick-schedule-20261204/lock-entry.png) · [사진](../../output/direct-quick-schedule-20261204/photo-tab.png) · [음성](../../output/direct-quick-schedule-20261204/voice-tab.png) · [초안 복원](../../output/direct-quick-schedule-20261204/restored-draft.png)
- omd:designer-review와 omd:final-qa로 기존 탭의 터치 영역과 선택 대비, 조회 실패 시 캘린더 위계, 앱과 위젯의 결과 일치를 검토했다. 테스트 서버가 중단된 상태에서 캘린더 상단에 오류 배너가 나오지 않는 것을 확인했다. Release iOS 시뮬레이터 빌드, TypeScript 검사, 관련 Jest 16개 스위트 190개 테스트와 `git diff --check`를 통과했다. [캘린더 전후](../../output/direct-quick-schedule-20261204/calendar-compare.png)

### 12월 4일 상세형 일정 시트의 선택 주 고정

- 시트가 움직일 때 월 격자의 클리핑 높이를 줄이지 않는다. 선택된 주는 요일 아래까지 선명하게 이동하고, 앞뒤 주에만 블러와 배경 페이드를 적용한다. 펼치면 선택된 주의 7일을 표시하고, 접으면 월 전체가 돌아온다.
- Oh My Design과 DESIGN.md로 요일 아래 한 주 배치를 확인했다. UI/UX Pro Max와 Impeccable에 따라 드래그 진행률로 시트와 달력을 함께 움직이고, 동작 줄이기에서는 애니메이션 없이 같은 최종 상태를 표시한다. Lucian UX/UI #466의 주변 요소가 흐려지며 물러나는 방식을 참고했다. Libraries.dev의 효과 배치 기준으로 기존 iOS 블러를 주변 주 영역에만 적용했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 캘린더 → 상세형 → 날짜 선택 → 일정 시트 손잡이 드래그를 검토했다. 첫 주와 마지막 주에서 펼친 뒤 날짜 7칸이 유지되고, 시트를 내리면 다른 주 날짜를 다시 누를 수 있는 것을 확인했다. 일정이 있는 날과 다크 테마도 확인했다. [접힘·전환·펼침](../../output/agenda-week-visibility-20261204/week-states.png) · [전환 영상](../../output/agenda-week-visibility-20261204/week-transition.mp4) · [다크 테마](../../output/agenda-week-visibility-20261204/after-dark-expanded.png)
- TypeScript 검사, 관련 Jest 4개 스위트 211개 테스트, `git diff --check`를 통과했다.

### 12월 4일 공통 로딩 카드

- 앱 시작, 일정 불러오기·분석, 지도 및 경로 조회, 공유·캘린더 가져오기에 기존 파란 NoLate 출발 카드를 사용한다. 카드가 가볍게 좌우로 기울며 밝은 띠가 한 번 지나간다. 다음 반복 전에는 정면에서 잠시 쉰다. 시스템 동작 줄이기에서는 같은 카드를 정지 상태로 보여 준다.
- 로그인, 일정 저장, 경로 열기, 링크 해제 등 버튼 안의 로고를 걷어냈다. 처리 중에는 제목을 짧은 상태 문구로 바꾸고, 아이콘만 있는 조작은 기존 아이콘과 비활성 상태를 유지한다. 목록이나 결과를 기다리는 로딩은 결과가 들어갈 영역에서 표시한다.
- Oh My Design과 DESIGN.md로 기존 로고와 상태 위치를 맞췄다. UI/UX Pro Max, Impeccable, UI Craft로 고정된 영역 안의 전환과 동작 줄이기를 점검했다. Lucian UX/UI의 로딩 카드 상태와 Libraries.dev의 빛이 지나가는 동작을 참고해 React Native 애니메이션으로 구현했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 로그인 처리 중 버튼, 빠른 일정 → 일정 미리보기 로딩의 재현 경로, 공통 로딩의 라이트·다크 테마를 확인했다. [로그인 버튼 전후](../../output/loading-card-20261204/button-compare.png) · [빠른 일정 로딩 영상](../../output/loading-card-20261204/loading-motion.mp4) · [라이트](../../output/loading-card-20261204/loading-card-light.png) · [다크](../../output/loading-card-20261204/loading-card-dark.png)
- TypeScript 검사, 관련 Jest 17개 스위트 271개 테스트와 `git diff --check`를 통과했다. 시뮬레이터에는 확인용 화면의 제한을 되돌린 일반 실행용 번들을 다시 설치했다.

### 12월 5일 로딩 카드 모션 강화

- 공통 NoLate 로고가 작게 눌렸다가 위로 튀어 오르며 입체적으로 회전한다. 대각선으로 빛이 지나가고 큰 로고에서는 파란 조각 세 개가 짧게 퍼진다. 모션은 1.56초 주기로 반복하며, 정면에 잠시 머무는 구간이 있다. 로고 주변 레이아웃은 고정하고 시스템 동작 줄이기에서는 기존 파란 로고를 정지 상태로 표시한다.
- Oh My Design과 DESIGN.md로 파란 출발 마크를 유지했다. UI/UX Pro Max와 Impeccable로 움직임의 가시성, 정지 구간과 동작 줄이기를 확인했다. Lucian UX/UI #384의 탄력을 참고하고 Libraries.dev의 빛 효과를 기존 로딩 컴포넌트에 적용했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 캘린더 → 빠른 일정 → 일정 미리보기 로딩 재현 화면을 밝은 테마와 어두운 테마에서 검토했다. 이전 영상의 로고 세로 이동은 0.2pt였고, 변경 영상은 밝은 테마 23.1pt, 어두운 테마 22.6pt였다. [라이트 영상](../../output/loading-card-motion-20261205/motion-light.mp4) · [다크 영상](../../output/loading-card-motion-20261205/motion-dark.mp4)
- TypeScript 검사, 관련 Jest 4개 스위트 104개 테스트와 `git diff --check`를 통과했다. 촬영 후 시뮬레이터에 일반 실행용 번들을 다시 설치했다.

### 12월 5일 로딩 여백과 작업별 모션

- 빠른 일정 미리보기와 저장의 로고·문구 간격을 10pt에서 24pt로 넓혔다. 공통 로딩과 캘린더 가져오기의 큰 로고에도 24pt, 중간 로고에는 12pt를 적용했다. 문구는 카드가 움직이는 동안 같은 위치에 둔다.
- 앱 시작은 카드가 솟아오르며 파란 빛이 퍼지고, 일정 분석은 카드가 깊게 회전하며 밝은 빛이 지나간다. 경로 조회는 카드가 옆으로 나아가고, 캘린더 가져오기는 부드럽게 빛이 퍼진다. 일정 저장은 카드가 아래로 내려앉으면서 빛이 지나간다. 공유와 일반 새로고침에는 캘린더와 같은 느린 모션을 적용했다. 동작 줄이기는 정적인 파란 로고를 표시한다.
- Oh My Design과 DESIGN.md로 같은 로고와 간격 기준을 적용했다. UI/UX Pro Max와 Impeccable로 상태별 움직임, 문구의 고정 위치, 동작 줄이기를 검토했다. Lucian UX/UI #079의 빛이 지나가는 방식, #080의 빛이 퍼지는 방식과 Libraries.dev Border Beam의 빛 표현을 참고했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 빠른 일정 → 일정 미리보기 로딩 재현 화면과 보호된 iOS 모션 비교 화면을 검토했다. 비교 화면에서 앱 시작·일정 분석·저장·경로 조회·캘린더 가져오기를 밝은 테마와 어두운 테마로 촬영했다. [로고와 문구 전후](../../output/loading-variants-20261205/spacing-compare.png) · [라이트 영상](../../output/loading-variants-20261205/variants-light.mp4) · [다크 영상](../../output/loading-variants-20261205/variants-dark.mp4)
- TypeScript 검사, 관련 Jest 15개 스위트 152개 테스트와 `git diff --check`를 통과했다. 촬영 후 일반 실행용 번들을 다시 설치했다.

### 12월 5일 일정 미리보기 로딩 크기와 작업별 움직임

- 일정 미리보기 로고를 82pt에서 120pt로 키웠다. 가로 약 206pt의 스캔 영역 안에서 로고는 중앙에 고정하고 파란 스캔선이 위에서 아래로 움직인다. 모션 영역과 문구 사이에 24pt를 두고 작은 화면 높이와 큰 글자에서는 96pt 로고를 사용한다.
- 앱 시작은 카드가 옆에서 펼쳐지고, 경로를 조회할 때는 경로선 위로 점이 이동한다. 캘린더 가져오기는 원형 파동 두 개가 순서대로 퍼지고, 일정 저장은 카드가 포개진다. iOS 동작 줄이기는 정지 로고만 표시한다.
- Oh My Design과 DESIGN.md의 색·간격을 적용했다. UI/UX Pro Max와 Impeccable로 각 화면의 중심 모션과 축소 상태를 확인했다. Lucian UX/UI #186의 스캔, #080의 파동과 Libraries.dev의 상태별 모션 기준을 참고했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 빠른 일정 → 일정 미리보기 재현 화면과 작업별 모션 비교 화면을 검토했다. [미리보기 전후](../../output/loading-stage-20261205/preview-compare.png) · [미리보기 영상](../../output/loading-stage-20261205/quick-light.mp4) · [라이트 모션 비교](../../output/loading-stage-20261205/variants-light.mp4) · [다크 모션 비교](../../output/loading-stage-20261205/variants-dark.mp4)

### 12월 5일 월간 상세형 달력과 시간 일정 표시

- 첨부된 NoLate 화면에서 펼친 주 전체에 파란 면이 칠해졌고, 음력 글자가 선택 원과 일정 제목 사이를 채웠다. 주 전체 배경과 음력 표시를 제거하고 선택 날짜의 원, 일정 제목, 공휴일 이름을 표시한다. 시트를 펼칠 때 선택 주가 남는 동작은 유지한다.
- 월간 상세형 시트의 일정은 `location-outline` 아이콘과 도착지를 보여 준다. `출발지 → 도착지` 형태로 저장한 기존 위치 문자열도 목록에서는 도착지만 읽고, 권장 출발 시각은 도착지 옆 또는 다음 줄에 표시한다. 현재 시각은 오늘의 펼친 시트에서 시간 일정 순서에 맞춰 붉은 점과 선으로 표시한다. 분 경계와 앱 복귀 시각에 갱신한다.
- Oh My Design과 DESIGN.md로 날짜와 장소의 위계를 조정하고, UI/UX Pro Max와 Impeccable로 여러 줄 위치·시각 배치와 VoiceOver 그룹을 확인했다. Lucian UX/UI의 일정 행 정렬과 Libraries.dev의 상태 피드백 기준을 참고했다. 제공된 LiveNote 캡처에서 현재 시각 선과 위치 아이콘을 참고했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 캘린더 상세형 → 오늘 → 시트 펼치기를 밝은 테마와 어두운 테마에서 확인했다. 다른 날짜와 접힌 월간도 확인했다. 비교 이미지의 왼쪽은 사용자 첨부 화면이며 오른쪽은 앱에 입력한 별도 검증 일정이다. [첨부 화면과 변경 화면 비교](../../output/calendar-now-line-20261205/agenda-compare.png) · [라이트](../../output/calendar-now-line-20261205/after-light.png) · [접힌 월간](../../output/calendar-now-line-20261205/month-light.png) · [다른 날짜](../../output/calendar-now-line-20261205/other-day-light.png)
- 로딩과 캘린더 변경의 TypeScript 검사, 관련 Jest 18개 스위트 275개 테스트와 `git diff --check`를 통과했다.

### 12월 5일 월간 캡처의 상단 조작과 캘린더 필터 일치

- 직전 검증 캡처에서 검색 왼쪽에 보이던 보기 방식 버튼은 검증 화면이 네이티브 도구막대의 기존 기본값을 사용하면서 나타났다. 월간 검증 화면에도 보기 버튼을 끄도록 명시했다. 실제 앱과 같은 필터 줄을 재사용하고, 하단 캘린더의 보기 설정에서 상세형·목록형을 선택하게 했다.
- Oh My Design과 DESIGN.md로 검색·추가, 필터 줄, 보기 설정의 위치를 맞췄다. UI/UX Pro Max와 Impeccable로 44pt 터치 영역과 선택 상태를 확인했다. Lucian UX/UI #039의 선택 표시와 Libraries.dev의 상태 피드백 기준을 검토한 뒤 기존 필터 어포던스와 네이티브 전환을 적용했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 실제 앱 → 월간 → 개인 필터 → 하단 캘린더 → 보기 설정을 확인했다. 같은 시뮬레이터의 검증 일정에서 전체·개인·팀 일정 필터를 눌러 월간과 일정 시트의 내용이 함께 바뀌는 것을 확인했다. [이전 검증 화면과 수정 후](../../output/calendar-toolbar-parity-20261205/toolbar-compare.png) · [공유 캘린더 필터](../../output/calendar-toolbar-parity-20261205/fixed-shared-dark.png) · [실제 앱 보기 설정](../../output/calendar-toolbar-parity-20261205/app-view-settings.png)
- TypeScript 검사, 관련 Jest 8개 스위트 75개 테스트와 `git diff --check`를 통과했다.

### 12월 5일 일정 도착지와 권장 출발 정렬

- 도착지와 권장 출발의 첫 줄을 같은 높이에 맞췄다. 위치 핀은 왼쪽에 고정하고, 한 줄에 들어가지 않는 권장 출발은 도착지 글자가 시작되는 위치에서 다음 줄로 이어진다.
- Oh My Design과 DESIGN.md의 여백과 시각 위계를 적용했다. UI/UX Pro Max와 Impeccable로 긴 도착지의 줄바꿈을 확인했다. Lucian UX/UI #059의 일정 메타데이터 배치와 Libraries.dev의 효과 배치 기준을 검토하고 기존 정적 텍스트 표시를 사용했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 캘린더 상세형 → 오늘 → 일정 시트 펼치기에서 밝은 테마와 어두운 테마를 확인했다. 한 줄의 두 문구는 세로 좌표가 같았고, 줄바꿈 시 두 문구의 시작 가로 좌표가 같았다. [정렬 전후](../../output/calendar-departure-alignment-20261205/row-compare.png) · [긴 도착지와 짧은 도착지](../../output/calendar-departure-alignment-20261205/after-dark.png)
- TypeScript 검사, 관련 Jest 5개 스위트 68개 테스트와 `git diff --check`를 통과했다.

### 12월 5일 캘린더 출발 권장 문구

- 권장 시각을 ‘오후 4:02 출발 권장’처럼 시각부터 읽도록 바꿨다. 월간 일정 시트의 파란색은 시각에만 적용하고 ‘출발 권장’은 회색으로 표시한다. VoiceOver도 같은 순서로 읽는다.
- Oh My Design과 DESIGN.md로 글자 위계를 적용했다. UI/UX Pro Max와 Impeccable로 짧은 문구와 여러 줄 표시를 검토했다. Lucian UX/UI #059의 일정 메타데이터와 Libraries.dev의 시각 피드백 기준을 확인하고 정적 텍스트 강조를 사용했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 캘린더 상세형 → 오늘 → 일정 시트 펼치기에서 밝은 테마와 어두운 테마를 확인했다. 짧은 도착지에서는 한 줄에 표시되고 긴 도착지에서는 다음 줄이 도착지 글자와 정렬됐다. [일정 행 캡처](../../output/calendar-departure-copy-20261205/departure-copy.png) · [라이트 화면](../../output/calendar-departure-copy-20261205/after-light.png)
- TypeScript 검사, 관련 Jest 2개 스위트 54개 테스트와 `git diff --check`를 통과했다.

### 12월 5일 월간 일정 도착지 한 줄 표시

- 도착지와 출발 권장 시각을 같은 줄에 표시한다. 공간이 부족하면 길이가 가변적인 도착지에 말줄임표를 적용한다. 일정 상세와 VoiceOver에서 도착지 전체를 확인할 수 있다.
- Oh My Design과 DESIGN.md로 시각의 우선순위를 반영했다. UI/UX Pro Max와 Impeccable로 긴 이름의 축약과 전체 이름의 접근성을 점검했다. Lucian UX/UI #059의 일정 메타데이터와 Libraries.dev의 상태 표시 기준을 검토했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 캘린더 상세형 → 오늘 → 일정 시트 펼치기에서 짧은 도착지와 긴 도착지를 밝은 테마와 어두운 테마로 확인했다. 두 경우 모두 출발 권장 시각이 도착지와 같은 줄에 표시됐다. [일정 행 캡처](../../output/calendar-departure-single-line-20261205/single-line.png) · [라이트 화면](../../output/calendar-departure-single-line-20261205/after-light.png)
- TypeScript 검사, 관련 Jest 2개 스위트 54개 테스트와 `git diff --check`를 통과했다.

### 12월 5일 월간 일정 출발 시각 열 정렬

- 출발 권장 문구를 오른쪽 112pt 열에 두고, 글자 크기 설정에 맞춰 폭을 조정한다. 도착지 길이와 관계없이 같은 위치에서 시각이 시작된다. 공간이 부족하면 도착지 끝을 줄인다.
- Oh My Design과 DESIGN.md로 시간 정보의 위계를 확인했다. UI/UX Pro Max와 Impeccable로 열 정렬과 가변 너비를 검토했다. Lucian UX/UI #059의 일정 메타데이터 배치와 Libraries.dev의 상태 표시 기준을 확인했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 캘린더 상세형 → 오늘 → 일정 시트 펼치기에서 밝은 테마와 어두운 테마를 검토했다. 짧은 도착지와 긴 도착지, 한 자리와 두 자리 시각을 함께 표시했을 때 두 시각의 시작 위치가 같았다. [출발 시각 열 캡처](../../output/calendar-departure-column-20261205/departure-column.png) · [라이트 화면](../../output/calendar-departure-column-20261205/after-light.png)
- TypeScript 검사, 관련 Jest 2개 스위트 54개 테스트와 `git diff --check`를 통과했다.

### 12월 6일 접힌 일정 시트의 현재 시각과 분 전환

- 오늘의 접힌 시트에서 날짜 아래에 현재 시각 선을 고정했다. 펼친 시트에서 시간 일정이 있으면 시각에 맞는 위치에 표시하고, 시간 일정이 없으면 날짜 아래에 표시한다.
- 분이 넘어갈 때 이전 숫자는 위로 빠지고 새 숫자가 아래에서 올라온다. 240ms 동안 같은 움직임에 맞춰 선을 잠깐 밝힌다. 동작 줄이기를 켜거나 여러 분이 지나 앱으로 돌아오면 새 시각을 바로 표시한다.
- Oh My Design과 DESIGN.md로 위치와 색의 기준을 적용했다. UI/UX Pro Max·Impeccable로 시트 상태와 동작 줄이기를 검토했다. Lucian UX/UI #098의 숫자 전환과 Libraries.dev의 짧게 집중되는 모션 기준을 참고했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 캘린더 상세형 → 오늘 → 접기·펼치기와 다른 날짜 선택을 검토했다. 접힌 상태에서 오후 8:34가 8:35로 넘어가는 실제 분 전환을 촬영해 숫자와 선의 중간 프레임을 확인했다. [접힌 상태](../../output/calendar-minute-motion-20261206/collapsed-dark.png) · [펼친 상태](../../output/calendar-minute-motion-20261206/expanded-dark.png) · [분 전환 영상](../../output/calendar-minute-motion-20261206/minute-roll.mp4)
- TypeScript 검사, 관련 Jest 4개 스위트 143개 테스트와 `git diff --check`를 통과했다. 자동 테스트에서 동작 줄이기의 즉시 갱신을 확인했다.

### 12월 6일 일정 시작을 지날 때 현재 시각 선 이동

- 일반적인 분 전환에서는 숫자만 넘어가고, 빨간 선의 위치와 밝기를 고정했다. 펼친 시트에서 일정 시작 시간이 되면 같은 빨간 선이 해당 일정 아래로 280ms 동안 이동한다. iOS 동작 줄이기에서는 위치를 바로 바꾼다.
- Oh My Design과 DESIGN.md로 시간 순서와 선의 위계를 확인했다. UI/UX Pro Max와 Impeccable의 공간 연속성 기준으로 빨간 선과 자리를 바꾸는 일정만 움직이게 했다. Lucian UX/UI #098의 숫자 전환과 Libraries.dev의 한 곳에 집중하는 효과 원칙을 참고했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 캘린더 상세형 → 오늘 → 일정 시트 펼치기에서 실제 분 전환 두 번을 검토했다. 오후 8:42 일정 시작 시 선이 64pt 내려가는 중간 프레임을 확인했다. 8:43에는 숫자가 바뀌는 동안 선 위치가 고정됐고 밝기도 같은 수준을 유지했다. [일정 시작 영상](../../output/calendar-clock-crossing-20261206/crossing.mp4) · [일반 분 전환 영상](../../output/calendar-clock-crossing-20261206/steady.mp4)
- TypeScript 검사, 관련 Jest 4개 스위트 144개 테스트와 `git diff --check`를 통과했다.


### 12월 5일 빠른 일정의 장소 분류와 장소 없는 저장

- “수요일 위클리 리포트 준비”의 활동 문장을 제목으로 보존하고, 장소가 없으면 “장소 (선택) · 미정”으로 표시한다. 장소 부재만으로 저장을 막거나 경로 설정 경고를 붙이지 않는다. 실제로 언급됐지만 불확실한 장소와 빠진 날짜·시각의 확인은 유지한다. 경로 없는 일정에는 출발 알림을 켜지 않는다.
- 기존 DESIGN.md와 omd:apply로 미리보기 구조, 파란 저장 버튼, outline 아이콘을 유지했다. UI UX Pro Max와 Impeccable의 명시적 선택 항목·상태 안내 기준을 적용했다. Lucian UX/UI #434의 빈 입력은 오류가 아닌 idle 상태인 동작을 검토했으며 코드는 가져오지 않았다. Libraries.dev의 짧은 즉시 동작에 효과를 추가하지 않는 원칙과 기존 NoLate 피드백을 유지했다. 장소 라벨은 기존 테마 보조 글자색을 사용한다. 관련 omd:designer-review / omd:final-qa 보고서는 [검토 기록](qa/2026-12-05-location-classification/.reviews/final-qa-round-1.md)에 있다. 기존 다른 라벨 대비와 실제 VoiceOver 검증은 남아 있어 전체 화면 접근성 통과로 기록하지 않았다.
- 사용자 경로: 캘린더 → ＋ → 빠른 일정 → 음성 또는 텍스트 분석 → 일정 미리보기. 독립 iPhone 17 Pro 시뮬레이터(iOS 27)의 DEV 진입은 `nolate:///internal/input-design-preview?panel=quick&step=preview&locationPreview=absent` 및 `locationPreview=present`다. 현재 JS와 기존 Debug native shell에서 로컬 fixture를 렌더했다. [장소 없음·라이트](qa/2026-12-05-location-classification/absent-light.png) · [회사·라이트](qa/2026-12-05-location-classification/present-light.png) · [장소 없음·다크](qa/2026-12-05-location-classification/absent-dark.png) · [회사·다크](qa/2026-12-05-location-classification/present-dark.png). Figma 파일은 변경하지 않았다.
- 프런트엔드 관련 3개 스위트 96개 테스트 및 TypeScript 검사를 통과했다. 백엔드 변경 파일을 기준 HEAD의 격리 worktree에 복사해 분류·기존 파서·AI 병합·Groq 어댑터·reliability 103개 테스트를 통과했다. 원래 작업 폴더의 전체 백엔드 테스트는 다른 변경의 `ScheduleDepartureEtaControllerTest` 컴파일 오류로 실행하지 못했다. 시뮬레이터 캡처는 로컬 fixture이며 실제 음성 인식, 운영 AI 호출, 운영 서버 저장 검증은 아니다. XCTest deep-link 실행은 접근성 로딩에서 멈춰 통과로 세지 않았다.


### 12월 5일 파싱 항목별 근거와 확인 범위

- 서버의 제목·날짜·시간·장소에 확정/언급 없음/확인 필요 상태와 원문 근거를 추가했다. 앱은 상태가 있는 응답에서 해당 항목만 기존 확인 버튼과 편집기로 연결하고, 이전 서버 응답에는 기존 문구 판별을 사용한다. 날짜만 정정하면 시간까지 다시 확인시키지 않는다. 장소가 없으면 그대로 저장하고, 언급됐지만 불분명한 장소는 확인하거나 명시적으로 비울 수 있다.
- omd:apply와 현재 DESIGN.md에 따라 기존 미리보기 구조·색·아이콘·버튼·편집 전환을 유지했다. UI UX Pro Max와 Impeccable의 필드 단위 오류 회복 기준을 적용했다. Lucian UX/UI #434의 빈 값은 idle인 상태 구분을 참고했고 코드를 포팅하지 않았다. Libraries.dev의 짧은 즉시 동작에는 효과를 추가하지 않는 기준을 유지했다. 새 시각 요소·패키지·Figma 변경은 없다.
- 진입 경로는 캘린더 → ＋ → 빠른 일정 → 분석 → 미리보기 → 날짜/시간 확인 → 일정 저장이다. 이 변경은 Jest로 실제 QuickScheduleModal의 렌더와 편집·저장 payload를 확인했다. 새로운 시뮬레이터 캡처나 실기기 검증은 실행하지 않았다. omd:designer-review와 omd:final-qa의 [검토 기록](qa/2026-12-05-parser-field-evidence/.reviews/final-qa-round-1.md)에 기존 화면 대비/VoiceOver의 미검증 범위를 구분했다.
- 백엔드 격리 검증 144개, 앱 관련 테스트 104개와 최종 전체 TypeScript 검사를 통과했다. 고정 평가 66문장에서 근거 없는 장소·시각 추가가 각각 0건이었다. 테스트 대역/로컬 HTTP를 사용했으며 운영 AI·마이크 인식률을 측정한 수치가 아니다. [검증 범위와 재현 명령](qa/2026-12-05-parser-field-evidence/validation.md).


### 12월 5일 규칙 우선 파싱과 AI 호출 범위

- 서버에서 음성 후보 선택을 포함한 모든 AI 호출 전에 원문을 규칙으로 분석한다. 날짜·시간이 없거나 규칙으로 정정한 항목은 기존 입력/확인 흐름으로 보내고, 해석하지 못한 원문 항목만 AI 보완 대상으로 삼는다. AI 응답도 해당 항목에 한해 반영한다.
- 이 변경은 백엔드 호출 정책이며 앱 화면·문구·스타일·상호작용 코드는 바꾸지 않았다. 기존 DESIGN.md의 빠른 일정 미리보기와 확인·저장 구조를 유지한다. 캘린더 → ＋ → 빠른 일정 → 분석 → 미리보기 경로의 기존 필드별 확인 동작을 사용하며, 새 디자인 제안·Figma 변경·시뮬레이터 캡처는 없다.
- 백엔드 격리 테스트 161개와 기존 66문장 reliability gate를 통과했다. 새 테스트는 규칙으로 처리 가능한 문장 13개의 AI 호출이 0회임을 확인하며, 필요한 보완·음성 후보 선택·AI 호출 전 입력 검증도 확인한다. 실제 마이크·운영 AI 호출을 검증한 결과는 아니다.

### 12월 6일 접힌 시트와 펼친 시트의 현재 시각 선

- 오늘 일정 시트의 빨간 선을 접힌 상태와 펼친 상태 모두에서 시간순으로 배치했다. 일정 시작 시각에 도달하면 선이 그 일정 아래로 이동한다. 접힌 시트에서 선이 가려질 때는 필요한 거리만 스크롤하며, 직접 스크롤한 뒤에는 사용자의 위치를 우선한다.
- Oh My Design과 DESIGN.md의 날짜 헤더·시간 열·일정 순서를 적용했다. UI/UX Pro Max와 Impeccable의 동작 줄이기 기준을 반영했다. Lucian UX/UI #098의 숫자 전환과 Libraries.dev의 모션 가이드를 참고해 분 숫자 전환과 선의 이동을 분리했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 캘린더 → 상세형 → 오늘 → 접힌 일정 시트와 펼친 일정 시트를 확인했다. 시뮬레이터 시계의 실제 분 전환에 맞춘 검증용 일정을 사용했다. 시작 시각에서 접근성 트리와 영상의 선 위치를 확인했다. [접힌 시트 영상](../../output/calendar-clock-both-20261206/collapsed.mp4) · [펼친 시트 영상](../../output/calendar-clock-both-20261206/expanded.mp4)
- TypeScript 검사, Jest 4개 스위트 145개 테스트, `git diff --check`를 통과했다. 시뮬레이터는 기본 글자 크기에서 검증했다.

### 12월 6일 로딩 카드와 캘린더 전환

- 앱 시작 카드가 입체적으로 펼쳐질 때 대각선 빛이 카드 표면을 지나가고 옅은 후광이 퍼진다. 일정 미리보기는 넓은 스캔 빛과 카드의 미세한 이동으로 분석 상태를 보여 준다. 일정 저장은 뒤의 두 카드가 좌우로 펼쳐졌다 포개진다. 경로 조회는 움직이는 점에 짧은 빛의 흔적을 더했다. 로고 이미지와 문구의 위치는 각각 기존 에셋과 여백을 따른다.
- 캘린더 → 상세형 → 전체·개인·공유 필터에서는 선택한 칩의 배경이 160ms 동안 나타난다. 온보딩 → 캘린더 가져오기 → 캘린더 선택하기에서는 상단 막대가 새 단계까지 220ms 동안 차고, 이전 단계로 가면 줄어든다. 선택 및 접근성 상태는 즉시 바뀐다. 동작 줄이기에서는 정적인 로고와 즉시 표시되는 필터·진행 막대를 사용한다.
- Oh My Design과 DESIGN.md로 파란 로고와 상태별 위계를 유지했다. UI/UX Pro Max와 Impeccable로 빠른 조작 전환, 고정된 로딩 문구와 동작 줄이기를 적용했다. Lucian UX/UI #052의 카드 표면 빛, #039의 선택 전환, #042의 단계 진행을 참고했다. Libraries.dev의 Border Beam 모션과 짧은 대기 구간 지침을 검토하고 기존 네이티브 애니메이션으로 구현했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 캘린더 → 빠른 일정 → 일정 미리보기 로딩, 공통 로딩 검증 화면, 상세형 필터 선택, 캘린더 가져오기 진입·앞뒤 전환을 확인했다. 밝은 테마와 어두운 테마에서 촬영했고 필터 틴트와 진행 막대의 중간 프레임을 확인했다. 필터의 선택 글자 대비는 밝은 테마 5.61:1 이상, 어두운 테마 8.57:1 이상이다. 로딩은 테스트 상태를 사용했다. [로딩 비교](../../output/motion-polish-20261206/variants-light.mp4) · [다크 모드](../../output/motion-polish-20261206/variants-dark.mp4) · [일정 미리보기](../../output/motion-polish-20261206/quick-dark.mp4) · [캘린더 필터](../../output/motion-polish-20261206/calendar-light.mp4) · [가져오기 단계](../../output/motion-polish-20261206/onboarding-light.mp4)
- TypeScript 검사, Jest 7개 스위트 81개 테스트와 `git diff --check`를 통과했다. 동작 줄이기는 Jest에서 확인했다.

### 12월 6일 로딩 카드의 회전과 반사광 정리

- 앱 시작 로고가 얇은 옆면처럼 보이는 순간과 원형 후광의 장식을 정리했다. 카드가 떠오를 때 그림자가 좁아지고 대각선 반사광이 표면을 지난다. 카드의 최대 좌우 기울기는 28도다. 정면으로 돌아온 뒤에는 다음 반복까지 멈춘다.
- 빠른 일정 미리보기는 로고에 얇은 빛이 위에서 아래로 지나간다. 저장 효과는 색과 깊이가 다른 두 카드가 포개지며, 경로 조회의 빛은 작은 도착점까지 이동한다. 캘린더 가져오기에는 원형 파동 대신 로고와 같은 둥근 사각 윤곽을 적용했다.
- Oh My Design과 DESIGN.md로 파란 에셋과 로고·문구 사이의 간격을 맞췄다. UI/UX Pro Max와 Impeccable로 읽을 수 있는 회전 각도, 모션 사이의 멈춤과 동작 줄이기를 검토했다. Lucian UX/UI #050·#052의 기울기와 표면 빛, Libraries.dev Border Beam의 제한된 광원 범위를 참고해 기존 React Native 애니메이션에 적용했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro의 빠른 일정 → 일정 미리보기 로딩과 공통 로딩 검증 화면을 밝은 테마와 어두운 테마에서 비교했다. 동일 로고, 고정된 제목 위치, 빛이 로고 안쪽을 따라가는 중간 프레임을 확인했다. [로딩 5종 전후](../../output/motion-refine-20261206/variants-light-comparison.mp4) · [일정 미리보기 다크 전후](../../output/motion-refine-20261206/quick-dark-comparison.mp4).
- TypeScript 검사, Jest 6개 스위트 74개 테스트와 `git diff --check`를 통과했다. 동작 줄이기는 Jest에서 확인했다.

### 12월 7일 iPhone 앱 시작 로고

- iPhone에서 NoLate 앱을 콜드 스타트할 때 기존 파란 로고가 두 축으로 기울며 떠오른다. 카드의 밝은 반사광과 뒤쪽의 푸른 빛이 떠오르는 순간에 맞춰 지나간다. iOS 시작 화면 뒤의 네이티브 로딩 뷰에서 한 번 재생한다. Expo의 첫 화면 전환 시점은 그대로 따른다. React 부트스트랩으로 건너갈 때는 동일한 로고를 정지 상태로 이어서 보여 준다. 시스템 동작 줄이기에서는 Core Animation을 시작하지 않는다.
- Oh My Design과 DESIGN.md로 기존 브랜드 에셋과 중앙 위치를 맞췄다. UI/UX Pro Max와 Impeccable로 입체 각도와 빛의 집중점, 첫 화면 진입을 검토했다. Lucian UX/UI #050·#052의 각도에 따른 반사광과 Libraries.dev Border Beam의 국소 광원 패턴을 UIKit과 Core Animation에 맞게 적용했다.
- omd:designer-review와 omd:final-qa에서 iPhone 17 Pro 시뮬레이터의 앱 종료 → 홈 화면의 NoLate 탭 → 시작 로고 → 캘린더를 라이트와 다크 모드로 확인했다. 화면에 붙은 네이티브 로딩 뷰에서 시작하도록 수정한 뒤 두 테마 영상에서 떠오름과 반사광을 확인했다. Release 앱의 실제 시작 속도로 녹화했다. [다크 모드](../../output/startup-logo-20261207/attached-startup-dark.mp4) · [라이트 모드](../../output/startup-logo-20261207/attached-startup-light.mp4)
- Xcode Release 빌드, TypeScript 검사, 관련 Jest 3개 스위트 67개 테스트를 통과했다.

### 12월 7일 시작 로고의 카드 두께

- iPhone 시작 로고에 약 11pt 깊이의 파란 옆면을 더했다. 두 축으로 도는 동안 밝은 앞 모서리에서 진한 뒤쪽으로 명암이 이어지며, 정면에 돌아오면 기존 로고와 같은 위치에서 마무리된다. 반사광과 첫 화면 전환의 타이밍은 기존 흐름을 따른다.
- Oh My Design과 DESIGN.md로 기존 파란 로고를 기준으로 삼았다. UI/UX Pro Max와 Impeccable의 모션·동작 줄이기 기준을 적용했다. Lucian UX/UI #052의 두 축 회전과 Libraries.dev의 국소 반사광을 참고했다. Core Animation의 깊이별 레이어로 iOS 시작 화면에 적용했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터에서 앱 종료 → 홈 화면 NoLate 아이콘 탭 → 로고 회전 → 캘린더를 두 테마로 확인했다. 최대 회전 프레임에서 옆면이 드러나고 정면으로 자연스럽게 돌아왔다. Xcode Release 빌드와 Swift 타입 검사를 통과했다. [라이트 실제 실행](../../output/startup-depth-20261207/startup-light.mp4) · [다크 실제 실행](../../output/startup-depth-20261207/startup-dark.mp4)

### 12월 7일 시작 로고의 입체 심볼

- 시작 카드 위의 N·위치 핀·화살표를 기존 이미지의 좌표에서 베지어 경로로 옮겼다. 세 부분을 최대 약 5.5pt 높이로 돌출시켜 기울 때 하늘색 옆면과 접촉 그림자가 드러난다. 핀 안쪽은 열린 형태로 유지한다. 모션이 끝나면 시스템 시작 화면과 같은 정적인 에셋으로 돌아온다.
- Oh My Design과 DESIGN.md로 NoLate 심볼 윤곽과 파란색 위계를 검토했다. UI/UX Pro Max와 Impeccable로 한 번의 입체 동작과 동작 줄이기를 확인했다. Lucian UX/UI #052·#205의 깊이와 움직임, Libraries.dev의 국소 반사광을 참고했다. iOS의 Core Animation으로 시작 화면에서 재생한다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 앱 종료 → 홈 화면 NoLate 아이콘 탭 → 로고 회전 → 캘린더 경로를 검수했다. 회전 프레임을 확대해 흰 심볼의 옆면, 핀 구멍과 윤곽을 확인했다. Xcode Release 빌드와 Swift 타입 검사를 통과했다. [심볼 확대](../../output/startup-relief-20261207/startup-glyph-detail-dark.png) · [다크 실제 실행](../../output/startup-relief-20261207/startup-dark.mp4) · [라이트 실제 실행](../../output/startup-relief-20261207/startup-light.mp4)

### 12월 7일 위치 핀으로 시작하는 로고 모션

- iPhone 시작 로고의 위치 핀·N·화살표를 순서대로 움직인다. 핀이 내려앉아 파동을 만든 뒤 N은 왼쪽에서, 화살표는 아래에서 들어와 원래 로고를 이룬다. 파란 카드 안에서 한 번 재생하며 실제 화면 준비 시점에 맞춰 전환한다.
- Oh My Design과 DESIGN.md의 심볼과 색을 적용했다. UI/UX Pro Max와 Impeccable 기준으로 시작 상태와 모션 사이의 순서, 동작 줄이기를 점검했다. Lucian UX/UI #205의 순차적인 글자 움직임과 Libraries.dev의 상태 변화에 집중하는 효과 배치를 참고해 Core Animation에 적용했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터에서 종료 → 홈 화면 NoLate 탭 → 로고 → 캘린더를 실제 속도로 녹화했다. 영상에서 핀 → N → 화살표 순서와 완성된 로고를 확인했다. Xcode Release 빌드와 Swift 타입 검사를 통과했다. [다크 실제 실행](../../output/startup-departure-20261207/startup-dark.mp4) · [라이트 실제 실행](../../output/startup-departure-20261207/startup-light.mp4)

### 12월 7일 시작 로고의 경로선

- 위치 핀이 닿은 직후 핀 옆의 가는 빛이 곡선을 따라 위로 그려진다. 빛이 지나간 아래쪽부터 입체 화살표가 드러나고, 나머지 심볼과 합쳐져 NoLate 로고를 완성한다. 대기 중 N과 화살표의 잔상은 걷고, 표면 반사광은 완성된 지점에 짧게 맞췄다.
- Oh My Design과 DESIGN.md로 기존 심볼의 형태와 파란색을 기준으로 삼았다. UI/UX Pro Max와 Impeccable로 핀 착지, 선 진행, 화살표 완성 순서와 동작 줄이기를 점검했다. Lucian UX/UI #370의 선을 따라 진행되는 빛과 Libraries.dev의 국소적인 빛 표현을 참고해 Core Animation에서 선의 표시 범위를 늘렸다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터에서 종료 → 홈 화면 NoLate 탭 → 경로선과 입체 화살표 → 캘린더를 실제 속도로 녹화했다. 영상에서 선의 끝이 올라간 뒤 화살표가 드러나는 순서를 확인했다. Xcode Release 빌드와 Swift 타입 검사를 통과했다. [다크 실제 실행](../../output/startup-departure-polish-20261207/startup-dark.mp4) · [라이트 실제 실행](../../output/startup-departure-polish-20261207/startup-light.mp4)

### 12월 7일 시작 로고의 붓 터치와 그리기 속도

- 시작 로고의 선을 그리는 구간을 약 0.51초에서 0.71초로 늘렸다. 핀을 찍는 시점과 완성 로고의 유지 시간은 길이를 그대로 둔다. 핀에서 올라가는 선에 필압처럼 변하는 너비와 옅은 파란색 농담을 주고, 선을 따라 화살표 표면이 드러나도록 맞췄다. 앱의 첫 화면은 준비되는 즉시 이어서 표시한다.
- Oh My Design과 DESIGN.md로 NoLate 로고의 색과 중심을 맞췄다. UI/UX Pro Max와 Impeccable로 강조할 구간과 동작 줄이기를 검토했다. Lucian UX/UI #468의 필압과 #318의 경로 그리기, Libraries.dev의 효과 범위 가이드를 참고해 Core Animation의 도형과 마스크를 사용했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터에서 홈 화면의 NoLate 아이콘 탭 → 핀 착지 → 붓 터치 → 캘린더를 실제 속도로 검수했다. 다크 모드 영상의 같은 경로 높이 구간에서 선이 올라가는 시간이 이전보다 약 0.20초 늘어났다. Swift 타입 검사와 Xcode Release 빌드를 통과했다. [다크 실제 실행](../../output/startup-brush-20261207/startup-dark.mp4) · [라이트 실제 실행](../../output/startup-brush-20261207/startup-light.mp4)

### 12월 7일 시작 로고의 화살촉 그리기

- 붓 경로의 끝을 화살촉 꼭짓점까지 연장했다. 붓이 화살촉 밑부분에 도달하면 양쪽 날개가 중심에서 바깥으로 채워지고, 끝이 올라감에 따라 꼭짓점이 완성된다. 핀 착지와 붓 선의 몸통 속도는 유지하고 화살촉을 마무리하는 약 65ms를 배정했다. Expo가 첫 화면을 준비한 시점에 바로 넘긴다.
- Oh My Design과 DESIGN.md로 NoLate 로고 윤곽을 유지했다. UI/UX Pro Max와 Impeccable로 선의 연속성과 동작 줄이기를 확인했다. Lucian UX/UI #318의 진행하는 경로와 #468의 필압, Libraries.dev의 효과 범위 가이드를 참고해 화살촉의 진행 마스크를 적용했다.
- omd:designer-review와 omd:final-qa로 iPhone 17 Pro 시뮬레이터의 홈 화면 NoLate 탭 → 붓 선과 화살촉 → 캘린더를 실제 속도로 녹화했다. 동영상의 프레임에서 붓끝이 올라가는 동안 양쪽 날개와 꼭짓점이 채워지는 순서를 확인했다. Swift 타입 검사와 Xcode Release 빌드를 통과했다. [다크 실제 실행](../../output/startup-brush-tip-20261207/startup-dark.mp4) · [라이트 실제 실행](../../output/startup-brush-tip-20261207/startup-light.mp4)

### 12월 7일 시작 로고에서 캘린더로 전환, 외부 공유 일정 도착

- 로그인한 iPhone에서 첫 캘린더의 배치가 끝나면 시작 화면을 240ms 동안 페이드아웃한다. 캘린더가 준비되는 즉시 시작하고, 로그인·온보딩·다른 화면으로 여는 링크는 기존 경로를 따른다.
- 외부 앱의 iOS 공유 시트에서 텍스트 일정 저장이 완료되면 캘린더 아이콘과 제목을 담은 카드가 오른쪽 위에서 들어와 자리에 놓인다. 카드의 움직임은 제목 아래로 제한해 저장 완료 문구를 가리지 않는다. 승차권은 출발·도착 정보 확인 화면에서 같은 동작을 한 번 사용한다. 시스템 동작 줄이기에서는 캘린더와 카드가 곧바로 나타난다.
- Oh My Design과 DESIGN.md로 NoLate 파랑과 기존 화면 위계를 유지했다. UI/UX Pro Max와 Impeccable로 움직임의 방향, 읽을 수 있는 최종 위치, 동작 줄이기를 검토했다. Lucian UX/UI #439의 준비된 콘텐츠가 이어지는 페이드와 #339의 감속하는 카드, Libraries.dev Distortion Waves의 확인에서 결과로 이어지는 흐름을 참고해 React Native와 UIKit에 적용했다.
- iPhone 17 Pro 시뮬레이터의 Release 앱에서 종료 → 홈 화면 NoLate 아이콘 탭 → 화살표 완성 → 캘린더를 두 테마로 녹화했다. 이전 영상의 빈 회색 구간이 두 테마 모두에서 사라졌고, 캘린더가 로고 뒤에서 드러나는 프레임을 확인했다. 동작 줄이기를 켠 앱 시작에서도 정적인 로고 뒤에 캘린더가 표시되는 것을 확인했다. [다크 시작](../../output/startup-share-handoff-20261207/startup-dark.mp4) · [라이트 시작](../../output/startup-share-handoff-20261207/startup-light.mp4)
- Safari의 테스트 일정 → iOS 공유 시트 → NoLate → 카드 도착 → 완료를 두 테마로 녹화했다. 일정 제목 아래 카드가 들어오는 동안 제목이 계속 읽히고, 카드가 최종 위치에 미리 나타나는 프레임이 없음을 확인했다. 저장은 로컬 테스트 API에서 확인했다. [다크 공유](../../output/startup-share-handoff-20261207/outside-share-dark.mp4) · [라이트 공유](../../output/startup-share-handoff-20261207/outside-share-light.mp4)
- [omd:designer-review](../../output/startup-share-handoff-20261207/.reviews/designer-review-round-1.md)와 [omd:final-qa](../../output/startup-share-handoff-20261207/.reviews/final-qa-round-1.md)에서 모션 프레임, 대비, 화면 배치, 동작 줄이기를 검토했다. iOS Release 빌드, Swift 타입 검사, TypeScript 검사와 관련 Jest 5개 스위트 28개 테스트를 통과했다.

### 12월 7일 외부 앱에서 NoLate로 공유할 때의 모션

- 외부 앱 → iOS 공유 시트 → NoLate를 선택하면 공유 화면이 나타나면서 일정 카드가 오른쪽 위로 날아간다. 카드 이동과 저장이 끝난 시점에 기존 ‘일정을 저장했어요’와 완료 체크를 표시한다. 시스템 동작 줄이기에서는 카드 이동을 생략한다.
- Oh My Design과 DESIGN.md의 NoLate 파랑과 캘린더 아이콘을 기준으로 삼았다. UI/UX Pro Max와 Impeccable로 한 번의 이동과 동작 줄이기를 검토했다. Lucian UX/UI #005·#405의 보내는 방향과 Libraries.dev Distortion Waves의 동작에서 결과로 이어지는 흐름을 참고해 UIKit에 적용했다.
- iPhone 17 Pro 시뮬레이터의 iOS Release 앱에서 Safari의 테스트 일정 → iOS 공유 시트 → NoLate 선택 → 카드 이동 → 저장 확인을 녹화했다. 빠른 로컬 테스트 응답에서도 카드가 화면을 벗어난 뒤 체크와 저장된 일정 제목을 확인했다. [다크 모드](../../output/external-share-flight-20261207/outside-share-dark.mp4) · [라이트 모드](../../output/external-share-flight-20261207/outside-share-light.mp4)
- [omd:designer-review](../../output/external-share-flight-20261207/.reviews/designer-review-round-1.md)와 [omd:final-qa](../../output/external-share-flight-20261207/.reviews/final-qa-round-1.md)에 화면의 대비와 모션 순서를 기록했다. Swift 타입 검사, TypeScript 검사, Release 구성 검사, iOS Release 빌드와 승차권·공유 회귀 테스트를 통과했다.

### 12월 7일 외부 공유의 NoLate 로고와 완료 체크

- 앱 시작 화면의 파란 입체 로고를 iOS 공유 화면에 사용한다. 공유 화면에는 로고가 고정되어 있고, 저장이 확인되면 같은 위치에서 완료 체크로 바뀐다. 동작 줄이기에서는 체크를 바로 표시한다.
- Oh My Design과 DESIGN.md로 시작 로고를 재사용했다. UI/UX Pro Max와 Impeccable로 완료 위치와 동작 줄이기를 검토했다. Lucian UX/UI #438의 같은 위치에서 이어지는 상태 표현과 Libraries.dev Distortion Waves의 중심을 유지하는 전환을 참고해 UIKit에 적용했다.
- iPhone 17 Pro 시뮬레이터의 Release 빌드에서 Safari → iOS 공유 시트 → NoLate → 로고와 완료 체크의 순서로 확인했다. 저장은 로컬 테스트 API를 사용했다. [다크 모드](../../output/external-share-logo-20261207/outside-share-dark.mp4) · [라이트 모드](../../output/external-share-logo-20261207/outside-share-light.mp4)
- [omd:designer-review](../../output/external-share-logo-20261207/.reviews/designer-review-round-1.md)와 [omd:final-qa](../../output/external-share-logo-20261207/.reviews/final-qa-round-1.md)에 색 대비와 프레임 검수를 기록했다. Swift 타입 검사, iOS Release 빌드, Release 구성 검사와 공유 웹페이지 테스트 6개를 통과했다.


### 12월 7일 예약 양식 파싱과 실제 AI 보완 검증

- 백엔드에서 ‘신부님/신랑님 성함’, ‘예식장 및 홀’, 다음 줄의 촬영종류를 읽고, 두 촬영 예약을 이름과 함께 명확한 일정 제목으로 구성한다. 공유·붙여넣기 메모는 원문 전체를 유지한다. 주소에 지역만 있는 불완전한 결과는 실제로 언급된 예식장 이름을 AI로 보완하고, 실패하면 장소 확인 상태로 남긴다.
- 기존 DESIGN.md의 빠른 일정 제목·일시·장소 순서를 유지하는 데이터 수정이다. 프런트엔드 화면·문구·토큰·아이콘·모션·Figma 파일은 변경하지 않았다. 캘린더 → ＋ → 빠른 일정 → 텍스트 붙여넣기 또는 공유 → 미리보기의 기존 렌더러를 사용한다. 새로운 시뮬레이터/실기기 화면 검증은 수행하지 않았다.
- JSON 생성 실패/잘린 응답의 제한 재시도, 충분한 출력 예산, GPT-OSS 추론 설정을 실제 공급자 요구에 맞췄다. strict JSON Schema와 원문 근거 검증을 유지한다. 규칙에서 모두 해석한 양식에는 AI를 강제 호출하지 않는다.
- 백엔드 격리 회귀 테스트 169개와 실제 Groq 외부 테스트 1개를 통과했다. 외부 테스트는 사용자 원문을 사용하고, 전화·이메일 마스킹을 확인한다. 정상 규칙 결과와 함께 예식장 이름이 누락된 경우를 별도로 재현해 실제 AI 응답의 병합까지 확인했다. 운영 일정 저장·알림 발송·배포는 하지 않았다. [검증 범위와 재현 명령](../../NoLate_BE/docs/schedule/qa/2026-12-07-reservation-ai.md).

### 12월 7일 캘린더별 도착 여유시간

- 하단 캘린더 → 도착 여유시간 → 개인 일정 또는 공유 캘린더 → 시간 조절 → 저장으로 설정한다. 기기에서 계정별로 보관하며 ‘앱 기본값 사용’으로 프로필 설정을 다시 따를 수 있다. 새 일정은 저장할 캘린더의 값을 따르고, 일정에서 직접 고른 값은 0분도 우선한다. 기존 일정의 시작 시각은 유지한다.
- Oh My Design과 DESIGN.md로 하단 보기 설정과 같은 위계를 유지했다. UI UX Pro Max는 48pt 조절 버튼과 접근성 이름, Impeccable은 시간과 목표 도착 시각의 배치에 적용했다. Lucian UX/UI #023의 한 행 펼침과 #018의 증감 동작을 참고했다. Libraries.dev의 짧은 동작 기준에 따라 숫자는 즉시 바뀐다. 조절 범위는 약속 시각부터 12시간 전까지이며 1시간과 5분 단위로 조절한다.
- 독립 iPhone 시뮬레이터 402 × 874pt에서 로컬 테스트 API를 연결해 확인했다. [하단 캘린더 변경 전](qa/2026-12-07-calendar-arrival/calendar-before.png) · [변경 후](qa/2026-12-07-calendar-arrival/calendar-after.png) · [공연 캘린더 조절](qa/2026-12-07-calendar-arrival/lead-expanded.png) · [저장](qa/2026-12-07-calendar-arrival/lead-saved.png) · [다크 모드 재실행](qa/2026-12-07-calendar-arrival/lead-dark.png) · [기본값 복원](qa/2026-12-07-calendar-arrival/lead-reset.png)
- 공연 필터 → 일정 추가 → 직접 입력 → 출발지와 도착지 추가 → 서울역과 예술의전당 선택 → [대중교통 자동 적용](qa/2026-12-07-calendar-arrival/route-dark.png) → 확인 → 일정 저장에서 150분을 전송했다. 일정 상세 → 일정 수정 → 이동 경로 수정 → [변경 전](qa/2026-12-07-calendar-arrival/route-before.png) · [변경 후](qa/2026-12-07-calendar-arrival/route-after.png) → [5분 줄이기](qa/2026-12-07-calendar-arrival/route-override.png) → 확인 → 저장에서 145분을 전송했다. 캘린더 기본값은 150분으로 유지됐다.
- [omd:designer-review](qa/2026-12-07-calendar-arrival/.reviews/designer-review-round-1.md)와 [omd:final-qa](qa/2026-12-07-calendar-arrival/.reviews/final-qa-round-1.md)로 두 테마, 선택값, 누름 영역, 저장 및 복귀를 검토했다.

### 12월 7일 일정의 시작 칸에 일찍 도착할 시각 표시

- 대중교통이나 자동차 이동 정보가 있는 일정에서는 시작 칸과 시간 선택기에 약속보다 일찍 도착할 시각을 표시한다. 시작을 눌렀을 때만 원래 약속 시각과 조절 버튼을 볼 수 있다. 시작을 직접 바꾸면 같은 차이만큼 약속도 이동하고, 증감 버튼으로 일찍 도착할 시간을 조절하면 약속은 그대로다. 빠른 일정도 같은 기준을 적용한다.
- Oh My Design과 DESIGN.md로 시작 칸의 기존 위계를 유지했다. Impeccable을 적용해 출발 알림 설정의 중복 항목을 없앴다. UI UX Pro Max로 접근성 이름과 48pt 누름 영역을 확인했다. Lucian UX/UI #023과 #018을 참고해 시작 칸을 펼쳐 증감하도록 했고 Libraries.dev를 참고해 숫자와 시간 선택기를 즉시 갱신했다.
- 독립 iPhone 시뮬레이터 402 × 874pt와 로컬 테스트 API로 확인했다. 하단 달력 → 도착 여유시간 → 공연 → 2시간 30분 전 저장 → 공연 필터 → 일정 추가 → 직접 입력 → [장소 입력 전](qa/2026-12-07-start-arrival/add-original.png) → 서울역과 예술의전당 선택 → 확인 → [시작 자동 반영](qa/2026-12-07-start-arrival/add-adjusted.png) → 시간 선택 [라이트](qa/2026-12-07-start-arrival/add-picker.png) · [다크](qa/2026-12-07-start-arrival/add-dark.png).
- 공연 리허설 상세 → 일정 수정 → [변경 전](qa/2026-12-07-start-arrival/edit-before.png) · [변경 후](qa/2026-12-07-start-arrival/start-edit.png) → [시작 오후 6시 30분](qa/2026-12-07-start-arrival/start-picker.png) → [5분 줄이기](qa/2026-12-07-start-arrival/start-changed.png) → 저장에서 145분 전송을 확인했다. 이동 정보의 연필을 눌러 [출발 알림 설정](qa/2026-12-07-start-arrival/route-clean.png)도 확인했다.
- [omd:designer-review](qa/2026-12-07-start-arrival/.reviews/designer-review-round-1.md)와 [omd:final-qa](qa/2026-12-07-start-arrival/.reviews/final-qa-round-1.md)에서 화면과 연결 상태를 검토했다.

### 12월 7일 약속 시각 병기와 캘린더별 설정 버튼

- 직접 입력, 수정, 빠른 일정 미리보기에서 일찍 도착할 시각 아래에 원래 약속 시각을 표시한다. 두 시각이 같으면 한 번만 표시하고 날짜가 다르면 ‘다음 날’을 붙인다. 별도의 도착 여유시간 행 없이 시작 칸을 눌러 값을 조절한다.
- Oh My Design과 DESIGN.md의 정보 위계를 적용했다. Impeccable로 약속 시각의 중복 표시를 없애고 명암비를 확인했다. UI UX Pro Max를 참고해 톱니바퀴의 터치 영역을 48pt 이상으로 정하고 캘린더 이름을 접근성 이름에 포함했다. Lucian UX/UI의 펼침과 증감 패턴을 유지하고 Libraries.dev의 피드백 기준에 따라 숫자를 즉시 갱신한다.
- 독립 iPhone 시뮬레이터 402 × 874pt, 로컬 테스트 API에서 메인 하단 달력 → [기존 목록](qa/2026-12-07-calendar-arrival/calendar-after.png) · [변경한 목록](qa/2026-12-07-calendar-settings/gear-final-list.png) → 공연 오른쪽 톱니바퀴 → 2시간 30분 저장 → [다시 연 설정](qa/2026-12-07-calendar-settings/gear-saved.png)을 확인했다. 개인 일정은 10분으로 유지됐다. 기존 하단 도착 여유시간 버튼은 여러 값을 비교하는 경로로 유지했다.
- 공연 필터 → 일정 추가 → 직접 입력 → 서울역과 예술의전당 선택 → 확인 → [새 일정](qa/2026-12-07-calendar-settings/gear-new.png). 공연 리허설 상세 → 일정 수정 → [변경 전](qa/2026-12-07-start-arrival/start-edit.png) · [변경 후](qa/2026-12-07-calendar-settings/gear-edit.png) → [시작 시각 선택](qa/2026-12-07-calendar-settings/gear-clock.png) → [5분 줄이기](qa/2026-12-07-calendar-settings/gear-updated.png)에서 약속 오후 9시를 유지했다.
- [omd:designer-review](qa/2026-12-07-calendar-settings/.reviews/designer-review-round-1.md)와 [omd:final-qa](qa/2026-12-07-calendar-settings/.reviews/final-qa-round-1.md)로 배치와 연결 상태를 검토했다.

### 12월 7일 실제 시작 시각으로 시간 편집

- [이전 화면](qa/2026-12-07-start-clock/actual-edit.png)은 도착 목표가 더 크게 보여 실제 시작 시각을 알아보기 어려웠다. 이제 ‘시작’ 첫 줄에 실제 일정 시각을 굵게 표시하고, 아래에 ‘오후 6:30 도착 목표’를 작게 표시한다. 여유시간이 없으면 시작만 보인다. 날짜와 시간 선택기도 실제 일정 기준으로 열린다.
- 이동 정보와 종료 시각이 있는 일정은 시작을 옮길 때 기존 길이를 유지한다. 여유시간만 조절하면 시작과 종료는 그대로다. 빠른 일정 미리보기에도 실제 일정 범위를 먼저 표시한다.
- Oh My Design과 DESIGN.md로 기존 일시 카드를 유지하고 Impeccable로 ‘약속’ 표기를 덜어냈다. UI UX Pro Max를 참고해 실제 시작과 도착 목표를 화면 읽기에서도 구분했다. Lucian UX/UI의 펼침과 증감 동작을 유지하고 Libraries.dev를 참고해 관련 시각을 즉시 갱신했다.
- 독립 iPhone 시뮬레이터 402 × 874pt와 로컬 테스트 API에서 공연 리허설 상세 → [일정 수정](qa/2026-12-07-start-clock/primary-edit.png) → 시작 시간 칸 → [오후 9시 선택기](qa/2026-12-07-start-clock/primary-picker.png) → [오후 10시로 변경](qa/2026-12-07-start-clock/primary-shifted.png) → [다크 모드에서 5분 줄이기](qa/2026-12-07-start-clock/primary-dark.png) → 저장 순으로 확인했다. 저장 요청에 여유시간 145분이 담겼다.
- [omd:designer-review](qa/2026-12-07-start-clock/.reviews/designer-review-round-2.md)와 [omd:final-qa](qa/2026-12-07-start-clock/.reviews/final-qa-round-2.md)로 두 테마와 연결 상태를 검토했다.

## 2026-12-07 · 관리자 웹 대시보드와 회원 문의

- 관리자 기능은 서버의 별도 웹사이트에 두었다. 브라우저에서 `/admin` → 로그인 → 대시보드 → 미답변 문의 → 답변 등록으로 이어진다. 호출 추이, 오류, 회원, 일정, 미답변 수와 최근 문의를 첫 화면에서 확인한다. [브라우저 캡처와 배포 안내](../../NoLate_BE/docs/operations/admin.md). Figma 편집 한도에 걸려 지표 중심·문의 중심 비교안은 SVG로 보관했다.
- 독립 iPhone 17 Pro iOS 27.0에서 테스트 회원 로그인 → 캘린더 → 프로필 경로(`nolate://profile`) → 이용 안내 → [문의하기 및 답변 확인](qa/2026-12-07-admin/profile-entry.png) → [펼침](qa/2026-12-07-admin/profile-inquiries.png) → [접수](qa/2026-12-07-admin/profile-submitted.png) → 웹 답변 후 앱 새로고침 → [라이트](qa/2026-12-07-admin/profile-answered.png) · [다크](qa/2026-12-07-admin/profile-answered-dark.png)를 확인했다. 변경 전 동일 경로 캡처는 시스템 열기 대화상자가 가려 비교 자료에서 제외했다.
- Oh My Design과 DESIGN.md로 파란 출발 마크, 기존 프로필 행과 Ionicons outline을 유지했다. UI UX Pro Max로 표와 터치 크기를, Impeccable로 첫 화면에서 바로 비교할 수 있는 지표 위계를 검토했다. Lucian UX/UI [#047](https://lucianlabs.dev/uxui-prompt/#047)의 기간 선택과 키보드 전환을 참조했다. Libraries.dev 지침에 따라 짧은 조회에 장식 효과를 생략하고 중복 제출을 막았다.
- omd:designer-review와 omd:final-qa로 웹의 라이트·다크, 320~1440px와 200% 확대, 앱의 입력·접수·답변 상태를 검토했다. [검수 결과](qa/2026-12-07-admin/review.md)

## 12월 7일 월간 상세형 날짜 전환

- 같은 주의 날짜를 누르면 선택 원이 날짜 숫자 뒤에서 160ms 동안 이동한다. 접힌 시트와 펼친 시트에서 이전 일정은 옆으로 물러나고 새 일정은 첫 네 행까지 짧은 간격으로 나타난다. 앞 날짜를 선택하면 진행 방향을 반대로 적용한다. 동작 줄이기에서는 날짜와 일정을 즉시 표시한다.
- 펼친 시트에서 위로 이동한 주를 누를 때 실제 화면에서 누른 날짜를 선택하도록 터치 좌표에 주의 이동 거리도 반영했다.
- Oh My Design과 DESIGN.md로 날짜·오늘·선택 색상 및 시트 위치를 유지했다. UI UX Pro Max와 Impeccable로 빠른 재선택과 동작 줄이기를 검토했다. Lucian UX/UI #039의 선택 표시와 행 등장 순서, Libraries.dev의 짧은 전환 기준을 참고해 React Native의 기존 모션을 사용했다.
- iPhone 17 Pro 시뮬레이터의 메인 캘린더 → 월간 상세형 → 12월 8일 → 9일 → 10일 → 9일 → 8일을 두 상태에서 실제로 눌렀다. 펼친 상태는 일정 시트 손잡이로 열었다. 각 날짜에 로컬 테스트 일정 세 개를 두고 60fps로 녹화했다. [접힌 시트](../../output/calendar-day-motion-20261207/collapsed.mp4) · [펼친 시트](../../output/calendar-day-motion-20261207/expanded.mp4)
- TypeScript 검사와 일정 표기·현재 시각선·월간 제스처 테스트 157개를 통과했다. [omd:designer-review](../../output/calendar-day-motion-20261207/.reviews/designer-review-round-1.md) · [omd:final-qa](../../output/calendar-day-motion-20261207/.reviews/final-qa-round-1.md)

## 12월 7일 새 일정 삽입과 날짜별 일정 등장 간격

- 저장이 확인되고 작성 화면이 닫히면 새 일정만 시간순 자리에 나타난다. 아래 행이 300ms 동안 이동해 자리를 만들고, 새 행은 이동 시작 76ms 뒤부터 나타난다. 날짜를 바꿀 때는 이전 목록이 먼저 물러나고 새 목록의 행 사이에 52ms 간격을 둔다. 첫 여덟 행까지 간격을 적용한다.
- Oh My Design과 DESIGN.md로 기존 시간순 정렬, 제목, 시트 위치를 유지했다. UI UX Pro Max와 Impeccable을 적용해 새 행의 진입과 기존 행의 이동을 구분하고 빠른 날짜 재선택과 동작 줄이기를 확인했다. Lucian UX/UI #039의 순차 등장과 #308의 배치 전환, Libraries.dev의 짧은 상태 전환 기준을 참고해 기존 React Native 모션으로 적용했다.
- iPhone 17 Pro 시뮬레이터의 메인 캘린더 → 12월 8일 → 일정 시트 펼침 → ＋ → 직접 입력 → 일정 저장 → 캘린더 순서로 로컬 테스트 일정을 저장했다. ‘디자인 싱크’가 오전 회의와 오후 두 일정 사이에 나타나고, 뒤의 두 일정이 각각 64pt 내려가는 중간 프레임을 확인했다. 별도 녹화에서 12월 8일과 9일의 일정이 각 날짜 안에서 위부터 차례로 나타나는 것을 확인했다. [저장 후 복귀](../../output/calendar-insertion-20261207/save-to-calendar.mp4) · [날짜별 목록 전환](../../output/calendar-insertion-20261207/date-list.mp4)
- TypeScript 검사와 일정 저장·목록·날짜 전환 테스트 214개를 통과했다. [omd:designer-review](../../output/calendar-insertion-20261207/.reviews/designer-review-round-1.md) · [omd:final-qa](../../output/calendar-insertion-20261207/.reviews/final-qa-round-1.md)

### 12월 7일 등록·수정·미리보기에서 시작 시각과 도착 목표 구분

- [이전 화면](qa/2026-12-07-schedule-flow/before.png)과 [같은 리허설을 넣은 세 화면](qa/2026-12-07-schedule-flow/overview.png)을 비교했다. 등록·수정의 시작은 실제 일정 시작이고 종료는 같은 날이면 날짜를 줄여 표시한다. 미리보기는 일시와 장소를 먼저 보여 준다. 이동 정보에는 예상 출발과 도착 목표를 함께 둔다. 알림 방식과 캘린더 선택은 필요할 때 펼친다.
- 메인 하단 달력 → [캘린더 이름 옆 설정](qa/2026-12-07-calendar-settings/gear-final-list.png) → [도착 여유시간](qa/2026-12-07-calendar-settings/gear-saved.png)에서 새 일정의 기본값을 정한다. 세 화면에서 [도착 목표 옆 연필](qa/2026-12-07-schedule-flow/steps.png)을 누르면 [이 일정에만 적용](qa/2026-12-07-schedule-flow/override.png)이 펼쳐진다. 출발지·도착지가 지정된 자차·대중교통 일정에 제공한다. 시작 시각으로 들어가도 조절할 수 있다. 기본값을 150분으로 두고 이 일정만 145분으로 설정해도 다음 일정의 기본값은 그대로다.
- Oh My Design(omd:apply)과 루트 DESIGN.md로 시스템 글꼴, 출발 색, Ionicons pencil-outline과 기존 화면 구조를 유지했다. Impeccable로 반복되는 라벨과 시간을 덜어냈다. UI UX Pro Max를 참고해 터치 영역과 대비를 확인했다. Lucian UX/UI의 [펼침 #023](https://lucianlabs.dev/uxui-prompt/#023)과 [증감 #018](https://lucianlabs.dev/uxui-prompt/#018)을 참고해 한 자리에서 값을 조절한다. Libraries.dev를 참고해 변경값과 시각을 즉시 갱신하고 동작 줄이기에서 기존 크기 전환을 생략한다.
- 독립 iPhone 시뮬레이터 iOS 27.0, 402 × 874pt, 일반 글자 크기와 로컬 테스트 API에서 확인했다. 개발용 실제 컴포넌트 진입 주소는 `nolate://internal/schedule-ui-preview?view=create&example=arrival`, `nolate://internal/schedule-ui-preview?view=edit&example=arrival`, `nolate://internal/schedule-ui-preview?view=quick&example=arrival`이다. 변경 전 등록은 `view=create&field=notification`, 수정과 미리보기는 예시 매개변수 없이 진입했다. 변경 전후 예시 데이터는 서로 다르다.
- 등록 → [제목 입력](qa/2026-12-07-schedule-flow/create-keyboard.png) · [시작 선택](qa/2026-12-07-schedule-flow/add-picker.png) · [도착 목표 조절](qa/2026-12-07-schedule-flow/add-adjusted.png). 예시 매개변수 없이 [빈 등록](qa/2026-12-07-schedule-flow/empty.png) → [종일](qa/2026-12-07-schedule-flow/all-day.png)도 확인했다.
- 수정 → [캘린더 선택](qa/2026-12-07-schedule-flow/calendar-open.png) · [시작 시간](qa/2026-12-07-schedule-flow/edit-picker.png) · [도착 목표 5분 줄이기](qa/2026-12-07-schedule-flow/edit-adjusted.png) · [출발 알림 펼침](qa/2026-12-07-schedule-flow/edit-alert.png). 미리보기 → [항목 선택](qa/2026-12-07-schedule-flow/quick-select.png) → [시간 수정](qa/2026-12-07-schedule-flow/quick-picker.png) → [적용](qa/2026-12-07-schedule-flow/quick-updated.png). [다크 모드 세 화면](qa/2026-12-07-schedule-flow/dark.png)과 [조절 후](qa/2026-12-07-schedule-flow/dark-adjusted.png)도 확인했다.
- Figma의 figma-use와 figma-generate-design을 참고해 [편집용 SVG](qa/2026-12-07-schedule-flow/NoLate-schedule-flow.svg)를 만들었다. Figma 연결 도구의 Starter 호출 한도와 데스크톱 동기화 경고로 원격 파일에 시안을 반영했는지 확인하지 못했다. 실제 변경 대상은 React Native 앱이다. [omd:designer-review](qa/2026-12-07-schedule-flow/.reviews/designer-review-round-2.md)와 [omd:final-qa](qa/2026-12-07-schedule-flow/.reviews/final-qa-round-2.md)에 연결 상태, 대비, 검증 범위와 테스트 결과를 기록했다.

### 12월 7일 관리자 웹의 API별 호출 내역과 날짜 툴팁

- 관리자 웹 `/admin` → 로그인 → 대시보드 → API 호출 추이에서 NoLate 전체·외부 전체·개별 API를 선택한다. ‘호출한 API’는 기능명 아래 메서드와 경로를 표시한다. 기존 TMAP 통합 기록은 세부 경로를 추정하지 않는다.
- Oh My Design(omd:apply)과 DESIGN.md로 시스템 글꼴과 파란 막대를 유지했다. UI UX Pro Max와 Impeccable로 건수의 정렬과 이름·경로 위계를 검토했다. Lucian UX/UI #095에서 날짜 탐색과 키보드 이동을 참고했고 Libraries.dev의 피드백 원칙에 따라 선택한 날짜를 즉시 강조하고 동작 줄이기에서는 전환을 끈다.
- [omd:designer-review 및 omd:final-qa](qa/2026-12-07-admin/review.md)에서 데스크톱과 모바일 터치, 다크 모드와 200% 확대를 확인했다. 변경 대상은 Spring 관리자 웹과 서버이며 이번 작업에는 네이티브 앱 변경이나 시뮬레이터 진입 경로가 없다. 로컬 H2 예시 데이터로 검증했다.

### 12월 7일 관리자 웹 외부 API 기록 범위

- 관리자 웹 `/admin` → 로그인 → 대시보드 → ‘외부 API 전체’ 선택 → 날짜 툴팁과 하단 안내. 외부 요청의 개별 기록과 완료 후 일별 집계의 시점을 구분했다. 사용자 앱이 직접 보낸 요청은 제외한다. 백엔드 건별 기록은 DB에만 저장하고 웹에는 기존 집계 화면을 유지했다.
- Oh My Design(omd:apply)과 DESIGN.md로 기존 보조 글자 크기와 색을 유지하고, Impeccable과 UI UX Pro Max를 참고해 대상과 반영 시점을 명시했다. Lucian UX/UI #095와 Libraries.dev의 선택 피드백과 동작 줄이기 기준을 확인했다. 추가 모션은 없다. [omd:designer-review와 omd:final-qa](qa/2026-12-07-admin/review.md)에서 로컬 H2 예시 데이터로 Playwright 웹 검증을 진행했다. 네이티브 앱과 시뮬레이터 진입 경로는 변경하지 않았다.

## 2026-12-07 — 일정 상세 배너 및 저장 완료 전면 광고

- 변경 artifact: 네이티브 React Native 코드. Figma 신규 시안은 만들지 않았으며, 사용자가 직접 요청한 기존 화면 내 광고 배치만 구현했다.
- 배너: `/schedule/[id]`의 기본 정보·내 이동·메모·공유 안내 다음에 `광고` 라벨과 표준 320×50 SDK 배너. 32pt 구분 여백. 달력 조작부, 지도, 길찾기 버튼 주변에는 넣지 않는다. 편집·내부 미리보기·알림 진입·길 안내·백그라운드에서는 제외한다. 좁은 화면(<360pt)에서는 배너를 생략한다.
- 전면: 경로 후보→지도 진입 광고 제거. 캘린더의 직접/빠른 일정 저장 성공→작성 화면 닫힘에서만 후보. 시작까지 1시간 이하인 일정, 취소, 실패, 화면 이탈은 제외. 후보 3회, 최소 60분 간격, 기기별 하루 2회. 준비되지 않은 광고는 기다리지 않고 건너뛴다. 구버전 노출/쿨다운은 보존하고 경로 진입 카운트는 초기화한다.
- 상태: 서버 FREE+adsEnabled와 ATT/UMP 확인을 공유. PREMIUM/정책 실패/미동의/no-fill은 숨김. 개발은 테스트 광고, 운영은 플랫폼별 배너 ID가 있어야 표시. banner refresh는 AdMob 설정에 위임.
- 스킬: omd:apply + DESIGN.md(기존 위계/불투명 화면/토큰 보존), UI UX Pro Max(터치 분리), Impeccable(Operate, 무장식/좁은 변경; 자동 context 로더는 권한 오류로 직접 문서 확인), Lucian UX/UI(배너 검색 결과 #073/#091/#225는 광고 inventory에 부적합하여 이식하지 않음), Libraries.dev(광고에 추가 모션/로더가 부적합하여 효과 미사용), omd:designer-review 및 omd:final-qa(아래 보고서).
- 검증: 관련 FE 63개 테스트 통과. 실제 진입 경로는 로그인→달력→일정 상세→최하단, 전면은 달력→1시간 이후 일정 작성·저장→닫힘을 3회. 동일 기기/날짜 쿨다운과 광고 동의 상태 필요.
- 시뮬레이터: 9EFFB87E-1E6D-4C2B-A81C-2D38CCF6EC69 상태를 읽었으나 기존 알람 화면이었다. localhost:5522 미응답으로 인증된 실제 광고 화면/라이트·다크/VoiceOver 검증은 미완료. 기존 테스트 환경을 종료·초기화하지 않았다. 렌더 통과 또는 출시 준비 완료로 간주하지 않는다.
- 리뷰: `docs/qa/2026-12-07-advertising/.reviews/`.
- AdMob ID 만들기: https://support.google.com/admob/answer/7311346?hl=ko-KR . iOS/Android 각각 배너 단위 생성 후 EXPO_PUBLIC_ADMOB_IOS_SCHEDULE_BANNER_ID / EXPO_PUBLIC_ADMOB_ANDROID_SCHEDULE_BANNER_ID 설정. 앱 ID(~) 또는 전면 광고 단위를 재사용하지 않는다.

### 12월 7일 관리자 웹 아이디 로그인

- 로컬 관리자 웹 `/admin/` → 아이디 또는 이메일 → 비밀번호 → 로그인 → 대시보드 → 회원 문의 → 로그아웃을 검증했다. 관리자용 별칭을 입력할 수 있게 이메일 전용 입력을 바꾸고, 모바일에서 대문자 자동 변환과 맞춤법 검사를 껐다. 비밀번호 자동 완성은 유지했다.
- Oh My Design(omd:apply)과 DESIGN.md로 기존 시스템 글꼴과 NoLate 마크, 파란 기본 동작을 유지했다. UI UX Pro Max와 Impeccable로 입력 라벨과 오류 안내를 검토했다. Lucian UX/UI #062와 Libraries.dev에서 로그인 피드백을 확인하고, 처리 중 중복 제출을 막는 기존 방식과 텍스트 오류 안내를 사용했다. 추가 애니메이션은 없다.
- Playwright에서 [기존 로그인](qa/2026-12-07-admin/alias-before.png), [아이디 입력](qa/2026-12-07-admin/alias-login.png), [잘못된 비밀번호](qa/2026-12-07-admin/alias-retry.png)를 확인했다. [omd:designer-review와 omd:final-qa](qa/2026-12-07-admin/review.md)에 결과를 남겼다. 웹과 서버만 변경해 네이티브 시뮬레이터 진입 경로는 없다.

## 2026-12-07 — 캘린더 배너 추가

- 사용자 요청에 따라 실제 React Native 캘린더 `/schedule`의 월간·일간 콘텐츠 아래, 오늘/하단 내비게이션 위에 배너 영역을 추가했다. 기존 상세 배너는 유지한다. 신규 Figma 시안이나 화면 구조 교체는 하지 않았다.
- 배너는 absolute overlay가 아닌 flex-flow 형제로 공간을 확보한다. 하단 안전영역과 버튼 clearance + 16pt를 비워 버튼과 분리한다. 연간, 작성/빠른 작성, 범위 선택, 공유, 화면 비활성에서는 숨긴다. FREE/adsEnabled/동의/no-fill 조건은 기존 공통 컴포넌트를 재사용한다.
- omd:apply + DESIGN.md: 기존 날짜/일정 위계 및 Liquid Glass 조작부 보존. UI UX Pro Max: 검색 결과는 safe-area 문제에 직접 맞지 않아 기존 플랫폼 clearance 함수와 내장 터치/배치 기준을 사용. Impeccable: context 실행 권한 오류로 직접 DESIGN.md/craft-floor 확인; Operate 모드에서 광고 장식/새 모션 제외. Lucian UX/UI: banner 검색의 #073/#091/#225는 광고 SDK에 맞지 않아 이식하지 않음. Libraries.dev: 광고 강조 효과가 부적합해 추가 효과 미사용. omd:designer-review/final-qa: docs/qa/2026-12-07-calendar-advertising/.reviews/에 기록.
- 테스트 9개 및 TypeScript 통과. 진입: 로그인 → 달력(/schedule) → 월간/일간, 작성·공유·범위 선택 열고 닫기, 일정 상세 진입/복귀. 개발은 Google 테스트 광고, 운영은 기존 iOS 배너 단위를 공유한다.
- E76214D8-2CDA-4477-82B9-A2EACC3F64FE의 기존 달력 화면을 /tmp/nolate-calendar-before.png로 관찰했다. localhost:5522 미응답으로 인증된 변경 화면의 광고·라이트/다크·VoiceOver는 미검증. 기존 다른 작업의 시뮬레이터와 서버는 변경하지 않았다. native QA 통과나 TestFlight 반영을 의미하지 않는다.

### 12월 7일 캘린더 배너 아래 여백 중복 정리

- 하단 버튼 위에 배너를 고정하고, 측정한 광고 높이와 버튼 여백을 합쳐 일정 스크롤 하단에 한 번 적용했다. 광고가 로드되기 전과 로드 실패 시에는 버튼 여백만 사용한다. 월간 상세형 시트의 사용 조건은 캘린더 전체 높이를 따른다.
- Oh My Design과 DESIGN.md로 광고 위치와 캘린더 조작부를 유지했다. UI UX Pro Max와 Impeccable을 적용해 버튼과 광고 사이 16pt, 스크롤 하단, 로드 전후를 점검했다. Lucian UX/UI의 고정 하단 패턴과 Libraries.dev의 피드백 지침을 검토했고 광고는 기존 SDK를 사용한다.
- 시뮬레이터 진입 경로는 테스트 계정으로 로그인 → 메인 캘린더 → 월간 상세형, 하단 달력 → 보기 설정 → 목록형이다. Google 공식 테스트 배너와 로컬 테스트 일정을 사용했다. [상세형](../../output/calendar-ad-layout-20261207/detail-dark.png) · [펼친 상세형](../../output/calendar-ad-layout-20261207/detail-expanded-dark.png) · [목록형](../../output/calendar-ad-layout-20261207/list-dark.png) · [마지막 일정](../../output/calendar-ad-layout-20261207/list-last-row-dark.png)
- TypeScript와 배너·일정 표시·하단 버튼 관련 테스트 161개를 통과했다. [디자인 검수](../../output/calendar-ad-layout-20261207/.reviews/designer-review-round-1.md) · [최종 검수](../../output/calendar-ad-layout-20261207/.reviews/final-qa-round-1.md)

### 12월 7일 광고와 월간 상세형의 선택 주

- 이전 배너를 본문에 넣은 빌드는 390 × 844pt 화면에서 약 204pt를 차지했다. 일정 시트가 보던 높이가 640pt로 줄어 660pt 기준을 밑돌았다. 배너의 공간은 일정 스크롤에서만 차감하고 시트 사용 조건은 전체 높이로 확인한다.
- 펼친 동안 광고 높이가 바뀌면 일정 스크롤의 하단 공간만 갱신한다. 선택한 주의 위치와 시트 상단은 접힌 상태에서 정한 달력 배치를 기준으로 유지한다. 날짜 셀과 선택 원, 터치 좌표, 시트 상단은 같은 최소 날짜 행 높이 32pt를 사용한다.
- Oh My Design과 DESIGN.md로 선택 주와 흐려지는 주변 주를 검토했다. UI UX Pro Max와 Impeccable을 적용해 터치와 동작 줄이기 흐름을 확인했다. Lucian UX/UI #336의 두 높이 사이 드래그와 Libraries.dev의 짧은 피드백 기준을 대조해 앱의 시트 전환을 사용했다. TypeScript 검사와 상세형 제스처·배너·달력 레이아웃 테스트 217개를 통과했다.
- iPhone 17e 시뮬레이터(390 × 844pt)에서 테스트 계정 로그인 → 메인 캘린더(`/schedule`) → 월간 상세형 → 12월 8일 → 일정 시트 펼치기 → 테스트 배너 로드 순으로 검증했다. [이전 빌드](../../output/calendar-week-banner-20261207/compact-before-ad-loaded.png)는 광고 로드 후 5주가 다시 표시됐다. 수정본은 [로드 전](../../output/calendar-week-banner-20261207/compact-after-ad-pending.png)과 [로드 후](../../output/calendar-week-banner-20261207/compact-after-ad-loaded.png)에 모두 12월 6~12일의 행 높이 68pt와 화면 위치를 유지했다. 배너가 뜬 상태에서 시트를 [드래그해 다시 펼치고](../../output/calendar-week-banner-20261207/compact-after-drag.png) 9일과 8일을 눌러 확인했다. [디자인 검수](../../output/calendar-week-banner-20261207/.reviews/designer-review-round-1.md) · [최종 검수](../../output/calendar-week-banner-20261207/.reviews/final-qa-round-1.md)

### 12월 7일 접힌 월간 캘린더의 일정 제목

- 접힌 상세형은 배너가 뜨면 날짜 행이 68pt에서 약 61.7pt로 줄어든다. 이 높이에는 13pt 제목 두 줄과 줄 사이 1pt 간격이 들어가지만, 이전 계산은 두 번째 줄 뒤에도 여백을 한 번 더 요구했다. 실제 높이와 줄 사이 간격으로 계산해 들어가는 제목을 표시한다. 공휴일 이름이 표시되거나 행이 낮으면 가용 높이에 따라 제목과 점을 쓴다.
- Oh My Design의 적용·디자인 검수·최종 검수와 DESIGN.md의 월간 정보 순서를 따랐다. UI UX Pro Max와 Impeccable로 작은 화면의 글자, 겹침, 광고가 로드되는 순간을 점검했다. Lucian UX/UI의 고정 시트 패턴과 Libraries.dev의 모션 기준으로 기존 드래그와 화면 전환을 검토했다.
- iPhone 17e의 다크 모드에서 메인 캘린더(`/schedule`) → 상세형 → 12월 8일 → 접힌 시트와 펼친 시트를 차례로 확인했다. Google 테스트 배너가 표시된 [접힌 상태 전후](../../output/calendar-week-banner-20261207/compact-detail-collapsed-fix-comparison.png)에서 제목 두 줄과 `+1`이 돌아왔고, [펼친 상태](../../output/calendar-week-banner-20261207/compact-detail-expanded-ad-fixed.png)에는 12월 6~12일만 남았다. [디자인 검수](../../output/calendar-week-banner-20261207/.reviews/designer-review-round-2.md) · [최종 검수](../../output/calendar-week-banner-20261207/.reviews/final-qa-round-2.md)
- 같은 날짜에서 [광고가 꺼진 접힌 상태](../../output/calendar-week-banner-20261207/compact-detail-collapsed-no-ad-fixed.png)의 68pt 행과 제목 두 줄을 확인했다. TypeScript 검사, 관련 테스트 220개와 `git diff --check`를 통과했다.

### 12월 7일 캘린더 목록 끝에 광고 배치

- 캘린더 메인의 고정 배너를 월간 목록형의 마지막 일정 아래로 옮겼다. 광고는 목록을 따라 스크롤되고 빈 일정, 로딩, 오류에서는 영역을 만들지 않는다. 광고가 채워질 때만 ‘광고’ 표기와 배너를 함께 표시한다. 상세형과 일간은 하단 조작 버튼 여백만 사용한다.
- Oh My Design과 DESIGN.md로 일정·광고의 읽는 순서를 정했다. UI UX Pro Max와 Impeccable로 좁은 화면의 목록 너비, 하단 버튼과의 분리, 로드 전후를 점검했다. Lucian UX/UI의 스크롤 끝 배치 패턴과 Libraries.dev의 모션 지침을 참고해 배너가 기본 목록 스크롤을 따르게 했다.
- iPhone 17e 시뮬레이터에서 `/schedule` → 월간 상세형의 [접힌 시트](../../output/calendar-ad-list-footer-20261207/detail-collapsed.png) → [펼친 시트](../../output/calendar-ad-list-footer-20261207/detail-expanded.png) → 하단 캘린더 → 보기 설정 → 목록형 순으로 열었다. Google 테스트 배너가 들어간 [목록의 처음과 끝](../../output/calendar-ad-list-footer-20261207/list-top-and-footer.png)을 비교하고, 연간에서 11월을 눌러 [빈 목록](../../output/calendar-ad-list-footer-20261207/list-empty.png)도 확인했다. TypeScript 검사와 관련 테스트 237개를 통과했다. [디자인 검수](../../output/calendar-ad-list-footer-20261207/.reviews/designer-review-round-1.md) · [최종 검수](../../output/calendar-ad-list-footer-20261207/.reviews/final-qa-round-1.md)

### 12월 7일 큰 글자에서 선택 주와 현재 시각 선 복구

- 기존 상세형의 시트는 글자 배율 1.35 초과 또는 화면 높이 660pt 미만에서 빠졌다. 이때 손잡이를 위로 밀면 목록형으로 바뀌고 오늘의 현재 시각 선도 숨었다. 상세형 시트를 같은 동작으로 사용하고, 날짜 행의 높이는 화면에 맞춰 계산한다. 오늘의 선은 종일 일정과 시간 일정의 순서에 맞춰 표시한다.
- iPhone 17e 시뮬레이터에서 메인 캘린더(`/schedule`) → 상세형 → ‘오늘’(12월 7일) → 손잡이 위로 밀기 순서로 확인했다. iOS 손쉬운 사용의 큰 글자에서 [변경 전 목록형으로 전환](../../output/calendar-nowline-sheet-20261207/today-large-text-after-drag-list.png)을 재현했다. [수정 후 접힘과 펼침](../../output/calendar-nowline-sheet-20261207/today-large-text-detail-comparison.png)에서 시간 선이 보이고, 펼치면 12월 6~12일만 남았다. 손잡이를 내려 월 전체를 보고, 다시 펼쳐 [12월 8일을 선택](../../output/calendar-nowline-sheet-20261207/tomorrow-large-text-fixed-expanded.png)해 시간 선이 사라지는 흐름도 확인했다.
- Oh My Design과 DESIGN.md로 상세형과 목록형의 전환 및 오늘의 선 기준을 확인했다. UI UX Pro Max와 Impeccable로 작은 화면과 큰 글자를 검토했다. Lucian UX/UI의 시트 높이 전환과 Libraries.dev의 모션 감소 기준에 맞춰 기존 드래그 및 시각 애니메이션을 사용했다. [디자인 검수](../../output/calendar-nowline-sheet-20261207/.reviews/designer-review-round-1.md) · [최종 검수](../../output/calendar-nowline-sheet-20261207/.reviews/final-qa-round-1.md)
- 관련 테스트 229개와 TypeScript를 통과했다. 640pt 화면에서는 5주와 6주 달의 날짜 행 배치를 테스트로 확인했다.

### 12월 7일 펼친 상세형의 배너와 큰 글자

- 펼친 월간 상세형에서 일정과 현재 시각 선 뒤에 배너를 배치했다. 일정과 함께 스크롤된다. 빈 날, 로딩, 오류, 접힌 시트와 날짜 전환 중 나가는 화면은 배너 영역을 만들지 않는다.
- 첨부 화면은 iOS 손쉬운 사용의 큰 글자 설정이었다. 상세형 날짜와 일정 제목의 최대 확대 배율을 조정하고, 큰 글자에서는 일반 일정의 시간 열을 넓혀 시작·종료 시각을 읽을 수 있게 했다. 빨간 현재 시각 점을 같은 열에 맞췄다. 기본 글자 크기의 날짜와 일정 서체는 기존 값을 사용한다.
- Oh My Design과 DESIGN.md로 일정, 시간 선, 배너의 읽는 순서를 정했다. UI UX Pro Max와 Impeccable의 글자 크기 및 잘림 기준으로 확대한 시간 열을 점검했다. Lucian UX/UI의 시트 스크롤과 Libraries.dev의 모션 지침을 참고해 배너를 일정과 함께 움직이게 했다.

### 12월 7일 캘린더 메인을 배너 이전 소스로 복원

- 캘린더 메인 배너를 처음 추가한 `0950315`의 직전 커밋 `b05e6e9`로 메인 캘린더 화면과 관련 테스트 18개 파일을 복원했다. Git diff로 경로별 일치를 확인했다. 이전에 반영한 큰 글자용 시간 열과 상세형 펼침 교정도 그 기준 소스로 돌아갔다.
- Oh My Design과 DESIGN.md를 기준으로 원래의 화면을 확인했다. UI UX Pro Max와 Impeccable로 목록 밀도와 텍스트 위계를, Lucian UX/UI와 Libraries.dev로 시트와 시간 선의 기존 동작을 검토했다. 캘린더 검색, 일반 일정 상세, 알림함, 공유함과 프로필은 현재 공용 배너 구현을 사용한다.
- iPhone 17e 기본 글자에서 `/schedule` → 오늘 → [접힌 상세형](../../output/calendar-pre-banner-rollback-20261207/restored-detail-collapsed.png) → 손잡이 올리기 → [펼친 상세형](../../output/calendar-pre-banner-rollback-20261207/restored-detail-expanded.png)을 확인했다. 하단 캘린더 → 보기 설정 → 목록형의 [첫 일정](../../output/calendar-pre-banner-rollback-20261207/restored-list-top.png)과 [마지막 일정](../../output/calendar-pre-banner-rollback-20261207/restored-list-bottom.png)까지 스크롤했다. 광고 사용을 허용한 테스트 계정에서 캘린더 메인 배너가 없는 상태를 확인했다. TypeScript와 테스트 229개가 통과했다. [디자인 검수](../../output/calendar-pre-banner-rollback-20261207/.reviews/designer-review-round-1.md) · [최종 검수](../../output/calendar-pre-banner-rollback-20261207/.reviews/final-qa-round-1.md)
- iOS 손쉬운 사용의 큰 글자로 다시 열었을 때 현재 시각 선이 숨고 손잡이를 위로 밀면 목록형으로 넘어가는 이전 동작도 확인했다. 검증 뒤 시뮬레이터를 기본 글자로 복원했다.

### 12월 7일 펼친 상세형과 목록형에만 배너 배치

- 복원한 `b05e6e9`의 달력 레이아웃을 기준으로 펼친 상세형과 월간 목록형의 스크롤 끝에 배너 한 건을 표시한다. 상세형에서는 마지막 일정과 현재 시각 선 뒤에 붙인다. 접힌 시트, 빈 목록, 불러오는 중, 오류, 광고 미수신 상태에는 배너 공간을 잡지 않는다.
- Oh My Design과 DESIGN.md로 캘린더의 읽는 순서를 적용했다. UI UX Pro Max와 Impeccable로 마지막 일정, 배너, 하단 조작 버튼의 간격을 검토했다. Lucian UX/UI의 시트 스크롤과 Libraries.dev의 모션 지침을 참고해 일반 콘텐츠처럼 스크롤되도록 했다. 날짜 행, 글자, 현재 시각 자동 스크롤 소스를 배너 이전 커밋과 대조했다.
- iPhone 17e 기본 글자에서 `/schedule` → 오늘 → 상세형 손잡이를 위로 밀기 → 배너 확인 → 다시 접기 순으로 검증했다. 하단 캘린더 → 보기 설정 → 목록형에서 [처음](../../output/calendar-banner-scoped-20261207/list-top.png)과 [끝](../../output/calendar-banner-scoped-20261207/list-footer.png)을 확인했다. 연간에서 11월을 눌러 [빈 목록](../../output/calendar-banner-scoped-20261207/list-empty.png)도 확인했다. [배너 두 위치](../../output/calendar-banner-scoped-20261207/detail-and-list-banners.png) · [접힌 화면](../../output/calendar-banner-scoped-20261207/detail-collapsed.png) · [디자인 검수](../../output/calendar-banner-scoped-20261207/.reviews/designer-review-round-1.md) · [최종 검수](../../output/calendar-banner-scoped-20261207/.reviews/final-qa-round-1.md)
- TypeScript 검사와 관련 테스트 231개를 통과했다.

### 12월 7일 펼친 상세형 배너의 하단 위치

- 펼친 상세형에서 하루 일정이 화면에 다 들어오면, 스크롤 안의 남는 세로 공간을 사용해 배너를 하단 버튼 위로 내린다. 일정이 화면을 넘으면 목록 끝에서 함께 스크롤된다. 시트의 날짜·일정·현재 시각 선 배치와 월간 목록형의 스크롤 끝 노출은 기존 기준을 따른다.
- 이전 복원 범위와 실제 원격 `main`을 비교했다. 프런트엔드 `022af60`과 백엔드 `1047258`은 원격과 일치한다. 캘린더 밖 화면 소스에서 이전 버전으로 돌아간 변경을 찾지 않았다. 공용 배너의 위치별 변경은 캘린더에만 적용한다.
- Oh My Design과 DESIGN.md로 일정과 광고의 순서를 유지하고, UI UX Pro Max와 Impeccable로 하단 조작 버튼과의 여백을 맞췄다. Lucian UX/UI의 스크롤 시트와 Libraries.dev의 모션 지침을 참고해 스크롤 콘텐츠 안의 여백으로 이동시킨다.
- iPhone 17e에서 `/schedule` → 월간 상세형 → 오늘 → 시트 펼치기로 [이전과 수정 후](../../output/calendar-banner-position-20261207/detail-banner-before-after.png)를 비교했다. 테스트 배너 아래와 하단 버튼 위 사이가 82.3pt에서 32pt로 줄었다. 시트 상단과 현재 시각 선의 좌표는 같았다. 이후 [시트 접기](../../output/calendar-banner-position-20261207/detail-collapsed.png)를 확인했다. TypeScript 검사와 관련 테스트 151개가 통과했다. [디자인 검수](../../output/calendar-banner-position-20261207/.reviews/designer-review-round-1.md) · [최종 검수](../../output/calendar-banner-position-20261207/.reviews/final-qa-round-1.md)
- 하단 캘린더 → 보기 설정 → 목록형을 열어 [목록 상단](../../output/calendar-banner-position-20261207/list-top.png), [목록 끝 배너](../../output/calendar-banner-position-20261207/list-footer.png), [일정 없는 달](../../output/calendar-banner-position-20261207/list-empty.png)을 확인했다.
- 12월 15일에 테스트 일정 여덟 개를 두고 상세형의 [스크롤 처음](../../output/calendar-banner-position-20261207/detail-long-top.png)과 [마지막 일정 아래 배너](../../output/calendar-banner-position-20261207/detail-long-footer.png)를 확인했다.

## 2026-12-07 · 카테고리별 도착 여유시간과 일정 목록·상세

- 같은 캘린더 안의 카테고리마다 내 기본값을 따로 저장한다. 위의 캘린더별 기본값 기록은 이 변경으로 대체한다. 새 일정은 직접 지정한 값, 카테고리, 앱 기본값 순으로 정한다. 0분도 직접 지정한 값이다. 계정과 카테고리 ID를 사용해 기기에 저장하므로 이름을 바꾸거나 다른 캘린더로 옮겨도 유지된다. 이전 캘린더 키는 읽거나 일괄 복사하지 않는다.
- [변경 전](qa/2026-12-07-category-arrival/before.png)에는 목록과 상세가 일정 시작과 출발을 따로 보여 줬다. [변경 후](qa/2026-12-07-category-arrival/overview.png)에는 이동 일정 한 건에 예상 출발을 한 번만 표시한다. 출발 예상이 없으면 도착 목표를, 직접 출발을 기록하면 실제 출발을 표시한다. [일반 일정](qa/2026-12-07-category-arrival/plain-final.png)은 시작·종료를 유지한다. 날짜 묶음은 실제 일정 날짜를 따르고 같은 날의 순서와 현재 시각 선은 표시한 시각을 따른다.
- **카테고리 설정**은 공유 캘린더 관리 → 팀 일정 → 카테고리 관리에서 연다. 독립 시뮬레이터에서는 해당 화면 `/schedule/categories?calendarId=51`로 진입해 [공연 준비 옆 톱니바퀴 → 2시간 30분 전 → 저장](qa/2026-12-07-category-arrival/categories.png)을 확인했다. `/schedule` → 하단 달력 → 도착 여유시간에서 [전체 카테고리](qa/2026-12-07-category-arrival/category-all.png)를 보고, 달력 → 팀 일정 옆 톱니바퀴에서 [팀의 두 카테고리](qa/2026-12-07-category-arrival/category-scope.png)를 확인했다. 공연 준비 → 앱 기본값 사용으로 [10분 전 복원](qa/2026-12-07-category-arrival/restored.png) 후에도 기존 일정의 출발은 그대로였다.
- **일정 확인과 편집**은 `/schedule` → 하단 달력 → 보기 설정 → [상세형](qa/2026-12-07-category-arrival/agenda-final.png) 또는 [목록형](qa/2026-12-07-category-arrival/list-final.png) → [공연 리허설](qa/2026-12-07-category-arrival/detail-final.png) → 상단 연필 → [시작](qa/2026-12-07-category-arrival/edit-time.png) 또는 [도착 목표](qa/2026-12-07-category-arrival/edit-override.png)에서 진행했다. 시작은 오후 9시이고, 40분 이동에 150분 일찍 도착하면 오후 5시 50분 출발이다. 이 일정에서만 5분 줄이면 출발은 오후 5시 55분, 도착 목표는 오후 6시 35분으로 바뀐다. [다른 표시 상태](qa/2026-12-07-category-arrival/states.png)와 [다크 모드](qa/2026-12-07-category-arrival/dark.png)도 확인했다.
- **디자인 근거**로 Oh My Design의 omd:apply와 루트 DESIGN.md 14, 19–21, 29–30행을 적용했다. UI UX Pro Max의 터치 영역과 펼침 상태, Impeccable의 정보 위계와 중복 제거, Lucian UX/UI의 인라인 펼침과 증감 버튼을 대조했다. Libraries.dev의 피드백·모션 원칙을 참고해 기존 160ms 전환과 동작 줄이기, 저장 중 중복 입력 방지, 저장 후 초점 복귀를 사용했다. [omd:designer-review](qa/2026-12-07-category-arrival/.reviews/designer-review-round-1.md)와 [omd:final-qa](qa/2026-12-07-category-arrival/.reviews/final-qa-round-1.md)에 근거를 남겼다.
- **검증 범위**는 실제 React Native 앱, 독립 iPhone 시뮬레이터 iOS 27.0 402 × 874pt, 일반 글자 크기, 한국어, 로컬 테스트 API다. Figma Starter 호출 제한으로 온라인 파일은 변경하지 않았다. Jest 389개 모음 4,397개 테스트와 TypeScript 통과, 변경 대상 ESLint 오류 0건과 경고 19건을 확인했다.

### 2026-12-07 — 조회 화면 배너 확대

- 사용자 선택: 검색 결과·알림함·공유함·내 정보. 실제 native 코드의 스크롤 콘텐츠 마지막에 공통 배너를 배치했다. 알림 더 보기와 기존 빈 상태/에러 복구를 유지한다. 검색은 결과가 있는 경우에만 배너를 제공한다.
- 입력 중 오탭 방지를 위해 키보드 표시 시 공통 배너를 숨긴다. 화면 비활성, 공유/프로필 모달, 로딩·에러(각 화면 조건)도 제외한다. 기존 FREE/adsEnabled/ATT/UMP 조건, 개발 테스트 광고, no-fill 숨김을 재사용한다.
- 스킬: omd:apply+DESIGN.md(기존 화면 보존), UI UX Pro Max(터치 간격·스크롤·안전영역), Impeccable(Operate; 직접 문서 확인, 장식·새 모션 제외), Lucian UX/UI(앞선 banner 검색은 광고 SDK에 적합한 후보 없어 이식하지 않음), Libraries.dev(광고에 시각 효과 불필요), omd:designer-review/final-qa(qa/2026-12-07-calendar-advertising/.reviews/expanded-placements-review.md).
- 진입 경로: 달력 → 검색 → 2자 이상 검색 → 키보드 닫기 → 결과 하단; 달력 → 알림함 → 목록 하단; 달력 → 공유함 → 일정/캘린더 탭 하단; 달력 → 내 정보 → 하단. 각 화면에서 상세 진입/복귀, 모달 및 키보드 전환을 확인해야 한다.
- 기존/관련 테스트 23개와 TypeScript 통과, 키보드 숨김 테스트 추가 검증. 실제 광고 SDK/VoiceOver/라이트·다크 시뮬레이터 화면 검증은 localhost:5522 미응답으로 미완료. Figma 아티팩트는 변경하지 않았다. TestFlight에는 새 빌드 배포가 필요하다.

## 2026-12-07 · 시작 시간과 도착 목표를 따로 편집

- [등록·수정·미리보기](qa/2026-12-07-category-arrival/arrival-editor.png)의 ‘일찍 도착’ 행과 시작 시간 선택기에 있던 여유시간 조절을 없앴다. [평소에는](qa/2026-12-07-category-arrival/schedule-forms.png) 카테고리 기본값을 적용하고 이동 정보에 예상 출발과 도착 목표를 표시한다. [시작 시간](qa/2026-12-07-category-arrival/time-only.png)은 실제 일정 시간을 바꾼다. [도착 목표 옆 연필](qa/2026-12-07-category-arrival/target-controls.png)을 누르면 이 일정에만 적용할 여유시간을 조절한다. 한쪽을 열면 다른 쪽을 접는다.
- 독립 iPhone 시뮬레이터와 로컬 테스트 API에서 `/schedule` → 공연 리허설 → 일정 수정 → [시작](qa/2026-12-07-category-arrival/edit-time.png) → [도착 목표](qa/2026-12-07-category-arrival/edit-adjust.png) → [5분 줄이기](qa/2026-12-07-category-arrival/edit-override.png) 순서로 확인했다. 오후 9시부터 10시까지인 일정은 유지하고 출발만 오후 5시 50분에서 5시 55분으로, 도착 목표는 오후 6시 30분에서 6시 35분으로 바뀌었다.
- 같은 조건으로 세 화면을 비교하기 위해 `/internal/schedule-ui-preview?view=create&example=arrival`에서 등록, `view=edit`에서 수정, `view=quick`에서 미리보기를 열었다. 각 화면에서 시작 또는 시간 수정 → 도착 목표 → 5분 줄이기 → 시간 수정으로 돌아가며 교대로 열리는지 확인했다. [다크 모드](qa/2026-12-07-category-arrival/arrival-dark.png)도 비교했다.
- Oh My Design의 omd:apply와 DESIGN.md 19–21행, Impeccable로 중복 편집 영역을 제거했다. UI UX Pro Max로 누를 수 있는 영역과 접근성 이름을 확인했다. Lucian UX/UI의 펼침·증감 패턴과 Libraries.dev의 피드백 원칙을 참고해 기존 선택기 전환과 누름 효과를 유지하고 바로 시각을 갱신했다. [omd:designer-review](qa/2026-12-07-category-arrival/.reviews/designer-review-round-2.md)와 [omd:final-qa](qa/2026-12-07-category-arrival/.reviews/final-qa-round-2.md)에 화면별 근거와 검사 범위를 기록했다.

## 2026-12-07 · 일정 입력 화면 가독성 재검토

- [변경 전](qa/2026-12-07-schedule-input-review/before.png)에는 날짜와 시각이 네 칸으로 떨어져 있었고 ‘같은 날’은 비활성처럼 보였다. [변경 후](qa/2026-12-07-schedule-input-review/flow.png)에는 시작과 종료를 한 줄씩 읽고, 날짜와 시각은 따로 누른다. 여유시간의 시·분도 한 묶음으로 표시한다. 조절할 때만 ‘이 일정의 여유시간’을 보여 준다. 카테고리 기본값과 실제 일정 시각을 유지한다.
- 시뮬레이터의 `/internal/schedule-ui-preview?view=create` → [빈 일정 → 종료 시간 켜기 → 종일](qa/2026-12-07-schedule-input-review/empty.png)을 확인했다. `/internal/schedule-ui-preview?view=create&example=arrival`에서 등록, 같은 예시의 `view=edit`에서 수정, `view=quick`에서 미리보기를 열었다. [기본 상태](qa/2026-12-07-schedule-input-review/forms.png) → [시작 시간 또는 시간 수정](qa/2026-12-07-schedule-input-review/time.png) → [도착 목표](qa/2026-12-07-schedule-input-review/lead.png) → 5분 늘리기 → 5분 줄이기 순으로 확인했다. [다크 모드](qa/2026-12-07-schedule-input-review/dark.png)도 대조했다.
- Product Design의 audit 절차로 입력 과정을 다시 캡처했다. Oh My Design의 omd:apply와 DESIGN.md 19–21, 29–30행, Impeccable로 시각적 구분을 줄였다. UI UX Pro Max의 터치 영역과 대비, Lucian UX/UI의 접힘·펼침 및 증감 동작, Libraries.dev의 피드백 원칙을 대조했다. 새 모션 없이 선택한 부분만 강조하고 출발과 도착을 즉시 갱신한다. [omd:designer-review](qa/2026-12-07-schedule-input-review/.reviews/designer-review-round-1.md)와 [omd:final-qa](qa/2026-12-07-schedule-input-review/.reviews/final-qa-round-1.md)에 검토 결과를 기록했다.

## 2026-12-07 · 일정 입력에서 출발과 시작을 시간순으로 묶기

- [변경 전후](qa/2026-12-07-unified-time/before.png)를 비교하고 [등록·수정·미리보기](qa/2026-12-07-unified-time/forms.png)의 이동 일정을 ‘오늘　오후 5:50 출발 → 오후 9시 시작’으로 묶었다. 경로 아래의 시각과 경로 안의 이동시간 숫자를 덜어냈다. [파란 출발](qa/2026-12-07-unified-time/flow.png)을 눌러 이동시간과 도착 목표를 확인하고 이 일정의 여유시간을 바꾼다. [시작](qa/2026-12-07-unified-time/time.png)을 누르면 원래 일정 시각이 열린다. 종일과 종료 설정은 등록·수정의 일시 펼침에 있다.
- iOS 27.0 독립 시뮬레이터와 로컬 테스트 API를 사용했다. `/internal/schedule-ui-preview?view=create&example=arrival`, `/internal/schedule-ui-preview?view=edit&example=arrival`, `/internal/schedule-ui-preview?view=quick&example=arrival`에서 출발 → [5분 늘리기](qa/2026-12-07-unified-time/lead.png) → 시작을 눌렀다. 목표가 오후 6:30에서 6:25로, 출발이 오후 5:50에서 5:45로 바뀌고 시작은 오후 9시로 유지됐다. `/internal/schedule-ui-preview?view=create`에서 [종료 설정과 종일](qa/2026-12-07-unified-time/empty.png)을 확인했다.
- Oh My Design의 omd:apply와 DESIGN.md 19–21, 24, 29–30행, Impeccable로 [세 화면의 중복 숫자](qa/2026-12-07-unified-time/forms.png)를 줄였다. UI UX Pro Max로 [작은 화면](qa/2026-12-07-unified-time/small.png), [다크 모드](qa/2026-12-07-unified-time/dark.png)와 터치 영역을 확인했다. Lucian UX/UI에서 한 번에 한 조절 영역을 여는 방식을, Libraries.dev에서 누름 피드백과 값의 즉각적인 갱신을 참고했다. 장식용 동작은 추가하지 않았다.
- [omd:designer-review](qa/2026-12-07-unified-time/.reviews/designer-review-round-1.md) 및 [omd:final-qa](qa/2026-12-07-unified-time/.reviews/final-qa-round-1.md)를 기록했다. 네이티브 앱을 수정했으며 Figma는 호출 한도로 갱신하지 못했다. 관련 Jest 372개와 TypeScript가 통과했다. 실기기와 운영 환경은 검증하지 않았다.

## 2026-12-07 · 일정 공유, 캘린더와 카테고리 등록

- 확정한 ‘출발 → 시작’의 표시·편집 원칙과 공유·등록 규칙을 [일정 입력 디자인 문서](schedule-input-design.md)에 저장하고 워크스페이스의 `DESIGN.md` 21–23행에서 연결했다. 공유·등록 화면의 제목은 16pt, 입력과 주요 동작은 14–15pt로 맞췄다. 검수 자료는 기기 기본 글자 크기로 제작했다.
- [수정 전](qa/2026-12-07-share-and-create/before.png)과 [수정 후](qa/2026-12-07-share-and-create/forms.png)를 실제 앱에서 비교했다. `/schedule/88` → 일정 공유 → [직접 공유와 권한](qa/2026-12-07-share-and-create/share.png) → 공유 범위 → [링크 초대와 설정](qa/2026-12-07-share-and-create/link.png)을 확인했다. `/share/local_fixture_only_1207` → 초대 수락에서 실제 일정 시간과 장소가 같은 형식으로 표시됐다. 발신자의 출발 시각과 출발지는 공유 요약에서 제외했다.
- `/schedule/calendars` → [새 캘린더 만들기](qa/2026-12-07-share-and-create/calendar.png) → 표시 색상 → 공유 범위, `/schedule/categories` → [새 카테고리 만들기](qa/2026-12-07-share-and-create/category.png) → 표시 색상 → 만들기를 확인했다. 공유 캘린더의 카테고리도 같은 입력을 사용한다. 색상표와 선택지는 한 번에 하나만 펼친다.
- Oh My Design의 omd:apply와 DESIGN.md, Impeccable로 중복된 범위 선택과 빈 초대 패널을 정리했다. UI UX Pro Max로 터치 높이와 대비를 확인했다. Lucian UX/UI의 선택·접힘·처리 중 상태와 Libraries.dev의 피드백 원칙을 적용해 기존의 짧은 전환과 모션 감소를 유지했다. [다크 모드](qa/2026-12-07-share-and-create/dark.png), [omd:designer-review](qa/2026-12-07-share-and-create/.reviews/designer-review-round-1.md), [omd:final-qa](qa/2026-12-07-share-and-create/.reviews/final-qa-round-1.md)를 기록했다.
- iPhone 시뮬레이터와 로컬 테스트 API로 검증했다. 실제 초대 전송과 운영 데이터 변경은 없었다. 네이티브 앱과 문서를 수정했으며 Figma 파일은 변경하지 않았다. 관련 테스트 202개와 TypeScript가 통과했다.

## 2026-12-07 · 캘린더 일정 시트 드래그와 블러

- 사용자 녹화 두 건에서 주변 주의 블러가 시트 이동보다 앞서 한 프레임 만에 켜졌다. 시트 위치와 블러에 같은 제스처 진행값을 적용했다. 올리면 주변 주가 서서히 흐려지며 물러나고, 내리면 반대 순서로 드러난다. 선택한 주는 이동 중에도 선명하다.
- 시트의 드래그를 UI 스레드에서 처리하고, 스크롤 영역의 높이는 펼침과 접힘 높이에서만 갱신한다. 상세형 배너는 펼침이 끝난 뒤 불러온다. 탭, 취소, 연속 탭, 동작 줄이기에서 시트가 해당 위치에 정착하도록 확인했다.
- Oh My Design과 DESIGN.md로 선택 주와 일정 시트의 위계를 확인했다. UI UX Pro Max와 Impeccable의 모션·성능 기준을 적용했다. [Lucian UX/UI #336](https://lucianlabs.dev/uxui-prompt/#336)의 손가락 추적과 놓은 뒤 정착하는 방식을 참고하고, Libraries.dev의 모션 감소 기준을 네이티브 전환에 적용했다.
- iPhone 17e 시뮬레이터의 메인 캘린더(`/schedule`) → 월간 상세형 → 12월 7일 → 손잡이를 위로 드래그 → 아래로 드래그 순서로 확인했다. 로컬 테스트 일정을 사용했다. [펼침·접힘 녹화](../../output/calendar-sheet-motion-20261207/drag-expand-collapse.mp4) · [디자인 검수](../../output/calendar-sheet-motion-20261207/.reviews/designer-review-round-1.md) · [최종 검수](../../output/calendar-sheet-motion-20261207/.reviews/final-qa-round-1.md). 관련 테스트 220개와 TypeScript 검사를 통과했다.
- [천천히 조작한 녹화](../../output/calendar-sheet-motion-20261207/slow-drag-expand-collapse.mp4)에서도 양방향 블러를 확인했다. 배너의 표시 조건은 회귀 테스트로 확인했다. 시뮬레이터의 개발 빌드에서는 테스트 광고가 채워지지 않아 펼친 시트의 광고 실물은 확인하지 못했다.

## 2026-12-07 · 캘린더 블러의 배경색 유지

- 시트가 움직일 때 주변 주의 날짜와 일정만 흐리게 했다. 달력 바탕은 같은 테마 색으로 합성하고, 선택한 주의 날짜는 선명하게 표시한다. 블러 이미지는 접힘이나 펼침 위치에서 준비하며 드래그 내내 같은 이미지를 사용한다. 처음에는 글자의 흐림이 생기고, 이어서 흐려진 글자가 천천히 사라진다.
- Oh My Design과 DESIGN.md로 선택 주의 위계를 검수했다. UI UX Pro Max와 Impeccable의 모션 연속성 기준, Lucian UX/UI #336의 제스처 진행량, Libraries.dev의 절제된 모션 및 동작 줄이기 기준을 적용했다. [디자인 검수](../../output/calendar-neutral-blur-20261207/.reviews/designer-review-round-1.md) · [최종 검수](../../output/calendar-neutral-blur-20261207/.reviews/final-qa-round-1.md).
- iPhone 17e의 `/schedule` → 월간 상세형 → 12월 7일 → 손잡이 올리기·내리기에서 [다크](../../output/calendar-neutral-blur-20261207/dark-drag.mp4)와 [라이트](../../output/calendar-neutral-blur-20261207/light-drag.mp4)를 확인했다. 같은 위치의 빈 영역을 비교했을 때 다크 모드의 드래그 중 중앙 밝기값은 5–6에서 0으로 돌아왔다. 라이트 모드는 250–251에서 253에 가까워졌다. 수정본의 양방향 전환과 선택 주 하나만 남는 상태를 확인했다. 네이티브 빌드, 관련 테스트 220개, TypeScript 검사를 통과했다.

## 2026-12-07 · 캘린더 날짜 선택 원의 세로 이동

- 같은 달에서 다른 주의 날짜를 누르면 선택 원이 행과 열을 함께 이동한다. 날짜 숫자는 제자리에 표시한다. 시트를 펼쳐 한 주에 초점이 맞으면 원은 해당 주 안에서 이동한다.
- Oh My Design과 DESIGN.md 44행에 세로·대각선 동작을 추가했다. UI UX Pro Max와 Impeccable의 공간 연속성, [Lucian UX/UI #431](https://lucianlabs.dev/uxui-prompt/#431)의 두 축 선택 표시, Libraries.dev의 동작 줄이기 기준을 적용했다. [디자인 검수](../../output/calendar-vertical-selection-20261207/.reviews/designer-review-round-1.md) · [최종 검수](../../output/calendar-vertical-selection-20261207/.reviews/final-qa-round-1.md).
- iPhone 17e 시뮬레이터의 `/schedule` → 월간 상세형에서 [접힌 화면](../../output/calendar-vertical-selection-20261207/collapsed-selection.mp4)의 12월 7일 → 8일 → 15일 → 8일 → 14일을 눌러 양방향 세로 이동과 대각선 이동을 확인했다. [펼친 화면](../../output/calendar-vertical-selection-20261207/expanded-selected-week.mp4)에서는 7일과 8일을 오가며 선택 주 한 줄을 확인했다. 관련 테스트 221개와 TypeScript 검사를 통과했다.

## 2026-12-07 · 미리 도착 버튼

- 출발 시각의 파란색만으로는 여유시간 편집 기능을 찾기 어려웠다. [변경 전후와 펼친 화면](qa/2026-12-07-arrival-control/flow.png)에서 날짜 옆의 일시 설정 화살표와 오른쪽 ‘미리 도착’ 버튼을 구분했다. 아래에는 출발과 시작을 한 줄로 유지했다. 기존 출발 시각을 눌러도 같은 설정이 열린다.
- Oh My Design과 `DESIGN.md`로 기존 시각의 위계를 유지했다. UI UX Pro Max의 터치 영역과 대비 기준을 적용하고 Impeccable을 참고해 반복되던 ‘이 일정의 여유시간’ 문구를 덜었다. Lucian UX/UI의 펼침 상태 표시와 Libraries.dev의 누름 피드백을 참고해 버튼 안의 화살표 방향과 누르는 동안의 밝기를 바꿨다. [디자인 검토](qa/2026-12-07-arrival-control/.reviews/designer-review-round-1.md)와 [최종 검수](qa/2026-12-07-arrival-control/.reviews/final-qa-round-1.md)를 기록했다.
- iOS 27.0 시뮬레이터에서 기본 글자 크기와 로컬 테스트 데이터를 사용했다. 다크 모드에서 `/schedule/88` → 일정 수정 → 미리 도착 → 5분 늘리기 → 파란 출발 시각 → 시작 시각 순으로 확인했다. [출발이 오전 9시 19분에서 9시 14분으로 바뀌고 시작은 오후 12시 30분으로 유지됐다.](qa/2026-12-07-arrival-control/change.png)
- 라이트 모드에서 `/internal/schedule-ui-preview?view=create&example=arrival`로 등록을 열었다. 같은 경로에서 `view=edit`와 `view=quick`으로 수정과 미리보기를 열었다. [세 화면의 기본 상태](qa/2026-12-07-arrival-control/forms.png)와 [버튼을 누른 상태](qa/2026-12-07-arrival-control/expanded.png)를 비교했다. 첨부 사진의 개인정보는 사용하지 않았다.

## 2026-12-07 · 첫 캘린더 가져오기와 App Store 이미지

- 큐레이션 첫 화면에 현재 캘린더의 선택 주, 일정 카드와 예상 출발 시간 열을 예시로 보여 준다. 제공처 선택, 정보 사용 안내, 일정과 카테고리 선택이 각각 다음 행동으로 이어진다. 완료 화면의 결과를 가운데 배치하고 하단에서 캘린더를 연다.
- iPhone 17e 시뮬레이터에서 첫 실행 `/onboarding/calendar-import` → Apple 캘린더 → 이용 동의 → 가져올 일정 → 카테고리 → 완료 → 캘린더를 확인했다. 기기 캘린더의 공휴일과 로컬 검수 계정을 사용했다. [실제 앱 큐레이션 흐름](../../output/onboarding-preview-20261207/curation-flow.png) · [권한 상세](../../output/onboarding-preview-20261207/after-permission-detail-light.png) · [다크 모드 첫 화면](../../output/onboarding-preview-20261207/after-intro-dark.png).
- 출시용 한국어 이미지에 추천 출발 시각, 캘린더, 빠른 일정, 지도 앱 연결, 캘린더 가져오기를 담았다. 1206 × 2622 및 1320 × 2868 불투명 sRGB PNG 다섯 장씩을 제공한다. 일정 상세 → 길찾기 → 길안내 앱 선택도 기기에서 캡처했다. [스토어 시안과 편집 원본](../app-store-assets/1.4.1/ko-KR/README.md) · [업로드용 PNG](../../output/onboarding-preview-20261207/NoLate-1.4.1-App-Store-ko-KR.zip).
- Oh My Design과 `DESIGN.md`로 최신 시간 열·카드와 브랜드 파랑을 적용했다. UI UX Pro Max로 터치 크기와 대비를 확인하고 Impeccable로 단계별 제목과 다음 동작을 정리했다. Lucian UX/UI #042의 단계 표시를 검토하고 Libraries.dev의 짧은 피드백과 동작 줄이기를 적용했다. Figma에서 기존 NoLate 스토어 시안을 확인했고, 보기 권한이어서 캡처와 텍스트를 따로 편집할 수 있는 SVG를 만들었다. [디자인 검수](../../output/onboarding-preview-20261207/.reviews/designer-review-round-1.md) · [최종 검수](../../output/onboarding-preview-20261207/.reviews/final-qa-round-1.md).
- 관련 테스트 59개와 TypeScript 검사가 통과했다. 시뮬레이터에서 Apple 캘린더 가져오기를 검수했다. Google 계정 연동과 App Store Connect 업로드는 이번 검수에 포함되지 않았다.

## 2026-12-07 · App Store 이미지 라이트 테마 통일

- iPhone 시뮬레이터의 `/schedule` → 월간 상세형 → 12월 7일 → 일정 시트 펼침의 [라이트 모드 실캡처](../../output/calendar-neutral-blur-20261207/light-expanded.png)를 두 번째 이미지에 적용했다. 다섯 장의 배경과 기기 테두리를 같은 색으로 맞췄다. [전체 시안](../app-store-assets/1.4.1/ko-KR/overview.png) · [업로드용 PNG](../../output/onboarding-preview-20261207/NoLate-1.4.1-App-Store-ko-KR.zip).
- Oh My Design과 `DESIGN.md`의 브랜드 파랑을 유지했다. UI UX Pro Max의 라이트 배경 대비와 Impeccable의 일관성 기준을 적용했다. Lucian UX/UI의 테마에 맞는 상태 표현과 Libraries.dev의 테마 일치 기준을 대조했다. 일정 미리보기와 지도 앱 시트의 회색 배경은 모달의 실제 상태다. [디자인 검수](../../output/onboarding-preview-20261207/.reviews/store-light-designer-review.md) · [최종 검수](../../output/onboarding-preview-20261207/.reviews/store-light-final-qa.md).

## 2026-12-07 · 시간 편집을 한 곳에 모은 비교 시안

- [iPhone 캡처](qa/2026-12-07-time-editor-proposal/flow.png)에서 날짜·출발·시작을 누르면 같은 편집 영역이 열린다. ‘도착 여유’에서 카테고리 기본값을 확인하고 [이 일정만 조절한 뒤 기본값으로 복원](qa/2026-12-07-time-editor-proposal/result.png)할 수 있다. 오후 12시 30분 시작과 오후 1시 30분 종료를 유지했다.
- Oh My Design과 `DESIGN.md`로 출발과 시작의 순서, 글자 크기와 연필 아이콘을 맞췄다. UI UX Pro Max의 44pt 터치 기준을 적용하고 Impeccable을 참고해 접힌 화면의 중복 동작을 제거했다. Lucian UX/UI 023·044의 한 번에 한 항목만 펼치는 동작과 Libraries.dev의 모션 감소 원칙에 따라 선택 즉시 결과를 표시했다. [화면 검토](qa/2026-12-07-time-editor-proposal/.reviews/designer-review-round-1.md)와 [최종 확인](qa/2026-12-07-time-editor-proposal/.reviews/final-qa-round-1.md)을 남겼다.
- 별도 React Native 복사본과 로컬 테스트 API를 사용했다. iOS 27.0 시뮬레이터 기본 글자 크기에서 `/schedule/88` → 일정 수정 → 시간 카드 → 도착 여유 → 1시간 줄이기 → 완료 → 시간 카드 → 도착 여유 → 기본값으로 복원 → 시작 순서로 확인했다. [라이트 모드](qa/2026-12-07-time-editor-proposal/light.png)는 테마를 바꾼 직후 메모 색이 남아 화면을 다시 열어 촬영했다.
- 기존 NoLate Figma 파일에 편집 권한이 없어 [편집용 SVG](qa/2026-12-07-time-editor-proposal/NoLate-time-editor.svg)를 별도로 제작했다. [제안의 범위와 캡처](qa/2026-12-07-time-editor-proposal/README.md)를 참고한다. 이번 시안은 실제 앱 소스에 적용하지 않았다.

## 2026-12-07 · 기존 App Store 시안의 구성 반영

- Chrome의 NoLate 1.4.1 한국어 `앱 미리보기 및 스크린샷`에 있던 여섯 장을 확인했다. 이전 시안의 상단 로고, 밝은 바탕, 파란 두 번째 제목 줄과 기능별 화면 배치를 계승했다. 첫 장은 월간 캘린더와 확대된 출발 카드, 캘린더 장은 월간과 목록을 겹쳐 배치했다. [새로운 전체 시안](../app-store-assets/1.4.1/ko-KR/overview.png).
- 실제 iPhone 앱의 일정 상세 → 길찾기 → 길안내 앱 선택, 월간 상세형과 목록형, 빠른 일정 → 예시 넣기 → 일정 미리보기, 첫 실행 → 캘린더 가져오기를 사용했다. [캡처와 편집 원본](../app-store-assets/1.4.1/ko-KR/README.md) · [두 크기의 제출 이미지](../../output/onboarding-preview-20261207/NoLate-1.4.1-App-Store-ko-KR.zip).
- Oh My Design과 `DESIGN.md`의 색과 정보 위계, UI UX Pro Max의 대비 기준, Impeccable의 시각 검수를 적용했다. Lucian UX/UI와 Libraries.dev의 테마·상태 표현을 검토해 정적인 스크린샷에는 실제 앱 상태를 사용했다. [디자인 검수](../../output/onboarding-preview-20261207/.reviews/store-reference-designer-review.md) · [최종 검수](../../output/onboarding-preview-20261207/.reviews/store-reference-final-qa.md).

## 2026-12-07 · App Store 제품 페이지 헤더와 검색 결과

- 1.4.1 출시 시안과 같은 라이트 모드, NoLate 로고, 파란 제목으로 한국어 [제품 페이지 헤더](../app-store-assets/1.4.1/ko-KR/header-3840x1646.png)와 [검색 결과 이미지](../app-store-assets/1.4.1/ko-KR/search-3840x2560.png)를 만들었다. iPhone에서 월간 상세형을 열거나 캘린더 → 보기 설정 → 목록형으로 전환한 화면과 일정 상세의 추천 출발 카드 캡처를 사용했다.
- Oh My Design과 `DESIGN.md`로 기존 위계를 유지하고 UI UX Pro Max로 문구 대비와 안전 영역을 확인했다. Impeccable로 두 이미지의 문구와 시각적 중심을 검수했다. Lucian UX/UI와 Libraries.dev의 테마 및 상태 표현을 대조해 실제 앱 화면을 사용했다. [전체 이미지](../../output/onboarding-preview-20261207/store-creatives/overview.png) · [안전 영역](../../output/onboarding-preview-20261207/store-creatives/safe-area.png) · [디자인 검수](../../output/onboarding-preview-20261207/store-creatives/.reviews/designer-review-round-1.md) · [최종 검수](../../output/onboarding-preview-20261207/store-creatives/.reviews/final-qa-round-1.md).
- App Store Connect의 iOS 1.4.1 한국어 제출 초안에 중형·대형 iPhone 스크린샷을 각 6장씩 새 순서로 배치했다. 제품 페이지 헤더와 검색 결과 이미지도 각 1장을 배치했다. 공개 App Store Connect API에서 처리 완료와 저장된 배치를 다시 읽어 확인했다. [App Store Connect 1.4.1](https://appstoreconnect.apple.com/apps/6782259686/distribution/ios/version/inflight)

## 2026-12-07 · 일정 수정 드롭다운과 입력 영역 정리 시안

- [접힌 화면](qa/2026-12-07-time-editor-proposal/dropdown/summary.png)에서 연필을 아래 화살표로 바꿨다. [펼친 화면](qa/2026-12-07-time-editor-proposal/dropdown/comparison.png)에서 중첩된 배경을 제거하고 시작·종료를 오른쪽에 맞췄다. 도착 여유를 펼칠 때만 조절기 배경을 표시한다.
- Oh My Design과 DESIGN.md로 출발의 강조색과 13–16pt 위계를 맞췄다. Impeccable로 반복되는 외곽을 정리하고 UI UX Pro Max로 44pt 터치 영역을 점검했다. Lucian UX/UI 023·044의 펼침 상태와 Libraries.dev의 모션 감소 원칙을 참고해 한 번에 한 입력만 열고 결과를 즉시 갱신했다. [디자인 검토](qa/2026-12-07-time-editor-proposal/dropdown/.reviews/designer-review-round-1.md) · [최종 확인](qa/2026-12-07-time-editor-proposal/dropdown/.reviews/final-qa-round-1.md)
- 별도 React Native 복사본의 iOS 27.0 한국어 시뮬레이터에서 `nolate:///schedule/88` → 일정 수정 → 일정 시간 편집 → 도착 여유 → 1시간 줄이기 → 도착 여유 접기 → 일정 시간 접기 → 다시 펼치기 → 도착 여유 → 기본값으로 복원 → 시작 순서로 확인했다. [다크 모드](qa/2026-12-07-time-editor-proposal/dropdown/flow.png) · [라이트 모드](qa/2026-12-07-time-editor-proposal/dropdown/light.png)
- 기존 Figma 파일의 편집 권한이 없어 [편집용 SVG](qa/2026-12-07-time-editor-proposal/dropdown/NoLate-time-dropdown.svg)와 [시안 자료](qa/2026-12-07-time-editor-proposal/dropdown/README.md)를 남겼다. 실제 앱 소스에는 적용하지 않았다.

## 2026-12-07 · 다른 앱에서 공유해 일정 저장

- App Store의 일곱 번째 이미지로 ‘공유한 약속을 일정으로 저장’을 구성했다. iPhone 17 Pro 라이트 모드에서 Safari의 약속 문장 → iOS 공유 메뉴 → NoLate → ‘일정을 저장했어요’의 [실제 녹화](../../output/external-share-logo-20261207/outside-share-light.mov)와 완료 캡처를 사용했다. [시안](../../output/onboarding-preview-20261207/share-to-schedule-preview.png).
- Oh My Design과 `DESIGN.md`의 색·정보 위계, UI UX Pro Max의 행동 가시성과 대비, Impeccable의 화면 흐름 검수를 적용했다. Lucian UX/UI와 Libraries.dev의 상태 및 테마 기준을 대조해 시스템 공유 메뉴와 실제 저장 완료 화면을 순서대로 보여 준다. [디자인 검수](../../output/onboarding-preview-20261207/.reviews/store-share-designer-review.md) · [최종 검수](../../output/onboarding-preview-20261207/.reviews/store-share-final-qa.md).
- 1206 × 2622와 1320 × 2868의 불투명 sRGB PNG를 만들었다. App Store Connect에 등록된 이전 6장과 같은 파일을 유지했고, 일곱 번째 이미지는 추가 시안이다.
- 일곱 번째 이미지의 2차 시안은 날짜와 시간이 담긴 예시 → ‘공유 → NoLate 선택’ → 같은 일정의 저장 결과 순으로 정리했다. [더 읽기 쉬운 시안](../../output/onboarding-preview-20261207/share-to-schedule-clear-preview.png). 시스템 공유 메뉴에서 NoLate만 잘라 보여 주고 결과에서 일정 이름을 확인한다. 두 크기의 PNG와 앞선 여섯 장의 파일 일치를 재검수했다.

## 2026-12-07 · 일정 수정에서 관련 항목을 네 묶음으로 구분한 시안

- [구분선만 사용한 화면과 비교](qa/2026-12-07-time-editor-proposal/grouped/summary.png)해 제목·카테고리·캘린더, 날짜·시간, 이동 경로·출발 알림, 메모를 각각 한 배경에 놓았다. [드롭다운을 펼친 상태](qa/2026-12-07-time-editor-proposal/grouped/comparison.png)에서도 시간·분 조절기에 따로 상자를 넣지 않았다.
- Oh My Design과 DESIGN.md로 NoLate의 파란 출발, 16pt 간격과 글자 위계를 유지했다. Impeccable로 중복된 이동 정보 제목을 정리하고 UI UX Pro Max로 터치 영역을 확인했다. Lucian UX/UI 023·044의 펼침 상태와 Libraries.dev의 모션 감소 원칙에 따라 한 번에 하나의 시간 입력만 열고 계산 결과를 바로 갱신했다. [디자인 검토](qa/2026-12-07-time-editor-proposal/grouped/.reviews/designer-review-round-1.md) · [최종 확인](qa/2026-12-07-time-editor-proposal/grouped/.reviews/final-qa-round-1.md)
- 별도 React Native 복사본에서 iOS 27.0 시뮬레이터의 `nolate:///schedule/88` → 일정 수정 → 일정 시간 편집 → 도착 여유 → 1시간 줄이기 → 접기 → 다시 펼치기 → 기본값으로 복원 → 시작 순서로 [다크](qa/2026-12-07-time-editor-proposal/grouped/flow.png)와 [라이트](qa/2026-12-07-time-editor-proposal/grouped/light.png)를 확인했다. 기존 Figma 파일이 읽기 전용이어서 [편집용 SVG](qa/2026-12-07-time-editor-proposal/grouped/NoLate-time-grouped.svg)를 함께 보관했다. 실제 앱 소스에는 적용하지 않았다.
- 공유를 시작하는 위치가 보이도록 07번을 다시 구성했다. 1번에 Safari 약속 화면의 실제 ‘공유’ 버튼을, 2번에 iOS 공유 메뉴 속 NoLate를 표시했다. 같은 약속의 저장 결과는 한 줄로 읽힌다. [수정 시안](../../output/onboarding-preview-20261207/share-to-schedule-context-preview.png)과 [Safari 캡처](../../output/onboarding-preview-20261207/share-context/source-safari.png)를 기록하고 두 제출 크기를 다시 검사했다.
- 이해하기 쉬운 두 동작을 기존 App Store 이미지 스타일에 맞췄다. 기기 프레임에 Safari 약속 화면을 담고 iPhone 공유 메뉴를 앞에 겹쳐, ‘공유’와 NoLate 위치를 파란색으로 표시했다. 번호 대신 한 줄 부제를 사용했다. [App Store 스타일 시안](../../output/onboarding-preview-20261207/share-to-schedule-store-preview.png) · [전체 시안](../app-store-assets/1.4.1/ko-KR/overview.png).
- 07번의 기울기와 공유 메뉴 높이를 소폭 조정하고 NoLate 선택 테두리의 여백을 넓혔다. 실제 Safari와 iPhone 공유 메뉴를 사용해 두 동작이 이어지는지 [마무리 시안](../../output/onboarding-preview-20261207/share-to-schedule-polished-preview.png)에서 확인했다.
- 공유 07번의 기기와 iPhone 공유 메뉴를 키워 중간 여백을 줄였다. 하단에 같은 예시의 실제 ‘일정을 저장했어요’ 캡처를 작게 추가해 공유 → NoLate 선택 → 저장 결과 순으로 읽히게 했다. [여백을 조정한 시안](../../output/onboarding-preview-20261207/share-to-schedule-filled-preview.png).

## 2026-12-07 · 일정 등록·수정·미리보기에 승인한 그룹형 입력 화면 적용

- [기본 정보, 시간, 이동·알림, 메모](qa/2026-12-07-grouped-schedule-forms/dark-closed.png)를 네 묶음으로 정리했다. 세 화면에서 [시간 요약 전체를 눌러](qa/2026-12-07-grouped-schedule-forms/dark-open.png) 시작·종료와 도착 여유를 편집한다. 일정별 값을 복원하면 새 일정은 이후 바꾼 카테고리의 설정을 따른다. 미리보기에서 종료만 바꿀 수도 있다.
- Oh My Design과 DESIGN.md로 색과 16pt 간격을 정하고 Impeccable로 겹친 바탕과 중복 문구를 덜었다. UI UX Pro Max로 터치 크기를 확인했다. Lucian UX/UI 023·044의 단일 펼침과 Libraries.dev의 동작 줄이기 원칙을 적용해 조절기와 시간 선택기가 번갈아 열리고 출발 결과는 바로 바뀐다. [디자인 검토](qa/2026-12-07-grouped-schedule-forms/.reviews/designer-review-round-1.md) · [최종 확인](qa/2026-12-07-grouped-schedule-forms/.reviews/final-qa-round-1.md)
- 실제 앱의 iOS 27.0 시뮬레이터에서 `nolate://internal/schedule-ui-preview?view=create&example=arrival` → 시간 → 도착 여유 → 5분 늘리기 → 기본값으로 복원 → 접기를 진행했다. 같은 경로의 view를 edit, quick으로 바꿔 수정과 미리보기를 확인했다. [라이트 모드](qa/2026-12-07-grouped-schedule-forms/light-closed.png) · [추가 옵션](qa/2026-12-07-grouped-schedule-forms/options.png) · [전체 캡처와 검증 범위](qa/2026-12-07-grouped-schedule-forms/README.md)

## 2026-12-08 · App Store 공유 이미지의 카톡 예시

- 07번의 약속 예시를 ‘내일 저녁 7시에 강남역 3번 출구에서 우리 만나자~~’로 바꿨다. 로컬 공유 파서에서 오후 7시와 강남역 3번 출구가 확인 없이 인식되는 문장이다. 말풍선은 카톡 예시로 표시했고, iPhone 공유 메뉴와 저장 완료는 이전 외부 앱 공유 화면을 사용했다. 카톡에서 직접 NoLate 공유 메뉴까지의 연결은 검증하지 않았다. [카톡 예시 시안](../../output/onboarding-preview-20261207/share-kakao-gangnam-preview.png).
- Oh My Design과 DESIGN.md의 기존 색과 위계, UI UX Pro Max의 글자 가독성, Impeccable의 화면 검수를 적용했다. Lucian UX/UI 및 Libraries.dev의 테마와 상태 기준을 참고해 실제 공유 및 성공 상태를 사용했다. [디자인 검수](../../output/onboarding-preview-20261207/.reviews/store-share-designer-review.md) · [최종 검수](../../output/onboarding-preview-20261207/.reviews/store-share-final-qa.md).
- 07번의 말풍선 위 ‘카톡 메시지 예시’ 제목을 빼고 말풍선 꼬리를 넣었다. 대화 문장이 먼저 보이는지 [수정 시안](../../output/onboarding-preview-20261207/share-kakao-bubble-preview.png)에서 확인하고 두 제출 크기를 재검수했다.
- 승인한 말풍선 시안을 App Store Connect 1.4.1 한국어 초안의 중형·대형 iPhone 슬롯에 각각 7번째로 등록했다. 두 슬롯에서 01–06번의 위치와 07번의 활성 상태를 확인했다.


## 2026-12-08 · 경로 없는 일정의 일반 알림 구현

- 사용자 구현 지시에 따라 선정된 A안을 네이티브 등록·수정·빠른 미리보기의 날짜·시간 묶음에 적용했다. 일반 일정 상세에는 개인 알림 설정을 제공해 공유 VIEWER도 본인 설정만 바꿀 수 있게 했다. 신규 기본값 없음, 단일 선택, 경로/종일 중 선호 보관, 시각 미확정 예약 금지로 구현했다. 출발 알림의 폼·필드·예약 namespace는 재사용하지 않는다.
- **omd:apply + DESIGN.md**로 기존 네 묶음·NoLate 파랑·라이트/다크 불투명 표면을 유지했다. **UI UX Pro Max**는 48pt 선택 행·유동 높이·가독성에, **Impeccable**은 시작 시각 가까이 설정을 배치하고 반복 안내를 줄이는 데 적용했다. **Lucian UX/UI #023**의 현재 값/단일 선택/설정 확장 패턴을 네이티브 상태에 참고했다. **Libraries.dev** 검토 후 즉시 선택에는 별도 효과를 추가하지 않고 권한 처리 중 기존 파란 NoLate 로딩 마크를 사용했다. 새 아이콘은 Ionicons outline이다.
- Figma는 기존 Starter MCP quota 소진으로 새 프레임을 만들지 못했다. 선정된 로컬 A안과 실제 앱을 수정한 작업이며 Figma 변경으로 보고하지 않는다. 운영 DB/운영 앱은 배포하지 않았다.
- 실제 진입: `/schedule` → 추가 → 직접 입력 → 일정 알림 → 선택/복귀. `nolate://schedule/90` → 일정 알림으로 본인 PUT을 확인했다. iPhone 17 / iOS 27.0 시뮬레이터에서 라이트·다크 선택 목록, 상세, 예약 실패/재시도, 예약 전달을 검사했다. 앱·fixture API 종료 후 OS 알림 센터 표시와 API 중단 중 profile→schedule 재진입의 유실 예약 복구를 확인했다. 서버 fixture와 실제 BE H2 트랜잭션 검사는 구분했다.
- [검증·출시 잔여 항목](qa/2026-12-08-start-reminders/README.md), [디자인 검토](qa/2026-12-08-start-reminders/.reviews/designer-review-round-1.md), [최종 QA](qa/2026-12-08-start-reminders/.reviews/final-qa-round-1.md). Android SDK/실기기 실행과 실제 재부팅·집중 모드·대량 예약은 미검증이다.

## 2026-12-08 · 코레일톡 일정공유를 개인 일정으로 저장

- 날짜와 두 역, 두 시각이 담긴 한 편은 열차번호를 입력하지 않고 개인 일정으로 저장한다. 저장 결과와 중복은 기존 상태 화면의 제목에서 구분하고, 정보가 서로 다르면 자동 저장을 멈춘다. iOS 공유 확장과 백엔드를 수정했다. Figma는 변경하지 않았다.
- **omd:apply와 DESIGN.md**로 기존 로고와 완료 체크, 일정의 시작·종료 위계를 유지했다. **UI UX Pro Max**와 **Impeccable**은 다시 공유할 때 중복 여부와 복구 방법을 짧게 안내하는 데 적용했다. **Lucian UX/UI**와 **Libraries.dev**로 처리 중·완료 상태를 검토하고 기존 전환과 동작 줄이기 동작을 유지했다.
- iPhone 17 Pro, iOS 27.0 시뮬레이터에서 테스트용 공유 앱 → iOS 공유 시트 → NoLate의 수정 전 확인 화면과 수정 후 저장·재공유·불일치 화면을 캡처했다. NoLate → 캘린더 → 운행 날짜 → 일정 상세에서 시간·장소·알림을 확인했다. 개인정보가 포함된 원본과 화면 캡처는 저장소에서 제외했다.
- [검증 기록](qa/2026-12-08-korail-share/README.md) · [omd:designer-review](qa/2026-12-08-korail-share/.reviews/designer-review-round-1.md) · [omd:final-qa](qa/2026-12-08-korail-share/.reviews/final-qa-round-1.md)
