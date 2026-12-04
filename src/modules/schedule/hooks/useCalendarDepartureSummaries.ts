import { useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";

import { getScheduleDepartureSummaries } from "../../../api/schedule";
import { useAuth } from "../../auth/AuthContext";
import { getScheduleFocusDay } from "../calendarNavigation";
import { getActiveCalendarScheduleCacheMemberId } from "../calendarScheduleCache";
import type { ScheduleDepartureSummary, ScheduleItem } from "../types";

const CALENDAR_DEPARTURE_REFRESH_MS = 60_000;

type DepartureSummaries = {
    scope: string;
    entries: Map<string, ScheduleDepartureSummary>;
};

export function useCalendarDepartureSummaries(
    items: ScheduleItem[],
    firstDay: string,
    lastDay: string,
    focused: boolean,
): ScheduleItem[] {
    const { isAuthenticated } = useAuth();
    const memberId = isAuthenticated ? getActiveCalendarScheduleCacheMemberId() : null;
    const [summaries, setSummaries] = useState<DepartureSummaries>();
    const scope = useMemo(() => {
        if (memberId === null || !focused) return "";
        const now = Date.now();
        const revisions = items
            .filter(item => {
                const day = getScheduleFocusDay(item.startAt);
                const mode = item.myTravelPlan?.travelMode ?? item.travelMode;
                return day !== null && day >= firstDay && day <= lastDay &&
                    !item.allDay && item.notificationEnabled !== false &&
                    (mode === "TRANSIT" || mode === "CAR") &&
                    /^[1-9][0-9]*$/.test(item.id) && Date.parse(item.startAt) > now;
            })
            .map(item => [item.id, item.startAt, item.updatedAt, item.myTravelPlan?.updatedAt, item.departAt] as const)
            .sort((first, second) => first[0].localeCompare(second[0]));
        return revisions.length ? JSON.stringify(revisions) : "";
    }, [firstDay, lastDay, focused, items, memberId]);
    const accountScope = scope ? `${memberId}:${scope}` : "";

    useEffect(() => {
        if (!scope || memberId === null) return;
        const revisions: [string, string, string | null, string | null, string | null][] = JSON.parse(scope);
        let pending: AbortController | undefined;

        function refresh() {
            if (pending || AppState.currentState !== "active" ||
                getActiveCalendarScheduleCacheMemberId() !== memberId) return;
            const now = Date.now();
            const ids = revisions.filter(([, startAt]) => Date.parse(startAt) > now).map(([id]) => id);
            const controller = new AbortController();
            pending = controller;
            const canApply = () => !controller.signal.aborted &&
                getActiveCalendarScheduleCacheMemberId() === memberId;
            getScheduleDepartureSummaries(ids, controller.signal)
                .then(data => {
                    if (canApply()) {
                        setSummaries({ scope: accountScope, entries: new Map(data.map(value => [String(value.scheduleId), value])) });
                    }
                })
                .catch(() => {
                    if (canApply()) {
                        setSummaries(previous => previous?.scope === accountScope ? {
                            scope: accountScope,
                            entries: new Map(Array.from(previous.entries, ([id, value]) => [id, { ...value, travelMinutes: null }])),
                        } : previous);
                    }
                })
                .finally(() => {
                    if (pending === controller) pending = undefined;
                });
        }

        function cancelRefresh() {
            pending?.abort();
            pending = undefined;
        }

        const appState = AppState.addEventListener("change", state => {
            if (state === "active") refresh();
            else cancelRefresh();
        });
        refresh();
        const timer = setInterval(refresh, CALENDAR_DEPARTURE_REFRESH_MS);
        return () => {
            appState.remove();
            clearInterval(timer);
            cancelRefresh();
        };
    }, [accountScope, memberId, scope]);

    return useMemo(() => {
        if (!accountScope || summaries?.scope !== accountScope || summaries.entries.size === 0) return items;
        return items.map(item => {
            const departureSummary = summaries.entries.get(item.id);
            return departureSummary ? { ...item, departureSummary } : item;
        });
    }, [accountScope, items, summaries]);
}
