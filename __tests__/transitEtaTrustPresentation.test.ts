import { getTransitEtaTrustPresentation } from '../src/modules/schedule/transitEtaTrustPresentation';

test('protected earlier departure remains estimated and explains why the clock is retained', () => {
  expect(getTransitEtaTrustPresentation({ travelMode: 'TRANSIT', status: status({ stale: true,
    failureReason: 'TRANSIT_ITINERARY_REFRESH_UNSUPPORTED: unsupported' }), preservingEarlierDeparture: true }))
    .toEqual({ departureLabel: '예상 출발', warning: '출발 시각 안전 유지 · 재조회 미지원 · 경로 재선택 필요' });
});
test('post-departure replan failure is not described as failure of the saved journey', () => {
  expect(getTransitEtaTrustPresentation({ travelMode: 'TRANSIT', status: status({
    source: null, travelMinutes: null, stale: true, failureReason: null,
    originReplanDiagnostic: { travelMinutes: 63, source: 'TIMETABLE_PROVIDER', stale: true,
      failureReason: 'TRANSIT_TRAIN_NOT_YET_OBSERVED: safe', providerFetchedAt: null },
  }) })).toEqual({ departureLabel: '기존 출발 안내', warning: '새 출발지 경로 조회와 기존 계획 여정은 별개예요' });
});
import type { ScheduleDepartureStatus } from '../src/api/schedule';

const status = (override: Partial<ScheduleDepartureStatus> = {}): ScheduleDepartureStatus => ({
  scheduleId: 363, travelMinutes: 65, recommendedDepartureAt: '2026-10-03T16:40:00Z',
  evaluatedAt: '2026-10-03T16:00:00Z', liveFetchedAt: '2026-10-03T16:00:00Z',
  source: 'LIVE_PROVIDER', stale: false, confidence: 'HIGH', failureReason: null,
  lastTrafficChangeMinutes: null, lastChangedAt: null, nextCheckAt: null,
  preparationMinutes: null, preparationStartAt: null, safetyBufferMinutes: null, timeZone: 'Asia/Seoul',
  ...override,
});

describe('transit ETA trust presentation', () => {
  it.each([
    ['TRANSIT_JOURNEY_PROVIDER_UNAVAILABLE', '저장한 경로의 최신 정보를 확인하지 못했어요'],
    ['TRANSIT_SELECTED_ROUTE_NOT_FOUND', '저장한 경로를 다시 찾지 못했어요'],
    ['TRANSIT_INTERCITY_TIMETABLE_UNAVAILABLE', '운행 시간표를 확인해 주세요'],
    ['TRANSIT_TRANSFER_TIMING_UNKNOWN', '환승할 수 있을지 확인하지 못했어요 · 등록한 경로'],
    ['TRANSIT_TRAIN_NOT_YET_OBSERVED', '열차의 실시간 도착 정보가 없어요'],
    ['TRANSIT_ARRIVAL_SOURCE_STALE', '새 운행 정보가 아직 없어요 · 등록한 경로'],
    ['TRANSIT_ARRIVAL_SOURCE_UNVERIFIED', '언제 확인한 운행 정보인지 알 수 없어요 · 등록한 경로'],
    ['TRANSIT_ARRIVAL_API_ERROR', '도착 정보를 불러오지 못했어요 · 등록한 경로'],
    ['TRANSIT_ARRIVAL_RATE_LIMITED', '지금은 도착 시간을 더 확인할 수 없어요 · 등록한 경로'],
    ['TRANSIT_ARRIVAL_API_TIMEOUT', '도착 정보를 받는 데 시간이 걸려요 · 등록한 경로'],
  ])('separates %s without promoting it to accepted realtime', (code, warning) => {
    expect(getTransitEtaTrustPresentation({ travelMode: 'TRANSIT', status: status({ stale: true,
      failureReason: `${code}: safe diagnostic` }) })).toEqual({ departureLabel: '예상 출발', warning });
  });
  it.each(['LIVE_PROVIDER', 'TIMETABLE_PROVIDER'] as const)('accepts a fresh verified %s snapshot', source => {
    expect(getTransitEtaTrustPresentation({ travelMode: 'TRANSIT', status: status({ source }) }))
      .toEqual({ departureLabel: '권장 출발' });
  });
  it.each([
    undefined,
    status({ source: 'SELECTED_ROUTE', stale: true }),
    status({ source: 'SELECTED_ROUTE' }),
    status({ stale: true }),
    status({ failureReason: 'TRANSIT_ROUTE_TIMING_ESTIMATE_ONLY: safe diagnostic' }),
    status({ recommendedDepartureAt: null }),
  ])('does not present unknown or degraded timing as a verified recommendation', snapshot => {
    expect(getTransitEtaTrustPresentation({ travelMode: 'TRANSIT', status: snapshot }))
      .toEqual({ departureLabel: '예상 출발' });
  });
  it('guides unsupported legacy transit routes back to route selection', () => {
    expect(getTransitEtaTrustPresentation({ travelMode: 'TRANSIT', status: status({
      source: 'SELECTED_ROUTE', stale: true, failureReason: 'TRANSIT_ITINERARY_REFRESH_UNSUPPORTED: safe diagnostic',
    }) })).toEqual({ departureLabel: '예상 출발', warning: '재조회 미지원 · 경로 재선택 필요' });
  });
  it('does not borrow current member ETA when inspecting another plan', () => {
    expect(getTransitEtaTrustPresentation({ travelMode: 'TRANSIT', status: status(), isInspectingTravelPlan: true }).warning)
      .toBeUndefined();
  });
  it('preserves a confirmed late-arrival diagnostic instead of calling it unknown', () => {
    expect(getTransitEtaTrustPresentation({ travelMode: 'TRANSIT', status: status({ stale: true,
      failureReason: 'TRANSIT_ON_TIME_ARRIVAL_UNAVAILABLE: safe diagnostic',
    }) }).warning).toBe('현재 확인된 경로로 정시 도착 불가');
  });
  it('preserves a missed-transfer diagnostic', () => {
    expect(getTransitEtaTrustPresentation({ travelMode: 'TRANSIT', status: status({ stale: true,
      failureReason: 'TRANSIT_TRANSFER_MISSED: safe diagnostic',
    }) }).warning).toBe('환승 불가 · 경로 재확인 필요');
  });
  it('leaves other travel modes unchanged', () => {
    expect(getTransitEtaTrustPresentation({ travelMode: 'CAR' })).toEqual({ departureLabel: '권장 출발' });
  });
  it.each([
    ['TRANSIT_ARRIVAL_UNAVAILABLE', '실시간 도착 정보가 없어요 · 등록한 경로'],
    ['TRANSIT_ARRIVAL_OUT_OF_HORIZON', '아직 실시간 도착 정보를 볼 수 없어요 · 등록한 경로'],
  ])('exposes %s without promoting a rejected timetable result', (code, warning) => {
    const snapshot = status({ source: 'TIMETABLE_PROVIDER', stale: true, confidence: 'LOW',
      predictedArrivalAt: null, failureReason: code + ': safe diagnostic' });
    expect(getTransitEtaTrustPresentation({ travelMode: 'TRANSIT', status: snapshot }))
      .toEqual({ departureLabel: '예상 출발', warning });
    expect(getTransitEtaTrustPresentation({ travelMode: 'TRANSIT', status: snapshot,
      isInspectingTravelPlan: true }).warning).toBeUndefined();
  });
});

  test('a selected public intercity timetable does not borrow an earlier live city ETA', () => {
    expect(getTransitEtaTrustPresentation({ travelMode: 'TRANSIT', intercityJourneySelected: true, status: status({ source: 'LIVE_PROVIDER' }) }))
      .toEqual({ departureLabel: '연결 경로 예상 출발', warning: '운행 시간표 · 앞뒤 이동 예상' });
  });
