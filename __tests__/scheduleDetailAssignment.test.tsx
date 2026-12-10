import React from "react";
import { Alert, Text, View } from "react-native";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { apiPatch } from "../src/api/api";
import { ApiResponseError } from "../src/api/response";
import { updateScheduleAssignment } from "../src/api/schedule";
import { getScheduleCalendars, type ScheduleCalendar } from "../src/api/scheduleCalendars";
import { getScheduleCategoriesFromApi } from "../src/api/scheduleCategories";
import { upsertCalendarScheduleCacheItem } from "../src/modules/schedule/calendarScheduleCache";
import ScheduleAssignmentRows from "../src/modules/schedule/components/detail/ScheduleAssignmentRows";
import { clearScheduleCalendarMemoryCache, setScheduleCalendarMemoryCache } from "../src/modules/schedule/scheduleCalendarMemoryCache";
import { emitScheduleMutation } from "../src/modules/schedule/scheduleMutationEvents";
import { recordStartReminderMutation } from "../src/modules/schedule/startReminder/runtime";
import type { ScheduleItem } from "../src/modules/schedule/types";
import { ThemeProvider } from "../src/modules/theme/ThemeContext";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 54, bottom: 34, left: 0, right: 0 }) }));
jest.mock("../src/modules/performance/useSystemReduceMotion", () => ({ useSystemReduceMotion: () => true }));
jest.mock("../src/modules/schedule/components/calendar/CalendarGlassSurface", () => require("react-native").View);
jest.mock("../src/ui/LoadingIndicator", () => () => null);
jest.mock("../src/api/api", () => ({ apiPatch: jest.fn() }));
jest.mock("../src/api/scheduleCalendars", () => ({ getScheduleCalendars: jest.fn() }));
jest.mock("../src/api/scheduleCategories", () => ({ getScheduleCategoriesFromApi: jest.fn() }));
jest.mock("../src/modules/schedule/calendarScheduleCache", () => ({ upsertCalendarScheduleCacheItem: jest.fn() }));
jest.mock("../src/modules/schedule/scheduleMutationEvents", () => ({ emitScheduleMutation: jest.fn() }));
jest.mock("../src/modules/schedule/startReminder/runtime", () => ({ recordStartReminderMutation: jest.fn() }));

const calendar = (id: number, myRole: ScheduleCalendar["myRole"]): ScheduleCalendar => ({
    id, title: `캘린더 ${id}`, myRole, defaultContentMode: "SCHEDULE_ONLY", color: "#169564", ownerMemberId: 7,
    status: "ACTIVE", memberCount: 2, routeReminderEnabled: false,
});
const calendars = [calendar(51, "CO_OWNER"), calendar(52, "EDITOR"), calendar(53, "VIEWER"),
    { ...calendar(54, "OWNER"), status: "ARCHIVED" as const }, calendar(55, "OWNER")];
const category = (id: string, calendarId: number | null) => ({ id, calendarId, title: `분류 ${id}`, color: "#9562DD" });
const categories = [category("71", null), category("72", 51), category("73", 51), category("74", 52),
    { ...category("75", 51), shared: true, sharePermission: "VIEWER" as const }];
const item: ScheduleItem = {
    id: "88", calendarId: 51, category: categories[1], title: "공연 리허설",
    startAt: "2026-12-12T03:30:00Z", endAt: "2026-12-12T04:30:00Z", sharePermission: "EDITOR", canMoveSchedule: true,
};

describe("일정 상세 바로 선택", () => {
    let renderer: ReactTestRenderer;
    const save = jest.fn(async (_calendarId: number | null, _categoryId: string) => undefined);
    const reload = jest.fn();
    const byId = (testID: string) => renderer.root.findByProps({ testID });
    const missing = (testID: string) => expect(renderer.root.findAllByProps({ testID })).toHaveLength(0);
    const press = async (id: string) => { await act(async () => { await byId(id).props.onPress(); }); };
    const open = async (editable = true) => {
        await act(async () => {
            renderer = TestRenderer.create(<ThemeProvider>
                <ScheduleAssignmentRows item={item} onChange={editable ? save : undefined} onRefresh={reload} />
            </ThemeProvider>);
        });
        for (const row of renderer.root.findAllByType(View)) {
            if (row.props.testID === "detail-calendar" || row.props.testID === "detail-category") {
                row.instance.measureInWindow = (cb: (...args: number[]) => void) => cb(40, 180, 150, 48);
            }
        }
    };
    beforeEach(() => {
        jest.clearAllMocks();
        setScheduleCalendarMemoryCache(calendars);
        jest.mocked(getScheduleCalendars).mockResolvedValue(calendars);
        jest.mocked(getScheduleCategoriesFromApi).mockResolvedValue(categories);
    });
    afterEach(async () => {
        if (renderer) await act(async () => renderer.unmount());
        clearScheduleCalendarMemoryCache();
        jest.restoreAllMocks();
    });

    it("이동 권한이 없으면 이름은 표시하고 선택 동작은 숨긴다", async () => {
        await open(false);
        for (const id of ["detail-calendar", "detail-category"]) expect(byId(id).props.onPress).toBeUndefined();
        expect(renderer.root.findByProps({ children: "캘린더 51" })).toBeTruthy();
        expect(getScheduleCategoriesFromApi).not.toHaveBeenCalled();
    });

    it("현 캘린더의 쓰기 가능한 카테고리만 표시하고 바로 적용한다", async () => {
        await open();
        await press("detail-category");
        expect(byId("assignment-category-72").props.accessibilityState.checked).toBe(true);
        for (const id of ["71", "74", "75"]) missing(`assignment-category-${id}`);
        await press("assignment-category-73");
        expect(save).toHaveBeenCalledWith(51, "73");
        missing("assignment-close");
    });

    it("현재 항목을 다시 선택하거나 메뉴 밖을 누르면 저장하지 않는다", async () => {
        await open();
        await press("detail-category");
        await press("assignment-category-72");
        missing("assignment-close");
        await press("detail-calendar");
        await press("assignment-calendar-51");
        missing("assignment-close");
        await press("detail-calendar");
        await press("assignment-calendar-52");
        await press("assignment-close");
        expect(save).not.toHaveBeenCalled();
    });

    it("새 공유 캘린더와 분류를 고른 뒤 공개 대상을 확인하면 한 번만 저장한다", async () => {
        await open();
        await press("detail-calendar");
        missing("assignment-calendar-53");
        missing("assignment-calendar-54");
        await press("assignment-calendar-52");
        missing("assignment-category-72");
        expect(byId("assignment-category-74").props.accessibilityState.checked).toBe(false);
        await press("assignment-category-74");
        expect(save).not.toHaveBeenCalled();
        expect(renderer.root.findAllByType(Text).some(n => String(n.props.children).includes("캘린더 52’ 멤버"))).toBe(true);
        const confirm = byId("assignment-confirm").props.onPress;
        await act(async () => { await Promise.all([confirm(), confirm()]); });
        expect(save).toHaveBeenCalledTimes(1);
        expect(save).toHaveBeenCalledWith(52, "74");
    });

    it("개인 일정으로 옮길 때도 자동으로 첫 분류를 선택하지 않는다", async () => {
        await open();
        await press("detail-calendar");
        await press("assignment-calendar-personal");
        expect(save).not.toHaveBeenCalled();
        await press("assignment-category-71");
        expect(save).toHaveBeenCalledWith(null, "71");
    });

    it("빈 캘린더에서는 다른 캘린더를 다시 선택할 수 있다", async () => {
        await open();
        await press("detail-calendar");
        await press("assignment-calendar-55");
        expect(renderer.root.findByProps({ children: "선택할 수 있는 카테고리가 없어요." })).toBeTruthy();
        await act(async () => renderer.root.findByProps({ accessibilityLabel: "캘린더 다시 선택" }).props.onPress());
        expect(byId("assignment-calendar-51").props.accessibilityState.checked).toBe(true);
        expect(save).not.toHaveBeenCalled();
    });

    it("저장 실패 시 선택한 값을 덮어쓰지 않고 같은 메뉴에서 다시 시도할 수 있다", async () => {
        save.mockRejectedValueOnce(new Error("network error"));
        await open();
        await press("detail-category");
        await press("assignment-category-73");
        expect(byId("assignment-category-72").props.accessibilityState.checked).toBe(true);
        await press("assignment-category-73");
        expect(save).toHaveBeenCalledTimes(2);
    });

    it.each([403, 409])("권한이나 분류가 달라지면 메뉴를 닫고 새 일정을 불러온다 (%s)", async status => {
        const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
        save.mockRejectedValueOnce(new ApiResponseError("거부", { status }));
        await open();
        await press("detail-category");
        await press("assignment-category-73");
        expect(alert).toHaveBeenCalledTimes(1);
        expect(reload).toHaveBeenCalledTimes(1);
        missing("assignment-close");
    });

    it("네 가지 분류 정보만 전송하고 성공한 응답으로 일정과 알림을 갱신한다", async () => {
        const updated = { ...item, calendarId: null, category: categories[0] };
        jest.mocked(apiPatch).mockResolvedValue({ success: true, data: { ...updated, id: 88 } });
        expect(await updateScheduleAssignment(item, null, "71")).toEqual(updated);
        expect(apiPatch).toHaveBeenCalledWith("/api/schedules/88/assignment", {
            calendarId: null, categoryId: "71", previousCalendarId: 51, previousCategoryId: "72",
        });
        expect(upsertCalendarScheduleCacheItem).toHaveBeenCalledWith(updated);
        expect(recordStartReminderMutation).toHaveBeenCalledWith(updated);
        expect(emitScheduleMutation).toHaveBeenCalledTimes(1);
    });

    it("저장이 거부되면 로컬 일정과 예약을 바꾸지 않는다", async () => {
        jest.mocked(apiPatch).mockResolvedValue({ success: false, errorCode: "S016" });
        await expect(updateScheduleAssignment(item, 51, "73")).rejects.toMatchObject({ errorCode: "S016" });
        expect(upsertCalendarScheduleCacheItem).not.toHaveBeenCalled();
        expect(recordStartReminderMutation).not.toHaveBeenCalled();
        expect(emitScheduleMutation).not.toHaveBeenCalled();
    });
});
