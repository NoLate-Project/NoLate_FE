import React from 'react';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { ScheduleDetailRouteSheet } from '../src/routeSupport/schedule/ScheduleDetailRouteSheet';
import { issueNoLateCustomAlarmCapability } from '../src/modules/notification/customAlarmCapability';
import { ScheduleDetailRouteQuickSummary } from '../src/routeSupport/schedule/ScheduleDetailRouteQuickSummary';
import { savedJourneyProviderFixture } from '../test-support/savedJourneyProviderFixture';
import type { ScheduleDetailPresentation } from '../src/routeSupport/schedule/scheduleDetailPresentationModel';

jest.mock('../src/routeSupport/schedule/ExternalMapChooser', () => ({
    ExternalMapChooser: (props: unknown) => require('react').createElement('MapChoices', props),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('../src/modules/journey/journeyFeature', () => ({ isAutomaticJourneyEntryEnabled: () => true }));
let mockGuidance: Record<string, unknown> = {};
afterEach(() => { mockGuidance = {}; });
jest.mock('../src/modules/journey/useSavedJourneyGuidanceView', () => ({ useSavedJourneyGuidanceView: () => mockGuidance }));
jest.mock('../src/modules/journey/SavedJourneyTrialControls', () => ({
    SavedJourneyTrialControls: (props: unknown) => require('react').createElement('GuidancePreparation', { ...props as object, testID: 'guidance-preparation' }),
}));
jest.mock('../src/modules/journey/JourneyNavigationOptions', () => ({ JourneyNavigationOptions: (props: unknown) => require('react').createElement('JourneyOptions', props) }));
jest.mock('../src/modules/journey/SavedJourneyRouteTimeline', () => ({ SavedJourneyRouteTimeline: () => null }));
jest.mock('../src/modules/schedule/components/detail/ScheduleSharingInformation', () => ({ __esModule: true, default: () => null }));
jest.mock('../src/modules/schedule/components/detail/ImportedTicketSummary', () => ({ __esModule: true, default: () => null }));
jest.mock('../src/routeSupport/schedule/ScheduleDetailRouteQuickSummary', () => ({
    ScheduleDetailRouteQuickSummary: () => null,
}));

function presentation(reason?: string): ScheduleDetailPresentation {
    const fixture = savedJourneyProviderFixture();
    return {
        currentMemberId: 7, authoritativeDetailLoaded: true, navigationMode: true, isPlainSchedule: false,
        item: { id: '363', ownerMemberId: 7, travelMode: 'TRANSIT', route: fixture.route, origin: fixture.origin, destination: fixture.destination },
        navigationEnd: reason ? { scheduleId: '363', reason } : undefined,
        departureOverview: { departedCount: 0 }, participantPresentations: [], routeFactLabels: [], routeProgressSegments: [],
        primaryText: '#111', secondaryText: '#555', topCardAccentText: '#2979FF',
        sheetMode: 'compact', sheetMaxHeight: 480, sheetBottomPadding: 34, sheetTranslateY: 0,
        sheetPanResponder: { panHandlers: {} }, sheetScrollRef: { current: null },
        snapSheet: jest.fn(),
    } as unknown as ScheduleDetailPresentation;
}

test.each(['TRANSIT', 'CAR'])('a real departure alarm opens the map choices for the owned %s route just once', mode => {
    const enter = jest.fn();
    const alarmId = 'schedule:363:member:7';
    const { capabilityId } = issueNoLateCustomAlarmCapability({ kind: 'customAlarm', alarmId, scheduleId: '363',
        isPreview: false, requestedAction: 'open', occurrenceId: 'M0', recipientMemberId: 7,
        nativeAlarmId: alarmId + ':occurrence:M0' }, true);
    const base = { ...presentation(), departureAlarmTap: capabilityId, scheduleScreenVisible: true,
        navigationMode: false, journeyGuidanceAvailable: true, completeDeparture: enter };
    const sheet = (ready: boolean) => <ScheduleDetailRouteSheet
        presentation={{ ...base, authoritativeDetailLoaded: ready, item: { ...base.item, travelMode: mode } } as ScheduleDetailPresentation}
        onStartDriving={mode === 'CAR' && ready ? enter : undefined} companionCount={1} renderRouteCompanions={() => null} />;
    let view!: ReactTestRenderer;
    act(() => { view = TestRenderer.create(sheet(false)); });
    expect(enter).not.toHaveBeenCalled();
    act(() => view.update(sheet(true)));
    const choices = view.root.findByType('MapChoices' as never);
    expect(choices.props.route.mode).toBe(mode);
    expect(enter).not.toHaveBeenCalled();
    act(() => choices.props.onClose());
    act(() => view.update(sheet(true)));
    expect(view.root.findAllByType('MapChoices' as never)).toHaveLength(0);
    expect(enter).not.toHaveBeenCalled();
    act(() => view.unmount());
});

test('selecting NoLate guidance can restart a completed schedule', () => {
    const enter = jest.fn(), planner = jest.fn();
    const base = { ...presentation(), scheduleScreenVisible: true, navigationMode: false, sheetMode: 'expanded',
        hasDetailedRoute: true, departureCompleted: true, journeyGuidanceAvailable: true,
        completeDeparture: enter, openCurrentRoutePlanner: planner } as unknown as ScheduleDetailPresentation;
    let view!: ReactTestRenderer;
    act(() => { view = TestRenderer.create(<ScheduleDetailRouteSheet presentation={base}
        companionCount={1} renderRouteCompanions={() => null} />); });
    expect(view.root.findAllByProps({ testID: 'guidance-preparation' })).toHaveLength(0);
    const entry = view.root.findByProps({ testID: 'schedule-route-departure-action' });
    expect(entry.props.accessibilityLabel).toBe('길안내 앱 선택');
    act(() => entry.props.onPress());
    act(() => view.root.findByType('MapChoices' as never).props.onStartNoLate());
    expect(enter).toHaveBeenCalledTimes(1);
    act(() => view.update(<ScheduleDetailRouteSheet presentation={{ ...base, navigationMode: true }}
        companionCount={1} renderRouteCompanions={() => null} />));
    expect(view.root.findByType('GuidancePreparation' as never).props.departureRequest.signal.aborted).toBe(false);
    expect(view.root.findByType('GuidancePreparation' as never).props.onOpenSettings).toBeUndefined();
    expect(view.root.findAllByProps({testID: 'schedule-route-guidance-entry'})).toHaveLength(0);
    const controls = view.root.findByType('GuidancePreparation' as never);
    const signal = controls.props.departureRequest.signal;
    act(() => controls.props.onReplan());
    expect(signal.aborted).toBe(true);
    expect(planner).toHaveBeenCalledTimes(1);
    expect(view.root.findByType('GuidancePreparation' as never).props.departureRequest).toBeUndefined();
    act(() => view.unmount());
});

test('transit route summary keeps its single departure action in the bottom dock', () => {
    const enter = jest.fn();
    const planner = jest.fn();
    const base = { ...presentation(), scheduleScreenVisible: true, openCurrentRoutePlanner: planner, navigationMode: false, sheetMode: 'expanded',
        hasDetailedRoute: true, displayTravelMode: 'TRANSIT', journeyGuidanceAvailable: true,
        displayedRouteMinutes: 188, overviewTravelMinutes: 188, routeDurationLabel: '188분', recommendedDepartureTimeLabel: '04:54',
        departureDateLabel: '11월 28일 (토)', insets: { bottom: 0 }, completeDeparture: enter,
    } as unknown as ScheduleDetailPresentation;
    let view!: ReactTestRenderer;
    act(() => { view = TestRenderer.create(<ScheduleDetailRouteSheet presentation={base}
        companionCount={1} renderRouteCompanions={() => null} />); });
    const dock = view.root.findByProps({ testID: 'route-browse-action-dock' });
    expect(JSON.stringify(view.toJSON())).toContain('3시간 8분');
    expect(JSON.stringify(view.toJSON())).not.toContain('저장한 경로');
    expect(JSON.stringify(view.toJSON())).not.toContain('위치 사용 · 최대 2시간');
    expect(dock.findByProps({ testID: 'schedule-route-departure-action' }).props.accessibilityLabel).toBe('길안내 앱 선택');
    const action = dock.findByProps({ testID: 'schedule-route-departure-action' });
    expect(JSON.stringify(view.toJSON()).match(/"testID":"schedule-route-departure-action"/g)).toHaveLength(1);
    const overview = view.root.findByProps({ testID: 'route-sheet-overview' });
    expect(overview.findAllByProps({ accessibilityLabel: '길찾기에서 경로 보기' })).toHaveLength(0);
    expect(view.root.findAllByProps({testID: 'schedule-route-guidance-settings'})).toHaveLength(0);
    act(() => action.props.onPress());
    expect(enter).not.toHaveBeenCalled();
    act(() => view.root.findByType('MapChoices' as never).props.onStartNoLate());
    expect(enter).toHaveBeenCalledTimes(1);
    act(() => view.update(<ScheduleDetailRouteSheet presentation={{ ...base, departureActionPending: true }}
        companionCount={1} renderRouteCompanions={() => null} />));
    const pendingAction = view.root.findByProps({ testID: 'schedule-route-departure-action' });
    expect(pendingAction.props.accessibilityLabel).toBe('출발 처리 중');
    expect(pendingAction.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    expect(pendingAction.findByType(require('../src/ui/LoadingIndicator').default).props.delayMs).toBe(2000);
    act(() => view.unmount());
});

test.each([undefined, 'DESTINATION_ARRIVED', 'STOPPED', 'EXPIRED'])(
    'legacy preparation entry is absent, terminal reason=%s', reason => {
        let view!: ReactTestRenderer;
        act(() => { view = TestRenderer.create(<ScheduleDetailRouteSheet presentation={presentation(reason)}
            companionCount={1} renderRouteCompanions={() => null} />); });
        expect(view.root.findAllByProps({ testID: 'schedule-route-guidance-entry' })).toHaveLength(0);
        expect(view.root.findByType(ScheduleDetailRouteQuickSummary).props.automaticRouteSummary).toBeFalsy();
        act(() => view.unmount());
    },
);

test('an authenticated ended Live Activity handoff cannot offer new guidance preparation', () => {
    let view!: ReactTestRenderer;
    act(() => { view = TestRenderer.create(<ScheduleDetailRouteSheet
        presentation={{ ...presentation(), guidanceEndedHandoff: true }}
        companionCount={1} renderRouteCompanions={() => null} />); });
    expect(view.root.findAllByProps({ testID: 'schedule-route-guidance-entry' })).toHaveLength(0);
    act(() => view.unmount());
});

test('coordinator cleanup waits for the owned terminal snapshot without offering a new preparation', () => {
    let view!: ReactTestRenderer;
    act(() => { view = TestRenderer.create(<ScheduleDetailRouteSheet
        presentation={{ ...presentation(), navigationReconciling: true }}
        companionCount={1} renderRouteCompanions={() => null} />); });
    expect(view.root.findAllByProps({ testID: 'schedule-route-guidance-entry' })).toHaveLength(0);
    expect(JSON.stringify(view.toJSON())).toContain('안내 상태를 확인 중이에요');
    act(() => view.unmount());
});

test('the active footer retains the route bar and opens its owned hamburger settings in both sheet modes', () => {
    const input = { legs: ['WALK', 'BUS', 'WALK'].map((kind, index) => ({ kind, index, stops: [] })) };
    mockGuidance = { input, snapshot: { status: 'ACTIVE', sessionId: 'owned' },
        binding: { scheduleId: '363', sessionId: 'owned', generation: 1 },
        stage: { title: '구로역까지', action: '도보 약 100m', activeLegIndex: 0 },
        value: { phase: 'WALKING_TO_STOP' },
        layout: { legs: input.legs.map(leg => ({ ...leg, fraction: 1 / 3, color: '#2979FF', durationMinutes: 4, label: leg.kind })) } };
    const base = { ...presentation(), scheduleScreenVisible: true, insets: { bottom: 0 }, routeProgressSegments: [],
        routeDurationLabel: '12분', hasDetailedRoute: true } as unknown as ScheduleDetailPresentation;
    let view!: ReactTestRenderer;
    act(() => { view = TestRenderer.create(<ScheduleDetailRouteSheet presentation={base} companionCount={1} renderRouteCompanions={() => null} />); });
    expect(view.root.findByProps({ testID: 'journey-navigation-footer' })).toBeDefined();
    expect(view.root.findByProps({ testID: 'journey-navigation-footer' })
        .findAllByProps({ testID: 'schedule-navigation-next-step' }).length).toBeGreaterThan(0);
    expect(JSON.stringify(view.toJSON())).not.toMatch(/예정 12분|도착 예상/u);
    act(() => view.root.findByProps({ testID: 'journey-navigation-menu' }).props.onPress());
    expect(view.root.findByType('GuidancePreparation' as never).props.navigationMenu.open).toBe(true);
    act(() => view.update(<ScheduleDetailRouteSheet presentation={{ ...base, sheetMode: 'expanded' }} companionCount={1} renderRouteCompanions={() => null} />));
    expect(view.root.findByProps({ testID: 'journey-navigation-footer' })).toBeDefined();
    expect(view.root.findAllByProps({ testID: 'journey-navigation-expanded-summary' })).toHaveLength(0);
    expect(view.root.findByProps({ testID: 'journey-navigation-current-action' }).props.children).toBe('도보 약 100m');
    expect(JSON.stringify(view.toJSON())).not.toMatch(/예정 12분|도착 예상/u);
    expect(view.root.findByType('GuidancePreparation' as never).props.navigationMenu.open).toBe(true);
    act(() => view.unmount());
});


test.each(['STOPPED', 'EXPIRED'])('expanded terminal %s shows the route without repeated end messages', reason => {
    let view!: ReactTestRenderer;
    act(() => { view = TestRenderer.create(<ScheduleDetailRouteSheet presentation={{ ...presentation(reason),
        sheetMode: 'expanded', hasDetailedRoute: true }} companionCount={1} renderRouteCompanions={() => null} />); });
    const output = JSON.stringify(view.toJSON());
    expect(output).not.toContain('위치 안내가 끝났어요');
    expect(output).not.toContain('저장한 경로는 계속 볼 수 있어요');
    expect(view.root.findAllByProps({testID: 'schedule-route-navigation-ready'})).toHaveLength(0);
    expect(view.root.findAllByProps({testID: 'schedule-route-timeline-heading'})).toHaveLength(0);
    act(() => view.unmount());
});

test('confirmed arrival retains its completion feedback in the expanded sheet', () => {
    let view!: ReactTestRenderer;
    act(() => { view = TestRenderer.create(<ScheduleDetailRouteSheet
        presentation={{ ...presentation('DESTINATION_ARRIVED'), sheetMode: 'expanded' }}
        companionCount={1} renderRouteCompanions={() => null} />); });
    expect(JSON.stringify(view.toJSON())).toContain('목적지에 도착했어요');
    expect(JSON.stringify(view.toJSON())).not.toContain('저장한 경로는 계속 볼 수 있어요');
    act(() => view.unmount());
});



test('navigation mount alone does not create a start request or pre-start settings', () => {
    let view!: ReactTestRenderer;
    act(() => {view = TestRenderer.create(<ScheduleDetailRouteSheet presentation={{...presentation(), scheduleScreenVisible: true}}
        companionCount={1} renderRouteCompanions={() => null}/>);});
    const controls = view.root.findByType('GuidancePreparation' as never);
    expect(controls.props.departureRequest).toBeUndefined();
    expect(controls.props.onOpenSettings).toBeUndefined();
    expect(controls.props.onRequestStart).toEqual(expect.any(Function));
    act(() => view.unmount());
});

test.each(['TRAIN', 'COACH', 'ETC'])('routes with a %s leg can open another map without offering NoLate live guidance', kind => {
    const base = presentation();
    const route = JSON.parse(JSON.stringify(base.item.route));
    route.transitLegs[1].kind = kind;
    let view!: ReactTestRenderer;
    act(() => {view = TestRenderer.create(<ScheduleDetailRouteSheet presentation={{...base, navigationMode: false, scheduleScreenVisible: true,
        hasDetailedRoute: true, displayTravelMode: 'TRANSIT', journeyGuidanceAvailable: true,
        item: {...base.item, route}, insets: {bottom: 0}} as ScheduleDetailPresentation}
        companionCount={1} renderRouteCompanions={() => null}/>);});
    const action = view.root.findByProps({testID: 'schedule-route-departure-action'});
    expect(action.props.accessibilityLabel).toBe('길안내 앱 선택');
    act(() => action.props.onPress());
    expect(view.root.findByType('MapChoices' as never).props.onStartNoLate).toBeUndefined();
    expect(view.root.findAllByProps({ accessibilityLabel: '길안내 시작', accessibilityRole: 'button' })).toHaveLength(0);
    act(() => view.unmount());
});
