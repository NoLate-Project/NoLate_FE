# 일정 입력 화면 최종 확인

2026-12-07 · omd:final-qa · 1차 · design_md_read_at 2026-12-07T18:21:17+09:00

워크스페이스의 `DESIGN.md`과 [가독성 검토](designer-review-round-1.md)를 적용했다. 앱의 짧은 한국어 항목명과 해요체 접근성 안내를 기준으로 삼았다.

| 기준 | 판정 | 확인한 근거 |
|---|---|---|
| 브랜드 | PASS | DESIGN.md 19–21, 29–30행과 ScheduleDateTimeFields.tsx 51–60, 102–117행. iOS 기본 글꼴, 기존 파랑, 날짜 10pt와 여유시간 12pt 모서리를 유지했다. |
| 글자 위계 | PASS | ScheduleDateTimeFields.tsx 68–76, 103–117행. 시작과 종료는 각 한 행이다. 날짜 15pt와 시각 17pt를 구분한다. [등록·수정·미리보기](../forms.png)에서 확인했다. |
| 문체 | PASS | ScheduleTravelTimes.tsx 67–70, 88–94행. ‘이 일정의 여유시간’은 조절 대상과 범위를 함께 나타낸다. 기본 화면에 설명을 추가하지 않았다. |
| 이미지 | PASS | [세 단계 비교](../flow.png), [종일 전환](../empty.png), [다크 모드](../dark.png)의 화면과 제목을 대조했다. 각 자료는 시뮬레이터 캡처 세 장을 순서대로 보여 준다. |
| 언어 | PASS | ScheduleDateTimeFields.tsx 39–42, 58–76행. 같은 날과 마지막 날, 오전·오후 형식을 유지한다. 별도 언어 화면은 없다. |
| 접근성 | PASS | ArrivalLeadControl.tsx 20–30, 51–60행 및 ScheduleDateTimeFields.tsx 45–59행. 접근성 트리에서 날짜·시각·도착 목표의 높이 44pt와 증감 버튼 48 × 48pt를 확인했다. 미리보기의 보조 문구 대비는 라이트 4.74 대 1, 다크 6.30 대 1이다. |
| 성능 | PASS | ArrivalLeadControl.tsx 14–18, 35–46행. 화면 크기에 맞춰 기존 네 버튼을 배치한다. API 요청이나 애니메이션, 외부 패키지를 추가하지 않았다. 각 이미지가 500KB 미만이다. |
| 연결 | PASS | scheduleEditRouteReturn.test.tsx 367–398, 448–455행 및 quickScheduleModalFlow.test.tsx 806–870행. 시작과 종료의 독립 입력, 0분, 증가·감소, 원래 시각 유지, 저장을 검증했다. |

**PASS** · 관련 Jest 19개 모음 345개 테스트가 통과했다. 이번 변경 파일의 ESLint 오류·경고는 0건이다. 시뮬레이터와 로컬 테스트 API를 사용했다. Figma 파일 변경, 운영 환경 확인, 실기기 사용성 테스트는 이번 검토에 포함하지 않았다.
