jest.mock("../src/modules/auth/authStorage", () => ({ getAuthMember: () => Promise.resolve({ id: 5 }) }));
import AsyncStorage from "@react-native-async-storage/async-storage";
import { consumeRoutePlannerResult, setRoutePlannerInitial, setRoutePlannerResult } from "../src/modules/schedule/routePlannerSession";
import { newRouteArrivalLead, readCalendarArrivalLead, saveCalendarArrivalLead, readArrivalLeadPreference, saveArrivalLeadPreference } from "../src/modules/schedule/arrivalLeadPreference";

const mockCreateSchedule = jest.fn();
const mockRecoverDepartureAlarmsAfterMutation = jest.fn();

jest.mock("../src/api/schedule", () => ({
    createSchedule: (...args: unknown[]) => mockCreateSchedule(...args),
}));
jest.mock("../src/modules/notification/departureAlarmMutationRecovery", () => ({
    recoverDepartureAlarmsAfterMutation: () =>
        mockRecoverDepartureAlarmsAfterMutation(),
}));

import { createScheduleForAddItem } from "../src/modules/schedule/scheduleCreateMutation";
import type { SchedulePayload } from "../src/api/schedule";
import type { ScheduleItem } from "../src/modules/schedule/types";

const payload: SchedulePayload = {
    title: "공통 등록 경로",
    startAt: "2099-07-29T03:00:00Z",
    endAt: "2099-07-29T04:00:00Z",
    category: { id: "1", title: "업무", color: "#2979FF" },
};

const createdItem: ScheduleItem = {
    ...payload,
    id: "41",
};

describe("manual and Quick schedule add-item mutation", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockRecoverDepartureAlarmsAfterMutation.mockResolvedValue(undefined);
    });

    it("returns the created item after exactly one recovery", async () => {
        mockCreateSchedule.mockResolvedValue(createdItem);

        await expect(createScheduleForAddItem(payload)).resolves.toBe(createdItem);

        expect(mockCreateSchedule).toHaveBeenCalledTimes(1);
        expect(mockCreateSchedule).toHaveBeenCalledWith(payload);
        expect(mockRecoverDepartureAlarmsAfterMutation).toHaveBeenCalledTimes(1);
        expect(mockCreateSchedule.mock.invocationCallOrder[0])
            .toBeLessThan(mockRecoverDepartureAlarmsAfterMutation.mock.invocationCallOrder[0]);
    });

    it("does not recover and preserves the original error when creation fails", async () => {
        const creationError = new Error("create failed");
        mockCreateSchedule.mockRejectedValue(creationError);

        await expect(createScheduleForAddItem(payload)).rejects.toBe(creationError);

        expect(mockRecoverDepartureAlarmsAfterMutation).not.toHaveBeenCalled();
    });
});

test.each(["CAR", "TRANSIT"] as const)("new %s plans use the member preference without changing the appointment", async travelMode => {
    mockCreateSchedule.mockResolvedValue(createdItem);
    await AsyncStorage.clear();
    expect(await readArrivalLeadPreference(5)).toBe(10);
    const trip = { ...payload, travelMode, travelMinutes: 20 };
    await createScheduleForAddItem(trip);
    expect(mockCreateSchedule).toHaveBeenLastCalledWith(expect.objectContaining({
        startAt: payload.startAt, departAt: "2099-07-29T02:30:00.000Z", route: { arrivalLeadMinutes: 10, departureCheckMode: "once" },
    }));
    await saveArrivalLeadPreference(5, 5);
    expect(await readArrivalLeadPreference(6)).toBe(10);
    await createScheduleForAddItem(trip);
    expect(mockCreateSchedule).toHaveBeenLastCalledWith(expect.objectContaining({
        departAt: "2099-07-29T02:35:00.000Z", route: { arrivalLeadMinutes: 5, departureCheckMode: "once" },
    }));
    const chosen = { ...trip, departAt: "2099-07-29T02:30:00.000Z", route: { arrivalLeadMinutes: 10 } };
    await createScheduleForAddItem(chosen);
    expect(mockCreateSchedule).toHaveBeenLastCalledWith(chosen);
});

test("calendar defaults are per member, independent of the profile default and resettable", async () => {
    await AsyncStorage.clear();
    await saveArrivalLeadPreference(5, 5);
    await saveCalendarArrivalLead(5, 21, 150);
    await saveCalendarArrivalLead(5, null, 0);
    expect(await readCalendarArrivalLead(6, 21)).toBeUndefined();
    expect(await newRouteArrivalLead(undefined, 21)).toBe(150);
    expect(await newRouteArrivalLead(undefined, 22)).toBe(5);
    expect(await newRouteArrivalLead(undefined, null)).toBe(0);
    expect(await newRouteArrivalLead({ arrivalLeadMinutes: 0 }, 21)).toBe(0);
    expect(await newRouteArrivalLead({ arrivalLeadMinutes: 150 }, null)).toBe(150);
    await saveCalendarArrivalLead(5, 21, null);
    expect(await newRouteArrivalLead(undefined, 21)).toBe(5);
    expect(await newRouteArrivalLead(undefined, null)).toBe(0);
    await expect(saveCalendarArrivalLead(5, 21, 721)).rejects.toThrow(RangeError);
});

test.each(["CAR", "TRANSIT"] as const)("a %s alarm draft follows the final calendar until explicitly overridden", async travelMode => {
    await AsyncStorage.clear();
    mockCreateSchedule.mockResolvedValue(createdItem);
    await saveCalendarArrivalLead(5, 21, 150);
    const trip = { ...payload, calendarId: 21, travelMode, notificationEnabled: true };
    const id = "draft-" + travelMode;
    const route = { departureAlarmOnly: true, departureCheckMode: "once", arrivalLeadMinutes: 10 };
    setRoutePlannerInitial(id, { calendarId: null, targetArrivalAt: payload.startAt, travelMode });
    setRoutePlannerResult(id, { travelMode, route, inheritArrivalLead: true });
    await createScheduleForAddItem({ ...trip, route: consumeRoutePlannerResult(id)?.route });
    expect(mockCreateSchedule).toHaveBeenLastCalledWith(expect.objectContaining({
        startAt: payload.startAt, route: { ...route, arrivalLeadMinutes: 150 },
    }));
    setRoutePlannerResult(id, { travelMode, route, arrivalLeadMinutes: 0 });
    await createScheduleForAddItem({ ...trip, route: consumeRoutePlannerResult(id)?.route });
    expect(mockCreateSchedule).toHaveBeenLastCalledWith(expect.objectContaining({
        startAt: payload.startAt, route: { ...route, arrivalLeadMinutes: 0 },
    }));
    expect(await newRouteArrivalLead(undefined, 21)).toBe(150);
});

test("a long lead can cross midnight and is applied only once", async () => {
    await AsyncStorage.clear();
    await saveCalendarArrivalLead(5, 21, 150);
    await createScheduleForAddItem({ ...payload, startAt: "2099-07-29T01:00:00Z", calendarId: 21, travelMode: "CAR", travelMinutes: 20 });
    expect(mockCreateSchedule).toHaveBeenLastCalledWith(expect.objectContaining({
        startAt: "2099-07-29T01:00:00Z", departAt: "2099-07-28T22:10:00.000Z",
        route: { arrivalLeadMinutes: 150, departureCheckMode: "once" },
    }));
});
