const { readFileSync } = require("fs") as {
    readFileSync: (path: string, encoding: string) => string;
};

export {};

const readSources = (paths: string[]) =>
    paths.map((path) => readFileSync(path, "utf8")).join("\n");
const addFormSource = readSources([
    "src/modules/schedule/components/form/ScheduleAddModal.tsx",
    "src/modules/schedule/components/form/useScheduleAddModalController.tsx",
    "src/modules/schedule/components/form/scheduleAddModalModel.ts",
]);
const editFormSource = readSources([
    "src/modules/schedule/screens/ScheduleEditScreen.tsx",
    "src/modules/schedule/screens/useScheduleEditScreen.ts",
    "src/modules/schedule/screens/useScheduleEditRemoteData.ts",
    "src/modules/schedule/screens/scheduleEditMutations.ts",
]);

describe("schedule form calendar simplicity", () => {
    test("new schedules use the supplied writable calendars without fetching or managing them", () => {
        expect(addFormSource).toContain("ScheduleCalendarSelectBox");
        expect(addFormSource).toContain("calendars={writableCalendars}");
        expect(addFormSource).not.toContain("getScheduleCalendars");
        expect(addFormSource).not.toContain("onManageCalendars");
        expect(addFormSource).toContain("calendarId: category.calendarId ?? calendarId");
        expect(addFormSource).toContain("calendarContentModeOverride: null");
    });

    test("editing respects calendar move permissions and keeps categories scoped", () => {
        expect(editFormSource).toContain("ScheduleCalendarSelectBox");
        expect(editFormSource).toContain("getScheduleCalendars");
        expect(editFormSource).toContain("isCategoryInCalendarScope");
        expect(editFormSource).toContain("locked={!canChangeCalendar}");
        expect(editFormSource).toContain("canChangeCalendar ? calendarId : item.calendarId ?? null");
        expect(editFormSource).toContain(
            "calendarContentModeOverride: item.calendarContentModeOverride ?? null",
        );
    });
});
