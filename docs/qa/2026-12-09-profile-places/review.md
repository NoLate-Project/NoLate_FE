# 프로필과 출발지 점검 기록

2026년 12월 9일 · iPhone 17 시뮬레이터 · 기본 글자 크기 · 예시 데이터

[시뮬레이터 화면 비교](index.html) · [앱 진입 경로](../../design-changelog.md)

## 디자인 검토

| 중요도 | 확인한 문제 | 처리 결과 |
| --- | --- | --- |
| WARN | 프로필에서 출발지 설정 위치를 알기 어려웠다. | 내 장소 행에 기능 또는 저장한 장소를 표시했다. [프로필 설정 99행](../../../src/modules/profile/ProfileAppSettings.tsx#L99) |
| WARN | 기본 출발지가 분류 탭, 제목, 사용 중 배지에 반복됐다. | 기본 출발지를 위에 고정하고 즐겨찾기를 그 아래에 배치했다. [내 장소 223행](../../../app/settings/places.tsx#L223) |
| WARN | 주소를 입력하기 전부터 파란 화살표가 활성화됐고 저장 실패 뒤에는 목록이 닫혔다. | 두 글자부터 검색할 수 있다. 저장 성공 후에만 시트를 닫으며 중복 입력을 막는다. [검색 285행](../../../src/routeSupport/settings/PlacesSettingsComponents.tsx#L285) · [저장 266행](../../../src/routeSupport/settings/usePlacesSettings.ts#L266) |
| WARN | 기본 출발지를 설정하지 않은 경우에도 같은 설정으로 가는 빈 탭이 있었다. | 설정 행 한 곳에서 관리한다. [출발지 검색 185행](../../../src/routeSupport/schedule/RouteSelectSearchScreen.tsx#L185) · [필터 240행](../../../src/routeSupport/schedule/useRouteSelectFavoriteController.ts#L240) |
| FYI | 테스트 서버의 기본 출발지만 비우면 기기에 남은 예전 값이 다시 등록됐다. | 기존 버전의 로컬 출발지를 이전하는 동작이다. 앱의 해제 동작은 로컬과 서버를 함께 비운다. 다른 기기에서 해제하는 경우는 별도 확인이 필요하다. [이전 처리 154행](../../../src/modules/schedule/favoriteDeparture.ts#L154) · [해제 224행](../../../src/modules/schedule/favoriteDeparture.ts#L224) |

## 최종 검수

| 항목 | 결과 | 근거 |
| --- | --- | --- |
| 브랜드 | PASS | 앱의 파란 강조색과 비활성 색을 사용한다. [선택 표시 44행](../../../src/modules/profile/ProfileAppSettings.tsx#L44) · [검색 버튼 408행](../../../src/routeSupport/settings/PlacesSettingsComponents.tsx#L408) |
| 정보 순서 | PASS | 프로필 요약, 기본 출발지, 즐겨찾기 순서다. 비교 문서에는 제목 하나와 하위 제목 8개가 있다. [비교 문서 10행](index.html#overview) |
| 문구 | PASS | 출발지 설정과 경로의 즐겨찾기 저장에 같은 명칭을 쓴다. [저장 버튼 77행](../../../src/routeSupport/schedule/RouteSelectFavoriteSaveSheet.tsx#L77) |
| 화면 자료 | PASS | 24개 그림의 캡션과 대체 문구를 구분하고 원본 파일 경로를 검사했다. [비교 문서 11행](index.html#flow) |
| 언어 | PASS | 한국어 단일 문서의 언어와 시뮬레이터 표시 언어가 일치한다. [문서 2행](index.html) |
| 접근성 | PASS | 기본 크기에서 선택 값, 키보드, 비활성 상태를 확인했다. 비교 문서의 링크는 키보드 초점을 표시한다. 대표 색 조합 중 가장 낮은 대비는 파란 버튼의 흰 글자로 5.92 대 1이다. [프로필 29행](../../../src/modules/profile/ProfileAppSettings.tsx#L29) |
| 이미지 크기 | PASS | 가장 큰 화면 파일은 281,128바이트다. 갤러리 원본은 화면에 접근할 때 불러온다. [비교 문서 11행](index.html#overview) |
| 링크 | PASS | 비교 문서의 32개 링크와 대상 파일을 확인했다. [화면 목록](index.html) |

## 검증 범위

TypeScript 검사와 Jest 400개 모음, 4,537개 테스트가 통과했다. [저장 실패와 재시도 테스트](../../../__tests__/placesSettingsSearch.test.tsx#L120)는 주소 검색과 즐겨찾기 모두를 다룬다. 변경 대상의 ESLint 오류는 없고 경고가 20개 남았다. 이 기록은 로컬 앱과 비교 문서에 한정한다. 실기기 GPS와 운영 서버, 다른 기기 사이의 동기화는 검증하지 않았다.
