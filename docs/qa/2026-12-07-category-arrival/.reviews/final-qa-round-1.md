# 카테고리별 도착 여유시간과 이동 일정 최종 검수

2026-12-07 · omd:final-qa · 1차 · design_md_read_at 2026-12-07T18:00:03+09:00

워크스페이스의 `DESIGN.md` 및 [디자인 검토](designer-review-round-1.md)를 적용했다. 대상은 한국어 React Native 앱과 시뮬레이터 캡처다. 제목과 동작은 짧은 명사구로 쓰고 도움말은 해요체로 쓴다.

## 검수표

| 기준 | 판정 | 근거 |
|---|---|---|
| 브랜드 | PASS | DESIGN.md 14, 19–21, 29–30행과 ScheduleAgendaCard.tsx 60–87행. 기존 색상, 시간 열, 카테고리 표식과 Ionicons outline을 유지했다. |
| 글자 위계 | PASS | PlainScheduleDetailView.tsx 175–205, 355–391행과 DepartureMapCard.tsx 30–49, 70–79행. 제목 다음에 날짜와 이동 시각을 읽는다. 원래 일시와 이동 시각을 반복하지 않는다. |
| 문체 | PASS | CategoryArrivalSettings.tsx 139–143행과 ScheduleTravelTimes.tsx 63–92행에서 새 일정의 기본값과 이 일정에만 적용되는 변경을 구분한다. |
| 이미지 | PASS | [세 화면 비교](../overview.png)는 리허설 한 건의 목록, 상세, 수정 화면을 순서대로 담았다. [카테고리 설정](../categories.png)은 조작 위치와 저장 결과를 보여 준다. 원본 시뮬레이터 캡처와 설명을 대조했다. |
| 언어 | PASS | scheduleTravelClock.ts 15–38행, dayTimelineLayout.test.ts 45–69행. 한국어 오전·오후와 날짜 경계를 확인했다. 별도 번역 화면은 없다. |
| 접근성 | PASS | categories.styles.ts의 iconAction은 44pt, ArrivalLeadControl.tsx 13–23, 46–49행의 증감 버튼은 48pt다. 입력 이름, 현재 값, 접힘·펼침과 저장 중 상태를 제공한다. ThemeContext.tsx 38–42, 60–64행 기준 흰 바탕과 어두운 카드에서 출발 시각의 대비는 각각 5.99 대 1과 7.94 대 1, 보조 문구는 5.07 대 1과 5.22 대 1이다. |
| 성능 | PASS | agendaLayout.ts 292–302행과 ScheduleAgendaViews.tsx 715–720행이 같은 시각 기준을 쓴다. 정렬 전에 시각을 한 번씩 구한다. 외부 이미지나 폰트를 추가하지 않았다. 모든 QA 이미지는 각 500KB 미만이다. |
| 연결 | PASS | scheduleCategoriesLoadState.test.tsx 115–134행, scheduleAddModalCloseFlow.test.tsx 677–716행, quickScheduleModalFlow.test.tsx 778–806행, scheduleEditRouteReturn.test.tsx 701–784행. 카테고리 전환, 개별 예외, 원래 시간 변경과 저장을 검증했다. 로컬 링크와 캡처 파일을 확인했다. |

## 결과

**PASS** · Jest 389개 모음 4,397개 테스트와 타입 검사를 통과했다. 변경 범위 ESLint는 오류 0건, 경고 19건이다. iOS 27.0 시뮬레이터, 로컬 테스트 API, 라이트·다크와 접근성 트리를 확인했다. 운영 환경의 교통 정보 및 푸시, Android 실기기, VoiceOver 청취는 검증하지 않았다.
