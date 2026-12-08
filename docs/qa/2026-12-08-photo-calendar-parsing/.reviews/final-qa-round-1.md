# Final QA — round 1

Date: 2026-12-08. design_md_read_at: 2026-12-08T14:36+09:00. 대상은 디자인 검토와 동일한 네이티브 시간 부재 상태다. 소스·자동 테스트 검토로 한정한다. Voice preset: 기존 NoLate 한국어 동작 명칭.

| # | Item | Verdict | Evidence |
|---|---|---|---|
| 1 | Brand consistency | PASS | ScheduleTimeEditor.tsx:99–101,148의 기존 스타일 사용. 새 hex·폰트·간격 없음. |
| 2 | Typography hierarchy | PASS | 같은 파일:145–148의 시작 라벨 → 값 위계 유지. HTML heading 규칙은 네이티브 행에 해당 없음. |
| 3 | Voice register | PASS | 같은 파일:96,132의 `시간 선택`은 실제 선택기를 여는 동작과 일치. |
| 4 | Image / figure | PASS | 제품 이미지 변경 없음. 사용자 사진을 제품 자산으로 복제하지 않음. |
| 5 | Cross-locale parity | PASS | 기존 한국어 화면 대상이며 다른 locale 산출물 없음. |
| 6 | Accessibility | FAIL | ScheduleTimeEditor.tsx:148의 `시간 선택`은 접근성 컴포넌트 테스트 통과. 실제 iPhone 대비·줄바꿈·터치·VoiceOver는 미확인. 빌드 후 해당 상태를 확인해야 함. |
| 7 | Performance | PASS | 텍스트 분기만 추가. 새 이미지·폰트·모션·네트워크 요청 없음. |
| 8 | Links | PASS | 제품 링크 변경 없음. QA 문서의 상대 링크 대상은 같은 디렉터리에 존재. |

**Verdict: REVISION / native visual verification unresolved.** 코드 수정과 자동 테스트 결과를 전달하되 화면 QA 완료·배포 준비 완료로 표현하지 않는다. 미확인 범위를 README에 기록했다. 이 검토에서 제품 코드를 추가 편집하지 않았다.

제목 추가 수정의 근거는 README의 별도 확인 항목에 기록했다. NoLateQuickInputModule.m:255,485의 OCR 입력·신뢰도 변경은 문법 검사를 통과했고, 실제 사진의 Mac 재현 결과를 수정 파서에 전달해 당시 기대 문구를 확인했다. 원본의 최종 표기는 아래 사용자 확인 결과를 따른다. 제품의 텍스트 스타일·버튼·레이아웃 변경은 추가되지 않았다. 표의 실제 iPhone 접근성 검증 FAIL과 미배포 상태는 유지한다.

추가 기능 재검증에서는 iOS 전체 빌드·실제 앱 네이티브 OCR 호출까지 완료했다. 사용자가 원본도 `주긴보고`라고 최종 확인했으므로, iOS 결과 `오알켐 구미공장 주긴보고`는 원문과 일치하며 제목 오류 판정은 정정한다. Mac의 `주간보고` 결과를 원문 정답으로 보지 않는다. 최신 환경별 결과와 자동 테스트 308개 범위는 README에 기록했다. 화면 조작·실기기 접근성 QA는 미완료 상태를 유지한다.
