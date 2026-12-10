import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import { Alert, Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ApiResponseError } from "../../../../api/response";
import { getScheduleCalendars, type ScheduleCalendar } from "../../../../api/scheduleCalendars";
import { getScheduleCategoriesFromApi } from "../../../../api/scheduleCategories";
import LoadingIndicator from "../../../../ui/LoadingIndicator";
import { requestErrorMessage } from "../../../../ui/requestErrorMessage";
import { useSystemReduceMotion } from "../../../performance/useSystemReduceMotion";
import { actions } from "../../../theme/actions";
import { useTheme } from "../../../theme/ThemeContext";
import { typography } from "../../../theme/typography";
import CalendarGlassSurface from "../calendar/CalendarGlassSurface";
import { isCategoryInCalendarScope } from "../../calendarScope";
import { getWritableScheduleCalendars } from "../../calendarPermissions";
import { getWritableScheduleCategories } from "../../categoryPermissions";
import { getCachedScheduleCalendars } from "../../scheduleCalendarMemoryCache";
import type { ScheduleCategory, ScheduleItem } from "../../types";

type Field = "calendar" | "category";
type Anchor = { field: Field; x: number; y: number; width: number; height: number };
export type ChangeAssignment = (calendarId: number | null, categoryId: string) => Promise<void>;
type Props = {
    item: ScheduleItem;
    onChange?: ChangeAssignment;
    onRefresh?: () => void;
};

export default function ScheduleAssignmentRows({ item, onChange, onRefresh }: Props) {
    const { colors, mode } = useTheme();
    const { width, fontScale } = useWindowDimensions();
    const [anchor, setAnchor] = useState<Anchor | null>(null);
    const calendarRef = useRef<View>(null);
    const categoryRef = useRef<View>(null);
    const [calendars, setCalendars] = useState(() => getCachedScheduleCalendars() ?? []);
    const secondary = mode === "dark" ? colors.textSecondary : "#565D69";
    const current = calendars.find(calendar => calendar.id === item.calendarId);
    const calendarName = item.calendarId == null
        ? item.category.shared ? "공유받은 카테고리" : "개인 일정"
        : current?.title ?? "공유 캘린더";
    const stacked = width < 390 || fontScale > 1.05 || calendarName.length > 4 || item.category.title.length > 5;
    const field = anchor?.field;
    const editable = Boolean(onChange);
    useEffect(() => { setAnchor(null); }, [editable, width, fontScale]);
    useEffect(() => {
        if (item.calendarId == null || current || field) return;
        let active = true;
        getScheduleCalendars().then(list => { if (active) setCalendars(list); }).catch(() => {
            // A cold deep link can open offline. Keep its category and the shared-calendar fallback.
        });
        return () => { active = false; };
    }, [current, field, item.calendarId]);

    function open(key: Field) {
        const node = key === "calendar" ? calendarRef.current : categoryRef.current;
        node?.measureInWindow((x, y, w, h) => {
            if (w && h) setAnchor({ field: key, x, y, width: w, height: h });
        });
    }

    function renderField(key: Field, label: string, value: string, color: string) {
        const content = <>
            <Text style={[typography.label, { color: secondary }]}>{label}</Text>
            <View style={[styles.value, stacked && styles.stackedValue]}>
                <View style={[styles.dot, { backgroundColor: color }]} />
                <Text style={[styles.valueText, { color: colors.textPrimary }]}>{value}</Text>
                {onChange && <Ionicons name="chevron-expand-outline" size={14} color={colors.textSecondary} accessible={false} />}
            </View>
        </>;
        const props = { testID: `detail-${key}`, accessible: true, accessibilityLabel: `${label} ${value}` };
        const style = [styles.field, !stacked && (key === "calendar" ? styles.left : styles.right)];
        return onChange ? (
            <Pressable {...props} ref={key === "calendar" ? calendarRef : categoryRef} accessibilityRole="button"
                accessibilityState={{ expanded: key === field }} accessibilityHint={`${label} 선택 창을 엽니다.`}
                onPress={() => open(key)}
                style={({ pressed }) => [style, (pressed || key === field) && { backgroundColor: actions[mode].selected }]}>
                {content}
            </Pressable>
        ) : <View {...props} style={style}>{content}</View>;
    }

    return (
        <View style={[styles.group, !stacked && styles.inline, { borderTopColor: colors.border }]}>
            {renderField("calendar", "캘린더", calendarName, current?.color ?? colors.textSecondary)}
            <View style={[stacked ? styles.horizontal : styles.vertical, { backgroundColor: colors.border }]} />
            {renderField("category", "카테고리", item.category.title, item.category.color)}
            {anchor && onChange && <AssignmentPicker item={item} anchor={anchor} onChange={onChange}
                onCalendars={setCalendars} onClose={() => setAnchor(null)} onRefresh={onRefresh} />}
        </View>
    );
}

type PickerProps = Required<Pick<Props, "item" | "onChange">> & {
    anchor: Anchor;
    onClose: () => void;
    onRefresh?: () => void;
    onCalendars: (calendars: ScheduleCalendar[]) => void;
};

function AssignmentPicker({ item, anchor, onChange, onCalendars, onRefresh, onClose }: PickerProps) {
    const { colors, mode } = useTheme();
    const insets = useSafeAreaInsets();
    const reduceMotion = useSystemReduceMotion();
    const accent = actions[mode].accent;
    const sourceId = item.calendarId ?? null;
    const [field, setField] = useState(anchor.field);
    const [calendarId, setCalendarId] = useState(sourceId);
    const [confirm, setConfirm] = useState<ScheduleCategory>();
    const [options, setOptions] = useState<{ calendars: ScheduleCalendar[]; categories: ScheduleCategory[] }>();
    const [error, setError] = useState("");
    const [retry, setRetry] = useState(0);
    const [saving, setSaving] = useState(false);
    const savingRef = useRef(false);
    const { width, height, fontScale } = useWindowDimensions();
    const menuWidth = Math.min(width - insets.left - insets.right - 32, fontScale > 1.3 ? 360 : 248);
    const edge = anchor.field === "calendar" ? anchor.x : anchor.x + anchor.width - menuWidth;
    const left = Math.min(width - insets.right - menuWidth - 16, Math.max(insets.left + 16, edge));
    const above = anchor.y - insets.top - 14;
    const below = height - insets.bottom - anchor.y - anchor.height - 14;
    const opensUp = above > below;
    const vertical = opensUp ? { bottom: height - anchor.y + 6 } : { top: anchor.y + anchor.height + 6 };
    const maxHeight = Math.max(above, below);
    const progress = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
    useEffect(() => {
        if (reduceMotion) { progress.setValue(1); return; }
        const anim = Animated.timing(progress, { toValue: 1, duration: 155, useNativeDriver: true });
        anim.start();
        return () => anim.stop();
    }, [progress, reduceMotion]);

    useEffect(() => {
        let active = true;
        setError("");
        Promise.all([getScheduleCalendars(), getScheduleCategoriesFromApi()]).then(([calendars, categories]) => {
            if (!active) return;
            onCalendars(calendars);
            setOptions({ calendars: getWritableScheduleCalendars(calendars), categories: getWritableScheduleCategories(categories) });
        }).catch(reason => {
            if (active) setError(requestErrorMessage(reason, "목록을 불러오지 못했어요."));
        });
        return () => { active = false; };
    }, [onCalendars, retry]);

    const calendars = [{ id: null, title: "개인 일정", color: colors.textSecondary }, ...(options?.calendars ?? [])];
    const target = calendars.find(calendar => calendar.id === calendarId);
    const categories = target ? options?.categories.filter(c => isCategoryInCalendarScope(c, calendarId ?? "personal")) ?? [] : [];
    const pickingCalendar = field === "calendar";
    const chooseCalendar = (id: number | null) => {
        if (savingRef.current) return;
        if (id === sourceId) { onClose(); return; }
        setCalendarId(id);
        setError("");
        setField("category");
    };
    const dismiss = () => { if (!savingRef.current) onClose(); };
    const save = async (category: ScheduleCategory) => {
        if (savingRef.current) return;
        if (calendarId === sourceId && item.category.id === category.id) { onClose(); return; }
        if (!confirm && ((calendarId !== sourceId && calendarId != null) || (calendarId == null && category.shared))) {
            setConfirm(category);
            return;
        }
        savingRef.current = true;
        setSaving(true);
        setError("");
        try {
            await onChange(calendarId, category.id);
            onClose();
        } catch (reason) {
            if (reason instanceof ApiResponseError && (reason.status === 403 || reason.status === 409 || reason.errorCode === "S016")) {
                onClose();
                onRefresh?.();
                Alert.alert(reason.status === 403 ? "이 일정을 옮길 권한이 없어요" : "일정이 변경됐어요", "최신 일정을 다시 확인해 주세요.");
            } else {
                setError(requestErrorMessage(reason, "저장하지 못했어요. 다시 시도해 주세요."));
            }
        } finally {
            savingRef.current = false;
            setSaving(false);
        }
    };
    const back = () => {
        if (savingRef.current) return;
        setError("");
        if (confirm) { setConfirm(undefined); return; }
        if (!pickingCalendar && anchor.field === "calendar") { setField("calendar"); setCalendarId(sourceId); return; }
        onClose();
    };
    const showBack = !!confirm || (!pickingCalendar && anchor.field === "calendar");
    const heading = pickingCalendar ? "캘린더" : target?.title ?? "카테고리";
    const secondary = mode === "dark" ? colors.textSecondary : "#565D69";
    const compactMotion = { opacity: progress, transform: [{ scale: progress.interpolate({
        inputRange: [0, 1], outputRange: [0.94, 1],
    }) }] };
    return (
        <Modal transparent visible statusBarTranslucent animationType="none" onRequestClose={back}>
            <Pressable testID="assignment-close" accessibilityRole="button" accessibilityLabel="메뉴 닫기"
                onPress={dismiss} style={StyleSheet.absoluteFill} />
            <Animated.View accessibilityViewIsModal onAccessibilityEscape={back}
                style={[styles.popover, vertical, { left, width: menuWidth, maxHeight }, compactMotion]}>
                <CalendarGlassSurface variant="popover" tone="menuLiquid" style={[styles.menu, { maxHeight, backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <ScrollView key={confirm ? "confirm" : field} bounces={false} contentContainerStyle={styles.options}>
                        {showBack ? <Pressable accessibilityRole="button" accessibilityLabel={confirm ? "카테고리 다시 선택" : "캘린더 다시 선택"}
                            disabled={saving} onPress={back} style={styles.back}>
                            <Ionicons name="chevron-back-outline" size={17} color={colors.textSecondary} />
                            <Text style={[styles.heading, { color: secondary }]}>{heading}</Text>
                        </Pressable> : <Text accessibilityRole="header" style={[styles.heading, styles.plainHeading, { color: secondary }]}>
                            {heading}
                        </Text>}
                        {saving || (!options && !error) ? (
                            <View accessible accessibilityLabel={saving ? "저장 중" : "목록 불러오는 중"} style={styles.loading}>
                                <LoadingIndicator size="inline" />
                            </View>
                        ) : confirm ? <>
                            <Text style={[styles.message, { color: colors.textPrimary }]}>
                                {calendarId == null
                                    ? `‘${confirm.title}’ 카테고리를 공유받은 사람도 이 일정을 볼 수 있어요.`
                                    : `‘${target?.title}’ 멤버가 이 일정을 볼 수 있어요.`}
                            </Text>
                            <Pressable accessibilityRole="button" accessibilityLabel="일정 옮기기" testID="assignment-confirm"
                                onPress={() => save(confirm)} style={({ pressed }) => [styles.option, pressed && { backgroundColor: actions[mode].selected }]}>
                                <Ionicons name="arrow-forward-outline" size={19} color={accent} />
                                <Text style={[styles.optionText, { color: accent }]}>일정 옮기기</Text>
                            </Pressable>
                        </> : options && <>
                            {(pickingCalendar ? calendars : categories).map(option => {
                                const checked = pickingCalendar ? option.id === sourceId : calendarId === sourceId && option.id === item.category.id;
                                return <Pressable key={option.id ?? "personal"} accessibilityRole="radio"
                                    accessibilityLabel={option.title} accessibilityState={{ checked }}
                                    testID={`assignment-${field}-${option.id ?? "personal"}`}
                                    onPress={() => typeof option.id === "string" ? save(option) : chooseCalendar(option.id)}
                                    style={({ pressed }) => [styles.option, pressed && { backgroundColor: actions[mode].selected }]}>
                                    <View style={styles.check}>
                                        {checked && <Ionicons name="checkmark-outline" size={20} color={colors.textPrimary} />}
                                    </View>
                                    <View style={[styles.dot, { backgroundColor: option.color }]} />
                                    <Text style={[styles.optionText, { color: colors.textPrimary }]}>{option.title}</Text>
                                </Pressable>;
                            })}
                            {!pickingCalendar && categories.length === 0 &&
                                <Text style={[styles.message, { color: colors.textSecondary }]}>선택할 수 있는 카테고리가 없어요.</Text>}
                        </>}
                        {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
                            style={[styles.message, { color: colors.textPrimary }]}>{error}</Text>}
                        {!options && !!error && <Pressable accessibilityRole="button" onPress={() => setRetry(n => n + 1)}
                            style={styles.option}><Text style={[styles.optionText, { color: accent }]}>다시 시도</Text></Pressable>}
                    </ScrollView>
                </CalendarGlassSurface>
            </Animated.View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    group: { borderTopWidth: StyleSheet.hairlineWidth },
    inline: { flexDirection: "row", alignItems: "center" },
    field: { minHeight: 48, paddingVertical: 8, marginVertical: 4, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, paddingHorizontal: 6, marginHorizontal: -6 },
    left: { flex: 0.95, marginRight: 6 },
    right: { flex: 1.05, marginLeft: 6 },
    value: { flexDirection: "row", flexShrink: 1, alignItems: "center", gap: 6 },
    stackedValue: { marginLeft: "auto" },
    valueText: { ...typography.value, flexShrink: 1, fontSize: 16, letterSpacing: -0.3 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    vertical: { width: StyleSheet.hairlineWidth, height: 22 },
    horizontal: { height: StyleSheet.hairlineWidth },
    popover: {
        position: "absolute", borderRadius: 24, shadowColor: "#000", shadowOpacity: 0.18,
        shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 12,
    },
    menu: { borderRadius: 24, borderWidth: StyleSheet.hairlineWidth },
    options: { padding: 8 },
    heading: { ...typography.caption, flexShrink: 1 },
    plainHeading: { marginLeft: 42, marginTop: 6, marginBottom: 4 },
    back: { flexDirection: "row", alignItems: "center", minHeight: 44, gap: 10, paddingHorizontal: 12 },
    loading: { minHeight: 52, alignItems: "center", justifyContent: "center" },
    message: { ...typography.body, marginVertical: 8, paddingHorizontal: 14 },
    option: { flexDirection: "row", alignItems: "center", minHeight: 46, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12, gap: 12 },
    check: { width: 18 },
    optionText: { ...typography.body, fontSize: 16, flex: 1 },
});
