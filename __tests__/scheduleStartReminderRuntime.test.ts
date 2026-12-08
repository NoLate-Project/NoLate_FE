import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiGet } from '../src/api/api';
import { getAuthMember } from '../src/modules/auth/authStorage';
import { startReminderGateway } from '../src/modules/schedule/startReminder/gateway';
import { clearStartRemindersForAccountCleanup, recordStartReminderMutation, refreshStartReminders } from '../src/modules/schedule/startReminder/runtime';
import { fingerprint, type ReminderEntry } from '../src/modules/schedule/startReminder/model';

jest.mock('../src/api/api', () => ({ apiGet: jest.fn() }));
jest.mock('../src/modules/auth/authStorage', () => ({ getAuthMember: jest.fn() }));
jest.mock('../src/modules/schedule/startReminder/gateway', () => ({
    startReminderGateway: { list: jest.fn(), cancel: jest.fn(), permitted: jest.fn(), book: jest.fn() },
    openStartReminderSettings: jest.fn(),
}));
const entry: ReminderEntry = { scheduleId: 1, title: '미래 일정', startAt: '2036-12-10T06:00:00Z', reminder: {
    enabled: true, leadMinutes: 10, version: 1, active: true, triggerAt: '2036-12-10T05:50:00Z',
} };
const cacheKey = 'nolate.start-reminders.v1.7';
let pending: { id: string; fingerprint?: string }[];
beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    pending = [];
    jest.mocked(getAuthMember).mockResolvedValue({ id: 7 } as Awaited<ReturnType<typeof getAuthMember>>);
    jest.mocked(startReminderGateway.list).mockImplementation(async () => [...pending]);
    jest.mocked(startReminderGateway.permitted).mockResolvedValue(true);
    jest.mocked(startReminderGateway.cancel).mockImplementation(async id => { pending = pending.filter(p => p.id !== id); });
    jest.mocked(startReminderGateway.book).mockImplementation(async (id, _e, f) => { pending.push({ id, fingerprint: f }); });
    jest.mocked(apiGet).mockRejectedValue(new Error('offline'));
});
afterEach(async () => { await refreshStartReminders().catch(() => undefined); });
async function cache() { await AsyncStorage.setItem(cacheKey, JSON.stringify({ memberId: 7, complete: true, items: [entry] })); }

test('서버 통신 없이 영속 사본으로 예약 유실을 복구한다', async () => {
    await cache();
    await refreshStartReminders();
    expect(startReminderGateway.book).toHaveBeenCalledWith('nolate:start-reminder:7:1', entry, fingerprint(entry));
    expect(pending).toHaveLength(1);
});
test('온라인 snapshot이 완전할 때만 삭제·공유 해제된 예약을 취소한다', async () => {
    await cache();
    jest.mocked(apiGet).mockResolvedValue({ success: true, data: { memberId: 7, complete: true, items: [] } });
    await refreshStartReminders();
    expect(pending).toHaveLength(0);
});
test('부분 응답과 오류는 기존 정상 예약을 취소하지 않는다', async () => {
    await cache();
    jest.mocked(apiGet).mockResolvedValue({ success: true, data: { memberId: 7, complete: false, items: [] } });
    await refreshStartReminders();
    expect(pending).toHaveLength(1);
    expect(startReminderGateway.cancel).not.toHaveBeenCalled();
});
test('낮은 설정 버전의 응답은 최신 로컬 예약을 덮어쓰지 않는다', async () => {
    await cache();
    jest.mocked(apiGet).mockResolvedValue({ success: true, data: { memberId: 7, complete: true,
        items: [{ ...entry, reminder: { ...entry.reminder, version: 0, enabled: false, active: false } }] } });
    await refreshStartReminders();
    expect(pending).toHaveLength(1);
    expect(startReminderGateway.cancel).not.toHaveBeenCalled();
});
test('네트워크 조회가 끝나지 않아도 로그아웃은 완료하고 늦은 응답을 버린다', async () => {
    let reply!: (value: unknown) => void;
    const response = new Promise(resolve => { reply = resolve; });
    jest.mocked(apiGet).mockReturnValue(response);
    const refresh = refreshStartReminders();
    for (let i = 0; i < 30 && !jest.mocked(apiGet).mock.calls.length; i++) await Promise.resolve();
    await clearStartRemindersForAccountCleanup();
    reply({ success: true, data: { memberId: 7, complete: true, items: [entry] } });
    await refresh;
    expect(startReminderGateway.book).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem(cacheKey)).toBeNull();
    jest.mocked(apiGet).mockRejectedValue(new Error('offline'));
});
test('저장 직후 서버 재조회가 실패해도 새 예약과 삭제 결과를 보관한다', async () => {
    await recordStartReminderMutation({ id: '1', title: entry.title, startAt: entry.startAt, startReminder: entry.reminder });
    expect(pending).toHaveLength(1);
    await recordStartReminderMutation('1');
    expect(pending).toHaveLength(0);
});
test('출발 알림은 계정 정리에서도 이 모듈이 취소하지 않는다', async () => {
    pending = [{ id: 'departure:1' }, { id: 'nolate:start-reminder:7:1' }];
    await clearStartRemindersForAccountCleanup();
    expect(pending).toEqual([{ id: 'departure:1' }]);
});
