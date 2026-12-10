import React from "react";
import { actions } from "../src/modules/theme/actions";
import { Alert, Animated, BackHandler, Dimensions, Keyboard, PanResponder, Platform, StyleSheet } from "react-native";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";

import ScheduleAddModal from "../src/modules/schedule/components/form/ScheduleAddModal";
import CategorySelectBox from "../src/modules/schedule/components/form/CategorySelectBox";
import { MORPH_OPEN_DURATION_MS } from "../src/modules/schedule/components/form/scheduleAddModalModel";
import { readCategoryArrivalLead, saveCategoryArrivalLead } from "../src/modules/schedule/arrivalLeadPreference";
import { setRoutePlannerResult } from "../src/modules/schedule/routePlannerSession";
import { ThemeProvider } from "../src/modules/theme/ThemeContext";

let mockPathname = "/schedule";
const mockRouterPush = jest.fn();

jest.mock("../src/modules/auth/authStorage", () => ({ getAuthMember: () => Promise.resolve({ id: 5 }) }));
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
    default: () => ({ ...require("react-native").Dimensions.get("window"), fontScale: 1 }),
}));
jest.mock("expo-router", () => ({
    usePathname: () => mockPathname,
    useRouter: () => ({ push: mockRouterPush }),
}));
jest.mock("react-native-safe-area-context", () => ({
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock("@react-native-community/datetimepicker", () => "DateTimePicker");
jest.mock("react-native-calendars", () => ({ Calendar: "Calendar" }));
jest.mock("../src/modules/schedule/components/calendar/CalendarGlassSurface", () => {
    const mockReact = require("react");
    const { View: MockView } = require("react-native");
    return {
        __esModule: true,
        default: ({ children, ...props }: any) => mockReact.createElement(MockView, props, children),
    };
});
jest.mock("../src/modules/map/tmapApi", () => ({
    searchAddressByKeyword: jest.fn(),
}));
jest.mock("../src/api/subscription", () => ({
    FREE_SUBSCRIPTION_POLICY: {


    },
    getMySubscriptionPolicy: jest.fn().mockResolvedValue({


    }),
}));
jest.mock("../src/api/scheduleCalendars", () => ({
    getScheduleCalendars: jest.fn().mockResolvedValue([]),
}));
jest.mock("../src/api/api", () => ({
    __esModule: true,
    default: { post: jest.fn().mockResolvedValue({ data: { success: true, data: { preview: null } } }) },
}));
jest.mock("../src/modules/notification/departureAlarm", () => ({
    getDepartureAlarmCapabilities: jest.fn().mockResolvedValue({
        supported: false,
        platform: "ios",
        exactAlarmAuthorized: false,
        fullScreenAuthorized: false,
        notificationAuthorized: false,
        reason: "NATIVE_MODULE_UNAVAILABLE",
    }),
    openExactAlarmSettings: jest.fn().mockResolvedValue(false),
    openFullScreenAlarmSettings: jest.fn().mockResolvedValue(false),
    scheduleDepartureTestAlarm: jest.fn().mockResolvedValue({
        applied: false,
        scheduled: false,
        reason: "NATIVE_MODULE_UNAVAILABLE",
    }),
}));

const category = { id: "work", title: "업무", color: "#FF3B30" };
const personalCategory = { id: "personal", title: "개인", color: "#4B9DFF" };

describe("ScheduleAddModal close flow", () => {
    let renderer: ReactTestRenderer | undefined;
    let springSpy: jest.SpyInstance;
    let alertSpy: jest.SpyInstance;
    const originalPlatform = Platform.OS;

    beforeAll(() => {
        (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    });

    beforeEach(() => {
        mockPathname = "/schedule";
        mockRouterPush.mockReset();
        springSpy = jest.spyOn(Animated, "spring").mockImplementation(
            () =>
                ({
                    start: (callback?: (result: { finished: boolean }) => void) => callback?.({ finished: true }),
                    stop: jest.fn(),
                    reset: jest.fn(),
                } as unknown as Animated.CompositeAnimation),
        );
        alertSpy = jest.spyOn(Alert, "alert").mockImplementation(jest.fn());
    });

    afterEach(async () => {
        await act(async () => renderer?.unmount());
        renderer = undefined;
        springSpy.mockRestore();
        alertSpy.mockRestore();
        Object.defineProperty(Platform, "OS", { value: originalPlatform });
        jest.restoreAllMocks();
    });

    async function openTimeEditor() {
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "일정 시간 편집" }).props.onPress());
    }

    async function renderModal({
        onClose = jest.fn(),
        onMorphReady,
        onSubmit = jest.fn().mockResolvedValue(undefined),
        categories = [category],
        presentation = "sheet",
    }: {
        onClose?: jest.Mock;
        onMorphReady?: jest.Mock;
        onSubmit?: jest.Mock;
        categories?: (typeof category)[];
        presentation?: "sheet" | "morph";
    } = {}) {
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <ScheduleAddModal
                        visible
                        onClose={onClose}
                        onMorphReady={onMorphReady}
                        onSubmit={onSubmit}
                        categories={categories}
                        defaultDay="2026-07-17"
                        presentation={presentation}
                    />
                </ThemeProvider>,
            );
            await Promise.resolve();
        });
        return { onClose, onSubmit };
    }

    test("시트 레이아웃 이벤트가 누락되어도 직접 입력 창을 연다", async () => {
        jest.useFakeTimers();
        try {
            const onMorphReady = jest.fn();
            await renderModal({ presentation: "morph", onMorphReady });
            expect(onMorphReady).not.toHaveBeenCalled();

            await act(async () => { jest.advanceTimersByTime(MORPH_OPEN_DURATION_MS); });

            expect(onMorphReady).toHaveBeenCalledTimes(1);
        } finally {
            jest.useRealTimers();
        }
    });

    test("새 일정의 핵심 입력을 짧고 자연스러운 문구로 보여 준다", async () => {
        await renderModal();

        expect(renderer!.root.findByProps({ children: "새 일정" })).toBeTruthy();
        expect(renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.placeholder)
            .toBe("일정 제목");
        const time = renderer!.root.findByProps({ accessibilityLabel: "일정 시간 편집" });
        expect(time.props.accessibilityState.expanded).toBe(false);
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "일시 상세 설정" })).toHaveLength(0);
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "도착 여유" })).toHaveLength(0);
        expect(renderer!.root.findByProps({ children: "출발지·도착지 추가" })).toBeTruthy();
        expect(renderer!.root.findByProps({ children: "이동수단 선택" })).toBeTruthy();
        expect(renderer!.root.findByProps({ children: "일정 저장" })).toBeTruthy();
        expect(renderer!.root.findAllByProps({ children: "제목을 입력하면 저장할 수 있어요." }))
            .toHaveLength(0);
    });

    test("컴팩트한 그룹 폼의 밀도와 터치 영역을 유지한다", async () => {
        await renderModal({ presentation: "morph" });

        for (const name of ["identity", "time", "travel", "memo"]) {
            expect(renderer!.root.findByProps({ testID: `schedule-add-${name}-group` })).toBeTruthy();
        }
        await openTimeEditor();
        const details = renderer!.root.findByProps({ accessibilityLabel: "일시 상세 설정" });
        expect(details.props.accessibilityState.expanded).toBe(false);
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "종일 일정" })).toHaveLength(0);
        await act(async () => details.props.onPress());
        expect(renderer!.root.findByProps({ accessibilityLabel: "일시 상세 설정" }).props.accessibilityState.expanded).toBe(true);
        const titleFieldStyle = StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-add-title-field" }).props.style,
        );
        const timeCardStyle = StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-add-time-group" }).props.style,
        );
        const allDaySwitch = renderer!.root.findByProps({ accessibilityLabel: "종일 일정" });
        const memoButton = renderer!.root.findByProps({ testID: "schedule-add-memo-collapsed" });
        const memoStyle = StyleSheet.flatten(memoButton.props.style({ pressed: false }));
        const saveButton = renderer!.root.findByProps({ testID: "schedule-add-save" });
        const saveStyle = StyleSheet.flatten(saveButton.props.style({ pressed: false }));
        const closeButton = renderer!.root.findByProps({ accessibilityLabel: "새 일정 닫기" });
        const closeStyle = StyleSheet.flatten(closeButton.props.style({ pressed: false }));
        const backdropStyle = StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-add-backdrop" }).props.style,
        );

        expect(titleFieldStyle).toMatchObject({
            minHeight: 52, borderBottomWidth: 0, backgroundColor: "transparent",
        });
        expect(renderer!.root.findByProps({ testID: "schedule-add-scroll" }).findAllByProps({ testID: "schedule-add-save" })).toHaveLength(0);
        expect(timeCardStyle).toMatchObject({ borderRadius: 14 });
        for (const prefix of ["시작 날짜 ", "시작 시간 "]) {
            const field = renderer!.root.findAll(node =>
                node.props.accessibilityLabel?.startsWith(prefix)
                && typeof node.props.style === "function",
            )[0];
            expect(StyleSheet.flatten(field.props.style({ pressed: false })).minHeight).toBeGreaterThanOrEqual(44);
        }
        expect(renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.placeholderTextColor)
            .toBe("rgba(60,60,67,0.56)");
        expect(StyleSheet.flatten(allDaySwitch.props.style).transform).toEqual([{ scale: 0.88 }]);
        expect(allDaySwitch.props.hitSlop).toEqual({ top: 8, right: 6, bottom: 8, left: 6 });
        expect(memoStyle.minHeight).toBeGreaterThanOrEqual(44);
        expect(saveStyle).toMatchObject({ minHeight: 52, borderRadius: 14, backgroundColor: actions.light.disabled });
        expect(renderer!.root.findAllByProps({ testID: "schedule-add-handle" })).toHaveLength(0);
        expect(closeStyle).toMatchObject({
            width: 34,
            height: 34,
            borderRadius: 17,
            backgroundColor: "transparent",
            borderColor: "transparent",
        });
        expect(closeButton.props.hitSlop).toBe(6);
        expect(closeButton.findByProps({ name: "close-outline" }).props.size).toBe(20);
        expect(backdropStyle.backgroundColor).toBe("rgba(0,0,0,0.30)");
    });

    test("제목 아래 카테고리 행에 중복 selector 없이 같은 목록을 열고 닫는다", async () => {
        await renderModal({ categories: [category, personalCategory] });

        const picker = renderer!.root.findByType(CategorySelectBox);
        expect(picker.props).toMatchObject({
            expanded: false,
            hideTrigger: true,
        });
        expect(picker.findAllByProps({
            accessibilityLabel: "카테고리 선택, 현재 업무",
        })).toHaveLength(0);

        const categoryChip = renderer!.root.findByProps({
            accessibilityLabel: "카테고리 선택, 현재 업무",
        });
        expect(StyleSheet.flatten(categoryChip.props.style({ pressed: false }))).toMatchObject({
            minHeight: 48,
            paddingVertical: 7,
        });
        const categoryChevron = renderer!.root.findByProps({
            testID: "schedule-add-category-chevron",
        });
        expect(categoryChevron.findByProps({ name: "chevron-down-outline" }).props).toMatchObject({
            size: 13,
            color: "#6e6e73",
        });
        await act(async () => categoryChip.props.onPress());

        expect(picker.props.expanded).toBe(true);
        expect(picker.findAllByProps({
            accessibilityLabel: "카테고리 선택, 현재 업무",
        })).toHaveLength(0);
        expect(categoryChevron.findByProps({ name: "chevron-down-outline" }).props.color).toBe("#205DD1");

        await act(async () => categoryChip.props.onPress());

        expect(renderer!.root.findByType(CategorySelectBox)).toBe(picker);
        expect(picker.props.expanded).toBe(false);
    });

    test("카테고리 chip을 빠르게 반복 탭하고 항목을 골라도 열림 상태가 일관된다", async () => {
        await renderModal({ categories: [category, personalCategory] });

        const picker = renderer!.root.findByType(CategorySelectBox);
        const categoryChip = renderer!.root.findByProps({
            accessibilityLabel: "카테고리 선택, 현재 업무",
        });

        await act(async () => categoryChip.props.onPress());
        await act(async () => categoryChip.props.onPress());
        await act(async () => categoryChip.props.onPress());

        expect(picker.props.expanded).toBe(true);

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "개인 카테고리" }).props.onPress();
        });

        expect(renderer!.root.findByType(CategorySelectBox)).toBe(picker);
        expect(picker.props).toMatchObject({
            value: "personal",
            expanded: false,
            hideTrigger: true,
        });
        expect(renderer!.root.findByProps({
            accessibilityLabel: "카테고리 선택, 현재 개인",
        }).props.accessibilityState.expanded).toBe(false);
    });

    test("날짜 선택으로 넘어가면 제목 포커스와 키보드를 닫는다", async () => {
        await renderModal({ presentation: "morph" });
        const dismiss = jest.spyOn(Keyboard, "dismiss");
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.onFocus());
        await openTimeEditor();
        const date = renderer!.root.findAll(node => (
            typeof node.props.accessibilityLabel === "string"
            && node.props.accessibilityLabel.startsWith("시작 날짜 ")
        ))[0];
        await act(async () => date.props.onPress());
        expect(dismiss).toHaveBeenCalled();
        expect(renderer!.root.findAll(node => node.props.accessibilityLabel?.startsWith("시작 날짜 "))[0]
            .props.accessibilityState.expanded).toBe(true);
        expect(StyleSheet.flatten(renderer!.root.findByProps({ testID: "schedule-add-title-field" }).props.style).borderColor).toBe("#e6e6ea");
    });

    test("제목 포커스·오류와 날짜 선택 상태를 시각적으로 구분한다", async () => {
        await renderModal({ presentation: "morph" });

        const titleInput = renderer!.root.findByProps({ accessibilityLabel: "일정 제목" });
        await act(async () => titleInput.props.onFocus());
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-add-title-field" }).props.style,
        )).toMatchObject({ borderColor: "#246BFE", borderBottomWidth: 1 });

        await act(async () => {
            titleInput.props.onBlur();
            await renderer!.root.findByProps({ testID: "schedule-add-save" }).props.onPress();
        });
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-add-title-field" }).props.style,
        )).toMatchObject({ borderColor: "#D70015", borderBottomWidth: 1 });

        await openTimeEditor();
        const startDateButton = renderer!.root.findAll(node => (
            typeof node.props.accessibilityLabel === "string"
            && node.props.accessibilityLabel.startsWith("시작 날짜 ")
        ))[0];
        expect(startDateButton.props.accessibilityState.expanded).toBe(false);
        const startTimeButton = renderer!.root.findAll(node => (
            typeof node.props.accessibilityLabel === "string"
            && node.props.accessibilityLabel.startsWith("시작 시간 ")
        ))[0];
        expect(startTimeButton.props.accessibilityState.expanded).toBe(false);
        await act(async () => startDateButton.props.onPress());
        expect(startDateButton.props.accessibilityState.expanded).toBe(true);
        expect(startTimeButton.props.accessibilityState.expanded).toBe(false);
        expect(renderer!.root.findByProps({ name: "calendar-outline" })).toBeDefined();

        await act(async () => titleInput.props.onChangeText("저녁 약속"));
        const enabledSaveButton = renderer!.root.findByProps({ testID: "schedule-add-save" });
        expect(StyleSheet.flatten(enabledSaveButton.props.style({ pressed: false })).backgroundColor)
            .toBe(actions.primary);
        expect(StyleSheet.flatten(enabledSaveButton.props.style({ pressed: true })).backgroundColor).toBe(actions.pressed);
    });

    test("모프 카드는 측정한 내용 높이에 맞춰 떠 있는 카드 크기를 정한다", async () => {
        await renderModal({ presentation: "morph" });

        await act(async () => {
            renderer!.root.findByProps({ testID: "schedule-add-scroll" })
                .props.onContentSizeChange(350, 430);
        });

        const motionStyle = StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-add-card-motion" }).props.style,
        );
        expect(motionStyle.position).toBe("absolute");
        expect(motionStyle.height).toBe(430);
        expect(motionStyle).toMatchObject({
            shadowOpacity: 0.16,
            shadowRadius: 22,
            shadowOffset: { width: 0, height: 10 },
            elevation: 16,
        });

        await act(async () => {
            renderer!.root.findByProps({ testID: "schedule-add-scroll" })
                .props.onContentSizeChange(350, 10_000);
        });
        const clampedMotionStyle = StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-add-card-motion" }).props.style,
        );
        expect(clampedMotionStyle.height).toBe(Dimensions.get("window").height - 28);
    });

    test.each([null, 21])("직접 입력에서 캘린더를 바꾸면 저장할 카테고리도 바뀐다 (초기값 %s)", async initialCalendarId => {
        const onSubmit = jest.fn();
        const team = { id: 21, title: "팀 일정", color: "#2463DB", myRole: "EDITOR", status: "ACTIVE",
            ownerMemberId: 7, memberCount: 2, routeReminderEnabled: false, defaultContentMode: "SCHEDULE_ONLY" } as const;
        const meeting = { ...category, calendarId: 21 };
        const rehearsal = { ...meeting, id: "rehearsal", title: "리허설" };
        const viewer = { ...team, id: 22, title: "읽기 전용", myRole: "VIEWER" } as const;
        const empty = { ...team, id: 23, title: "새 팀", myRole: "CO_OWNER" } as const;
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <ScheduleAddModal visible onClose={jest.fn()} onSubmit={onSubmit}
                        calendars={[team, viewer, empty]} initialCalendarId={initialCalendarId}
                        categories={[personalCategory, meeting, rehearsal]} defaultDay="2027-01-01" />
                </ThemeProvider>,
            );
        });
        const field = (accessibilityLabel: string) => renderer!.root.findByProps({ accessibilityLabel });
        const press = async (label: string) => { await act(async () => { await field(label).props.onPress(); }); };
        expect(field("저장할 캘린더").props.accessibilityValue.text).toBe(initialCalendarId ? "팀 일정" : "개인 일정");
        await act(async () => field("일정 제목").props.onChangeText("모임"));
        await press("저장할 캘린더");
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "읽기 전용 캘린더 선택" })).toHaveLength(0);
        await press("새 팀 캘린더 선택");
        expect(field("일정 저장").props.disabled).toBe(true);
        await press("저장할 캘린더");
        await press(initialCalendarId ? "개인 일정 캘린더 선택" : "팀 일정 캘린더 선택");
        if (!initialCalendarId) {
            await press("카테고리 선택, 현재 업무");
            expect(renderer!.root.findAllByProps({ accessibilityLabel: "개인 카테고리" })).toHaveLength(0);
            await press("리허설 카테고리");
        }
        await press("일정 저장");
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
            title: "모임", calendarId: initialCalendarId ? null : 21,
            category: initialCalendarId ? personalCategory : rehearsal,
        }));
    });

    test("종료 시각과 메모를 필요할 때만 펼치고 저장값은 그대로 전달한다", async () => {
        const { onSubmit } = await renderModal();

        await openTimeEditor();
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "일시 상세 설정" }).props.onPress());
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "종료 시각 설정" })
                .props.onValueChange(true);
            renderer!.root.findByProps({ accessibilityLabel: "메모 추가" }).props.onPress();
        });

        expect(renderer!.root.findAll(node => (
            typeof node.props.accessibilityLabel === "string"
            && node.props.accessibilityLabel.startsWith("종료 날짜 ")
        )).length).toBeGreaterThan(0);
        expect(renderer!.root.findAll(node => (
            typeof node.props.accessibilityLabel === "string"
            && node.props.accessibilityLabel.startsWith("종료 시간 ")
        )).length).toBeGreaterThan(0);

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.onChangeText("저녁 약속");
            renderer!.root.findByProps({ accessibilityLabel: "일정 메모" }).props.onChangeText("창가 자리");
        });
        await act(async () => {
            await renderer!.root.findByProps({ accessibilityLabel: "일정 저장" }).props.onPress();
        });

        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ notes: "창가 자리" }));
    });

    test("깨끗한 폼의 닫기 버튼은 확인 없이 닫는다", async () => {
        const { onClose } = await renderModal();

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "새 일정 닫기" }).props.onPress();
        });

        expect(alertSpy).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test("읽기 전용 공유 카테고리는 새 일정 저장 선택지에서 제외한다", async () => {
        const viewerCategory = {
            ...category,
            id: "shared-viewer",
            shared: true,
            sharePermission: "VIEWER" as const,
        };
        const { onSubmit } = await renderModal({ categories: [viewerCategory] });

        const categoryButton = renderer!.root.findByProps({
            accessibilityLabel: "카테고리 선택, 현재 없음",
        });
        expect(categoryButton.props.accessibilityState.disabled).toBe(true);

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.onChangeText("회의");
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "일정 저장" }).props.disabled).toBe(true);
        expect(onSubmit).not.toHaveBeenCalled();
    });

    test("작성한 폼은 작성을 취소하기 전에 확인을 거친다", async () => {
        const { onClose } = await renderModal();
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.onChangeText("저녁 약속");
            renderer!.root.findByProps({ accessibilityLabel: "새 일정 닫기" }).props.onPress();
        });

        expect(onClose).not.toHaveBeenCalled();
        expect(alertSpy).toHaveBeenCalledWith(
            "작성 중인 일정을 닫을까요?",
            expect.any(String),
            expect.any(Array),
            expect.any(Object),
        );

        const buttons = alertSpy.mock.calls[0][2] as Array<{
            text: string;
            onPress?: () => void;
        }>;
        await act(async () => buttons.find(button => button.text === "작성 취소")?.onPress?.());
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test("배경을 눌러 닫을 때도 작성한 초안을 보호한다", async () => {
        const { onClose } = await renderModal();
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.onChangeText("저녁 약속");
            renderer!.root
                .findAll(node => node.props.accessible === false && typeof node.props.onPress === "function")[0]
                .props.onPress();
        });

        expect(alertSpy).toHaveBeenCalledTimes(1);
        expect(onClose).not.toHaveBeenCalled();
    });

    test("시트를 아래로 끌어 닫을 때도 원위치한 뒤 초안을 보호한다", async () => {
        let panConfig: Parameters<typeof PanResponder.create>[0] | undefined;
        const createPanResponder = PanResponder.create.bind(PanResponder);
        jest.spyOn(PanResponder, "create").mockImplementation(config => {
            panConfig = config;
            return createPanResponder(config);
        });
        const { onClose } = await renderModal();
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.onChangeText("저녁 약속");
            renderer!.root.findByProps({ testID: "schedule-add-drag-handle" });
            panConfig?.onPanResponderRelease?.(undefined as never, { dy: 180, dx: 0, vy: 1 } as never);
        });

        expect(alertSpy).toHaveBeenCalledTimes(1);
        expect(onClose).not.toHaveBeenCalled();
        expect(springSpy).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 0 }));
    });

    test("저장 성공은 dirty 확인을 다시 띄우지 않고 닫는다", async () => {
        const { onClose, onSubmit } = await renderModal();
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.onChangeText("저녁 약속");
        });
        await act(async () => {
            await renderer!.root.findByProps({ accessibilityLabel: "일정 저장" }).props.onPress();
        });

        expect(onSubmit).toHaveBeenCalledTimes(1);
        expect(onSubmit).toHaveBeenCalledWith(
            expect.objectContaining({
                notificationEnabled: false,
                alertMode: "STANDARD",
            }),
        );
        expect(alertSpy).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test.each([true, false])("장소 설정에서 돌아온 뒤 알림을 켜고 저장한다 (알림 전용 입력 %s)", async alarmOnly => {
        const alarm = { departureAlarmOnly: true, departureCheckMode: "once", arrivalLeadMinutes: 10 };
        const onClose = jest.fn();
        const onSubmit = jest.fn().mockResolvedValue(undefined);
        const tree = () => (
            <ThemeProvider>
                <ScheduleAddModal
                    visible
                    onClose={onClose}
                    onSubmit={onSubmit}
                    categories={[category]}
                    defaultDay="2026-07-17"
                />
            </ThemeProvider>
        );

        await act(async () => {
            renderer = TestRenderer.create(tree());
            await Promise.resolve();
        });
        await openTimeEditor();
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.onChangeText("경로 회의");
            renderer!.root.findByProps({ accessibilityLabel: "시작 날짜 2026. 7. 17." }).props.onPress();
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "시작 날짜 2026. 7. 17." })
            .props.accessibilityState.expanded).toBe(true);
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "출발지와 도착지 추가" }).props.onPress();
            await Promise.resolve();
        });

        const sessionId = mockRouterPush.mock.calls[0]?.[0]?.params?.sessionId as string;
        expect(sessionId).toBeTruthy();

        mockPathname = "/schedule/route-select";
        await act(async () => {
            renderer!.update(tree());
            await Promise.resolve();
        });
        setRoutePlannerResult(sessionId, {
            origin: { name: "집", lat: 37.5, lng: 126.9 },
            destination: { name: "회사", lat: 37.49, lng: 127.02 },
            travelMode: "TRANSIT",
            travelMinutes: alarmOnly ? undefined : 35,
            departureAt: alarmOnly ? undefined : "2026-07-17T00:25:00.000Z",
            route: alarmOnly ? alarm : {
                id: "updated-route",
                mode: "TRANSIT",
                source: "api",
                pathCoords: [
                    { lat: 37.5, lng: 126.9 },
                    { lat: 37.49, lng: 127.02 },
                ],
            },
        });

        mockPathname = "/schedule";
        await act(async () => {
            renderer!.update(tree());
            await Promise.resolve();
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "시작 날짜 2026. 7. 17." })
            .props.accessibilityState.expanded).toBe(true);
        expect(renderer!.root.findAllByProps({ children: "일정을 저장하면 새 이동 정보가 반영돼요." })).toHaveLength(0);
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "출발 알림 사용" }).props.onValueChange(true);
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "출발 알람 선택" }).props.onPress();
            await Promise.resolve();
        });
        await act(async () => {
            await renderer!.root.findByProps({ accessibilityLabel: "일정 저장" }).props.onPress();
        });

        expect(onSubmit).toHaveBeenCalledWith(
            expect.objectContaining({
                origin: { name: "집", lat: 37.5, lng: 126.9 },
                destination: { name: "회사", lat: 37.49, lng: 127.02 },
                travelMode: "TRANSIT",
                travelMinutes: alarmOnly ? undefined : 35,
                departAt: alarmOnly ? undefined : "2026-07-17T00:25:00.000Z",
                notificationEnabled: true,
                alertMode: "ALARM",
                route: alarmOnly ? alarm : expect.objectContaining({
                    id: "updated-route",
                    mode: "TRANSIT",
                    source: "api",
                    pathCoords: [
                        { lat: 37.5, lng: 126.9 },
                        { lat: 37.49, lng: 127.02 },
                    ],
                }),
            }),
        );
    });

    test("저장 버튼을 빠르게 연속으로 눌러도 일정 생성 요청은 한 번만 보낸다", async () => {
        let resolveSubmit!: () => void;
        const onSubmit = jest.fn(
            () =>
                new Promise<void>(resolve => {
                    resolveSubmit = resolve;
                }),
        );
        await renderModal({ onSubmit });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.onChangeText("저녁 약속");
        });

        const saveButton = renderer!.root.findByProps({
            accessibilityLabel: "일정 저장",
        });
        await act(async () => {
            saveButton.props.onPress();
            saveButton.props.onPress();
            await Promise.resolve();
        });

        expect(onSubmit).toHaveBeenCalledTimes(1);
        await act(async () => {
            resolveSubmit();
            await Promise.resolve();
        });
    });

    test("Android 하드웨어 뒤로가기도 같은 dirty 확인을 사용한다", async () => {
        Object.defineProperty(Platform, "OS", { value: "android" });
        let hardwareBackHandler: (() => boolean) | undefined;
        jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
            hardwareBackHandler = () => handler() === true;
            return { remove: jest.fn() };
        });

        const { onClose } = await renderModal();
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.onChangeText("저녁 약속");
        });

        expect(hardwareBackHandler?.()).toBe(true);
        expect(alertSpy).toHaveBeenCalledTimes(1);
        expect(onClose).not.toHaveBeenCalled();
    });

    test.each([undefined, 40])("등록 화면에서 카테고리의 여유시간을 이 일정에만 적용할 값으로 바꾼다 (이동 분 %s)", async travelMinutes => {
        await saveCategoryArrivalLead(5, category.id, 150);
        const onSubmit = jest.fn().mockResolvedValue(undefined);
        const startAt = new Date(2027, 0, 1, 21).toISOString();
        try {
            await act(async () => {
                renderer = TestRenderer.create(<ThemeProvider><ScheduleAddModal visible
                    onClose={jest.fn()} onSubmit={onSubmit} categories={[{ ...category, calendarId: 21 }, { ...personalCategory, calendarId: 21 }]} defaultDay="2027-01-01"
                    initialValues={{ originSource: "TEXT", originRequired: false, parseSource: "RULE", aiAttempted: false,
                        needsReview: false, warnings: [], missingFields: [], title: "리허설", startAt, travelMode: "CAR", travelMinutes,
                        origin: { name: "집", lat: 37.5, lng: 127 }, destination: { name: "공연장", lat: 37.55, lng: 126.97 },
                        route: { departureAlarmOnly: true } }}
                /></ThemeProvider>);
            });
            const button = (accessibilityLabel: string) => renderer!.root.findByProps({ accessibilityLabel });
            const press = async (label: string) => act(async () => { button(label).props.onPress(); });
            await press("카테고리 선택, 현재 업무");
            await press("개인 카테고리");
            await openTimeEditor();
            const lead = () => button("도착 여유");
            expect(lead().findByProps({ children: "도착 여유" })).toBeTruthy();
            expect(lead().props.accessibilityValue.text).toBe("앱 기본값 10분");
            await press("카테고리 선택, 현재 개인");
            await press("업무 카테고리");
            expect(lead().props.accessibilityValue.text).toBe("카테고리 기본값 2시간 30분");
            expect(lead().props.accessibilityState.expanded).toBe(false);
            if (travelMinutes) expect(button("예상 출발 오후 5:50").props.onPress).toBeUndefined();
            else expect(renderer!.root.findAllByProps({ children: "예상 출발" })).toHaveLength(0);
            await press("도착 여유");
            expect(lead().props.accessibilityState.expanded).toBe(true);
            expect(renderer!.root.findAllByProps({ accessibilityLabel: "기본값으로 복원" })).toHaveLength(0);
            await press("5분 줄이기");
            expect(lead().props.accessibilityValue.text).toBe("이 일정만 2시간 25분");
            if (travelMinutes) expect(button("예상 출발 오후 5:55")).toBeTruthy();
            await press("기본값으로 복원");
            expect(lead().props.accessibilityValue.text).toBe("카테고리 기본값 2시간 30분");
            expect(lead().props.accessibilityState.expanded).toBe(false);
            if (travelMinutes) expect(button("예상 출발 오후 5:50")).toBeTruthy();
            await press("도착 여유");
            await press("5분 줄이기");
            await press("카테고리 선택, 현재 업무");
            await press("개인 카테고리");
            expect(lead().props.accessibilityValue.text).toBe("이 일정만 2시간 25분");
            expect(button("시작 시간 오후 9:00").props.accessibilityState.expanded).toBe(false);
            await act(async () => button("일정 저장").props.onPress());
            expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
                startAt, route: expect.objectContaining({ arrivalLeadMinutes: 145 }),
            }));
            expect(await readCategoryArrivalLead(5, category.id)).toBe(150);
        } finally {
            await act(async () => { await saveCategoryArrivalLead(5, category.id, null); });
        }
    });

    test("여러 날짜에 걸친 일정에서는 여유시간을 조절하고 종일로 바꾸면 조절 버튼을 숨긴다", async () => {
        await act(async () => {
            renderer = TestRenderer.create(<ThemeProvider><ScheduleAddModal visible
                onClose={jest.fn()} onSubmit={jest.fn()} categories={[category]} defaultDay="2027-01-01"
                initialValues={{ originSource: "TEXT", originRequired: false, parseSource: "RULE", aiAttempted: false,
                    needsReview: false, warnings: [], missingFields: [], title: "공연",
                    startAt: new Date(2027, 0, 1, 21).toISOString(), endAt: new Date(2027, 0, 2, 1).toISOString(),
                    hasExplicitEndTime: true, travelMode: "CAR", travelMinutes: 40,
                    origin: { name: "집", lat: 37.5, lng: 127 }, destination: { name: "공연장", lat: 37.55, lng: 126.97 },
                    route: { departureAlarmOnly: true, arrivalLeadMinutes: 150 } }}
            /></ThemeProvider>);
        });
        const button = (accessibilityLabel: string) => renderer!.root.findByProps({ accessibilityLabel });
        expect(button("종료 날짜 2027. 1. 2.")).toBeTruthy();
        await act(async () => button("일정 시간 접기").props.onPress());
        expect(button("일정 시간 편집").props.accessibilityValue.text).toContain("1월 2일");
        await openTimeEditor();
        expect(button("종료 날짜 2027. 1. 2.")).toBeTruthy();
        await act(async () => button("도착 여유").props.onPress());
        await act(async () => button("5분 늘리기").props.onPress());
        expect(button("도착 여유").props.accessibilityValue.text).toBe("이 일정만 2시간 35분");
        expect(button("예상 출발 오후 5:45")).toBeTruthy();
        await act(async () => button("종일 일정").props.onValueChange(true));
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "도착 여유" })).toHaveLength(0);
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "5분 늘리기" })).toHaveLength(0);
    });

    test("직접 입력은 전날 도착이어도 실제 일정 날짜의 시작을 편집한다", async () => {
        const onSubmit = jest.fn().mockResolvedValue(undefined);
        const startAt = new Date(2027, 0, 1, 1);
        const endAt = new Date(2027, 0, 1, 2);
        await act(async () => {
            renderer = TestRenderer.create(<ThemeProvider><ScheduleAddModal visible
                onClose={jest.fn()} onSubmit={onSubmit} categories={[category]} defaultDay="2027-01-01"
                initialValues={{ originSource: "TEXT", originRequired: false, parseSource: "RULE", aiAttempted: false,
                    needsReview: false, warnings: [], missingFields: [], title: "공연", startAt: startAt.toISOString(),
                    endAt: endAt.toISOString(), hasExplicitEndTime: true, travelMode: "CAR", travelMinutes: 20,
                    origin: { name: "집", lat: 37.5, lng: 127 }, destination: { name: "공연장", lat: 37.55, lng: 126.97 },
                    route: { departureAlarmOnly: true, arrivalLeadMinutes: 150 } }}
            /></ThemeProvider>);
        });
        const button = (accessibilityLabel: string) => renderer!.root.findByProps({ accessibilityLabel });
        expect(button("일정 시간 편집").props.accessibilityValue.text).toContain("전날 오후 10:10");
        await openTimeEditor();
        expect(button("시작 날짜 2027. 1. 1.")).toBeDefined();
        expect(button("예상 출발 전날 오후 10:10")).toBeTruthy();
        expect(button("시작 시간 오전 1:00").props.accessibilityValue.text).toBe("전날 오후 10:30 도착 목표");
        await act(async () => button("시작 시간 오전 1:00").props.onPress());
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "5분 줄이기" })).toHaveLength(0);
        const picker = renderer!.root.findByProps({ mode: "time" });
        expect(picker.props.value).toEqual(startAt);
        await act(async () => picker.props.onChange({ type: "set" }, new Date(2027, 0, 1, 3)));
        expect(button("시작 날짜 2027. 1. 1.")).toBeDefined();
        expect(button("종료 시간 오전 4:00")).toBeTruthy();
        expect(button("예상 출발 오전 12:10")).toBeTruthy();
        expect(button("시작 시간 오전 3:00").props.accessibilityValue.text).toBe("오전 12:30 도착 목표");
        await act(async () => button("도착 여유").props.onPress());
        expect(button("시작 시간 오전 3:00").props.accessibilityState.expanded).toBe(false);
        expect(button("도착 여유").props.accessibilityState.expanded).toBe(true);
        expect(button("5분 줄이기")).toBeTruthy();
        await act(async () => button("시작 시간 오전 3:00").props.onPress());
        expect(button("도착 여유").props.accessibilityState.expanded).toBe(false);
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "5분 줄이기" })).toHaveLength(0);
        await act(async () => button("일정 저장").props.onPress());
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
            startAt: new Date(2027, 0, 1, 3).toISOString(), endAt: new Date(2027, 0, 1, 4).toISOString(),
            route: expect.objectContaining({ arrivalLeadMinutes: 150 }),
        }));
    });

    test("경로 연결 전 승차권 일정의 수정은 확인된 표와 이름을 보존한다", async () => {
        const importedTicket = { version: 1, id: "ticket:12345678-1234-1234-1234-123456789012", kind: "TRAIN", source: "IOS_SHARE_IMAGE", verification: "USER_CONFIRMED", bookingStatus: "UNVERIFIED", departureName: "수서", arrivalName: "공주", departureAt: "2026-10-13T12:20:00+09:00", arrivalAt: "2026-10-13T13:12:00+09:00", trainNumber: "615", grade: "SRT", confirmedAt: "2026-10-12T00:00:00Z" };
        const route = { schemaVersion: 3, importedTicket };
        const onSubmit = jest.fn().mockResolvedValue(undefined);
        await act(async () => {
            renderer = TestRenderer.create(<ThemeProvider><ScheduleAddModal visible
                onClose={jest.fn()} onSubmit={onSubmit} categories={[category]} defaultDay="2026-10-13"
                initialValues={{ originSource: "TEXT", originRequired: false, parseSource: "RULE", aiAttempted: false, needsReview: false, warnings: [], missingFields: [], title: "기차 수서 → 공주", startAt: importedTicket.arrivalAt, endAt: importedTicket.arrivalAt,
                    hasExplicitEndTime: false, origin: { name: "수서" }, destination: { name: "공주" }, travelMode: "TRANSIT", route }}
            /></ThemeProvider>);
            await Promise.resolve();
        });
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.onChangeText("기차 도착 후 약속"));
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "일정 저장" }).props.onPress());
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ title: "기차 도착 후 약속", route,
            travelMode: "TRANSIT", origin: { name: "수서" }, destination: { name: "공주" }, routeSetupRequired: true,
            notificationEnabled: false, departAt: undefined, travelMinutes: undefined }));
    });

    test("오래 켜 둔 앱에서도 폼을 여는 현재 시각을 기본 시작 시각으로 사용한다", async () => {
        jest.useFakeTimers();
        jest.setSystemTime(new Date(2026, 6, 17, 9, 0));
        const onClose = jest.fn();
        const onSubmit = jest.fn().mockResolvedValue(undefined);
        const tree = (visible: boolean) => (
            <ThemeProvider>
                <ScheduleAddModal
                    visible={visible}
                    onClose={onClose}
                    onSubmit={onSubmit}
                    categories={[category]}
                    defaultDay="2026-07-17"
                />
            </ThemeProvider>
        );

        await act(async () => {
            renderer = TestRenderer.create(tree(false));
            await Promise.resolve();
        });
        jest.setSystemTime(new Date(2026, 6, 17, 17, 15));
        await act(async () => {
            renderer!.update(tree(true));
            await Promise.resolve();
        });

        await openTimeEditor();
        expect(renderer!.root.findByProps({ accessibilityLabel: "시작 시간 오후 5:45" })).toBeDefined();
        jest.useRealTimers();
    });
});
