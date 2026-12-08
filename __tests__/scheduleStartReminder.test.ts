import { fingerprint, reminderId, validSnapshot, type ReminderEntry } from '../src/modules/schedule/startReminder/model';
import { reconcileStartReminders, type PendingReminder, type ReminderGateway } from '../src/modules/schedule/startReminder/reconcile';

const now = Date.parse('2026-12-08T00:00:00Z');
const entry = (id = 1, extra: Partial<ReminderEntry['reminder']> = {}): ReminderEntry => ({
    scheduleId: id, title: '위클리 리포트 준비', startAt: '2026-12-10T06:00:00Z',
    reminder: { enabled: true, leadMinutes: 10, version: 1, active: true, triggerAt: '2026-12-10T05:50:00Z', ...extra },
});
function gateway(initial: PendingReminder[] = [], permitted: boolean | 'EXACT_ALARM' = true, capacity?: number) {
    const pending = new Map(initial.map(p => [p.id, p]));
    const g: ReminderGateway = {
        list: jest.fn(async () => [...pending.values()]), permitted: jest.fn(async () => permitted),
        cancel: jest.fn(async id => { pending.delete(id); }),
        book: jest.fn(async (id, _e, f) => { pending.set(id, { id, fingerprint: f }); }), capacity,
    };
    return g;
}
test('15시 일정 10분 전 한 건만 예약하며 경로나 FCM을 요구하지 않는다', async () => {
    const g = gateway();
    const states = await reconcileStartReminders('7', [entry()], g, () => true, now);
    expect(g.book).toHaveBeenCalledWith(reminderId('7', 1), entry(), fingerprint(entry()));
    expect(states['1']).toBe('READY');
});
test('정상 예약은 캘린더 진입 때 재등록하지 않고 누락된 한 건만 복구한다', async () => {
    const g = gateway([{ id: reminderId('7', 1), fingerprint: fingerprint(entry()) }]);
    await reconcileStartReminders('7', [entry(), entry(2)], g, () => true, now);
    expect(g.cancel).not.toHaveBeenCalled();
    expect(g.book).toHaveBeenCalledTimes(1);
    expect(g.book).toHaveBeenCalledWith(reminderId('7', 2), entry(2), fingerprint(entry(2)));
});
test.each(['HAS_ROUTE', 'ALL_DAY', 'DISABLED'])('%s로 바뀌면 일반 알림만 취소하고 출발 알림은 보존한다', async reason => {
    const g = gateway([{ id: reminderId('7', 1) }, { id: 'departure:1' }]);
    await reconcileStartReminders('7', [entry(1, { active: false, inactiveReason: reason })], g, () => true, now);
    expect(g.cancel).toHaveBeenCalledWith(reminderId('7', 1));
    expect(g.cancel).not.toHaveBeenCalledWith('departure:1');
    expect(g.book).not.toHaveBeenCalled();
});
test('시간과 제목이 바뀌면 같은 식별자를 교체한다', async () => {
    const changed = { ...entry(), title: '바뀐 제목', startAt: '2026-12-11T06:00:00Z', reminder: { ...entry().reminder, triggerAt: '2026-12-11T05:50:00Z' } };
    const g = gateway([{ id: reminderId('7', 1), fingerprint: fingerprint(entry()) }]);
    await reconcileStartReminders('7', [changed], g, () => true, now);
    expect(g.cancel).toHaveBeenCalledTimes(1);
    expect(g.book).toHaveBeenCalledWith(reminderId('7', 1), changed, fingerprint(changed));
});
test.each([false, 'EXACT_ALARM'] as const)('권한 %s는 예약 성공으로 표시하지 않는다', async permission => {
    const g = gateway([], permission);
    const states = await reconcileStartReminders('7', [entry()], g, () => true, now);
    expect(states['1']).toBe(permission === false ? 'BLOCKED_PERMISSION' : 'BLOCKED_EXACT_ALARM');
    expect(g.book).not.toHaveBeenCalled();
});
test('지난 알림은 즉시 발사하지 않는다', async () => {
    const g = gateway();
    await reconcileStartReminders('7', [entry()], g, () => true, Date.parse('2027-01-01'));
    expect(g.book).not.toHaveBeenCalled();
});
test('다른 기능의 예약과 OS 용량을 고려해 가까운 일정부터 예약한다', async () => {
    const g = gateway([{ id: 'departure:1' }], true, 2);
    const states = await reconcileStartReminders('7', [entry(), entry(2)], g, () => true, now);
    expect(states).toEqual({ 1: 'READY', 2: 'WAITING_CAPACITY' });
    expect(g.cancel).not.toHaveBeenCalledWith('departure:1');
});
test('OS가 실제로 보관하지 않으면 성공 promise여도 실패다', async () => {
    const g = gateway(); g.book = jest.fn(async () => undefined);
    expect((await reconcileStartReminders('7', [entry()], g, () => true, now))['1']).toBe('FAILED');
});
test('저장소 기록 뒤 네이티브 예약이 실패해도 READY로 표시하지 않는다', async () => {
    const g = gateway();
    const book = g.book;
    g.book = async (...args) => { await book(...args); throw new Error('native scheduling failed after persistence'); };
    expect((await reconcileStartReminders('7', [entry()], g, () => true, now))['1']).toBe('FAILED');
    expect(await g.list()).toEqual([]);
});
test('이전 계정의 비동기 결과는 예약하지 않는다', async () => {
    const g = gateway();
    await reconcileStartReminders('7', [entry()], g, () => false, now);
    expect(g.book).not.toHaveBeenCalled();
    expect(g.cancel).not.toHaveBeenCalled();
});
test.each([null, {}, { memberId: 7, complete: false, items: [] }, { memberId: 8, complete: true, items: [] },
    { memberId: 7, complete: true, items: [entry(1, { triggerAt: 'invalid' })] }])('손상되거나 부분적인 snapshot %j를 거부한다', value => {
    expect(validSnapshot(value, '7')).toBe(false);
});
