# TestFlight 1.4.2 (69)

2026-12-08 · iOS TestFlight 업로드. App Store 공개 심사·출시는 수행하지 않았다.

- 기존 공개 버전: App Store Connect에서 1.4.1 (68), READY_FOR_SALE을 확인했다.
- 최초 1.4.1 (69) 시도는 Apple의 승인된 버전보다 높은 CFBundleShortVersionString 요구 및 닫힌 1.4.1 release train 때문에 업로드 전 검증에서 거부됐다. 버전을 1.4.2로 한 단계 올렸다.
- 최종 앱과 공유 확장·위젯·Live Activity 확장: 모두 1.4.2 (69). 패키지/잠금 파일/네이티브 버전과 배포 설정 검사를 맞췄다.
- Release 아카이브·codesign deep/strict 검사·실제 번들의 scene manifest/세 확장/운영 API/일반 알림 모듈 검사를 통과했다. 테스트 API `127.0.0.1:59989`는 번들에 없다.
- 전체 검사: 397 suites / 4,470 tests 통과, TypeScript 통과, ESLint 오류 0개(기존 경고 271개). 버전 메타데이터 변경 후 Release 설정과 아카이브 검사를 다시 통과했다. 공유 일정 일시 영역을 개별 접근성 요소로 읽어 개인 알림 버튼에 접근할 수 있게 한 기존 변경에 맞춰 회귀 테스트 기대값을 수정했다.
- 1.4.2 (69) Xcode 업로드: EXPORT SUCCEEDED / Upload succeeded. Apple 처리 후 내부 테스트 상태를 아래에 기록한다.
- 업로드 후에도 App Store 1.4.1 (68), READY_FOR_SALE과 선택 빌드가 바뀌지 않은 것을 API로 확인했다. TestFlight 업로드가 공개 App Store 출시를 수행하지 않는다.
- 후속 서버 배포 요청으로 2026-12-08 19:20 KST 일반 일정 알림 DB 마이그레이션과 서버 `41b39b1` 배포를 완료했다. [서버 배포 기록](../../../NoLate_BE/docs/release/2026-12-08-start-reminder-production-deploy.md). 로그인한 TestFlight 앱에서의 운영 알림 저장·전달 종단 검사는 별도로 남는다.

아카이브·검사·업로드 기록: `/private/tmp/nolate-testflight-69.f1a2ti98/`. 최종 서명 아카이브는 `NoLate-1.4.2.xcarchive`다. 임시 컴파일 출력 2.5GB와 거부된 1.4.1 아카이브는 정리했다.

## Apple 처리 상태

- 최종 버전/빌드: **1.4.2 (69)**.
- Apple 처리: **VALID**, expired=false. Build ID: `4428297d-83e2-4e9a-81de-bf1bc3c0bcb0`.
- 내부 상태: `IN_BETA_TESTING`. 기존 자동 배포 내부 그룹의 `/betaGroups/{id}/builds` 응답에 새 빌드가 포함되는 것을 확인했다.
- 별도 외부 테스트/공개 App Review 제출은 하지 않았다. App Store 공개 버전/선택 빌드는 1.4.1 (68)로 유지됐다.
- 이 자동 배포 그룹의 build 역조회 `filter[builds]`는 0개를 반환했고, 명시적 연결 요청은 422로 거부됐다. 기존 그룹의 정방향 builds 조회에는 새 빌드가 포함됐다. 그룹의 자동 배포 설정·테스터 구성은 바꾸지 않았다.
- 참고: [Apple 내부 테스트 그룹/자동 배포 안내](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers).
