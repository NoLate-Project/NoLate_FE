import {
    canChangePresentedScheduleCalendar,
    canDeletePresentedSchedule,
    canEditPresentedSchedule,
    canManagePresentedSchedule,
} from "../src/modules/schedule/schedulePermissions";
import type { ScheduleItem, ScheduleSharePermission } from "../src/modules/schedule/types";

const schedule = (sharePermission?: ScheduleSharePermission): ScheduleItem => ({
    id: "1",
    ownerMemberId: 10,
    title: "공유 일정",
    startAt: "2026-08-10T04:30:00.000Z",
    endAt: "2026-08-10T04:30:00.000Z",
    category: { id: "1", title: "업무", color: "#f44336" },
    sharePermission,
});

describe("schedule permissions", () => {
    test("오너와 공유 편집자만 일정을 수정할 수 있다", () => {
        expect(canEditPresentedSchedule(schedule(), true)).toBe(true);
        expect(canEditPresentedSchedule(schedule("EDITOR"), false)).toBe(true);
        expect(canEditPresentedSchedule(schedule("OWNER"), false)).toBe(true);
        expect(canEditPresentedSchedule(schedule("VIEWER"), false)).toBe(false);
        expect(canEditPresentedSchedule(schedule("COMMENTER"), false)).toBe(false);
    });

    test("삭제는 현재 리소스 소유자와 공유 편집자에게 허용한다", () => {
        expect(canDeletePresentedSchedule(schedule(), 10)).toBe(true);
        expect(canDeletePresentedSchedule(schedule("OWNER"), 10)).toBe(true);
        expect(canDeletePresentedSchedule(schedule("EDITOR"), 10)).toBe(true);
        expect(canDeletePresentedSchedule(schedule("OWNER"), 20)).toBe(true);
        expect(canDeletePresentedSchedule(schedule("EDITOR"), 20)).toBe(true);
        expect(canDeletePresentedSchedule(schedule("VIEWER"), 10)).toBe(false);
        expect(canDeletePresentedSchedule(schedule("VIEWER"), 20)).toBe(false);
    });

    test("작성자 정보가 없는 구버전 개인 및 편집 가능 일정의 삭제 동작을 유지한다", () => {
        const legacyPersonal = { ...schedule(), ownerMemberId: undefined };
        const legacyShared = { ...schedule("OWNER"), ownerMemberId: undefined };

        expect(canDeletePresentedSchedule(legacyPersonal, 20)).toBe(true);
        expect(canDeletePresentedSchedule(legacyShared, 20)).toBe(true);
    });

    test("공동 소유자의 일정 이동 권한은 직접 공유 관리 권한과 분리한다", () => {
        const coOwner = { ...schedule("EDITOR"), calendarId: 21, canMoveSchedule: true };
        expect(canChangePresentedScheduleCalendar(coOwner, 20)).toBe(true);
        expect(canManagePresentedSchedule(coOwner, 20)).toBe(false);
        expect(canChangePresentedScheduleCalendar({ ...coOwner, canMoveSchedule: false }, 20)).toBe(false);
    });

    test("이동 권한 필드가 없는 응답은 현재 리소스 OWNER에게만 이동을 허용한다", () => {
        expect(canChangePresentedScheduleCalendar(schedule("OWNER"), 10)).toBe(true);
        expect(canChangePresentedScheduleCalendar(schedule("EDITOR"), 10)).toBe(false);
        expect(canChangePresentedScheduleCalendar(schedule("OWNER"), 20)).toBe(false);
        expect(canChangePresentedScheduleCalendar(schedule("EDITOR"), 20)).toBe(false);
    });

    test("작성자 정보가 없는 구버전 공유 일정은 캘린더 이동을 막는다", () => {
        const legacyPersonal = { ...schedule(), ownerMemberId: undefined };
        const legacyShared = { ...schedule("EDITOR"), ownerMemberId: undefined };

        expect(canChangePresentedScheduleCalendar(legacyPersonal, 20)).toBe(true);
        expect(canChangePresentedScheduleCalendar(legacyShared, 20)).toBe(false);
        expect(canChangePresentedScheduleCalendar({
            ...schedule("OWNER"),
            ownerMemberId: undefined,
        }, 20)).toBe(false);
    });
});
