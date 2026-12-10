import { useRouter } from "expo-router";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { Alert } from "react-native";

import { ApiResponseError } from "../../../api/response";
import { deleteSchedule, getSchedule, updateSchedule } from "../../../api/schedule";
import { upsertMyScheduleTravelPlan } from "../../../api/scheduleTravelPlans";
import { recoverDepartureAlarmsAfterMutation } from "../../notification/departureAlarmMutationRecovery";
import { preserveLegacyCalendarImportMetadata } from "../calendarImportNotes";
import { getImportedTicket } from "../importedTicket";
import { resolveScheduleAlertModePayload } from "../scheduleAlertMode";
import { normalizeScheduleFormRange } from "../scheduleFormDate";
import { buildScheduleFormLocationName, buildScheduleFormPlace } from "../scheduleFormPlace";
import { hasPersistableScheduleRoute } from "../scheduleRouteTiming";
import { resolveDraftTiming } from "../resolveDraftTiming";
import { useScheduleStore } from "../store";
import { applyTravelPlanToScheduleItem } from "../travelPlanPresentation";
import type { ScheduleAlertMode, ScheduleCategory, ScheduleItem, TravelMode } from "../types";
import { getErrorMessage, hasCompletePersonalTravelPlanCoordinates } from "./scheduleEditPresentation";

type ScheduleEditMutationContext = {
    title: string;
    venue?: string;
    category?: ScheduleCategory;
    mutationPending: boolean;
    mutationPendingRef: MutableRefObject<boolean>;
    startDay: Date;
    startTime: Date;
    endDay: Date;
    endTime: Date;
    allDay: boolean;
    hasEndTime: boolean;
    originText: string;
    originAddress?: string;
    originLat?: number;
    originLng?: number;
    destinationText: string;
    destinationAddress?: string;
    destinationLat?: number;
    destinationLng?: number;
    departAt?: string;
    route: unknown;
    travelMinutes?: number;
    routeTimingTargetArrivalRef: MutableRefObject<string | undefined>;
    startReminderLead: number | null;
    notificationEnabled: boolean;
    notificationLeadMinutes: number;
    notificationIntervalMinutes: number;
    alertMode: ScheduleAlertMode;
    item: ScheduleItem;
    travelMode: TravelMode;
    canChangeCalendar: boolean;
    calendarId: number | null;
    notes: string;
    dispatch: ReturnType<typeof useScheduleStore>["dispatch"];
    markFormDirty: () => void;
    onSaved?: (previous: ScheduleItem, updated: ScheduleItem) => void;
    closeEditScreen: () => void;
    setMutationPending: Dispatch<SetStateAction<boolean>>;
    discardChanges: () => void;
    allowNavigationRef: MutableRefObject<boolean>;
    router: ReturnType<typeof useRouter>;
};

/** 검증된 편집 폼을 저장하거나 현재 일정을 삭제하는 두 가지 서버 변경 작업을 구성합니다. */
export function createScheduleEditMutations(context: ScheduleEditMutationContext) {
    const { startReminderLead, title, category, mutationPending, mutationPendingRef, startDay, startTime, endDay, endTime, allDay, hasEndTime, originText, originAddress, originLat, originLng, destinationText, destinationAddress, destinationLat, destinationLng, departAt, route, travelMinutes, routeTimingTargetArrivalRef, notificationEnabled, notificationLeadMinutes, notificationIntervalMinutes, alertMode, item, travelMode, canChangeCalendar, calendarId, notes, dispatch, markFormDirty, closeEditScreen, setMutationPending, discardChanges, allowNavigationRef, router } = context;
    // 수정된 입력값을 백엔드에 저장한 뒤 일정 저장소에 반영한다.
    /** 편집 폼을 검증해 공용 일정과 개인 이동 계획을 저장하고 알람 계획을 복구 동기화합니다. */
    const save = async () => {
        const t = title.trim();
        if (!t || !category || mutationPending || mutationPendingRef.current) return;

        const normalizedRange = normalizeScheduleFormRange({
            startDay,
            startTime,
            endDay,
            endTime,
            allDay,
            hasEndTime,
        });
        const nextOrigin = buildScheduleFormPlace({
            name: originText,
            address: originAddress,
            lat: originLat,
            lng: originLng,
        });
        const nextDestination = buildScheduleFormPlace({
            name: destinationText,
            address: destinationAddress,
            lat: destinationLat,
            lng: destinationLng,
        });
        const locationName = context.venue?.trim() || buildScheduleFormLocationName(nextOrigin, nextDestination);
        const nextStartAt = normalizedRange.startAt.toISOString();
        let commonUpdateSucceeded = false;
        try {
            mutationPendingRef.current = true;
            setMutationPending(true);
            const reconciledRouteTiming = await resolveDraftTiming({
                departAt, route, travelMinutes, plannedArrivalAt: routeTimingTargetArrivalRef.current,
                nextArrivalAt: nextStartAt, origin: nextOrigin, destination: nextDestination,
            });
            const finalTravelMinutes = reconciledRouteTiming.travelMinutes;
            const hasRoutePlan = hasPersistableScheduleRoute(reconciledRouteTiming.route, finalTravelMinutes, nextOrigin, nextDestination);
            const importedTicket = getImportedTicket(reconciledRouteTiming.route);
            const resolvedNotificationEnabled = hasRoutePlan && !normalizedRange.allDay && notificationEnabled;
            const resolvedNotificationLeadMinutes = resolvedNotificationEnabled ? notificationLeadMinutes : undefined;
            const resolvedNotificationIntervalMinutes = resolvedNotificationEnabled ? notificationIntervalMinutes : undefined;
            const resolvedAlertMode = resolveScheduleAlertModePayload({
                hasRoutePlan, notificationEnabled: resolvedNotificationEnabled, selectedMode: alertMode,
            });
            const personalTravelPlanPayload = (
                item.sharePermission != null && hasRoutePlan &&
                hasCompletePersonalTravelPlanCoordinates(nextOrigin) && hasCompletePersonalTravelPlanCoordinates(nextDestination)
            ) ? {
                travelMinutes: finalTravelMinutes,
                departAt: reconciledRouteTiming.departAt,
                travelMode,
                origin: nextOrigin,
                route: reconciledRouteTiming.route,
                notificationEnabled: resolvedNotificationEnabled,
                notificationLeadMinutes: resolvedNotificationLeadMinutes,
                notificationIntervalMinutes: resolvedNotificationIntervalMinutes,
                alertMode: resolvedAlertMode,
            } : undefined;
            const updated = await updateSchedule(item.id, {
                title: t,
                category: canChangeCalendar ? category : item.category,
                calendarId: canChangeCalendar ? calendarId : item.calendarId ?? null,
                calendarContentModeOverride: item.calendarContentModeOverride ?? null,
                startAt: nextStartAt,
                endAt: normalizedRange.endAt.toISOString(),
                hasEndTime: normalizedRange.hasEndTime,
                travelMode: hasRoutePlan ? travelMode : importedTicket ? "TRANSIT" : undefined,
                travelMinutes: hasRoutePlan ? finalTravelMinutes : undefined,
                departAt: hasRoutePlan ? reconciledRouteTiming.departAt : undefined,
                locationName,
                destination: nextDestination,
                origin: hasRoutePlan || importedTicket ? nextOrigin : undefined,
                notes: preserveLegacyCalendarImportMetadata(item.notes, notes),
                allDay: normalizedRange.allDay,
                route: hasRoutePlan ? reconciledRouteTiming.route : importedTicket
                    ? { schemaVersion: 3, importedTicket }
                    : undefined,
                routeSetupRequired: importedTicket ? !hasRoutePlan : undefined,
                startReminder: { enabled: startReminderLead !== null, leadMinutes: startReminderLead ?? 10 },
                notificationEnabled: resolvedNotificationEnabled,
                notificationLeadMinutes: resolvedNotificationLeadMinutes,
                notificationIntervalMinutes: resolvedNotificationIntervalMinutes,
                alertMode: resolvedAlertMode,
            });
            commonUpdateSucceeded = true;
            let savedItem = updated;
            dispatch({ type: "UPDATE_ITEM", item: updated });

            // New servers return the caller's own plan after committing the schedule and job
            // together. Avoid a second PUT (and a false partial failure) for that response.
            if (personalTravelPlanPayload && !(updated.personalTravelEnabled && updated.myTravelPlan)) {
                try {
                    const plan = await upsertMyScheduleTravelPlan(
                        item.id,
                        personalTravelPlanPayload,
                    );
                    savedItem = applyTravelPlanToScheduleItem(updated, plan);
                    dispatch({ type: "UPDATE_ITEM", item: savedItem });
                } catch {
                    markFormDirty();
                    try {
                        const refreshed = await getSchedule(item.id);
                        dispatch({ type: "UPDATE_ITEM", item: refreshed });
                    } catch {
                        // 공용 저장 응답은 이미 반영했다. 재조회 실패로 그 상태까지 되돌리지 않는다.
                    }
                    Alert.alert(
                        "일정은 저장했어요",
                        "출발 알림은 저장하지 못했어요. 다시 저장해 주세요.",
                    );
                    return;
                }
            }

            context.onSaved?.(item, savedItem);
            closeEditScreen();
        } catch (error) {
            // Older servers used the duplicate-account code for every database conflict.
            const message = error instanceof ApiResponseError && error.status === 409 && error.errorCode === "M009"
                ? "저장된 일정 정보와 충돌했어요. 일정을 다시 열어 확인해 주세요."
                : getErrorMessage(error);
            Alert.alert("일정 수정 실패", message);
        } finally {
            if (commonUpdateSucceeded) {
                await recoverDepartureAlarmsAfterMutation();
            }
            mutationPendingRef.current = false;
            setMutationPending(false);
        }
    };

    // 현재 일정을 삭제하고 이전 화면으로 돌아간다.
    /** 사용자 확인 후 일정을 삭제하고 저장소·알람·탐색 상태를 순서대로 정리합니다. */
    const remove = () => {
        if (mutationPending || mutationPendingRef.current) return;
        Alert.alert("일정을 삭제할까요?", "삭제한 일정은 되돌릴 수 없어요.", [
            { text: "취소", style: "cancel" },
            {
                text: "삭제",
                style: "destructive",
                onPress: async () => {
                    try {
                        if (mutationPendingRef.current) return;
                        mutationPendingRef.current = true;
                        setMutationPending(true);
                        await deleteSchedule(item.id);
                        await recoverDepartureAlarmsAfterMutation();
                        discardChanges();
                        allowNavigationRef.current = true;
                        router.replace("/schedule");
                        setTimeout(() => {
                            dispatch({ type: "DELETE_ITEM", id: item.id });
                        }, 0);
                    } catch (error) {
                        Alert.alert("일정 삭제 실패", getErrorMessage(error));
                    } finally {
                        mutationPendingRef.current = false;
                        setMutationPending(false);
                    }
                },
            },
        ]);
    };

    return { save, remove };
}
