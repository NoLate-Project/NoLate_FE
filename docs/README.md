# NoLate 앱 문서 안내

2026-12-08 정리. 앱 화면과 현재 개발 범위를 먼저 읽고, 과거 검증은 필요한 경우에만 찾아본다.

## 현재 기준

| 문서 | 역할 |
| --- | --- |
| [일정 입력과 공유](schedule-input-design.md) | 등록·수정·미리보기와 시각 표시 기준. 현재 작업 중인 변경은 검토/반영 상태를 함께 확인한다. |
| [일반 일정 알림 설계](design/schedule-start-reminder/README.md) | 경로 없는 일정 전용 로컬 알림의 배치·상태 검토안. 미구현이며 Figma 원본은 호출 한도로 미생성. |
| [디자인 변경 기록](design-changelog.md) | 날짜별 결정·캡처·검증 범위. 최신 항목과 현재 DESIGN.md를 함께 읽는다. |
| [실제 미디어 평가](quick-schedule-raw-media-benchmark.md) | OCR/STT 입력 평가 절차. 특정 날짜의 결과는 현재 인식률 보장이 아니다. |
| [라이선스 안내](third-party-notices.md) | 앱에 사용하는 데이터·에셋 출처 |
| [iOS 검증 실행](../e2e/ios/README.md) | 설치된 앱에 대한 테스트 실행 조건 |
| [통합 문서 안내](../../NoLate_BE/docs/README.md) | 현재 제품·서버·운영 기준 |
| [전체 기능 현황](../../NoLate_BE/docs/product/feature-inventory.md) | 현재 구현과 남은 검증 |
| [2차 후보 비교](../../NoLate_BE/docs/product/phase-2-candidates.md) | 전체 기능 검토와 우선순위 제안 |

## 검증·보관

- `qa/`: 날짜별 화면/상태 검증과 검토 기록. 파일 유무만으로 실기기·운영 통과를 판정하지 않는다.
- `evidence/`: 실험별 산출물. 이미지·로그의 상대 경로를 유지한다.
- [보관 안내](archive/README.md): 종료된 내장 길안내와 오래된 UI 감사.
- [전체 문서 목록](../../NoLate_BE/docs/document-catalog.md): 현재 파일별 분류.

현재 일반 일정·출발 알림은 외부 지도 연결을 사용한다. 이전 길안내 문서의 Live Activity·승차/하차 단계·ODsay 실행 절차를 현재 요구사항으로 다시 적용하지 않는다. 새 화면 작업에는 작업공간 AGENTS.md의 디자인 절차를 따른다.
