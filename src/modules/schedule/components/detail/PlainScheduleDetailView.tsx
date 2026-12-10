import ScheduleAssignmentRows, { type ChangeAssignment } from "./ScheduleAssignmentRows";
import { actionFill, actions, buttonStyles } from "../../../theme/actions";
import { typography } from "../../../theme/typography";
import { ScheduleBannerAd } from "../../../advertising/ScheduleBannerAd";
import PersonalStartReminderControl from '../form/PersonalStartReminderControl';
import DepartureMapCard, { type DepartureMapSummary } from "./DepartureMapCard";
import { DepartureButton, type DepartureAction } from "./DepartureButton";
import { ImportedTicketDisclosure } from './ImportedTicketSummary';
import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Reanimated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import { Ionicons as ExpoIonicons } from "@expo/vector-icons";

import { useTheme } from "../../../theme/ThemeContext";
import { buildPlainScheduleDetailPresentation } from "../../plainScheduleDetailPresentation";
import type { ScheduleTravelClock } from "../../scheduleTravelClock";
import type { ScheduleItem } from "../../types";
import { useSystemReduceMotion } from "../../../performance/useSystemReduceMotion";
import {
    SCHEDULE_EDITOR_EXIT_MS,
    ScheduleDetailEditingContext,
    ScheduleDetailEditResultContext,
} from "../../../../routeSupport/schedule/ScheduleDetailEditorTransition";

export const PLAIN_SCHEDULE_DETAIL_HEADER_BODY_HEIGHT = 60;
export const PLAIN_SCHEDULE_DETAIL_CONTENT_GAP = 4;

const routeConfirmationEntrance = FadeIn.duration(240).reduceMotion(ReduceMotion.System);

function Ionicons(props: React.ComponentProps<typeof ExpoIonicons>) {
    return <ExpoIonicons {...props} accessible={false} importantForAccessibility="no" />;
}

type Props = {
    advertisingEnabled?: boolean;
    item: ScheduleItem;
    travelClock?: ScheduleTravelClock;
    contentTopInset: number;
    contentBottomInset: number;
    onAddMemo?: () => void;
    onChangeAssignment?: ChangeAssignment;
    onRefreshAssignment?: () => void;
    participants?: {
        count: number;
        expanded: boolean;
        onToggle: () => void;
        chevronStyle?: React.ComponentProps<typeof Animated.View>["style"];
        renderRows: () => React.ReactNode;
    };
    travelPlan?: {
        mapSummary?: DepartureMapSummary;
        setupOnly?: boolean;
        departureAction?: DepartureAction;
        statusLabel: string;
        actionLabel: string;
        pending: boolean;
        confirmed?: boolean;
        onPress: (restoreFocus?: () => void) => void;
    };
};

type DetailSection = "title" | "time" | "location" | "notification" | "memo";

function changedSections(previous: ScheduleItem, updated: ScheduleItem): DetailSection[] {
    const before = buildPlainScheduleDetailPresentation(previous);
    const after = buildPlainScheduleDetailPresentation(updated);
    const sections: DetailSection[] = [];
    if (before.title !== after.title || previous.calendarId !== updated.calendarId || previous.category.id !== updated.category.id
        || before.categoryTitle !== after.categoryTitle
        || before.categoryColor !== after.categoryColor) sections.push("title");
    if (before.dateLabel !== after.dateLabel || before.timeRangeLabel !== after.timeRangeLabel
        || before.durationLabel !== after.durationLabel) sections.push("time");
    if (after.location && before.location !== after.location) sections.push("location");
    if (updated.notificationEnabled && before.notificationLabel !== after.notificationLabel) sections.push("notification");
    if (after.notes && before.notes !== after.notes) sections.push("memo");
    return sections;
}

export default function PlainScheduleDetailView({
    item,
    travelClock,
    contentTopInset,
    contentBottomInset,
    advertisingEnabled = false,
    onAddMemo,
    onChangeAssignment,
    onRefreshAssignment,
    participants,
    travelPlan,
}: Props) {
    // The fixed toolbar is outside the scroll viewport. Only the gap scrolls with the title.
    const topGap = Math.min(PLAIN_SCHEDULE_DETAIL_CONTENT_GAP, contentTopInset);
    const { fontScale } = useWindowDimensions();
    const largeTravelPlanText = fontScale > 1.35;
    const { colors, mode } = useTheme();
    const presentation = useMemo(
        () => buildPlainScheduleDetailPresentation(item),
        [item]
    );
    const accent = actions[mode].accent;
    const hasNotification = item.notificationEnabled === true;
    const mapSummary = travelPlan?.mapSummary;
    const separateNotification = hasNotification && !mapSummary;
    const locationInMapCard = Boolean(mapSummary && (presentation.location === mapSummary.destination
        || presentation.location?.replace(/\s*→\s*/g, " → ") === `${mapSummary.origin} → ${mapSummary.destination}`));
    const separateLocation = locationInMapCard ? undefined : presentation.location;
    const directShare = item.calendarId == null && item.sharePermission != null && item.sharePermission !== "OWNER";
    const panel = { backgroundColor: mode === "dark" ? colors.surface : colors.surface2 };
    const muted = mode === "dark" ? colors.textSecondary : "#565D69";
    const editing = useContext(ScheduleDetailEditingContext);
    const editResult = useContext(ScheduleDetailEditResultContext);
    const reduceMotion = useSystemReduceMotion();
    const handled = useRef<typeof editResult>(null);
    const scroll = useRef<ScrollView>(null);
    const routeButton = useRef<View>(null);
    const page = useRef<View>(null);
    const sections = useRef<Partial<Record<DetailSection, View | null>>>({});
    const viewport = useRef({ offset: 0, height: 0 });
    const [highlights, setHighlights] = useState<DetailSection[]>([]);
    const glow = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (editing || !editResult || editResult === handled.current || editResult.updated.id !== item.id) {
            setHighlights(current => current.length ? [] : current);
            return;
        }
        const changed = changedSections(editResult.previous, editResult.updated);
        if (!changed.length) {
            handled.current = editResult;
            return;
        }
        let active = true;
        const timer = setTimeout(() => {
            handled.current = editResult;
            const content = page.current;
            const target = sections.current[changed[0]];
            if (target && content && viewport.current.height > 0) {
                target.measureLayout(content, (_x, y, _width, height) => {
                    if (!active) return;
                    const top = y + topGap;
                    const { offset, height: visibleHeight } = viewport.current;
                    const visibleTop = offset + topGap;
                    const visibleBottom = offset + visibleHeight - 12;
                    const fits = height <= visibleHeight - topGap - 12;
                    const bottom = top + (fits ? height : Math.min(44, height));
                    if (top < visibleTop || bottom > visibleBottom) {
                        const nextOffset = top < visibleTop || !fits
                            ? top - topGap
                            : bottom - visibleHeight + 12;
                        scroll.current?.scrollTo({ y: Math.max(0, nextOffset), animated: false });
                    }
                });
            }
            if (reduceMotion) return;
            setHighlights(changed);
            glow.setValue(1);
            Animated.timing(glow, { toValue: 0, duration: 180, useNativeDriver: true, isInteraction: false })
                .start(({ finished }) => { if (active && finished) setHighlights([]); });
        }, reduceMotion ? 0 : SCHEDULE_EDITOR_EXIT_MS);
        return () => {
            active = false;
            clearTimeout(timer);
            glow.stopAnimation();
            glow.setValue(0);
        };
    }, [topGap, editing, editResult, glow, item.id, reduceMotion]);

    const section = (key: DetailSection, content: React.ReactNode) => (
        <View ref={view => { sections.current[key] = view; }} collapsable={false}>
            {content}
            {highlights.includes(key) && (
                <Animated.View
                    testID={`schedule-edit-highlight-${key}`}
                    pointerEvents="none"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={[styles.editHighlight, { backgroundColor: `${accent}26`, opacity: glow }]}
                />
            )}
        </View>
    );

    const memo = presentation.notes ? section("memo", (
        <View testID="plain-schedule-detail-memo" accessible
            accessibilityLabel={`메모 ${presentation.notes}`} style={[styles.card, styles.memoSection, panel]}>
            <Text style={[styles.sectionTitle, { color: muted }]}>메모</Text>
            <Text style={[styles.notesText, { color: colors.textPrimary }]}>{presentation.notes}</Text>
        </View>
    )) : onAddMemo ? section("memo", (
        <Pressable accessibilityRole="button" accessibilityLabel="메모 추가" onPress={onAddMemo}
            style={({ pressed }) => [styles.card, styles.addMemoRow, panel, pressed && { backgroundColor: actions[mode].selected }]}>
            <Ionicons name="pencil-outline" size={17} color={colors.textSecondary} />
            <Text style={[styles.addMemoLabel, { color: colors.textSecondary }]}>메모 추가</Text>
        </Pressable>
    )) : null;

    const mapCard = mapSummary && travelPlan ? (
        <DepartureMapCard summary={mapSummary} actionLabel={travelPlan.actionLabel} onOpen={() => travelPlan.onPress()}>
            {section("notification", <View testID="plain-schedule-detail-notification" accessible
                accessibilityLabel={mapSummary.notificationLabel} style={styles.mapNotification}>
                <Ionicons name="notifications-outline" size={15} color={colors.textSecondary} />
                <Text lineBreakStrategyIOS="hangul-word" style={[styles.mapNotificationText, { color: muted }]}>
                    {mapSummary.notificationLabel}
                </Text>
            </View>)}
        </DepartureMapCard>
    ) : null;

    const showSetupRow = travelPlan?.setupOnly && !mapCard;
    const manualDeparture = !mapCard ? travelPlan?.departureAction : undefined;
    const personalDeparture = manualDeparture?.shared ? undefined : manualDeparture;
    const openTravelPlan = () => travelPlan?.onPress(() => {
        if (routeButton.current) AccessibilityInfo.sendAccessibilityEvent?.(routeButton.current, "focus");
    });

    return (
        <ScrollView
            testID="plain-schedule-detail"
            key={`${item.id}:${fontScale}`}
            contentInsetAdjustmentBehavior="never"
            ref={scroll}
            onLayout={event => { viewport.current.height = event.nativeEvent.layout.height; }}
            onScroll={event => { viewport.current.offset = event.nativeEvent.contentOffset.y; }}
            scrollEventThrottle={16}
            style={[styles.root, { marginTop: contentTopInset - topGap, backgroundColor: colors.background }]}
            contentContainerStyle={[
                styles.content,
                {
                    paddingTop: topGap,
                    paddingBottom: contentBottomInset,
                },
            ]}
            showsVerticalScrollIndicator={false}
        >
            <View ref={page} collapsable={false} testID="plain-schedule-detail-page" style={styles.pageContent}>

                <View testID="plain-schedule-overview" style={[styles.card, styles.overview, panel, directShare && !participants && styles.withoutDetails]}>
                    {section("title", <Text accessibilityRole="header" lineBreakStrategyIOS="hangul-word"
                        style={[styles.heroTitle, { color: colors.textPrimary }]}>{presentation.title}</Text>)}
                    {separateLocation && section("location", (
                        <View testID="plain-schedule-detail-location" accessible accessibilityLabel={`장소 ${separateLocation}`}
                            style={styles.location}>
                            <Ionicons name="location-outline" size={17} color={muted} />
                            <Text style={[styles.locationText, { color: muted }]}>{separateLocation}</Text>
                        </View>
                    ))}
                    {!directShare && (
                        <View style={styles.assignment}>
                            <ScheduleAssignmentRows key={JSON.stringify([item.id, item.calendarId, item.category.id])}
                                item={item} onChange={onChangeAssignment} onRefresh={onRefreshAssignment} />
                        </View>
                    )}
                    {participants && (
                        <View style={[styles.participants, directShare && styles.assignment, { borderTopColor: colors.border }]}>
                            <Pressable testID="plain-schedule-detail-participants" accessibilityRole="button"
                                accessibilityLabel={`참여자 ${participants.count}명`} accessibilityState={{ expanded: participants.expanded }}
                                onPress={participants.onToggle}
                                style={({ pressed }) => [styles.disclosure, pressed && { backgroundColor: actions[mode].selected }]}>
                                <Ionicons name="people-outline" size={20} color={muted} />
                                <Text style={[styles.flexLabel, { color: colors.textPrimary }]}>참여자</Text>
                                <Text testID="plain-schedule-detail-participant-count" style={[styles.count, { color: colors.textPrimary }]}>
                                    {participants.count}명
                                </Text>
                                <Animated.View pointerEvents="none" style={participants.chevronStyle}>
                                    <Ionicons name="chevron-down-outline" size={17} color={muted} />
                                </Animated.View>
                            </Pressable>
                            {participants.expanded && (
                                <View style={[styles.roster, { borderTopColor: colors.border }]}>
                                    {participants.renderRows()}
                                    {manualDeparture?.shared && <View style={styles.participantAction}>
                                        <DepartureButton {...manualDeparture} />
                                    </View>}
                                </View>
                            )}
                        </View>
                    )}
                </View>
                <View testID="plain-schedule-detail-info-group" style={[styles.card, panel]}>
                    {section("time", (
                        <View testID="plain-schedule-detail-time" accessible
                            accessibilityLabel={`일시 ${presentation.dateLabel} ${presentation.timeRangeLabel}`} style={styles.eventTiming}>
                            <Text testID="plain-schedule-detail-date" lineBreakStrategyIOS="hangul-word" style={[typography.body, { color: muted }]}>
                                {presentation.dateLabel}
                            </Text>
                            <Text testID="plain-schedule-event-time" style={[styles.eventTime, { color: colors.textPrimary }]}>
                                {presentation.timeRangeLabel}
                            </Text>
                        </View>
                    ))}
                    {!mapSummary && travelClock && <View style={[styles.travelTimeRow, { borderTopColor: colors.border }]}>
                        <Text style={[typography.label, { color: muted }]}>{travelClock.label}</Text>
                        <Text style={[typography.value, { color: colors.textPrimary }]}>
                            {[travelClock.day, travelClock.clock].filter(Boolean).join(" ")}
                        </Text>
                    </View>}
                    {!mapSummary && <PersonalStartReminderControl item={item} />}
                    {separateNotification && section("notification", (
                        <View testID="plain-schedule-detail-notification" accessible
                            accessibilityLabel={`알림 ${presentation.notificationLabel}`}
                            style={[styles.travelTimeRow, { borderTopColor: colors.border }]}>
                            <Text style={[typography.value, { color: colors.textPrimary }]}>알림</Text>
                            <Text style={[typography.body, { color: muted }]}>{presentation.notificationLabel}</Text>
                        </View>
                    ))}
                </View>
                {showSetupRow && travelPlan && (
                    <View testID="plain-schedule-route-entry" style={[styles.card, panel, styles.setupRow]}>
                        <Text style={[typography.value, { color: colors.textPrimary }]}>내 경로</Text>
                        <Pressable testID="plain-schedule-departure-setting" ref={routeButton} accessibilityRole="button"
                            accessibilityLabel={`내 경로, ${travelPlan.actionLabel}`} onPress={openTravelPlan}
                            style={({ pressed }) => [buttonStyles.compact, styles.setupAction, actionFill(pressed)]}>
                            <Ionicons name="navigate-outline" size={17} color={actions.onPrimary} />
                            <Text style={buttonStyles.compactText}>{travelPlan.actionLabel}</Text>
                        </Pressable>
                    </View>
                )}
                <ImportedTicketDisclosure key={item.id} route={item.route} showBooking />

                {travelPlan && (!showSetupRow || personalDeparture) ? (
                    <View style={styles.travelPlanSection}>
                        {mapCard ? (
                            locationInMapCard ? section("location", mapCard) : mapCard
                        ) : showSetupRow ? null : (
                            <Pressable
                                ref={routeButton}
                                onPress={openTravelPlan}
                                disabled={travelPlan.pending}
                                accessibilityRole="button"
                                accessibilityLabel={travelPlan.actionLabel === "경로 설정" ? travelPlan.actionLabel : `이동 정보 ${travelPlan.actionLabel}`}
                                accessibilityValue={{ text: travelPlan.statusLabel }}
                                accessibilityState={{ busy: travelPlan.pending, disabled: travelPlan.pending }}
                                style={({ pressed }) => [
                                    styles.travelPlanRow,
                                    largeTravelPlanText && styles.travelPlanRowLarge,
                                    { borderColor: colors.border, backgroundColor: pressed ? colors.surface2 : colors.surface },
                                ]}
                            >
                                <View style={styles.travelPlanCopy}>
                                    <View style={styles.travelPlanHeading}>
                                        {travelPlan.confirmed && !largeTravelPlanText && (
                                            <Reanimated.View entering={routeConfirmationEntrance} testID="plain-schedule-route-confirmed">
                                                <Ionicons name="checkmark-circle-outline" size={18} color={accent} />
                                            </Reanimated.View>
                                        )}
                                        <Text style={[typography.value, { color: colors.textPrimary }]}>이동 정보</Text>
                                    </View>
                                    <Text accessibilityLiveRegion="polite" lineBreakStrategyIOS="hangul-word"
                                        style={[typography.label, { color: colors.textSecondary }]}>
                                        {travelPlan.statusLabel}
                                    </Text>
                                </View>
                                {!travelPlan.pending && (
                                    <View style={styles.setupValue}>
                                        <Text style={[styles.setupText, { color: colors.textPrimary }]}>{travelPlan.actionLabel}</Text>
                                        <Ionicons name="chevron-forward-outline" size={18} color={colors.textSecondary} />
                                    </View>
                                )}
                            </Pressable>
                        )}
                        {personalDeparture && <DepartureButton {...personalDeparture} />}
                    </View>
                ) : null}

                {memo}
                {advertisingEnabled && !editing && <ScheduleBannerAd enabled />}
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    participantAction: { marginVertical: 12 },
    editHighlight: { ...StyleSheet.absoluteFillObject, borderRadius: 16 },
    root: {
        flex: 1,
    },
    content: {
        paddingHorizontal: 16,
    },
    pageContent: {
        width: "100%",
        maxWidth: 560,
        alignSelf: "center",
    },
    card: { borderRadius: 16, overflow: "hidden", marginBottom: 16 },
    withoutDetails: { paddingBottom: 18 },
    overview: { paddingHorizontal: 20, paddingTop: 18 },
    heroTitle: { ...typography.pageTitle, letterSpacing: -0.5 },
    location: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
    locationText: { ...typography.body, flex: 1 },
    assignment: { marginTop: 14 },
    participants: { borderTopWidth: StyleSheet.hairlineWidth },
    disclosure: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, paddingVertical: 10 },
    flexLabel: { ...typography.value, flex: 1 },
    count: { ...typography.value, fontSize: 16 },
    roster: { borderTopWidth: StyleSheet.hairlineWidth },
    eventTiming: { paddingHorizontal: 20, paddingVertical: 15, gap: 4 },
    eventTime: { ...typography.sheetTitle, fontVariant: ["tabular-nums"], letterSpacing: -0.35 },
    travelTimeRow: {
        marginHorizontal: 20, minHeight: 52, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth,
        flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12,
    },
    setupRow: {
        flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between",
        paddingHorizontal: 20, paddingVertical: 14, gap: 10,
    },
    setupAction: { flexDirection: "row", gap: 6, paddingHorizontal: 16, paddingVertical: 10, minWidth: 120 },
    setupText: { ...typography.body, flexShrink: 1 },
    setupValue: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
    mapNotification: { flexDirection: "row", alignItems: "center", gap: 6 },
    mapNotificationText: { flexShrink: 1, ...typography.label },
    travelPlanSection: {
        gap: 12,
        marginBottom: 16,
    },
    travelPlanRow: {
        minHeight: 64,
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: 14,
        paddingHorizontal: 16,
        paddingVertical: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
    },
    travelPlanRowLarge: { flexDirection: "column", alignItems: "flex-start" },
    travelPlanHeading: { flexDirection: "row", gap: 6, alignItems: "center" },
    travelPlanCopy: { flexShrink: 1, gap: 2 },
    memoSection: { paddingHorizontal: 20, paddingVertical: 18 },
    sectionTitle: { ...typography.control, marginBottom: 8 },
    addMemoRow: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingVertical: 12 },
    addMemoLabel: { ...typography.body, flexShrink: 1 },
    notesText: typography.body,
});
