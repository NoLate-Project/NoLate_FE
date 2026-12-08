import { getAuthMember } from '../src/modules/auth/authStorage';
import { getSchedule } from '../src/api/schedule';
import { openStartReminder } from '../src/modules/schedule/startReminder/navigation';
jest.mock('../src/modules/auth/authStorage', () => ({ getAuthMember: jest.fn() }));
jest.mock('../src/api/schedule', () => ({ getSchedule: jest.fn() }));
const data = { type: 'SCHEDULE_START_REMINDER', recipientMemberId: '7', scheduleId: '1' };
const open = jest.fn();
beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(getAuthMember).mockResolvedValue({ id: 7 } as Awaited<ReturnType<typeof getAuthMember>>);
    jest.mocked(getSchedule).mockResolvedValue({ id: '1' } as Awaited<ReturnType<typeof getSchedule>>);
});
test('현재 계정과 서버 접근을 확인한 뒤 상세를 연다', async () => {
    expect(await openStartReminder(data, open)).toBe(true);
    expect(getSchedule).toHaveBeenCalledWith('1');
    expect(open).toHaveBeenCalledWith('1');
});
test('로그인 전에는 알림 응답을 소비하지 않고 다른 계정에서는 열지 않는다', async () => {
    jest.mocked(getAuthMember).mockResolvedValueOnce(null);
    expect(await openStartReminder(data, open)).toBe(false);
    expect(await openStartReminder({ ...data, recipientMemberId: '8' }, open)).toBe(true);
    expect(open).not.toHaveBeenCalled();
    expect(getSchedule).not.toHaveBeenCalled();
});
test('공유 해제·삭제는 열지 않고 오프라인 실패는 재시도할 수 있다', async () => {
    jest.mocked(getSchedule).mockRejectedValueOnce({ response: { status: 404 } });
    expect(await openStartReminder(data, open)).toBe(true);
    jest.mocked(getSchedule).mockRejectedValueOnce(new Error('offline'));
    expect(await openStartReminder(data, open)).toBe(false);
    expect(open).not.toHaveBeenCalled();
});
