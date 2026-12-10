import { actions } from "../../../theme/actions";
import styles from "./NotificationSettingsCard.styles";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { AppState, Linking, Pressable, Switch, Text, View } from "react-native";

import {
    getDepartureAlarmCapabilities,
    openExactAlarmSettings,
    openFullScreenAlarmSettings,
    openNotificationSettings,
    type DepartureAlarmCapabilities,
} from "../../../notification/departureAlarm";
import { requestPushPermissionAndRegisterCurrentDevice } from "../../../notification/pushPermission";
import { useTheme } from "../../../theme/ThemeContext";
import { getScheduleAlertModeLabel, MAP_CHECK_HINT } from "../../scheduleAlertMode";
import ScheduleTravelTimes from "./ScheduleTravelTimes";
import AlarmSoundSettings from "./AlarmSoundSettings";
import { AlarmModeOption, CompactAlarmModeOption } from "./NotificationAlertModeOptions";
import type { NotificationSettingsCardProps as Props } from "./NotificationSettingsCard.types";
import { getCustomAlarmIssue, getNotificationPermissionIssue } from "./notificationAlarmIssues";
import { getNotificationSettingsPalette } from "./notificationSettingsPalette";
import NotificationPermissionAction from "./NotificationPermissionAction";

/** 출발 알림의 활성화·방식·권한·알람음을 한곳에서 설정하도록 전체 상호작용을 조율합니다. */
export default function NotificationSettingsCard({
    variant = "card",
    inlinePermission = false,
    initiallyExpanded = false,
    routeReady,
    enabled,
    alertMode,
    routeInfo,
    startAt,
    arrivalLeadMinutes = 0,
    routePlannedArrivalAt,
    savedAlarmEstimate,
    dateTimePickerOpen,
    travelMinutes,
    arrivalDisabled,
    onArrivalEditorToggle,
    onArrivalLeadChange,
    onEnabledChange,
    onAlertModeChange,
}: Props) {
    const { colors, mode } = useTheme();
    const [expanded, setExpanded] = useState(initiallyExpanded && enabled);
    const [capabilities, setCapabilities] = useState<DepartureAlarmCapabilities | null>(null);
    const [capabilityLoading, setCapabilityLoading] = useState(false);
    const [capabilityError, setCapabilityError] = useState<string | null>(null);
    const [pendingAction, setPendingAction] = useState<
        | "notification"
        | "notificationPermission"
        | "exact"
        | "fullScreen"
        | null
    >(null);
    const [alarmFeedback, setAlarmFeedback] = useState<string | null>(null);
    const mountedRef = useRef(false);
    // An existing saved preference is independent of this device's permission.
    const enableAfterPermission = useRef(false);
    const onEnabledChangeRef = useRef(onEnabledChange);
    onEnabledChangeRef.current = onEnabledChange;
    const permissionActionPending = useRef(false);
    const capabilityRequestRef = useRef(0);
    const canEnable = routeReady;
    const {
        accentBlue,
        selectedBackground,
        segmentedTrackBackground,
        segmentedSelectedBackground,
        segmentedUnselectedText,
        inactiveSwitchTrack,
        warningColor,
    } = getNotificationSettingsPalette({ dark: mode === "dark", surface: colors.surface });
    const showAlarmControls = enabled && alertMode === "ALARM";
    const flat = variant === "flat";
    const muted = mode === "dark" ? "#AEAEB2" : colors.textSecondary;

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            capabilityRequestRef.current += 1;
        };
    }, []);

    const refreshCapabilities = useCallback(async () => {
        const requestId = capabilityRequestRef.current + 1;
        capabilityRequestRef.current = requestId;
        if (mountedRef.current) {
            setCapabilityLoading(true);
            setCapabilityError(null);
        }
        try {
            const next = await getDepartureAlarmCapabilities();
            if (mountedRef.current && capabilityRequestRef.current === requestId) {
                setCapabilities(next);
                if (enableAfterPermission.current) {
                    enableAfterPermission.current = false;
                    if (next.notificationAuthorized && !getNotificationPermissionIssue(next)) {
                        onEnabledChangeRef.current(true);
                        setExpanded(true);
                    }
                }
            }
        } catch {
            if (mountedRef.current && capabilityRequestRef.current === requestId) {
                enableAfterPermission.current = false;
                setCapabilities(null);
                setCapabilityError("출발 알람 상태를 불러오지 못했어요.");
            }
        } finally {
            if (mountedRef.current && capabilityRequestRef.current === requestId) {
                setCapabilityLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        if (!enabled && !inlinePermission) {
            capabilityRequestRef.current += 1;
            setCapabilities(null);
            setCapabilityError(null);
            return undefined;
        }
        refreshCapabilities().catch(() => undefined);
        const subscription = AppState.addEventListener("change", state => {
            if (state === "active") refreshCapabilities().catch(() => undefined);
        });
        return () => {
            subscription.remove();
            capabilityRequestRef.current += 1;
        };
    }, [enabled, inlinePermission, refreshCapabilities]);

    const openAlarmSetting = useCallback(async (kind: "notification" | "exact" | "fullScreen") => {
        setPendingAction(kind);
        setAlarmFeedback(null);
        try {
            const opened =
                kind === "notification"
                    ? (await openNotificationSettings().catch(() => false)) ||
                        (await Linking.openSettings().then(() => true))
                    : kind === "exact"
                    ? await openExactAlarmSettings()
                    : await openFullScreenAlarmSettings();
            if (!mountedRef.current) return;
            if (!opened) enableAfterPermission.current = false;
            setAlarmFeedback(opened ? null : "설정 화면을 열지 못했어요. 기기 설정에서 NoLate 알림을 열어 주세요.");
        } catch {
            if (!mountedRef.current) return;
            enableAfterPermission.current = false;
            setAlarmFeedback("설정 화면을 열지 못했어요. 잠시 후 다시 시도해 주세요.");
        } finally {
            if (mountedRef.current) setPendingAction(null);
        }
    }, []);

    const requestNotificationPermission = useCallback(async () => {
        setPendingAction("notificationPermission");
        setAlarmFeedback(null);
        try {
            const granted = await requestPushPermissionAndRegisterCurrentDevice();
            if (!mountedRef.current) return;
            await refreshCapabilities();
            if (!granted && mountedRef.current && !inlinePermission) {
                setAlarmFeedback("알림을 허용해야 출발 알림을 받을 수 있어요.");
            }
        } catch {
            if (!mountedRef.current) return;
            await refreshCapabilities().catch(() => undefined);
            if (!mountedRef.current) return;
            setAlarmFeedback("알림 권한은 확인했지만 기기 등록을 마치지 못했어요. 잠시 후 다시 시도해 주세요.");
        } finally {
            if (mountedRef.current) setPendingAction(null);
        }
    }, [refreshCapabilities, inlinePermission]);

    const notificationPermissionIssue = getNotificationPermissionIssue(capabilities);
    const alarmSpecificIssue = showAlarmControls ? getCustomAlarmIssue(capabilities) : null;
    const visibleNotificationIssue = notificationPermissionIssue ?? alarmSpecificIssue;
    const visibleNotificationIssueActionPending =
        visibleNotificationIssue?.action === "requestNotification"
            ? pendingAction === "notificationPermission"
            : visibleNotificationIssue?.action === "openSetting"
            ? pendingAction === visibleNotificationIssue.settingKind
            : false;
    const permissionAction = inlinePermission && enabled ? notificationPermissionIssue : null;
    const resolveNotificationIssue = async (enable = false) => {
        if (!visibleNotificationIssue || pendingAction !== null || permissionActionPending.current) return;
        permissionActionPending.current = true;
        enableAfterPermission.current = enable;
        if (inlinePermission) setExpanded(false);
        try {
            if (visibleNotificationIssue.action === "requestNotification") await requestNotificationPermission();
            else await openAlarmSetting(visibleNotificationIssue.settingKind);
        } finally {
            permissionActionPending.current = false;
        }
    };
    const changeEnabled = (value: boolean) => {
        if (value && inlinePermission && notificationPermissionIssue) {
            resolveNotificationIssue(true).catch(() => undefined);
            return;
        }
        enableAfterPermission.current = false;
        setAlarmFeedback(null);
        setExpanded(value);
        onEnabledChange(value);
    };
    const customAlarmUnsupported =
        capabilities !== null && (capabilities.supported !== true || capabilities.platform === "other");
    const permissionBusy = pendingAction !== null || visibleNotificationIssueActionPending;
    const warningBackground = mode === "dark" ? "rgba(255,191,105,0.12)" : "rgba(168,92,0,0.08)";

    return (
        <View
            testID={flat ? "notification-settings-flat" : "notification-settings-card"}
            style={[styles.flatContainer, inlinePermission && (
                (enabled && expanded) || alarmFeedback != null || capabilityError != null ||
                (enabled && !permissionAction && (visibleNotificationIssue != null || (showAlarmControls && customAlarmUnsupported)))
            ) && styles.inlineDetails]}
        >
            {routeReady && startAt && (
                <ScheduleTravelTimes startAt={startAt} routeInfo={routeInfo} arrivalLeadMinutes={arrivalLeadMinutes}
                    onArrivalLeadChange={onArrivalLeadChange} arrivalDisabled={arrivalDisabled} travelMinutes={travelMinutes}
                    dateTimePickerOpen={dateTimePickerOpen} onEditorToggle={onArrivalEditorToggle}
                    routePlannedArrivalAt={routePlannedArrivalAt} savedAlarmEstimate={savedAlarmEstimate} />
            )}
            <View testID="notification-settings-toggle-row"
                style={[styles.header, { borderTopColor: colors.border }]}>
                <Pressable
                    testID="notification-alert-mode-disclosure"
                    accessibilityRole="button"
                    accessibilityLabel="출발 알림 설정"
                    accessibilityState={{ expanded: enabled && expanded, disabled: !enabled }}
                    accessibilityValue={{ text: enabled ? getScheduleAlertModeLabel(alertMode) : "꺼짐" }}
                    disabled={!enabled}
                    onPress={() => setExpanded(open => !open)}
                    style={({ pressed }) => [styles.disclosure, permissionAction && styles.permissionDisclosure, pressed && styles.pressedRow]}
                >
                    <Text style={[styles.title, permissionAction && styles.permissionTitle, { color: colors.textPrimary }]}>출발 알림</Text>
                    {enabled && !expanded && !permissionAction && <Text style={[styles.currentMode, { color: muted }]}>{getScheduleAlertModeLabel(alertMode)}</Text>}
                    {enabled && <Ionicons accessible={false} name={expanded ? "chevron-up-outline" : "chevron-down-outline"} size={16} color={muted} />}
                </Pressable>
                {permissionAction ? (
                    <NotificationPermissionAction action={permissionAction.action} hint={permissionAction.description}
                        busy={permissionBusy} onPress={() => resolveNotificationIssue()} />
                ) : <Switch
                    accessibilityLabel={flat ? "출발 알림 사용" : "출발 알림"}
                    accessibilityHint={canEnable || enabled ? undefined : "경로 선택이 필요합니다"}
                    value={enabled}
                    disabled={(!canEnable && !enabled) || (inlinePermission && (permissionBusy || (!capabilities && capabilityLoading)))}
                    onValueChange={changeEnabled}
                    trackColor={{ false: inactiveSwitchTrack, true: accentBlue }}
                    hitSlop={{ top: 10, bottom: 10, left: 4, right: 4 }}
                    thumbColor="#FFFFFF"
                    style={styles.compactSwitch}
                />}
            </View>

            {!routeReady ? (
                <Text style={[styles.notice, { color: colors.textSecondary }]}>출발지와 도착지를 입력하면 알림을 켤 수 있어요.</Text>
            ) : null}

            {!enabled && inlinePermission && alarmFeedback && (
                <Text accessibilityLiveRegion="polite" style={[styles.feedback, { color: colors.textSecondary }]}>{alarmFeedback}</Text>
            )}
            {enabled ? (
                <View style={styles.settings}>
                    {expanded && (flat ? (
                        <View testID="notification-mode-card" style={[styles.modeCard, { borderColor: colors.border, backgroundColor: colors.surface2 }]}>
                            <View
                                testID="notification-alert-mode-picker"
                                accessibilityRole="radiogroup"
                                accessibilityLabel="출발 알림 방식"
                                style={[
                                    styles.flatModeControl,
                                    { backgroundColor: segmentedTrackBackground },
                                ]}
                            >
                                {permissionAction && (
                                    <Pressable accessibilityRole="radio" accessibilityLabel="이 일정의 출발 알림 끄기"
                                        accessibilityState={{ checked: false }} onPress={() => changeEnabled(false)}
                                        style={({ pressed }) => [styles.compactModeButton, pressed && styles.pressedRow]}>
                                        <Text style={[styles.compactModeText, { color: segmentedUnselectedText }]}>없음</Text>
                                    </Pressable>
                                )}
                                <CompactAlarmModeOption
                                    mode="STANDARD"
                                    selected={alertMode === "STANDARD"}
                                    accentBlue={inlinePermission ? actions[mode].accent : accentBlue}
                                    selectedBackground={segmentedSelectedBackground}
                                    textSecondary={segmentedUnselectedText}
                                    onPress={() => onAlertModeChange("STANDARD")}
                                />
                                <CompactAlarmModeOption
                                    mode="ALARM"
                                    selected={alertMode === "ALARM"}
                                    accentBlue={inlinePermission ? actions[mode].accent : accentBlue}
                                    selectedBackground={segmentedSelectedBackground}
                                    textSecondary={segmentedUnselectedText}
                                    onPress={() => onAlertModeChange("ALARM")}
                                />
                            </View>
                        </View>
                    ) : (
                        <View
                            style={[styles.modeSection, { borderTopColor: colors.border }]}
                        >
                            <View style={styles.modeHeading}>
                                <Text style={[styles.modeHeadingTitle, { color: colors.textPrimary }]}>알림 방식</Text>
                            </View>
                            <View
                                testID="notification-alert-mode-picker"
                                accessibilityRole="radiogroup"
                                accessibilityLabel="출발 알림 방식"
                                style={[
                                    styles.modeRow,
                                    {
                                        borderColor: colors.inputBorder,
                                        backgroundColor: colors.inputBackground,
                                    },
                                ]}
                            >
                                <AlarmModeOption
                                    mode="STANDARD"
                                    selected={alertMode === "STANDARD"}
                                    accentBlue={accentBlue}
                                    selectedBackground={selectedBackground}
                                    borderColor={colors.inputBorder}
                                    textPrimary={colors.textPrimary}
                                    textSecondary={colors.textSecondary}
                                    onPress={() => onAlertModeChange("STANDARD")}
                                />
                                <AlarmModeOption
                                    mode="ALARM"
                                    selected={alertMode === "ALARM"}
                                    accentBlue={accentBlue}
                                    selectedBackground={selectedBackground}
                                    borderColor={colors.inputBorder}
                                    textPrimary={colors.textPrimary}
                                    textSecondary={colors.textSecondary}
                                    onPress={() => onAlertModeChange("ALARM")}
                                />
                            </View>
                        </View>
                    ))}

                    {expanded && !permissionAction && (
                        <Text style={[styles.modeFootnoteText, { color: colors.textSecondary }]}>
                            {MAP_CHECK_HINT}
                        </Text>
                    )}

                    {!permissionAction && visibleNotificationIssue ? (
                        <View
                            testID={notificationPermissionIssue
                                ? "notification-permission-notice"
                                : "notification-alarm-setting-notice"}
                            style={[
                                styles.flatAlarmIssueRow,
                                styles.notificationIssueRow,
                                {
                                    backgroundColor:
                                        visibleNotificationIssue.tone === "notice"
                                            ? selectedBackground
                                            : warningBackground,
                                },
                            ]}
                        >
                            <View style={[styles.flatAlarmIssueIcon, { backgroundColor: colors.inputBackground }]}>
                                <Ionicons
                                    accessible={false}
                                    name={
                                        visibleNotificationIssue.tone === "notice"
                                            ? "notifications-outline"
                                            : "volume-mute-outline"
                                    }
                                    size={19}
                                    color={visibleNotificationIssue.tone === "notice" ? accentBlue : warningColor}
                                />
                            </View>
                            <View style={styles.flatAlarmIssueCopy}>
                                <Text style={[styles.flatAlarmIssueTitle, { color: colors.textPrimary }]}>
                                    {visibleNotificationIssue.title}
                                </Text>
                                <Text style={[styles.flatAlarmIssueDescription, { color: colors.textSecondary }]}>
                                    {visibleNotificationIssue.description}
                                </Text>
                            </View>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={visibleNotificationIssue.accessibilityLabel}
                                accessibilityState={{ busy: visibleNotificationIssueActionPending }}
                                hitSlop={8}
                                disabled={pendingAction !== null}
                                onPress={() => resolveNotificationIssue()}
                                style={({ pressed }) => [
                                    styles.flatAlarmIssueAction,
                                    pressed && pendingAction === null && styles.pressedRow,
                                ]}
                            >
                                <Text style={[styles.flatAlarmIssueActionText, { color: accentBlue }]}>
                                    {visibleNotificationIssueActionPending
                                        ? visibleNotificationIssue.action === "requestNotification"
                                            ? "요청 중"
                                            : "여는 중"
                                        : visibleNotificationIssue.actionLabel}
                                </Text>
                            </Pressable>
                        </View>
                    ) : null}

                    {capabilityError && !capabilityLoading ? (
                        <View
                            testID="notification-permission-load-error"
                            style={[
                                styles.flatAlarmIssueRow,
                                styles.notificationIssueRow,
                                { backgroundColor: colors.inputBackground },
                            ]}
                        >
                            <View style={[styles.flatAlarmIssueIcon, { backgroundColor: selectedBackground }]}>
                                <Ionicons
                                    accessible={false}
                                    name="refresh-outline"
                                    size={19}
                                    color={colors.textSecondary}
                                />
                            </View>
                            <View style={styles.flatAlarmIssueCopy}>
                                <Text style={[styles.flatAlarmIssueTitle, { color: colors.textPrimary }]}>
                                    알림 권한을 확인하지 못했어요
                                </Text>
                                <Text style={[styles.flatAlarmIssueDescription, { color: colors.textSecondary }]}>
                                    잠시 후 다시 확인해 주세요.
                                </Text>
                            </View>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="알림 권한 다시 확인"
                                hitSlop={8}
                                disabled={capabilityLoading}
                                onPress={() => {
                                    refreshCapabilities().catch(() => undefined);
                                }}
                                style={({ pressed }) => [
                                    styles.flatAlarmIssueAction,
                                    pressed && styles.pressedRow,
                                ]}
                            >
                                <Text style={[styles.flatAlarmIssueActionText, { color: accentBlue }]}>다시 확인</Text>
                            </Pressable>
                        </View>
                    ) : null}

                    {alarmFeedback ? (
                        <Text
                            accessibilityLiveRegion="polite"
                            style={[styles.feedback, { color: colors.textSecondary }]}
                        >
                            {alarmFeedback}
                        </Text>
                    ) : null}

                    {showAlarmControls ? (
                        <View testID="notification-alarm-simple-controls" style={styles.flatAlarmPanel}>
                            {customAlarmUnsupported ? (
                                <View
                                    testID="notification-alarm-unavailable"
                                    style={[styles.flatAlarmIssueRow, { backgroundColor: warningBackground }]}
                                >
                                    <View
                                        style={[styles.flatAlarmIssueIcon, { backgroundColor: colors.inputBackground }]}
                                    >
                                        <Ionicons
                                            accessible={false}
                                            name="alert-circle-outline"
                                            size={19}
                                            color={warningColor}
                                        />
                                    </View>
                                    <View style={styles.flatAlarmIssueCopy}>
                                        <Text style={[styles.flatAlarmIssueTitle, { color: colors.textPrimary }]}>
                                            출발 알람을 사용할 수 없어요
                                        </Text>
                                        <Text
                                            style={[styles.flatAlarmIssueDescription, { color: colors.textSecondary }]}
                                        >
                                            푸시 알림으로 바꿔 주세요.
                                        </Text>
                                    </View>
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel="푸시 알림으로 전환"
                                        hitSlop={8}
                                        onPress={() => onAlertModeChange("STANDARD")}
                                        style={({ pressed }) => [
                                            styles.flatAlarmIssueAction,
                                            pressed && styles.pressedRow,
                                        ]}
                                    >
                                        <Text style={[styles.flatAlarmIssueActionText, { color: accentBlue }]}>
                                            푸시로 전환
                                        </Text>
                                    </Pressable>
                                </View>
                            ) : null}
                        </View>
                    ) : null}
                    <AlarmSoundSettings
                        available={expanded && showAlarmControls && !customAlarmUnsupported}
                        disabled={pendingAction !== null}
                        flat={flat}
                    />
                </View>
            ) : null}
        </View>
    );
}
