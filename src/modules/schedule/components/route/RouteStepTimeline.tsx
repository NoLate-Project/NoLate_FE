import { isIntercityRideKind, isTransitRideKind, transitModeLabel } from "../../../map/transitModes";
import { ROUTE_START_ICON_COLOR, ROUTE_WALK_ICON_COLOR } from "../../../map/routeMarkerPresentation";
import styles from "./RouteStepTimeline.styles";
import RouteArrivalBoard, { ARRIVAL_DETAIL_LIMIT } from "./RouteArrivalBoard";
import { RouteBusBoardingContext } from './RouteBusBoardingContext';
import { DottedWalkingRail } from './DottedWalkingRail';
import { routeColorForWhiteIcon, routeColorInk } from '../../routeColorContrast';
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    Platform,
    Pressable,
    Text,
    UIManager,
    View,
    useWindowDimensions,
} from "react-native";
import Reanimated, { Easing, FadeIn, Keyframe, ReduceMotion } from "react-native-reanimated";
import LoadingIndicator from "../../../../ui/LoadingIndicator";

import {
    getBusArrivals,
    getSubwayArrivals,
    type TransitArrivalInfo,
} from "../../../../api/transitArrivals";
import { useTheme } from "../../../theme/ThemeContext";
import { useSystemReduceMotion } from "../../../performance/useSystemReduceMotion";
import {
    getRouteStepDirectionHint,
    getRouteStepColor,
    firstBoardingIntervalLabel,
    formatRouteDurationSeconds,
    formatRouteDuration,
    rideMovementDurationLabel,
    isOdsayTimetableRouteInfo,
    roundRouteArrivalMinute,
    normalizeStopName,
    type RouteStep,
} from "../../routeInfo";
import {
    buildArrivalLookupKey,
    getBoardingPositionLabel,
    buildRideDescription,
    buildStepTitle,
    configureRouteStepDisclosureAnimation,
    DisclosureChevron,
    formatArrivalClock,
    navigationRidePlan,
    getArrivalClockText,
    getArrivalDirectionText,
    getArrivalDetailsText,
    getArrivalRequest,
    getArrivalUpdatedAt,
    getArrivalWaitText,
    getPointLabel,
    getNextStationArrivalChange,
    getStationArrivalOrder,
    getTransferWalkDestination,
    isDisplayableStationArrival,
    Ionicons,
    buildStepDescription,
    StepIconGlyph,
    stripStopAction,
    type ArrivalRequest,
    type RouteStepTimelineProps as Props,
} from "./RouteStepTimeline.helpers";
import {
    getTransitArrivalAttributeLabels,
    getTransitArrivalInlineMessage,
    getTransitArrivalPresentation,
    getTransitArrivalStatusLabel,
    type TransitArrivalLoadState,
} from "./transitArrivalPresentation";

type ArrivalLookup = { step: RouteStep; request: ArrivalRequest };

async function loadArrivals(requests: ArrivalLookup[]) {
    return Promise.all(requests.map(async ({ step, request }) => {
        try {
            const arrivals = request.kind === "BUS"
                ? await getBusArrivals({
                    arsId: request.arsId,
                    cityCode: request.cityCode,
                    cityCodeNamespace: request.cityCodeNamespace,
                    providerCode: request.providerCode,
                    nodeId: request.nodeId,
                    stationName: request.stationName,
                    routeName: request.routeName,
                    limit: ARRIVAL_DETAIL_LIMIT,
                })
                : await getSubwayArrivals({
                    stationName: request.stationName,
                    lineName: request.lineName,
                    directionName: request.directionName,
                    directionCode: request.directionCode,
                    limit: ARRIVAL_DETAIL_LIMIT,
                });
            return [
                step.id,
                arrivals,
                arrivals.length > 0 ? "ready" : "empty",
                getArrivalUpdatedAt(arrivals, new Date().toISOString()),
            ] as const;
        } catch {
            return [step.id, [] as TransitArrivalInfo[], "error", undefined] as const;
        }
    }));
}

export default function RouteStepTimeline({
    routeInfo,
    selectedStepId,
    selectedPassStop,
    onStepPress,
    onRevealFirstStop,
    selectedStopRowRef,
    canShowPassStopOnMap,
    onPassStopPress,
    canShowAlightingOnMap,
    onAlightingPress,
    preserveStopDisclosureOnLegFocus = false,
    showLegFocus = false,
    allowEndpointPress = false,
    forceDark,
    primaryTextColor,
    secondaryTextColor,
    initialExpandedStepId,
    compact = false,
    inlineStationRail = false,
    locationOnly = false,
    hidePlanningClocks = false,
    routePreview,
    busBoardingScroll,
    realtimeArrivalsEnabled = true,
    realtimeArrivalsActive = true,
    firstArrivalStepIndex = 0,
    showEstimatedClockHeading = false,
    currentGuidance,
    currentGuidanceRowRef,
    stepDisplayNames,
}: Props) {
    const { fontScale } = useWindowDimensions();
    const stackTimelineText = compact && fontScale > 1.35;
    const tightInlineRail = compact && inlineStationRail && !stackTimelineText;
    const previewTimeline = tightInlineRail && routePreview !== undefined;
    const spacedTimeline = tightInlineRail && (locationOnly || previewTimeline);
    const reduceMotion = useSystemReduceMotion();
    const { colors, mode } = useTheme();
    const isDark = forceDark ?? mode === "dark";
    const primaryColor = primaryTextColor ?? colors.textPrimary;
    const secondaryColor = secondaryTextColor ?? colors.textSecondary;
    const neutralRailColor = isDark ? "#3A404A" : "#D1D5DB";
    const walkingRailColor = tightInlineRail ? (isDark ? "#778598" : "#8493A7") : neutralRailColor;
    const [expandedStepIds, setExpandedStepIds] = useState<Set<string>>(() => (
        initialExpandedStepId ? new Set([initialExpandedStepId]) : new Set()
    ));
    const requestedStopReveal = useRef<string | null>(null);
    const firstStopRow = useRef<View | null>(null);
    const boardingRows = useRef(new Map<string, View>());
    const [expandedArrivalKey, setExpandedArrivalKey] = useState<string>();
    const [arrivalByStepId, setArrivalByStepId] = useState<Record<string, TransitArrivalInfo[]>>({});
    const [arrivalStateByStepId, setArrivalStateByStepId] = useState<Record<string, TransitArrivalLoadState>>({});
    const [arrivalUpdatedAtByStepId, setArrivalUpdatedAtByStepId] = useState<Record<string, string>>({});
    const [, updateArrivalClock] = useState(0);
    const arrivalSteps = useMemo(() => routeInfo.steps.slice(firstArrivalStepIndex), [routeInfo.steps, firstArrivalStepIndex]);
    const arrivalLookupKey = useMemo(() => buildArrivalLookupKey(arrivalSteps), [arrivalSteps]);
    const arrivalCacheKey = useRef<string | undefined>(undefined);
    const pendingArrivals = useRef(new Map<string, ReturnType<typeof loadArrivals>>());
    const pendingTransferTimeline = routeInfo.matchedTimelineBasis === "PENDING_TRANSFER";
    const arrivalLookupEnabled = realtimeArrivalsEnabled && !pendingTransferTimeline;
    const canShowCachedArrivals = compact && arrivalLookupEnabled && arrivalCacheKey.current === arrivalLookupKey;
    const arrivalNow = Date.now();
    const nextArrivalChange = canShowCachedArrivals && realtimeArrivalsActive
        ? Math.min(...Object.values(arrivalByStepId).flat()
            .map(arrival => getNextStationArrivalChange(arrival, arrivalNow)))
        : Infinity;
    useEffect(() => {
        if (!Number.isFinite(nextArrivalChange)) return;
        const timer = setTimeout(() => updateArrivalClock(tick => tick + 1), Math.max(1, nextArrivalChange - Date.now()));
        return () => clearTimeout(timer);
    }, [nextArrivalChange]);
    let runningOffsetSeconds = 0;
    let offsetKnown = true;
    const stepOffsets = routeInfo.steps.map((step) => {
        const start = offsetKnown ? runningOffsetSeconds : undefined;
        if (
            typeof step.durationSeconds === "number"
            && Number.isFinite(step.durationSeconds)
            && step.durationSeconds >= 0
        ) {
            runningOffsetSeconds += step.durationSeconds;
        } else if (typeof step.durationMinutes === "number" && Number.isFinite(step.durationMinutes) && step.durationMinutes >= 0) {
            runningOffsetSeconds += step.durationMinutes * 60;
        } else if (step.type !== "ORIGIN" && step.type !== "DESTINATION") {
            offsetKnown = false;
        }
        return { start, end: offsetKnown ? runningOffsetSeconds : undefined };
    });
    const hasDrivingSteps = routeInfo.steps.some(step => step.type === "DRIVE");
    const hasOnlyEndpoints = routeInfo.steps.every(step => step.type === "ORIGIN" || step.type === "DESTINATION");
    const usesOdsayTimetable = routeInfo.provider === "odsay" && routeInfo.timeBasis === "provider_schedule" &&
        routeInfo.providerTimeBasis === "timetable";
    const hasExactTimeline = routeInfo.matchedTimeline || usesOdsayTimetable;
    const scheduleSourceLabel = routeInfo.matchedTimelineBasis === "TIMETABLE" ? "실시간 미확인 시간표"
        : pendingTransferTimeline || routeInfo.matchedTimelineBasis === "UNVERIFIED_PLAN" ? "계획 경로 시각"
        : routeInfo.matchedTimelineBasis === "PLANNED" ? "계획 경로의 잠정 시각" : routeInfo.matchedTimeline ? "현재 보정 여정" : routeInfo.intercityJourney ? (routeInfo.intercityJourney.service.timingBasis === "TICKET" ? "입력한 운행 시각 · 앞뒤 이동 예상" : "운행 시간표 · 앞뒤 이동 예상") : routeInfo.timeBasis === "provider_schedule"
        ? "운행 시간표"
        : "경로 예상 시각";
    const showsPlanningClocks = !locationOnly && !hidePlanningClocks;
    const hasEstimatedClocks = compact && showsPlanningClocks &&
        routeInfo.timeBasis === "estimated" && !routeInfo.matchedTimeline && !routeInfo.intercityJourney &&
        routeInfo.steps.length > 0 && Boolean(formatArrivalClock(routeInfo.departureTime, 0));
    const labelsEstimatedClocks = hasEstimatedClocks && showEstimatedClockHeading;
    const arrivalRequests = useMemo(() => arrivalSteps
        .map((step) => ({ step, request: getArrivalRequest(step) }))
        .filter((item): item is ArrivalLookup => !!item.request),
    [arrivalSteps]);
    const latestArrivalRequests = useRef(arrivalRequests);
    useEffect(() => {
        latestArrivalRequests.current = arrivalRequests;
    }, [arrivalRequests]);
    const firstArrivalRequest = arrivalRequests[0];
    const sharedArrivalState = firstArrivalRequest && arrivalStateByStepId[firstArrivalRequest.step.id];
    const showSharedArrivalNotice = labelsEstimatedClocks && canShowCachedArrivals &&
        (sharedArrivalState === "error" || sharedArrivalState === "empty") &&
        arrivalRequests.length > 1 && arrivalRequests.every(({ step }) => (
            arrivalStateByStepId[step.id] === sharedArrivalState &&
            !arrivalByStepId[step.id]?.length
        ));
    const estimatedClockHeading = showSharedArrivalNotice
        ? sharedArrivalState === "error" ? "구간별 예상 시각 · 실시간 도착 조회 실패" : "구간별 예상 시각 · 실시간 도착 정보 없음"
        : "구간별 예상 시각";

    useEffect(() => {
        if (!initialExpandedStepId) return;
        setExpandedStepIds((prev) => {
            if (prev.has(initialExpandedStepId)) return prev;
            const next = new Set(prev);
            next.add(initialExpandedStepId);
            return next;
        });
    }, [initialExpandedStepId]);

    useEffect(() => {
        if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
            UIManager.setLayoutAnimationEnabledExperimental(true);
        }
    }, []);

    const stepToDisclose = preserveStopDisclosureOnLegFocus ? selectedPassStop?.stepId : selectedStepId;
    useEffect(() => {
        if (!stepToDisclose) return;
        const selectedStep = routeInfo.steps.find((step) => step.id === stepToDisclose);
        if (!selectedStep || !Array.isArray(selectedStep.passStops) || selectedStep.passStops.length === 0) return;
        setExpandedStepIds((prev) => {
            if (prev.has(stepToDisclose)) return prev;
            const next = new Set(prev);
            next.add(stepToDisclose);
            return next;
        });
    }, [routeInfo.steps, stepToDisclose]);

    useEffect(() => {
        const requests = latestArrivalRequests.current;
        const canLoadArrivals = compact && arrivalLookupEnabled && requests.length > 0;
        const nextCacheKey = canLoadArrivals ? arrivalLookupKey : undefined;
        if (arrivalCacheKey.current !== nextCacheKey) {
            arrivalCacheKey.current = nextCacheKey;
            setArrivalByStepId({});
            setArrivalStateByStepId({});
            setArrivalUpdatedAtByStepId({});
        }
        if (!canLoadArrivals || !realtimeArrivalsActive) return;

        const pending = pendingArrivals.current;
        let cancelled = false;
        let refreshing = false;
        const refreshArrivals = async () => {
            if (refreshing) return;
            refreshing = true;
            setArrivalStateByStepId((prev) => {
                const next = { ...prev };
                requests.forEach(({ step }) => {
                    if (!next[step.id]) next[step.id] = "loading";
                });
                return next;
            });
            const response = pending.get(arrivalLookupKey) ?? loadArrivals(requests);
            pending.set(arrivalLookupKey, response);
            const entries = await response;
            if (pending.get(arrivalLookupKey) === response) pending.delete(arrivalLookupKey);

            refreshing = false;
            if (cancelled) return;
            setArrivalByStepId((prev) => {
                const next = { ...prev };
                entries.forEach(([stepId, arrivals, state]) => {
                    // 갱신 오류에서는 마지막 정상값을 유지하고 상태만 지연으로 바꾼다.
                    if (state !== "error") next[stepId] = arrivals;
                });
                return next;
            });
            const nextStates: Record<string, TransitArrivalLoadState> = {};
            const nextUpdatedAt: Record<string, string> = {};
            entries.forEach(([stepId, , state, updatedAt]) => {
                nextStates[stepId] = state;
                if (updatedAt) nextUpdatedAt[stepId] = updatedAt;
            });
            setArrivalStateByStepId(nextStates);
            setArrivalUpdatedAtByStepId((prev) => {
                const next = { ...prev, ...nextUpdatedAt };
                entries.forEach(([stepId, , state]) => {
                    if (state === "empty") delete next[stepId];
                });
                return next;
            });
        };

        refreshArrivals();
        const timer = setInterval(refreshArrivals, 45 * 1000);
        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, [arrivalLookupKey, compact, realtimeArrivalsActive, arrivalLookupEnabled]);

    const toggleStepDisclosure = (step: RouteStep, inlineStops = false) => {
        const opening = !expandedStepIds.has(step.id);
        requestedStopReveal.current = opening && onRevealFirstStop ? step.id : null;
        if (!reduceMotion) configureRouteStepDisclosureAnimation(opening, inlineStops);
        setExpandedStepIds((prev) => {
            const next = new Set(prev);
            if (next.has(step.id)) next.delete(step.id);
            else next.add(step.id);
            return next;
        });
    };

    let previousAlightingClock: string | undefined;
    return (
        <View key={fontScale} style={styles.root}>
            {labelsEstimatedClocks && (
                <Text
                    accessibilityRole="header"
                    lineBreakStrategyIOS="hangul-word"
                    style={[styles.estimatedClockHeading, { color: secondaryColor }]}
                >
                    {estimatedClockHeading}
                </Text>
            )}
            {routeInfo.steps.flatMap((step, index) =>
                // Keep original indices so legacy saved boarding and arrival clocks stay fixed.
                step.journeyPhase === "BUFFER" || (
                    step.type === "DRIVE" && step.title === "도착" && !step.durationSeconds && !step.durationMinutes
                    && !step.distanceMeters && routeInfo.steps[index + 1]?.type === "DESTINATION"
                ) ? [] : [{ step, index }],
            ).map(({ step, index }, visibleIndex, visibleSteps) => {
                const isLast = index === routeInfo.steps.length - 1;
                const previousStep = visibleSteps[visibleIndex - 1]?.step;
                const nextStep = visibleSteps[visibleIndex + 1]?.step;
                const spacedWalkRow = tightInlineRail && (
                    (step.type === "ORIGIN" && nextStep?.type === "WALK") ||
                    step.type === "WALK" || step.type === "TRANSFER"
                );
                const alightingSurface = isDark ? "#181D25" : "#F6F8FA";
                const walkExit = step.type === "WALK" && previousStep?.type === "SUBWAY" &&
                    !((locationOnly || previewTimeline) && previousStep.alightingName) ? previousStep.alightingExit : undefined;
                const walkEntrance = step.type === "WALK" && nextStep?.type === "SUBWAY" ? nextStep.boardingExit : undefined;
                const walkExitLabel = walkExit && `${walkExit}에서`;
                const walkEntranceLabel = walkEntrance && `${walkEntrance}로 진입`;
                const boardingEntrance = step.type === "SUBWAY" && previousStep?.type === "WALK" ? undefined : step.boardingExit;
                const alightingExit = step.type === "SUBWAY" &&
                    (nextStep?.type !== "WALK" || ((locationOnly || previewTimeline) && step.alightingName)) ? step.alightingExit : undefined;
                const alightingExitLabel = alightingExit && (locationOnly || previewTimeline ? `${alightingExit}로 나가기` : alightingExit);
                const stepColor = getRouteStepColor(step);
                const selected = selectedStepId === step.id;
                const current = currentGuidance?.stepId === step.id && !['ORIGIN', 'DESTINATION'].includes(step.type);
                const isEndpointStep = step.type === "ORIGIN" || step.type === "DESTINATION";
                const stepPressEnabled = !!onStepPress && (allowEndpointPress || !isEndpointStep);
                const hasBadge = isTransitRideKind(step.type);
                const pointLabel = getPointLabel(step.type);
                const expandable = hasBadge && Array.isArray(step.passStops) && step.passStops.length > 0;
                const inlineStops = inlineStationRail && compact && expandable && (step.type === "SUBWAY" || step.type === "BUS");
                const expanded = expandedStepIds.has(step.id);
                const intercityRide = isIntercityRideKind(step.type);
                const modeLabel = transitModeLabel(step.type);
                const intercityLine = intercityRide
                    ? (step.lineName ?? step.badgeText)?.trim().replace(`${modeLabel} · `, "")
                    : undefined;
                const matched = routeInfo.matchedTimeline ? step.matchedTimeline : undefined;
                const rideDuration = rideMovementDurationLabel(step.durationMinutes, matched?.movementSeconds);
                const rideDescription = hasBadge ? [
                    intercityLine !== modeLabel && intercityLine !== stripStopAction(step.title) && intercityLine,
                    buildRideDescription(step),
                ].filter(Boolean).join(" · ") || undefined : undefined;
                const stopSummaryParts = [
                    typeof step.stationCount === "number" && `${step.stationCount}${step.type === "BUS" ? "개 정류장" : "정거장"}`,
                    !locationOnly && rideDuration,
                ].filter(Boolean);
                const lastStopName = step.passStops?.at(-1)?.name;
                const alightingStop = compact && inlineStationRail && hasBadge && step.alightingName
                    ? normalizeStopName(step.alightingName)
                    : inlineStops && lastStopName && rideDescription?.split(" · ").includes(`${lastStopName}까지`)
                        ? lastStopName : undefined;
                const alightingName = alightingStop && (stripStopAction(alightingStop) || undefined);
                const isAlightingHint = (part: string) => alightingName && part.endsWith("까지")
                    && stripStopAction(part.slice(0, -2)) === alightingName;
                const boardingDescription = inlineStops || alightingStop
                    ? rideDescription?.split(" · ").filter(part =>
                        !isAlightingHint(part) &&
                        (!inlineStops || (part !== rideDuration && !/^\d+(?:개\s*)?\s*(?:정거장|정류장|분)$/u.test(part))),
                    ).join(" · ")
                    : rideDescription;
                const displayedBoardingDescription = compact && intercityRide && alightingName
                    ? [...new Set(boardingDescription?.split(" · ").filter(part => !/^시간표\s/u.test(part))
                        .map(part => part === `${step.durationMinutes}분` ? formatRouteDuration(step.durationMinutes) : part))].join(" · ")
                    : boardingDescription;
                const directionHint = hasBadge ? getRouteStepDirectionHint(step, rideDescription) : undefined;
                const rideDirectionLabel = directionHint && !isAlightingHint(directionHint) && !boardingDescription?.split(" · ").includes(directionHint)
                    ? directionHint : undefined;
                const boardingPosition = hasBadge ? getBoardingPositionLabel(step) : undefined;
                const waitsForConnection = pendingTransferTimeline && step.type === "BUS";
                const arrivalDetailKey = `${routeInfo.id}:${arrivalLookupKey}:${step.id}`;
                const arrivalRequest = arrivalLookupEnabled && hasBadge && index >= firstArrivalStepIndex
                    ? getArrivalRequest(step)
                    : undefined;
                const arrivals = arrivalRequest && canShowCachedArrivals ? arrivalByStepId[step.id] ?? [] : [];
                const realtimeArrivals = arrivals
                    .filter(arrival => arrival.realtime !== false && isDisplayableStationArrival(arrival, arrivalNow))
                    .sort((a, b) => getStationArrivalOrder(a, arrivalNow) - getStationArrivalOrder(b, arrivalNow));
                const allArrivalsPassed = arrivals.length > 0 && realtimeArrivals.length === 0;
                const arrivalState = arrivalRequest && canShowCachedArrivals ? arrivalStateByStepId[step.id] : undefined;
                const arrivalUpdatedAt = arrivalRequest && canShowCachedArrivals ? arrivalUpdatedAtByStepId[step.id] : undefined;
                const arrivalPresentation = getTransitArrivalPresentation({
                    hasRequest: !!arrivalRequest,
                    loadState: arrivalState,
                    arrivalCount: realtimeArrivals.length,
                    allEstimatesPassed: allArrivalsPassed,
                    updatedAt: arrivalUpdatedAt,
                    nowMs: arrivalNow,
                });
                const stepStartOffsetSeconds = stepOffsets[index].start;
                const scheduledArrivalClock = step.type === "DESTINATION" && !routeInfo.matchedTimeline && isOdsayTimetableRouteInfo(routeInfo)
                    ? roundRouteArrivalMinute(routeInfo.arrivalTime)?.toISOString() : routeInfo.arrivalTime;
                const exactClock = step.type === "ORIGIN" ? routeInfo.departureTime
                    : step.type === "DESTINATION" ? scheduledArrivalClock
                    : routeInfo.matchedTimeline ? step.matchedTimeline?.startAt : step.scheduledRide?.boardingAt;
                const useRouteArrival = step.type === "DESTINATION" && (hasDrivingSteps || hasOnlyEndpoints);
                const timelineClockText = !compact || !showsPlanningClocks ? undefined : hasExactTimeline || useRouteArrival
                    ? exactClock ? formatArrivalClock(exactClock, 0) : undefined
                    : stepStartOffsetSeconds === undefined ? undefined
                        : formatArrivalClock(routeInfo.departureTime, stepStartOffsetSeconds / 60);
                const endOffset = stepOffsets[index].end;
                const exactAlighting = routeInfo.matchedTimeline ? step.matchedTimeline?.endAt : step.scheduledRide?.arrivalAt;
                const transferWaitSeconds = matched?.transferWaitSeconds;
                const boardingIntervalLabel = !locationOnly && (firstBoardingIntervalLabel(matched?.firstBoardingIntervalSeconds,
                    matched?.startsWithStationArrivalPrediction, step.type === "BUS" ? "BUS" : "SUBWAY") ?? (typeof transferWaitSeconds === "number" &&
                    transferWaitSeconds > 0 && Number.isFinite(transferWaitSeconds)
                    ? `환승 대기 예상 ${formatRouteDurationSeconds(transferWaitSeconds)}` : undefined));
                const alightingClock = !alightingName || !showsPlanningClocks ? undefined : hasExactTimeline
                    ? exactAlighting && formatArrivalClock(exactAlighting, 0)
                    : endOffset === undefined ? undefined : formatArrivalClock(routeInfo.departureTime, endOffset / 60);
                const reportedAlighting = matched?.endsWithReportedStationArrival === true;
                const reportedAlightingLabel = step.type === "BUS" ? "하차 정류장 도착 보고" : "하차역 도착 보고";
                const alightingTitle = `${alightingName} ${reportedAlighting ? reportedAlightingLabel : "하차"}`;
                const hasAlightingMapAction = !!onAlightingPress && canShowAlightingOnMap?.(step.id) === true;
                const AlightingRow = hasAlightingMapAction ? Pressable : View;
                const estimatedAlightingLabel = step.type === "BUS" && matched ? "하차 정류장 도착 예측" : "예상 하차";
                const alightingClockLabel = hasExactTimeline && alightingClock
                    ? `${alightingClock} ${reportedAlighting ? reportedAlightingLabel : estimatedAlightingLabel}` : undefined;
                const repeatsAlightingClock = (step.type === "WALK" || step.type === "TRANSFER") && previousAlightingClock !== undefined &&
                    timelineClockText === previousAlightingClock;
                previousAlightingClock = alightingClock;
                const usesScheduledClock = compact && !!timelineClockText
                    && !arrivalPresentation.showArrivalCard && !arrivalPresentation.showLoadingIcon;
                const usesPlainEstimate = inlineStationRail && compact && !routeInfo.matchedTimeline && !routeInfo.intercityJourney
                    && routeInfo.timeBasis === "estimated" && usesScheduledClock
                    && !["error", "empty"].includes(arrivalState ?? "");
                const arrivalInlineMessage = waitsForConnection || usesPlainEstimate || index < firstArrivalStepIndex ? undefined : usesScheduledClock
                    ? labelsEstimatedClocks
                        ? (arrivalRequest && !showSharedArrivalNotice ? arrivalPresentation.inlineMessage : undefined)
                        : arrivalRequest && (allArrivalsPassed || arrivalState === "error" || arrivalState === "empty")
                        ? [scheduleSourceLabel, arrivalPresentation.inlineMessage].filter(Boolean).join(" · ")
                        : scheduleSourceLabel
                    : (locationOnly ? navigationRidePlan(routeInfo, step) : undefined)
                        ?? getTransitArrivalInlineMessage(arrivalPresentation, timelineClockText, scheduleSourceLabel);
                const arrivalStatusLabel = getTransitArrivalStatusLabel(arrivalPresentation, timelineClockText);
                const arrivalUpdatedClock = arrivalUpdatedAt ? formatArrivalClock(arrivalUpdatedAt, 0) : undefined;
                const arrivalWaitColor = (label: string) => arrivalPresentation.statusLabel === "갱신 지연"
                    ? secondaryColor
                    : label === "곧 도착" || label === "도착" ? (isDark ? "#FF8C86" : "#B42318") : primaryColor;
                const prioritizeStops = expanded && !inlineStops && stackTimelineText && Boolean(onRevealFirstStop);
                const transferDestination = compact ? getTransferWalkDestination(routeInfo.steps, index) : undefined;
                const walkingTransfer = compact &&
                    (Boolean(transferDestination) || step.type === "TRANSFER");
                const alightingIntoWalk = !!alightingName && (
                    !!getTransferWalkDestination(routeInfo.steps, index + 1) ||
                    (tightInlineRail && (nextStep?.type === "WALK" || nextStep?.type === "TRANSFER"))
                );
                const stepTitle = buildStepTitle(step, transferDestination ? "환승 도보" : undefined, !locationOnly);
                const lineBadgeText = intercityRide ? modeLabel : step.badgeText ?? step.lineName ?? modeLabel;
                const showsLineBadge = hasBadge && (!compact || stepTitle !== lineBadgeText);
                const fullStepName = stepDisplayNames?.[step.id];
                const bareLineName = step.type === "SUBWAY" ? fullStepName?.replace(/^수도권\s*/u, "") : fullStepName;
                const repeatsLineName = hasBadge && bareLineName?.replace(/\s+/gu, "") === lineBadgeText.replace(/\s+/gu, "");
                const showsFullStepName = !!fullStepName && (fontScale > 1.35 || !repeatsLineName);
                const stepDescription = transferDestination ?? buildStepDescription(step, stepTitle, !locationOnly);
                const firstStopIsBoarding = prioritizeStops && step.passStops?.[0]?.name.trim() === stepTitle.trim();
                const combineClockAndLine = stackTimelineText && showsLineBadge && !!timelineClockText;
                const hidesPlannedOriginClock = previewTimeline && step.type === "ORIGIN" &&
                    (routePreview?.showActualDeparture || timelineClockText === routePreview?.summaryDepartureClock);
                const shouldShowTimelineClock = !!timelineClockText && !repeatsAlightingClock && !hidesPlannedOriginClock && (
                    step.type !== "WALK" ||
                    (index > 1 && !isLast)
                );
                const vehicle = step.type === "BUS" ? "버스" : "열차";
                const stationArrivalLabel = shouldShowTimelineClock && routeInfo.matchedTimeline
                    ? step.matchedTimeline?.startsWithReportedStationArrival ? "열차 도착 관측"
                        : step.matchedTimeline?.startsWithStationArrivalPrediction ? `${vehicle} 도착 예측`
                        : step.matchedTimeline?.provisionalPlan && step.type === "SUBWAY" ? "승차 계획" : undefined
                    : undefined;
                const clockAccessibilityLabel = shouldShowTimelineClock
                    ? stationArrivalLabel ? `${timelineClockText} ${stationArrivalLabel}`
                        : hasEstimatedClocks ? `예상 ${timelineClockText}` : timelineClockText
                    : undefined;
                const isWalkStep = step.type === "WALK";
                const dottedRail = walkingTransfer || (tightInlineRail && (
                    isWalkStep || (step.type === "ORIGIN" && nextStep?.type === "WALK")
                ));
                const routeIconFill = isWalkStep ? ROUTE_WALK_ICON_COLOR
                    : step.type === "ORIGIN" ? ROUTE_START_ICON_COLOR : undefined;
                const isPointStep = step.type === "ORIGIN" || step.type === "DESTINATION";
                const isTransitStep = isTransitRideKind(step.type);
                const isColoredMovementStep = isTransitStep || step.type === "DRIVE" || step.type === "BIKE";
                const transitBadgeColor = compact && isTransitStep ? routeColorForWhiteIcon(stepColor) : stepColor;
                const iconBackgroundColor = routeIconFill ?? (compact
                    ? (isColoredMovementStep ? transitBadgeColor : isDark ? "#1C2028" : "#F8FAFC")
                    : (isDark ? "#15181E" : "#F8FAFC"));
                const iconBorderColor = routeIconFill ?? (isPointStep
                    ? (isDark ? "rgba(255,255,255,0.18)" : "#E5E7EB")
                    : transitBadgeColor);
                const iconColor = routeIconFill ? "#FFFFFF" : isPointStep
                    ? stepColor
                    : compact && isTransitStep
                        ? "#FFFFFF"
                    : compact && isColoredMovementStep
                        ? routeColorInk(transitBadgeColor)
                        : isDark
                        ? "#F5F7FA"
                        : isTransitStep
                            ? stepColor
                            : "#374151";
                const clockBadge = shouldShowTimelineClock ? (
                    <View style={[
                        styles.timelineClockBadge,
                        tightInlineRail && styles.timelineClockBadgeTight,
                        stackTimelineText && styles.timelineClockBadgeExpanded,
                        combineClockAndLine && styles.timelineClockBadgeInline,
                        { backgroundColor: isDark ? "#22252C" : "#F8FAFC", borderColor: isDark ? "rgba(255,255,255,0.16)" : "#D1D5DB" },
                        previewTimeline && [styles.timelineClockBesideTitle, { backgroundColor: isDark ? "#2B3748" : "#E8EEF5" }],
                    ]}>
                        <Text
                            numberOfLines={1}
                            maxFontSizeMultiplier={stackTimelineText ? undefined : 1.3}
                            style={[styles.timelineClockText, tightInlineRail && styles.badgeTextInlineCompact, { color: isDark ? "#D7D7DA" : "#374151" }]}
                        >
                            {timelineClockText}
                        </Text>
                    </View>
                ) : null;
                const lineBadge = showsLineBadge ? (
                    <View style={[styles.badge, compact && styles.badgeCompact, tightInlineRail && styles.badgeInlineCompact, intercityRide && styles.badgeIntercity, stackTimelineText && styles.badgeExpanded, { backgroundColor: transitBadgeColor }]}>
                        <Text numberOfLines={stackTimelineText ? undefined : 1} maxFontSizeMultiplier={1.5} style={[styles.badgeText, compact && styles.badgeTextCompact, tightInlineRail && styles.badgeTextInlineCompact, { color: routeColorInk(transitBadgeColor) }]}>
                            {lineBadgeText}
                        </Text>
                    </View>
                ) : null;
                const disclosureLabel = `${stepDisplayNames?.[step.id] ?? step.badgeText ?? step.lineName ?? transitModeLabel(step.type)} 경유지 ${expanded ? "접기" : "보기"}`;
                const stops = step.passStops ?? [];
                const isStopSelected = (stopIndex: number) =>
                    selectedPassStop?.stepId === step.id && selectedPassStop.stopIndex === stopIndex;
                const canMapStop = (stopIndex: number) =>
                    Boolean(onPassStopPress && canShowPassStopOnMap?.(step.id, stopIndex));
                const repeatsEndpoint = (stop: typeof stops[number], stopIndex: number) =>
                    (stopIndex === 0 && normalizeStopName(stop.name) === normalizeStopName(stepTitle)) ||
                    (stopIndex === stops.length - 1 && stripStopAction(normalizeStopName(stop.name) ?? stop.name) === alightingName);
                const showsStop = (stop: typeof stops[number], stopIndex: number) => !inlineStops ||
                    canMapStop(stopIndex) || isStopSelected(stopIndex) || !repeatsEndpoint(stop, stopIndex);
                const firstVisibleStopIndex = (expanded || inlineStops) ? stops.findIndex(showsStop) : -1;
                const knownIntermediateStops = inlineStops && typeof step.stationCount !== "number"
                    ? stops.filter((stop, index) => !repeatsEndpoint(stop, index)).length : 0;
                const stopSummary = [
                    knownIntermediateStops > 0 && `${step.type === "BUS" ? "경유 정류장" : "경유역"} ${knownIntermediateStops}곳`,
                    ...stopSummaryParts,
                ].filter(Boolean).join(" · ") || "경유지";
                const StopList = inlineStops ? Reanimated.View : View;
                const stopList = expanded && firstVisibleStopIndex !== -1 && (
                    <StopList
                        entering={inlineStops && !reduceMotion ? inlineStopsEntrance : undefined}
                        style={inlineStops ? styles.inlineStopList : [styles.stopList, { borderColor: isDark ? "rgba(255,255,255,0.10)" : "#E5E7EB" }]}
                    >
                        {stops.map((stop, stopIndex) => {
                            if (!showsStop(stop, stopIndex)) return null;
                            const first = stopIndex === 0;
                            const last = stopIndex === stops.length - 1;
                            const firstVisible = stopIndex === firstVisibleStopIndex;
                            const stopSelected = isStopSelected(stopIndex);
                            const mapAction = canMapStop(stopIndex);
                            const StopRow = mapAction ? Pressable : View;
                            return (
                                <StopRow
                                    key={`${step.id}-${stop.name}-${stopIndex}`}
                                    ref={firstVisible && requestedStopReveal.current === step.id ? firstStopRow
                                        : stopSelected ? selectedStopRowRef : undefined}
                                    testID={stopSelected ? `route-step-selected-stop-${step.id}`
                                        : mapAction ? `route-step-map-stop-${step.id}-${stopIndex}`
                                        : firstVisible && onRevealFirstStop ? `route-step-first-stop-${step.id}` : undefined}
                                    accessible={mapAction || stopSelected || undefined}
                                    accessibilityRole={mapAction ? "button" : undefined}
                                    accessibilityHint={mapAction ? "지도에서 이 정류장을 표시합니다" : undefined}
                                    accessibilityLabel={mapAction || stopSelected ? stop.name : undefined}
                                    accessibilityState={mapAction || stopSelected ? { selected: stopSelected } : undefined}
                                    onPress={mapAction ? () => onPassStopPress?.(step.id, stopIndex) : undefined}
                                    collapsable={stopSelected || (firstVisible && requestedStopReveal.current === step.id) ? false : undefined}
                                    onLayout={firstVisible && requestedStopReveal.current === step.id ? () => {
                                        if (requestedStopReveal.current !== step.id || !firstStopRow.current) return;
                                        requestedStopReveal.current = null;
                                        onRevealFirstStop?.(firstStopRow.current, !reduceMotion, boardingRows.current.get(step.id));
                                    } : undefined}
                                    style={[styles.stopRow, inlineStops && styles.inlineStopRow, mapAction && styles.stopRowMapAction,
                                        inlineStops && spacedTimeline && styles.inlineStopRowGuidance]}
                                >
                                    {stopSelected && (
                                        <View
                                            pointerEvents="none"
                                            style={[styles.stopSelectionSurface, {
                                                backgroundColor: stepColor,
                                                opacity: isDark ? 0.22 : 0.12,
                                            }]}
                                        />
                                    )}
                                    <View pointerEvents="none" style={inlineStops
                                        ? [styles.inlineStopRail, tightInlineRail && styles.inlineStopRailTight]
                                        : styles.stopRail}>
                                        <View
                                            style={[
                                                styles.stopDot,
                                                {
                                                    borderColor: inlineStops || first || last || stopSelected ? stepColor : secondaryColor,
                                                    backgroundColor: first || last || stopSelected
                                                        ? stepColor : inlineStops ? (isDark ? "#181D25" : "#F6F8FA") : "transparent",
                                                },
                                                inlineStops && styles.inlineStopDot,
                                            ]}
                                        />
                                        {!inlineStops && stopIndex < step.passStops!.length - 1 && (
                                            <View style={[styles.stopLine, { backgroundColor: stepColor }]} />
                                        )}
                                    </View>
                                    <Text
                                        numberOfLines={stackTimelineText ? undefined : 1}
                                        lineBreakStrategyIOS="hangul-word"
                                        style={[
                                            styles.stopText,
                                            {
                                                color: first || last || stopSelected ? primaryColor : secondaryColor,
                                                fontWeight: first || last || stopSelected ? "900" : "700",
                                            },
                                        ]}
                                    >
                                        {stop.name}
                                    </Text>
                                    {mapAction && (
                                        <Reanimated.View
                                            key={stopSelected ? "selected-pin" : "pin"}
                                            pointerEvents="none"
                                            entering={stopSelected && !reduceMotion ? stopPinEntrance : undefined}
                                            style={[
                                                styles.stopMapIcon,
                                                stopSelected && { backgroundColor: transitBadgeColor },
                                            ]}
                                        >
                                            <Ionicons name="location-outline" size={16} color={stopSelected ? "#FFFFFF" : secondaryColor} />
                                        </Reanimated.View>
                                    )}
                                </StopRow>
                            );
                        })}
                    </StopList>
                );
                const alightingClockBadge = alightingClock ? (
                    <View style={[
                        styles.timelineClockBadge,
                        tightInlineRail && styles.timelineClockBadgeTight,
                        stackTimelineText ? styles.timelineClockBadgeExpanded : styles.inlineAlightingClock,
                        tightInlineRail && styles.inlineAlightingClockTight,
                        { backgroundColor: isDark ? "#22252C" : "#F8FAFC", borderColor: isDark ? "rgba(255,255,255,0.16)" : "#D1D5DB" },
                        previewTimeline && [styles.timelineClockBesideTitle, { left: 0, backgroundColor: isDark ? "#2B3748" : "#E8EEF5" }],
                    ]}>
                        <Text
                            testID={`route-step-alighting-clock-${step.id}`}
                            accessibilityLabel={reportedAlighting || (step.type === "BUS" && matched) ? alightingClockLabel
                                : `${routeInfo.timeBasis === "provider_schedule" ? "시간표" : "예상"} 하차 ${alightingClock}`}
                            maxFontSizeMultiplier={stackTimelineText ? undefined : 1.3}
                            style={[styles.timelineClockText, tightInlineRail && styles.badgeTextInlineCompact, { color: isDark ? "#D7D7DA" : "#374151" }]}
                        >
                            {alightingClock}
                        </Text>
                    </View>
                ) : null;
                const TitleRow = inlineStops && stepPressEnabled ? Pressable : View;
                const content = (
                    <>
                        <View style={[styles.rail, compact && styles.railCompact, tightInlineRail && styles.railInline]}>
                            {current ? (
                                <View
                                    testID={`journey-current-step-${step.id}`}
                                    pointerEvents="none"
                                    accessibilityElementsHidden
                                    importantForAccessibility="no-hide-descendants"
                                    style={[styles.dot, styles.currentLocationMarker, tightInlineRail && styles.dotInline,
                                        walkingTransfer && styles.transferLocationMarker]}
                                >
                                    <Ionicons accessible={false} name="radio-button-on-outline" size={18} color="#1468D4" />
                                </View>
                            ) : (!walkingTransfer || isWalkStep) && <View
                                style={[
                                    styles.dot,
                                    compact && styles.dotCompact,
                                    tightInlineRail && styles.dotInline,
                                    {
                                        backgroundColor: iconBackgroundColor,
                                        borderColor: iconBorderColor,
                                    },
                                ]}
                            >
                                <StepIconGlyph
                                    type={step.type}
                                    isWaiting={false}
                                    color={iconColor}
                                />
                            </View>}
                            {!stackTimelineText && !previewTimeline && clockBadge}
                            {!isLast && (
                                <View
                                    style={[
                                        styles.line,
                                        compact && styles.lineCompact,
                                        tightInlineRail && styles.lineCompactTight,
                                        tightInlineRail && shouldShowTimelineClock && !previewTimeline && styles.lineInlineTimed,
                                        {
                                            backgroundColor: dottedRail ? "transparent" :
                                                step.type === "WALK" || step.type === "ORIGIN" || step.type === "DESTINATION"
                                                ? neutralRailColor
                                                : stepColor,
                                        },
                                    ]}
                                >
                                    {dottedRail && <DottedWalkingRail color={walkingRailColor} compact={tightInlineRail} />}
                                </View>
                            )}
                        </View>
                        <View style={[styles.body, compact && styles.bodyCompact, tightInlineRail && styles.bodyInline]}>
                            {combineClockAndLine ? (
                                <View testID={`route-step-boarding-heading-${step.id}`} style={[styles.boardingHeading, expandable && !inlineStops && styles.boardingHeadingWithDisclosure]}>
                                    {clockBadge}
                                    {lineBadge}
                                </View>
                            ) : stackTimelineText && clockBadge}
                            {!!walkExitLabel && (
                                <Text style={[styles.stationExitText, { color: secondaryColor }]}>{walkExitLabel}</Text>
                            )}
                            {!firstStopIsBoarding && <TitleRow
                                testID={inlineStops ? `route-step-row-${step.id}` : undefined}
                                accessibilityRole={inlineStops && stepPressEnabled ? "button" : undefined}
                                accessibilityHint={inlineStops && stepPressEnabled ? "지도에서 이 지점을 표시합니다" : undefined}
                                accessibilityState={inlineStops && stepPressEnabled ? { selected } : undefined}
                                accessibilityLabel={inlineStops && stepPressEnabled
                                    ? [step.badgeText ?? step.lineName, stepTitle, stationArrivalLabel ? undefined : "승차", clockAccessibilityLabel,
                                        alightingClockLabel,
                                        current ? "현재 구간" : undefined].filter(Boolean).join(" ")
                                    : undefined}
                                onPress={inlineStops && stepPressEnabled ? () => onStepPress?.(step) : undefined}
                                hitSlop={tightInlineRail && inlineStops && stepPressEnabled ? { bottom: 16 } : undefined}
                                style={[
                                    styles.titleRow,
                                    compact && styles.titleRowCompact,
                                    tightInlineRail && styles.titleRowInline,
                                    stackTimelineText && styles.titleRowExpanded,
                                    expandable && !inlineStops && (!stackTimelineText || !clockBadge) && styles.titleRowWithDisclosure,
                                ]}
                            >
                                {!!pointLabel && !tightInlineRail && (
                                    <View style={[styles.pointBadge, compact && styles.pointBadgeCompact, { backgroundColor: stepColor }]}>
                                        <Text style={[styles.pointBadgeText, compact && styles.pointBadgeTextCompact, { color: routeColorInk(stepColor) }]}>{pointLabel}</Text>
                                    </View>
                                )}
                                {!combineClockAndLine && lineBadge}
                                <Text
                                    numberOfLines={stackTimelineText ? undefined : 2}
                                    lineBreakStrategyIOS="hangul-word"
                                style={[
                                    styles.title,
                                    compact && styles.titleCompact,
                                    tightInlineRail && styles.titleInlineCompact,
                                    stackTimelineText && styles.titleExpanded,
                                    { color: primaryColor },
                                ]}
                            >
                                    {stepTitle}
                                    {compact && hasBadge && (
                                        <Text style={[styles.titleSuffix, tightInlineRail && styles.titleSuffixInlineCompact, { color: secondaryColor }]}> 승차</Text>
                                    )}
                                </Text>
                                {previewTimeline && clockBadge}
                            </TitleRow>}
                            {showsFullStepName && <Text testID={`route-step-full-name-${step.id}`}
                                style={[styles.description, { color: primaryColor }]}>{fullStepName}</Text>}
                            {hasBadge && !compact && (
                                <Text
                                    numberOfLines={intercityRide ? undefined : 1}
                                    lineBreakStrategyIOS="hangul-word"
                                    style={[styles.description, { color: secondaryColor }]}
                                >
                                    {rideDescription}
                                </Text>
                            )}
                            {prioritizeStops && stopList}
                            {compact && hasBadge && (
                                <>
                                    <View style={[styles.rideInfoRow, stackTimelineText && styles.rideInfoRowExpanded,
                                        tightInlineRail && styles.rideInfoRowInline]}>
                                        <View style={[styles.rideInfoTextStack, stackTimelineText && styles.rideInfoTextStackExpanded]}>
                                            {!!stationArrivalLabel && (
                                                <Text style={[styles.rideAssistText, { color: secondaryColor }]}>{stationArrivalLabel}</Text>
                                            )}
                                            {!!displayedBoardingDescription && (
                                                <Text numberOfLines={stackTimelineText || intercityRide ? undefined : 1} lineBreakStrategyIOS="hangul-word" style={[styles.description, styles.descriptionCompact, tightInlineRail && styles.descriptionInlineCompact, { color: secondaryColor }]}>
                                                    {displayedBoardingDescription}
                                                </Text>
                                            )}
                                            {!!rideDirectionLabel && (
                                                <Text numberOfLines={stackTimelineText ? undefined : 1} lineBreakStrategyIOS="hangul-word" style={[styles.rideAssistText, { color: secondaryColor }]}>
                                                    {rideDirectionLabel}
                                                </Text>
                                            )}
                                            {[boardingPosition, step.boardingPlatform, boardingEntrance && `${boardingEntrance}로 진입`].filter(Boolean).map((hint) => (
                                                <Text key={hint} lineBreakStrategyIOS="hangul-word" style={[styles.rideGuideText,
                                                    tightInlineRail && styles.rideGuideTextInline, { color: secondaryColor }]}>{hint}</Text>
                                            ))}
                                            {!!boardingIntervalLabel && (
                                                <Text style={[styles.rideAssistText, { color: secondaryColor }]}>
                                                    {boardingIntervalLabel}
                                                </Text>
                                            )}
                                        </View>
                                        {arrivalRequest && !waitsForConnection && !usesScheduledClock && (!inlineStationRail || stackTimelineText || !arrivalPresentation.showArrivalCard) && <View style={[styles.rideActionStack, stackTimelineText && styles.rideActionStackExpanded]}>
                                            <View style={styles.rideActionRow}>
                                                <View style={[styles.rideActionChip, { borderColor: isDark ? "rgba(255,255,255,0.16)" : "#D1D5DB" }]}>
                                                    <Text style={[styles.rideActionText, { color: primaryColor }]}>
                                                        {arrivalStatusLabel}
                                                    </Text>
                                                </View>
                                            </View>
                                            {!!arrivalPresentation.freshnessLabel && (
                                                <Text style={[styles.arrivalFreshnessText, { color: secondaryColor }]}>
                                                    {arrivalPresentation.freshnessLabel}
                                                </Text>
                                            )}
                                        </View>}
                                    </View>
                                    {arrivalPresentation.showArrivalCard ? (tightInlineRail && arrivalRequest ? (
                                        <RouteArrivalBoard
                                            key={arrivalDetailKey}
                                            stepId={step.id}
                                            kind={arrivalRequest.kind}
                                            arrivals={realtimeArrivals}
                                            now={arrivalNow}
                                            updatedClock={arrivalUpdatedClock}
                                            inline={locationOnly || previewTimeline}
                                            delayed={arrivalPresentation.statusLabel === "갱신 지연"}
                                            dark={isDark}
                                            ink={primaryColor}
                                            muted={secondaryColor}
                                            reduceMotion={reduceMotion}
                                            expanded={expandedArrivalKey === arrivalDetailKey}
                                            onToggle={() => setExpandedArrivalKey(current => current === arrivalDetailKey ? undefined : arrivalDetailKey)}
                                        />
                                    ) : (
                                        <Reanimated.View
                                            entering={arrivalCardEntrance}
                                            style={[styles.arrivalCard, { borderColor: isDark ? "rgba(255,255,255,0.16)" : "#D1D5DB" }]}
                                        >
                                            {realtimeArrivals.slice(0, step.type === "BUS" ? 2 : 3).map((arrival, arrivalIndex) => {
                                                const wait = getArrivalWaitText(arrival, arrivalNow);
                                                const clock = step.type === "SUBWAY" ? getArrivalClockText(arrival) : undefined;
                                                const direction = step.type === "BUS"
                                                    ? getArrivalDetailsText(arrival, inlineStationRail)
                                                    : getArrivalDirectionText(arrival, directionHint?.replace(/\s*방면$/u, "행"), tightInlineRail);
                                                const attributes = getTransitArrivalAttributeLabels(arrival);
                                                return (
                                                    <View key={`${step.id}-arrival-${arrivalIndex}`}
                                                        style={[styles.arrivalRow, stackTimelineText && styles.arrivalRowExpanded]}>
                                                        <Text style={[styles.arrivalWaitText, { color: arrivalWaitColor(wait) }]}>
                                                            {wait}
                                                        </Text>
                                                        {!!clock && <Text style={[styles.arrivalClockText, { color: secondaryColor }]}>{clock}</Text>}
                                                        {!!direction && (
                                                            <Text numberOfLines={stackTimelineText ? undefined : 1} lineBreakStrategyIOS="hangul-word"
                                                                style={[styles.arrivalMutedText, stackTimelineText && styles.arrivalDirectionExpanded, { color: primaryColor }]}>
                                                                {direction}
                                                            </Text>
                                                        )}
                                                        {attributes.map(label => (
                                                            <Text key={label} style={[styles.arrivalAttributeText, { color: secondaryColor }]}>
                                                                {label}
                                                            </Text>
                                                        ))}
                                                    </View>
                                                );
                                            })}
                                        </Reanimated.View>
                                    )) : arrivalInlineMessage ? (
                                        <View style={styles.arrivalInlineRow}>
                                            {arrivalPresentation.showLoadingIcon ? <LoadingIndicator size="inline" delayMs={150} /> : <Ionicons
                                                name="information-circle-outline"
                                                size={15}
                                                color={secondaryColor}
                                            />}
                                            <Text lineBreakStrategyIOS="hangul-word" style={[styles.arrivalInlineText, { color: secondaryColor }]}>
                                                {arrivalInlineMessage}
                                            </Text>
                                        </View>
                                    ) : null}
                                </>
                            )}
                            {!hasBadge && stepDescription && (
                                <Text numberOfLines={stackTimelineText ? undefined : 2} lineBreakStrategyIOS="hangul-word" style={[styles.description, compact && styles.descriptionCompact, tightInlineRail && styles.descriptionInlineCompact, { color: secondaryColor }]}>
                                    {stepDescription}
                                </Text>
                            )}
                            {!!walkEntranceLabel && (
                                <Text style={[styles.rideGuideText, tightInlineRail && styles.rideGuideTextInline,
                                    { color: secondaryColor }]}>{walkEntranceLabel}</Text>
                            )}
                            {inlineStops && firstVisibleStopIndex !== -1 && (
                                <Pressable
                                    testID={`route-step-disclosure-${step.id}`}
                                    accessibilityRole="button"
                                    accessibilityLabel={`${disclosureLabel}, ${stopSummary}`}
                                    accessibilityState={{ expanded }}
                                    onPress={() => toggleStepDisclosure(step, true)}
                                    style={({ pressed }) => [styles.inlineDisclosure, tightInlineRail && styles.inlineDisclosureTight,
                                        spacedTimeline && styles.inlineDisclosureGuidance, {
                                        borderTopColor: isDark ? "#353D49" : "#E5E7EB",
                                        opacity: pressed ? 0.64 : 1,
                                    }]}
                                >
                                    <Text style={[styles.inlineDisclosureText, { color: primaryColor }]}>{stopSummary}</Text>
                                    <DisclosureChevron expanded={expanded} reduceMotion={reduceMotion} size={16} color={secondaryColor} />
                                </Pressable>
                            )}
                            {inlineStops && firstVisibleStopIndex === -1 && stopSummaryParts.length > 0 && (
                                <Text style={[styles.description, styles.descriptionCompact, tightInlineRail && styles.descriptionInlineCompact, { color: secondaryColor }]}>{stopSummary}</Text>
                            )}
                            {!prioritizeStops && stopList}
                            {alightingName && (
                                <AlightingRow
                                    testID={hasAlightingMapAction ? `route-step-map-alighting-${step.id}` : undefined}
                                    accessible={hasAlightingMapAction || locationOnly || undefined}
                                    accessibilityRole={hasAlightingMapAction ? "button" : undefined}
                                    accessibilityHint={hasAlightingMapAction ? "지도에서 하차 위치를 표시합니다" : undefined}
                                    accessibilityLabel={hasAlightingMapAction || locationOnly ? [alightingTitle, alightingExitLabel].filter(Boolean).join(", ") : undefined}
                                    onPress={hasAlightingMapAction ? () => onAlightingPress?.(step.id) : undefined}
                                    style={[styles.inlineAlighting, !spacedTimeline && alightingClock && styles.inlineAlightingTimed,
                                        !spacedTimeline && tightInlineRail && alightingClock && styles.inlineAlightingTimedTight,
                                        hasAlightingMapAction && styles.stopRowMapAction,
                                        spacedTimeline && styles.inlineAlightingGuidance]}
                                >
                                    {!isLast && (
                                        <View
                                            testID={`route-step-alighting-connector-${step.id}`}
                                            pointerEvents="none"
                                            style={[
                                                styles.inlineAlightingConnector,
                                                alightingClock && !stackTimelineText && styles.inlineAlightingConnectorTimed,
                                                tightInlineRail && styles.inlineAlightingConnectorTight,
                                                tightInlineRail && alightingClock && styles.inlineAlightingConnectorTimedTight,
                                                spacedTimeline && styles.inlineAlightingConnectorGuidance,
                                                { backgroundColor: alightingIntoWalk
                                                    ? alightingSurface
                                                    : neutralRailColor },
                                            ]}
                                        >
                                            {alightingIntoWalk && <DottedWalkingRail color={walkingRailColor} compact={tightInlineRail} />}
                                        </View>
                                    )}
                                    <View pointerEvents="none" style={[styles.inlineStopRail,
                                        tightInlineRail && styles.inlineStopRailTight,
                                        alightingClock && !stackTimelineText && styles.inlineAlightingRail,
                                        tightInlineRail && alightingClock && styles.inlineAlightingRailTight,
                                        spacedTimeline && styles.inlineAlightingRailGuidance]}>
                                        <View testID={`route-step-alighting-marker-${step.id}`}
                                            style={[styles.inlineAlightingMarker, { backgroundColor: isDark ? "#2B3748" : "#E6EDF6", borderColor: alightingSurface },
                                                spacedTimeline && [styles.inlineAlightingMarkerGuidance,
                                                    { backgroundColor: alightingSurface, borderColor: transitBadgeColor }]]}>
                                            <Ionicons accessible={false}
                                                name={spacedTimeline ? "arrow-down-outline" : "exit-outline"}
                                                size={15} color={isDark ? "#F5F7FA" : "#334155"} />
                                        </View>
                                    </View>
                                    <View style={previewTimeline || hasAlightingMapAction ? styles.inlineAlightingHeading : undefined}>
                                        <Text style={[styles.inlineDisclosureText, spacedTimeline && styles.inlineAlightingGuidanceTitle,
                                            hasAlightingMapAction && { flexShrink: 1 }, { color: primaryColor }]}>
                                            {alightingTitle}
                                        </Text>
                                        {previewTimeline && alightingClockBadge}
                                        {hasAlightingMapAction && <View style={styles.stopMapIcon} pointerEvents="none">
                                            <Ionicons accessible={false} name="location-outline" size={18} color={secondaryColor} />
                                        </View>}
                                    </View>
                                    {!!alightingExitLabel && (
                                        <Text style={[styles.rideGuideText, { color: secondaryColor },
                                            spacedTimeline && [styles.inlineAlightingExit, { color: primaryColor }]]}>
                                            {alightingExitLabel}
                                        </Text>
                                    )}
                                    {!previewTimeline && alightingClockBadge}
                                </AlightingRow>
                            )}
                            {compact && !isLast && (
                                <View
                                    style={[
                                        styles.itemDivider,
                                        tightInlineRail && styles.itemDividerInline,
                                        spacedWalkRow && styles.itemWalkDivider,
                                        { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "#E5E7EB" },
                                    ]}
                                />
                            )}
                        </View>
                    </>
                );

                const selectedStyle = selected && !current
                    ? compact
                        ? styles.itemCompactFocused
                        : {
                            backgroundColor: isDark ? "rgba(41,121,255,0.16)" : "rgba(41,121,255,0.10)",
                            borderColor: isDark ? "rgba(41,121,255,0.34)" : "rgba(41,121,255,0.22)",
                        }
                    : {
                        backgroundColor: "transparent",
                        borderColor: "transparent",
                    };
                const stepAccessibilityLabel = isEndpointStep
                    ? [pointLabel, stepTitle, clockAccessibilityLabel].filter(Boolean).join(", ")
                    : [
                        isTransitRideKind(step.type) ? transitModeLabel(step.type) : undefined,
                        isTransitStep ? stepDisplayNames?.[step.id] ?? step.badgeText ?? step.lineName : undefined,
                        walkExitLabel,
                        stepTitle,
                        hasBadge ? rideDescription : stepDescription,
                        walkEntranceLabel,
                        compact ? boardingPosition : undefined,
                        compact ? step.boardingPlatform : undefined,
                        compact && boardingEntrance ? `${boardingEntrance}로 진입` : undefined,
                        clockAccessibilityLabel,
                        alightingClockLabel,
                        alightingName ? alightingExitLabel : undefined,
                        compact ? boardingIntervalLabel : undefined,
                        compact && hasBadge && !arrivalPresentation.showArrivalCard ? arrivalInlineMessage : undefined,
                        arrivalPresentation.showArrivalCard ? arrivalStatusLabel : undefined,
                        arrivalPresentation.showArrivalCard ? arrivalPresentation.freshnessLabel : undefined,
                        ...(arrivalPresentation.showArrivalCard
                            ? realtimeArrivals.slice(0, step.type === "BUS" ? 2 : 3).map(arrival => [
                                getArrivalWaitText(arrival, arrivalNow),
                                step.type === "BUS" ? getArrivalDetailsText(arrival, inlineStationRail) : getArrivalDirectionText(arrival),
                                ...getTransitArrivalAttributeLabels(arrival),
                            ].filter(Boolean).join(" · "))
                            : []),
                    ].filter(Boolean).join(", ");

                return (
                    <View
                        key={step.id}
                        ref={current || (expandable && onRevealFirstStop) ? node => {
                            if (current && currentGuidanceRowRef) currentGuidanceRowRef.current = node;
                            if (expandable && onRevealFirstStop) {
                                if (node) boardingRows.current.set(step.id, node);
                                else boardingRows.current.delete(step.id);
                            }
                        } : undefined}
                        collapsable={current || (expandable && onRevealFirstStop) ? false : undefined}
                        style={[
                            styles.item,
                            compact && styles.itemCompact,
                            tightInlineRail && styles.itemInline,
                            spacedWalkRow && (spacedTimeline ? styles.itemWalkGuidance : styles.itemWalkPreview),
                            tightInlineRail && isLast && !!clockBadge && styles.timedEndpointRow,
                            selectedStyle,
                        ]}
                    >
                        {current && (
                            <View
                                pointerEvents="none"
                                accessibilityElementsHidden
                                importantForAccessibility="no-hide-descendants"
                                style={[styles.guidanceCurrentRow, {
                                    maxHeight: Math.max(40, 32 * fontScale),
                                    backgroundColor: isDark ? 'rgba(255,255,255,0.055)' : 'rgba(38,59,86,0.045)',
                                }]}
                            />
                        )}
                        {showLegFocus && selected && !current && (
                            <Reanimated.View
                                pointerEvents="none"
                                entering={legFocusEntrance}
                                style={[styles.legFocusSurface, {
                                    backgroundColor: isDark ? "rgba(117,169,242,0.12)" : "rgba(41,121,255,0.08)",
                                }]}
                            />
                        )}
                        {inlineStops ? <View style={styles.itemPressTarget}>{content}</View> : <Pressable
                            testID={`route-step-row-${step.id}`}
                            accessible
                            disabled={!stepPressEnabled}
                            accessibilityRole={stepPressEnabled ? "button" : undefined}
                            accessibilityLabel={[stepAccessibilityLabel, current ? '현재 구간' : null].filter(Boolean).join(', ')}
                            accessibilityState={stepPressEnabled ? {
                                selected,
                            } : undefined}
                            accessibilityHint={stepPressEnabled
                                ? "지도에서 이 지점을 표시합니다"
                                : undefined}
                            onPress={() => onStepPress?.(step)}
                            style={styles.itemPressTarget}
                        >
                            {content}
                        </Pressable>}
                        {busBoardingScroll && !stackTimelineText && inlineStops && expanded && step.type === "BUS" && firstVisibleStopIndex >= 0 && (
                            <RouteBusBoardingContext scroll={busBoardingScroll} getRow={() => boardingRows.current.get(step.id)}
                                line={step.badgeText ?? step.lineName ?? "버스"} clock={timelineClockText} stop={stepTitle}
                                color={stepColor} textColor={primaryColor} surface={busBoardingScroll.surface} border={busBoardingScroll.border} />
                        )}
                        {expandable && !inlineStops && (
                            <Pressable
                                testID={`route-step-disclosure-${step.id}`}
                                accessibilityRole="button"
                                accessibilityLabel={disclosureLabel}
                                accessibilityState={{ expanded }}
                                accessibilityHint="현재 시트를 유지한 채 경유지 목록만 열거나 닫습니다"
                                onPress={() => toggleStepDisclosure(step)}
                                style={({ pressed }) => [
                                    styles.disclosureButton,
                                    compact
                                        ? styles.disclosureButtonCompact
                                        : styles.disclosureButtonRegular,
                                    { opacity: pressed ? 0.64 : 1 },
                                ]}
                            >
                                <View pointerEvents="none" style={[
                                    styles.disclosureSurface,
                                    compact && styles.disclosureSurfaceLabelled,
                                    { backgroundColor: expanded
                                        ? (isDark ? "#24374F" : "#E8F0FF")
                                        : (isDark ? "#292F39" : "#EBEFF4") },
                                ]}>
                                    {compact && (
                                        <Text
                                            accessible={false}
                                            maxFontSizeMultiplier={1.4}
                                            style={[styles.disclosureLabel, { color: primaryColor }]}
                                        >
                                            경유지
                                        </Text>
                                    )}
                                    <DisclosureChevron
                                        expanded={expanded}
                                        reduceMotion={reduceMotion}
                                        size={14}
                                        color={expanded ? primaryColor : secondaryColor}
                                    />
                                </View>
                            </Pressable>
                        )}
                    </View>
                );
            })}
        </View>
    );
}

const legFocusEntrance = FadeIn.duration(160).reduceMotion(ReduceMotion.System);
const arrivalCardEntrance = FadeIn.duration(160).reduceMotion(ReduceMotion.System);
const inlineStopsEntrance = new Keyframe({
    0: { opacity: 0.55, transform: [{ translateY: -4 }] },
    100: { opacity: 1, transform: [{ translateY: 0 }], easing: Easing.out(Easing.cubic) },
}).duration(160).reduceMotion(ReduceMotion.System);
const stopPinEntrance = new Keyframe({
    0: { transform: [{ perspective: 160 }, { translateY: -3 }, { rotateX: "22deg" }, { scale: 0.94 }] },
    100: {
        transform: [{ perspective: 160 }, { translateY: 0 }, { rotateX: "0deg" }, { scale: 1 }],
        easing: Easing.out(Easing.cubic),
    },
}).duration(160).reduceMotion(ReduceMotion.System);
