# 일정 등록·수정·미리보기 디자인 검토 2차

2026-12-07 · omd:designer-review · 독립 iPhone 시뮬레이터 iOS 27.0, 402 × 874pt, 일반 글자 크기

기준은 [루트 DESIGN.md](../../../../../DESIGN.md) 19–20, 24, 29–30, 43–44행이다. [개선 전](../before.png)은 8월 점심 일정, [개선 후](../overview.png)는 12월 리허설이다. 두 예시의 실제 데이터가 다르므로 같은 일정의 시각이 바뀐 것으로 해석하지 않는다. 개선 후 세 화면은 동일한 데이터를 사용했다.

## 결과

미해결 BLOCK 0건, WARN 1건, FYI 1건.

- **수정 완료 · 정보 위계**. ScheduleDateTimeFields.tsx 41–100, 114–120행. 시작·종료는 17pt 굵은 숫자로 표시한다. 같은 날 종료에는 날짜 반복을 줄이되 화면 읽기에는 날짜 전체를 전달한다. quickSchedulePresentation.ts 152–168행은 같은 날, 같은 오전·오후인 경우에만 범위를 줄인다.
- **수정 완료 · 조작 발견성**. ScheduleTravelTimes.tsx 61–94행. 도착 목표 옆에 pencil-outline을 붙였다. 44pt 이상의 버튼을 누르면 해당 일정에만 적용됨을 밝히고 48pt 증감 버튼을 보여 준다. 0분에서도 ‘시작 시각’으로 다시 열 수 있다. [세 화면에서 펼친 상태](../override.png).
- **수정 완료 · 겹침**. QuickScheduleEditStep.tsx 176–215, 322–338행과 QuickScheduleModal.tsx 403–422행. 처음에는 시간 선택기 하단의 적용 버튼과 펼친 미리보기의 메모가 일부 잘렸다. 내용을 스크롤 영역으로 분리하고 선택·증감 상태만큼 높이를 늘렸다. [시간 수정](../quick-picker.png)과 [5분 조절 후](../quick-adjusted.png)에서 확인했다. ScheduleAddModal.tsx 804–819행의 저장 버튼은 [제목 입력 중](../create-keyboard.png)에도 키보드 위에 있다.
- **수정 완료 · 색·간격·상태**. ScheduleDateTimeFields.tsx 107–120행과 ScheduleTravelTimes.tsx 99–112행. 스위치 가운데 정렬과 종일 날짜 열 시작점을 맞췄다. 시각 버튼은 10pt, 증감 그룹은 12pt 모서리다. [다크 모드](../dark.png)에서 실제 일정은 흰색, 출발은 밝은 파랑, 도착 목표는 흰색이다. 알림을 꺼도 이동 정보는 유지한다.
- **WARN · 자동 대비 측정 범위**. React Native 화면에 HTML용 omd check contrast를 실행할 수 없다. ThemeContext.tsx 38–42, 60–64행과 ScheduleTravelTimes.tsx 45–46행의 색을 기준으로 sRGB 상대 휘도를 계산했다. 연회색 바탕의 출발과 보조 문구는 각각 5.81 대 1, 4.74 대 1이다. 어두운 바탕에서는 8.08 대 1, 6.30 대 1이다. 저장 버튼의 흰 글자는 4.56 대 1이다. 전체 픽셀의 자동 판정 범위까지 포함하지 않는다.
- **FYI · 환경**. ScheduleTravelTimes.tsx 47, 107–108행은 폭이 좁거나 글자가 커지면 한 열로 배치한다. 실측은 iOS 일반 글자 크기에서 진행했다. Android, 큰 글자 실기기와 VoiceOver 청취는 확인하지 않았다.

## 연결 상태

[빈 등록](../empty.png), [종일](../all-day.png), [캘린더 선택](../calendar-open.png), [시작 선택](../edit-picker.png), [알림 펼침](../edit-alert.png), [수정할 항목](../quick-select.png), [다크 모드에서 조절](../dark-adjusted.png)을 함께 검토했다. 캘린더별 기본값과 일정별 예외는 scheduleAddModalCloseFlow.test.tsx 677행 이후, scheduleEditRouteReturn.test.tsx 701행 이후, quickScheduleModalFlow.test.tsx 776행 이후에서 확인한다.
