# Designer review · round 1

대상: `src/modules/schedule/components/form/ScheduleStartReminderRow.tsx`, 등록/수정/빠른 등록 연결, 일반 상세의 개인 설정. 기준: `/Users/mac/IdeaProjects/NoLate/DESIGN.md`. 모바일, 한국어, 라이트/다크. 실제 캡처는 상위 README를 따른다. Figma 프레임 변경 없음.

| 항목 | 판정·근거 |
|---|---|
| Typography | FYI · 공통 행 16/23, 선택 제목 20/28. 기존 iOS 시스템 글꼴과 위계 사용. Row:87–94. |
| Color budget | PASS · 기존 `useScheduleFormGroup`의 중립 표면·보조색·파랑 체크 하나. 새 장식/색상 없음. Row:16–20,84–95. |
| Radius | PASS · 기존 group의 14pt 사용. 선택기 max-width만 480pt로 제한. Row:91. |
| Component states | PASS · 선택 radio/checked, 비활성, busy, pressed/focus, 권한/실패/용량 복구. Row:27–80. UI 상태 테스트 포함. |
| Mobile layout | PASS(일반 크기) · 402pt iPhone 실제 캡처에서 행·단일 선택 목록·하단 폼 잘림 없음. 확대 글자는 미검증으로 출시 기록에 명시. |
| Motion | PASS · 선택/복귀는 즉시, 권한 처리에는 기존 NoLate 로딩 마크. 새 모션 라이브러리 미도입. Row:78. |
| Hierarchy | PASS · 날짜·시간 안에 배치, 경로 있는 일정은 숨김. AddDateTimeSection:61, EditScreen:408, QuickPreviewStep:365. |
| Brand/voice | PASS · ‘일정 알림’, ‘없음’, 설정/다시 시도 문구가 실제 동작과 일치. 일반 알림에 ETA·경로 입력을 요구하지 않음. |

WARN · 초기 라이트 캡처의 Expo Keychain debug toast는 unsigned 테스트 환경의 기존 경고다. 제품 화면으로 배포할 요소가 아니다. QA README에 원인과 재설치 후 성공을 구분했다.

WARN · 일반 크기 외 Dynamic Type/VoiceOver/TalkBack과 Android 실기기 검증은 출시 전 항목이다. 자동 검사를 실기기 검증으로 대체해 보고하지 않는다.

일반 크기 iOS UI에서 수정이 필요한 BLOCK 항목은 발견하지 않았다. 이 판정은 실제 단말의 알림 전달/재부팅 출시 판정을 포함하지 않는다.
