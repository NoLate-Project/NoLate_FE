import styles from "../../src/routeSupport/internal/schedule-ui-preview.styles";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import PlainScheduleDetailView, {
    PLAIN_SCHEDULE_DETAIL_CONTENT_GAP,
    PLAIN_SCHEDULE_DETAIL_HEADER_BODY_HEIGHT,
} from "../../src/modules/schedule/components/detail/PlainScheduleDetailView";
import QuickScheduleModal from "../../src/modules/schedule/components/form/QuickScheduleModal";
import ScheduleAddModal from "../../src/modules/schedule/components/form/ScheduleAddModal";
import ScheduleEditScreen from "../../src/modules/schedule/screens/ScheduleEditScreen";
import { ScheduleDetail as ActualScheduleDetail } from "../schedule/[id]";
import RouteSelectScreen from "../schedule/route-select";
import { createScheduleInitialState } from "../../src/modules/schedule/initialState";
import { buildRouteInfoFromAlternative } from "../../src/modules/schedule/routeInfo";
import { ScheduleProvider, useScheduleStore } from "../../src/modules/schedule/store";
import { setRoutePlannerInitial } from "../../src/modules/schedule/routePlannerSession";
import { useTheme } from "../../src/modules/theme/ThemeContext";
import type {
    ScheduleCategory,
    ScheduleItem,
    ScheduleParseResult,
} from "../../src/modules/schedule/types";

type PreviewScreen = "create" | "quick" | "edit" | "detail" | "route" | "route-detail";
type QuickPreviewField = "title" | "date" | "time" | "location" | "notification" | "memo";

const PREVIEW_ID = "schedule-ui-preview";
const PREVIEW_DAY = "2026-08-08";
const previewCategory: ScheduleCategory = {
    id: "preview-personal",
    title: "개인",
    color: "#2979FF",
};
const previewWorkCategory: ScheduleCategory = {
    id: "preview-work",
    title: "업무",
    color: "#FF6B5F",
};
const previewCategories = [previewCategory, previewWorkCategory];

const actualRouteDetailRoute = {
    id: "schedule-ui-preview-saved-transit-route",
    mode: "TRANSIT" as const,
    minutes: 36,
    source: "api" as const,
    provider: "tmap" as const,
    transferCount: 1,
    walkMeters: 510,
    fareWon: 1_500,
    pathCoords: [
        { lat: 37.5547, lng: 126.9706 },
        { lat: 37.5538, lng: 126.9721 },
        { lat: 37.5292, lng: 126.9682 },
        { lat: 37.5028, lng: 126.9803 },
        { lat: 37.4765, lng: 126.9816 },
        { lat: 37.4846, lng: 126.9821 },
        { lat: 37.4934, lng: 127.0144 },
        { lat: 37.4979, lng: 127.0276 },
    ],
    transitLegs: [
        {
            kind: "WALK" as const,
            label: "서울역 4호선까지 도보",
            durationMinutes: 5,
            distanceMeters: 340,
            startName: "서울역",
            endName: "서울역 4호선",
            startCoord: { lat: 37.5547, lng: 126.9706 },
            endCoord: { lat: 37.5538, lng: 126.9721 },
            pathCoords: [
                { lat: 37.5547, lng: 126.9706 },
                { lat: 37.5542, lng: 126.9712 },
                { lat: 37.5538, lng: 126.9721 },
            ],
        },
        {
            kind: "SUBWAY" as const,
            label: "4호선",
            lineName: "4호선",
            lineColor: "00A4E3",
            directionName: "오이도 방면",
            durationMinutes: 20,
            stationCount: 7,
            pathGeometrySource: "PASS_STOP_LIST" as const,
            startName: "서울역",
            endName: "사당역",
            startCoord: { lat: 37.5538, lng: 126.9721 },
            endCoord: { lat: 37.4765, lng: 126.9816 },
            passStops: [
                { name: "서울역", coord: { lat: 37.5538, lng: 126.9721 } },
                { name: "숙대입구역", coord: { lat: 37.5446, lng: 126.9721 } },
                { name: "삼각지역", coord: { lat: 37.5347, lng: 126.9731 } },
                { name: "신용산역", coord: { lat: 37.5292, lng: 126.9682 } },
                { name: "이촌역", coord: { lat: 37.5224, lng: 126.9740 } },
                { name: "동작역", coord: { lat: 37.5028, lng: 126.9803 } },
                { name: "총신대입구역", coord: { lat: 37.4875, lng: 126.9822 } },
                { name: "사당역", coord: { lat: 37.4765, lng: 126.9816 } },
            ],
            pathCoords: [
                { lat: 37.5538, lng: 126.9721 },
                { lat: 37.5446, lng: 126.9721 },
                { lat: 37.5347, lng: 126.9731 },
                { lat: 37.5292, lng: 126.9682 },
                { lat: 37.5224, lng: 126.9740 },
                { lat: 37.5028, lng: 126.9803 },
                { lat: 37.4875, lng: 126.9822 },
                { lat: 37.4765, lng: 126.9816 },
            ],
        },
        {
            kind: "WALK" as const,
            label: "2호선 환승",
            durationMinutes: 3,
            distanceMeters: 120,
            startName: "사당역 4호선",
            endName: "사당역 2호선",
            startCoord: { lat: 37.4765, lng: 126.9816 },
            endCoord: { lat: 37.4768, lng: 126.9820 },
            pathCoords: [
                { lat: 37.4765, lng: 126.9816 },
                { lat: 37.4768, lng: 126.9820 },
            ],
        },
        {
            kind: "SUBWAY" as const,
            label: "2호선",
            lineName: "2호선",
            lineColor: "00B140",
            directionName: "잠실 방면",
            durationMinutes: 6,
            stationCount: 4,
            pathGeometrySource: "PASS_STOP_LIST" as const,
            startName: "사당역",
            endName: "강남역",
            startCoord: { lat: 37.4768, lng: 126.9820 },
            endCoord: { lat: 37.4979, lng: 127.0276 },
            passStops: [
                { name: "사당역", coord: { lat: 37.4768, lng: 126.9820 } },
                { name: "방배역", coord: { lat: 37.4814, lng: 126.9975 } },
                { name: "서초역", coord: { lat: 37.4919, lng: 127.0079 } },
                { name: "교대역", coord: { lat: 37.4934, lng: 127.0144 } },
                { name: "강남역", coord: { lat: 37.4979, lng: 127.0276 } },
            ],
            pathCoords: [
                { lat: 37.4768, lng: 126.9820 },
                { lat: 37.4814, lng: 126.9975 },
                { lat: 37.4919, lng: 127.0079 },
                { lat: 37.4934, lng: 127.0144 },
                { lat: 37.4979, lng: 127.0276 },
            ],
        },
        {
            kind: "WALK" as const,
            label: "약속 장소까지 도보",
            durationMinutes: 2,
            distanceMeters: 50,
            startName: "강남역",
            endName: "강남역 2번 출구",
            startCoord: { lat: 37.4979, lng: 127.0276 },
            endCoord: { lat: 37.4982, lng: 127.0280 },
            pathCoords: [
                { lat: 37.4979, lng: 127.0276 },
                { lat: 37.4982, lng: 127.0280 },
            ],
        },
    ],
};

const previewItem: ScheduleItem = {
    id: PREVIEW_ID,
    title: "강남역에서 점심 약속",
    startAt: "2026-08-08T12:00:00+09:00",
    endAt: "2026-08-08T13:00:00+09:00",
    hasEndTime: true,
    allDay: false,
    category: previewCategory,
    origin: {
        name: "서울역",
        address: "서울특별시 용산구 한강대로 405",
        lat: 37.5547,
        lng: 126.9706,
    },
    destination: {
        name: "강남역",
        address: "서울특별시 강남구 강남대로 396",
        lat: 37.4979,
        lng: 127.0276,
    },
    locationName: "강남역",
    travelMode: "TRANSIT",
    travelMinutes: 36,
    departAt: "2026-08-08T11:24:00+09:00",
    route: actualRouteDetailRoute,
    notificationEnabled: true,
    notificationLeadMinutes: 30,
    notificationIntervalMinutes: 20,
    alertMode: "ALARM",
    notes: "2번 출구 앞에서 만나기",
};

const previewScheduleState = {
    ...createScheduleInitialState(new Date("2026-08-08T09:00:00+09:00")),
    selectedDay: PREVIEW_DAY,
    categories: previewCategories,
    itemsById: { [PREVIEW_ID]: previewItem },
};

const actualRouteDetailItem: ScheduleItem = {
    ...previewItem,
    ownerMemberId: 101,
    locationName: "서울역 → 강남역",
    departureParticipants: [
        {
            memberId: 101,
            email: "you@nolate.app",
            role: "OWNER",
            departed: false,
        },
        {
            memberId: 102,
            email: "민지@nolate.app",
            role: "SHARED",
            departed: true,
            departedAt: "2026-08-08T11:02:00+09:00",
        },
        {
            memberId: 103,
            email: "준호@nolate.app",
            role: "SHARED",
            departed: false,
        },
    ],
};

const carRouteDetailItem: ScheduleItem = {
    ...actualRouteDetailItem,
    travelMode: "CAR",
    route: { id: "preview-car", mode: "CAR", provider: "tmap", minutes: 36, searchOption: "0" },
};

const quickParseResult: ScheduleParseResult = {
    analysisId: "schedule-ui-preview-analysis",
    title: previewItem.title,
    notes: previewItem.notes,
    startAt: previewItem.startAt,
    endAt: previewItem.endAt,
    hasExplicitEndTime: true,
    origin: previewItem.origin,
    originSource: "TEXT",
    originRequired: false,
    destination: previewItem.destination,
    parseSource: "RULE",
    aiAttempted: false,
    needsReview: false,
    warnings: [],
    missingFields: [],
    confidence: {
        overall: 0.98,
        level: "HIGH",
        fields: { date: 0.99, time: 0.98, destination: 0.97 },
        reasons: [],
    },
    travelMode: previewItem.travelMode,
    travelMinutes: previewItem.travelMinutes,
    route: {
        ...actualRouteDetailRoute,
        routeInfo: buildRouteInfoFromAlternative(
            actualRouteDetailRoute, previewItem.origin, previewItem.destination, new Date("2026-08-08T11:24:00+09:00"),
        ),
    },
    notificationEnabled: true,
    notificationLeadMinutes: 30,
    notificationIntervalMinutes: 20,
    alertMode: "ALARM",
};

// 날짜만 있는 업무 일정 화면의 OCR 결과. 개인정보 없는 시뮬레이터 검증용 예시다.
const photoCalendarSource = "일정\n2026.12.10 ~ 2026.12.10\n[할일/계획] 테스트제조 구미공장 중간보고\n[등록자] 담당가 부장 등록일: 2026.12.03\n[참여자] 담당나 주임";
const photoCalendarParse: ScheduleParseResult = {
    title: "테스트제조 구미공장 중간보고",
    date: "2026-12-10",
    notes: photoCalendarSource,
    originSource: "REQUIRED", originRequired: false,
    parseSource: "RULE", aiAttempted: false, needsReview: true,
    warnings: [], missingFields: ["time"],
};

// 세 폼에서 같은 일정과 이동 계획을 비교하는 개발용 예시.
const rehearsal: ScheduleItem = {
    ...previewItem,
    title: "공연 리허설",
    startAt: "2026-12-07T21:00:00+09:00",
    endAt: "2026-12-07T22:00:00+09:00",
    locationName: "예술의전당",
    destination: { name: "예술의전당", lat: 37.48, lng: 127.01 },
    travelMode: "CAR",
    travelMinutes: 40,
    departAt: "2026-12-07T17:50:00+09:00",
    route: { departureAlarmOnly: true, arrivalLeadMinutes: 150 },
    alertMode: "STANDARD",
    notes: "무대 왼쪽 입구에서 만나기",
};
const rehearsalParse: ScheduleParseResult = {
    ...quickParseResult,
    title: rehearsal.title, notes: rehearsal.notes, startAt: rehearsal.startAt, endAt: rehearsal.endAt,
    destination: rehearsal.destination, travelMode: rehearsal.travelMode, travelMinutes: rehearsal.travelMinutes,
    route: rehearsal.route, alertMode: rehearsal.alertMode,
};

function PreviewBackdrop({ label }: { label: string }) {
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();

    return (
        <View
            style={[
                styles.backdrop,
                {
                    paddingTop: insets.top + 12,
                    backgroundColor: colors.background,
                },
            ]}
        >
            <Text style={[styles.previewLabel, { color: colors.textSecondary }]}>{label}</Text>
        </View>
    );
}

function DetailPreview() {
    const { colors, mode } = useTheme();
    const insets = useSafeAreaInsets();
    const router = useRouter();
    const accent = mode === "dark" ? "#4B9DFF" : "#2979FF";
    const headerHeight = insets.top + PLAIN_SCHEDULE_DETAIL_HEADER_BODY_HEIGHT;

    return (
        <View style={[styles.detailRoot, { backgroundColor: colors.background }]}>
            <PlainScheduleDetailView
                item={previewItem}
                contentTopInset={headerHeight + PLAIN_SCHEDULE_DETAIL_CONTENT_GAP}
                contentBottomInset={Math.max(insets.bottom + 32, 48)}
            />
            <View
                style={[
                    styles.detailHeader,
                    {
                        paddingTop: insets.top + 8,
                        height: headerHeight,
                        borderBottomColor: colors.border,
                        backgroundColor: colors.background,
                    },
                ]}
            >
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="일정 상세 닫기"
                    onPress={() => router.setParams({ view: "create" })}
                    hitSlop={10}
                    style={styles.headerButton}
                >
                    <Ionicons name="chevron-back" size={21} color={colors.textPrimary} />
                </Pressable>
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>일정 상세</Text>
                <View style={styles.headerActions}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="일정 공유"
                        onPress={() => undefined}
                        hitSlop={10}
                        style={styles.headerButton}
                    >
                        <Ionicons name="share-social-outline" size={20} color={colors.textPrimary} />
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="일정 수정 열기"
                        onPress={() => router.setParams({
                            view: "edit",
                            id: PREVIEW_ID,
                            preview: "1",
                        })}
                        hitSlop={10}
                        style={({ pressed }) => [
                            styles.headerButton,
                            {
                                backgroundColor: pressed
                                    ? mode === "dark"
                                        ? "rgba(75,157,255,0.14)"
                                        : "rgba(41,121,255,0.08)"
                                    : "transparent",
                                opacity: pressed ? 0.58 : 1,
                            },
                        ]}
                    >
                        <Ionicons name="pencil-outline" size={19} color={accent} />
                    </Pressable>
                </View>
            </View>
        </View>
    );
}

function EditPreview({
    item,
    initialFocusMemo = false,
    initialScrollToEnd = false,
    initialCategoryPickerOpen = false,
}: {
    item: ScheduleItem;
    initialFocusMemo?: boolean;
    initialScrollToEnd?: boolean;
    initialCategoryPickerOpen?: boolean;
}) {
    const { state, dispatch } = useScheduleStore();

    useEffect(() => {
        dispatch({ type: "SET_CATEGORIES", categories: previewCategories });
        dispatch({ type: "UPDATE_ITEM", item });
    }, [dispatch, item]);

    if (!state.itemsById[PREVIEW_ID]) {
        return <PreviewBackdrop label="일정 수정 화면을 준비하고 있어요" />;
    }

    return (
        <ScheduleEditScreen
            initialFocusMemo={initialFocusMemo}
            initialScrollToEnd={initialScrollToEnd}
            initialCategoryPickerOpen={initialCategoryPickerOpen}
        />
    );
}

function RouteInputPreview() {
    const router = useRouter();
    const params = useLocalSearchParams<{ sessionId?: string; editTarget?: string }>();
    const sessionId = "schedule-ui-preview-route";
    const paramsReady = params.sessionId === sessionId && params.editTarget === "destination";

    useEffect(() => {
        setRoutePlannerInitial(sessionId, {
            origin: previewItem.origin,
            destination: previewItem.destination,
            travelMode: previewItem.travelMode ?? "TRANSIT",
            travelMinutes: previewItem.travelMinutes,
            locationName: "서울역 → 강남역",
            targetArrivalAt: previewItem.startAt,
            departureAt: previewItem.departAt,
            route: previewItem.route,
        });

        if (paramsReady) return;
        const frame = requestAnimationFrame(() => {
            router.setParams({ sessionId, editTarget: "destination" });
        });
        return () => cancelAnimationFrame(frame);
    }, [paramsReady, router, sessionId]);

    if (!paramsReady) {
        return <PreviewBackdrop label="이동 경로 입력 화면을 준비하고 있어요" />;
    }

    return <RouteSelectScreen />;
}

export default function ScheduleUiPreviewScreen() {
    const params = useLocalSearchParams<{
        view?: PreviewScreen;
        example?: "arrival" | "photo-date-only";
        editField?: "memo";
        transport?: "car";
        id?: string;
        preview?: string;
        field?: QuickPreviewField;
        section?: "top" | "bottom";
        category?: "open";
        sheet?: "compact" | "expanded";
        people?: "expanded";
    }>();
    const router = useRouter();
    const { dispatch } = useScheduleStore();
    const screen = params.view ?? "create";
    const arrivalExample = params.example === "arrival";
    const photoExample = params.example === "photo-date-only";
    const parsed = photoExample ? photoCalendarParse : arrivalExample ? rehearsalParse : quickParseResult;
    const editItem = arrivalExample ? rehearsal : previewItem;
    const [visibleModalScreen, setVisibleModalScreen] = useState<"create" | "quick" | null>(null);

    useEffect(() => {
        setVisibleModalScreen(null);
        if (screen !== "create" && screen !== "quick") return undefined;

        const frame = requestAnimationFrame(() => setVisibleModalScreen(screen));
        return () => cancelAnimationFrame(frame);
    }, [screen]);

    useEffect(() => {
        dispatch({ type: "SET_CATEGORIES", categories: previewCategories });
        dispatch({ type: "UPDATE_ITEM", item: previewItem });
    }, [dispatch]);

    useEffect(() => {
        if (screen !== "edit" || (params.id === PREVIEW_ID && params.preview === "1")) return;
        router.setParams({ id: PREVIEW_ID, preview: "1" });
    }, [params.id, params.preview, router, screen]);

    const quickInitialText = useMemo(
        () => "8월 8일 낮 12시 강남역에서 점심 약속, 서울역에서 출발",
        [],
    );
    const quickPreviewField = useMemo<QuickPreviewField | undefined>(() => {
        const field = params.field;
        return field && ["title", "date", "time", "location", "notification", "memo"].includes(field)
            ? field
            : undefined;
    }, [params.field]);

    if (!__DEV__) return null;

    if (screen === "edit") {
        if (params.id !== PREVIEW_ID || params.preview !== "1") {
            return <PreviewBackdrop label="일정 수정 화면을 준비하고 있어요" />;
        }
        return (
            <ScheduleProvider initialState={{ ...previewScheduleState, itemsById: { [PREVIEW_ID]: editItem } }}>
                <EditPreview
                    item={editItem}
                    initialFocusMemo={params.editField === "memo"}
                    key={`edit-${params.section ?? "top"}-${params.category ?? "closed"}`}
                    initialScrollToEnd={params.section === "bottom"}
                    initialCategoryPickerOpen={params.category === "open"}
                />
            </ScheduleProvider>
        );
    }

    if (screen === "detail") return <DetailPreview />;
    if (screen === "route") return <RouteInputPreview />;
    if (screen === "route-detail") {
        return (
            <ActualScheduleDetail
                key={`route-detail-${params.sheet ?? "expanded"}-${params.people ?? "collapsed"}`}
                previewItem={params.transport === "car" ? carRouteDetailItem : actualRouteDetailItem}
                initialSheetMode={params.sheet === "compact" ? "compact" : "expanded"}
                initialParticipantsExpanded={params.people === "expanded"}
                previewNowMs={new Date("2026-08-08T11:06:00+09:00").getTime()}
                previewCurrentMemberId={101}
                onPreviewOpenEditor={(editField) => router.setParams({
                    editField,
                    view: "edit",
                    id: PREVIEW_ID,
                    preview: "1",
                })}
            />
        );
    }

    if (screen === "quick") {
        return (
            <View style={styles.full}>
                <PreviewBackdrop label="빠른 일정 · 실제 컴포넌트 QA" />
                <QuickScheduleModal
                    visible={visibleModalScreen === "quick"}
                    initialText={photoExample ? photoCalendarSource : arrivalExample ? "12월 7일 오후 9시부터 10시까지 예술의전당 공연 리허설" : quickInitialText}
                    initialRequestId={`schedule-ui-preview-request-${params.example ?? "standard"}-${quickPreviewField ?? "preview"}`}
                    initialPreviewField={quickPreviewField}
                    defaultDay={PREVIEW_DAY}
                    defaultCategory={previewCategory}
                    categories={previewCategories}
                    sourceTopOffset={4}
                    sourceWidth={238}
                    sourceHeight={164}
                    sourceRightOffset={8}
                    closeTargetWidth={150}
                    onAnalyze={async () => parsed}
                    onSave={() => undefined}
                    onClose={() => setVisibleModalScreen(null)}
                />
            </View>
        );
    }

    return (
        <View style={styles.full}>
            <PreviewBackdrop label="일정 생성 · 실제 컴포넌트 QA" />
            <ScheduleAddModal
                visible={visibleModalScreen === "create"}
                presentation="morph"
                initialValues={arrivalExample || params.field === "notification" ? parsed : undefined}
                categories={previewCategories}
                defaultDay={PREVIEW_DAY}
                sourceTopOffset={4}
                sourceWidth={238}
                sourceHeight={164}
                sourceRightOffset={8}
                closeTargetWidth={150}
                onSubmit={() => undefined}
                onClose={() => setVisibleModalScreen(null)}
            />
        </View>
    );
}
