# 일정 입력의 시간 표시 최종 확인

2026-12-07 · omd:final-qa · 1차 · design_md_read_at 2026-12-07T18:52:54+09:00

워크스페이스의 `DESIGN.md`과 [화면 검토](designer-review-round-1.md)를 적용했다.

| 기준 | 판정 | 검증 근거 |
|---|---|---|
| 브랜드 | PASS | DESIGN.md 19–21, 29–30행과 ScheduleTravelTimes.tsx 55–58, 68–96행. 출발에 NoLate 파랑을 쓰고 Ionicons outline 화살표로 순서를 표시한다. [다크 모드](../dark.png)에서도 같은 역할을 유지했다. |
| 글자 위계 | PASS | ScheduleTravelTimes.tsx 168–178행과 ScheduleDateTimeFields.tsx 166–174행. 16pt 시각과 14pt 역할을 묶었다. [기본 화면](../forms.png)에 이동시간과 여유시간 숫자가 반복되지 않는다. |
| 문체 | PASS | ScheduleTravelTimes.tsx 78–109행. ‘출발’과 ‘시작’으로 짧게 구별하고 조절 대상은 ‘이 일정의 여유시간’으로 명시했다. |
| 이미지 | PASS | [전후](../before.png), [입력 동작](../flow.png), [5분 조정](../lead.png), [종일](../empty.png)과 실제 진입 경로를 대조했다. DESIGN.md 45행에 따라 시뮬레이터 캡처를 사용했다. |
| 언어 | PASS | scheduleFormDate.ts 14–34행 및 scheduleFormDate.test.ts 16–32행. 오늘·내일·연도 경계, 정각과 오전·오후가 바뀌는 범위를 확인했다. scheduleAddModalCloseFlow.test.tsx 722–760행에서 전날 표시와 실제 날짜 편집을 검증했다. |
| 접근성 | PASS | ScheduleTravelTimes.tsx 76–93, 168–175행과 QuickSchedulePreviewStep.tsx 225–258행. [375pt 화면](../small.png)의 등록 날짜·출발·시작 누름 영역은 44×44, 97×44, 84.5×44pt다. 여유시간 증감은 48×48pt다. |
| 성능 | PASS | ScheduleTravelTimes.tsx 37–65, 96–111행. 이미 가진 경로와 알림 값을 이용한다. 새 API 호출이나 외부 패키지를 추가하지 않았다. 캡처 보드 8개는 각각 200KB 이하다. |
| 연결 | PASS | [세 편집 화면](../time.png), scheduleEditRouteReturn.test.tsx 744–824행, quickScheduleModalFlow.test.tsx 778–875행. 카테고리 기본값과 일정별 0분, 시작·종료 이동, 재조회한 출발, 저장을 확인했다. intercityJourney.test.ts 69–75행에서 고정편 운행 시각 보존도 확인했다. |

**PASS** · Jest 관련 20개 모음 372개 테스트와 TypeScript, git diff --check를 통과했다. 대상 파일 ESLint 결과는 오류 0건, 경고 21건이다. iOS 27.0 시뮬레이터와 로컬 테스트 API에서 확인했다. 실제 기기, Android, 운영 서버와 사용자 이해도는 검증 범위에 포함하지 않았다.
