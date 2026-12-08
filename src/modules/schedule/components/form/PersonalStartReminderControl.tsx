import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { updateMyStartReminder } from '../../../../api/schedule';
import type { ScheduleItem } from '../../types';
import { hasStartReminderRoute } from '../../startReminder/eligibility';
import ScheduleStartReminderRow from './ScheduleStartReminderRow';

/** Independent personal settings also remain available to viewers of shared events. */
export default function PersonalStartReminderControl({ item }: { item: ScheduleItem }) {
    const [value, setValue] = useState<number | null>(item.startReminder?.enabled ? item.startReminder.leadMinutes : null);
    const [pending, setPending] = useState(false);
    useEffect(() => { setValue(item.startReminder?.enabled ? item.startReminder.leadMinutes : null); }, [item.startReminder]);
    if (item.allDay || hasStartReminderRoute(item)) return null;
    const save = async (lead: number | null) => {
        if (pending) return;
        setPending(true);
        try {
            const saved = await updateMyStartReminder(item, lead);
            setValue(saved.startReminder?.enabled ? saved.startReminder.leadMinutes : null);
        } catch { Alert.alert('알림 설정을 저장하지 못했어요', '연결 상태를 확인하고 다시 시도해 주세요.'); }
        finally { setPending(false); }
    };
    return <View style={styles.container}><ScheduleStartReminderRow value={value} scheduleId={item.id}
        onChange={lead => { save(lead).catch(() => undefined); }} disabled={pending} /></View>;
}

const styles = StyleSheet.create({ container: { marginHorizontal: 16 } });
