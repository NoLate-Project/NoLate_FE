export const CALENDAR_TODAY_ACCENT = {
    light: "#2979FF",
    dark: "#4B9DFF",
} as const;

export function getCalendarTodayAccent(mode: "light" | "dark"): string {
    return CALENDAR_TODAY_ACCENT[mode];
}

const CALENDAR_TODAY_BADGE = {
    light: {
        selected: { backgroundColor: "#205DD1", textColor: "#FFFFFF" },
        idle: { backgroundColor: "#ECF3FF", textColor: "#2054A7" },
    },
    dark: {
        selected: { backgroundColor: CALENDAR_TODAY_ACCENT.dark, textColor: "#091A30" },
        idle: { backgroundColor: "#18314F", textColor: "#A9CEFF" },
    },
} as const;

export function getCalendarTodayBadge(mode: "light" | "dark", selected: boolean) {
    return CALENDAR_TODAY_BADGE[mode][selected ? "selected" : "idle"];
}
