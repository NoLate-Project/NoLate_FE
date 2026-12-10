import {
    getCategorySharePermissionLabel,
    getScheduleShareBadgeLabel,
} from "../src/modules/share/sharePermissionPresentation";

describe("share permission presentation", () => {
    test.each([
        ["VIEWER", "공유 일정, 보기 전용", "보기 전용"],
        ["COMMENTER", "공유 일정, 보기 전용", "보기 전용"],
        ["EDITOR", "공유 일정, 편집 가능", "편집 가능"],
        ["OWNER", "공유 일정, 소유자", "소유자"],
    ] as const)("reflects %s instead of collapsing permissions", (permission, schedule, category) => {
        expect(getScheduleShareBadgeLabel(permission)).toBe(schedule);
        expect(getCategorySharePermissionLabel(permission)).toBe(category);
    });

    test("keeps a safe legacy fallback when permission metadata is absent", () => {
        expect(getScheduleShareBadgeLabel()).toBe("공유됨");
        expect(getCategorySharePermissionLabel()).toBe("공유 권한");
    });
});
