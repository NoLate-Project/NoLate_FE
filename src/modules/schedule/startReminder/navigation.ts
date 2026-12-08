import { getAuthMember } from '../../auth/authStorage';

/** False leaves the OS response pending for login/network recovery. True consumes it. */
export async function openStartReminder(data: Record<string, unknown>, open: (scheduleId: string) => void): Promise<boolean> {
    const member = await getAuthMember();
    if (!member?.id) return false;
    if (String(member.id) !== data.recipientMemberId) return true;
    const id = data.scheduleId;
    if (typeof id !== 'string' || !/^[1-9]\d*$/.test(id)) return true;
    try {
        const { getSchedule } = require('../../../api/schedule') as typeof import('../../../api/schedule');
        await getSchedule(id); // Current access, including shared schedules, must still be valid.
        if ((await getAuthMember())?.id !== member.id) return true;
        open(id);
        return true;
    } catch (error) {
        const status = (error as { response?: { status?: number } })?.response?.status;
        return status === 403 || status === 404;
    }
}
