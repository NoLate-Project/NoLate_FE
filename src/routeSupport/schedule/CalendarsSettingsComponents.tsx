import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

import type {
    ScheduleCalendarMember,
    ScheduleCalendarRole,
    ScheduleShareContentMode,
} from "../../api/scheduleCalendars";
import { useTheme } from "../../modules/theme/ThemeContext";
import styles from "./calendars.styles";

const BRAND_BLUE = "#2F80FF";
export const CALENDAR_COLORS = [
    { color: BRAND_BLUE, name: "파랑" },
    { color: "#16A085", name: "청록" },
    { color: "#34C759", name: "초록" },
    { color: "#FF3B30", name: "빨강" },
    { color: "#AF52DE", name: "보라" },
    { color: "#FF9500", name: "주황" },
];
const SINGLE_COLOR_ROW_WIDTH = 304;

/** 캘린더 권한 코드를 멤버 목록에 표시할 짧은 한글 레이블로 변환합니다. */
export function roleLabel(role: ScheduleCalendarRole) {
    if (role === "OWNER") return "소유자";
    if (role === "CO_OWNER") return "공동 소유자";
    if (role === "EDITOR") return "편집";
    return "보기";
}

/** 미리 정의된 캘린더 색상을 단일 선택 라디오 목록으로 렌더링합니다. */
export function ColorPicker({ value, onChange, disabled = false, showHeading = true }: {
    value: string; onChange: (value: string) => void; disabled?: boolean; showHeading?: boolean;
}) {
    const { colors, mode } = useTheme();
    const { width, fontScale } = useWindowDimensions();
    const [measuredWidth, setMeasuredWidth] = React.useState(0);
    const standardLayout = fontScale <= 1.35;
    const availableWidth = measuredWidth || width - 36;
    const groups = standardLayout && availableWidth < SINGLE_COLOR_ROW_WIDTH
        ? [CALENDAR_COLORS.slice(0, 3), CALENDAR_COLORS.slice(3)]
        : [CALENDAR_COLORS];
    const selectedName = CALENDAR_COLORS.find(option => option.color === value)?.name;
    return (
        <View
            style={standardLayout && styles.colorPicker}
            onLayout={standardLayout ? event => setMeasuredWidth(event.nativeEvent.layout.width) : undefined}
        >
            {standardLayout && showHeading && <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {selectedName ? `색상 · ${selectedName}` : "색상"}
            </Text>}
            {groups.map(group => (
                <View key={group[0].color} style={[styles.colorRow, standardLayout && styles.colorRowStandard]}>
                    {group.map(({ color, name }) => {
                        const selected = value === color;
                        return (
                            <Pressable
                                key={color}
                                accessibilityRole="radio"
                                accessibilityLabel={`${name} 색상`}
                                accessibilityState={{ selected, disabled }}
                                disabled={disabled}
                                onPress={() => onChange(color)}
                                style={[
                                    styles.colorButton,
                                    selected && styles.colorButtonSelected,
                                    selected && standardLayout && mode === "dark" && styles.colorButtonSelectedDark,
                                ]}
                            >
                                <View style={[styles.colorSwatch, { backgroundColor: color }]}>
                                    {selected && standardLayout && <Ionicons accessible={false} name="checkmark-outline" size={17} color="#111827" />}
                                </View>
                            </Pressable>
                        );
                    })}
                </View>
            ))}
        </View>
    );
}

/** 공유 캘린더에 일정만 포함할지 개인별 이동 경로까지 포함할지 선택하게 합니다. */
export function ContentModeControl({
    value,
    onChange,
    disabled = false,
    busy = false,
}: {
    value: ScheduleShareContentMode;
    onChange: (value: ScheduleShareContentMode) => void;
    disabled?: boolean;
    busy?: boolean;
}) {
    const { colors, mode } = useTheme();
    const largeText = useWindowDimensions().fontScale > 1.35;
    const accent = mode === "dark" ? "#8BB7FF" : "#185ACC";
    return (
        <View style={[styles.modeControl, largeText && styles.modeControlStacked, { backgroundColor: colors.surface2 }]}>
            {([
                ["SCHEDULE_ONLY", "일정만", "calendar-outline"],
                ["SCHEDULE_AND_TRAVEL", "일정과 경로", "navigate-outline"],
            ] as const).map(([modeValue, label, icon]) => {
                const active = value === modeValue;
                return (
                    <Pressable
                        key={modeValue}
                        accessibilityRole="radio"
                        accessibilityLabel={label}
                        accessibilityState={{ selected: active, checked: active, disabled, busy }}
                        disabled={disabled}
                        onPress={() => onChange(modeValue)}
                        style={[styles.modeOption, largeText && styles.modeOptionStacked, active && { backgroundColor: colors.surface, borderColor: colors.border }]}
                    >
                        <Ionicons accessible={false} name={icon} size={16} color={active ? accent : colors.textSecondary} />
                        <Text style={[styles.modeText, { color: active ? accent : colors.textSecondary }]} maxFontSizeMultiplier={1.8} lineBreakStrategyIOS="hangul-word">{label}</Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

type MemberRole = Exclude<ScheduleCalendarRole, "OWNER">;

const roles: { role: MemberRole; detail: string }[] = [
    { role: "VIEWER", detail: "일정을 보고 내 경로와 출발 알림을 설정해요." },
    { role: "EDITOR", detail: "일정과 카테고리를 만들고 수정하거나 삭제해요." },
    { role: "CO_OWNER", detail: "편집 권한에 더해 일정과 카테고리를 옮기고 보기·편집 멤버를 관리해요." },
];

export function canManageMember(actor: ScheduleCalendarRole, target: ScheduleCalendarRole) {
    return target !== "OWNER" && (actor === "OWNER" ||
        (actor === "CO_OWNER" && (target === "VIEWER" || target === "EDITOR")));
}

/** 선택한 역할은 ‘권한 저장’을 누를 때만 적용한다. 소유권 이전과 제거는 별도 확인한다. */
export function MemberRow({ member, actor, expanded, onToggle, busy, onRoleChange, onRemove, onTransfer }: {
    member: ScheduleCalendarMember;
    actor: ScheduleCalendarRole;
    expanded: boolean;
    onToggle: () => void;
    busy: boolean;
    onRoleChange: (role: MemberRole) => void;
    onRemove: () => void;
    onTransfer: () => void;
}) {
    const { colors, mode } = useTheme();
    const large = useWindowDimensions().fontScale > 1.35;
    const accent = mode === "dark" ? "#8BB7FF" : "#205CC6";
    const detailInk = mode === "dark" ? "#AEAEB2" : "#595961";
    const buttonInk = mode === "dark" ? colors.background : "#FFFFFF";
    const dangerInk = mode === "dark" ? "#FF6961" : "#D70015";
    const name = member.name?.trim() || member.email || `회원 #${member.memberId}`;
    const editable = canManageMember(actor, member.role);
    const open = editable && expanded;
    const [draft, setDraft] = React.useState(member.role);
    React.useEffect(() => setDraft(member.role), [open, member.role]);
    const label = roleLabel(member.role);
    const mismatch = draft !== member.role && draft !== "OWNER" && (draft !== "CO_OWNER" || actor === "OWNER");
    return (
        <View style={[styles.memberSeparator, { borderBottomColor: colors.border }]}>
            <Pressable accessibilityRole={editable ? "button" : "text"}
                accessibilityLabel={`${name}, ${label}${editable ? ", 권한 관리" : ""}`}
                accessibilityState={editable ? { expanded: open, disabled: busy } : undefined}
                disabled={!editable || busy} onPress={onToggle}
                style={({ pressed }) => [styles.memberRow, large && styles.memberRowWrap, pressed && styles.disabledAction]}>
                <View style={[styles.avatar, { backgroundColor: colors.surface2 }]}>
                    <Ionicons accessible={false} name="person-outline" size={17} color={colors.textSecondary} />
                </View>
                <View style={styles.rowText}>
                    <Text style={[styles.memberName, { color: colors.textPrimary }]} numberOfLines={large ? undefined : 1}>{name}</Text>
                    {!!member.email && member.email !== name && (
                        <Text style={[styles.rowMeta, { color: colors.textSecondary }]} numberOfLines={large ? undefined : 1}>{member.email}</Text>
                    )}
                </View>
                <View style={styles.memberActions}>
                    <Text style={[styles.roleStatic, { color: editable ? accent : colors.textSecondary }]}>{label}</Text>
                    {editable && <Ionicons accessible={false} name={open ? "chevron-up-outline" : "chevron-down-outline"} size={15} color={accent} />}
                </View>
            </Pressable>
            {open && <View style={[styles.roleEditor, { backgroundColor: colors.surface }]}>
                {roles.filter(option => actor === "OWNER" || option.role !== "CO_OWNER").map(option => (
                    <Pressable key={option.role} accessibilityRole="radio" accessibilityLabel={roleLabel(option.role)}
                        accessibilityHint={option.detail} accessibilityState={{ checked: draft === option.role, disabled: busy }}
                        disabled={busy} onPress={() => setDraft(option.role)} style={styles.roleChoice}>
                        <Ionicons accessible={false} name={draft === option.role ? "radio-button-on-outline" : "radio-button-off-outline"}
                            size={21} color={draft === option.role ? accent : colors.textSecondary} />
                        <View style={styles.rowText}>
                            <Text style={[styles.preferenceTitle, { color: colors.textPrimary }]}>{roleLabel(option.role)}</Text>
                            <Text style={[styles.explanation, { color: detailInk }]}>{option.detail}</Text>
                        </View>
                    </Pressable>
                ))}
                {mismatch && <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy, busy }}
                    onPress={() => onRoleChange(draft)} style={[styles.shareButton, { backgroundColor: accent }]}>
                    <Text style={[styles.shareButtonText, { color: buttonInk }]}>{busy ? "저장 중" : "권한 저장"}</Text>
                </Pressable>}
                <View style={[styles.sensitiveActions, { borderTopColor: colors.border }]}>
                    {actor === "OWNER" && <Pressable accessibilityRole="button" disabled={busy} onPress={onTransfer} style={styles.renameAction}>
                        <Text style={[styles.preferenceTitle, { color: colors.textPrimary }]}>소유권 이전</Text>
                    </Pressable>}
                    <Pressable accessibilityRole="button" disabled={busy} onPress={onRemove} style={styles.renameAction}>
                        <Text style={[styles.preferenceTitle, { color: dangerInk }]}>멤버 내보내기</Text>
                    </Pressable>
                </View>
            </View>}
        </View>
    );
}
