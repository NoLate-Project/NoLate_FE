export const START_REMINDER_LEADS = [0, 5, 10, 30, 60, 1440] as const;
export type StartReminder = {
    enabled: boolean;
    leadMinutes: number;
    version?: number;
    active?: boolean;
    inactiveReason?: string | null;
    triggerAt?: string | null;
};
export type ReminderEntry = { scheduleId: string | number; title: string; startAt: string; reminder: StartReminder };
export type ReminderSnapshot = { memberId: string | number; complete: boolean; items: ReminderEntry[] };
export type ReminderState = 'READY' | 'BLOCKED_PERMISSION' | 'BLOCKED_EXACT_ALARM' | 'FAILED' | 'WAITING_CAPACITY' | 'INACTIVE';
export const REMINDER_PREFIX = 'nolate:start-reminder:';
export const reminderId = (memberId: string, scheduleId: string | number) => `${REMINDER_PREFIX}${memberId}:${scheduleId}`;
export function reminderLabel(lead: number | null) {
    if (lead === null) return '없음';
    if (lead === 0) return '시작 시각';
    if (lead === 60) return '1시간 전';
    if (lead === 1440) return '1일 전';
    return `${lead}분 전`;
}
export function validSnapshot(value: unknown, memberId: string): value is ReminderSnapshot {
    if (!value || typeof value !== 'object') return false;
    const s = value as ReminderSnapshot;
    return String(s.memberId) === memberId && s.complete === true && Array.isArray(s.items) &&
        new Set(s.items.map(i => String(i?.scheduleId))).size === s.items.length && s.items.every(i =>
            i && /^(\d+)$/.test(String(i.scheduleId)) && typeof i.title === 'string' &&
            Number.isFinite(Date.parse(i.startAt)) && i.reminder && typeof i.reminder.enabled === 'boolean' &&
            (START_REMINDER_LEADS as readonly number[]).includes(i.reminder.leadMinutes) &&
            typeof i.reminder.active === 'boolean' &&
            (!i.reminder.active || (i.reminder.enabled && typeof i.reminder.triggerAt === 'string' &&
                Date.parse(i.reminder.triggerAt) === Date.parse(i.startAt) - i.reminder.leadMinutes * 60_000)));
}

export function fingerprint(entry: ReminderEntry) {
    // Includes source event changes, not only the preference row's optimistic version.
    return JSON.stringify([entry.title, entry.startAt, entry.reminder]);
}
