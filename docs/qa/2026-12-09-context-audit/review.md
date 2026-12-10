# 화면마다 필요한 정보와 행동 검수

design_md_read_at = 2026-12-09T18:41:20+09:00

## 확인 범위

NoLate의 외부 진입 파일 25개와 연결된 화면, 컴포넌트, 오류 처리, iOS 공유 확장과 Android 네이티브 문구를 소스에서 훑었다. 내부 개발 화면, 라이브러리, 빌드 결과는 제외했다. 진입 파일에는 앱 시작과 리디렉션도 포함된다. 화면 수나 실행한 시나리오 수와 같지 않다.

iOS 27 독립 iPhone 시뮬레이터에서 로컬 API와 가상 계정을 사용했다. 시작 상태를 읽을 수 있게 테스트 응답만 늦췄다. 변경 전 상단의 Metro 표시는 개발 도구에서 붙인 것이다. 운영 데이터와 실제 연락처를 쓰지 않았고 출발 알림을 외부로 보내지 않았다.

## omd:designer-review

| 중요도와 결과 | 이전에 보인 문제 | 수정한 곳과 확인 자료 |
| --- | --- | --- |
| BLOCK 해결 | [앱 시작](launch-before.png)에서 사용자가 열지 않은 기능의 제공사 문구가 고정돼 있었다. | `app/_layout.tsx` 518–526행과 `app/profile.tsx` 645–689행에서 문구, 링크 행과 외부 열기 동작을 제거했다. 시작은 [다크](launch-dark.png)와 [라이트](launch-light.png), 프로필은 [다크](profile-dark.png), [라이트](profile-light.png), [큰 글자](profile-large.png)에서 확인했다. 서비스 이용약관 다음에는 계정 동작이 온다. |
| BLOCK 해결 | [경로가 없는 일정](detail-before.png)에서 내 알림 설정과 참여자에게 전송하는 행동이 동시에 보였다. | `PlainScheduleDetailView.tsx` 344–346, 431–456, 471–513행에서 [접혔을 때](folded-dark.png)는 내 설정만 보인다. [명단을 펼치면](unfolded-dark.png) 참여자 아래에 전송 동작이 나온다. [라이트 접힘](folded-light.png), [펼침](unfolded-light.png), [글자 확대](detail-large.png), [경로가 있는 일정](detail-route.png)과 비교했다. 비공개일 때 숨김, 전송 중 비활성, 실패 후 재시도와 출발 시각은 자동 테스트로 확인했다. |
| WARN 해결 | [빈 알림함](notifications-before.png)에 흐린 일괄 처리 버튼이 남았다. | `app/notifications.tsx` 478–526행에서 읽지 않은 알림이 없으면 버튼을 빼고 제목 위치를 유지했다. [다크](notifications-dark.png)와 [라이트](notifications-light.png)에서 확인했다. |
| WARN 해결 | [내 장소](places-before.png)의 용어가 일정 등록과 달랐다. 없는 주소도 한 줄을 차지했다. | `app/settings/places.tsx` 307–314, 396–399, 498–518, 554–558행에 기본 출발지를 일관되게 표시하고 이름과 같은 주소는 생략한다. [다크](places-dark.png)와 [라이트](places-light.png)를 비교했다. 예전 이름과 사용자 카테고리는 보존했다. |
| WARN 해결 | [공유 캘린더](calendar-before.png)의 경로 미설정 알림이 누구의 설정인지 모호했다. 초대 수락 결과에서 공동 소유자가 보기 전용으로 분류될 수 있었다. | `app/schedule/calendars.tsx` 845–879행의 [다크](calendar-dark.png)와 [라이트](calendar-light.png)에서 공개 범위와 내 알림을 구분했다. `app/share/[token].tsx` 174–181, 383행에서 실제 멤버 역할을 우선하고 설정으로 연결한다. [무효 링크](invalid-invitation.png)와 세 역할의 수락 테스트를 확인했다. |
| WARN 해결 | [차단 목록](blocked-before.png)의 0명 표시가 빈 상태와 중복됐다. [신고 내역](reports-before.png)은 처리자 입장에서 쓰여 있었다. | `app/share/blocked.tsx` 209–227행과 `app/share/reports.tsx` 235행에서 [차단](blocked.png)과 [신고](reports.png) 문구를 정리했다. [일정 탭](inbox.png), [캘린더 탭](inbox-calendars.png)과 경로 상태 필터도 확인했다. |
| WARN 해결 | [일정 가져오기](import-before.png)에서 약속 시각과 출발 시각을 혼동할 수 있었다. | `CalendarImportEarlySteps.tsx` 85–88행에서 [출발 알림을 받는 조건](import.png)을 밝혔다. [빠른 일정](quick.png)과 [일정 수정](edit.png)에서 캘린더 아래 별도 설명이 없는 것도 확인했다. |
| WARN 해결 | 조항이 없는 응답을 넣으면 [빈 문서에 시행일과 v만 남았다](legal-before.png). | `LegalAgreementDocumentScreen.tsx` 152–155, 273–284, 332행에서 [저장된 문서와 재시도](legal.png)를 표시한다. 약관 본문은 변경하지 않았다. |
| WARN 해결 | 초대 생성과 공유함에서 HTTP 503도 권한 문제로 분류할 수 있었다. | `src/ui/requestErrorMessage.ts` 6–17행과 `ShareViewController.swift` 385–396, 835–850행에서 기술적 응답을 정리했다. 입력값별 안내와 승차권 검증 문구를 유지한다. [알람을 열 수 없는 상태](alarm-unavailable.png)도 다음 행동과 닫기를 확인했다. |

## omd:final-qa

| 점검 항목 | 판정 | 근거 |
| --- | --- | --- |
| 브랜드 | PASS | DESIGN.md 9–14, 39–40, 50–51행에 따라 준비 화면은 기존 파란 마크와 상태만 쓴다. 테마와 달력 구조를 유지했다. |
| 글자 위계 | PASS | 일반 글자와 확대 글자에서 설정과 참여자 행이 분리된다. 프로필에서 제거한 행의 여백과 아이콘이 남지 않는다. |
| 문구 | PASS | 설정, 이미 저장된 상태, 다른 사람에게 보낼 동작을 구분했다. 공유 화면과 일정 목록의 접근성 이름도 같은 역할을 쓴다. |
| 화면 자료 | PASS | 변경 전후는 시뮬레이터 캡처다. 안내 문구와 촬영 상태를 링크에 명시했다. |
| 언어 | PASS | 한국어 화면과 iOS 공유 오류 문구를 검수했다. 제공사 고유명사와 법적 고지는 임의로 번역하지 않았다. |
| 접근성 | PASS | `DepartureButton.tsx` 16–34행의 52pt 버튼은 다크 7.37대 1, 라이트 5.66대 1이다. 다크 카드와 보조 글자는 8.44대 1, 라이트 바탕과 보조 글자는 5.07대 1이다. 접힌 영역에는 누를 수 있는 전송 버튼이 없다. |
| 성능 | PASS | 별도 통신이나 새 애니메이션 없이 기존 펼침과 상태 변경을 사용한다. 캡처는 각 500KB 미만이다. |
| 연결 | PASS | 설정과 전송, 캘린더 권한별 이동, 빈 알림함, 알림 재시도, 무효 초대와 빈 문서 복구를 확인했다. |

로그인·회원가입, 운영 서버가 발급하는 초대, 실제 기기 푸시와 알람, 외부 지도 전환, iOS 공유 확장과 Android 실기기의 전 과정을 재현한 결과는 아니다. 공유 확장은 시뮬레이터 SDK 타입 검사를 했고 개발 빌드의 공유 키체인에는 접근할 수 없었다. 이전 길안내 진입점 두 개는 현재 일정으로 돌아가므로 기존 지도 화면을 다시 열지 않았다.
