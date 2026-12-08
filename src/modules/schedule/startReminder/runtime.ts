import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';
import { apiGet } from '../../../api/api';
import { unwrapApiResponse, type ApiEnvelope } from '../../../api/response';
import { getAuthMember } from '../../auth/authStorage';
import { openStartReminderSettings, startReminderGateway } from './gateway';
import { reconcileStartReminders } from './reconcile';
import { REMINDER_PREFIX, validSnapshot, type ReminderSnapshot, type ReminderState } from './model';

const key = (memberId: string) => `nolate.start-reminders.v1.${memberId}`;
let epoch = 0;
let accountEpoch = 0;
let queue: Promise<unknown> = Promise.resolve();
let refreshFlight: Promise<void> | undefined;
let requested = false;
const statusListeners = new Set<() => void>();
export const subscribeStartReminderStatus = (listener: () => void) => {
    statusListeners.add(listener);
    return () => { statusListeners.delete(listener); };
};
export async function readStartReminderStatus(scheduleId: string): Promise<ReminderState | undefined> {
    const member = await getAuthMember();
    if (!member?.id) return;
    try {
        const states = JSON.parse(await AsyncStorage.getItem(`${key(String(member.id))}.status`) ?? '{}');
        return states[scheduleId];
    } catch { return; }
}
const serial = <T,>(task: () => Promise<T>): Promise<T> => {
    const next = queue.then(task, task); queue = next.catch(() => undefined); return next;
};
async function read(memberId: string): Promise<ReminderSnapshot | undefined> {
    try {
        const value = JSON.parse(await AsyncStorage.getItem(key(memberId)) ?? 'null');
        if (validSnapshot(value, memberId)) return value;
    } catch { /* A damaged copy requires a complete server snapshot. */ }
}
async function apply(memberId: string, snapshot: ReminderSnapshot, current: () => boolean) {
    if (!current()) return;
    // Persist intent before OS changes. Network I/O never holds this native-write queue.
    await AsyncStorage.setItem(key(memberId), JSON.stringify(snapshot));
    if (!current()) return;
    const states = await reconcileStartReminders(memberId, snapshot.items, startReminderGateway, current);
    if (current()) {
        await AsyncStorage.setItem(`${key(memberId)}.status`, JSON.stringify(states));
        statusListeners.forEach(listener => listener());
    }
}
async function round() {
    const generation = epoch;
    const current = () => generation === epoch;
    const member = await getAuthMember();
    if (!member?.id || !current()) return;
    const memberId = String(member.id);
    // Repair from the durable copy immediately, including while the network is unavailable.
    await serial(async () => {
        const cached = await read(memberId);
        if (cached) await apply(memberId, cached, current);
    });
    if (!current()) return;
    let response: ReminderSnapshot;
    try {
        response = unwrapApiResponse(await apiGet<ApiEnvelope<ReminderSnapshot>>('/api/schedule-start-reminders/snapshot'));
    } catch { return; } // Offline/partial failure is never an authoritative empty list.
    if (!current() || !validSnapshot(response, memberId)) return;
    await serial(async () => {
        const cached = await read(memberId);
        const incoming = new Map(response.items.map(item => [String(item.scheduleId), item]));
        if (cached?.items.some(item => {
            const next = incoming.get(String(item.scheduleId));
            return next && (next.reminder.version ?? 0) < (item.reminder.version ?? 0);
        })) return; // A stale preference response cannot replace newer committed local intent.
        await apply(memberId, response, current);
    });
}

/** Coalesce calendar, foreground and mutation requests; a newer edit gets a subsequent round. */
export function refreshStartReminders(): Promise<void> {
    requested = true;
    if (refreshFlight) return refreshFlight;
    refreshFlight = (async () => {
        while (requested) {
            requested = false;
            await round();
        }
    })().finally(() => { refreshFlight = undefined; });
    return refreshFlight;
}

/** A committed mutation is durable even when a subsequent snapshot fetch fails. */
export async function recordStartReminderMutation(item: { id: string; title: string; startAt: string; startReminder?: ReminderSnapshot['items'][number]['reminder'] } | string) {
    ++epoch;
    const account = accountEpoch;
    const member = await getAuthMember();
    if (!member?.id || account !== accountEpoch) return;
    const memberId = String(member.id);
    await serial(async () => {
        if (account !== accountEpoch) return;
        const existing = await read(memberId);
        const id = typeof item === 'string' ? item : item.id;
        const items = (existing?.items ?? []).filter(e => String(e.scheduleId) !== id);
        if (typeof item !== 'string' && item.startReminder) items.push({ scheduleId: id, title: item.title, startAt: item.startAt, reminder: item.startReminder });
        await apply(memberId, { memberId, complete: true, items }, () => account === accountEpoch);
    });
    // Do not wait on authenticated network refresh: token invalidation can itself await account cleanup.
    refreshStartReminders().catch(() => undefined);
    if (typeof item !== 'string' && item.startReminder?.active && account === accountEpoch) {
        const states: Record<string, ReminderState> = JSON.parse(await AsyncStorage.getItem(`${key(memberId)}.status`) ?? '{}');
        const state = states[item.id];
        if (state && state !== 'READY' && state !== 'INACTIVE') {
            Alert.alert('일정은 저장했어요', state === 'WAITING_CAPACITY'
                ? '이 기기에 예약할 수 있는 알림이 가득 찼어요. 가까운 일정부터 예약하고 있어요.'
                : '알림을 예약하지 못했어요. 알림 설정을 확인하고 다시 시도해 주세요.', [
                { text: '닫기', style: 'cancel' },
                { text: '설정 열기', onPress: () => { openStartReminderSettings().catch(() => undefined); } },
                { text: '다시 시도', onPress: () => { refreshStartReminders().catch(() => undefined); } },
            ]);
        }
    }
}

/** Synchronous fence, then drain only native writes. An outstanding API call cannot deadlock logout. */
export function clearStartRemindersForAccountCleanup(): Promise<void> {
    ++epoch;
    ++accountEpoch;
    requested = false;
    return serial(async () => {
        const member = await getAuthMember();
        const pending = await startReminderGateway.list();
        for (const item of pending.filter(p => p.id.startsWith(REMINDER_PREFIX))) await startReminderGateway.cancel(item.id);
        if (member?.id) await AsyncStorage.multiRemove([key(String(member.id)), `${key(String(member.id))}.status`]);
    });
}
