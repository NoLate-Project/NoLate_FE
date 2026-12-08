import { hasAlarmPlaces, isDepartureAlarmRoute } from "./departureAlarmInputs";
import { arrivalDeadline, routeArrivalLead } from "./arrivalLead";
import { isTransitRideKind } from "../map/transitModes";
import { buildRouteInfoFromAlternative, getRouteInfoFromRoute, isRouteInfo, type RouteInfo } from "./routeInfo";
import type { RouteAlternativeOption } from "../map/tmapApiCore";
import { hasRenderableSavedRouteGeometry } from "../map/savedRouteMapPresentation";
import type { Place } from "./types";

const DEFAULT_ROUTE_ESTIMATE_MINUTES = 60;
const MAX_ROUTE_ESTIMATE_MINUTES = 6 * 60;

export type ScheduleRouteDepartureContext = {
    departureAt: Date;
    targetArrivalAt?: Date;
    scheduleBased: boolean;
};

export type SelectedRouteTimingInfo = {
    totalDurationMinutes?: number;
    /** 공급자 원본 초. 분 단위 표시는 계산에 다시 사용하지 않는다. */
    totalDurationSeconds?: number;
    departureTime?: string;
    arrivalTime?: string;
    timeBasis?: "provider_schedule" | "estimated" | "anchored_journey";
};

export type SelectedRouteTiming = {
    departureAt: Date;
    arrivalAt: Date;
    source: "provider_schedule" | "schedule_arrival" | "route_info" | "fallback";
};

export type ReconciledScheduleRouteTiming = {
    departAt?: string;
    route: unknown;
    travelMinutes?: number;
};

/**
 * 이동수단 기본값만 남은 일정은 실제 경로로 취급하지 않는다. 저장 가능한 경로는
 * 경로 데이터와 양수 소요시간을 함께 가져야 상세 화면에서 수단·안내선을 일관되게 표시한다.
 */
export function hasPersistableScheduleRoute(
    route: unknown,
    travelMinutes?: number,
    origin?: Place,
    destination?: Place
) {
    if (isDepartureAlarmRoute(route)) return hasAlarmPlaces(origin, destination);
    if (route === undefined || route === null) return false;
    const routeInfo = getRouteInfoFromRoute(route);
    const durationMinutes = normalizeSelectedTravelMinutes(travelMinutes)
        ?? normalizeSelectedTravelMinutes(routeInfo?.totalDurationMinutes);
    return durationMinutes !== undefined
        && (hasRenderableSavedRouteGeometry(route, origin, destination)
            || Boolean(routeInfo?.originName?.trim() && routeInfo.destinationName?.trim() &&
                routeInfo.steps.some(step => isTransitRideKind(step.type) &&
                    typeof step.durationMinutes === "number" && step.durationMinutes > 0)));
}

function normalizeTravelMinutes(value?: number): number {
    if (!Number.isFinite(value) || !value || value <= 0) {
        return DEFAULT_ROUTE_ESTIMATE_MINUTES;
    }
    return Math.min(Math.round(value), MAX_ROUTE_ESTIMATE_MINUTES);
}

function parseValidDate(value?: string | Date): Date | undefined {
    if (!value) return undefined;
    const date = new Date(value instanceof Date ? value.getTime() : value);
    return Number.isFinite(date.getTime()) ? date : undefined;
}

export function isOdsayTimetableDepartureExpired(departureAt?: string): boolean {
    if (!departureAt) return false;
    const departure = Date.parse(departureAt);
    return !Number.isFinite(departure) || departure <= Date.now();
}

export function applySelectedRouteClocks(info: RouteInfo, timing: Pick<SelectedRouteTiming, "departureAt" | "arrivalAt">, target?: string): RouteInfo {
    const appointment = parseValidDate(target);
    const lateEstimateTargetAt = info.provider === "odsay" && info.timeBasis === "estimated" &&
        info.providerTimeBasis === "route_estimate" && appointment &&
        timing.departureAt < appointment && timing.arrivalAt > appointment
        ? appointment.toISOString() : undefined;
    return { ...info, departureTime: timing.departureAt.toISOString(), arrivalTime: timing.arrivalAt.toISOString(), lateEstimateTargetAt };
}

/** Saved metro/bus estimates are not booked services. An earlier valid estimate is safe to keep. */
export function resolveSavedDepartureAt({ startAt, departAt, travelMinutes, travelMode, fixedService, routeInfo }: {
    startAt: string;
    departAt?: string;
    travelMinutes?: number;
    travelMode?: string;
    fixedService?: boolean;
    routeInfo?: RouteInfo;
}): Date | undefined {
    const stored = parseValidDate(departAt);
    const start = parseValidDate(startAt);
    if (!start) return stored;
    if (travelMode === "TRANSIT" && routeInfo?.provider === "odsay" &&
        routeInfo.timeBasis === "provider_schedule" && routeInfo.providerTimeBasis === "timetable") {
        const scheduledDeparture = parseValidDate(routeInfo.departureTime);
        const scheduledArrival = parseValidDate(routeInfo.arrivalTime);
        if (scheduledDeparture && scheduledArrival && scheduledDeparture < scheduledArrival &&
            scheduledArrival <= start && (!stored || stored.getTime() === scheduledDeparture.getTime())) {
            return scheduledDeparture;
        }
    }
    const minutes = normalizeSelectedTravelMinutes(travelMinutes);
    const exactSeconds = travelMode === "TRANSIT" && !fixedService
        ? savedOdsayEstimateSeconds(routeInfo, minutes)
        : undefined;
    const estimatedSeconds = exactSeconds ?? (minutes === undefined ? undefined : minutes * 60);
    if (travelMode === "TRANSIT" && !fixedService && routeInfo?.provider === "odsay" &&
        routeInfo.timeBasis === "estimated" && routeInfo.providerTimeBasis === "route_estimate" &&
        parseValidDate(routeInfo.lateEstimateTargetAt)?.getTime() === start.getTime() &&
        stored && stored < start && parseValidDate(routeInfo.departureTime)?.getTime() === stored.getTime() &&
        estimatedSeconds !== undefined && routeInfo.totalDurationMinutes === minutes) {
        const arrival = parseValidDate(routeInfo.arrivalTime);
        if (arrival && arrival > start && arrival.getTime() - stored.getTime() === estimatedSeconds * 1000) return stored;
    }
    const estimate = estimatedSeconds === undefined
        ? undefined
        : parseValidDate(new Date(start.getTime() - estimatedSeconds * 1000));
    if (travelMode === "TRANSIT" && !fixedService && stored &&
        (stored >= start || (estimate && stored > estimate))) return estimate;
    return stored ?? estimate;
}

function savedOdsayEstimateSeconds(info: RouteInfo | undefined, minutes: number | undefined): number | undefined {
    if (info?.provider !== "odsay" || info.timeBasis !== "estimated" || info.providerTimeBasis !== "route_estimate") return undefined;
    const seconds = info.totalDurationSeconds;
    if (typeof seconds !== "number" || !Number.isSafeInteger(seconds) || seconds <= 0 ||
        Math.ceil(seconds / 60) !== minutes || minutes !== info.totalDurationMinutes) return undefined;
    const originalDeparture = parseValidDate(info.departureTime);
    const originalArrival = parseValidDate(info.arrivalTime);
    return originalDeparture && originalArrival && originalArrival.getTime() - originalDeparture.getTime() === seconds * 1000
        ? seconds : undefined;
}

function normalizeSelectedTravelMinutes(value?: number): number | undefined {
    if (!Number.isFinite(value) || !value || value <= 0) return undefined;
    return Math.round(value);
}

function selectedDuration(
    info: SelectedRouteTimingInfo | undefined,
    fallbackMinutes: number | undefined,
    referenceDates: (Date | undefined)[],
): { milliseconds: number; usesSeconds: boolean } | undefined {
    // 저장 JSON의 비정상적으로 큰 값이 Invalid Date/저장 예외를 만들지 않게 한다.
    const isUsable = (milliseconds: number) => Number.isFinite(milliseconds) && referenceDates.every(date =>
        !date || (
            Number.isFinite(new Date(date.getTime() + milliseconds).getTime()) &&
            Number.isFinite(new Date(date.getTime() - milliseconds).getTime())
        )
    );
    const seconds = info?.totalDurationSeconds;
    if (typeof seconds === "number" && seconds > 0 && isUsable(seconds * 1000)) {
        return { milliseconds: seconds * 1000, usesSeconds: true };
    }
    // 이전에 저장한 경로에는 초가 없으므로 기존 분 단위 계산을 보존한다.
    const minutes = normalizeSelectedTravelMinutes(info?.totalDurationMinutes)
        ?? normalizeSelectedTravelMinutes(fallbackMinutes);
    return minutes === undefined || !isUsable(minutes * 60_000)
        ? undefined
        : { milliseconds: minutes * 60_000, usesSeconds: false };
}

/**
 * 일정 경로는 "지금 출발"이 아니라 일정 시작 시각에 도착하도록 조회한다.
 * 첫 조회는 60분을 가정하고, 경로 후보를 받은 뒤 실제 소요시간으로 한 번 더
 * 호출하면 도착 시각에 가까운 운행 정보를 얻을 수 있다.
 */
export function resolveScheduleRouteDepartureContext(
    targetArrivalAt?: string,
    estimatedTravelMinutes?: number,
    now = new Date()
): ScheduleRouteDepartureContext {
    const safeNow = Number.isFinite(now.getTime()) ? new Date(now) : new Date();
    safeNow.setSeconds(0, 0);

    if (!targetArrivalAt) {
        return { departureAt: safeNow, scheduleBased: false };
    }

    const arrivalAt = new Date(targetArrivalAt);
    if (!Number.isFinite(arrivalAt.getTime()) || arrivalAt.getTime() <= safeNow.getTime()) {
        return { departureAt: safeNow, scheduleBased: false };
    }

    const departureAt = new Date(
        arrivalAt.getTime() - normalizeTravelMinutes(estimatedTravelMinutes) * 60 * 1000
    );
    departureAt.setSeconds(0, 0);

    if (departureAt.getTime() <= safeNow.getTime()) {
        return { departureAt: safeNow, targetArrivalAt: arrivalAt, scheduleBased: false };
    }

    return {
        departureAt,
        targetArrivalAt: arrivalAt,
        scheduleBased: true,
    };
}

/**
 * 최종 선택 경로를 저장할 때 사용할 출·도착 시각을 한 번에 확정한다.
 *
 * 공급자 시간표가 있으면 실제 운행 시각을 보존한다. 시간표가 없는 경로는 이동수단과
 * 관계없이 선택된 경로의 추정 소요시간을 일정 도착 시각에서 빼서 출발 시각을 계산한다.
 * 원본 초가 있으면 그대로 사용하며, 이 역산을 실제 열차 시간표 검증으로 해석하지 않는다.
 * 이 결과를 top-level departAt과 저장 routeInfo에 함께 사용하면 두 값이 어긋나지 않는다.
 */
export function resolveSelectedRouteTiming({
    targetArrivalAt,
    routeInfo,
    fallbackDepartureAt,
    now = new Date(),
}: {
    targetArrivalAt?: string;
    routeInfo?: SelectedRouteTimingInfo;
    fallbackDepartureAt?: string | Date;
    now?: Date;
}): SelectedRouteTiming {
    const routeDepartureAt = parseValidDate(routeInfo?.departureTime);
    const routeArrivalAt = parseValidDate(routeInfo?.arrivalTime);
    if (
        (routeInfo?.timeBasis === "provider_schedule" || routeInfo?.timeBasis === "anchored_journey") &&
        routeDepartureAt &&
        routeArrivalAt &&
        routeArrivalAt.getTime() >= routeDepartureAt.getTime()
    ) {
        return {
            departureAt: routeDepartureAt,
            arrivalAt: routeArrivalAt,
            source: "provider_schedule",
        };
    }

    const safeNow = Number.isFinite(now.getTime()) ? new Date(now) : new Date();
    const arrivalTarget = parseValidDate(targetArrivalAt);
    const fallbackDate = parseValidDate(fallbackDepartureAt);
    const duration = selectedDuration(routeInfo, undefined, [safeNow, arrivalTarget, routeDepartureAt, fallbackDate]);
    const durationMilliseconds = duration?.milliseconds;
    // 초가 없는 과거 경로의 분 단위 정책은 유지하되, 초 정밀 경로는 실제 now와 비교한다.
    if (!duration?.usesSeconds) safeNow.setSeconds(0, 0);
    if (arrivalTarget && arrivalTarget.getTime() > safeNow.getTime() && durationMilliseconds !== undefined) {
        const calculatedDepartureAt = new Date(
            arrivalTarget.getTime() - durationMilliseconds
        );
        if (!duration?.usesSeconds) calculatedDepartureAt.setSeconds(0, 0);
        const departureAt = calculatedDepartureAt.getTime() > safeNow.getTime()
            ? calculatedDepartureAt
            : safeNow;
        return {
            departureAt,
            arrivalAt: new Date(departureAt.getTime() + durationMilliseconds),
            source: "schedule_arrival",
        };
    }

    if (routeDepartureAt) {
        const arrivalAt = durationMilliseconds !== undefined
            ? new Date(routeDepartureAt.getTime() + durationMilliseconds)
            : routeArrivalAt ?? routeDepartureAt;
        return {
            departureAt: routeDepartureAt,
            arrivalAt,
            source: "route_info",
        };
    }

    const fallback = fallbackDate ?? safeNow;
    const arrivalAt = durationMilliseconds !== undefined
        ? new Date(fallback.getTime() + durationMilliseconds)
        : fallback;
    return {
        departureAt: fallback,
        arrivalAt,
        source: "fallback",
    };
}

/**
 * 경로를 선택한 뒤 일정 시작 시각이 바뀐 경우 저장 시각을 새 도착 기준에 맞춘다.
 * 공간 geometry는 유지하되, 더 이상 유효하지 않은 공급자 시간표 표시는 estimated로
 * 내린다. 시작 시각이 그대로라면 공급자가 준 실제 시간표와 객체 참조를 보존한다.
 */
export function reconcileScheduleRouteTiming({
    departAt,
    route,
    travelMinutes,
    plannedArrivalAt,
    leadChanged = false,
    nextArrivalAt,
}: {
    departAt?: string;
    route: unknown;
    travelMinutes?: number;
    plannedArrivalAt?: string | Date;
    leadChanged?: boolean;
    nextArrivalAt: string | Date;
}): ReconciledScheduleRouteTiming {
    const plannedArrival = parseValidDate(plannedArrivalAt);
    const nextAppointment = parseValidDate(nextArrivalAt);
    const nextArrival = nextAppointment && parseValidDate(arrivalDeadline(nextAppointment.toISOString(), routeArrivalLead(route)));
    if (
        !plannedArrival ||
        !nextArrival ||
        (!leadChanged && plannedArrival.getTime() === nextAppointment?.getTime())
    ) {
        return { departAt, route };
    }

    const previousRouteInfo = getRouteInfoFromRoute(route);
    // A changed appointment never moves a chosen public service. Re-selection is explicit.
    if (previousRouteInfo?.intercityJourney) return { departAt: previousRouteInfo.departureTime, route };
    let routeInfo = previousRouteInfo;
    if (previousRouteInfo?.busPreviewObservation) {
        const original = route as Partial<RouteAlternativeOption> | undefined;
        if (original?.provider !== "odsay" || original.mode !== "TRANSIT" ||
            !normalizeSelectedTravelMinutes(original.minutes) || !original.transitLegs?.some(leg => leg.kind === "BUS")) {
            return { departAt: undefined, route: undefined };
        }
        const origin = previousRouteInfo.steps.find(step => step.type === "ORIGIN")?.coordinates?.[0];
        const destination = previousRouteInfo.steps.find(step => step.type === "DESTINATION")?.coordinates?.[0];
        routeInfo = buildRouteInfoFromAlternative({
            ...original as RouteAlternativeOption, odsayBusPreview: undefined, odsayTimetablePreview: undefined,
            providerDepartureAt: undefined, providerArrivalAt: undefined, providerTimeBasis: "route_estimate",
        }, { name: previousRouteInfo.originName, lat: origin?.latitude, lng: origin?.longitude },
        { name: previousRouteInfo.destinationName, lat: destination?.latitude, lng: destination?.longitude }, nextArrival);
    }
    const durationMilliseconds = selectedDuration(routeInfo, travelMinutes, [nextArrival])?.milliseconds;
    if (durationMilliseconds === undefined) {
        // 계산 근거가 없으면 과거 시각을 새 일정에 잘못 붙이는 것보다 비우는 편이 안전하다.
        return { departAt: undefined, route };
    }

    const nextDeparture = new Date(nextArrival.getTime() - durationMilliseconds);
    const nextDepartureAt = nextDeparture.toISOString();
    if (!routeInfo) return { departAt: nextDepartureAt, route };

    const nextRouteInfo: RouteInfo = {
        ...routeInfo,
        lateEstimateTargetAt: undefined,
        departureTime: nextDepartureAt,
        arrivalTime: nextArrival.toISOString(),
        timeBasis: "estimated",
        ...(routeInfo.provider === "odsay" && {
            providerTimeBasis: "route_estimate",
            steps: routeInfo.steps.map(step =>
                step.scheduledRide ? { ...step, scheduledRide: undefined } : step),
        }),
    };
    if (isRouteInfo(route)) {
        return { departAt: nextDepartureAt, route: nextRouteInfo };
    }

    if (route && typeof route === "object" && !Array.isArray(route)) {
        const selected = route as Partial<RouteAlternativeOption>;
        return {
            departAt: nextDepartureAt,
            route: {
                ...(route as Record<string, unknown>),
                providerDepartureAt: undefined,
                providerArrivalAt: undefined,
                ...(routeInfo.provider === "odsay" && {
                    odsayTimetablePreview: undefined,
                    odsayBusPreview: undefined,
                    providerTimeBasis: "route_estimate",
                    transitDepartureAt: undefined,
                    transitDepartureTimeSource: undefined,
                    // The saved provider route still exists. Its service at the new time is unconfirmed.
                    transitServiceState: selected.provider === "odsay" && selected.source === "api" && selected.mode === "TRANSIT"
                        ? "unknown" : undefined,
                }),
                routeInfo: nextRouteInfo,
            },
            ...(previousRouteInfo?.busPreviewObservation && { travelMinutes: nextRouteInfo.totalDurationMinutes }),
        };
    }

    return { departAt: nextDepartureAt, route };
}

/** An undefined lead restores inheritance. Keep unadjusted draft clocks until creation
 * applies the final category, including a category whose default is zero. */
export function changeScheduleArrivalLead(route: unknown, minutes: number | undefined, start: Date, travelMinutes?: number) {
    const updated: Record<string, unknown> = { ...(route && typeof route === "object" ? route : {}) };
    if (minutes === undefined) delete updated.arrivalLeadMinutes;
    else updated.arrivalLeadMinutes = minutes;
    const timing = reconcileScheduleRouteTiming({
        route: updated, travelMinutes, plannedArrivalAt: start, nextArrivalAt: start, leadChanged: true,
    });
    return { route: timing.route ?? updated, departAt: timing.departAt };
}
