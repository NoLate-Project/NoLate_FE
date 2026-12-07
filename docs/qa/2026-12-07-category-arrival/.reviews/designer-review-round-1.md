# 카테고리별 설정과 이동 일정 시각 디자인 검토

2026-12-07 · omd:designer-review · 1차 · iOS 27.0 · 402 × 874pt

워크스페이스의 `DESIGN.md` 12–14, 19–21, 29–30, 43–45행에 따라 [변경 전](../before.png)과 [변경 후](../overview.png)를 비교했다. 동일한 공연 리허설에 일반 일정과 이동 시간이 없는 전시 관람을 더해 세 가지 표시를 함께 확인했다.

## 화면별 결과

- **해결 · 정보 위계와 간격**. ScheduleAgendaCard.tsx 61–87, 104–147행에서 시각과 의미를 왼쪽 열 두 줄로 두고 위치 옆 반복 시각을 제거했다. 12pt 표 형식 숫자, 15pt 제목과 작은 카테고리 표식은 그대로다. PlainScheduleDetailView.tsx 175–205, 355–391행은 날짜를 제목 아래로 옮기고 [상세의 이동 카드](../detail-final.png)에 큰 시각을 남겼다. [일반 일정](../plain-final.png)에는 일시와 소요시간이 보인다.
- **해결 · 색과 형태**. ScheduleAgendaCard.tsx 85–87행, DepartureMapCard.tsx 33–48, 70–79행. 이동 시각을 파랑으로 구분하고 이동 카드의 28pt 숫자와 길찾기 동작을 유지했다. 새 장식이나 중첩 카드를 추가하지 않았다. 기존 12pt 증감 영역과 18pt 이동 카드 모서리를 유지했다. [다크 모드 비교](../dark.png).
- **해결 · 조작 상태**. categories.tsx 741–750, 860–875, 935–941행과 CategoryArrivalSettings.tsx 41–112, 123–168행. [카테고리별 설정](../categories.png)은 설정을 누른 행만 펼친다. 저장하기 전에는 다른 행을 선택하거나 닫아도 값이 바뀌지 않는다. [기본값으로 복원](../restored.png)한 뒤 기존 리허설의 예상 출발이 유지됐다. 읽기 전용 카테고리는 선택에서 제외한다.
- **해결 · 문구와 예외**. scheduleTravelClock.ts 15–49행에서 전날, 실제 출발, 예상 출발, 도착 목표를 구분한다. [도착 목표만 있는 일정](../arrival-only.png)은 출발로 잘못 읽히지 않는다. [수정](../edit-final.png)과 [시작 선택](../edit-time.png)은 원래 일시를 사용한다.

## 범위와 남은 확인

미해결 BLOCK 0건, WARN 0건, FYI 1건.

- **FYI · 접근성과 기기**. CategoryArrivalSettings.tsx 63–67, 148–166행 및 ScheduleAgendaCard.tsx 104–139행은 큰 글씨에서 줄바꿈한다. 일반 글자 크기와 접근성 트리에서 확인했다. 실제 VoiceOver 낭독, Android, 실기기 큰 글씨는 이번 시뮬레이터 검증에 포함하지 않았다. Figma 파일은 호출 한도로 동기화하지 않았다.
