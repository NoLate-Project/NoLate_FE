import { Linking, Platform } from 'react-native';
import { openNotificationSettings } from '../src/modules/notification/departureAlarm';
import { openStartReminderSettings, requestStartReminderPermission, startReminderGateway } from '../src/modules/schedule/startReminder/gateway';
jest.mock('../src/modules/notification/departureAlarm', () => ({ openNotificationSettings: jest.fn() }));
import { loadStartReminderNotifications } from '../src/modules/schedule/startReminder/localModules';
jest.mock('../src/modules/schedule/startReminder/localModules', () => ({ loadStartReminderNotifications: jest.fn() }));
const mockOpenExact = jest.fn().mockResolvedValue(true);
jest.mock('expo-modules-core', () => ({ requireOptionalNativeModule: () => ({
    getStartReminderExactAlarmAuthorized: async () => true,
    openExactAlarmSettings: mockOpenExact,
}) }));
const notifications = {
    scheduleNotificationAsync: jest.fn().mockResolvedValue('id'),
    setNotificationChannelAsync: jest.fn().mockResolvedValue(null),
    getNotificationChannelAsync: jest.fn().mockResolvedValue(null),
    getPermissionsAsync: jest.fn(), requestPermissionsAsync: jest.fn(),
    SchedulableTriggerInputTypes: { DATE: 'date' },
    IosAuthorizationStatus: { PROVISIONAL: 3 }, AndroidImportance: { HIGH: 4, NONE: 0 },
};
const entry = { scheduleId: 1, title: '회의', startAt: '2036-12-10T06:00:00Z',
    reminder: { enabled: true, leadMinutes: 10, active: true, triggerAt: '2036-12-10T05:50:00Z' } };
beforeEach(() => {
    jest.clearAllMocks();
    jest.replaceProperty(Platform, 'OS', 'ios');
    jest.mocked(loadStartReminderNotifications).mockReturnValue(notifications as unknown as ReturnType<typeof loadStartReminderNotifications>);
});
afterEach(() => jest.restoreAllMocks());
test('일정 알림은 NoLate 알림 설정을 우선 열고 실패 시 앱 설정을 연다', async () => {
    const openApp = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    jest.mocked(openNotificationSettings).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    await openStartReminderSettings();
    expect(openNotificationSettings).toHaveBeenCalledTimes(1);
    expect(openApp).not.toHaveBeenCalled();
    await openStartReminderSettings();
    expect(openApp).toHaveBeenCalledTimes(1);
});
test('Android에서 정확한 알람 권한만 부족할 때는 해당 설정으로 이동한다', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.spyOn(startReminderGateway, 'permitted').mockResolvedValue('EXACT_ALARM');
    await openStartReminderSettings();
    expect(mockOpenExact).toHaveBeenCalledTimes(1);
    expect(openNotificationSettings).not.toHaveBeenCalled();
});
test('미래 예약은 즉시 알림이 아닌 DATE 트리거이며 메모·연락처를 포함하지 않는다', async () => {
    await startReminderGateway.book('nolate:start-reminder:7:1', entry, 'fingerprint');
    expect(notifications.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({
        identifier: 'nolate:start-reminder:7:1',
        trigger: { type: 'date', date: new Date(entry.reminder.triggerAt) },
        content: expect.objectContaining({ data: { type: 'SCHEDULE_START_REMINDER', scheduleId: '1', recipientMemberId: '7', version: 0, startReminderFingerprint: 'fingerprint' } }),
    }));
});
test('예약 직전에 시각이 지났으면 OS 즉시 알림으로 전환하지 않는다', async () => {
    await expect(startReminderGateway.book('nolate:start-reminder:7:1', { ...entry,
        reminder: { ...entry.reminder, triggerAt: '2000-01-01T00:00:00Z' } }, 'f')).rejects.toThrow('REMINDER_TIME_ELAPSED');
    expect(notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
});
test('Android 알림 권한 요청 전에 채널을 만들며 전체 화면 권한을 요구하지 않는다', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    notifications.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
    notifications.requestPermissionsAsync.mockResolvedValue({ granted: true });
    expect(await requestStartReminderPermission()).toBe(true);
    expect(notifications.setNotificationChannelAsync.mock.invocationCallOrder[0]).toBeLessThan(notifications.requestPermissionsAsync.mock.invocationCallOrder[0]);
});
