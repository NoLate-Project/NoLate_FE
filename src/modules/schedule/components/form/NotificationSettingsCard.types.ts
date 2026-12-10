import type { ScheduleAlarmEstimate } from "../../scheduleAlarmEstimate";
import type { RouteInfo } from "../../routeInfo";
import type { ScheduleAlertMode } from "../../types";

/** 알림 설정 카드가 부모 일정 폼과 주고받는 값과 변경 이벤트입니다. */
export type NotificationSettingsCardProps = {
    variant?: "card" | "flat";
    inlinePermission?: boolean;
    initiallyExpanded?: boolean;
    routeReady: boolean;
    enabled: boolean;
    alertMode: ScheduleAlertMode;
    scheduleId?: string;
    leadMinutes?: number;
    intervalMinutes?: number;
    routeInfo?: RouteInfo;
    startAt?: Date;
    arrivalLeadMinutes?: number;
    travelMinutes?: number | null;
    arrivalDisabled?: boolean;
    dateTimePickerOpen?: boolean;
    onArrivalEditorToggle?: (open: boolean) => void;
    onArrivalLeadChange?: (minutes: number) => void;
    routePlannedArrivalAt?: string;
    savedAlarmEstimate?: ScheduleAlarmEstimate;
    /** @deprecated Ignored. Schedule settings are independent of subscriptions. */
    policy?: unknown;
    onEnabledChange: (enabled: boolean) => void;
    onAlertModeChange: (mode: ScheduleAlertMode) => void;
    onLeadMinutesChange?: (minutes: number) => void;
    onIntervalMinutesChange?: (minutes: number) => void;
};
