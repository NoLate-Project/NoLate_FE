import type { ScheduleCalendarMember, ScheduleCalendarRole } from "../../api/scheduleCalendars";
import { publicAccountText } from "../../modules/auth/accountDisplay";

/** 캘린더 권한 코드를 멤버 목록에 표시할 짧은 한글 레이블로 변환합니다. */
export function roleLabel(role: ScheduleCalendarRole) {
    if (role === "OWNER") return "소유자";
    if (role === "CO_OWNER") return "공동 소유자";
    if (role === "EDITOR") return "편집";
    return "보기";
}

export function calendarMemberLabel(member: ScheduleCalendarMember) {
    return publicAccountText(member.name) || publicAccountText(member.email) || `회원 #${member.memberId}`;
}
