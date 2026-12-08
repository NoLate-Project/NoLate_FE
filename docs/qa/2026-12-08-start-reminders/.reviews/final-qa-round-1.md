# Final QA · round 1

Read-only critic. 대상은 A안 네이티브 UI와 검증 산출물이며, 제품 전체의 운영 출시 승인은 아니다. 기준: `/Users/mac/IdeaProjects/NoLate/DESIGN.md`, 같은 디렉터리의 designer review. 한국어 UI(간결한 해요체 안내 + 명사형 라벨), iPhone 17 일반 글자 크기.

| 고정 항목 | 결과 | 근거 |
|---|---|---|
| 1 Brand consistency | PASS | `ScheduleStartReminderRow.tsx:17`의 기존 테마/group, `:84`부터 기존 4/8pt 간격·시스템 글꼴·중립 표면. Row 모달은 기존 group radius를 사용한다. `:78`의 NoLate 로딩 마크와 outline 아이콘 일치. |
| 2 Typography hierarchy | PASS | `Row:64`의 단일 native header → `:70`의 단일 선택 목록. HTML heading 검사는 네이티브 header/본문 위계로 적용했다. 캡처에서 날짜·시간과 알림 행의 소속이 분명하다. |
| 3 Voice register | PASS | 라벨 ‘일정 알림/없음/시작 시각’, 안내 ‘확인해 주세요/못했어요’. `Row:45`부터 권한/실패/용량 안내에 실제 다음 동작을 제공한다. |
| 4 Image / figure | PASS | `README.md`의 실제 전달 이미지에 alt와 별도 검증 맥락이 있고 파일이 존재한다. 모든 개별 PNG/JPG는 500KB 미만이다. native 캡처/fixture와 서버 검증의 범위를 구분했다. |
| 5 Cross-locale parity | PASS | 새 locale을 추가하지 않은 한국어 앱 작업이다. 등록·수정·빠른 등록·개인 상세가 같은 공통 행/선택값을 사용한다. 다국어 번역 일치 검사는 해당 없음으로 범위를 명시한다. |
| 6 Accessibility | PASS | `Row:34`의 button/disabled, `:71`의 radio/checked/busy, `:62`의 modal, `:85`의 48pt 행. 대비 실측: 라이트 본문21.0·보조5.07·강조6.23, 다크 본문15.49·보조7.01·강조8.99. 기본 비활성·선택 의미를 Jest/AX tree로 확인했다. native focus는 시스템 접근성으로 전달하며 별도의 HTML/CSS/lang 속성을 추가하지 않는다. 실기기 VoiceOver/TalkBack와 큰 글자는 별도 미검증 항목이다. |
| 7 Performance | PASS | 즉시 선택에 애니메이션 라이브러리나 외부 폰트/이미지를 추가하지 않았다. 예약은 diff·직렬 큐·단일 동기화로 처리한다(`startReminder/reconcile.ts:19`, `runtime.ts:77`). 네트워크는 native 쓰기 큐를 점유하지 않는다. |
| 8 Links | PASS | QA README의 캡처와 SQL 상대 링크 8개 모두 파일 존재를 확인했다. 외부 문서 링크는 기능 설계에 표시된 Apple/Expo/Android 1차 자료이며 best-effort 검토다. 앱에 외부 링크를 새로 추가하지 않았다. |

**판정: UI/검증 산출물 PASS.** 실제 알림 예약·앱/API 종료 후 전달·오프라인 캘린더 재진입 복구를 확인했다. 시각 미확정 빠른 미리보기의 알림 행은 비활성이며, 경로 일정 미리보기에는 일반 알림 행이 없다. 설정·수정·저장 흐름은 자동 테스트와 실제 iOS 선택 화면을 함께 확인했다.

**운영 출시 판정은 보류한다.** Android SDK/실기기 빌드·정확한 알람·오프라인 부팅 복구, iOS 실기기 잠금/집중 모드/재부팅·재설치·대량 예약, 확대 글자/스크린리더 수동 확인은 README의 출시 전 항목이다. 자동 검사를 실행하지 못한 환경의 PASS로 확대하지 않는다. Figma는 quota 제한으로 수정하지 않았다. 운영 DB·앱 배포도 수행하지 않았다.
