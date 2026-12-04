import {
    applyVerifiedSubwayExits,
    selectSavedTransitRouteInfo,
    buildSavedRouteDetailInfo,
    getScheduleDetailLayout,
    getSavedRouteEntryPath,
    getSavedRouteSummaryKind,
    shouldRenderScheduleDetailMap,
} from "../src/modules/schedule/savedRouteDetailPresentation";
import type { RouteAlternativeOption } from "../src/modules/map/routingService";
import { buildRouteInfoFromAlternative } from "../src/modules/schedule/routeInfo";
import type { RouteInfo } from "../src/modules/schedule/routeInfo";
import { applyMatchedTransitTimeline } from "../src/modules/schedule/matchedTransitTimeline";
import type { ScheduleDepartureStatus } from "../src/api/schedule";
import dongjakAlarm from "./fixtures/dongjak-earlier-alarm-timetable.json";

test('an alarm 30 seconds before the refreshed plan still opens the two reachable trains', () => {
    const status = dongjakAlarm.status as unknown as ScheduleDepartureStatus;
    const plan = applyMatchedTransitTimeline(dongjakAlarm.savedRouteInfo as RouteInfo, status, Date.parse(dongjakAlarm.readAt))!;
    const current = dongjakAlarm.currentEstimate as unknown as RouteInfo;
    const opened = Date.parse(dongjakAlarm.openedAt);
    const alarm = status.recommendedDepartureAt;
    expect(plan.matchedTimelineBasis).toBe('TIMETABLE');
    const selected = selectSavedTransitRouteInfo(plan, current, true, opened, alarm);
    expect(selected?.arrivalTime).toBe('2026-12-04T03:53:13Z');
    expect(selected?.steps.filter(step => step.type === 'SUBWAY').map(step => step.matchedTimeline?.startAt))
        .toEqual(['2026-12-04T03:34:00.000Z', '2026-12-04T03:44:30.000Z']);
    expect(selectSavedTransitRouteInfo(plan, current, true, undefined, alarm)).toBe(plan);
    expect(selectSavedTransitRouteInfo(plan, current, true, opened - 120_000, alarm)).toBe(current);
    expect(selectSavedTransitRouteInfo(plan, current, true, Date.parse('2026-12-04T03:34:00Z'), alarm)).toBe(current);
});

test('starting from the alarm retains the matched train clocks as generic ODsay estimates arrive', () => {
    const current = { provider: 'odsay', departureTime: '2026-12-04T01:28:00Z',
        arrivalTime: '2026-12-04T01:46:00Z', steps: [] } as unknown as RouteInfo;
    const plan: RouteInfo = { ...current, matchedTimeline: true, matchedTimelineBasis: 'PLANNED',
        arrivalTime: '2026-12-04T01:47:43Z', steps: [
            { id: 'leg-0', type: 'WALK', title: '도보', matchedTimeline: {
                startAt: current.departureTime, endAt: '2026-12-04T01:29:00Z', movementSeconds: 60 } },
            { id: 'leg-1', type: 'SUBWAY', title: '동작', matchedTimeline: {
                startAt: '2026-12-04T01:30:30Z', endAt: '2026-12-04T01:35:00Z', movementSeconds: 270 } },
        ] };
    expect(selectSavedTransitRouteInfo(plan, current, true, Date.parse('2026-12-04T01:28:01Z'))).toBe(plan);
    expect(selectSavedTransitRouteInfo(plan, current, true, Date.parse('2026-12-04T01:29:30Z'))).toBe(plan);
    expect(selectSavedTransitRouteInfo(plan, current, true, Date.parse('2026-12-04T01:29:31Z'))).toBe(current);
    const late = { ...current, departureTime: '2026-12-04T01:36:00Z' };
    expect(selectSavedTransitRouteInfo(plan, late, true)).toBe(late);
    expect(selectSavedTransitRouteInfo({ ...plan, steps: [], matchedTimelineBasis: 'UNVERIFIED_PLAN', arrivalTime: '' },
        current, true)?.arrivalTime).toBe('');
});

const origin = { name: "서울시청", lat: 37.5666, lng: 126.9784 };
const destination = { name: "강남역", lat: 37.4979, lng: 127.0276 };

describe("saved route detail presentation", () => {
    test("fills only a missing exit for a matching ride and preserves the saved times", () => {
        const option: RouteAlternativeOption = {
            id: "subway-exit", mode: "TRANSIT", source: "api", minutes: 15,
            transitLegs: [{ kind: "SUBWAY", label: "2호선", lineName: "2호선", startName: "봉천", endName: "낙성대" }],
        };
        const plan = buildRouteInfoFromAlternative(option, origin, destination, new Date("2026-11-30T00:41:00Z"));
        const verified = {
            ...plan,
            departureTime: "2026-11-30T06:00:00Z",
            steps: plan.steps.map(step => step.type === "SUBWAY" ? { ...step, alightingExit: "8번 출구" } : step),
        };
        const result = applyVerifiedSubwayExits(plan, verified);
        expect(result?.departureTime).toBe(plan.departureTime);
        expect(result?.arrivalTime).toBe(plan.arrivalTime);
        expect(result?.steps.find(step => step.type === "SUBWAY")?.alightingExit).toBe("8번 출구");
        const differentStop = { ...verified, steps: verified.steps.map(step => step.type === "SUBWAY"
            ? { ...step, alightingName: "사당" } : step) };
        expect(applyVerifiedSubwayExits(plan, differentStop)).toBe(plan);
    });

    test("uses saved places for legacy endpoint placeholders and retains specific endpoint titles", () => {
        const option: RouteAlternativeOption = {
            id: "legacy-endpoints", mode: "TRANSIT", source: "api", minutes: 17,
            transitLegs: [{ kind: "SUBWAY", label: "2호선", durationMinutes: 17 }],
        };
        const routeInfo = buildRouteInfoFromAlternative(option);
        const endpointTitles = (steps: typeof routeInfo.steps) =>
            steps.filter(step => step.type === "ORIGIN" || step.type === "DESTINATION").map(step => step.title);

        for (const routeAlternative of [undefined, option]) {
            const result = buildSavedRouteDetailInfo({ route: { routeInfo }, routeAlternative, origin, destination });
            expect(endpointTitles(result!.steps)).toEqual(["서울시청", "강남역"]);
        }
        const boardingEntrance = {
            ...routeInfo,
            steps: routeInfo.steps.map(step => step.type === "ORIGIN" ? { ...step, title: "시청역 5번 출구" } : step),
        };
        const result = buildSavedRouteDetailInfo({ route: { routeInfo: boardingEntrance }, routeAlternative: option, origin, destination });
        expect(endpointTitles(result!.steps)).toEqual(["시청역 5번 출구", "강남역"]);
    });

    test("uses source seconds when rebasing a saved display and no longer labels shifted clocks as timetable", () => {
        const option: RouteAlternativeOption = {
            id: "seconds", mode: "TRANSIT", source: "api", minutes: 3, totalDurationSeconds: 141,
            providerTimeBasis: "timetable", providerDepartureAt: "2026-11-15T00:00:00Z",
            providerArrivalAt: "2026-11-15T00:02:21Z",
        };
        const routeInfo = buildRouteInfoFromAlternative(option, origin, destination);
        const departureAt = new Date("2026-11-15T01:00:00Z");
        for (const routeAlternative of [undefined, option]) {
            const result = buildSavedRouteDetailInfo({ route: routeInfo, routeAlternative, departureAt });
            expect(result?.arrivalTime).toBe("2026-11-15T01:02:21.000Z");
            expect(result?.timeBasis).toBe("estimated");
        }
    });
    test("restores physical transfer walks without relabelling a waiting buffer", () => {
        const routeAlternative: RouteAlternativeOption = {
            id: "legacy-transfer", mode: "TRANSIT", source: "api", minutes: 17,
            transitLegs: [
                { kind: "SUBWAY", label: "4호선", durationMinutes: 7 },
                { kind: "WALK", label: "환승", durationSeconds: 180, distanceMeters: 120 },
                { kind: "ETC", label: "환승 대기", journeyPhase: "BUFFER", durationMinutes: 2 },
                { kind: "BUS", label: "361", durationMinutes: 5 },
            ],
        };
        const routeInfo = buildRouteInfoFromAlternative(routeAlternative, origin, destination);
        routeInfo.steps[2] = { ...routeInfo.steps[2], type: "TRANSFER", title: "환승", durationMinutes: undefined };
        delete routeInfo.steps[3].journeyPhase;
        const restored = buildSavedRouteDetailInfo({ route: { routeInfo }, routeAlternative, origin, destination });
        expect(restored?.steps[2]).toMatchObject({ type: "WALK", title: "도보", durationMinutes: 3, distanceMeters: 120 });
        expect(restored?.steps[3]).toMatchObject({ type: "TRANSFER", title: "환승 대기", durationMinutes: 2, journeyPhase: "BUFFER" });
    });
    test("불완전 경로를 병합하거나 출발 시각을 적용해도 누락된 시간 정보를 생성하지 않는다", () => {
        const route = { id: 'public-preview', mode: 'TRANSIT', transitLegs: [
            { kind: 'BUS', lineName: '7016', startName: '서울역', endName: '경복궁역' },
        ] };
        for (const routeAlternative of [undefined, route]) {
            const info = buildSavedRouteDetailInfo({ route,
                routeAlternative: routeAlternative as unknown as Parameters<typeof buildSavedRouteDetailInfo>[0]['routeAlternative'],
                departureAt: new Date('2026-10-07T04:00:00Z') });
            expect(info?.departureTime).toBe(''); expect(info?.arrivalTime).toBe('');
        }
    });
    test("distinguishes a detailed route from a duration-only estimate and an empty route", () => {
        expect(getSavedRouteSummaryKind(true, 32)).toBe("detailed");
        expect(getSavedRouteSummaryKind(false, 32)).toBe("duration_only");
        expect(getSavedRouteSummaryKind(false, 0)).toBe("none");
        expect(getSavedRouteSummaryKind(false, Number.NaN)).toBe("none");
    });

    test("경로 설정 화면을 닫은 뒤 저장된 경로가 없으면 일반 일정 상세를 표시한다", () => {
        expect(getScheduleDetailLayout({
            routeSummaryKind: "none",
            routeSetupRequired: true,
        })).toBe("plain");
        expect(getScheduleDetailLayout({
            routeSummaryKind: "none",
            routeSetupRequired: false,
        })).toBe("plain");
        expect(getScheduleDetailLayout({
            routeSummaryKind: "duration_only",
            routeSetupRequired: true,
        })).toBe("plain");
        expect(getScheduleDetailLayout({
            routeSummaryKind: "duration_only",
            routeSetupRequired: false,
        })).toBe("route");
        expect(getScheduleDetailLayout({
            routeSummaryKind: "detailed",
            routeSetupRequired: true,
        })).toBe("route");
    });

    test("opens the saved map only when detailed route endpoints are valid", () => {
        expect(getSavedRouteEntryPath(true, origin, destination)).toBe("/schedule/route-planner");
        expect(getSavedRouteEntryPath(false, origin, destination)).toBe("/schedule/route-select");
        expect(getSavedRouteEntryPath(true, origin, undefined)).toBe("/schedule/route-select");
        expect(getSavedRouteEntryPath(true, origin, { name: "잘못된 위치", lat: 120, lng: 127 }))
            .toBe("/schedule/route-select");
    });

    test("상세 경로와 실제 좌표가 모두 있을 때만 일정 상세 지도를 표시한다", () => {
        expect(shouldRenderScheduleDetailMap(true, 2)).toBe(true);
        expect(shouldRenderScheduleDetailMap(true, 1)).toBe(false);
        expect(shouldRenderScheduleDetailMap(true, 0)).toBe(false);
        expect(shouldRenderScheduleDetailMap(false, 2)).toBe(false);
        expect(shouldRenderScheduleDetailMap(false, 0)).toBe(false);
        expect(shouldRenderScheduleDetailMap(true, Number.NaN)).toBe(false);
        expect(shouldRenderScheduleDetailMap(true, -1)).toBe(false);
    });
});
