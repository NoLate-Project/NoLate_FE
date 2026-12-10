import { Linking, Platform } from 'react-native';
import { openNotificationSettings } from '../../notification/departureAlarm';
import type { ReminderGateway } from './reconcile';
import { loadStartReminderNotifications } from './localModules';

const notifications = loadStartReminderNotifications;
function exactAlarmBridge() {
    const { requireOptionalNativeModule } = require('expo-modules-core') as typeof import('expo-modules-core');
    return requireOptionalNativeModule<{ getStartReminderExactAlarmAuthorized?(): Promise<boolean>; openExactAlarmSettings?(): Promise<boolean> }>('NoLateAlarm');
}
async function hasExactAlarmAccess() {
    if (Platform.OS !== 'android') return true;
    // This bridge only reads AlarmManager capability; it never requests full-screen/departure alarms.
    return await exactAlarmBridge()?.getStartReminderExactAlarmAuthorized?.() ?? false;
}
async function ensureStartReminderChannel() {
    if (Platform.OS !== 'android') return;
    const Notifications = notifications();
    await Notifications.setNotificationChannelAsync('schedule-start-reminders', {
        name: '일정 알림', importance: Notifications.AndroidImportance.HIGH,
    });
}
export async function openStartReminderSettings() {
    // Notification access is checked first. Android exact-alarm access is a separate setting.
    if (Platform.OS === 'android' && await startReminderGateway.permitted().catch(() => false) === 'EXACT_ALARM') {
        if (await exactAlarmBridge()?.openExactAlarmSettings?.().catch(() => false)) return;
    } else if (await openNotificationSettings().catch(() => false)) {
        return;
    }
    await Linking.openSettings();
}

export const startReminderGateway: ReminderGateway = {
    // iOS keeps a bounded pending queue. Leave room for other feature reservations.
    capacity: Platform.OS === 'ios' ? 60 : undefined,
    async list() {
        if (Platform.OS === 'web') return [];
        const Notifications = notifications();
        return (await Notifications.getAllScheduledNotificationsAsync()).map(n => ({
            id: n.identifier, fingerprint: n.content.data?.startReminderFingerprint as string | undefined,
        }));
    },
    async permitted() {
        if (Platform.OS === 'web') return false;
        const Notifications = notifications();
        const p = await Notifications.getPermissionsAsync();
        if (!(p.granted || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL)) return false;
        if (Platform.OS === 'android') {
            const channel = await Notifications.getNotificationChannelAsync('schedule-start-reminders');
            if (channel?.importance === Notifications.AndroidImportance.NONE) return false;
        }
        return await hasExactAlarmAccess() ? true : 'EXACT_ALARM';
    },
    cancel: id => notifications().cancelScheduledNotificationAsync(id),
    async book(id, entry, fingerprint) {
        const Notifications = notifications();
        await ensureStartReminderChannel();
        const date = new Date(entry.reminder.triggerAt!);
        if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) throw new Error('REMINDER_TIME_ELAPSED');
        await Notifications.scheduleNotificationAsync({
            identifier: id,
            content: { title: entry.title, body: '일정 시작을 확인해 주세요.', sound: 'default',
                data: { type: 'SCHEDULE_START_REMINDER', scheduleId: String(entry.scheduleId),
                    recipientMemberId: id.split(':')[2], version: entry.reminder.version ?? 0, startReminderFingerprint: fingerprint } },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date,
                ...(Platform.OS === 'android' ? { channelId: 'schedule-start-reminders' } : {}) },
        });
    },
};

/** Called only from an explicit opt-in gesture, never on calendar entry. */
export async function requestStartReminderPermission() {
    // Android 13's prompt requires a channel to exist before requesting notification permission.
    await ensureStartReminderChannel();
    const Notifications = notifications();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return hasExactAlarmAccess();
    if (!current.canAskAgain) return false;
    const result = await Notifications.requestPermissionsAsync();
    return (result.granted || result.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) && await hasExactAlarmAccess();
}
