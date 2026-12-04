import type { ScheduleDepartureStatus } from "../../api/schedule";
import { getFreshDepartureTiming } from "./effectiveTransitRoutePresentation";
import type { RouteAlternativeOption } from "../map/routingService";
import { validTotalDurationSeconds } from "../map/routeDuration";
import type { Place } from "./types";
import {
    buildRouteInfoFromAlternative,
    getRouteInfoFromRoute,
    type RouteInfo,
    type RouteStep,
} from "./routeInfo";

type Input = {
    route: unknown;
    routeAlternative?: RouteAlternativeOption;
    origin?: Place;
    destination?: Place;
    departureAt?: Date;
};

/** The traffic evaluation supplies whole-trip clocks, while the saved road supplies turn instructions. */
export function applyDrivingDepartureStatus(plan: RouteInfo | undefined, status: ScheduleDepartureStatus | undefined,
    scheduleId: string | undefined): RouteInfo | undefined {
    if (!plan || status?.source !== "LIVE_PROVIDER" || String(status.scheduleId) !== scheduleId) return plan;
    const timing = getFreshDepartureTiming(status);
    const arrival = validDate(status.predictedArrivalAt ?? undefined);
    if (!timing || !arrival || arrival < timing.recommendedDepartureAt) return plan;
    return {
        ...plan,
        departureTime: timing.recommendedDepartureAt.toISOString(),
        arrivalTime: arrival.toISOString(),
        totalDurationMinutes: timing.travelMinutes,
        // A protected earlier alarm may include waiting before the drive.
        totalDurationSeconds: undefined,
    };
}

/** Carry an exit from the same provider itinerary into the saved plan without changing its times. */
export function applyVerifiedSubwayExits(plan?: RouteInfo, verified?: RouteInfo): RouteInfo | undefined {
    if (!plan || !verified) return plan;
    const verifiedSteps = new Map(verified.steps.map(step => [step.id, step]));
    let changed = false;
    const steps = plan.steps.map(step => {
        if (step.type !== "SUBWAY" || !step.alightingName || !step.lineName || step.alightingExit?.trim()) return step;
        const match = verifiedSteps.get(step.id);
        const exit = match?.alightingExit?.trim();
        if (!exit || match?.type !== "SUBWAY" || match.lineName !== step.lineName ||
            match.title !== step.title || match.alightingName !== step.alightingName) return step;
        changed = true;
        return { ...step, alightingExit: exit };
    });
    return changed ? { ...plan, steps } : plan;
}

/** A fresh ODsay duration can supply exit details without replacing the train plan used by the departure alarm. */
export function selectSavedTransitRouteInfo(plan: RouteInfo | undefined, current: RouteInfo | undefined,
    startsNow: boolean, startedAtMs?: number, recommendedDepartureAt?: string | null): RouteInfo | undefined {
    if (startsNow && current) {
        if (!plan?.matchedTimeline) return current;
        const start = startedAtMs ?? Date.parse(current.departureTime);
        const departure = Date.parse(plan.departureTime);
        const movements = plan.steps.filter(step => step.type !== 'ORIGIN' && step.type !== 'DESTINATION');
        const firstRide = movements.findIndex(step => step.type === 'SUBWAY' || step.type === 'BUS');
        const accessEnd = Date.parse(movements[firstRide - 1]?.matchedTimeline?.endAt ?? '');
        const boarding = Date.parse(movements[firstRide]?.matchedTimeline?.startAt ?? '');
        const alarm = Date.parse(recommendedDepartureAt ?? '');
        // The alarm can precede a refreshed timetable. An earlier start leaves more time at the platform.
        const earliest = plan.provider === 'odsay' && plan.matchedTimelineBasis === 'TIMETABLE' && Number.isFinite(alarm)
            ? Math.min(departure, alarm) : departure;
        // When resuming the screen ODsay may return a minute-only start. Keep exact tap times when available.
        const atOrAfterStart = start >= earliest || (startedAtMs == null && Math.floor(start / 60_000) === Math.floor(earliest / 60_000));
        const sameMinute = Math.floor(start / 60_000) === Math.floor(departure / 60_000);
        const canUsePlan = Number.isFinite(boarding - accessEnd)
            ? (sameMinute || atOrAfterStart) && start <= departure + (boarding - accessEnd)
            : sameMinute;
        if (!canUsePlan) return current;
    }
    return applyVerifiedSubwayExits(plan, current);
}

export type SavedRouteSummaryKind = "detailed" | "duration_only" | "none";
export type SavedRouteEntryPath = "/schedule/route-planner" | "/schedule/route-select";
export type ScheduleDetailLayout = "route" | "plain";
export type ScheduleDetailLayoutInput = {
    routeSummaryKind: SavedRouteSummaryKind;
    routeSetupRequired?: boolean;
};

function hasFiniteCoordinatePair(place?: Place): boolean {
    return typeof place?.lat === "number" &&
        Number.isFinite(place.lat) &&
        place.lat >= -90 &&
        place.lat <= 90 &&
        typeof place.lng === "number" &&
        Number.isFinite(place.lng) &&
        place.lng >= -180 &&
        place.lng <= 180;
}

/** 상세 경로와 단순 이동 시간 추정치를 같은 상태로 표시하지 않는다. */
export function getSavedRouteSummaryKind(
    hasDetailedRoute: boolean,
    travelMinutes?: number
): SavedRouteSummaryKind {
    if (hasDetailedRoute) return "detailed";
    if (typeof travelMinutes === "number" && Number.isFinite(travelMinutes) && travelMinutes > 0) {
        return "duration_only";
    }
    return "none";
}

/**
 * 경로 설정이 필요한 일정의 소요 시간만으로 지도 화면을 열지 않는다.
 * 저장된 상세 경로가 있으면 지도에서 기존 이동 계획을 보여준다.
 */
export function getScheduleDetailLayout(
    { routeSummaryKind, routeSetupRequired }: ScheduleDetailLayoutInput
): ScheduleDetailLayout {
    return routeSummaryKind === "detailed" || (routeSummaryKind === "duration_only" && !routeSetupRequired)
        ? "route"
        : "plain";
}

/** 저장된 상세 경로와 화면에 맞출 실제 좌표가 모두 있을 때만 지도 SDK를 띄운다. */
export function shouldRenderScheduleDetailMap(
    hasDetailedRoute: boolean,
    mapCoordinateCount: number
): boolean {
    return hasDetailedRoute && Number.isFinite(mapCoordinateCount) && mapCoordinateCount >= 2;
}

/**
 * 저장된 상세 경로와 유효한 양 끝점이 있으면 바로 지도 상세를 연다.
 * 그 외에는 검색·후보 선택 화면에서 누락된 지점을 채우고 경로를 새로 고르게 한다.
 */
export function getSavedRouteEntryPath(
    hasDetailedRoute: boolean,
    origin?: Place,
    destination?: Place
): SavedRouteEntryPath {
    return hasDetailedRoute && hasFiniteCoordinatePair(origin) && hasFiniteCoordinatePair(destination)
        ? "/schedule/route-planner"
        : "/schedule/route-select";
}

function isEndpointStep(step: RouteStep): boolean {
    return step.type === "ORIGIN" || step.type === "DESTINATION";
}

function hasItems<T>(items?: T[]): items is T[] {
    return Array.isArray(items) && items.length > 0;
}

function validDate(value?: Date | string): Date | undefined {
    if (!value) return undefined;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isFinite(date.getTime()) ? date : undefined;
}

function applyDepartureTime(routeInfo: RouteInfo, departureAt: Date): RouteInfo {
    if (!validDate(routeInfo.departureTime) || !validDate(routeInfo.arrivalTime)) return routeInfo;
    if (routeInfo.intercityJourney || validDate(routeInfo.departureTime)?.getTime() === departureAt.getTime()) return routeInfo;
    const departureMs = departureAt.getTime();
    const durationSeconds = validTotalDurationSeconds(routeInfo.totalDurationSeconds, departureMs)
        ?? Math.max(0, routeInfo.totalDurationMinutes) * 60;
    return {
        ...routeInfo,
        timeBasis: "estimated",
        providerTimeBasis: undefined,
        departureTime: departureAt.toISOString(),
        arrivalTime: new Date(departureMs + durationSeconds * 1000).toISOString(),
    };
}

function mergeStep(generated: RouteStep, stored?: RouteStep): RouteStep {
    if (!stored) return generated;
    return {
        ...generated,
        ...stored,
        // Older timelines use TRANSFER for a walk between rides. When the
        // saved leg identifies it as WALK, use its walking title and metrics.
        ...(generated.type === "WALK" && stored.type === "TRANSFER" ? {
            type: generated.type,
            title: generated.title,
            description: generated.description,
            durationMinutes: generated.durationMinutes ?? stored.durationMinutes,
            durationSeconds: generated.durationSeconds ?? stored.durationSeconds,
            distanceMeters: generated.distanceMeters ?? stored.distanceMeters,
        } : {}),
        coordinates: hasItems(stored.coordinates) ? stored.coordinates : generated.coordinates,
        passStops: hasItems(stored.passStops) ? stored.passStops : generated.passStops,
    };
}

function mergeStoredSteps(generated: RouteStep[], stored: RouteStep[]): RouteStep[] {
    const generatedTravelSteps = generated.filter((step) => !isEndpointStep(step));
    const storedTravelSteps = stored.filter((step) => !isEndpointStep(step));

    // 저장된 정규화 경로의 단계 수가 다르면 공급자 상세를 임의로 재정렬하지 않는다.
    if (generatedTravelSteps.length !== storedTravelSteps.length) return stored;

    let travelIndex = 0;
    return generated.map((step) => {
        if (step.type === "ORIGIN") {
            return mergeStep(step, stored.find((candidate) => candidate.type === "ORIGIN"));
        }
        if (step.type === "DESTINATION") {
            return mergeStep(step, stored.find((candidate) => candidate.type === "DESTINATION"));
        }
        const storedStep = storedTravelSteps[travelIndex];
        travelIndex += 1;
        return mergeStep(step, storedStep);
    });
}

function fillSavedEndpointTitles(routeInfo: RouteInfo, origin?: Place, destination?: Place): RouteInfo {
    const steps = routeInfo.steps.map((step) => {
        if (!isEndpointStep(step)) return step;
        const isOrigin = step.type === "ORIGIN";
        const placeholder = isOrigin ? "출발지" : "도착지";
        const title = step.title.trim();
        if (title && title !== placeholder) return step;

        const place = isOrigin ? origin : destination;
        const routeName = isOrigin ? routeInfo.originName : routeInfo.destinationName;
        const placeTitle = [place?.name, place?.address, routeName]
            .map((name) => name?.trim())
            .find((name) => name && name !== placeholder);
        return placeTitle ? { ...step, title: placeTitle } : step;
    });
    return { ...routeInfo, steps };
}

/** 저장 당시 공급자 상세와 현재 타임라인 모델을 결합해 일정 상세의 낡은 표현을 제거한다. */
export function buildSavedRouteDetailInfo({
    route,
    routeAlternative,
    origin,
    destination,
    departureAt,
}: Input): RouteInfo | undefined {
    const stored = getRouteInfoFromRoute(route);
    const requestedDepartureAt = validDate(departureAt);
    if (!routeAlternative) {
        if (!stored) return undefined;
        const named = fillSavedEndpointTitles(stored, origin, destination);
        return requestedDepartureAt ? applyDepartureTime(named, requestedDepartureAt) : named;
    }

    const effectiveDepartureAt = requestedDepartureAt
        ?? validDate(stored?.departureTime)
        ?? new Date();
    const generated = buildRouteInfoFromAlternative(
        routeAlternative,
        origin,
        destination,
        effectiveDepartureAt
    );
    if (!stored) return requestedDepartureAt ? applyDepartureTime(generated, requestedDepartureAt) : generated;

    const totalDurationMinutes = Number.isFinite(stored.totalDurationMinutes)
        ? stored.totalDurationMinutes
        : generated.totalDurationMinutes;
    const clocks = validDate(stored.departureTime) && validDate(stored.arrivalTime) ? stored : generated;
    const merged: RouteInfo = {
        ...generated,
        ...stored,
        originName: generated.originName,
        destinationName: generated.destinationName,
        totalDurationMinutes,
        departureTime: clocks.departureTime,
        arrivalTime: clocks.arrivalTime,
        steps: mergeStoredSteps(generated.steps, stored.steps),
    };
    const named = fillSavedEndpointTitles(merged, origin, destination);
    return requestedDepartureAt ? applyDepartureTime(named, requestedDepartureAt) : named;
}
