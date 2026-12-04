import type { EffectiveTransitRouteSegment, ScheduleDepartureStatus } from "../../api/schedule";
import { firstTransitBoardingInterval, getDisplayedFutureTimetableRoute, getFreshDepartureTiming, getDisplayedPlannedTransitRoute, hasEvaluatedDepartureJob, hasOnlyTimetableRides, isTimetableRide, isBoardingStationArrivalPrediction, hasReportedBoardingEvidence, isPendingTransitTransfer, needsTransitConnectionRecheck, selectedSubwayTrainNumber, transitTransferWaitSeconds } from "./effectiveTransitRoutePresentation";
import { normalizeStopName, rideMovementDurationLabel, type RouteInfo, type RouteStep } from "./routeInfo";

function sameStop(a?: string | null, b?: string | null) {
    const key = (name?: string | null) => normalizeStopName(name ?? undefined)?.replace(/역$/u, "").trim();
    return Boolean(key(a) && key(a) === key(b));
}

function sameLine(a?: string | null, b?: string | null) {
    const key = (name?: string | null) => name?.trim().replace(/^수도권\s*/u, "").replace(/\s+/gu, "");
    return Boolean(key(a) && key(a) === key(b));
}

function matchesRideDirection(step: RouteStep, segment: EffectiveTransitRouteSegment, provider?: RouteInfo["provider"]) {
    const timetable = segment.rideTiming?.timetable;
    if (!step.directionCode || step.directionCode === timetable?.directionCode) return true;
    // ODsay wayCode and the Seoul timetable use different direction identifiers for Line 2.
    const stops = segment.orderedStopNames;
    return provider === "odsay" && timetable?.line === "LINE_2" && sameLine(step.lineName, "2호선")
        && !!stops && stops.length >= 3 && step.passStops?.length === stops.length
        && step.passStops.every((stop, index) => sameStop(stop.name, stops[index]));
}

function savedAlightingName(step: RouteStep, provider?: RouteInfo["provider"]): string | undefined {
    // Older ODsay payloads persisted the ride endpoint as endName.
    const legacyEndName = provider === "odsay" && "endName" in step && typeof step.endName === "string"
        ? step.endName.trim() || undefined
        : undefined;
    return step.alightingName ?? legacyEndName ?? step.passStops?.at(-1)?.name;
}

/** Align the saved map's clock rail only when the API supplies a complete, ordered match.
 * An alternative route, incomplete clocks or an expired observation must never borrow saved geometry.
 */
export function applyMatchedTransitTimeline(info: RouteInfo | undefined, status?: ScheduleDepartureStatus | null,
                                            nowMs = Date.now()): RouteInfo | undefined {
    if (!info || info.intercityJourney || !status) return info;
    const pendingTransfer = isPendingTransitTransfer(status);
    const planned = getDisplayedPlannedTransitRoute(status, nowMs);
    const presentedAt = Date.parse(status.plannedJourneyArrivalPrediction?.presentedAt ?? "");
    // When a previously valid update expires, the original saved train may already have been replaced.
    const previous = !planned && presentedAt < nowMs ? getDisplayedPlannedTransitRoute(status, presentedAt) : undefined;
    const savedRides = info.steps.filter(step => step.type === "SUBWAY" || step.type === "BUS");
    const expiredPlan = previous?.segments.filter(segment => segment.kind !== "WALK").some((segment, index) => {
        const saved = savedRides[index]?.scheduledRide;
        const timing = segment.rideTiming;
        return previous.provider === info.provider && saved && timing && ((saved.trainNumber != null && saved.trainNumber !== selectedSubwayTrainNumber(segment)) ||
            Date.parse(saved.boardingAt) !== Date.parse(timing.predictedBoardingAt) ||
            Date.parse(saved.arrivalAt) !== Date.parse(timing.predictedArrivalAt));
    });
    const waitingForRide = savedRides.length > 0 && (needsTransitConnectionRecheck(status)
        || Boolean(status.plannedJourneyTimingFailureReason && savedRides.some(step => step.scheduledRide)));
    const fresh = status.routeChanged === false && getFreshDepartureTiming(status)
        ? status.effectiveTransitRoute : undefined;
    const future = status.futureTimetableRouteProvenance === "SELECTED_ROUTE_PRESERVED"
        ? getDisplayedFutureTimetableRoute(status, nowMs) : undefined;
    // After the alarm moves, the original departure plus saved leg durations can
    // still look like a timetable when reopening the schedule without a current ETA.
    const latestDeparture = Date.parse(status.recommendedDepartureAt ?? "");
    const originalDeparture = Date.parse(info.departureTime);
    const supersededDeparture = savedRides.length > 0 && status.stale && !planned && !fresh && !future
        && Number.isFinite(originalDeparture) && Number.isFinite(latestDeparture)
        && (latestDeparture <= nowMs || hasEvaluatedDepartureJob(status))
        && Math.floor(originalDeparture / 60_000) !== Math.floor(latestDeparture / 60_000);
    const unavailableBasis: RouteInfo["matchedTimelineBasis"] = pendingTransfer ? "PENDING_TRANSFER"
        : expiredPlan || waitingForRide || supersededDeparture ? "UNVERIFIED_PLAN" : undefined;
    const fallback = unavailableBasis ? {
        ...info, matchedTimeline: true as const, matchedTimelineBasis: unavailableBasis,
        departureTime: status.recommendedDepartureAt ?? "", arrivalTime: "", totalDurationSeconds: undefined,
        steps: info.steps.map(step => ({ ...step, matchedTimeline: undefined, scheduledRide: undefined,
            durationMinutes: undefined, durationSeconds: undefined, waitingMinutes: undefined, description: undefined })),
    } : info;
    if (unavailableBasis === "UNVERIFIED_PLAN") return fallback;
    const route = pendingTransfer ? status.pendingTransferRailPlan : planned ?? fresh ?? future;
    const plannedTimetable = planned?.provider === "odsay" && status.plannedJourneyArrivalPrediction?.basis === "LAST_ACCEPTED_PLAN" &&
        hasOnlyTimetableRides(planned, status.timeZone);
    const basis = pendingTransfer ? "PENDING_TRANSFER" : plannedTimetable ? "TIMETABLE" : planned ? "PLANNED"
        : !fresh && future ? "TIMETABLE" : undefined;
    if (!route || !Array.isArray(route.segments) || (basis && info.provider !== route.provider)) return fallback;
    const segments = [...route.segments].sort((a, b) => a.sequence - b.sequence);
    const final = segments.at(-1);
    let steps = fallback.steps;
    if (!pendingTransfer && info.provider === "odsay" && route.provider === "odsay" &&
        steps.at(-1)?.type === "DESTINATION" && steps.at(-2)?.type === "SUBWAY" &&
        final?.kind === "WALK" && final.walkingScope === "EGRESS" &&
        final.walkingTiming?.source === "ODSAY_EXIT_WALK_SECONDS" && final.walkingTiming.movementSeconds > 0) {
        const distance = final.walkingGeometry?.distanceMeters;
        steps = [...steps.slice(0, -1), {id: "matched-egress", type: "WALK", title: "도보",
            ...(typeof distance === "number" && distance > 0 ? {distanceMeters: distance} : {})}, steps.at(-1)!];
    }
    const movements = steps.filter(step => step.type !== "ORIGIN" && step.type !== "DESTINATION");
    const start = Date.parse(route.departureAt);
    const end = Date.parse(route.arrivalAt);
    if (pendingTransfer && (route.provider !== "odsay" || !/^[0-9a-f]{64}$/.test(route.identity) || start > nowMs + 5_000 ||
        status.predictedArrivalAt != null || status.plannedJourneyArrivalPrediction != null || movements[segments.length]?.type !== "BUS" ||
        movements.slice(segments.length + 1).some(step => step.type !== "WALK") || segments.at(-1)?.walkingScope !== "TRANSFER" ||
        segments.some(segment => segment.kind !== "WALK" && (segment.kind !== "SUBWAY" ||
            !["TIMETABLE", "PLANNED_RIDE_BASELINE"].includes(segment.rideTiming?.basis ?? "") ||
            segment.rideTiming?.observationSourceUpdatedAt != null || segment.rideTiming?.boardingObservationSourceUpdatedAt != null)))) return fallback;
    const timedMovements = pendingTransfer ? movements.slice(0, segments.length) : movements;
    if (!timedMovements.length || segments.length !== timedMovements.length || !Number.isFinite(start) || !Number.isFinite(end) || end <= start ||
        (basis === "TIMETABLE" && Math.ceil((end - start) / 60_000) !== route.totalMinutes) ||
        (!basis && (end !== Date.parse(status.predictedArrivalAt ?? "") || route.totalMinutes !== status.travelMinutes)) ||
        !segments.some(segment => segment.kind === "SUBWAY" || segment.kind === "BUS" && segment.busRidePrediction)) return fallback;

    const times = new Map<string, NonNullable<RouteStep["matchedTimeline"]>>();
    const firstInterval = firstTransitBoardingInterval(route);
    let cursor = start;
    for (const [index, step] of timedMovements.entries()) {
        const segment = segments[index];
        if (segment.sequence !== index || times.has(step.id) || segment.kind !== step.type) return fallback;
        let from = cursor;
        const transferWaitSeconds = transitTransferWaitSeconds(segments, index);
        let startsWithStationArrivalPrediction = false;
        let startsWithReportedStationArrival = false;
        let endsWithReportedStationArrival = false;
        if (segment.kind === "WALK") {
            const seconds = segment.walkingTiming?.movementSeconds ?? segment.durationSeconds ?? segment.durationMinutes * 60;
            if (!Number.isSafeInteger(seconds) || seconds < 0) return fallback;
            cursor += seconds * 1000;
        } else if (segment.kind === "BUS") {
            const bus = segment.busRidePrediction;
            if (!bus || !sameLine(segment.lineName, step.lineName) || !sameStop(step.title, segment.fromName) ||
                !sameStop(savedAlightingName(step, info.provider), segment.toName)) return fallback;
            from = Date.parse(bus.boardingAt);
            const alight = Date.parse(bus.alightingAt);
            if (!Number.isFinite(from) || !Number.isFinite(alight) || from < cursor || alight <= from) return fallback;
            if (bus.reportedAlightingAt != null) {
                if (bus.alightingObservationSourceUpdatedAt != null ||
                    Date.parse(bus.reportedAlightingAt) !== alight || alight > nowMs) return fallback;
                endsWithReportedStationArrival = true;
            }
            startsWithStationArrivalPrediction = !endsWithReportedStationArrival && bus.alightingObservationSourceUpdatedAt == null;
            cursor = alight;
        } else {
            const timing = segment.rideTiming;
            const lastStop = savedAlightingName(step, info.provider);
            if (!timing || segment.kind !== "SUBWAY" || !sameLine(segment.lineName, step.lineName) ||
                !sameStop(step.title, segment.fromName) || !sameStop(lastStop, segment.toName) ||
                !matchesRideDirection(step, segment, info.provider) ||
                !selectedSubwayTrainNumber(segment)) return fallback;
            from = Date.parse(timing.predictedBoardingAt);
            startsWithReportedStationArrival = hasReportedBoardingEvidence(segment);
            startsWithStationArrivalPrediction = !startsWithReportedStationArrival && isBoardingStationArrivalPrediction(timing);
            const alight = Date.parse(timing.predictedArrivalAt);
            if (!Number.isFinite(from) || !Number.isFinite(alight) || from < cursor || alight <= from) return fallback;
            if (timing.reportedAlightingAt != null) {
                if (timing.basis !== "PLANNED_RIDE_BASELINE" || timing.observationSourceUpdatedAt != null ||
                    Date.parse(timing.reportedAlightingAt) !== alight || alight > nowMs) return fallback;
                endsWithReportedStationArrival = true;
            }
            cursor = alight;
        }
        if (cursor > end) return fallback;
        times.set(step.id, {
            startAt: new Date(from).toISOString(), endAt: new Date(cursor).toISOString(),
            movementSeconds: (cursor - from) / 1000,
            ...(basis === "PLANNED" && isTimetableRide(segment, status.timeZone) ? { timetableRide: true } : {}),
            ...(firstInterval?.sequence === index && firstInterval.seconds > 0
                ? { firstBoardingIntervalSeconds: firstInterval.seconds } : {}),
            ...(transferWaitSeconds !== undefined && transferWaitSeconds > 0 ? { transferWaitSeconds } : {}),
            ...(startsWithStationArrivalPrediction ? { startsWithStationArrivalPrediction: true } : {}),
            ...(startsWithReportedStationArrival ? { startsWithReportedStationArrival: true } : {}),
            ...(endsWithReportedStationArrival ? { endsWithReportedStationArrival: true } : {}),
            ...(basis ? { provisionalPlan: true } : {}),
        });
    }
    if (cursor !== end) return fallback;

    return {
        ...fallback, departureTime: route.departureAt,
        ...(!pendingTransfer ? { arrivalTime: route.arrivalAt, totalDurationMinutes: route.totalMinutes,
            totalDurationSeconds: (end - start) / 1000 } : {}),
        steps: steps.map(step => {
            const matchedTimeline = times.get(step.id);
            if (!matchedTimeline) return step;
            const durationMinutes = Math.ceil(matchedTimeline.movementSeconds / 60);
            const alightingName = step.type === "SUBWAY" ? savedAlightingName(step, info.provider) : step.alightingName;
            // Old leg descriptions can contain the saved duration (e.g. 48분).
            // The corrected rail must not carry that number beside its new clocks.
            const description = step.type === "WALK" ? undefined
                : [alightingName && `${alightingName}까지`,
                    step.stationCount && `${step.stationCount}정거장`, rideMovementDurationLabel(durationMinutes, matchedTimeline.movementSeconds)].filter(Boolean).join(" · ");
            return { ...step, alightingName, matchedTimeline, durationMinutes, durationSeconds: matchedTimeline.movementSeconds, description };
        }),
        matchedTimeline: true,
        ...(basis ? { matchedTimelineBasis: basis } : {}),
    };
}
