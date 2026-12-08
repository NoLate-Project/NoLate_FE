# 경로 없는 일정 알림 구현 검증

2026-12-08 · 네이티브 앱과 서버 초기 구현. 후속 요청으로 앱 TestFlight 1.4.2 (69), 서버 main `41b39b1` 커밋·푸시 및 운영 DB·서버 배포를 완료했다. [서버 배포 기록](../../../../NoLate_BE/docs/release/2026-12-08-start-reminder-production-deploy.md).

## 구현과 정책

- A안: 날짜·시간 묶음 안의 `일정 알림` 행. 신규·기존 모두 기본값 없음. 없음/시작 시각/5분/10분/30분/1시간/1일 전 중 하나를 선택한다.
- 등록·수정·빠른 등록은 초안에서 선택하고 저장이 성공하면 예약한다. 상세에서는 공유 일정 VIEWER도 본인 설정만 별도 PUT으로 바꾼다.
- 실제 개인 경로가 있으면 일반 알림을 중지한다. 출발 알림을 꺼도 일반 알림으로 자동 대체하지 않는다. 장소만 있는 일정은 사용 가능하다. 경로·종일 전환 중 마지막 선택을 보관하고 다시 유효하면 복원한다.
- 시각 미확정/종일/지난 알림에는 예약을 만들지 않는다. 권한 거절·정확한 알람 미허용·예약 실패·용량 부족을 성공과 구분한다.
- 서버 원본 + 계정별 AsyncStorage 복구 사본 + Expo 로컬 예약. 전체 snapshot이 확인된 경우에만 없는 ID를 취소한다. 현재 월 데이터로 알림을 지우지 않는다. 예약 ID는 `nolate:start-reminder:{memberId}:{scheduleId}`이며 출발 알림 namespace에 손대지 않는다.

## 자동 검사

- BE Gradle: **38건 통과**. 일반 설정, 장소만 있음, 경로·종일·과거 제외, 공유 접근 필터, 타인 설정 격리, 생략된 구버전 요청, H2 실제 트랜잭션에서 일정+설정 동시 커밋 및 실패 롤백, 기존 ScheduleUseCase 포함.
- FE Jest: **151건 통과 / 11개 스위트**. 예약 diff·중복 방지·권한·용량·낮은 버전 폐기·오프라인 사본 복구·부분 응답 보존·로그아웃 중 네트워크 지연·OS 저장 후 예약 예외·알림 탭 계정/권한 확인·폼/빠른 등록·기존 수정 회귀 포함.
- TypeScript `tsc --noEmit` 통과. 새 모듈/알림 행/개인 설정/API ESLint 오류·경고 없음. 관련 기존 파일의 정적 검사에서도 오류 없음(기존 app/_layout.tsx no-void 경고는 유지).
- `xcodebuild`, Debug, arm64 iOS Simulator, iOS 27.2 SDK: **BUILD SUCCEEDED**. 실제 실행은 iPhone 17 / iOS 27.0.

## iOS 실제 예약과 오프라인 확인

로컬 API fixture(127.0.0.1:59989)와 개발용 Metro(8197)를 사용했다. 운영 계정·운영 서버에 쓰지 않았다. API fixture는 실제 BE 서버 실행을 대신하지 않으며 서버 동작은 위 단위·트랜잭션 검사로 구분한다.

1. 실제 앱 조정기로 일정 90의 시작 시각 알림을 예약했다. OS 대기 목록과 영속 상태 `READY`를 확인했다. 예정 시각은 **2026-12-08 16:50:35 한국 시각**이었다.
2. 앱 프로세스와 fixture API를 모두 종료했다. 예정 시각 후 iOS 알림 센터에서 `오프라인 일정 알림 시험 / 일정 시작을 확인해 주세요.`를 확인했다. 인터넷 전체 차단/비행기 모드를 대신한 검증이라고 주장하지 않는다. 서버·실행 중인 앱 JS 없이 OS가 표시한 실제 예약 전달이다.
3. 다음 미래 예약의 OS 항목만 삭제해 0건인 것을 확인했다. 복구 사본은 남겼다. fixture API를 종료한 상태에서 `nolate://profile` → `nolate://schedule`로 다시 진입했다. OS 목록이 같은 ID **1건**, 로컬 상태가 `READY`로 복구됐다. 현재 월 화면 데이터와 별도로 동작한다.

![앱과 테스트 API 종료 후 iOS 알림 센터에 표시된 일반 일정 알림](offline-delivery.jpg)

예약 전달은 시뮬레이터의 OS 알림 센터에서 확인했다. 실기기 배터리·잠금·집중 모드와 Android 재부팅까지 검증한 결과는 아니다.

첫 unsigned/링커 서명 빌드는 권한 조회가 허용이어도 실제 예약 시 `UNErrorDomain 2003 / Source is not authorized / UNAuthorizationStatus=Denied`를 반환했다. 최소 Expo 예약도 같은 오류였다. 임시 빌드에 올바른 앱 식별자의 ad-hoc 서명을 적용하고 깨끗하게 재설치한 뒤 실제 예약이 성공했다. 실패 중에는 앱이 `FAILED`와 재시도/설정을 표시했다. 공유 Keychain/App Group 미서명 경고는 별도의 테스트 환경 제한이며 운영 서명 검증을 대체하지 않는다.

## 화면과 진입 경로

- 캘린더 `/schedule` → 상단 추가 → 직접 입력 → 날짜·시간 묶음의 일정 알림 → 선택 → 복귀. [라이트 등록](light-add.png), [라이트 선택 목록](light-options.png).
- `nolate://schedule/90` → 일반 일정 상세 → 일정 알림. 본인 개인 설정 API를 호출했다. [다크 상세](dark-detail.png), [다크 선택 목록](dark-options.png).
- 실제 수정 화면과 빠른 등록은 공통 행 연결·선택값 복원·저장 payload를 Jest로 검사했다. 추가로 네이티브 `nolate://internal/schedule-ui-preview?view=quick&example=photo-date-only`에서 [시각 미확정의 비활성 알림 행](quick-no-time.png)을 확인했다. `view=quick&example=arrival` 계열의 [경로 일정 미리보기](quick-route.png)에서는 일반 알림 행이 없다. 이 미리보기는 실제 컴포넌트를 사용하는 개발 fixture이며 사진 OCR이나 운영 파서를 실행한 결과가 아니다.
- 초기 라이트 캡처의 하단 toast는 unsigned 시뮬레이터의 기존 Expo push 등록/Keychain 경고다. 일반 알림의 선택 목록이나 서버 오류를 나타내는 제품 문구가 아니다.

## 출시 전에 남은 확인

- 운영 DB [SQL 마이그레이션](../../../../NoLate_BE/docs/schedule/start-reminder-migration.sql)과 서버 배포는 후속 요청으로 완료했다. 로그인한 TestFlight 앱에서 운영 설정 저장·snapshot 동기화·실제 알림 전달의 종단 검사는 남아 있다.
- Android SDK/기기가 없어 네이티브 빌드·정확한 알람 권한·오프라인 재부팅 전달은 미검증이다. 설치 Expo의 BOOT_COMPLETED 복원 경로는 소스로 확인했다. 앱의 fullscreen 권한은 일반 알림에 요구하지 않는다.
- iOS/Android 실기기의 잠금·집중 모드·재부팅·재설치/새 기기·대량 일정과 접근 권한 변경을 확인한다. iOS는 다른 기능의 예약을 뺀 앱 예산 60건까지만 가까운 순서로 예약하고 나머지는 WAITING_CAPACITY다. 앱을 오래 열지 않으면 예산 밖 알림은 전달을 보장하지 않는다.
- 큰 글자 크기와 VoiceOver 실기기 탐색, Android TalkBack은 후속 수동 검사다. 네이티브 역할·선택·비활성 의미와 터치 영역은 코드/테스트에서 확인했다.

[디자인 검토](.reviews/designer-review-round-1.md) · [최종 QA](.reviews/final-qa-round-1.md)
