# 일정 편집의 시각과 도착 목표 최종 검수

2026-12-07 · omd:final-qa · 2차 · design_md_read_at 2026-12-07T18:13:42+09:00

워크스페이스의 `DESIGN.md`과 [화면별 검토](designer-review-round-2.md)를 적용했다. 대상은 등록, 수정, 빠른 일정 미리보기와 저장 전 편집 상태다.

| 기준 | 판정 | 근거 |
|---|---|---|
| 브랜드 | PASS | DESIGN.md 19–21, 29–30행과 ScheduleTravelTimes.tsx 46–48, 61–82행. 기존 파란 출발 시각과 Ionicons의 pencil-outline을 유지한다. |
| 글자 위계 | PASS | ScheduleDateTimeFields.tsx 39–64, 80–94행과 ScheduleTravelTimes.tsx 98–110행. 일정 일시와 이동 시각을 두 묶음으로 나누고 도착 목표 아래의 중복 제목을 뺐다. |
| 문체 | PASS | ScheduleTravelTimes.tsx 66–70, 88–93행. 여유시간을 펼쳤을 때만 ‘이 일정에만 적용’을 표시한다. 다른 일정이나 카테고리 설정에는 영향을 주지 않는다. |
| 이미지 | PASS | [기본 상태](../schedule-forms.png), [시간 편집](../time-only.png), [도착 목표 편집](../target-controls.png), [다크 모드](../arrival-dark.png)에서 실제 앱의 원본 화면과 캡션을 대조했다. |
| 언어 | PASS | useDraftArrivalLead.ts 22–27행과 ScheduleTravelTimes.tsx 18–21, 39–44행. 한국어 오전·오후, 전날, 여유시간 0분일 때의 ‘시작 시각’을 확인했다. 다른 언어 화면은 없다. |
| 접근성 | PASS | ScheduleTravelTimes.tsx 65–80, 99–102행 및 ArrivalLeadControl.tsx 13–25, 42–49행. 도착 목표 전체를 누를 수 있고 44pt 이상이다. 버튼은 48pt다. 접근성 트리에서 시각·현재 값과 증감 동작을 확인했다. |
| 성능 | PASS | QuickScheduleModal.tsx 354–361, 400–410행과 useQuickScheduleDraftController.ts 224–260행. 별도 임시 여유시간과 추가 화면 높이를 제거했다. 시각 변경에 새 네트워크 요청을 추가하지 않았다. 캡처 한 장의 크기는 500KB 미만이다. |
| 연결 | PASS | scheduleAddModalCloseFlow.test.tsx 715–752행, scheduleEditRouteReturn.test.tsx 733–787행, quickScheduleModalFlow.test.tsx 806–864행. 두 편집 영역을 오갈 때 열림 상태가 겹치지 않고 시작 변경과 개별 예외가 각기 저장된다. [등록·수정·미리보기](../arrival-editor.png) 및 로컬 링크를 확인했다. |

## 결과와 범위

**디자인 검수 PASS**. 독립 iPhone 시뮬레이터 iOS 27.0, 한국어, 402 × 874pt, 보통 글자 크기, 로컬 테스트 API에서 확인했다. Android·실기기·VoiceOver 청취·운영 푸시는 확인하지 않았다. Figma 호출 한도로 온라인 파일은 갱신하지 않았다.

관련 Jest 19개 모음 345개 테스트와 TypeScript를 통과했다. 검사한 파일의 ESLint 오류는 0건이고 경고 42건은 이번에 변경한 줄 밖에 있다. 전체 작업 폴더에서는 4,398개 중 4,397개가 통과하고 알림함의 이전 페이지 새로고침 테스트가 실패했다. 광고 배너 작업만 제외한 별도 복사본에서 전체 389개 모음 4,396개 테스트가 통과했다. 두 환경의 광고 테스트 개수가 다르다.
