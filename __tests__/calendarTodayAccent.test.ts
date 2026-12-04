import {
    CALENDAR_TODAY_ACCENT,
    getCalendarTodayAccent,
    getCalendarTodayBadge,
} from "../src/modules/schedule/components/calendar/calendarTodayAccent";

describe("calendar today accent", () => {
    test("년·월·일 화면이 같은 NoLate 파랑을 사용한다", () => {
        expect(getCalendarTodayAccent("light")).toBe("#2979FF");
        expect(getCalendarTodayAccent("dark")).toBe("#4B9DFF");
        expect(CALENDAR_TODAY_ACCENT).toEqual({
            light: "#2979FF",
            dark: "#4B9DFF",
        });
    });

    test.each(["light", "dark"] as const)("오늘과 선택한 오늘이 각각 읽히는 대비를 갖는다 (%s)", mode => {
        const luminance = (hex: string) => [0.2126, 0.7152, 0.0722]
            .reduce((sum, weight, i) => {
                const channel = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
                return sum + weight * (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
            }, 0);
        const idle = getCalendarTodayBadge(mode, false);
        const selected = getCalendarTodayBadge(mode, true);
        expect(idle.backgroundColor).not.toBe(selected.backgroundColor);
        for (const { backgroundColor, textColor } of [idle, selected]) {
            const values = [luminance(backgroundColor), luminance(textColor)].sort((a, b) => b - a);
            expect((values[0] + 0.05) / (values[1] + 0.05)).toBeGreaterThanOrEqual(4.5);
        }
    });
});
