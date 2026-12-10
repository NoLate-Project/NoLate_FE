import { actions, actionFill } from "../src/modules/theme/actions";
import ProfileInquiries from "../src/modules/profile/ProfileInquiries";
import { ScheduleBannerAd } from '../src/modules/advertising/ScheduleBannerAd';
import ProfileAppSettings from "../src/modules/profile/ProfileAppSettings";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import React from "react";
import { AccessibilityInfo, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StatusBar, Text, TextInput, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn, FadeInDown, ReduceMotion } from "react-native-reanimated";

import ProfileMenuRow from "../src/modules/profile/ProfileMenuRow";
import ProfileRouteAccessibilityRoot from "../src/modules/profile/ProfileRouteAccessibilityRoot";
import { CalendarConnectionStat, ProfileLoadingView } from "../src/routeSupport/ProfileComponents";
import ProfileAccountSheet from "../src/routeSupport/ProfileAccountSheet";
import styles from "../src/routeSupport/profile.styles";
import { formatConnectionDate, profileEmail } from "../src/routeSupport/profilePresentation";
import { useProfileScreen } from "../src/routeSupport/useProfileScreen";
import { useScreenFirstPaintPerformance } from "../src/modules/performance/useScreenFirstPaintPerformance";
import ScreenFirstPaintShell from "../src/modules/performance/ScreenFirstPaintShell";
import { useDeferredScreenContent } from "../src/modules/performance/useDeferredScreenContent";
import { usePreMountedSceneActivity } from "../src/modules/performance/preMountedSceneActivity";

const profileDetailEntry = FadeIn.duration(160).reduceMotion(ReduceMotion.System);
const nameSheetBackdropEntry = FadeIn.duration(200).reduceMotion(ReduceMotion.System);
const nameSheetEntry = FadeInDown.duration(200)
    .withInitialValues({ transform: [{ translateY: 14 }] })
    .reduceMotion(ReduceMotion.System);

/** 프로필 정보와 계정·캘린더·앱 설정을 섹션별로 표시하는 화면입니다. */
export default function ProfileRoute() {
    useScreenFirstPaintPerformance('/profile');
    const contentReady = useDeferredScreenContent();
    if (!contentReady) {
        return (
            <ScreenFirstPaintShell
                title="프로필"
                backAccessibilityLabel="일정 목록으로 돌아가기"
                testID="profile-first-paint-shell"
            />
        );
    }
    return <ProfileScreen />;
}

export function ProfileScreen() {
    const { width, fontScale } = useWindowDimensions();
    const compactProfile = fontScale <= 1.35;
    const routeFocused = useIsFocused();
    const sceneActivity = usePreMountedSceneActivity();
    const profileVisible = sceneActivity ?? routeFocused;
    const {
        insets, colors, mode, profile, account, calendarConnection, calendarConnectionError, signingOut, withdrawing,
        loadingProfile, editingProfile, setEditingProfile, savingProfile, draftName, setDraftName, memberIdCopied, profileError,
        savedNameRevision, canSaveName,
        accountAction, accountActionError, passwords, passwordChanged, savingPassword, usesPassword, withdrawalCommitted,
        openAccountAction, closeAccountAction, changeAccountPasswordField, confirmSignOut, confirmWithdrawal, savePasswordChange,
        hasOpenModal, displayAccountName, isNaverAccount, displayLoginType, displayMemberId, avatarInitial,
        loadProfile, openProfileEditor, copyMemberId, saveProfile, goBackToSchedule, openCalendarOnboarding, openSharedCalendars, openPlacesSettings,
        openPrivacyPolicy, openTermsOfService, defaultOriginName,
    } = useProfileScreen(profileVisible);
    const [importHistoryExpanded, setImportHistoryExpanded] = React.useState(false);
    const privacyLink = React.useRef<View>(null);
    const termsLink = React.useRef<View>(null);
    const calendarImportLink = React.useRef<View>(null);
    const placesLink = React.useRef<View>(null);
    const returnFocus = React.useRef<typeof privacyLink | null>(null);
    const nameEditButton = React.useRef<View>(null);
    const nameInput = React.useRef<TextInput>(null);
    const nameEditorWasOpen = React.useRef(false);
    const [nameInputFocused, setNameInputFocused] = React.useState(false);
    const [revealedNameRevision, setRevealedNameRevision] = React.useState(0);
    const restoreNameEditorFocus = React.useCallback(() => {
        if (!nameEditorWasOpen.current) return;
        nameEditorWasOpen.current = false;
        setNameInputFocused(false);
        setRevealedNameRevision(savedNameRevision);
        if (nameEditButton.current) AccessibilityInfo.sendAccessibilityEvent?.(nameEditButton.current, "focus");
    }, [savedNameRevision]);
    React.useEffect(() => {
        if (Platform.OS === "ios" || editingProfile || !nameEditorWasOpen.current) return;
        const frame = requestAnimationFrame(restoreNameEditorFocus);
        return () => cancelAnimationFrame(frame);
    }, [editingProfile, restoreNameEditorFocus]);
    React.useEffect(() => {
        if (!profileVisible || !returnFocus.current) return;
        const frame = requestAnimationFrame(() => {
            const target = returnFocus.current?.current;
            returnFocus.current = null;
            if (target) AccessibilityInfo.sendAccessibilityEvent(target, "focus");
        });
        return () => cancelAnimationFrame(frame);
    }, [profileVisible]);
    const passwordButton = React.useRef<React.ElementRef<typeof Pressable>>(null);
    const signOutButton = React.useRef<React.ElementRef<typeof Pressable>>(null);
    const withdrawalButton = React.useRef<React.ElementRef<typeof Pressable>>(null);
    const accountEntry = React.useRef<typeof passwordButton | undefined>(undefined);
    const manageAfterDismiss = React.useRef(false);
    const restoreAccountFocus = React.useCallback(() => {
        if (manageAfterDismiss.current) {
            manageAfterDismiss.current = false;
            accountEntry.current = undefined;
            returnFocus.current = withdrawalButton;
            openSharedCalendars();
            return;
        }
        const button = accountEntry.current?.current;
        if (button) AccessibilityInfo.sendAccessibilityEvent?.(button, "focus");
        accountEntry.current = undefined;
    }, [openSharedCalendars]);
    React.useEffect(() => {
        if (accountAction || Platform.OS === "ios" || (!accountEntry.current && !manageAfterDismiss.current)) return;
        const frame = requestAnimationFrame(restoreAccountFocus);
        return () => cancelAnimationFrame(frame);
    }, [accountAction, restoreAccountFocus]);
    React.useEffect(() => {
        if (passwordChanged) AccessibilityInfo.announceForAccessibility("비밀번호를 변경했어요.");
    }, [passwordChanged]);
    if (loadingProfile && !account && !profile) {
        return <ProfileLoadingView colors={colors} dark={mode === "dark"} />;
    }
    const editName = (
        <Pressable
            ref={nameEditButton}
            accessibilityRole="button"
            accessibilityLabel="표시 이름 수정"
            accessibilityState={{ disabled: !profile?.memberId }}
            disabled={!profile?.memberId}
            onPress={() => {
                nameEditorWasOpen.current = true;
                openProfileEditor();
            }}
            style={({ pressed }) => [
                styles.nameEditButton,
                { opacity: !profile?.memberId ? 0.38 : pressed ? 0.55 : 1 },
            ]}
        >
            <Ionicons name="pencil-outline" size={20} color={actions[mode].accent} />
        </Pressable>
    );
    const nameInputAccent = actions[mode].accent;
    const disabledNameButton = !canSaveName && !savingProfile;
    const groupColor = { backgroundColor: mode === "dark" ? colors.surface : colors.surface2 };
    const secondary = { color: colors.textSecondary };
    const ink = { color: colors.textPrimary };
    const accent = { color: actions[mode].accent };
    const stacked = !compactProfile || width < 360;
    const email = profileEmail(account?.email);
    const showEmail = !!email && email.toLowerCase() !== displayAccountName.trim().toLowerCase();
    const retryImport = calendarConnectionError && !calendarConnection;
    const importTitle = retryImport ? "캘린더 연결 다시 확인" : calendarConnection ? "일정 더 가져오기" : "외부 캘린더에서 일정 가져오기";
    const canWithdraw = !withdrawing && !signingOut && !!account?.loginType;

    return (
        <ProfileRouteAccessibilityRoot style={[styles.root, { backgroundColor: colors.background }]}>
            <StatusBar barStyle={mode === "dark" ? "light-content" : "dark-content"} />

            <View
                accessibilityElementsHidden={hasOpenModal}
                importantForAccessibility={hasOpenModal ? "no-hide-descendants" : "auto"}
                style={[styles.header, { paddingTop: insets.top + 8 }]}
            >
                <Pressable accessibilityRole="button" accessibilityLabel="일정 목록으로 돌아가기"
                    onPress={goBackToSchedule} style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.55 : 1 }]}>
                    <Ionicons name="chevron-back-outline" size={22} color={colors.textPrimary} />
                </Pressable>
                <Text accessibilityRole="header" style={[styles.headerTitle, ink]}>프로필</Text>
                <View style={styles.headerSpacer} />
            </View>

            <ScrollView
                accessibilityElementsHidden={hasOpenModal}
                importantForAccessibility={hasOpenModal ? "no-hide-descendants" : "auto"}
                keyboardShouldPersistTaps="handled"
                automaticallyAdjustKeyboardInsets
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                    styles.content,
                    { paddingBottom: Math.max(insets.bottom, 18) + 20 },
                ]}
            >
                <View style={[styles.group, groupColor]}>
                    <View style={styles.identity}>
                        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
                            style={[styles.avatar, { backgroundColor: actions[mode].selected }]}>
                            <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.5}
                                style={[styles.avatarText, accent]}>{avatarInitial}</Text>
                        </View>
                        <View style={styles.profileCardText}>
                            <Animated.Text key={revealedNameRevision} entering={revealedNameRevision ? profileDetailEntry : undefined}
                                style={[styles.profileName, ink]}>{displayAccountName}</Animated.Text>
                            {showEmail && !stacked && <Text selectable style={[styles.profileMeta, secondary]}>{email}</Text>}
                            {!!displayLoginType && <Text style={[styles.provider, secondary]}>{displayLoginType} 계정</Text>}
                        </View>
                        {editName}
                    </View>
                    {showEmail && stacked && <Text selectable style={[styles.stackedEmail, secondary]}>{email}</Text>}
                    {displayMemberId ? (
                        <Pressable accessibilityRole="button" accessibilityLabel={`NoLate ID, #${displayMemberId}, ${memberIdCopied ? "복사됨" : "복사"}`}
                            onPress={copyMemberId} style={({ pressed }) => [styles.memberIdRow, {
                                borderColor: colors.border, opacity: pressed ? 0.6 : 1,
                            }]}>
                            <Text style={[styles.memberId, ink]}>NoLate ID  #{displayMemberId}</Text>
                            <View style={styles.copyAction}>
                                <Ionicons accessible={false} name={memberIdCopied ? "checkmark-outline" : "copy-outline"}
                                    size={16} color={actions[mode].accent} />
                                <Text style={[styles.copyLabel, accent]}>{memberIdCopied ? "복사됨" : "복사"}</Text>
                            </View>
                        </Pressable>
                    ) : null}
                    {usesPassword && (
                        <View style={[styles.password, { borderColor: colors.border }]}>
                            <ProfileMenuRow icon="lock-closed-outline" title="비밀번호 변경" last buttonRef={passwordButton}
                                onPress={() => {
                                    accountEntry.current = passwordButton;
                                    openAccountAction("password");
                                }} />
                        </View>
                    )}
                    {isNaverAccount && email && <Text style={[styles.naverInfo, secondary]}>
                        네이버 이름과 이메일을 프로필과 로그인에 사용해요.
                    </Text>}
                </View>

                {profileError ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="프로필 다시 불러오기"
                        onPress={loadProfile}
                        style={[styles.profileErrorCard, { borderColor: colors.border }]}
                    >
                        <Ionicons name="alert-circle-outline" size={19} color="#D97706" />
                        <View style={styles.profileErrorTextWrap}>
                            <Text style={[styles.profileErrorTitle, { color: colors.textPrimary }]}>일부 계정 정보를 불러오지 못했어요</Text>
                            <Text numberOfLines={2} style={[styles.profileErrorCaption, { color: colors.textSecondary }]}>{profileError}</Text>
                        </View>
                        <Text style={[styles.profileErrorRetry, { color: colors.textPrimary }]}>다시 시도</Text>
                    </Pressable>
                ) : null}

                <Modal
                    animationType={compactProfile ? "none" : "fade"}
                    transparent
                    visible={editingProfile}
                    onRequestClose={() => !savingProfile && setEditingProfile(false)}
                    onShow={() => {
                        if (nameInput.current) AccessibilityInfo.sendAccessibilityEvent?.(nameInput.current, "focus");
                    }}
                    onDismiss={restoreNameEditorFocus}
                    accessibilityViewIsModal
                >
                    <KeyboardAvoidingView
                        behavior={Platform.OS === "ios" ? "padding" : "height"}
                        style={styles.modalRoot}
                    >
                        <Animated.View entering={compactProfile ? nameSheetBackdropEntry : undefined} style={styles.modalBackdropPosition}>
                            <Pressable
                                accessible={false}
                                accessibilityElementsHidden
                                importantForAccessibility="no-hide-descendants"
                                disabled={savingProfile}
                                onPress={() => setEditingProfile(false)}
                                style={styles.modalBackdrop}
                            />
                        </Animated.View>
                        <Animated.ScrollView
                            entering={compactProfile ? nameSheetEntry : undefined}
                            testID="profile-name-sheet"
                            accessibilityViewIsModal
                            bounces={false}
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={false}
                            style={[
                                styles.editSheetScroll,
                                compactProfile && styles.compactNameSheet,
                                { backgroundColor: colors.background, borderColor: colors.border },
                            ]}
                            contentContainerStyle={[styles.editSheetScrollContent, compactProfile && styles.compactNameSheetContent]}
                        >
                            {compactProfile && <View style={[styles.nameSheetHandle, { backgroundColor: colors.border }]} />}
                            <View style={styles.editSheetHeader}>
                                <View style={styles.sheetTitleWrap}>
                                    <Text style={[styles.editSheetTitle, { color: colors.textPrimary }]}>표시 이름 수정</Text>
                                    {!compactProfile && <Text style={[styles.editSheetCaption, { color: colors.textSecondary }]}>프로필에 표시할 이름을 변경합니다.</Text>}
                                </View>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="닫기"
                                    disabled={savingProfile}
                                    onPress={() => setEditingProfile(false)}
                                    style={styles.modalCloseButton}
                                >
                                    <Ionicons name="close-outline" size={22} color={colors.textPrimary} />
                                </Pressable>
                            </View>

                            <Text style={[styles.inputLabel, compactProfile && styles.compactNameLabel, { color: colors.textSecondary }]}>이름</Text>
                            <TextInput
                                ref={nameInput}
                                accessibilityLabel="표시 이름"
                                autoCapitalize="none"
                                autoCorrect={false}
                                autoFocus={!compactProfile}
                                editable={!savingProfile}
                                maxLength={20}
                                onChangeText={setDraftName}
                                onFocus={() => setNameInputFocused(true)}
                                onBlur={() => setNameInputFocused(false)}
                                onSubmitEditing={saveProfile}
                                placeholder="표시할 이름"
                                placeholderTextColor={colors.textSecondary}
                                returnKeyType="done"
                                selectionColor={colors.textPrimary}
                                style={[
                                    styles.nameInput,
                                    { color: colors.textPrimary, borderColor: compactProfile && nameInputFocused ? nameInputAccent : colors.border },
                                ]}
                                value={draftName}
                            />
                            <Text style={[styles.inputCounter, { color: colors.textSecondary }]}>{draftName.length}/20</Text>

                            <Pressable
                                accessibilityRole="button"
                                accessibilityState={{ disabled: savingProfile || !canSaveName, busy: savingProfile }}
                                disabled={savingProfile || !canSaveName}
                                onPress={saveProfile}
                                style={({ pressed }) => [
                                    styles.saveButton,
                                    actionFill(pressed, disabledNameButton, mode),
                                ]}
                            >
                                <Text style={[styles.saveButtonText, disabledNameButton && { color: actions[mode].onDisabled }]}>{savingProfile ? "저장 중" : "저장"}</Text>
                            </Pressable>
                        </Animated.ScrollView>
                    </KeyboardAvoidingView>
                </Modal>

                <View style={styles.section}>
                    <Text accessibilityRole="header" style={[styles.sectionTitle, secondary]}>앱 설정</Text>
                    <View style={[styles.group, groupColor]}>
                        <ProfileAppSettings key={displayMemberId ?? "guest"}
                            defaultOriginName={defaultOriginName} placesRef={placesLink}
                            onOpenPlaces={() => { returnFocus.current = placesLink; openPlacesSettings(); }} />
                        <ProfileMenuRow icon={retryImport ? "refresh-outline" : "calendar-outline"}
                            buttonRef={calendarImportLink} title={importTitle} last={!calendarConnection}
                            hint={retryImport ? "캘린더 연결 상태를 불러오지 못했어요" : "휴대폰 또는 Google 캘린더에서 가져옵니다"}
                            onPress={retryImport ? loadProfile : () => {
                                returnFocus.current = calendarImportLink;
                                openCalendarOnboarding();
                            }} />
                        {calendarConnection && (
                            <>
                                <ProfileMenuRow title="가져오기 기록" icon="time-outline" last
                                    value={`${calendarConnection.providerLabel} · ${calendarConnection.importedCount}개`}
                                    expanded={importHistoryExpanded} onPress={() => setImportHistoryExpanded(expanded => !expanded)} />
                                {importHistoryExpanded && (
                                    <Animated.View entering={profileDetailEntry} style={styles.importHistory}>
                                        {!calendarConnection.importHistory?.length && (
                                            <View style={[styles.calendarStats, { borderTopColor: colors.border }]}>
                                                <CalendarConnectionStat label="확인한 캘린더" value={`${calendarConnection.calendarCount}개`} />
                                                <CalendarConnectionStat label="확인한 일정" value={`${calendarConnection.eventCandidateCount}개`} />
                                            </View>
                                        )}
                                        {calendarConnection.importHistory?.map((receipt, index) => (
                                            <View key={`${receipt.completedAt}-${index}`} style={[styles.importReceipt, { borderColor: colors.border }]}>
                                                <Text style={[styles.importReceiptTitle, { color: colors.textPrimary }]}>
                                                    {receipt.providerLabels.join(" · ") || calendarConnection.providerLabel}
                                                </Text>
                                                <Text style={[styles.calendarConnectionFooter, { color: colors.textSecondary }]}>
                                                    가져온 일정 {receipt.imported}개 · 중복 {receipt.duplicate}개 · 확인 필요 {receipt.failed}개
                                                </Text>
                                                <Text style={[styles.calendarConnectionFooter, { color: colors.textSecondary }]}>
                                                    {formatConnectionDate(receipt.completedAt)}
                                                </Text>
                                            </View>
                                        ))}
                                        {!!calendarConnection.calendarNames.length && <View style={styles.syncedCalendarList}>
                                            {calendarConnection.calendarNames.map((name) => (
                                                <View key={name} style={[styles.syncedCalendarPill, { borderColor: colors.border }]}>
                                                    <Ionicons name="ellipse" size={7} color={colors.textSecondary} />
                                                    <Text
                                                        style={[styles.syncedCalendarPillText, { color: colors.textPrimary }]}
                                                    >
                                                        {name}
                                                    </Text>
                                                </View>
                                            ))}
                                        </View>}
                                        <Text style={[styles.calendarConnectionFooter, { color: colors.textSecondary }]}>
                                            마지막 확인 {formatConnectionDate(calendarConnection.lastScannedAt)}
                                            {!calendarConnection.importHistory?.length && calendarConnection.lastImportedAt
                                                ? ` · 마지막 추가 ${formatConnectionDate(calendarConnection.lastImportedAt)}`
                                                : ""}
                                        </Text>
                                    </Animated.View>
                                )}
                            </>
                        )}
                    </View>
                </View>

                <View style={styles.section}>
                    <Text accessibilityRole="header" style={[styles.sectionTitle, secondary]}>문의와 안내</Text>
                    <View style={[styles.group, groupColor]}>
                        {displayMemberId && profileVisible ? <ProfileInquiries key={displayMemberId} /> : null}
                        <ProfileMenuRow role="link" icon="shield-checkmark-outline" title="개인정보처리방침"
                            buttonRef={privacyLink} hint="캘린더, 위치, 알림 정보 처리 기준을 엽니다"
                            onPress={() => { returnFocus.current = privacyLink; openPrivacyPolicy(); }} />
                        <ProfileMenuRow role="link" icon="document-text-outline" title="서비스 이용약관" last
                            buttonRef={termsLink} hint="NoLate 서비스 이용 기준을 엽니다"
                            onPress={() => { returnFocus.current = termsLink; openTermsOfService(); }} />
                    </View>
                </View>

                <View style={[styles.accountActions, stacked && styles.verticalActions]}>
                    <Pressable ref={signOutButton} accessibilityRole="button"
                        accessibilityLabel={signingOut ? "로그아웃하고 있어요" : "로그아웃"}
                        accessibilityState={{ disabled: signingOut || withdrawing, busy: signingOut }}
                        disabled={signingOut || withdrawing}
                        onPress={() => {
                            accountEntry.current = signOutButton;
                            openAccountAction("logout");
                        }}
                        style={({ pressed }) => [styles.accountButton, { opacity: pressed || signingOut || withdrawing ? 0.58 : 1 }]}>
                        <Text style={[styles.accountAction, secondary]}>{signingOut ? "로그아웃 중" : "로그아웃"}</Text>
                    </Pressable>
                    {!stacked && <View style={[styles.actionSeparator, { backgroundColor: colors.border }]} />}
                    <Pressable ref={withdrawalButton} accessibilityRole="button"
                        accessibilityLabel={withdrawing ? "회원 탈퇴를 처리하고 있어요" : "회원 탈퇴"}
                        accessibilityState={{ busy: withdrawing, disabled: !canWithdraw }}
                        disabled={!canWithdraw}
                        onPress={() => {
                            accountEntry.current = withdrawalButton;
                            openAccountAction("withdraw");
                        }}
                        style={({ pressed }) => [styles.accountButton, { opacity: pressed || !canWithdraw ? 0.58 : 1 }]}>
                        <Text style={[styles.accountAction, secondary]}>{withdrawing ? "회원 탈퇴 처리 중" : "회원 탈퇴"}</Text>
                    </Pressable>
                </View>
                <ScheduleBannerAd placement="profile" enabled={profileVisible && !hasOpenModal && !loadingProfile && !profileError && !signingOut && !withdrawing} />
            </ScrollView>
            {passwordChanged && (
                <View pointerEvents="none" style={[styles.accountNotice, { bottom: Math.max(insets.bottom, 16), backgroundColor: colors.surface2 }]}>
                    <Ionicons name="checkmark-circle-outline" size={19} color={colors.textPrimary} />
                    <Text style={[styles.accountNoticeText, { color: colors.textPrimary }]}>비밀번호를 변경했어요.</Text>
                </View>
            )}
            <ProfileAccountSheet
                action={accountAction}
                passwords={passwords}
                error={accountActionError}
                busy={savingPassword || signingOut || withdrawing}
                withdrawalNeedsPassword={usesPassword}
                withdrawalCommitted={withdrawalCommitted}
                onChangeField={changeAccountPasswordField}
                onClose={closeAccountAction}
                onDismiss={restoreAccountFocus}
                onConfirm={accountAction === "password" ? savePasswordChange : accountAction === "logout" ? confirmSignOut
                    : accountActionError?.manageCalendars ? () => {
                        manageAfterDismiss.current = true;
                        closeAccountAction();
                    } : confirmWithdrawal}
            />
        </ProfileRouteAccessibilityRoot>
    );
}
