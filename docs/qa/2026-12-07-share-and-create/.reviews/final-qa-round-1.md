# 공유·등록 화면 최종 확인

2026-12-07 · omd:final-qa · 1차 · design_md_read_at 2026-12-07T19:10:03+09:00

워크스페이스의 `DESIGN.md`과 [화면 검토](designer-review-round-1.md)를 적용했다. iOS 27.0 시뮬레이터, 402 × 874pt, 한국어, 기본 글자 크기와 로컬 테스트 API를 사용했다.

| 기준 | 판정 | 확인한 근거 |
|---|---|---|
| 브랜드 | PASS | DESIGN.md 19, 22–23, 30–31행. [세 화면](../forms.png)과 [다크 모드](../dark.png)에서 Ionicons outline과 기존 파랑을 사용한다. |
| 글자 위계 | PASS | SharedScheduleSummary.tsx 62–67행, CalendarItemCreator.tsx 90–107행, ScheduleOptionRow.tsx 37–45행. 제목 16pt, 이름 입력과 설정값 15pt, 보조 정보 14pt로 정리했다. |
| 문체 | PASS | ShareInvitationSheet.tsx 348–375행. ‘보기만 가능’과 ‘수정·삭제 가능’은 선택한 권한의 결과를 명시한다. 링크 조건은 유효 기간과 인원 순으로 읽힌다. |
| 이미지 | PASS | [직접 공유와 수락 후](../share.png), [링크 선택](../link.png), [캘린더](../calendar.png), [카테고리](../category.png)를 로컬 시뮬레이터 진입 순서와 대조했다. DESIGN.md 46행을 적용했다. |
| 언어 | PASS | SharedScheduleSummary.tsx 15–34행, shareInvitationAlarmRecovery.test.tsx 111–128행. 같은 날의 정각은 간결하게 표시하고, 종일·다음 날·종료 없음과 전체 날짜 접근성 문구를 확인했다. |
| 접근성 | PASS | CalendarItemCreator.tsx 56–87행, ScheduleOptionRow.tsx 16–35행. 접근성 트리에서 이름 입력 52pt, 설정·만들기 48pt, 닫기·색상·기간 및 인원 선택 44pt 높이를 확인했다. 흰색과 활성 버튼 파랑의 대비는 6.16 대 1이다. |
| 성능 | PASS | CalendarItemCreator.tsx 24–44행, calendars.tsx 341–365행. 기존 모션 감소 설정을 따르며 접힌 선택지는 렌더링하지 않는다. 키보드 완료와 버튼 연속 입력으로 같은 요청이 반복되지 않는다. |
| 연결 | PASS | scheduleCalendarAlarmRecovery.test.tsx 177–228행, scheduleCategoriesLoadState.test.tsx 210–252행, shareInvitationSheetAsyncState.test.tsx 160–273행. 선택값 보존, 생성 후 접기, 링크 오류 재시도, 다른 설정의 기존 링크 재공유 방지를 검증했다. |

**PASS** · 관련 Jest 20개 모음 202개 테스트와 TypeScript 및 git diff --check를 통과했다. 대상 파일 ESLint 오류 0건, 경고 6건. 초대 전송은 모의 처리했고 운영 서버나 실기기에서 확인하지 않았다.
