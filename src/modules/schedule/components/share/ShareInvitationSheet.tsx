import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Animated, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Reanimated from "react-native-reanimated";

import ScheduleOptionRow from "../form/ScheduleOptionRow";
import BrandedLoader from "../../../../ui/BrandedLoader";
import { OptionChip } from "./ShareInvitationOptionChip";
import styles from "./ShareInvitationSheet.styles";
import { SharedScheduleSummary } from "./SharedScheduleSummary";
import { ACCEPT_COUNT_OPTIONS, SHEET_LAYOUT_TRANSITION, TTL_OPTIONS,
    formatExpiresAt, getPermissionOptions, permissionLabel, statusLabel, type ShareInvitationSheetProps } from "./shareInvitationModel";
import { useShareInvitationSheet } from "./useShareInvitationSheet";

export { createShareInviteUrl } from "./shareInvitationModel";

/** 일정·카테고리·캘린더의 직접 공유와 링크 초대 UI를 표시합니다. */
export default function ShareInvitationSheet(props: ShareInvitationSheetProps) {
    const { visible, title, subtitle, scheduleFacts, onClose, resourceType, embedded = false } = props;
    const isSchedule = resourceType === "schedule";
    const {
        insets, colors, highlight, isDark, resourceLabel, shareMode, permission, setPermission, contentMode,
        setContentMode, targetQuery, updateTargetQuery, lastDirectShareLabel, ttlHours, setTtlHours,
        maxAcceptCount, setMaxAcceptCount, loading, generatedLink, directError, linkError, revokingInvitationId,
        latestInvitation, loadInvitations, shareGeneratedLink, createInvitation, createDirectShare, revokeInvitation,
        submitting, submitDisabled, modeIndicatorWidth, modeIndicatorTranslateX, modeContentAnimatedStyle,
        handleModeSegmentLayout, switchShareMode,
    } = useShareInvitationSheet(props);
    const permissionOptions = getPermissionOptions(resourceType);
    const showHistory = !isSchedule || Boolean(loading || linkError || latestInvitation);
    const selectedInk = isSchedule && !isDark ? "#205CC6" : highlight;
    const shareActionLabel = shareMode === "direct" ? "공유하기" : "링크 만들고 공유";
    const actionFill = isDark ? "#AACBFF" : "#205CC6";
    const actionInk = isDark ? "#102644" : "#FFFFFF";

    const [panel, setPanel] = React.useState<"permission" | "scope" | "link" | null>(null);
    const muted = isDark ? "#AEAEB2" : "#595961";
    const errorColor = isDark ? "#FF8A8A" : "#B42318";
    React.useEffect(() => { setPanel(null); }, [visible, resourceType, props.resourceId, submitting]);
    const toggle = (next: NonNullable<typeof panel>) => setPanel(current => current === next ? null : next);
    const ttlLabel = TTL_OPTIONS.find(option => option.value === ttlHours)?.label;

    const permissionChoices = (
        <View style={styles.segmentRow}>
            {permissionOptions.map((option) => {
                const selected = option.value === permission;
                return (
                    <Pressable
                        key={option.value}
                        onPress={() => { setPermission(option.value); setPanel(null); }}
                        accessibilityRole="radio"
                        accessibilityLabel={`${option.label} 권한, ${option.description}`}
                        accessibilityState={{ selected }}
                        style={({ pressed }) => [
                            styles.permissionOption,
                            isSchedule && styles.schedulePermissionOption,
                            {
                                backgroundColor: selected ? `${highlight}1E` : colors.surface2,
                                borderColor: selected ? highlight : colors.border,
                                opacity: pressed ? 0.68 : 1,
                            },
                        ]}
                    >
                        <Text
                            style={[
                                styles.permissionLabel,
                                { color: selected ? selectedInk : colors.textPrimary },
                            ]}
                        >
                            {option.label}
                        </Text>
                        <Text
                            style={[styles.permissionDescription, isSchedule && styles.scheduleDescription, { color: isSchedule ? muted : colors.textSecondary }]}
                            numberOfLines={2}
                        >
                            {option.description}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );

    const scopeChoices = (
        <View style={styles.contentModeRow}>
            {([
                {
                    value: "SCHEDULE_ONLY" as const,
                    label: "일정만",
                    icon: "calendar-outline" as const,
                },
                {
                    value: "SCHEDULE_AND_TRAVEL" as const,
                    label: "일정과 경로",
                    icon: "navigate-outline" as const,
                },
            ]).map((option) => {
                const selected = contentMode === option.value;
                return (
                    <Pressable
                        key={option.value}
                        accessibilityRole="radio"
                        accessibilityLabel={option.label}
                        accessibilityState={{ selected }}
                        onPress={() => { setContentMode(option.value); setPanel(null); }}
                        style={({ pressed }) => [
                            styles.contentModeOption,
                            {
                                backgroundColor: selected ? `${highlight}1E` : colors.surface2,
                                borderColor: selected ? highlight : colors.border,
                                opacity: pressed ? 0.68 : 1,
                            },
                        ]}
                    >
                        <Ionicons
                            name={option.icon}
                            size={18}
                            color={selected ? selectedInk : colors.textSecondary}
                        />
                        <Text
                            style={[
                                styles.contentModeLabel,
                                { color: selected ? selectedInk : colors.textPrimary },
                            ]}
                            numberOfLines={2}
                        >
                            {option.label}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );

    const recipient = (
        <View style={styles.directTargetBlock}>
            {!isSchedule && <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>받는 사람</Text>}
            <View
                style={[
                    styles.targetInputShell,
                    {
                        backgroundColor: colors.surface2,
                        borderColor: directError ? errorColor : colors.border,
                    },
                ]}
            >
                <Ionicons accessible={false} name={isSchedule ? "person-outline" : "search-outline"} size={19} color={colors.textSecondary} />
                <TextInput
                    accessibilityLabel="공유 대상 회원 번호 또는 이메일"
                    value={targetQuery}
                    onChangeText={updateTargetQuery}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    placeholder={isSchedule ? "받는 사람의 NoLate ID 또는 이메일" : "NoLate ID 또는 전체 이메일"}
                    placeholderTextColor={isSchedule ? muted : colors.textSecondary}
                    accessibilityHint="NoLate ID는 상대의 프로필에서 확인할 수 있어요."
                    onFocus={() => setPanel(null)}
                    returnKeyType="send"
                    onSubmitEditing={() => {
                        if (!submitDisabled) createDirectShare().catch(() => undefined);
                    }}
                    style={[styles.targetInput, { color: colors.textPrimary }]}
                />
                {!!targetQuery && (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="공유 대상 입력 지우기"
                        onPress={() => updateTargetQuery("")}
                        style={styles.targetInputClear}
                    >
                        <Ionicons name="close-circle-outline" size={19} color={colors.textSecondary} accessible={false} />
                    </Pressable>
                )}
            </View>
            {!isSchedule && <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                NoLate ID는 상대의 프로필에서 확인할 수 있어요.
            </Text>}
            {!!lastDirectShareLabel && (
                <View
                    accessibilityLiveRegion="polite"
                    style={[styles.directSuccess, { backgroundColor: `${highlight}18` }]}
                >
                    <Ionicons name="checkmark-circle-outline" size={19} color={highlight} accessible={false} />
                    <Text style={[styles.directSuccessText, { color: colors.textPrimary }]} numberOfLines={1}>
                        {lastDirectShareLabel}에게 공유했습니다
                    </Text>
                </View>
            )}
            {!!directError && (
                <Text
                    accessibilityLiveRegion="polite"
                    style={[styles.errorText, { color: errorColor }]}
                >
                    {directError}
                </Text>
            )}
        </View>
    );

    const linkOptions = (
        <View style={styles.optionGrid}>
            <View style={styles.optionBlock}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>유효 기간</Text>
                <View style={styles.chipRow}>
                    {TTL_OPTIONS.map((option) => (
                        <OptionChip
                            key={option.value}
                            label={option.label}
                            selected={ttlHours === option.value}
                            highlight={selectedInk}
                            borderColor={colors.border}
                            surfaceColor={colors.surface2}
                            textColor={colors.textPrimary}
                            onPress={() => setTtlHours(option.value)}
                        />
                    ))}
                </View>
            </View>

            <View style={styles.optionBlock}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>수락 인원</Text>
                <View style={styles.chipRow}>
                    {ACCEPT_COUNT_OPTIONS.map((option) => (
                        <OptionChip
                            key={option.value}
                            label={option.label}
                            selected={maxAcceptCount === option.value}
                            highlight={selectedInk}
                            borderColor={colors.border}
                            surfaceColor={colors.surface2}
                            textColor={colors.textPrimary}
                            onPress={() => setMaxAcceptCount(option.value)}
                        />
                    ))}
                </View>
            </View>
        </View>
    );

    const sheetHeight = embedded ? "100%" : styles.sheet.maxHeight;
    const sheet = (
                <KeyboardAvoidingView
                    behavior={Platform.OS === "ios" ? "padding" : undefined}
                    pointerEvents="box-none"
                    style={styles.keyboardAvoidingView}
                >
                    <Reanimated.View
                        layout={SHEET_LAYOUT_TRANSITION}
                        style={[
                            styles.sheet,
                            {
                                backgroundColor: colors.surface,
                                borderColor: colors.border,
                                maxHeight: sheetHeight,
                                paddingBottom: Math.max(insets.bottom, 14) + 10,
                            },
                        ]}
                    >
                    <View style={styles.handleRow}>
                        <View style={[styles.handle, { backgroundColor: colors.border }]} />
                    </View>

                    <View style={[styles.header, isSchedule && styles.scheduleHeader]}>
                        {isSchedule ? <View style={styles.headerText}>
                            <SharedScheduleSummary title={title} facts={scheduleFacts ?? { dateTime: subtitle }} />
                        </View> : <>
                        <View style={[styles.resourceIcon, { backgroundColor: `${highlight}22` }]}>
                            <Ionicons
                                name={resourceType === "calendar" ? "people-outline" : "folder-open-outline"}
                                size={22}
                                color={highlight}
                            />
                        </View>
                        <View style={styles.headerText}>
                            <Text style={[styles.eyebrow, { color: highlight }]}>{resourceType === "calendar" ? "멤버 초대" : `${resourceLabel} 공유`}</Text>
                            <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
                                {title}
                            </Text>
                            {!!subtitle && (resourceType !== "calendar" || !props.onCalendarContentModeChange) && (
                                <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
                                    {subtitle}
                                </Text>
                            )}
                        </View>
                        </>}
                        <Pressable
                            onPress={onClose}
                            accessibilityRole="button"
                            accessibilityLabel={embedded ? "캘린더 선택으로 돌아가기" : "공유 닫기"}
                            style={({ pressed }) => [
                                styles.closeButton,
                                { backgroundColor: colors.surface2, opacity: pressed ? 0.65 : 1 },
                            ]}
                        >
                            <Ionicons name={embedded ? "chevron-back-outline" : "close-outline"} size={21} color={colors.textPrimary} />
                        </Pressable>
                    </View>

                    <View
                        onLayout={handleModeSegmentLayout}
                        style={[styles.modeSegment, { backgroundColor: colors.surface2 }]}
                    >
                        {modeIndicatorWidth > 0 ? (
                            <Animated.View
                                pointerEvents="none"
                                style={[
                                    styles.modeIndicator,
                                    {
                                        width: modeIndicatorWidth,
                                        backgroundColor: colors.surface,
                                        borderColor: colors.border,
                                        transform: [{ translateX: modeIndicatorTranslateX }],
                                    },
                                ]}
                            />
                        ) : null}
                        {([
                            { value: "direct" as const, label: "직접 공유", icon: "person-add-outline" as const },
                            { value: "link" as const, label: "링크 초대", icon: "link-outline" as const },
                        ]).map((option) => {
                            const selected = shareMode === option.value;
                            return (
                                <Pressable
                                    key={option.value}
                                    onPress={() => { Keyboard.dismiss(); setPanel(null); switchShareMode(option.value); }}
                                    accessibilityRole="tab"
                                    accessibilityLabel={option.label}
                                    accessibilityState={{ selected }}
                                    style={styles.modeOption}
                                >
                                    <Ionicons
                                        accessible={false}
                                        name={option.icon}
                                        size={17}
                                        color={selected ? colors.textPrimary : colors.textSecondary}
                                    />
                                    <Text style={[styles.modeOptionText, { color: selected ? colors.textPrimary : colors.textSecondary }]}>
                                        {option.label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>

                    <ScrollView
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                        style={styles.contentScroll}
                        contentContainerStyle={[styles.content, isSchedule && styles.scheduleContent]}
                    >
                        {isSchedule && shareMode === "direct" && (
                            <Animated.View style={modeContentAnimatedStyle}>{recipient}</Animated.View>
                        )}
                        {isSchedule ? (
                            <View>
                                <ScheduleOptionRow label="공유 권한" value={permission === "VIEWER" ? "보기만 가능" : "수정·삭제 가능"}
                                    expanded={panel === "permission"} onToggle={() => toggle("permission")} disabled={submitting}>
                                    {permissionChoices}
                                </ScheduleOptionRow>
                                <View style={[styles.rule, { backgroundColor: colors.border }]} />
                                <ScheduleOptionRow label="공유 범위" value={contentMode === "SCHEDULE_ONLY" ? "일정만" : "일정과 경로"}
                                    expanded={panel === "scope"} onToggle={() => toggle("scope")} disabled={submitting}>
                                    {scopeChoices}
                                    <Text style={[styles.helperText, { color: muted }]}>
                                        일정만 공유해도 각자 경로와 출발 알림을 설정할 수 있어요.
                                    </Text>
                                </ScheduleOptionRow>
                                {shareMode === "link" && <>
                                    <View style={[styles.rule, { backgroundColor: colors.border }]} />
                                    <ScheduleOptionRow label="링크 설정" value={`${ttlLabel} · ${maxAcceptCount}명까지`}
                                        expanded={panel === "link"} onToggle={() => toggle("link")} disabled={submitting}>
                                        {linkOptions}
                                    </ScheduleOptionRow>
                                </>}
                            </View>
                        ) : <>
                            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>권한</Text>
                            {permissionChoices}
                            {resourceType === "calendar" && props.onCalendarContentModeChange && <>
                                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>캘린더 전체 공유 범위</Text>
                                {scopeChoices}
                                <Text accessibilityLiveRegion="polite" style={[styles.helperText, { color: muted }]}>
                                    {contentMode === "SCHEDULE_ONLY"
                                        ? "각자 경로와 출발 알림을 설정해요. 내 경로는 나만 볼 수 있어요."
                                        : "소유자, 공동 소유자, 편집자가 기존 멤버의 경로도 볼 수 있어요."}
                                </Text>
                            </>}
                            {shareMode === "direct" && <Animated.View style={modeContentAnimatedStyle}>{recipient}</Animated.View>}
                        </>}
                        {shareMode === "link" && (showHistory || !!generatedLink) && (
                            <Animated.View style={[styles.modeContent, modeContentAnimatedStyle]}>
                                {!isSchedule && linkOptions}
                                {!!generatedLink && (
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel="생성한 공유 링크 다시 공유"
                                        accessibilityValue={{ text: generatedLink }}
                                        onPress={() => shareGeneratedLink(generatedLink).catch(() => undefined)}
                                        style={({ pressed }) => [
                                            styles.generatedLink,
                                            {
                                                backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "#F8FAFC",
                                                borderColor: colors.border,
                                                opacity: pressed ? 0.72 : 1,
                                            },
                                        ]}
                                    >
                                        <Ionicons name="link-outline" size={20} color={highlight} />
                                        <Text style={[styles.generatedLinkText, { color: colors.textPrimary }]} numberOfLines={1}>
                                            {generatedLink}
                                        </Text>
                                        <Ionicons name="share-outline" size={19} color={colors.textSecondary} />
                                    </Pressable>
                                )}
                                {showHistory && (
                                    <View style={[styles.invitationPanel, { borderColor: colors.border }]}>
                                        <View style={styles.invitationHeader}>
                                            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>최근 초대</Text>
                                            {loading ? (
                                                <BrandedLoader
                                                    size="inline"
                                                    variant="share"
                                                    accessibilityLabel="최근 초대를 불러오고 있어요"
                                                />
                                            ) : null}
                                        </View>
                                        {linkError ? (
                                            <Pressable
                                                accessibilityRole="button"
                                                accessibilityLabel={`${linkError} 최근 공유 초대 다시 불러오기`}
                                                accessibilityState={{ disabled: loading, busy: loading }}
                                                disabled={loading}
                                                onPress={() => loadInvitations().catch(() => undefined)}
                                                style={({ pressed }) => [
                                                    styles.invitationRetry,
                                                    { opacity: pressed ? 0.62 : 1 },
                                                ]}
                                            >
                                                <Ionicons name="refresh-outline" size={18} color={colors.textSecondary} />
                                                <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                                                    {linkError} · 다시 시도
                                                </Text>
                                            </Pressable>
                                        ) : latestInvitation ? (
                                            <View style={styles.invitationSummary}>
                                                <View style={[styles.statusDot, { backgroundColor: highlight }]} />
                                                <View style={styles.invitationSummaryText}>
                                                    <Text style={[styles.invitationTitle, { color: colors.textPrimary }]}>
                                                        {statusLabel(latestInvitation.status)} · {permissionLabel(latestInvitation.permission)}
                                                    </Text>
                                                    <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                                                        {latestInvitation.acceptedCount}/{latestInvitation.maxAcceptCount}명 수락 · {formatExpiresAt(latestInvitation.expiresAt)} 만료
                                                    </Text>
                                                </View>
                                                {latestInvitation.status === "PENDING" ? (
                                                    <Pressable
                                                        accessibilityRole="button"
                                                        accessibilityLabel="공유 링크 해제"
                                                        disabled={Boolean(revokingInvitationId)}
                                                        accessibilityState={{ busy: revokingInvitationId === latestInvitation.id, disabled: Boolean(revokingInvitationId) }}
                                                        onPress={() => revokeInvitation(latestInvitation)}
                                                        style={({ pressed }) => [styles.revokeButton, { opacity: pressed ? 0.6 : 1 }]}
                                                    >
                                                        <Text style={styles.revokeButtonText}>{revokingInvitationId === latestInvitation.id ? "해제 중" : "링크 해제"}</Text>
                                                    </Pressable>
                                                ) : null}
                                            </View>
                                        ) : (
                                            <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                                                아직 생성한 공유 링크가 없어요.
                                            </Text>
                                        )}
                                    </View>
                                )}
                            </Animated.View>
                        )}
                    </ScrollView>

                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={shareActionLabel}
                        disabled={submitDisabled}
                        accessibilityState={{ disabled: submitDisabled, busy: submitting }}
                        onPress={shareMode === "direct" ? createDirectShare : createInvitation}
                        style={({ pressed }) => [
                            styles.primaryButton,
                            {
                                backgroundColor: actionFill,
                                opacity: submitDisabled ? 0.45 : pressed ? 0.78 : 1,
                            },
                        ]}
                    >
                        <Ionicons
                            name={shareMode === "direct" ? "paper-plane-outline" : "link-outline"}
                            size={20}
                            color={actionInk}
                        />
                        <Text style={[styles.primaryButtonText, { color: actionInk }]}>{submitting ? "공유 준비 중" : shareActionLabel}</Text>
                    </Pressable>
                    </Reanimated.View>
                </KeyboardAvoidingView>
    );

    if (embedded) return sheet;

    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent
            onRequestClose={onClose}
            accessibilityViewIsModal
        >
            <View style={styles.backdrop}>
                <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose} />
                {sheet}
            </View>
        </Modal>
    );
}
