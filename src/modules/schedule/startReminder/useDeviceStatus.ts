import { useEffect, useState } from 'react';
import type { ReminderState } from './model';
import { readStartReminderStatus, subscribeStartReminderStatus } from './runtime';

export function useStartReminderDeviceStatus(scheduleId?: string) {
    const [status, setStatus] = useState<ReminderState>();
    useEffect(() => {
        let active = true;
        setStatus(undefined);
        const load = () => {
            if (scheduleId) readStartReminderStatus(scheduleId).then(value => { if (active) setStatus(value); }).catch(() => undefined);
        };
        load();
        const unsubscribe = subscribeStartReminderStatus(load);
        return () => { active = false; unsubscribe(); };
    }, [scheduleId]);
    return status;
}
