# 일정 등록·수정·미리보기 최종 검수 2차

2026-12-07 · omd:final-qa · design_md_read_at 2026-12-07T15:30:02+09:00

[프로젝트 기준](../../../../../DESIGN.md)과 [디자인 검토](designer-review-round-2.md)를 재확인했다. 대상은 NoLate 한국어 네이티브 화면과 시뮬레이터 캡처다. 동작은 짧은 명사구로, 필요한 안내는 해요체로 표시한다.

| 항목 | 판정 | 근거 |
|---|---|---|
| 브랜드 | PASS | DESIGN.md 19–20, 24, 29–30행과 QuickSchedulePreviewStep.tsx 320–388, 487–511행. 제목과 실제 일시를 먼저 보여 주고 출발과 저장에 NoLate 파랑을 쓴다. 편집은 Ionicons outline 계열이다. |
| 글자 위계 | PASS | ScheduleDateTimeFields.tsx 67–99, 107–120행과 ScheduleTravelTimes.tsx 109–112행. 일정 시각과 이동 시각을 분리하고 두 정보 모두 읽을 수 있는 이름을 붙였다. |
| 문체 | PASS | ScheduleTravelTimes.tsx 64–92행의 ‘도착 목표’, ‘이 일정에만 적용’이 변경 대상을 밝힌다. 제목이나 시간 옆에 ‘약속’이라는 별칭을 덧붙이지 않는다. |
| 이미지 | PASS | [세 화면 비교](../steps.png)는 실제 앱에서 동작을 확인한 순서대로 화면 이름과 상태를 표시했다. 편집용 SVG는 본문 70개와 벡터 그룹 35개이며 외부 이미지 참조가 없다. |
| 언어 | PASS | quickSchedulePresentation.ts 152–168행과 ScheduleTravelTimes.tsx 17–20행. 한국어 오전·오후와 전날·다음 날을 구분한다. 변경 대상은 한국어 앱 한 벌이다. |
| 접근성 | PASS | ScheduleTravelTimes.tsx 63–78, 101행, ArrivalLeadControl.tsx 13–24, 47행. 대상의 이름과 펼침 상태를 읽을 수 있고 각 증감 버튼은 48pt다. 주요 시간 텍스트 대비는 양 테마에서 최소 4.74 대 1이다. 검증 범위는 접근성 트리와 색상 값이다. |
| 성능 | PASS | useScheduleEditScreen.ts 518–536행, QuickSchedulePreviewStep.tsx 376–388행에서 이전 출발 시각의 재사용을 막고 확인된 이동 시간으로 즉시 다시 계산한다. 화면에 외부 글꼴이나 새 이미지 리소스를 불러오지 않는다. 모든 비교 이미지는 각각 500KB 미만이다. |
| 연결 | PASS | scheduleAddModalCloseFlow.test.tsx 677–707행, scheduleEditRouteReturn.test.tsx 701–786행, quickScheduleModalFlow.test.tsx 776–829행. 150분 기본값과 145분 예외, 0분 재편집, 원래 값 복귀, 시간 이동과 저장을 확인했다. 문서의 로컬 링크와 실제 파일을 대조했다. |

**PASS** · 독립 iPhone의 라이트·다크와 로컬 테스트 API를 사용했다. 12개 모음 254개 테스트와 타입 검사를 통과했다. ESLint 오류 0건, 경고 24건이다. Android 실기기, 운영 서버, Figma 온라인 동기화는 검증 범위에서 제외했다.
