# NoLate 1.4.1 App Store 스크린샷

한국어 iPhone용 출시 이미지입니다. App Store Connect의 1.4.1 한국어 초안에서 두 화면 크기 모두 01–07번 순서로 등록했습니다. 1206 × 2622px는 Dynamic Island 중간 화면 슬롯이고 1320 × 2868px는 큰 화면 슬롯입니다. 모두 세로 sRGB·불투명 PNG입니다. [Apple 스크린샷 사양](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)

Chrome의 App Store Connect에서 기존 시안 여섯 장을 확인했습니다. [이전 NoLate 시안](../../1.3.0/ko-KR/v3-white-refined/preview-screenshots.jpg)의 왼쪽 상단 로고, 두 줄 제목, 서로 다른 화면 배치를 참고했습니다. 현재 앱의 라이트 모드 화면을 사용했습니다.

| 순서 | 보여 주는 화면 | 실제 앱 캡처 |
| --- | --- | --- |
| 01 | 월간 캘린더와 추천 출발 시각 | 캘린더 → 월간 상세형, 일정 상세의 출발 카드 |
| 02 | 문장으로 입력한 일정의 저장 전 미리보기 | 빠른 일정 → 일정 미리보기 |
| 03 | 일정 상세와 지도 앱 선택 | 일정 상세 → 길찾기 → 길안내 앱 선택 |
| 04 | 월간 캘린더와 날짜별 일정 목록 | 월간 상세형에서 날짜 일정 시트 펼치기, 캘린더 → 보기 설정 → 목록형 |
| 05 | 텍스트·사진·음성 입력 | 캘린더 → 추가 → 빠른 일정 → 예시 넣기 |
| 06 | 캘린더 가져오기 | 첫 실행 → 캘린더 가져오기 |
| 07 | 카톡에서 받은 약속의 일정 저장 | 카톡 메시지 예시, iPhone 공유 메뉴와 NoLate 저장 완료 화면 |

실제 앱 캡처는 source 폴더에 있습니다. 07번의 말풍선은 검수용 예시이며, 카카오톡 앱에서 NoLate로 직접 공유하는 경로는 검수하지 않았습니다. 공유 메뉴와 저장 완료 영역은 다른 앱에서 일정 텍스트를 공유한 실제 iPhone 캡처입니다.

## 제품 페이지 헤더와 검색 결과

- [제품 페이지 헤더](header-3840x1646.png) 3840 × 1646. 월간 캘린더와 일정 상세의 출발 카드를 함께 보여 줍니다.
- [검색 결과 이미지](search-3840x2560.png) 3840 × 2560. 일정 목록과 약속 한 건의 날짜, 출발 시각을 보여 줍니다.

두 이미지는 스크린샷과 같은 라이트 모드 실캡처를 사용합니다. 문구와 출발 카드를 각 노출 위치의 안전 영역에 배치했습니다. [Apple 크리에이티브 자산 사양](https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications)

## 디자인 편집

[전체 시안](overview.png) · [편집용 SVG](NoLate-1.4.1-storyboard.svg)

SVG에는 패널별 그룹과 독립적인 문구, 이미지, 프레임이 있습니다. Figma에서 가져온 뒤 Pretendard를 사용할 수 있습니다.

## 재생성

panels.json의 문구와 캡처 배치를 수정한 뒤 macOS에서 실행합니다. 두 크기의 PNG, 전체 시안, 편집용 SVG가 생성됩니다.

~~~sh
swift app-store-assets/1.4.1/ko-KR/render.swift
swift app-store-assets/1.4.1/ko-KR/render-creatives.swift
~~~
