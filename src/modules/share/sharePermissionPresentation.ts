import type { ScheduleSharePermission } from "../schedule/types";

export function getScheduleShareBadgeLabel(
    permission?: ScheduleSharePermission,
): string {
    switch (permission) {
        case "OWNER":
            return "공유 일정, 소유자";
        case "EDITOR":
            return "공유 일정, 편집 가능";
        case "COMMENTER":
            return "공유 일정, 보기 전용";
        case "VIEWER":
            return "공유 일정, 보기 전용";
        default:
            return "공유됨";
    }
}

export function getCategorySharePermissionLabel(
    permission?: ScheduleSharePermission,
): string {
    switch (permission) {
        case "OWNER":
            return "소유자";
        case "EDITOR":
            return "편집 가능";
        case "COMMENTER":
            return "보기 전용";
        case "VIEWER":
            return "보기 전용";
        default:
            return "공유 권한";
    }
}
