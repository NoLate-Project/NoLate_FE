# 프로필 레이아웃 점검

2026년 12월 9~10일 · iPhone 17 시뮬레이터 · 로컬 예시 계정

[계정별 비교와 원본 캡처](index.html) · [진입 경로](../../design-changelog.md)

## omd:designer-review

| 중요도 | 확인한 문제 | 처리 결과 |
| --- | --- | --- |
| WARN | 이름과 이메일, ID가 다른 영역에 흩어졌다. | [프로필 183행](../../../app/profile.tsx#L183)에서 한 묶음에 배치하고 중복 이메일을 생략한다. |
| WARN | SNS에서 이메일을 제공하지 않으면 내부 식별 주소가 노출될 수 있었다. | [표시 규칙 2행](../../../src/routeSupport/profilePresentation.ts#L2)에서 내부 도메인을 제외하고 로그인 방식을 유지한다. |
| WARN | 글자 크기에 따라 프로필 구성이 달라지고 정보가 반복됐다. | [계정 188행](../../../app/profile.tsx#L188)과 [메뉴 25행](../../../src/modules/profile/ProfileMenuRow.tsx#L25)에서 긴 이메일과 설정값을 아래로 배치한다. |
| FYI | 이메일 가입 계정에만 필요한 동작을 확인했다. | [비밀번호 변경 202행](../../../app/profile.tsx#L202)과 [탈퇴 처리 304행](../../../src/routeSupport/useProfileScreen.ts#L304)이 같은 계정 기준을 사용한다. |

## omd:final-qa

| 항목 | 결과 | 근거 |
| --- | --- | --- |
| 브랜드 | PASS | [프로필 191행](../../../app/profile.tsx#L191)에서 ID 복사 동작에 테마별 강조색과 윤곽선 아이콘을 사용한다. |
| 정보 순서 | PASS | [첫 섹션 9행](index.html#overview)부터 계정 정보, 앱 설정, 문의와 안내, 계정 동작 순서를 확인했다. |
| 문구 | PASS | [외부 일정 335행](../../../app/profile.tsx#L335)에서 비어 있는 연결 상태 대신 다음 행동을 보여 준다. |
| 화면 자료 | PASS | [비교 14행](index.html#before)을 포함해 캡션과 대체 문구 12쌍, 제목 하나와 하위 제목 네 개를 검사했다. |
| 언어 | PASS | [한국어 문서 2행](index.html)과 한국어 앱 화면에서 회원 탈퇴 표기를 통일했다. |
| 접근성 | PASS | [설정 행 46행](../../../src/modules/profile/ProfileMenuRow.tsx#L46)은 최소 56pt다. 라이트 카드 보조 글자는 4.74 대 1, 다크는 8.44 대 1이다. [글자 확대 24행](index.html#details)에서 긴 이름과 이메일의 줄바꿈을 확인했다. |
| 화면 파일 | PASS | [그림 10행](index.html#overview)부터 지연 로딩하며 각 파일은 500KB 미만이다. |
| 링크 | PASS | [8행](index.html)부터 내부 이동과 원본 이미지 링크 16개를 검사했다. |

[계정별 회귀 테스트 91행](../../../__tests__/profileLayout.test.tsx#L91)에서 SNS 유형 네 가지와 이메일 계정의 탈퇴 입력란을 구분했다. 실제 SNS 로그인, 회원 탈퇴 제출, 비밀번호 변경 제출, 실제 기기 및 Android는 확인 범위에서 제외했다. 시뮬레이터에서 공유 키체인 쓰기 경고가 발생했으며 앱과 공유 확장 사이의 인증 정보 동기화는 확인하지 않았다.
