import { fingerprint, reminderId, REMINDER_PREFIX, type ReminderEntry, type ReminderState } from './model';

export type PendingReminder = { id: string; fingerprint?: string };
export type ReminderGateway = {
    list(): Promise<PendingReminder[]>;
    permitted(): Promise<boolean | 'EXACT_ALARM'>;
    cancel(id: string): Promise<void>;
    book(id: string, entry: ReminderEntry, fingerprint: string): Promise<void>;
    /** Platform budget including reservations owned by other features. Undefined means no known fixed cap. */
    capacity?: number;
};

/** Diff only; never cancel another feature's notifications or fire past reminders immediately. */
export async function reconcileStartReminders(memberId: string, entries: ReminderEntry[], gateway: ReminderGateway,
    isCurrent: () => boolean, now = Date.now()): Promise<Record<string, ReminderState>> {
    const pending = await gateway.list();
    if (!isCurrent()) return {};
    const permitted = await gateway.permitted();
    if (!isCurrent()) return {};
    const active = entries.filter(e => e.reminder.enabled && e.reminder.active &&
        Date.parse(e.reminder.triggerAt ?? '') > now).sort((a, b) =>
        Date.parse(a.reminder.triggerAt!) - Date.parse(b.reminder.triggerAt!));
    const foreignCount = pending.filter(p => !p.id.startsWith(REMINDER_PREFIX)).length;
    const budget = Math.max(0, (gateway.capacity ?? Infinity) - foreignCount);
    const desired = new Map((permitted === true ? active.slice(0, budget) : []).map(e => [reminderId(memberId, e.scheduleId), e]));
    const states: Record<string, ReminderState> = Object.fromEntries(entries.map(e => [String(e.scheduleId), 'INACTIVE']));
    const failed = new Set<string>();
    active.forEach((e, index) => { states[String(e.scheduleId)] = permitted === 'EXACT_ALARM' ? 'BLOCKED_EXACT_ALARM' : !permitted ? 'BLOCKED_PERMISSION' : index >= budget ? 'WAITING_CAPACITY' : 'FAILED'; });
    for (const p of pending.filter(item => item.id.startsWith(REMINDER_PREFIX))) {
        if (!isCurrent()) return states;
        const e = desired.get(p.id);
        if (!e || p.fingerprint !== fingerprint(e)) await gateway.cancel(p.id);
    }
    for (const [id, entry] of desired) {
        if (!isCurrent()) return states;
        if (!pending.some(p => p.id === id && p.fingerprint === fingerprint(entry))) {
            try { await gateway.book(id, entry, fingerprint(entry)); }
            catch {
                failed.add(id);
                // Android's Expo store is written before AlarmManager setup. Remove a failed intent
                // so a persisted request cannot masquerade as a successfully scheduled alarm.
                await gateway.cancel(id).catch(() => undefined);
            }
        }
    }
    if (!isCurrent()) return states;
    const actual = await gateway.list();
    for (const [id, entry] of desired) {
        // OS inventory is the acknowledgement; a resolved booking promise alone is insufficient.
        states[String(entry.scheduleId)] = !failed.has(id) && actual.some(p => p.id === id && p.fingerprint === fingerprint(entry)) ? 'READY' : 'FAILED';
    }
    return states;
}
