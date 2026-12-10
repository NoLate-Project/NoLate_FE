import { typography } from "../../../theme/typography";
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Alert, AppState, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import LoadingIndicator from '../../../../ui/LoadingIndicator';
import { useTheme } from '../../../theme/ThemeContext';
import { reminderLabel, START_REMINDER_LEADS } from '../../startReminder/model';
import { openStartReminderSettings, requestStartReminderPermission, startReminderGateway } from '../../startReminder/gateway';
import { useScheduleFormGroup } from './ScheduleFormGroup';
import NotificationPermissionAction from './NotificationPermissionAction';
import { useStartReminderDeviceStatus } from '../../startReminder/useDeviceStatus';
import { refreshStartReminders } from '../../startReminder/runtime';

/** Personal draft preference only. OS booking happens after the schedule is saved. */
export default function ScheduleStartReminderRow({ value, onChange, visible = true, disabled = false, scheduleId }: {
    value: number | null; onChange(value: number | null): void; visible?: boolean; disabled?: boolean;
    scheduleId?: string;
}) {
    const { colors } = useTheme();
    const { group, divider, muted, accent } = useScheduleFormGroup();
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [blocked, setBlocked] = useState(false);
    const [focused, setFocused] = useState(false);
    const deviceStatus = useStartReminderDeviceStatus(scheduleId);
    useEffect(() => {
        if (!visible || !blocked || value === null) return;
        let active = true;
        const subscription = AppState.addEventListener('change', state => {
            if (state !== 'active') return;
            startReminderGateway.permitted().then(permission => {
                if (active && permission === true) setBlocked(false);
            }).catch(() => undefined);
        });
        return () => { active = false; subscription.remove(); };
    }, [blocked, value, visible]);
    if (!visible) return null;
    const needsSettings = value !== null && (blocked || deviceStatus === 'BLOCKED_PERMISSION' || deviceStatus === 'BLOCKED_EXACT_ALARM');
    const select = async (lead: number | null) => {
        if (busy) return;
        setBusy(true);
        try {
            const permitted = lead === null || await requestStartReminderPermission();
            onChange(lead);
            setBlocked(!permitted);
            setOpen(false);
        } catch { setBlocked(true); onChange(lead); setOpen(false); }
        finally { setBusy(false); }
    };
    return <>
        <View style={divider} />
        <View style={styles.reminderLine}>
            <Pressable testID="schedule-start-reminder" accessibilityRole="button"
                accessibilityLabel={`일정 알림, ${disabled ? '시작 시각을 먼저 확인해 주세요' : reminderLabel(value)}`}
                accessibilityState={{ disabled }} disabled={disabled} onPress={() => setOpen(true)}
                onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
                style={({ pressed }) => [styles.row, styles.selector, needsSettings && styles.withSettings,
                    { opacity: disabled ? 0.5 : pressed ? 0.65 : 1 }, focused && { borderColor: accent, borderWidth: 2 }]}>
                <Text style={[styles.text, { color: colors.textPrimary }]}>일정 알림</Text>
                <View style={styles.value}>
                    <Text style={[styles.text, { color: muted }]}>{disabled ? '시간 확인 필요' : reminderLabel(value)}</Text>
                    <Ionicons name={needsSettings ? "chevron-down-outline" : "chevron-forward-outline"} size={needsSettings ? 16 : 18} color={muted} />
                </View>
            </Pressable>
            {needsSettings && <NotificationPermissionAction reminder action="openSetting" busy={busy}
                hint="기기 설정에서 일정 알림을 허용할 수 있어요."
                onPress={() => openStartReminderSettings().catch(() => Alert.alert('설정을 열지 못했어요', '기기 설정에서 NoLate 알림을 확인해 주세요.'))} />}
        </View>
        {value !== null && deviceStatus === 'FAILED' && <Pressable accessibilityRole="button" accessibilityLabel="일정 알림 예약 다시 시도"
            onPress={() => { refreshStartReminders().catch(() => undefined); }} style={styles.notice}>
            <Text style={[styles.caption, { color: muted }]}>알림을 예약하지 못했어요.</Text>
            <Text style={[styles.caption, { color: accent }]}>다시 시도</Text>
        </Pressable>}
        {value !== null && deviceStatus === 'WAITING_CAPACITY' && <Text style={[styles.caption, styles.notice, { color: muted }]}>예약 공간이 부족해 가까운 일정부터 알림을 준비하고 있어요.</Text>}
        <Modal visible={open} transparent animationType="none" onRequestClose={() => setOpen(false)}>
            <View style={styles.overlay}>
                <Pressable accessibilityRole="button" accessibilityLabel="알림 선택 닫기" onPress={() => !busy && setOpen(false)} style={StyleSheet.absoluteFill} />
                <View accessibilityViewIsModal style={[group, styles.sheet]}>
                    <View style={styles.heading}>
                        <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>일정 알림</Text>
                        <Pressable accessibilityRole="button" accessibilityLabel="닫기" disabled={busy} hitSlop={8} onPress={() => setOpen(false)} style={styles.close}>
                            <Ionicons name="close-outline" size={26} color={muted} />
                        </Pressable>
                    </View>
                    <ScrollView>
                        {([null, ...START_REMINDER_LEADS] as (number | null)[]).map(lead => <Pressable key={String(lead)}
                            accessibilityRole="radio" accessibilityLabel={reminderLabel(lead)} accessibilityState={{ checked: lead === value, disabled: busy }}
                            disabled={busy} onPress={() => { select(lead).catch(() => undefined); }}
                            style={({ pressed }) => [styles.row, { opacity: pressed || busy ? 0.6 : 1 }]}>
                            <Text style={[styles.text, { color: colors.textPrimary }]}>{reminderLabel(lead)}</Text>
                            {lead === value && <Ionicons name="checkmark-outline" size={22} color={accent} />}
                        </Pressable>)}
                    </ScrollView>
                    {busy && <View accessible accessibilityLabel="알림 권한 확인 중"><LoadingIndicator size="inline" /></View>}
                </View>
            </View>
        </Modal>
    </>;
}
const styles = StyleSheet.create({
    reminderLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 12 },
    selector: { flexGrow: 1, flexShrink: 1 },
    withSettings: { justifyContent: 'flex-start', gap: 8 },
    row: { minHeight: 48, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
    value: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
    text: { ...typography.body, flexShrink: 1 },
    caption: typography.label,
    notice: { minHeight: 44, paddingBottom: 12, gap: 4 },
    overlay: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: { width: '100%', maxWidth: 480, alignSelf: 'center', maxHeight: '85%', marginBottom: 0, paddingBottom: 12 },
    heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56 },
    title: typography.navigation,
    close: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
