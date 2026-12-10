import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "./api";
import { assertApiSuccess, type ApiEnvelope, unwrapApiResponse } from "./response";
import type {
    QuickScheduleReliabilityFeedback,
    ScheduleDepartureSummary,
    ScheduleItem,
    ScheduleParseResult,
} from "../modules/schedule/types";
import { dedupeCalendarSchedules } from "../modules/schedule/calendarScheduleDedupe";
import {
    clearCalendarScheduleCache,
    getActiveCalendarScheduleCacheMemberId,
    getCalendarScheduleCacheServerRevision,
    hasUnverifiedCalendarScheduleCache,
    removeCalendarScheduleCacheItem,
    setCalendarScheduleCacheServerRevision,
    upsertCalendarScheduleCacheItem,
} from "../modules/schedule/calendarScheduleCache";
import { emitScheduleMutation } from "../modules/schedule/scheduleMutationEvents";

export type SchedulePayload = Omit<ScheduleItem, "id" | "updatedAt" | "departureSummary">;

export type CalendarImportSourcePayload = {
    provider: "APPLE_DEVICE" | "ANDROID_DEVICE" | "GOOGLE";
    calendarId: string;
    eventId: string;
    occurrenceStartAt: string;
};

export type CalendarImportResult = {
    item: ScheduleItem;
    created: boolean;
};

export type NotificationSendResult = {
    requestedCount: number;
    attemptedCount?: number;
    sentCount: number;
    failedCount: number;
    removedTokenCount: number;
    /**
     * Durable notification endpoints return before the provider worker runs.
     * A persisted snapshot therefore represents a successfully accepted event
     * even when attemptedCount/sentCount are still zero.
     */
    eventSnapshot?: unknown | null;
    inboxDeduplicated?: boolean;
    fenceRejected?: boolean;
    recipientInactive?: boolean;
};

export type ScheduleDepartureEtaSource =
    | "LIVE_PROVIDER"
    | "TIMETABLE_PROVIDER"
    | "SELECTED_ROUTE"
    | "SAVED_FALLBACK";

export type ScheduleDepartureEtaConfidence = "HIGH" | "MEDIUM" | "LOW";

export type TransitRouteProvenance =
    | "SELECTED_ROUTE_PRESERVED"
    | "ODSAY_ALTERNATIVE_ROUTE";

export type TransitTimingBasis =
    | "SAME_BUS_BOARDING_AND_ALIGHTING_REALTIME"
    | "SAME_SUBWAY_BOARDING_AND_ALIGHTING_REALTIME"
    | "BUS_TRANSFER_BOARDING_AND_ALIGHTING_REALTIME"
    | "FIRST_BOARDING_REALTIME_FUTURE_TIMETABLE"
    | "FIRST_BOARDING_REALTIME_TRANSFER_OBSERVED"
    | "FIRST_BOARDING_TIMETABLE_TRANSFER_OBSERVED"
    | "FIRST_BOARDING_REALTIME_TRANSFER_UNKNOWN"
    | "FIRST_BOARDING_REALTIME_ROUTE_ESTIMATE"
    | "ROUTE_ESTIMATE_ONLY"
    | "TIMETABLE_ONLY"
    | "TIMETABLE_TRANSFER_UNKNOWN";

export type EffectiveTransitRideTiming = {
    /** Original matched train evidence, not current arrival information for future transfers. */
    timetable: {
        provider: string;
        line: string;
        serviceDate: string;
        trainNumber: string;
        directionCode: "UP" | "DOWN";
        serviceClass: "LOCAL" | "EXPRESS";
        fromStationCode: string;
        toStationCode: string;
        terminalName: string;
        boardingAt: string;
        boardingStationArrivalAt?: string | null;
        arrivalAt: string;
        fetchedAt: string;
        realtimeTrainNumber?: string | null;
    };
    predictedBoardingAt: string;
    predictedArrivalAt: string;
    observationSourceUpdatedAt?: string | null;
    boardingObservationSourceUpdatedAt?: string | null;
    /** Historical time when the provider reported this train at the alighting station. */
    reportedAlightingAt?: string | null;
    plannedBoardingIsStationArrival?: boolean | null;
    /** Actual vehicle identified at both endpoints. timetable remains a separate comparison reference. */
    observedService?: {
        provider: "seoul-openapi";
        line: string;
        serviceDate: string;
        trainNumber: string;
        directionCode: "UP" | "DOWN";
        serviceClass: "LOCAL" | "EXPRESS";
        terminalName: string;
        boardingStationName: string;
        alightingStationName: string;
    } | null;
    /** Fresh when recorded ARRIVED state; never a currently fresh boarding forecast or passenger confirmation. */
    reportedBoarding?: {
        routeIdentity: string;
        routeDepartureAt: string;
        segmentSequence: number;
        service: NonNullable<EffectiveTransitRideTiming["observedService"]>;
        sourceUpdatedAt: string;
        checkedAt: string;
        recordedAt: string;
    } | null;
    basis: "TIMETABLE" | "FIRST_BOARDING_REALTIME_ADJUSTED_TIMETABLE" | "FIRST_RIDE_BOARDING_AND_ALIGHTING_REALTIME"
        | "FIRST_BOARDING_REALTIME_TIMETABLE_ALIGHTING"
        | "TRANSFER_BOARDING_REALTIME_ADJUSTED_TIMETABLE" | "TRANSFER_BOARDING_REALTIME_TIMETABLE_ALIGHTING" | "TRANSFER_ALIGHTING_REALTIME"
        | "PLANNED_RIDE_BASELINE" | "PLANNED_RIDE_ALIGHTING_REALTIME" | "PLANNED_RIDE_BOARDING_REALTIME"
        | "OBSERVED_SUBWAY_SERVICE_REALTIME" | "REPORTED_BOARDING_AND_ALIGHTING_REALTIME";
};

export type EffectiveTransitRouteSegment = {
    sequence: number;
    kind: "WALK" | "BUS" | "SUBWAY" | "TRAIN" | "EXPRESS_BUS" | "INTERCITY_BUS" | "COACH" | "ETC";
    durationMinutes: number;
    waitingMinutes?: number | null;
    lineName?: string | null;
    fromName?: string | null;
    toName?: string | null;
    directionName?: string | null;
    /** Ordered station names preserved from the selected provider path. */
    orderedStopNames?: string[];
    busRidePrediction?: {
        boardingAt: string;
        alightingAt: string;
        sourceUpdatedAt: string;
        alightingObservationSourceUpdatedAt?: string | null;
        reportedAlightingAt?: string | null;
    } | null;
    walkingScope?: "ACCESS" | "TRANSFER" | "EGRESS" | "UNKNOWN" | null;
    /** Original WALK seconds, not inferred from rounded minutes. */
    durationSeconds?: number | null;
    /** Provider leg or walking path endpoints; station-interior/platform coverage is unknown. */
    walkingGeometry?: {
        from?: { lat: number; lng: number } | null;
        to?: { lat: number; lng: number } | null;
        distanceMeters?: number | null;
        endpointBasis?: "UNKNOWN" | "PROVIDER_LEG_ENDPOINTS" | "PROVIDER_PATH_ENDPOINTS";
        /** 도보 공급자 조회용 연결 좌표. 역 출입구/승강장 좌표라는 뜻은 아니다. */
        providerQueryEndpoints?: {
            start: { lat: number; lng: number };
            end: { lat: number; lng: number };
        } | null;
        /** Diagnostic evidence only: never replace WALK seconds with polyline distance. */
        pathEvidence?: {
            provider: string;
            status: "PROVIDED" | "UNAVAILABLE" | "INVALID" | "LIMIT_EXCEEDED";
            stationInteriorCoverage: "UNKNOWN" | "EXCLUDED" | "INCLUDED_TO_PLATFORM";
            steps: Array<{
                coordinates: Array<{ lat: number; lng: number }>;
                distanceMeters?: number | null;
                description?: string | null;
            }>;
        } | null;
    } | null;
    /** Absent on legacy/estimated routes. Never derive clocks from rounded minutes. */
    rideTiming?: EffectiveTransitRideTiming | null;
    /** 보행 예상과 공식 참조값을 구분한다. 참조값을 ETA에 다시 합산하지 않는다. */
    walkingTiming?: {
        source: "ROUTE_MINUTES" | "PROVIDER_LINK_SECONDS" | "ODSAY_FULL_PATH_SECONDS" | "ODSAY_ENTRANCE_WALK_SECONDS" | "ODSAY_EXIT_WALK_SECONDS";
        originalDurationMinutes: number;
        movementSeconds: number;
        fetchedAt?: string | null;
        sameOrderedPathVerified: boolean;
        transferReference?: {
            stationName: string; fromLine: string; toLine: string;
            distanceMeters: number; durationSeconds: number; datasetDate: string;
            provider: string; walkingSpeedMetersPerSecond: number;
            sourceUrl: string;
            application: "REFERENCE_ONLY_DIRECTION_AND_PATH_UNVERIFIED";
        } | null;
    } | null;
    /** 현재 계산의 환승 여유. 도보시간·대기에 이미 반영된 시간에 다시 더하지 않는다. */
    transferTiming?: {
        previousArrivalAt: string; walkingSeconds: number;
        bufferSeconds: number; confidenceMarginSeconds: number; requiredMarginSeconds: number;
        physicalReadyAt: string; confidenceReadyAt: string; boardingAt: string; remainingSlackSeconds: number;
    } | null;
};

export type EffectiveTransitRoute = {
    provider: string;
    identity: string;
    departureAt: string;
    arrivalAt: string;
    totalMinutes: number;
    segments: EffectiveTransitRouteSegment[];
};

export type ScheduleDepartureStatus = {
    scheduleId: number;
    travelMinutes: number | null;
    recommendedDepartureAt: string | null;
    /** Saved transit route clock when realtime is uncertain, independent of the protected departure. */
    savedRouteEstimatedDepartureAt?: string | null;
    savedTimetableArrivalAt?: string | null;
    savedRouteEstimatedArrivalAt?: string | null;
    evaluatedAt: string;
    liveFetchedAt: string | null;
    source: ScheduleDepartureEtaSource | null;
    stale: boolean;
    confidence: ScheduleDepartureEtaConfidence | null;
    failureReason: string | null;
    lastTrafficChangeMinutes: number | null;
    lastChangedAt: string | null;
    nextCheckAt: string | null;
    etaRefreshDueAt?: string | null;
    preparationMinutes: number | null;
    preparationStartAt: string | null;
    safetyBufferMinutes: number | null;
    timeZone: string;
    predictedArrivalAt?: string | null;
    onTimeArrivalPossible?: boolean | null;
    transitRouteProvenance?: TransitRouteProvenance | null;
    transitTimingBasis?: TransitTimingBasis | null;
    firstBoardingWaitMinutes?: number | null;
    routeChanged?: boolean;
    effectiveTransitRoute?: EffectiveTransitRoute | null;
    /** 시간표 전용 미리보기. 정상 ETA/출발 알람의 대체값이 아니다. */
    futureTimetablePrediction?: EffectiveTransitRoute | null;
    futureTimetableRouteProvenance?: TransitRouteProvenance | null;
    /** 출발 후 마지막 정상 계획 여정의 잠정 도착. 실제 탑승 확인/출발 알림 ETA와 별개다. */
    plannedJourneyArrivalPrediction?: {
        predictedArrivalAt: string;
        presentedAt: string;
        routeIdentity: string;
        basis: "LAST_ACCEPTED_PLAN" | "MATCHED_TRAIN_REALTIME" | "MATCHED_BUS_REALTIME" |
            "FINAL_BUS_ALIGHTING_REPORTED" | "FINAL_TRAIN_ALIGHTING_REPORTED" | "MATCHED_TRAIN_AND_BUS_REALTIME" |
            "MATCHED_RIDE_AND_ONWARD_TIMETABLE" | "OBSERVED_SERVICE_CONNECTION";
        effectiveTransitRoute?: EffectiveTransitRoute | null;
        sourceUpdatedAt?: string | null;
    } | null;
    plannedJourneyTimingFailureReason?: string | null;
    /** Rail and transfer walk ending at the bus stop, before the destination ETA can be calculated. */
    pendingTransferRailPlan?: EffectiveTransitRoute | null;
    /** 출발 후 원래 출발지에서 새로 출발할 경우의 재검색 진단. 저장된 여정의 ETA가 아니다. */
    originReplanDiagnostic?: {
        travelMinutes: number;
        source: ScheduleDepartureEtaSource;
        stale: boolean;
        failureReason: string | null;
        providerFetchedAt: string | null;
    } | null;
};

export type ScheduleEtaArrivalObservation = {
    scheduleId: number;
    pushJobId?: number | null;
    departedAt: string;
    predictionEvaluatedAt: string;
    recommendedDepartureAt: string;
    targetArrivalAt: string;
    predictedArrivalAt: string;
    actualArrivalAt: string;
    observationSource: ScheduleArrivalObservationSource;
    observationVerification: "UNVERIFIED_CLIENT" | "VERIFIED_GEOFENCE";
    precisionSeconds: number;
    adjustmentSeconds?: number | null;
    clientAppVersion?: string | null;
    clientBuildVersion?: string | null;
    backendCohortVersion: string;
    eligibilityPolicyVersion: string;
    recordedAt: string;
    etaSource: string;
    etaStale: boolean;
    travelMinutes: number;
    travelMode: string;
    predictionBasis: string;
    providerId: string;
    algorithmVersion: string;
    providerFetchedAt?: string | null;
    predictedOnTime: boolean;
    actualOnTime: boolean;
    onTimeOutcome: string;
    departureOffsetSeconds: number;
    actualTravelSeconds: number;
    reportDelaySeconds: number;
    accuracyEligible: boolean;
    accuracyEligibilityReason: string;
    signedErrorSeconds: number;
    absoluteErrorSeconds: number;
};

export type ScheduleArrivalObservationSource = "USER_NOW" | "USER_ADJUSTED" | "GEOFENCE";

export type ScheduleArrivalObservationCapture = {
    arrivedAt: string;
    observationSource: ScheduleArrivalObservationSource;
    precisionSeconds: number;
    adjustmentSeconds?: number;
    clientAppVersion?: string;
    clientBuildVersion?: string;
};

export type ScheduleEtaObservationEngagementEvent = "EXPOSED" | "PROMPT_OPENED";

export type ScheduleEtaObservationEngagementCapture = {
    event: ScheduleEtaObservationEngagementEvent;
    clientAppVersion?: string;
    clientBuildVersion?: string;
    uxVariant?: string;
};

export type ScheduleEtaObservationEngagement = {
    scheduleId: number;
    exposedAt?: string | null;
    exposedClientAppVersion?: string | null;
    exposedClientBuildVersion?: string | null;
    exposedUxVariant?: string | null;
    promptedAt?: string | null;
    promptedClientAppVersion?: string | null;
    promptedClientBuildVersion?: string | null;
    promptedUxVariant?: string | null;
    respondedAt?: string | null;
};

export type ParseScheduleInputType =
    | "TEXT"
    | "CONVERSATION"
    | "IMAGE_OCR"
    | "VOICE_TRANSCRIPT"
    | "SHARE_TEXT";

export type ParseScheduleTextPayload = {
    text: string;
    inputType?: ParseScheduleInputType;
    recognitionConfidence?: number;
    recognitionAlternatives?: Array<{
        text: string;
        confidence?: number;
    }>;
    referenceDate?: string;
    defaultDurationMinutes?: number;
    clientPlatform?: "IOS" | "ANDROID" | "UNKNOWN";
};

type ScheduleDto = Omit<ScheduleItem, "id"> & {
    id?: number | string | null;
};

type CalendarImportResultDto = {
    schedule: ScheduleDto;
    created: boolean;
};

type CalendarCacheRevisionDto = {
    revision: number;
};

const CALENDAR_CACHE_REVISION_COOLDOWN_MS = 60_000;
let lastCalendarCacheRevisionSyncAt: number | null = null;
let lastCalendarCacheRevisionSyncMemberId: number | null = null;
let calendarCacheRevisionSyncInFlight: Promise<boolean> | null = null;
let calendarCacheRevisionSyncInFlightMemberId: number | null = null;

function normalizeSchedule(dto: ScheduleDto): ScheduleItem {
    if (dto.id === undefined || dto.id === null) {
        throw new Error("일정 정보를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.");
    }

    return {
        ...dto,
        id: String(dto.id),
    };
}

export async function getSchedules(): Promise<ScheduleItem[]> {
    const response = await apiGet<ApiEnvelope<ScheduleDto[]>>("/api/schedules");
    return dedupeCalendarSchedules(unwrapApiResponse(response).map(normalizeSchedule));
}

export async function getCalendarSchedules(startAt: string, endAt: string): Promise<ScheduleItem[]> {
    const response = await apiGet<ApiEnvelope<ScheduleDto[]>>("/api/schedules/calendar", {
        params: { startAt, endAt },
    });
    return dedupeCalendarSchedules(unwrapApiResponse(response).map(normalizeSchedule));
}

export function synchronizeCalendarScheduleCacheRevision(
    { force = false }: { force?: boolean } = {},
): Promise<boolean> {
    const memberId = getActiveCalendarScheduleCacheMemberId();
    if (
        calendarCacheRevisionSyncInFlight &&
        calendarCacheRevisionSyncInFlightMemberId === memberId
    ) {
        return calendarCacheRevisionSyncInFlight;
    }

    const now = Date.now();
    if (
        !force &&
        lastCalendarCacheRevisionSyncMemberId === memberId &&
        lastCalendarCacheRevisionSyncAt !== null &&
        now - lastCalendarCacheRevisionSyncAt < CALENDAR_CACHE_REVISION_COOLDOWN_MS
    ) {
        return Promise.resolve(false);
    }

    const request = apiGet<ApiEnvelope<CalendarCacheRevisionDto>>(
        "/api/schedules/calendar-cache/revision",
    ).then((response) => {
        if (getActiveCalendarScheduleCacheMemberId() !== memberId) return false;
        const revision = unwrapApiResponse(response).revision;
        const previousRevision = getCalendarScheduleCacheServerRevision();
        const changed = (previousRevision !== null && previousRevision !== revision)
            || hasUnverifiedCalendarScheduleCache();
        if (changed) {
            // A process can stop between queued storage writes. Never persist
            // the new revision beside rows fetched under the old revision.
            clearCalendarScheduleCache();
        }
        setCalendarScheduleCacheServerRevision(revision);
        lastCalendarCacheRevisionSyncAt = Date.now();
        lastCalendarCacheRevisionSyncMemberId = memberId;
        return changed;
    });

    calendarCacheRevisionSyncInFlight = request;
    calendarCacheRevisionSyncInFlightMemberId = memberId;
    request.then(
        () => {
            if (calendarCacheRevisionSyncInFlight === request) {
                calendarCacheRevisionSyncInFlight = null;
                calendarCacheRevisionSyncInFlightMemberId = null;
            }
        },
        () => {
            if (calendarCacheRevisionSyncInFlight === request) {
                calendarCacheRevisionSyncInFlight = null;
                calendarCacheRevisionSyncInFlightMemberId = null;
            }
        },
    );
    return request;
}

export async function getDailySchedules(date: string): Promise<ScheduleItem[]> {
    const response = await apiGet<ApiEnvelope<ScheduleDto[]>>("/api/schedules/daily", {
        params: { date },
    });
    return unwrapApiResponse(response).map(normalizeSchedule);
}

export async function getUpcomingSchedules(fromAt?: string, limit?: number): Promise<ScheduleItem[]> {
    const response = await apiGet<ApiEnvelope<ScheduleDto[]>>("/api/schedules/upcoming", {
        params: { fromAt, limit },
    });
    return unwrapApiResponse(response).map(normalizeSchedule);
}

export async function searchSchedules(params: {
    keyword?: string;
    categoryId?: string;
    calendarScope?: "personal" | `${number}`;
    startAt?: string;
    endAt?: string;
    limit?: number;
}, signal?: AbortSignal): Promise<ScheduleItem[]> {
    const response = await apiGet<ApiEnvelope<ScheduleDto[]>>(
        "/api/schedules/search",
        signal ? { params, signal } : { params },
    );
    return unwrapApiResponse(response).map(normalizeSchedule);
}

export async function getDepartureReadySchedules(fromAt?: string, toAt?: string): Promise<ScheduleItem[]> {
    const response = await apiGet<ApiEnvelope<ScheduleDto[]>>("/api/schedules/departures", {
        params: { fromAt, toAt },
    });
    return unwrapApiResponse(response).map(normalizeSchedule);
}

export async function getSchedule(scheduleId: string): Promise<ScheduleItem> {
    const response = await apiGet<ApiEnvelope<ScheduleDto>>(`/api/schedules/${scheduleId}`);
    const item = normalizeSchedule(unwrapApiResponse(response));
    upsertCalendarScheduleCacheItem(item);
    return item;
}

export async function getScheduleDepartureStatus(
    scheduleId: string,
): Promise<ScheduleDepartureStatus> {
    const response = await apiGet<ApiEnvelope<ScheduleDepartureStatus>>(
        `/api/schedules/${scheduleId}/departure-status`,
    );
    return unwrapApiResponse(response);
}

export async function getScheduleDepartureSummaries(
    scheduleIds: string[],
    signal: AbortSignal,
): Promise<ScheduleDepartureSummary[]> {
    const requests: Promise<ScheduleDepartureSummary[]>[] = [];
    for (let offset = 0; offset < scheduleIds.length; offset += 50) {
        const ids = scheduleIds.slice(offset, offset + 50);
        requests.push(apiGet<ApiEnvelope<ScheduleDepartureSummary[]>>("/api/schedules/departure-summaries", {
            params: { scheduleIds: ids.join(",") },
            signal,
        }).then(unwrapApiResponse));
    }
    return (await Promise.all(requests)).flat();
}

export async function createSchedule(payload: SchedulePayload): Promise<ScheduleItem> {
    // ALARM 생성 응답에는 일정 저장과 출발 알람 작업 등록이 함께 포함된다.
    // 저장 중 공통 10초 제한에 걸리면 서버가 생성한 일정도 사용자에게 실패로 보인다.
    const config = payload.notificationEnabled && payload.alertMode === "ALARM" ? { timeout: 30_000 } : undefined;
    const response = await apiPost<ApiEnvelope<ScheduleDto>, SchedulePayload>("/api/schedules", payload, config);
    const item = normalizeSchedule(unwrapApiResponse(response));
    const cachedItem = { ...item, route: item.route ?? payload.route };
    upsertCalendarScheduleCacheItem(cachedItem);
    await notifyStartReminderMutation(cachedItem);
    emitScheduleMutation();
    return cachedItem;
}

export async function importCalendarSchedule(
    payload: SchedulePayload,
    source: CalendarImportSourcePayload
): Promise<CalendarImportResult> {
    const response = await apiPost<
        ApiEnvelope<CalendarImportResultDto>,
        { schedule: SchedulePayload; source: CalendarImportSourcePayload }
    >("/api/schedules/import", { schedule: payload, source });
    const result = unwrapApiResponse(response);
    const item = normalizeSchedule(result.schedule);
    const cachedItem = {
        ...item,
        // 기존 일정을 반환받은 경우에는 이번 시도에서 계산한 경로를 저장된 값처럼 섞지 않는다.
        route: item.route ?? (result.created ? payload.route : undefined),
    };
    upsertCalendarScheduleCacheItem(cachedItem);
    if (result.created) emitScheduleMutation();

    return {
        item: cachedItem,
        created: result.created,
    };
}

export async function parseScheduleText(payload: ParseScheduleTextPayload): Promise<ScheduleParseResult> {
    const response = await apiPost<ApiEnvelope<ScheduleParseResult>, ParseScheduleTextPayload>(
        "/api/schedules/parse",
        payload
    );
    return unwrapApiResponse(response);
}

export async function recordQuickScheduleReliabilityFeedback(
    feedback: QuickScheduleReliabilityFeedback,
): Promise<void> {
    const { analysisId, ...payload } = feedback;
    const response = await apiPost<ApiEnvelope<unknown>, typeof payload>(
        `/api/schedules/parse/${encodeURIComponent(analysisId)}/feedback`,
        payload,
    );
    assertApiSuccess(response);
}

export async function updateSchedule(scheduleId: string, payload: SchedulePayload): Promise<ScheduleItem> {
    const response = await apiPut<ApiEnvelope<ScheduleDto>, SchedulePayload>(`/api/schedules/${scheduleId}`, payload);
    const item = normalizeSchedule(unwrapApiResponse(response));
    const cachedItem = { ...item, route: item.route ?? payload.route };
    upsertCalendarScheduleCacheItem(cachedItem);
    await notifyStartReminderMutation(cachedItem);
    emitScheduleMutation();
    return cachedItem;
}

/** A shared detail response is personalized. Never send it back as a complete schedule edit. */
export async function updateScheduleAssignment(
    source: Pick<ScheduleItem, "id" | "calendarId" | "category">,
    calendarId: number | null,
    categoryId: string,
): Promise<ScheduleItem> {
    const response = await apiPatch<ApiEnvelope<ScheduleDto>>(
        `/api/schedules/${encodeURIComponent(source.id)}/assignment`,
        { calendarId, categoryId, previousCalendarId: source.calendarId ?? null, previousCategoryId: source.category.id ?? null },
    );
    const saved = normalizeSchedule(unwrapApiResponse(response));
    upsertCalendarScheduleCacheItem(saved);
    await notifyStartReminderMutation(saved);
    emitScheduleMutation();
    return saved;
}

export async function deleteSchedule(scheduleId: string): Promise<void> {
    const response = await apiDelete<ApiEnvelope<unknown>>(`/api/schedules/${scheduleId}`);
    assertApiSuccess(response);
    await notifyStartReminderMutation(scheduleId);
    removeCalendarScheduleCacheItem(scheduleId);
    emitScheduleMutation();
}

export async function updateMyStartReminder(item: ScheduleItem, leadMinutes: number | null): Promise<ScheduleItem> {
    const response = await apiPut<ApiEnvelope<NonNullable<ScheduleItem['startReminder']>>>(
        `/api/schedules/${encodeURIComponent(item.id)}/my-start-reminder`,
        { enabled: leadMinutes !== null, leadMinutes: leadMinutes ?? 10 },
    );
    const saved = { ...item, startReminder: unwrapApiResponse(response) };
    upsertCalendarScheduleCacheItem(saved);
    await notifyStartReminderMutation(saved);
    emitScheduleMutation();
    return saved;
}

export async function markScheduleDeparted(
    scheduleId: string,
    actionEventKey?: string,
    notificationRecipientMemberId?: number,
): Promise<ScheduleItem> {
    // 푸시 액션에서 출발 처리만 수행한다. 화면 이동은 알림 응답 핸들러가 별도로 결정한다.
    const response = actionEventKey
        ? await apiPost<ApiEnvelope<ScheduleDto>>(
            `/api/schedules/${scheduleId}/depart-now`,
            undefined,
            {
                headers: {
                    "Idempotency-Key": `departNow:${actionEventKey}`,
                    ...(notificationRecipientMemberId
                        ? { "X-NoLate-Notification-Recipient": String(notificationRecipientMemberId) }
                        : {}),
                },
            },
        )
        : await apiPost<ApiEnvelope<ScheduleDto>>(`/api/schedules/${scheduleId}/depart-now`);
    const item = normalizeSchedule(unwrapApiResponse(response));
    upsertCalendarScheduleCacheItem(item);
    return item;
}

/** Records an explicit opt-in arrival with bounded source and temporal uncertainty. */
export async function recordScheduleArrivalObservation(
    scheduleId: string,
    capture: ScheduleArrivalObservationCapture,
): Promise<ScheduleEtaArrivalObservation> {
    const response = await apiPost<
        ApiEnvelope<ScheduleEtaArrivalObservation>,
        ScheduleArrivalObservationCapture
    >(
        `/api/schedules/${scheduleId}/eta-observations/arrival`,
        capture,
    );
    return unwrapApiResponse(response);
}

/** Idempotent, location-free denominator event; callers persist before sending. */
export async function recordScheduleEtaObservationEngagement(
    scheduleId: string,
    capture: ScheduleEtaObservationEngagementCapture,
): Promise<ScheduleEtaObservationEngagement> {
    const response = await apiPost<
        ApiEnvelope<ScheduleEtaObservationEngagement>,
        ScheduleEtaObservationEngagementCapture
    >(
        `/api/schedules/${scheduleId}/eta-observations/engagement`,
        capture,
    );
    return unwrapApiResponse(response);
}

export async function sendScheduleDepartureNudge(
    scheduleId: string,
    targetMemberId: number
): Promise<NotificationSendResult> {
    const response = await apiPost<ApiEnvelope<NotificationSendResult>>(
        `/api/schedules/${scheduleId}/departure-nudges/${targetMemberId}`
    );
    return unwrapApiResponse(response);
}

export async function snoozeScheduleDepartureReminder(
    scheduleId: string,
    actionEventKey?: string,
    notificationRecipientMemberId?: number,
): Promise<void> {
    // 푸시 액션의 재알림 요청은 화면 상태를 바꾸지 않고 서버 job의 nextCheckAt만 갱신한다.
    const response = actionEventKey
        ? await apiPost<ApiEnvelope<unknown>>(
            `/api/schedules/${scheduleId}/departure-reminder/snooze`,
            undefined,
            {
                headers: {
                    "Idempotency-Key": `snooze:${actionEventKey}`,
                    ...(notificationRecipientMemberId
                        ? { "X-NoLate-Notification-Recipient": String(notificationRecipientMemberId) }
                        : {}),
                },
            },
        )
        : await apiPost<ApiEnvelope<unknown>>(
            `/api/schedules/${scheduleId}/departure-reminder/snooze`,
        );
    assertApiSuccess(response);
}

/** A local booking failure must not turn a committed server save into a duplicate-create retry. */
async function notifyStartReminderMutation(item: ScheduleItem | string): Promise<void> {
    try {
        const { recordStartReminderMutation } = require('../modules/schedule/startReminder/runtime') as typeof import('../modules/schedule/startReminder/runtime');
        await recordStartReminderMutation(item);
    } catch {
        const { Alert } = require('react-native') as typeof import('react-native');
        Alert.alert('알림 예약을 확인하지 못했어요', '캘린더를 다시 열면 재시도해요.');
    }
}
