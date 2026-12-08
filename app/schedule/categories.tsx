import styles from "../../src/routeSupport/schedule/categories.styles";
import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    AccessibilityInfo,
    Alert,
    ActionSheetIOS,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StatusBar,
    Text,
    TextInput,
    View,
    useWindowDimensions,
} from "react-native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
    createScheduleCategoryToApi,
    deleteScheduleCategoryFromApi,
    getScheduleCategoryMovePreviewFromApi,
    getScheduleCategoriesFromApi,
    moveScheduleCategoryToApi,
    type ScheduleCategoryItem,
    type ScheduleCategoryMovePreview,
    updateScheduleCategoryToApi,
} from "../../src/api/scheduleCategories";
import {
    getScheduleCalendars,
    type ScheduleCalendar,
} from "../../src/api/scheduleCalendars";
import { measurePerformanceInteraction } from "../../src/modules/performance/interactionPerformance";
import { runAfterScreenTransition } from "../../src/modules/performance/runAfterScreenTransition";
import { useScreenContentReadyPerformance } from "../../src/modules/performance/useScreenContentReadyPerformance";
import ShareInvitationSheet from "../../src/modules/schedule/components/share/ShareInvitationSheet";
import { arrivalLeadLabel } from "../../src/modules/schedule/arrivalLead";
import { CategoryArrivalEditor, useCategoryArrivalSettings } from "../../src/modules/schedule/components/calendar/CategoryArrivalSettings";
import CategoryLoadErrorBanner from "../../src/modules/schedule/components/form/CategoryLoadErrorBanner";
import { useScheduleStore } from "../../src/modules/schedule/store";
import { useTheme } from "../../src/modules/theme/ThemeContext";
import { getCategorySharePermissionLabel } from "../../src/modules/share/sharePermissionPresentation";
import {
    canManageScheduleCategoryMetadata,
    canWriteScheduleCategory,
    countOwnedScheduleCategories,
} from "../../src/modules/schedule/categoryPermissions";
import { getCategoryMoveDestinationCalendars } from "../../src/modules/schedule/calendarPermissions";
import { canManageScheduleCategoryAudience, canMoveScheduleCategory } from "../../src/modules/schedule/categoryMove";
import {
    getPersonalCategoryActionAtIndex,
    PERSONAL_CATEGORY_ACTION_CANCEL_INDEX,
    PERSONAL_CATEGORY_ACTION_DELETE_INDEX,
    PERSONAL_CATEGORY_ACTION_SHEET_OPTIONS,
    type PersonalCategoryManagementAction,
} from "../../src/modules/schedule/categoryManagementActions";
import BrandedLoader from "../../src/ui/BrandedLoader";
import { useScreenFirstPaintPerformance } from "../../src/modules/performance/useScreenFirstPaintPerformance";
import { useImmediateNavigationTransition } from "../../src/modules/performance/ImmediateNavigationTransition";
import CalendarItemCreator from "../../src/routeSupport/schedule/CalendarItemCreator";
import CategoryMoveSheet, { type CategoryMoveDestinationId } from "../../src/routeSupport/schedule/CategoryMoveSheet";

const CATEGORY_COLORS = [
    "#ff3b30",
    "#ff9500",
    "#34c759",
    "#007aff",
    "#5856d6",
    "#af52de",
    "#ff2d55",
];
const editorEntry = FadeIn.duration(160).reduceMotion(ReduceMotion.System);

const CATEGORY_COLOR_LABELS = ["빨강", "주황", "초록", "파랑", "남색", "보라", "분홍"];

const getErrorMessage = (error: unknown) =>
    error instanceof Error ? error.message : "요청 처리에 실패했습니다.";

export default function ScheduleCategoriesScreen() {
    useScreenFirstPaintPerformance('/schedule/categories');
    const { closeActiveScene, runWithTransitionShell } = useImmediateNavigationTransition();
    const router = useRouter();
    const params = useLocalSearchParams<{ calendarId?: string; calendarTitle?: string; returnTo?: string }>();
    const calendarId = useMemo(() => {
        const raw = Array.isArray(params.calendarId) ? params.calendarId[0] : params.calendarId;
        const parsed = raw ? Number(raw) : NaN;
        return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
    }, [params.calendarId]);
    const requestedCalendarTitle = Array.isArray(params.calendarTitle)
        ? params.calendarTitle[0]
        : params.calendarTitle;
    const insets = useSafeAreaInsets();
    const { colors, mode } = useTheme();
    const largeText = useWindowDimensions().fontScale > 1.35;
    const { state, dispatch } = useScheduleStore();
    const hasCategorySnapshotRef = useRef(state.categories.length > 0);
    // A category can move while this screen still holds a cached row from its old calendar.
    // Keep cached capabilities non-interactive until both server snapshots are refreshed.
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [newTitle, setNewTitle] = useState("");
    const [newColor, setNewColor] = useState(CATEGORY_COLORS[0]);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingTitle, setEditingTitle] = useState("");
    const [editingColor, setEditingColor] = useState(CATEGORY_COLORS[0]);
    const [sharingCategory, setSharingCategory] = useState<ScheduleCategoryItem | null>(null);
    const [movingCategory, setMovingCategory] = useState<ScheduleCategoryItem | null>(null);
    const [calendarMemberships, setCalendarMemberships] = useState<ScheduleCalendar[]>([]);
    const calendarTitle = calendarMemberships.find(calendar => calendar.id === calendarId)?.title ?? requestedCalendarTitle;
    const [calendarMembershipsLoaded, setCalendarMembershipsLoaded] = useState(false);
    const [moveCalendars, setMoveCalendars] = useState<ScheduleCalendar[]>([]);
    const [moveCalendarsLoading, setMoveCalendarsLoading] = useState(false);
    const [moveCalendarError, setMoveCalendarError] = useState<string | null>(null);
    const [moveDestinationId, setMoveDestinationId] = useState<CategoryMoveDestinationId | null>(null);
    const [movePreview, setMovePreview] = useState<ScheduleCategoryMovePreview | null>(null);
    const [movePreviewLoading, setMovePreviewLoading] = useState(false);
    const [movePreviewError, setMovePreviewError] = useState<string | null>(null);
    const [moving, setMoving] = useState(false);
    const [moveError, setMoveError] = useState<string | null>(null);
    const [moveNotice, setMoveNotice] = useState<string | null>(null);
    const categoryButtons = useRef(new Map<string, React.ElementRef<typeof Pressable>>());
    const categoryHeading = useRef<Text>(null);
    const moveReturnTarget = useRef<{ id?: string } | null>(null);
    const loadSequenceRef = useRef(0);
    const loadPendingRef = useRef(false);
    const mutationPendingRef = useRef(false);
    const moveCalendarSequenceRef = useRef(0);
    const movePreviewSequenceRef = useRef(0);
    const calendarAccessLoading = calendarId !== null && !calendarMembershipsLoaded;

    useScreenContentReadyPerformance(
        "category.settings_content_ready",
        "/schedule/categories",
        !loading && !calendarAccessLoading,
    );

    const calendarRoleById = useMemo(
        () => new Map(calendarMemberships.map((calendar) => [calendar.id, calendar.myRole])),
        [calendarMemberships],
    );
    const currentCalendarRole = calendarId == null ? null : calendarRoleById.get(calendarId);
    const canCreateCategory = calendarId === null || (
        calendarMembershipsLoaded
        && (currentCalendarRole === "OWNER" || currentCalendarRole === "EDITOR")
    );
    const categoryList = useMemo(() => {
        const joinedCalendarIds = new Set(calendarMemberships.map((calendar) => calendar.id));
        return [...state.categories].filter((category) => {
            if (!category.id) return false;
            if (calendarId !== null) return category.calendarId === calendarId;
            if ((category.calendarId ?? null) === null) return true;
            // A direct category grant remains visible after its owner moves the category.
            // Calendar members manage it inside that calendar; direct-only recipients keep
            // finding it alongside their personal/received categories.
            return calendarMembershipsLoaded
                && category.shared === true
                && !joinedCalendarIds.has(category.calendarId!);
        }) as ScheduleCategoryItem[];
    }, [calendarId, calendarMemberships, calendarMembershipsLoaded, state.categories]);
    const arrival = useCategoryArrivalSettings(categoryList);
    const controlsBusy = loading || calendarAccessLoading || saving || moving || movePreviewLoading || arrival.saving;
    const categoryCapabilitiesReady = !loading && loadError === null && calendarMembershipsLoaded;
    const ownedCategoryCount = useMemo(
        () => calendarId === null ? countOwnedScheduleCategories(categoryList) : categoryList.length,
        [calendarId, categoryList]
    );

    const loadCategories = useCallback(async () => {
        if (loadPendingRef.current || mutationPendingRef.current) return;
        const sequence = loadSequenceRef.current + 1;
        loadSequenceRef.current = sequence;
        loadPendingRef.current = true;
        setLoading(true);
        setLoadError(null);
        try {
            const categories = await measurePerformanceInteraction(
                "category.list_load",
                "/schedule/categories",
                getScheduleCategoriesFromApi,
                "NETWORK",
            );
            if (loadSequenceRef.current !== sequence) return;
            hasCategorySnapshotRef.current = true;
            dispatch({ type: "SET_CATEGORIES", categories });
        } catch (error) {
            if (loadSequenceRef.current !== sequence) return;
            setLoadError(getErrorMessage(error));
        } finally {
            if (loadSequenceRef.current === sequence) {
                loadPendingRef.current = false;
                setLoading(false);
            }
        }
    }, [dispatch]);

    const loadCalendarMemberships = useCallback(async () => {
        try {
            setCalendarMemberships(await getScheduleCalendars());
        } catch {
            // Capability checks fail closed when memberships cannot be verified.
            setCalendarMemberships([]);
        } finally {
            setCalendarMembershipsLoaded(true);
        }
    }, []);

    useEffect(() => {
        const task = runAfterScreenTransition(() => {
            loadCategories();
            loadCalendarMemberships().catch(() => undefined);
        });
        return () => {
            task.cancel();
            loadSequenceRef.current += 1;
            loadPendingRef.current = false;
        };
    }, [loadCalendarMemberships, loadCategories]);

    const beginCategoryMutation = useCallback(() => {
        if (mutationPendingRef.current) return false;
        // A background refresh may have started from the cached category snapshot.
        // Invalidate that response before mutating so it cannot restore pre-mutation data.
        loadSequenceRef.current += 1;
        loadPendingRef.current = false;
        setLoading(false);
        mutationPendingRef.current = true;
        return true;
    }, []);

    const loadMoveCalendars = useCallback(async (sourceCalendarId?: number | null) => {
        const sequence = ++moveCalendarSequenceRef.current;
        setMoveCalendarsLoading(true);
        setMoveCalendarError(null);
        try {
            const calendars = await getScheduleCalendars();
            if (sequence !== moveCalendarSequenceRef.current) return;
            setCalendarMemberships(calendars);
            setCalendarMembershipsLoaded(true);
            setMoveCalendars(getCategoryMoveDestinationCalendars(calendars, sourceCalendarId));
        } catch (error) {
            if (sequence === moveCalendarSequenceRef.current) setMoveCalendarError(getErrorMessage(error));
        } finally {
            if (sequence === moveCalendarSequenceRef.current) setMoveCalendarsLoading(false);
        }
    }, []);

    const restoreMoveFocus = useCallback(() => {
        if (!moveReturnTarget.current) return;
        const id = moveReturnTarget.current.id;
        const target = (id && categoryButtons.current.get(id)) || categoryHeading.current;
        moveReturnTarget.current = null;
        if (target) AccessibilityInfo.sendAccessibilityEvent?.(target, "focus");
    }, []);

    useEffect(() => {
        if (movingCategory || Platform.OS === "ios") return;
        const frame = requestAnimationFrame(restoreMoveFocus);
        return () => cancelAnimationFrame(frame);
    }, [movingCategory, restoreMoveFocus]);

    useEffect(() => {
        if (!moveNotice) return;
        AccessibilityInfo.announceForAccessibility(moveNotice);
        const timer = setTimeout(() => setMoveNotice(null), 3500);
        return () => clearTimeout(timer);
    }, [moveNotice]);

    const clearMoveSheet = useCallback(() => {
        moveCalendarSequenceRef.current += 1;
        movePreviewSequenceRef.current += 1;
        setMoveCalendarsLoading(false);
        setMovePreviewLoading(false);
        setMovingCategory(null);
        setMoveDestinationId(null);
        setMovePreview(null);
        setMovePreviewError(null);
        setMoveError(null);
    }, []);

    const closeMoveSheet = useCallback(() => {
        if (moving || mutationPendingRef.current || !movingCategory) return;
        moveReturnTarget.current = { id: movingCategory.id };
        clearMoveSheet();
    }, [clearMoveSheet, moving, movingCategory]);

    const openMoveSheet = useCallback((category: ScheduleCategoryItem) => {
        if (
            controlsBusy
            || mutationPendingRef.current
            || !canMoveScheduleCategory(
                category,
                category.calendarId == null ? null : calendarRoleById.get(category.calendarId),
            )
        ) return;
        setMoveNotice(null);
        setMoveCalendars([]);
        setMovingCategory(category);
        setMoveDestinationId(null);
        setMovePreview(null);
        setMovePreviewError(null);
        // Permissions and calendar lifecycle can change on the management screen,
        // so refresh destinations every time this sheet opens.
        loadMoveCalendars(category.calendarId).catch(() => undefined);
    }, [calendarRoleById, controlsBusy, loadMoveCalendars]);

    const loadMovePreview = useCallback(async (
        category: ScheduleCategoryItem,
        destinationId: CategoryMoveDestinationId,
    ) => {
        const sequence = movePreviewSequenceRef.current + 1;
        movePreviewSequenceRef.current = sequence;
        setMoveDestinationId(destinationId);
        setMovePreview(null);
        setMovePreviewError(null);
        setMovePreviewLoading(true);
        setMoveError(null);
        try {
            const preview = await getScheduleCategoryMovePreviewFromApi(
                category.id,
                destinationId,
            );
            if (movePreviewSequenceRef.current !== sequence) return;
            setMovePreview(preview);
        } catch (error) {
            if (movePreviewSequenceRef.current !== sequence) return;
            setMovePreviewError(getErrorMessage(error));
        } finally {
            if (movePreviewSequenceRef.current === sequence) {
                setMovePreviewLoading(false);
            }
        }
    }, []);

    const selectMoveDestination = useCallback((destinationId: CategoryMoveDestinationId) => {
        if (!movingCategory || moving || destinationId === moveDestinationId) return;
        loadMovePreview(movingCategory, destinationId).catch(() => undefined);
    }, [loadMovePreview, moveDestinationId, moving, movingCategory]);

    const retryMovePreview = useCallback(() => {
        if (!movingCategory || moveDestinationId === null || moving || movePreviewLoading) return;
        loadMovePreview(movingCategory, moveDestinationId).catch(() => undefined);
    }, [loadMovePreview, moveDestinationId, movePreviewLoading, moving, movingCategory]);

    const moveCategory = useCallback(async () => {
        if (
            !movingCategory
            || moveDestinationId === null
            || !movePreview
            || moving
            || mutationPendingRef.current
        ) return;
        const destination = moveCalendars.find((calendar) => calendar.id === moveDestinationId);
        if (!destination) return;

        if (!beginCategoryMutation()) return;
        setMoving(true);
        setMoveError(null);
        try {
            const result = await moveScheduleCategoryToApi(movingCategory.id, {
                calendarId: moveDestinationId,
            });
            dispatch({ type: "REMOVE_CATEGORY", id: result.sourceCategoryId });
            dispatch({ type: "UPSERT_CATEGORY", category: result.category });
            dispatch({
                type: "MOVE_CATEGORY_ITEMS",
                sourceCategoryId: result.sourceCategoryId,
                calendarId: moveDestinationId,
                category: result.category,
            });
            // Moving the final personal category may make the backend create a
            // replacement default category. Reconcile with the server so that
            // fallback is immediately selectable without reopening the app.
            const refreshedCategories = await getScheduleCategoriesFromApi().catch(() => null);
            if (refreshedCategories) {
                hasCategorySnapshotRef.current = true;
                dispatch({ type: "SET_CATEGORIES", categories: refreshedCategories });
            }
            const sourceIndex = categoryList.findIndex(category => category.id === movingCategory.id);
            moveReturnTarget.current = {
                id: categoryList[sourceIndex + 1]?.id ?? categoryList[sourceIndex - 1]?.id,
            };
            clearMoveSheet();
            setMoveNotice(`“${destination.title}”에 일정 ${result.movedScheduleCount}개를 옮겼어요.`);
        } catch (error) {
            setMoveError(getErrorMessage(error));
        } finally {
            mutationPendingRef.current = false;
            setMoving(false);
        }
    }, [
        categoryList,
        clearMoveSheet,
        dispatch,
        moveDestinationId,
        moveCalendars,
        movePreview,
        moving,
        movingCategory,
        beginCategoryMutation,
    ]);

    const createCategory = async () => {
        const title = newTitle.trim();
        if (!canCreateCategory || !title || controlsBusy || mutationPendingRef.current) return;

        if (!beginCategoryMutation()) return;
        setSaving(true);
        try {
            const category = await createScheduleCategoryToApi(title, newColor, undefined, calendarId);
            dispatch({ type: "UPSERT_CATEGORY", category });
            setNewTitle("");
            setShowCreateForm(false);
            setNewColor(CATEGORY_COLORS[categoryList.length % CATEGORY_COLORS.length]);
        } catch (error) {
            Alert.alert("카테고리 추가 실패", getErrorMessage(error));
        } finally {
            mutationPendingRef.current = false;
            setSaving(false);
        }
    };

    const startEditing = (category: { id: string; title: string; color: string }) => {
        if (arrival.expandedId) arrival.toggle(arrival.expandedId);
        setShowCreateForm(false);
        setEditingId(category.id);
        setEditingTitle(category.title);
        setEditingColor(category.color);
    };

    const cancelEditing = () => {
        setEditingId(null);
        setEditingTitle("");
        setEditingColor(CATEGORY_COLORS[0]);
    };

    const saveEditing = async () => {
        if (!editingId || !editingTitle.trim() || controlsBusy || mutationPendingRef.current) return;

        if (!beginCategoryMutation()) return;
        setSaving(true);
        try {
            const category = await updateScheduleCategoryToApi(editingId, {
                title: editingTitle.trim(),
                color: editingColor,
            });
            dispatch({ type: "UPSERT_CATEGORY", category });
            cancelEditing();
        } catch (error) {
            Alert.alert("카테고리 수정 실패", getErrorMessage(error));
        } finally {
            mutationPendingRef.current = false;
            setSaving(false);
        }
    };

    const confirmDelete = (categoryId: string) => {
        if (controlsBusy || mutationPendingRef.current) return;
        if (ownedCategoryCount <= 1) {
            Alert.alert("카테고리 삭제", "카테고리는 최소 1개 이상 필요합니다.");
            return;
        }

        Alert.alert("카테고리 삭제", "이 카테고리를 삭제할까요? 기존 일정의 표시 정보는 유지됩니다.", [
            { text: "취소", style: "cancel" },
            {
                text: "삭제",
                style: "destructive",
                onPress: () => {
                    deleteCategory(categoryId).catch(() => undefined);
                },
            },
        ]);
    };

    const deleteCategory = async (categoryId: string) => {
        if (controlsBusy || mutationPendingRef.current) return;
        if (!beginCategoryMutation()) return;
        setSaving(true);
        try {
            await deleteScheduleCategoryFromApi(categoryId);
            dispatch({ type: "REMOVE_CATEGORY", id: categoryId });
            if (editingId === categoryId) cancelEditing();
        } catch (error) {
            Alert.alert("카테고리 삭제 실패", getErrorMessage(error));
        } finally {
            mutationPendingRef.current = false;
            setSaving(false);
        }
    };

    const runPersonalCategoryAction = (
        action: PersonalCategoryManagementAction,
        category: ScheduleCategoryItem,
        metadataWritable: boolean,
        canManageAudience: boolean,
    ) => {
        if (controlsBusy || mutationPendingRef.current) return;
        if ((action === "EDIT" || action === "DELETE") && !metadataWritable) return;
        if ((action === "SHARE" || action === "MOVE") && !canManageAudience) return;

        switch (action) {
            case "SHARE":
                setSharingCategory(category);
                return;
            case "MOVE":
                openMoveSheet(category);
                return;
            case "EDIT":
                startEditing(category);
                return;
            case "DELETE":
                confirmDelete(category.id);
                return;
        }
    };

    const showAndroidEditDeleteActions = (
        category: ScheduleCategoryItem,
        metadataWritable: boolean,
        canManageAudience: boolean,
    ) => {
        Alert.alert(
            `${category.title} 카테고리 수정·삭제`,
            metadataWritable ? "원하는 작업을 선택해 주세요." : "이 카테고리를 수정하거나 삭제할 권한이 없습니다.",
            metadataWritable
                ? [
                    { text: "취소", style: "cancel" },
                    {
                        text: "카테고리 삭제",
                        style: "destructive",
                        onPress: () => runPersonalCategoryAction("DELETE", category, metadataWritable, canManageAudience),
                    },
                    {
                        text: "카테고리 수정",
                        onPress: () => runPersonalCategoryAction("EDIT", category, metadataWritable, canManageAudience),
                    },
                ]
                : [{ text: "확인", style: "cancel" }],
        );
    };

    const showPersonalCategoryActions = (
        category: ScheduleCategoryItem,
        metadataWritable: boolean,
        canManageAudience: boolean,
    ) => {
        if (controlsBusy || mutationPendingRef.current) return;

        if (Platform.OS === "ios") {
            ActionSheetIOS.showActionSheetWithOptions(
                {
                    title: `${category.title} 카테고리`,
                    message: "원하는 작업을 선택해 주세요.",
                    options: [...PERSONAL_CATEGORY_ACTION_SHEET_OPTIONS],
                    cancelButtonIndex: PERSONAL_CATEGORY_ACTION_CANCEL_INDEX,
                    destructiveButtonIndex: PERSONAL_CATEGORY_ACTION_DELETE_INDEX,
                    disabledButtonIndices: metadataWritable ? undefined : [2, 3],
                },
                (buttonIndex) => {
                    const action = getPersonalCategoryActionAtIndex(buttonIndex);
                    if (action) runPersonalCategoryAction(action, category, metadataWritable, canManageAudience);
                },
            );
            return;
        }

        // Android's native Alert supports at most three buttons. Keep the two
        // primary category-transfer actions at the first level and group the
        // destructive/editing choices behind a clearly labelled third button.
        Alert.alert(
            `${category.title} 카테고리 작업`,
            "원하는 작업을 선택해 주세요.",
            [
                {
                    text: "카테고리 공유",
                    onPress: () => runPersonalCategoryAction("SHARE", category, metadataWritable, canManageAudience),
                },
                {
                    text: "다른 캘린더로 이동",
                    onPress: () => runPersonalCategoryAction("MOVE", category, metadataWritable, canManageAudience),
                },
                {
                    text: "카테고리 수정 또는 삭제",
                    onPress: () => showAndroidEditDeleteActions(category, metadataWritable, canManageAudience),
                },
            ],
            { cancelable: true },
        );
    };

    const goBack = () => {
        if (loadPendingRef.current || mutationPendingRef.current) {
            Alert.alert("처리 중이에요", "카테고리 작업이 끝난 뒤 돌아가 주세요.");
            return;
        }
        if ((params.returnTo === "calendar-stack" || params.returnTo === "schedule-form") && router.canGoBack()) {
            router.back();
            return;
        }
        if (closeActiveScene()) return;
        const returnToCalendars = params.returnTo === "calendars" && calendarId !== null;
        runWithTransitionShell(
            returnToCalendars
                ? { route: "/schedule/calendars", title: "공유 캘린더 관리" }
                : { route: "/schedule", title: "일정", showBack: false },
            () => {
                if (returnToCalendars) {
                    router.replace({ pathname: "/schedule/calendars", params: { id: String(calendarId) } });
                } else if (router.canGoBack()) router.back();
                else router.replace("/schedule");
            },
        );
    };

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top }]}
        >
            <StatusBar
                barStyle={mode === "dark" ? "light-content" : "dark-content"}
                backgroundColor={colors.background}
            />
            <View style={styles.header}>
                <Pressable
                    accessibilityRole="button"
                    onPress={goBack}
                    accessibilityLabel="뒤로 가기"
                    accessibilityState={{ busy: controlsBusy }}
                    style={[styles.headerButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                    <Ionicons accessible={false} name="chevron-back-outline" size={24} color={colors.textPrimary} />
                </Pressable>
                <Text ref={categoryHeading} accessible accessibilityRole="header" maxFontSizeMultiplier={1.7} style={[styles.headerTitle, { color: colors.textPrimary }]}>
                    {calendarId === null ? "개인 카테고리" : "카테고리 관리"}
                </Text>
                {calendarId === null ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="공유 캘린더 관리"
                        onPress={() => runWithTransitionShell(
                            { route: "/schedule/calendars", title: "공유 캘린더 관리", returnToCurrentScene: true },
                            () => router.push("/schedule/calendars"),
                        )}
                        style={[styles.headerButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    >
                        <Ionicons accessible={false} name="people-outline" size={21} color={colors.textPrimary} />
                    </Pressable>
                ) : <View style={styles.headerButtonGhost} />}
            </View>

            <ScrollView
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
                contentContainerStyle={[
                    styles.content,
                    !largeText && styles.contentStandard,
                    { paddingBottom: Math.max(insets.bottom, 16) + 20 },
                ]}
            >
                {calendarId !== null ? (
                    <View style={[styles.calendarContext, !largeText && styles.calendarContextStandard]}>
                        <Ionicons accessible={false} name="calendar-outline" size={19} color={colors.textSecondary} />
                        <Text maxFontSizeMultiplier={2} lineBreakStrategyIOS="hangul-word" style={[styles.calendarName, { color: colors.textPrimary }]}>
                            {calendarTitle || "공유 캘린더"}
                        </Text>
                    </View>
                ) : null}
                {canCreateCategory ? (
                    <View style={!largeText && styles.creator}>
                        <CalendarItemCreator kind="카테고리" expanded={showCreateForm}
                            onToggle={() => {
                                if (arrival.expandedId) arrival.toggle(arrival.expandedId);
                                setShowCreateForm(open => !open);
                            }}
                            title={newTitle} onTitleChange={setNewTitle}
                            color={newColor} colorName={CATEGORY_COLOR_LABELS[CATEGORY_COLORS.indexOf(newColor)]}
                            renderPalette={close => <ColorPicker value={newColor} disabled={controlsBusy} compact={!largeText}
                                showHeading={false} onChange={color => { setNewColor(color); close(); }} />}
                            busy={controlsBusy} saving={saving} onCreate={createCategory}
                        />
                    </View>
                ) : null}

                <View style={[styles.listHeader, !largeText && styles.listHeaderStandard, { borderBottomColor: colors.border }]}>
                    <Text accessibilityRole="header" maxFontSizeMultiplier={1.8} style={[styles.sectionTitle, { color: colors.textPrimary }]}>카테고리 목록</Text>
                    {loading || calendarAccessLoading ? (
                        <BrandedLoader
                            size="inline"
                            variant="schedule"
                            accessibilityLabel="카테고리를 불러오고 있어요"
                        />
                    ) : !largeText && !loadError ? (
                        <Text style={[styles.listCount, { color: colors.textSecondary }]}>{categoryList.length}개</Text>
                    ) : null}
                </View>

                {loadError ? (
                    <CategoryLoadErrorBanner
                        retrying={controlsBusy}
                        onRetry={() => {
                            if (!saving) loadCategories();
                        }}
                    />
                ) : null}

                {categoryList.map((category) => {
                    const editing = editingId === category.id;
                    const calendarRole = category.calendarId == null
                        ? null
                        : calendarRoleById.get(category.calendarId);
                    const isCalendarCategory = category.calendarId != null && calendarRole != null;
                    const isReceivedDirectShare = category.shared === true && calendarRole == null;
                    const canSetArrival = categoryCapabilitiesReady && canWriteScheduleCategory(category)
                        && (calendarRole !== "VIEWER" && (category.calendarId == null || isCalendarCategory || isReceivedDirectShare));
                    const arrivalOpen = canSetArrival && !editing && arrival.expandedId === category.id;
                    const lead = canSetArrival ? arrival.preferences?.values.get(category.id) : undefined;
                    const metadataWritable = categoryCapabilitiesReady
                        && canManageScheduleCategoryMetadata(category, calendarRole);
                    const canManageAudience = categoryCapabilitiesReady
                        && canManageScheduleCategoryAudience(category, calendarRole);
                    return (
                        <View
                            key={category.id}
                            style={[
                                styles.categoryCard,
                                !largeText && (editing ? styles.editCardStandard : styles.categoryCardStandard),
                                { backgroundColor: largeText || editing ? colors.surface : colors.background, borderColor: colors.border },
                            ]}
                        >
                            {editing ? (
                                <Animated.View entering={editorEntry} style={styles.editBody}>
                                    <TextInput
                                        maxFontSizeMultiplier={1.8}
                                        accessibilityLabel={`${category.title} 카테고리 이름 수정`}
                                        textContentType="none"
                                        autoComplete="off"
                                        secureTextEntry={false}
                                        value={editingTitle}
                                        editable={!controlsBusy}
                                        onChangeText={setEditingTitle}
                                        onSubmitEditing={saveEditing}
                                        maxLength={80}
                                        placeholder="카테고리 이름"
                                        placeholderTextColor={colors.inputPlaceholder}
                                        style={[
                                            styles.input,
                                            {
                                                backgroundColor: colors.inputBackground,
                                                borderColor: colors.inputBorder,
                                                color: colors.textPrimary,
                                            },
                                        ]}
                                    />
                                    <ColorPicker value={editingColor} onChange={setEditingColor} disabled={controlsBusy} compact={!largeText} />
                                    <View style={styles.editActions}>
                                        <Pressable
                                            accessibilityRole="button"
                                            accessibilityLabel="카테고리 수정 취소"
                                            accessibilityState={{ disabled: controlsBusy }}
                                            disabled={controlsBusy}
                                            onPress={cancelEditing}
                                            style={[
                                                styles.secondaryButton,
                                                { borderColor: colors.border },
                                                controlsBusy && styles.disabledControl,
                                            ]}
                                        >
                                            <Text maxFontSizeMultiplier={1.8} style={[styles.secondaryButtonText, { color: colors.textPrimary }]}>
                                                취소
                                            </Text>
                                        </Pressable>
                                        <Pressable
                                            accessibilityRole="button"
                                            accessibilityLabel="카테고리 수정 저장"
                                            accessibilityState={{ disabled: !editingTitle.trim() || controlsBusy, busy: saving }}
                                            disabled={!editingTitle.trim() || controlsBusy}
                                            onPress={saveEditing}
                                            style={({ pressed }) => [
                                                styles.editSaveButton,
                                                {
                                                    backgroundColor: colors.selectedDayBg,
                                                    opacity: !editingTitle.trim() || controlsBusy ? 0.4 : pressed ? 0.75 : 1,
                                                },
                                            ]}
                                        >
                                            <Text maxFontSizeMultiplier={1.8} style={[styles.primaryButtonText, { color: colors.selectedDayText }]}>
                                                저장
                                            </Text>
                                        </Pressable>
                                    </View>
                                </Animated.View>
                            ) : (
                                <View style={[styles.categoryRow, largeText ? styles.categoryRowLarge : styles.categoryRowStandard]}>
                                    <View style={styles.categoryInfo}>
                                        <View style={[styles.categoryDot, !largeText && styles.categoryDotStandard, { backgroundColor: category.color }]} />
                                        <View style={styles.categoryTitleWrap}>
                                            <View style={[styles.categoryTitleRow, largeText && styles.categoryTitleRowLarge]}>
                                                <Text style={[styles.categoryTitle, largeText && styles.categoryTitleLarge, { color: colors.textPrimary }]} numberOfLines={largeText ? undefined : 1} maxFontSizeMultiplier={2} lineBreakStrategyIOS="hangul-word">
                                                    {category.title}
                                                </Text>
                                                {calendarId === null && isCalendarCategory && (
                                                    <View style={[styles.sharedBadge, { backgroundColor: colors.surface2, borderColor: colors.border }]}>
                                                        <Ionicons accessible={false} name="calendar-outline" size={13} color={colors.textSecondary} />
                                                        <Text maxFontSizeMultiplier={1.65} style={[styles.sharedBadgeText, { color: colors.textSecondary }]}>캘린더 소속</Text>
                                                    </View>
                                                )}
                                                {isReceivedDirectShare && (
                                                    <View style={[styles.sharedBadge, { backgroundColor: colors.surface2, borderColor: colors.border }]}>
                                                        <Ionicons accessible={false} name="people-outline" size={13} color={colors.textSecondary} />
                                                        <Text maxFontSizeMultiplier={1.65} style={[styles.sharedBadgeText, { color: colors.textSecondary }]}>
                                                            공유됨
                                                        </Text>
                                                    </View>
                                                )}
                                            </View>
                                            {lead !== undefined && !arrivalOpen && (
                                                <Text style={[styles.categoryAssist, { color: colors.textSecondary }]}>
                                                    {lead === 0 ? "시작 시각에 도착" : `${arrivalLeadLabel(lead)} 도착`}
                                                </Text>
                                            )}
                                            {isReceivedDirectShare && (
                                                <Text style={[styles.categoryAssist, { color: colors.textSecondary }]} numberOfLines={largeText ? undefined : 1} maxFontSizeMultiplier={1.8}>
                                                    받은 카테고리 · {getCategorySharePermissionLabel(category.sharePermission)}
                                                </Text>
                                            )}
                                        </View>
                                    </View>
                                    <View style={styles.rowActions}>
                                        {canSetArrival && (
                                            <Pressable
                                                ref={arrivalOpen ? arrival.trigger : undefined}
                                                accessibilityRole="button"
                                                accessibilityLabel={`${category.title} 도착 여유시간 설정`}
                                                accessibilityValue={lead !== undefined ? { text: arrivalLeadLabel(lead) } : undefined}
                                                accessibilityState={{ disabled: controlsBusy, expanded: arrivalOpen }}
                                                disabled={controlsBusy}
                                                onPress={() => { setShowCreateForm(false); arrival.toggle(category.id); }}
                                                style={({ pressed }) => [styles.iconAction, { opacity: controlsBusy ? 0.32 : pressed ? 0.55 : 1 }]}
                                            >
                                                <Ionicons accessible={false} name={arrivalOpen ? "chevron-up-outline" : "settings-outline"} size={21} color={colors.textSecondary} />
                                            </Pressable>
                                        )}
                                        {canManageAudience ? (
                                            <Pressable
                                                ref={button => {
                                                    if (button) categoryButtons.current.set(category.id, button);
                                                    else categoryButtons.current.delete(category.id);
                                                }}
                                                accessibilityRole="button"
                                                onPress={() => showPersonalCategoryActions(
                                                    category,
                                                    metadataWritable,
                                                    canManageAudience,
                                                )}
                                                accessibilityLabel={`${category.title} 카테고리 작업 메뉴`}
                                                accessibilityHint="공유와 권한 관리, 다른 캘린더로 이동, 수정 또는 삭제 작업을 엽니다"
                                                accessibilityState={{ disabled: controlsBusy }}
                                                disabled={controlsBusy}
                                                style={({ pressed }) => [
                                                    styles.iconAction,
                                                    { opacity: controlsBusy ? 0.32 : pressed ? 0.55 : 1 },
                                                ]}
                                            >
                                                <Ionicons accessible={false} name={largeText ? "ellipsis-horizontal" : "ellipsis-horizontal-outline"} size={22} color={colors.textPrimary} />
                                            </Pressable>
                                        ) : metadataWritable ? (
                                            <>
                                                {canMoveScheduleCategory(category, calendarRole) && (
                                                    <Pressable accessibilityRole="button" accessibilityLabel={`${category.title} 다른 캘린더로 이동`}
                                                        disabled={controlsBusy} accessibilityState={{ disabled: controlsBusy }}
                                                        onPress={() => openMoveSheet(category)} style={styles.iconAction}>
                                                        <Text style={[styles.moveLabel, { color: colors.textPrimary }]}>이동</Text>
                                                    </Pressable>
                                                )}
                                                <Pressable
                                                    accessibilityRole="button"
                                                    accessibilityLabel={`${category.title} 수정`}
                                                    accessibilityState={{ disabled: controlsBusy }}
                                                    onPress={() => startEditing(category)}
                                                    disabled={controlsBusy}
                                                    style={({ pressed }) => [
                                                        styles.iconAction,
                                                        { opacity: controlsBusy ? 0.32 : pressed ? 0.55 : 1 },
                                                    ]}
                                                >
                                                    <Ionicons accessible={false} name="pencil-outline" size={20} color={colors.textPrimary} />
                                                </Pressable>
                                                <Pressable
                                                    accessibilityRole="button"
                                                    accessibilityLabel={`${category.title} 삭제`}
                                                    accessibilityState={{ disabled: controlsBusy }}
                                                    onPress={() => confirmDelete(category.id)}
                                                    disabled={controlsBusy}
                                                    style={({ pressed }) => [
                                                        styles.iconAction,
                                                        { opacity: controlsBusy ? 0.32 : pressed ? 0.55 : 1 },
                                                    ]}
                                                >
                                                    <Ionicons
                                                        accessible={false}
                                                        name="trash-outline"
                                                        size={20}
                                                        color={mode === "dark" ? "#ff6961" : "#d70015"}
                                                    />
                                                </Pressable>
                                            </>
                                        ) : null}
                                    </View>
                                </View>
                            )}
                            {arrivalOpen && (
                                <Animated.View entering={editorEntry} style={[styles.arrivalBody, largeText && styles.arrivalBodyLarge]}>
                                    <Text accessibilityRole="header" style={[styles.arrivalTitle, { color: colors.textPrimary }]}>도착 여유시간</Text>
                                    <Text style={[styles.arrivalHint, { color: colors.textSecondary }]}>새 일정에 적용돼요. 일정마다 바꿀 수 있어요.</Text>
                                    <CategoryArrivalEditor settings={arrival} />
                                </Animated.View>
                            )}
                        </View>
                    );
                })}
                {!loading && !calendarAccessLoading && !loadError && categoryList.length === 0 ? (
                    <View
                        style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    >
                        <Ionicons accessible={false} name="folder-open-outline" size={28} color={colors.textSecondary} />
                        <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>카테고리가 없어요</Text>
                        <Text style={[styles.emptyCaption, { color: colors.textSecondary }]}>
                            {canCreateCategory
                                ? "위에서 첫 카테고리를 추가해 주세요."
                                : "이 캘린더의 카테고리를 관리할 권한이 없어요."}
                        </Text>
                    </View>
                ) : null}
            </ScrollView>
            <ShareInvitationSheet
                visible={!!sharingCategory}
                resourceType="category"
                resourceId={sharingCategory?.id}
                title={sharingCategory?.title ?? "카테고리"}
                subtitle="기존 일정과 새로 추가할 일정도 공유돼요."
                onClose={() => setSharingCategory(null)}
            />
            {moveNotice && (
                <View pointerEvents="none" style={{
                    position: "absolute", bottom: Math.max(insets.bottom, 16), left: 20, right: 20,
                    borderRadius: 14, padding: 14, backgroundColor: colors.surface2,
                }}>
                    <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: "700" }}>{moveNotice}</Text>
                </View>
            )}
            <CategoryMoveSheet
                visible={!!movingCategory}
                category={movingCategory}
                sourceTitle={calendarId === null ? "개인 캘린더" : calendarTitle || "공유 캘린더"}
                calendars={moveCalendars}
                selectedDestinationId={moveDestinationId}
                preview={movePreview}
                loadingCalendars={moveCalendarsLoading}
                calendarError={moveCalendarError}
                loadingPreview={movePreviewLoading}
                previewError={movePreviewError}
                moving={moving}
                moveError={moveError}
                onDismiss={restoreMoveFocus}
                onClose={closeMoveSheet}
                onSelectDestination={selectMoveDestination}
                onRetryCalendars={() => {
                    loadMoveCalendars(movingCategory?.calendarId).catch(() => undefined);
                }}
                onRetryPreview={retryMovePreview}
                onConfirm={() => {
                    moveCategory().catch(() => undefined);
                }}
                onManageCalendars={() => {
                    setMoveCalendars([]);
                    setMoveCalendarError(null);
                    moveReturnTarget.current = null;
                    clearMoveSheet();
                    router.push("/schedule/calendars");
                }}
            />
        </KeyboardAvoidingView>
    );
}

function ColorPicker({
    value,
    onChange,
    disabled = false,
    compact = false,
    showHeading = true,
}: {
    value: string;
    onChange: (color: string) => void;
    disabled?: boolean;
    compact?: boolean;
    showHeading?: boolean;
}) {
    const { colors, mode } = useTheme();
    const selectedIndex = CATEGORY_COLORS.indexOf(value.toLowerCase());
    const colorName = CATEGORY_COLOR_LABELS[selectedIndex] ?? "사용자 지정";
    const ringColor = mode === "dark" ? "#8AB8FF" : "#2864D4";

    return (
        <View>
            {compact && showHeading && <View style={styles.colorHeading}>
                <Text style={[styles.colorLabel, { color: colors.textPrimary }]}>표시 색상</Text>
                <Text style={[styles.colorLabel, { color: colors.textSecondary }]}>{colorName}</Text>
            </View>}
            <View style={[styles.colorRow, compact && styles.colorRowStandard]}>
                {CATEGORY_COLORS.map((color, index) => {
                    const selected = index === selectedIndex;
                    const selectionBorder = {
                        borderColor: selected && !compact ? colors.textPrimary : "transparent",
                    };
                    return (
                        <Pressable
                            key={color}
                            accessibilityRole="radio"
                            accessibilityLabel={`${CATEGORY_COLOR_LABELS[index]} 색상`}
                            accessibilityState={{ selected, disabled }}
                            disabled={disabled}
                            onPress={() => onChange(color)}
                            style={[
                                styles.colorButton,
                                disabled && styles.disabledControl,
                                selectionBorder,
                            ]}
                        >
                            {compact ? (
                                <View style={[styles.colorRing, { borderColor: selected ? ringColor : "transparent" }]}>
                                    <View style={[styles.colorSwatch, styles.colorSwatchStandard, { backgroundColor: color }]} />
                                </View>
                            ) : (
                                <View style={[styles.colorSwatch, { backgroundColor: color }]} />
                            )}
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}
