"""Independent expected UI warnings for rejected actual-provider evaluations."""


def diagnostic_warning(failure_reason):
    # Distinct failures intentionally have distinct user guidance. A late route
    # must not be mistaken for a generic saved-route fallback by the UI test.
    code = failure_reason.split(':', 1)[0]
    return {
        'ETA_SNAPSHOT_EXPIRED': '최신 교통 정보를 확인하지 못했어요',
        'TRANSIT_TRAIN_NOT_YET_OBSERVED': '열차의 실시간 도착 정보가 없어요',
        'TRANSIT_ON_TIME_ARRIVAL_UNAVAILABLE': '현재 확인된 경로로 정시 도착 불가',
        'TRANSIT_TRANSFER_MISSED': '환승 불가 · 경로 재확인 필요',
        'TRANSIT_ITINERARY_REFRESH_UNSUPPORTED': '재조회 미지원 · 경로 재선택 필요',
        'TRANSIT_JOURNEY_PROVIDER_UNAVAILABLE': '저장한 경로의 최신 정보를 확인하지 못했어요',
        'TRANSIT_SELECTED_ROUTE_NOT_FOUND': '저장한 경로를 다시 찾지 못했어요',
        'TRANSIT_ROUTE_TIMING_ESTIMATE_ONLY': '도착시각을 확인하지 못했어요',
        'TRANSIT_INTERCITY_TIMETABLE_UNAVAILABLE': '예매한 편의 시간표를 확인해 주세요',
        'TRANSIT_ARRIVAL_SOURCE_STALE': '새 운행 정보가 아직 없어요 · 등록한 경로',
        'TRANSIT_ARRIVAL_SOURCE_UNVERIFIED': '언제 확인한 운행 정보인지 알 수 없어요 · 등록한 경로',
        'TRANSIT_ARRIVAL_RATE_LIMITED': '지금은 도착 시간을 더 확인할 수 없어요 · 등록한 경로',
        'TRANSIT_ARRIVAL_API_TIMEOUT': '도착 정보를 받는 데 시간이 걸려요 · 등록한 경로',
        'TRANSIT_ARRIVAL_API_ERROR': '도착 정보를 불러오지 못했어요 · 등록한 경로',
        'TRANSIT_ARRIVAL_UNAVAILABLE': '실시간 도착 정보가 없어요 · 등록한 경로',
        'TRANSIT_ARRIVAL_OUT_OF_HORIZON': '아직 실시간 도착 정보를 볼 수 없어요 · 등록한 경로',
    }.get(code, '예상 출발')
