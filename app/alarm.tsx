import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";

import NoLateCustomAlarmScreen, {
    type NoLateCustomAlarmDepartureCompletionResult,
} from "../src/modules/notification/NoLateCustomAlarmScreen";
import {
    canCompleteNoLateCustomAlarmDeparture,
    parseNoLateCustomAlarmPresentation,
    type NoLateCustomAlarmSearchParams,
} from "../src/modules/notification/customAlarmPresentation";
import { completeDepartureFromNotificationAction } from "../src/modules/notification/foregroundPush";
import {
    claimNoLateCustomAlarmCapability, mapRouteFromAlarmScreen,
    consumeNoLateCustomAlarmCapability,
    releaseNoLateCustomAlarmCapability,
} from "../src/modules/notification/customAlarmCapability";
import { getAuthMember } from "../src/modules/auth/authStorage";
import { measurePerformanceInteraction } from "../src/modules/performance/interactionPerformance";
import { useScreenContentReadyPerformance } from "../src/modules/performance/useScreenContentReadyPerformance";
import { createScheduleDetailRoute } from "../src/modules/notification/pushNavigation";
import { getSchedule } from "../src/api/schedule";
import { useScreenFirstPaintPerformance } from "../src/modules/performance/useScreenFirstPaintPerformance";

export default function NoLateCustomAlarmRoute() {
    useScreenFirstPaintPerformance('/alarm');
    const params = useLocalSearchParams<NoLateCustomAlarmSearchParams>();
    const router = useRouter();
    const presentation = useMemo(
        () => parseNoLateCustomAlarmPresentation(params),
        [params],
    );
    const [detail, setDetail] = useState<{
        instanceKey: string;
        title: string;
        departureAudience?: "personal" | "participants";
    }>();
    const { canOpenRoute, instanceKey, isPreview, recipientMemberId, scheduleId } = presentation;

    useScreenContentReadyPerformance("alarm.content_ready", "/alarm", true);

    useEffect(() => {
        if (!canOpenRoute || !scheduleId) return;

        let cancelled = false;
        const loadDetail = async () => {
            if (!isPreview && (await getAuthMember())?.id !== recipientMemberId) return;
            if (cancelled) return;
            const schedule = await getSchedule(scheduleId);
            if (schedule.id !== scheduleId) return;
            if (!isPreview && (await getAuthMember())?.id !== recipientMemberId) return;
            const privateRoute = schedule.shareContentMode === "SCHEDULE_ONLY" ||
                schedule.travelCollaborationEnabled === false;
            const participants = schedule.departureParticipants;
            const departureAudience = privateRoute ? "personal"
                : !participants?.some(member => member.memberId === recipientMemberId) ? undefined
                : participants.some(member => member.memberId !== recipientMemberId) ? "participants" : "personal";
            return { instanceKey, title: schedule.title.trim(), departureAudience } as const;
        };
        const detailRequest = isPreview
            ? measurePerformanceInteraction("alarm.preview_schedule_load", "/alarm", loadDetail, "NETWORK")
            : loadDetail();
        detailRequest
            .then(result => {
                if (!cancelled && result) setDetail(result);
            })
            .catch(() => undefined);

        return () => {
            cancelled = true;
        };
    }, [canOpenRoute, instanceKey, isPreview, recipientMemberId, scheduleId]);

    const visiblePresentation = useMemo(
        () => detail?.instanceKey === instanceKey
            ? { ...presentation, title: detail.title || presentation.title, departureAudience: detail.departureAudience }
            : presentation,
        [instanceKey, presentation, detail],
    );

    const close = useCallback(() => {
        if (router.canGoBack()) router.back();
        else router.replace("/schedule");
    }, [router]);

    const openRoute = useCallback((scheduleId: string) => {
        const mapRoute = presentation.alarmId && mapRouteFromAlarmScreen({ ...presentation, alarmId: presentation.alarmId });
        router.replace(mapRoute || createScheduleDetailRoute(scheduleId));
    }, [presentation, router]);

    const completeDeparture = useCallback(async (
        scheduleId: string,
    ): Promise<NoLateCustomAlarmDepartureCompletionResult> => {
        // Query parameters are an untrusted deep-link boundary. Recheck the parsed preview/test
        // fence here as well as in the presentation component before performing a real mutation.
        if (
            !canCompleteNoLateCustomAlarmDeparture(presentation) ||
            scheduleId !== presentation.scheduleId
        ) return { status: "rejected", reason: "invalid-presentation" };
        const trustedTarget = claimNoLateCustomAlarmCapability(presentation);
        if (!trustedTarget) {
            return { status: "rejected", reason: "capability-unavailable" };
        }
        try {
            return await measurePerformanceInteraction(
                "alarm.complete_departure",
                "/alarm",
                async () => {
                    const member = await getAuthMember();
                    if (member?.id !== trustedTarget.recipientMemberId) {
                        consumeNoLateCustomAlarmCapability(presentation.capabilityId);
                        throw new Error("CUSTOM_ALARM_ACCOUNT_MISMATCH");
                    }
                    await completeDepartureFromNotificationAction(scheduleId);
                    consumeNoLateCustomAlarmCapability(presentation.capabilityId);
                    return { status: "completed" } as const;
                },
                "INTERACTION",
            );
        } catch (error) {
            releaseNoLateCustomAlarmCapability(presentation.capabilityId);
            throw error;
        }
    }, [presentation]);

    return (
        <NoLateCustomAlarmScreen
            key={presentation.instanceKey}
            presentation={visiblePresentation}
            onClose={close}
            onOpenRoute={openRoute}
            onCompleteDeparture={completeDeparture}
        />
    );
}
