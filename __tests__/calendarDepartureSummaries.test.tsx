import React from "react";
import { AppState } from "react-native";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { getScheduleDepartureSummaries } from "../src/api/schedule";
import { getActiveCalendarScheduleCacheMemberId } from "../src/modules/schedule/calendarScheduleCache";
import { useCalendarDepartureSummaries } from "../src/modules/schedule/hooks/useCalendarDepartureSummaries";
import type { ScheduleDepartureSummary, ScheduleItem } from "../src/modules/schedule/types";

jest.mock("../src/api/schedule", () => ({ getScheduleDepartureSummaries: jest.fn() }));
jest.mock("../src/modules/auth/AuthContext", () => ({ useAuth: () => ({ isAuthenticated: true }) }));
jest.mock("../src/modules/schedule/calendarScheduleCache", () => ({
    getActiveCalendarScheduleCacheMemberId: jest.fn(),
}));

test.each(["CAR", "TRANSIT"] as const)("%s 달력은 현재 계정과 날짜만 갱신하고 조회 실패 뒤에도 이전 출발시각을 보존한다", async travelMode => {
    const read = jest.mocked(getScheduleDepartureSummaries);
    read.mockReset();
    const memberId = jest.mocked(getActiveCalendarScheduleCacheMemberId);
    const originalAppState = AppState.currentState;
    const items: ScheduleItem[] = [{
        id: "363", title: "검증 일정", startAt: "2026-12-02T14:25:00", endAt: "2026-12-02T15:00:00",
        category: { id: "category", title: "약속", color: "#ff3b30" }, travelMode,
        notificationEnabled: true, departAt: "2026-12-02T13:50:00", travelMinutes: 35,
    }];
    const earlier: ScheduleDepartureSummary = {
        scheduleId: 363, targetArrivalAt: items[0].startAt,
        recommendedDepartureAt: "2026-12-02T13:47:00", travelMinutes: 37,
    };
    let displayed: ScheduleItem[] = [];
    let screen: ReactTestRenderer | undefined;
    function Calendar({ day = "2026-12-02" }: { day?: string }) {
        displayed = useCalendarDepartureSummaries(items, day, day, true);
        return null;
    }

    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-02T13:40:00"));
    AppState.currentState = "active";
    memberId.mockReturnValue(296);
    try {
        read.mockResolvedValueOnce([earlier]);
        await act(async () => { screen = TestRenderer.create(<Calendar />); });
        expect(read.mock.calls[0][0]).toEqual(["363"]);
        expect(displayed[0].departureSummary).toEqual(earlier);
        expect(items[0].departAt).toBe("2026-12-02T13:50:00");

        read.mockRejectedValueOnce(new Error("offline"));
        await act(async () => { jest.advanceTimersByTime(60_000); });
        expect(displayed[0].departureSummary).toEqual({ ...earlier, travelMinutes: null });

        let finishRead!: (summaries: ScheduleDepartureSummary[]) => void;
        read.mockReturnValueOnce(new Promise(resolve => { finishRead = resolve; }));
        await act(async () => { jest.advanceTimersByTime(60_000); });
        const oldSignal = read.mock.calls[2][1];
        memberId.mockReturnValue(297);
        read.mockResolvedValueOnce([]);
        await act(async () => { screen?.update(<Calendar />); });
        expect(oldSignal.aborted).toBe(true);
        await act(async () => { finishRead([earlier]); });
        expect(displayed).toBe(items);

        await act(async () => { screen?.update(<Calendar day="2026-12-03" />); });
        await act(async () => { jest.advanceTimersByTime(60_000); });
        expect(read).toHaveBeenCalledTimes(4);
    } finally {
        await act(async () => { screen?.unmount(); });
        AppState.currentState = originalAppState;
        jest.useRealTimers();
    }
});
