import type { ScheduleDepartureStatus } from '../src/api/schedule';
import { buildSavedRouteDetailInfo } from '../src/modules/schedule/savedRouteDetailPresentation';
import { buildRouteInfoFromAlternative, type RouteInfo } from '../src/modules/schedule/routeInfo';
import { buildEffectiveTransitRoutePresentation } from '../src/modules/schedule/effectiveTransitRoutePresentation';
import type { RouteAlternativeOption } from '../src/modules/map/routingService';
import { buildScheduleDetailPresentation } from '../src/routeSupport/schedule/scheduleDetailPresentationModel';
import type { ScheduleDetailController } from '../src/routeSupport/schedule/useScheduleDetailController';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('../src/modules/schedule/components/detail/PlainScheduleDetailView', () => ({
  PLAIN_SCHEDULE_DETAIL_HEADER_BODY_HEIGHT: 60,
}));

function detail(overrides: Partial<ScheduleDetailController> = {}) {
  // Only presentation inputs are needed; navigation and mutation callbacks are not invoked.
  const controller = {
    colors: { selectedDayBg: '#000000' },
    currentMemberId: 296,
    departureDisplayState: { kind: 'countdown', hours: 1, minutes: 0, seconds: 0 },
    departureParticipants: [],
    displayPathOverlays: [{ coords: [{ lat: 37.65, lng: 127.06 }, { lat: 37.48, lng: 126.93 }] }],
    displayTravelMode: 'TRANSIT',
    currentTravelMinutes: 65,
    savedDisplayTravelMinutes: 65,
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
    isDark: false,
    item: {
      id: '363',
      title: 'ETA regression',
      startAt: '2026-10-04T02:45:00+09:00',
      endAt: '2026-10-04T03:30:00+09:00',
      travelMinutes: 65,
    },
    mapCoords: [],
    nowMs: new Date('2026-10-04T00:40:00+09:00').getTime(),
    recommendedDepartureAt: new Date('2026-10-04T01:40:00+09:00'),
    routeOption: { id: 'saved-transit', minutes: 65, transferCount: 1 },
    ...overrides,
  } as unknown as ScheduleDetailController;
  return buildScheduleDetailPresentation(controller)!;
}

it('shows the plain detail for a schedule with saved route endpoints', () => {
  const endpoints = {
    displayOrigin: { name: '서울역[KTX정차역]' },
    displayDestination: { name: '강남역[수도권2호선]' },
  };
  const item = { ...detail().item, locationName: '강남역' };

  expect(detail({ ...endpoints, item })).toMatchObject({
    routeTitle: '서울역 → 강남역',
    routeIdentityTitle: '서울역[KTX정차역] → 강남역[수도권2호선]',
    isPlainSchedule: true, shouldRenderMap: false,
  });
  expect(detail({ ...endpoints, item, largeRouteHeader: true })).toMatchObject({
    routeTitle: '강남역',
    showRouteIdentityInSheet: true,
  });
  expect(detail({ ...endpoints, item: { ...item, locationName: '회의실' } })).toMatchObject({
    routeTitle: '회의실',
    showRouteIdentityInSheet: true,
  });
  expect(detail({ ...endpoints, displayOrigin: { name: '서울역[서부 출입구]' }, item }).routeTitle)
    .toBe('서울역[서부 출입구] → 강남역');
});

describe('schedule detail timing trust', () => {
  it('shows the accepted Worker duration and arrival with the matching departure in the route overview', () => {
    const status = require('./fixtures/eta-live-nowon-20261130.json') as ScheduleDepartureStatus;
    const presentation = detail({
      departureStatus: status,
      currentTravelMinutes: status.travelMinutes ?? undefined,
      recommendedDepartureAt: new Date(status.recommendedDepartureAt!),
      savedDisplayTravelMinutes: 67,
      effectiveTransitRoutePresentation: buildEffectiveTransitRoutePresentation(status),
    });

    expect(presentation.overviewTravelMinutes).toBe(68);
    expect(presentation.overviewArrivalSummary).toBe('10:52 도착 예상');
  });

  it('uses the same 137, 157 and 73 second walks as the refreshed Nowon timetable', () => {
    // Reproduce the old eight-minute total beside the three walk durations captured from the Worker.
    const option: RouteAlternativeOption = {
      id: 'nowon-sillim', mode: 'TRANSIT', provider: 'odsay', source: 'api', minutes: 60,
      transitLegs: [
        { kind: 'WALK', label: '접근 도보', durationMinutes: 1, durationSeconds: 173 },
        { kind: 'SUBWAY', label: '4호선', durationMinutes: 47 },
        { kind: 'WALK', label: '환승 도보', durationMinutes: 3, durationSeconds: 157 },
        { kind: 'SUBWAY', label: '2호선', durationMinutes: 8 },
        { kind: 'WALK', label: '도착 도보', durationMinutes: 1, durationSeconds: 150 },
      ],
    };
    const saved = buildRouteInfoFromAlternative(option);
    expect(detail({ routeOption: option, routeDetailInfo: saved }).routeFactLabels).toContain('도보 8분');
    const intervals = [137, 157, 73];
    let index = 0;
    const matched: RouteInfo = { ...saved, matchedTimeline: true, matchedTimelineBasis: 'TIMETABLE',
      totalDurationMinutes: 67,
      steps: saved.steps.map(step => {
        if (step.type !== 'WALK') return step;
        const durationSeconds = intervals[index++];
        return { ...step, durationSeconds, durationMinutes: Math.ceil(durationSeconds / 60) };
      }),
    };
    const revised = detail({ routeOption: option, routeDetailInfo: matched });
    expect(revised.displayedRouteMinutes).toBe(67);
    expect(revised.routeDurationLabel).toBe('67분');
    expect(revised.routeFactLabels).toContain('도보 7분');
    expect(revised.routeFactLabels).not.toContain('도보 8분');
  });

  it('summarizes the saved timetable walk rather than the older provider walk', () => {
    const option: RouteAlternativeOption = {
      id: 'odsay-subway', mode: 'TRANSIT', provider: 'odsay', source: 'api', minutes: 20,
      transitLegs: [
        { kind: 'SUBWAY', label: '2호선', durationMinutes: 18 },
        { kind: 'WALK', label: '목적지 도보', durationMinutes: 5 },
      ],
      odsayTimetablePreview: {
        departureAt: '2026-10-03T17:20:00Z', arrivalAt: '2026-10-03T17:40:00Z',
        rides: [{ boardingAt: '2026-10-03T17:22:00Z', arrivalAt: '2026-10-03T17:36:52Z' }],
        transferTimings: [],
      },
    };
    const routeDetailInfo = buildRouteInfoFromAlternative(option);
    const presentation = detail({ routeOption: { ...option, odsayTimetablePreview: undefined }, routeDetailInfo });
    expect(presentation.routeWalkingMinutes).toBe(4);
    expect(presentation.routeFactLabels).toContain('도보 4분');
  });

  it('keeps transit details when the saved route has stops but no drawable lines', () => {
    const route = {
      id: 'saved-transit', mode: 'TRANSIT', minutes: 41, transferCount: 2,
      transitLegs: [{
        kind: 'BUS', label: '361', lineName: '361', startName: '승차 정류장', endName: '하차 정류장',
        passStops: [{ name: '경유 정류장' }],
      }],
    };
    const routeDetailInfo = buildSavedRouteDetailInfo({ route });
    const presentation = detail({ displayPathOverlays: [], routeDetailInfo });
    expect(presentation.hasDetailedRoute).toBe(true);
    expect(presentation.shouldRenderMap).toBe(false);
    expect(presentation.routeDetailInfo?.steps.find(step => step.type === 'BUS')?.passStops)
      .toEqual([expect.objectContaining({ name: '경유 정류장' })]);

    const durationOnly = detail({ displayPathOverlays: [] });
    expect(durationOnly.hasDetailedRoute).toBe(false);
    expect(durationOnly.routeSummaryTitle).toBe('경로가 없어요');
  });

  it('shows an estimate without repeating an unverified-time warning or claiming an arrival', () => {
    const presentation = detail();

    expect(presentation.departureTimeLabel).toBe('예상 출발');
    expect(presentation.routeSummaryTitle).toBe('저장한 경로');
    expect(presentation.routeDetailMeta).toBe('환승 1회');
    expect(presentation.routeDetailMeta).not.toContain('02:45 도착');
    expect(presentation.routeArrivalSummary).toBeUndefined();
  });

  it('shows the rejected route estimate warning once without adding a predicted arrival', () => {
    // 실제 실패 당시 공개 API 응답이다. 현재 운행 정확도를 증명하는 표본으로 사용하지 않는다.
    const captured = require('./fixtures/eta-unverified-route-20261120.json') as ScheduleDepartureStatus;
    const presentation = detail({ departureStatus: captured });

    expect(presentation.departureTimeLabel).toBe('예상 출발');
    expect(presentation.routeArrivalSummary).toBeUndefined();
    expect(presentation.overviewArrivalSummary).toBe('도착시각을 확인하지 못했어요');
    expect(presentation.routeDetailMeta).toBe('환승 1회');
    expect(presentation.effectiveTransitRoutePresentation).toBeUndefined();
  });

  it('shows that the latest transit information is unavailable after an evaluation expires', () => {
    const captured = require('./fixtures/eta-dongjak-protected-departure-20261130.json') as ScheduleDepartureStatus;
    const presentation = detail({
      departureStatus: { ...captured, source: 'SELECTED_ROUTE', failureReason: 'ETA_SNAPSHOT_EXPIRED: safe diagnostic' },
      recommendedDepartureAt: new Date(captured.recommendedDepartureAt!),
      nowMs: new Date('2026-11-30T13:08:00+09:00').getTime(),
      item: { ...detail().item, startAt: '2026-11-30T13:38:00+09:00' },
    });

    expect(presentation.departureTimeLabel).toBe('기존 출발 안내');
    expect(presentation.recommendedDepartureTimeLabel).toBe('13:00');
    expect(presentation.overviewArrivalSummary).toBe('최신 교통 정보를 확인하지 못했어요');
  });

  it('does not apply my failed route lookup to another participant’s saved estimate', () => {
    const captured = require('./fixtures/eta-unverified-route-20261120.json') as ScheduleDepartureStatus;
    const presentation = detail({
      departureStatus: captured,
      inspectedTravelPlan: { memberId: 297 } as ScheduleDetailController['inspectedTravelPlan'],
    });

    expect(presentation.departureTimeLabel).toBe('예상 출발');
    expect(presentation.routeArrivalSummary).toBeUndefined();
    expect(presentation.overviewArrivalSummary).toBeUndefined();
    expect(presentation.routeDetailMeta).toBe('환승 1회');
  });

  it('keeps a saved plan separate from a current-departure lookup after departure is recorded', () => {
    const routeDetailInfo = {
      id: 'saved-bus', originName: '출발지', destinationName: '도착지',
      totalDurationMinutes: 12, totalDurationSeconds: 720,
      departureTime: '2026-10-04T01:40:00+09:00', arrivalTime: '2026-10-04T01:52:00+09:00',
      timeBasis: 'estimated' as const,
      steps: [{ id: 'bus', type: 'BUS' as const, title: '402', durationMinutes: 12 }],
    };
    const currentTransitEstimate = {
      id: 'current', mode: 'TRANSIT' as const, provider: 'odsay' as const, source: 'api' as const, minutes: 12,
      providerDepartureAt: '2026-10-04T10:07:00+09:00', providerArrivalAt: '2026-10-04T10:19:00+09:00',
    };
    const input = { routeDetailInfo, currentTransitEstimate,
      currentMemberDepartedAt: '2026-10-04T01:35:00+09:00' };
    const saved = detail(input);
    expect(saved.departureTimeLabel).toBe('실제 출발');
    expect(saved.recommendedDepartureTimeLabel).toBe('01:35');
    expect(saved.routePlanTimeLabel).toBe('01:40 출발 예정');
    expect(saved.routeArrivalSummary).toBeUndefined();
    expect(saved.currentTransitClock).toBe('10:07에 출발하면 10:19 도착 예상');
    expect(detail({ ...input, navigationMode: true }).routeArrivalSummary)
      .toBe('10:07에 출발하면 10:19 도착 예상');
    expect(detail({ ...input, largeRouteHeader: true }).routeArrivalSummary)
      .toBe('10:07에 출발하면 10:19 도착 예상');
    expect(detail({ ...input, routeDetailInfo: { ...routeDetailInfo, departureTime: 'invalid' } }).routePlanTimeLabel)
      .toBeUndefined();
  });

  it('keeps confirmed late-arrival diagnostics visible in the expanded route metadata', () => {
    const presentation = detail({
      departureStatus: {
        source: 'LIVE_PROVIDER',
        stale: true,
        failureReason: 'TRANSIT_ON_TIME_ARRIVAL_UNAVAILABLE: safe diagnostic',
      } as ScheduleDepartureStatus,
    });

    expect(presentation.routeSummaryTitle).toBe('저장한 경로');
    expect(presentation.routeDetailMeta).toBe('현재 확인된 경로로 정시 도착 불가 · 환승 1회');
  });

  it('also shows a confirmed late arrival time and drops it once the arrival is past', () => {
    const status = {
      scheduleId: 363, source: 'LIVE_PROVIDER', stale: true, onTimeArrivalPossible: false, timeZone: 'Asia/Seoul',
      predictedArrivalAt: '2026-10-04T02:55:00+09:00',
      failureReason: 'TRANSIT_ON_TIME_ARRIVAL_UNAVAILABLE: safe diagnostic',
    } as ScheduleDepartureStatus;

    expect(detail({ departureStatus: status }).overviewArrivalSummary)
      .toBe('02:55 도착 예상 · 약속 02:45');
    expect(detail({ departureStatus: status, nowMs: Date.parse(status.predictedArrivalAt!) }).overviewArrivalSummary)
      .toBe('현재 확인된 경로로 정시 도착 불가');
    expect(detail({ departureStatus: { ...status, source: 'TIMETABLE_PROVIDER' } }).overviewArrivalSummary)
      .toBe('현재 확인된 경로로 정시 도착 불가');
  });

  it('uses the traffic arrival for a car, including delays across midnight', () => {
    const item = { id: '363', title: '약속', category: { id: '1', title: '일정', color: '#2979FF' },
      startAt: '2026-10-04T23:59:00+09:00', endAt: '2026-10-05T00:59:00+09:00' };
    const status = {
      scheduleId: 363, source: 'LIVE_PROVIDER', stale: false, onTimeArrivalPossible: false,
      timeZone: 'Asia/Seoul', recommendedDepartureAt: '2026-10-04T23:40:00+09:00', travelMinutes: 25,
      predictedArrivalAt: '2026-10-05T00:05:00+09:00',
    } as ScheduleDepartureStatus;
    const input = { item, departureStatus: status, displayTravelMode: 'CAR' as const,
      nowMs: Date.parse(status.recommendedDepartureAt!) };
    expect(detail(input).routeArrivalSummary).toBe('10월 5일 00:05 도착 예상 · 약속 23:59');
    expect(detail({ ...input, departureStatus: { ...status, predictedArrivalAt: '2026-10-04T23:59:20+09:00' } })
      .overviewArrivalSummary).toBe('23:59 도착 예상 · 약속 23:59');
    expect(detail({ ...input, departureStatus: { ...status, stale: true } }).overviewArrivalSummary)
      .not.toContain('지각');
    expect(detail({ ...input, departureStatus: { ...status, onTimeArrivalPossible: true,
      predictedArrivalAt: '2026-10-04T23:56:00+09:00' } }).overviewArrivalSummary).toBe('23:56 도착 예상');
  });

  it('shows the selected subway timetable until departure or a newer evaluation', () => {
    const item = { ...detail().item, startAt: '2026-12-04T05:57:00Z' };
    const status = {
      scheduleId: Number(item.id), source: 'SELECTED_ROUTE', stale: true,
      failureReason: 'SELECTED_ROUTE_SNAPSHOT: saved route', timeZone: 'Asia/Seoul',
      recommendedDepartureAt: '2026-12-04T05:33:00Z', savedTimetableArrivalAt: '2026-12-04T05:53:13Z',
      predictedArrivalAt: null, travelMinutes: 21,
    } as ScheduleDepartureStatus;
    const input = { item, departureStatus: status, nowMs: Date.parse('2026-12-04T05:23:48Z') };
    expect(detail(input).overviewArrivalSummary).toBe('14:53 도착 예상 · 등록할 때 본 시간표');
    expect(detail({ ...input, nowMs: Date.parse('2026-12-04T05:33:01Z') }).overviewArrivalSummary ?? '')
      .not.toMatch(/저장 시간표/);
    expect(detail({ ...input, departureStatus: { ...status, failureReason: 'ETA_SNAPSHOT_EXPIRED' } })
      .overviewArrivalSummary ?? '').not.toMatch(/저장 시간표/);
  });

  it('shows the stored TMAP arrival and lateness before the first traffic refresh', () => {
    const item = { ...detail().item, startAt: '2026-12-04T04:46:00Z' };
    const status = {
      scheduleId: Number(item.id), source: 'SELECTED_ROUTE', stale: true,
      failureReason: 'SELECTED_ROUTE_SNAPSHOT: saved route', timeZone: 'Asia/Seoul',
      recommendedDepartureAt: '2026-12-04T04:33:24.218Z', predictedArrivalAt: '2026-12-04T05:08:14.218Z',
      onTimeArrivalPossible: false, travelMinutes: 35,
    } as ScheduleDepartureStatus;
    const input = { item, displayTravelMode: 'CAR' as const, departureStatus: status,
      nowMs: Date.parse('2026-12-04T04:33:40Z') };
    const result = detail(input);
    expect(result.routeArrivalSummary).toBe('14:08 도착 예상 · 약속 13:46 · 등록한 경로');
    expect(result.overviewArrivalSummary).toBe(result.routeArrivalSummary);
    expect(detail({ ...input, departureStatus: { ...status, failureReason: 'ETA_SNAPSHOT_EXPIRED' } })
      .routeArrivalSummary).not.toContain('지각');
  });

  it.each([
    ['SELECTED_ROUTE', 'SELECTED_ROUTE_SNAPSHOT: saved route'],
    ['SELECTED_ROUTE', 'TRANSIT_ROUTE_TIMING_ESTIMATE_ONLY: estimate'],
    ['TIMETABLE_PROVIDER', 'TRANSIT_ARRIVAL_RATE_LIMITED: realtime unavailable'],
  ] as const)(
    'shows the saved late transit estimate without claiming a confirmed train for %s %s', (source, failureReason) => {
      const item = { ...detail().item, startAt: '2026-12-04T07:11:00Z' };
      const status = { scheduleId: Number(item.id), source, stale: true, failureReason,
        timeZone: 'Asia/Seoul', recommendedDepartureAt: '2026-12-04T07:01:00Z',
        savedRouteEstimatedArrivalAt: '2026-12-04T07:19:00Z' } as ScheduleDepartureStatus;
      const input = { item, departureStatus: status, nowMs: Date.parse('2026-12-04T07:01:10Z') };
      expect(detail(input).overviewArrivalSummary).toBe('16:19 도착 예상 · 약속 16:11 · 등록한 경로');
      expect(detail({ ...input, nowMs: Date.parse(item.startAt) }).overviewArrivalSummary ?? '').not.toContain('등록 시');
    });

  it.each(['CAR', 'WALK', 'BIKE', 'ETC'] as const)('preserves %s route title and target metadata', displayTravelMode => {
    const presentation = detail({ displayTravelMode });

    expect(presentation.departureTimeLabel).toBe('권장 출발');
    expect(presentation.routeSummaryTitle).toBe('최적 경로');
    expect(presentation.routeDetailMeta).toBe('02:45 도착 · 환승 1회');
  });
});


it('overview repeats a departure date only when it differs from the event date', () => {
    expect(detail().routeOverviewDateLabel).toBeUndefined();
    const earlier = detail({recommendedDepartureAt: new Date('2026-10-03T23:40:00+09:00')});
    expect(earlier.routeOverviewDateLabel).toBeDefined();
    expect(earlier.routeOverviewDateLabel).toContain('3');
});
