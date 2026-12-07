import type { ScheduleDepartureStatus } from "../src/api/schedule";
import ScheduleTravelTimes from "../src/modules/schedule/components/form/ScheduleTravelTimes";
import React from "react";
import { getScheduleRouteCardScrollOffset } from "../src/modules/schedule/components/form/scheduleRouteCardPosition";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { Alert, Animated, Keyboard, StyleSheet, Switch, Text } from "react-native";

import ScheduleEditScreen, {
    SCHEDULE_EDIT_DARK_PAGE_BACKGROUND,
} from "../src/modules/schedule/screens/ScheduleEditScreen";
import {
    getRoutePlannerInitial,
    setRoutePlannerResult,
} from "../src/modules/schedule/routePlannerSession";
import type { ScheduleItem, ScheduleTravelPlan } from "../src/modules/schedule/types";
import { scheduleFormCategoryManagerRoute } from "../src/modules/schedule/components/form/useCategoryManagementReturn";

const mockCategory = { id: "work", title: "업무", color: "#FF3B30" };
const mockOriginalRoute = {
    id: "transit-old",
    mode: "TRANSIT" as const,
    minutes: 36,
    pathCoords: [
        { lat: 37.5, lng: 126.9 },
        { lat: 37.51, lng: 127.02 },
    ],
    routeInfo: {
        id: "transit-old-info",
        originName: "집",
        destinationName: "회사",
        totalDurationMinutes: 36,
        departureTime: "2026-07-20T10:24:00.000Z",
        arrivalTime: "2026-07-20T11:00:00.000Z",
        timeBasis: "estimated" as const,
        steps: [],
    },
};
const mockItem: ScheduleItem = {
    id: "1",
    title: "경로 수정 회의",
    startAt: "2026-07-20T11:00:00.000Z",
    endAt: "2026-07-20T12:00:00.000Z",
    hasEndTime: true,
    allDay: false,
    category: mockCategory,
    origin: { name: "집", lat: 37.5, lng: 126.9 },
    destination: { name: "회사", lat: 37.51, lng: 127.02 },
    travelMode: "TRANSIT" as const,
    travelMinutes: 36,
    departAt: "2026-07-20T10:24:00.000Z",
    route: mockOriginalRoute,
    notificationEnabled: false,
    alertMode: "ALARM" as const,
};
const mockState = {
    selectedDay: "2026-07-20",
    categories: [mockCategory],
    itemsById: { "1": mockItem } as Record<string, ScheduleItem>,
    loading: false,
    error: null,
};

let mockThemeMode: "light" | "dark" = "light";
let mockFontScale = 1;
let mockPathname = "/schedule/1";
let mockRouteParams: { id: string; preview?: string } = { id: "1" };
const mockRouterPush = jest.fn();
const mockRouterSetParams = jest.fn();
const mockRouterReplace = jest.fn();
const mockDispatch = jest.fn();
const mockGetSchedule = jest.fn();
const mockUpdateSchedule = jest.fn();
const mockDeleteSchedule = jest.fn();
const mockUpsertMyScheduleTravelPlan = jest.fn();
const mockRecoverDepartureAlarmsAfterMutation = jest.fn();
const mockGetAuthMember = jest.fn();
const mockGetScheduleCalendars = jest.fn();

jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
    default: () => ({ width: 402, height: 874, scale: 3, fontScale: mockFontScale }),
}));
jest.mock("expo-router", () => ({
    useLocalSearchParams: () => mockRouteParams,
    usePathname: () => mockPathname,
    useRouter: () => ({
        push: mockRouterPush,
        replace: mockRouterReplace,
        setParams: mockRouterSetParams,
    }),
}));
jest.mock("@react-navigation/native", () => ({
    useNavigation: () => ({ dispatch: jest.fn() }),
    usePreventRemove: jest.fn(),
}));
jest.mock("react-native-safe-area-context", () => ({
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock("@react-native-community/datetimepicker", () => "DateTimePicker");
jest.mock("react-native-calendars", () => ({ Calendar: "Calendar" }));
jest.mock("../src/api/scheduleCalendars", () => ({
    getScheduleCalendars: (...args: unknown[]) => mockGetScheduleCalendars(...args),
}));
jest.mock("../src/modules/schedule/store", () => ({
    useScheduleStore: () => ({
        state: mockState,
        dispatch: mockDispatch,
    }),
}));
jest.mock("../src/modules/theme/ThemeContext", () => ({
    useTheme: () => {
        const dark = mockThemeMode === "dark";
        return {
            mode: mockThemeMode,
            colors: {
                background: dark ? "#000000" : "#FFFFFF",
                surface: dark ? "#1C1C1E" : "#FFFFFF",
                surface2: dark ? "#2C2C2E" : "#F7F7F8",
                border: dark ? "#2C2C2E" : "#E6E6EA",
                textPrimary: dark ? "#FFFFFF" : "#000000",
                textSecondary: dark ? "#8E8E93" : "#6E6E73",
                textDisabled: dark ? "#3A3A3C" : "#C7C7CC",
                inputPlaceholder: dark ? "rgba(235,235,245,0.34)" : "#AEAEB2",
                selectedDayBg: dark ? "#FFFFFF" : "#000000",
                selectedDayText: dark ? "#000000" : "#FFFFFF",
                todayBorderColor: dark ? "#FFFFFF" : "#000000",
                arrowColor: dark ? "#FFFFFF" : "#000000",
                monthTextColor: dark ? "#FFFFFF" : "#000000",
            },
        };
    },
}));
jest.mock("../src/api/schedule", () => ({
    getSchedule: (...args: unknown[]) => mockGetSchedule(...args),
    updateSchedule: (...args: unknown[]) => mockUpdateSchedule(...args),
    deleteSchedule: (...args: unknown[]) => mockDeleteSchedule(...args),
}));
jest.mock("../src/api/api", () => ({
    __esModule: true,
    default: { post: jest.fn().mockResolvedValue({ data: { success: true, data: { preview: null } } }) },
}));
jest.mock("../src/modules/auth/authStorage", () => ({
    getAuthMember: () => mockGetAuthMember(),
}));
jest.mock("../src/api/scheduleTravelPlans", () => ({
    upsertMyScheduleTravelPlan: (...args: unknown[]) =>
        mockUpsertMyScheduleTravelPlan(...args),
}));
jest.mock("../src/modules/notification/departureAlarmMutationRecovery", () => ({
    recoverDepartureAlarmsAfterMutation: () =>
        mockRecoverDepartureAlarmsAfterMutation(),
}));
jest.mock("../src/api/scheduleCategories", () => ({
    getScheduleCategoriesFromApi: jest.fn().mockResolvedValue([mockCategory]),
}));
jest.mock("../src/api/subscription", () => ({
    FREE_SUBSCRIPTION_POLICY: {


    },
    getMySubscriptionPolicy: jest.fn().mockResolvedValue({


    }),
}));
jest.mock("../src/modules/schedule/components/form/CategorySelectBox", () => {
    const mockReact = require("react");
    const { Pressable: MockPressable, View: MockView } = require("react-native");
    return ({
        expanded,
        hideTrigger,
        onChange,
        onExpandedChange,
    }: {
        expanded?: boolean;
        hideTrigger?: boolean;
        onChange: (categoryId: string) => void;
        onExpandedChange?: (expanded: boolean) => void;
    }) => mockReact.createElement(
        MockView,
        { testID: "mock-category-options", expanded, hideTrigger },
        expanded
            ? mockReact.createElement(MockPressable, {
                accessibilityLabel: "업무 카테고리 항목",
                onPress: () => {
                    onChange("work");
                    onExpandedChange?.(false);
                },
            })
            : null,
    );
});
jest.mock("../src/modules/schedule/components/form/LocationInputRow", () => {
    const mockReact = require("react");
    const { Pressable: MockPressable } = require("react-native");
    return ({ onPress, footer, variant }: { onPress: () => void; footer?: React.ReactNode; variant?: string }) => mockReact.createElement(MockPressable, {
        accessibilityLabel: "이동 경로 수정",
        testID: "mock-location-input",
        variant,
        onPress,
    }, footer);
});
jest.mock("../src/modules/schedule/components/form/NotificationSettingsCard", () => {
    const mockReact = require("react");
    const { Pressable: MockPressable } = require("react-native");
    return ({
        variant,
        onEnabledChange,
        onAlertModeChange,
    }: {
        variant?: "card" | "flat";
        onEnabledChange: (enabled: boolean) => void;
        onAlertModeChange: (mode: "ALARM") => void;
    }) => mockReact.createElement(MockPressable, {
        testID: "mock-notification-settings",
        variant,
        accessibilityLabel: "강력한 알람 설정 테스트",
        onPress: () => {
            onEnabledChange(true);
            onAlertModeChange("ALARM");
        },
    });
});
jest.mock("../src/modules/schedule/components/form/CategoryLoadErrorBanner", () => {
    const mockReact = require("react");
    const { View: MockView } = require("react-native");
    return () => mockReact.createElement(MockView);
});
jest.mock("../src/modules/schedule/components/calendar/CalendarGlassSurface", () => {
    const mockReact = require("react");
    const { View: MockView } = require("react-native");
    return ({ children }: { children?: React.ReactNode }) => mockReact.createElement(MockView, null, children);
});
jest.mock("../src/ui/BrandedLoader", () => {
    const mockReact = require("react");
    const { View: MockView } = require("react-native");
    return { BrandedLoadingState: () => mockReact.createElement(MockView) };
});

describe("route card position after applying a route", () => {
    test.each([
        [116, 100, 360, 130, 120, 116],
        [116, 100, 360, 92, 120, 100],
        [116, 100, 360, 384, 120, 168],
        [116, 100, 150, 180, 200, 188],
        [116, 100, 0, 180, 200, 116],
    ])("restores scroll from %s in viewport %s/%s with card %s/%s to %s", (offset, top, height, cardTop, cardHeight, expected) => {
        expect(getScheduleRouteCardScrollOffset(offset, top, height, cardTop, cardHeight)).toBe(expected);
    });
});

describe("ScheduleEditScreen route return", () => {
    let renderer: ReactTestRenderer | undefined;

    beforeAll(() => {
        (
            globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
        ).IS_REACT_ACT_ENVIRONMENT = true;
    });

    beforeEach(() => {
        mockThemeMode = "light";
        mockFontScale = 1;
        mockPathname = "/schedule/1";
        mockRouteParams = { id: "1" };
        mockState.itemsById["1"] = mockItem;
        mockRouterPush.mockReset();
        mockRouterSetParams.mockReset();
        mockRouterReplace.mockReset();
        mockDispatch.mockReset();
        mockGetSchedule.mockReset();
        mockUpdateSchedule.mockReset();
        mockDeleteSchedule.mockReset();
        mockUpsertMyScheduleTravelPlan.mockReset();
        mockRecoverDepartureAlarmsAfterMutation.mockReset();
        mockRecoverDepartureAlarmsAfterMutation.mockResolvedValue(undefined);
        mockGetAuthMember.mockReset();
        mockGetAuthMember.mockResolvedValue({ id: 1 });
        mockGetScheduleCalendars.mockReset();
        mockGetScheduleCalendars.mockResolvedValue([]);
        jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    });

    afterEach(async () => {
        await act(async () => renderer?.unmount());
        renderer = undefined;
        jest.restoreAllMocks();
    });

    test("카테고리 관리는 작성 폼으로 돌아갈 캘린더 범위를 전달한다", () => {
        expect(scheduleFormCategoryManagerRoute(null)).toEqual({
            pathname: "/schedule/categories",
            params: { returnTo: "schedule-form" },
        });
        expect(scheduleFormCategoryManagerRoute(27, "함께 일정")).toEqual({
            pathname: "/schedule/categories",
            params: { returnTo: "schedule-form", calendarId: "27", calendarTitle: "함께 일정" },
        });
    });

    test("개발용 시뮬레이터 미리보기에서는 서버 상세 재조회를 건너뛴다", async () => {
        mockRouteParams = { id: "1", preview: "1" };

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
        });

        expect(mockGetSchedule).not.toHaveBeenCalled();
        expect(renderer!.root.findByProps({ testID: "schedule-edit-page" })).toBeTruthy();
    });

    test("다크 모드는 순수 검정 대신 한 단계 밝은 페이지 배경을 사용한다", async () => {
        mockThemeMode = "dark";
        mockRouteParams = { id: "1", preview: "1" };

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
        });

        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-edit-root" }).props.style,
        ).backgroundColor).toBe(SCHEDULE_EDIT_DARK_PAGE_BACKGROUND);
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-edit-header" }).props.style,
        ).backgroundColor).toBe(SCHEDULE_EDIT_DARK_PAGE_BACKGROUND);
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-edit-title-field" }).props.style,
        ).backgroundColor).toBe("#2C2C2E");
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-edit-datetime-card" }).props.style,
        ).backgroundColor).toBe("#2C2C2E");
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "일시 상세 설정" }).props.onPress());
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-edit-datetime-card" }).props.style,
        ).backgroundColor).toBe("#1C1C1E");
        expect(renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.placeholderTextColor)
            .toBe("rgba(235,235,245,0.50)");
    });

    test("전체 페이지에서 일시를 한 그룹으로 묶고 알림 설정을 flat 변형으로 보여준다", async () => {
        mockGetSchedule.mockResolvedValue(mockItem);

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });

        const navigation = renderer!.root.findByProps({ testID: "schedule-edit-navigation" });
        expect(navigation.findByProps({ accessibilityLabel: "일정 수정 저장" })).toBeTruthy();
        expect(StyleSheet.flatten(
            navigation.findByProps({ children: "일정 수정" }).props.style,
        )).toMatchObject({
            fontSize: 18,
            lineHeight: 24,
            fontWeight: "700",
        });
        expect(navigation.findAllByProps({ accessibilityLabel: "일정 삭제" })).toHaveLength(0);
        expect(renderer!.root.findAllByProps({ children: "일정 정보" })).toHaveLength(0);
        expect(renderer!.root.findAllByProps({ children: "시간 없이 날짜로만 일정을 표시해요." })).toHaveLength(0);
        expect(renderer!.root.findByProps({ testID: "schedule-edit-datetime-card" })).toBeTruthy();
        const formSections = renderer!.root.findAll(node =>
            node.props.testID === "mock-location-input" || node.props.testID === "schedule-edit-datetime-card",
        ).map(node => node.props.testID);
        expect(formSections).toContain("mock-location-input");
        expect(formSections.indexOf("schedule-edit-datetime-card"))
            .toBeLessThan(formSections.indexOf("mock-location-input"));
        expect(renderer!.root.findByProps({ testID: "mock-location-input" }).props.variant).toBe("edit");
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "종일 일정" })).toHaveLength(0);
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "일시 상세 설정" }).props.onPress());
        for (const row of ["start", "end"]) {
            const dateTimeRow = renderer!.root.findByProps({ testID: `schedule-edit-${row}-row` });
            const fields = dateTimeRow.findAll(node =>
                typeof node.props.style === "function"
                && /^(시작|종료) (날짜|시간) /.test(node.props.accessibilityLabel ?? ""),
            );
            expect(fields).toHaveLength(2);
            expect(fields[0].parent).toBe(fields[1].parent);
            expect(StyleSheet.flatten(fields[0].parent?.props.style)).toMatchObject({
                flexDirection: "row", borderRadius: 10, backgroundColor: "#F7F7F8",
            });
            for (const field of fields) {
                expect(StyleSheet.flatten(field.props.style({ pressed: false }))).toMatchObject({
                    minHeight: 44,
                    borderRadius: 10,
                    backgroundColor: "#F7F7F8",
                });
            }
            expect(dateTimeRow.findAllByProps({ name: "calendar-outline" })).toHaveLength(0);
            expect(dateTimeRow.findAllByProps({ name: "time-outline" })).toHaveLength(0);
            const dateValue = dateTimeRow.findAllByType(Text).find(({ props }) =>
                typeof props.children === "string" && /^\d{4}\./.test(props.children),
            );
            if (row === "start") {
                expect(StyleSheet.flatten(dateValue?.props.style)).toMatchObject({
                    color: "#000000", fontSize: 15, fontVariant: ["tabular-nums"],
                });
            } else {
                const sameDay = dateTimeRow.findByProps({ children: "같은 날" });
                expect(StyleSheet.flatten(sameDay.props.style).color).toBe("#000000");
            }
        }
        const calendar = renderer!.root.findByProps({ accessibilityLabel: "저장할 캘린더" });
        expect(calendar.props.accessibilityState.expanded).toBe(false);
        expect(renderer!.root.findByProps({ accessibilityLabel: "공유 캘린더 관리" })).toBeTruthy();
        await act(async () => calendar.props.onPress());
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "개인 일정 캘린더 선택" }).props.onPress());
        expect(calendar.props.accessibilityState.expanded).toBe(false);
        const endToggle = renderer!.root.findByProps({ testID: "schedule-edit-end-toggle-row" });
        expect(endToggle.findByProps({ accessibilityLabel: "종료 시간" })).toBeTruthy();
        expect(renderer!.root.findByProps({ testID: "schedule-edit-end-row" })
            .findAllByProps({ accessibilityLabel: "종료 시간" })).toHaveLength(0);
        expect(renderer!.root.findByProps({ testID: "schedule-edit-delete-action" })).toBeTruthy();
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-edit-page" }).props.style,
        )).toMatchObject({
            width: "100%",
            maxWidth: 560,
            alignSelf: "center",
            paddingTop: 6,
        });
        expect(renderer!.root.findByProps({
            testID: "mock-notification-settings",
        }).props.variant).toBe("flat");
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.style,
        )).toMatchObject({
            fontSize: 19,
            lineHeight: 25,
            fontWeight: "700",
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.placeholderTextColor)
            .toBe("rgba(60,60,67,0.56)");
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-edit-start-row" }).props.style,
        )).toMatchObject({ minHeight: 52 });
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ accessibilityLabel: "일정 메모" }).props.style,
        )).toMatchObject({
            minHeight: 76,
            fontSize: 15,
            lineHeight: 21,
            fontWeight: "400",
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "일정 메모" }).props.placeholderTextColor)
            .toBe("rgba(60,60,67,0.56)");
        renderer!.root.findAllByType(Switch).forEach((toggle) => {
            expect(StyleSheet.flatten(toggle.props.style)).toMatchObject({
                transform: [{ scale: 0.88 }],
            });
        });
        await act(async () => endToggle.findByProps({ accessibilityLabel: "종료 시간" }).props.onValueChange(false));
        expect(renderer!.root.findAllByProps({ testID: "schedule-edit-end-row" })).toHaveLength(0);
        await act(async () => endToggle.findByProps({ accessibilityLabel: "종료 시간" }).props.onValueChange(true));
        expect(renderer!.root.findByProps({ testID: "schedule-edit-end-row" })).toBeTruthy();
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "종일 일정" }).props.onValueChange(true));
        expect(renderer!.root.findAllByProps({ testID: "schedule-edit-end-toggle-row" })).toHaveLength(0);
        expect(renderer!.root.findByProps({ testID: "schedule-edit-end-row" }).findAll(node =>
            typeof node.props.accessibilityLabel === "string" && node.props.accessibilityLabel.startsWith("마지막 날 "),
        ).length).toBeGreaterThan(0);
    });

    test("제목과 메모는 포커스된 입력 필드만 흰 면과 강조 테두리로 구분한다", async () => {
        mockGetSchedule.mockResolvedValue(mockItem);

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });

        const titleInput = renderer!.root.findByProps({ accessibilityLabel: "일정 제목" });
        await act(async () => titleInput.props.onFocus());
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-edit-title-field" }).props.style,
        )).toMatchObject({
            borderWidth: 1,
            borderColor: "#2979FF",
            backgroundColor: "#FFFFFF",
        });

        await act(async () => titleInput.props.onBlur());
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-edit-title-field" }).props.style,
        )).toMatchObject({
            borderWidth: StyleSheet.hairlineWidth,
            backgroundColor: "#F7F7F8",
        });

        const notesInput = renderer!.root.findByProps({ accessibilityLabel: "일정 메모" });
        await act(async () => notesInput.props.onFocus());
        expect(StyleSheet.flatten(notesInput.props.style)).toMatchObject({
            borderWidth: 1,
            borderColor: "#2979FF",
            backgroundColor: "#FFFFFF",
        });
    });

    test("평탄한 상단 뒤로 버튼도 수정 중에는 변경사항 폐기 확인을 유지한다", async () => {
        mockGetSchedule.mockResolvedValue(mockItem);

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 제목" })
                .props.onChangeText("변경한 제목");
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 수정 닫기" })
                .props.onPress();
        });

        expect(Alert.alert).toHaveBeenCalledWith(
            "저장하지 않고 나갈까요?",
            "수정한 내용이 저장되지 않아요.",
            expect.any(Array),
        );
        expect(mockRouterSetParams).not.toHaveBeenCalled();
    });

    test("카테고리 칩을 닫아도 같은 목록을 유지해 닫힘 애니메이션을 끝까지 실행한다", async () => {
        mockGetSchedule.mockResolvedValue(mockItem);

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });

        const picker = renderer!.root.findByProps({ testID: "mock-category-options" });
        const categoryChip = renderer!.root.findByProps({
            accessibilityLabel: "카테고리 선택, 현재 업무",
        });
        const categoryChevron = renderer!.root.findByProps({
            testID: "schedule-edit-category-chevron",
        });
        expect(picker.props).toMatchObject({
            expanded: false,
            hideTrigger: true,
        });
        expect(categoryChevron.findByProps({ name: "chevron-down-outline" }).props).toMatchObject({
            size: 13,
            color: "#6E6E73",
        });
        expect(StyleSheet.flatten(categoryChip.props.style({ pressed: false }))).toMatchObject({
            minHeight: 34,
            paddingVertical: 5,
        });

        await act(async () => {
            categoryChip.props.onPress();
        });

        expect(picker.props).toMatchObject({
            expanded: true,
            hideTrigger: true,
        });
        expect(categoryChevron.findByProps({ name: "chevron-down-outline" }).props.color).toBe("#2979FF");
        expect(renderer!.root.findByProps({
            testID: "schedule-edit-category-dismiss-layer",
        })).toBeTruthy();

        let finishClosing: ((result: { finished: boolean }) => void) | undefined;
        const timingSpy = jest.spyOn(Animated, "timing").mockImplementation((() => ({
            start: (callback?: (result: { finished: boolean }) => void) => {
                finishClosing = callback;
            },
            stop: jest.fn(),
            reset: jest.fn(),
        })) as typeof Animated.timing);
        await act(async () => categoryChip.props.onPress());

        expect(renderer!.root.findByProps({ testID: "mock-category-options" })).toBe(picker);
        expect(picker.props.expanded).toBe(false);
        expect(timingSpy).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ toValue: 0, duration: 160, useNativeDriver: false }),
        );
        expect(renderer!.root.findByProps({ testID: "schedule-edit-category-dismiss-layer" }).props.accessible)
            .toBe(false);

        await act(async () => finishClosing?.({ finished: true }));
        expect(renderer!.root.findAllByProps({ testID: "schedule-edit-category-dismiss-layer" })).toHaveLength(0);
    });

    test("빠른 반복 탭과 바깥 탭 뒤에도 카테고리 열림 상태가 일관된다", async () => {
        mockGetSchedule.mockResolvedValue(mockItem);

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });

        const categoryChip = renderer!.root.findByProps({
            accessibilityLabel: "카테고리 선택, 현재 업무",
        });

        await act(async () => categoryChip.props.onPress());
        await act(async () => categoryChip.props.onPress());
        await act(async () => categoryChip.props.onPress());

        expect(renderer!.root.findByProps({ testID: "mock-category-options" }).props.expanded).toBe(true);

        await act(async () => {
            renderer!.root.findByProps({
                testID: "schedule-edit-category-dismiss-layer",
            }).props.onPress();
        });
        expect(renderer!.root.findByProps({ testID: "mock-category-options" }).props.expanded).toBe(false);

        await act(async () => categoryChip.props.onPress());
        expect(renderer!.root.findByProps({ testID: "mock-category-options" }).props.expanded).toBe(true);
    });

    test("카테고리를 고르면 목록을 유지하고 닫힘 전환 동안 바깥 탭을 차단한다", async () => {
        mockGetSchedule.mockResolvedValue(mockItem);

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "카테고리 선택, 현재 업무" }).props.onPress();
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "업무 카테고리 항목" }).props.onPress();
        });

        expect(renderer!.root.findByProps({ testID: "mock-category-options" }).props.expanded).toBe(false);
        const dismissLayers = renderer!.root.findAllByProps({
            testID: "schedule-edit-category-dismiss-layer",
        });
        expect(dismissLayers.length).toBeGreaterThan(0);
        expect(dismissLayers.some(layer => layer.props.accessible === false)).toBe(true);
    });

    test("이동 경로를 열 때 현재 출발지·도착지·수단·소요시간·출발시각·경로를 세션에 보존한다", async () => {
        mockGetSchedule.mockResolvedValue(mockItem);

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "이동 경로 수정" }).props.onPress();
        });

        const pushedRoute = mockRouterPush.mock.calls[0]?.[0];
        const sessionId = pushedRoute?.params?.sessionId as string;
        expect(pushedRoute).toEqual({
            pathname: "/schedule/route-select",
            params: { sessionId },
        });
        expect(getRoutePlannerInitial(sessionId)).toEqual({
            categoryId: mockCategory.id,
            returnToScheduleDraft: true,
            origin: mockItem.origin,
            destination: mockItem.destination,
            travelMode: "TRANSIT",
            travelMinutes: 36,
            locationName: "집 → 회사",
            targetArrivalAt: mockItem.startAt,
            departureAt: mockItem.departAt,
            route: mockOriginalRoute,
        });
    });

    test("키보드가 열린 동안 경로 버튼을 반복해서 눌러도 키보드가 닫힌 뒤 한 번만 이동한다", async () => {
        mockGetSchedule.mockResolvedValue(mockItem);
        const addListener = Keyboard.addListener.bind(Keyboard);
        let remove: jest.SpyInstance | undefined;
        let finishKeyboardHide: (() => void) | undefined;
        jest.spyOn(Keyboard, "isVisible").mockReturnValue(true);
        const dismiss = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => undefined);
        jest.spyOn(Keyboard, "addListener").mockImplementation((event, listener) => {
            finishKeyboardHide = () => listener({
                duration: 0,
                easing: "keyboard",
                endCoordinates: { screenX: 0, screenY: 874, width: 402, height: 0 },
            });
            const subscription = addListener(event, listener);
            remove = jest.spyOn(subscription, "remove");
            return subscription;
        });

        await act(async () => { renderer = TestRenderer.create(<ScheduleEditScreen />); });
        const routeButton = renderer!.root.findByProps({ accessibilityLabel: "이동 경로 수정" });
        await act(async () => {
            routeButton.props.onPress();
            routeButton.props.onPress();
        });
        expect(dismiss).toHaveBeenCalledTimes(1);
        expect(mockRouterPush).not.toHaveBeenCalled();

        await act(async () => {
            finishKeyboardHide?.();
            finishKeyboardHide?.();
        });
        expect(remove).toHaveBeenCalledTimes(1);
        expect(mockRouterPush).toHaveBeenCalledTimes(1);
    });

    test.each([true, false])("도착 목표를 직접 바꿀 때 일정과 이동 시간을 유지한다 (알림 %s)", async notificationEnabled => {
        const item = { ...mockItem, travelMode: "CAR" as const, notificationEnabled,
            startAt: new Date(2026, 11, 7, 21).toISOString(), endAt: new Date(2026, 11, 7, 22).toISOString(),
            travelMinutes: 40, departAt: "2026-12-07T17:50:00+09:00",
            route: { departureAlarmOnly: true, arrivalLeadMinutes: 150 } };
        mockState.itemsById["1"] = item;
        mockGetSchedule.mockResolvedValue(item);
        mockUpdateSchedule.mockImplementation(async (_id, payload) => ({ ...item, ...payload }));
        await act(async () => { renderer = TestRenderer.create(<ScheduleEditScreen />); });
        const button = (accessibilityLabel: string) => renderer!.root.findByProps({ accessibilityLabel });
        const travel = () => renderer!.root.findByType(ScheduleTravelTimes).props;
        expect(travel().arrivalLeadMinutes).toBe(150);
        await act(async () => travel().onArrivalLeadChange(145));
        expect(travel().arrivalLeadMinutes).toBe(145);
        expect(travel().savedAlarmEstimate).toBeUndefined();
        expect(travel().routeInfo.totalDurationMinutes).toBe(40);
        await act(async () => travel().onArrivalLeadChange(150));
        if (notificationEnabled) {
            expect(travel().savedAlarmEstimate.departureAt).toBe("2026-12-07T08:50:00.000Z");
        } else {
            expect(travel().savedAlarmEstimate).toBeUndefined();
            expect(travel().routeInfo.totalDurationMinutes).toBe(40);
        }
        await act(async () => travel().onArrivalLeadChange(145));
        expect(renderer!.root.findAllByProps({ mode: "time" })).toHaveLength(0);
        expect(button("시작 시간 오후 9:00").props.accessibilityValue.text).toBe("오후 6:35 도착 목표");
        await act(async () => button("일정 수정 저장").props.onPress());
        expect(mockUpdateSchedule).toHaveBeenCalledWith("1", expect.objectContaining({
            startAt: item.startAt, endAt: item.endAt, route: expect.objectContaining({ arrivalLeadMinutes: 145 }),
        }));
    });

    test("도착 목표를 바꾸면 일정 시작과 종료 시각은 그대로 유지한다", async () => {
        const item = { ...mockItem, travelMode: "CAR" as const, notificationEnabled: true,
            startAt: new Date(2026, 11, 7, 21).toISOString(), endAt: new Date(2026, 11, 7, 22).toISOString(),
            travelMinutes: 40, departAt: new Date(2026, 11, 7, 17, 50).toISOString(),
            route: { departureAlarmOnly: true, arrivalLeadMinutes: 150 } };
        mockState.itemsById["1"] = item;
        mockGetSchedule.mockResolvedValue(item);
        mockUpdateSchedule.mockImplementation(async (_id, payload) => ({ ...item, ...payload }));
        await act(async () => { renderer = TestRenderer.create(<ScheduleEditScreen />); });
        const button = (accessibilityLabel: string) => renderer!.root.findByProps({ accessibilityLabel });
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "5분 줄이기" })).toHaveLength(0);
        expect(button("시작 시간 오후 9:00").props.accessibilityValue.text).toBe("오후 6:30 도착 목표");
        expect(renderer!.root.findAllByType(Text).filter(node => node.props.children === "오후 9시")).toHaveLength(1);
        const times = renderer!.root.findByProps({ testID: "schedule-travel-times" });
        expect(times.findByProps({ accessibilityLabel: "예상 출발 오후 5:50" })).toBeTruthy();
        expect(times.findByProps({ accessibilityLabel: "시작 시간 오후 9:00" })).toBeTruthy();
        expect(times.findAllByProps({ children: "오후 6:30" })).toHaveLength(0);
        await act(async () => button("시작 시간 오후 9:00").props.onPress());
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "5분 줄이기" })).toHaveLength(0);
        expect(renderer!.root.findByProps({ mode: "time" }).props.value).toEqual(new Date(item.startAt));
        expect(renderer!.root.findAllByProps({ testID: "schedule-travel-times" })).toHaveLength(0);
        await act(async () => button("일시 상세 설정").props.onPress());
        await act(async () => button("예상 출발 오후 5:50").props.onPress());
        expect(button("시작 시간 오후 9:00").props.accessibilityState.expanded).toBe(false);
        await act(async () => button("5분 줄이기").props.onPress());
        expect(button("예상 출발 오후 5:55").props.accessibilityState.expanded).toBe(true);
        expect(button("시작 시간 오후 9:00").props.accessibilityValue.text).toBe("오후 6:35 도착 목표");
        expect(renderer!.root.findAllByType(Text).filter(node => node.props.children === "오후 9시")).toHaveLength(1);
        const card = renderer!.root.findByType(ScheduleTravelTimes);
        expect(card.props.savedAlarmEstimate).toBeUndefined();
        expect(card.props.routeInfo.totalDurationMinutes).toBe(40);
        await act(async () => button("일정 수정 저장").props.onPress());
        expect(mockUpdateSchedule).toHaveBeenCalledWith("1", expect.objectContaining({
            startAt: item.startAt, endAt: item.endAt, departAt: new Date(2026, 11, 7, 17, 55).toISOString(),
            route: { departureAlarmOnly: true, arrivalLeadMinutes: 145 },
        }));
    });

    test("실제 시작을 오후 9시에서 10시로 옮기면 도착과 종료도 한 시간씩 이동한다", async () => {
        const item = { ...mockItem, travelMode: "CAR" as const, notificationEnabled: true,
            startAt: new Date(2026, 11, 7, 21).toISOString(), endAt: new Date(2026, 11, 7, 22).toISOString(),
            travelMinutes: 40, departAt: new Date(2026, 11, 7, 17, 50).toISOString(),
            route: { departureAlarmOnly: true, arrivalLeadMinutes: 150 } };
        mockState.itemsById["1"] = item;
        mockGetSchedule.mockResolvedValue(item);
        mockUpdateSchedule.mockImplementation(async (_id, payload) => ({ ...item, ...payload }));
        await act(async () => { renderer = TestRenderer.create(<ScheduleEditScreen />); });
        const button = (accessibilityLabel: string) => renderer!.root.findByProps({ accessibilityLabel });
        await act(async () => button("시작 시간 오후 9:00").props.onPress());
        const picker = () => renderer!.root.findByProps({ mode: "time" });
        expect(picker().props.value).toEqual(new Date(item.startAt));
        await act(async () => picker().props.onChange({ type: "set" }, new Date(2026, 11, 7, 22)));
        expect(button("시작 시간 오후 10:00").props.accessibilityValue.text).toBe("오후 7:30 도착 목표");
        expect(button("종료 시간 오후 11:00")).toBeDefined();
        await act(async () => button("일정 수정 저장").props.onPress());
        expect(mockUpdateSchedule).toHaveBeenCalledWith("1", expect.objectContaining({
            startAt: new Date(2026, 11, 7, 22).toISOString(), endAt: new Date(2026, 11, 7, 23).toISOString(),
            departAt: new Date(2026, 11, 7, 18, 50).toISOString(), route: item.route,
        }));
    });

    test("수정 화면은 재조회한 자차 출발시각을 표시하고 저장 경로는 편집 초안에 보존한다", async () => {
        const item: ScheduleItem = { ...mockItem, travelMode: "CAR", travelMinutes: 28, notificationEnabled: true,
            startAt: "2026-12-04T17:00:00Z", endAt: "2026-12-04T17:00:00Z", departAt: "2026-12-04T16:22:00Z",
            route: { departureAlarmOnly: true, arrivalLeadMinutes: 10 } };
        const status = { scheduleId: 1, recommendedDepartureAt: "2026-12-04T16:12:00Z", stale: true,
            failureReason: "ETA_SNAPSHOT_EXPIRED", savedRouteEstimatedDepartureAt: item.departAt,
            travelMinutes: 28 } as ScheduleDepartureStatus;
        mockState.itemsById["1"] = item;
        mockGetSchedule.mockResolvedValue(item);
        await act(async () => { renderer = TestRenderer.create(<ScheduleEditScreen departureStatus={status} />); });
        const card = renderer!.root.findByType(ScheduleTravelTimes);
        expect(card.props.savedAlarmEstimate.departureAt).toBe("2026-12-04T16:12:00.000Z");
        expect(card.props.savedAlarmEstimate.travelMinutes).toBeUndefined();
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "예상 출발 오전 1:12" }).props.onPress());
        expect(renderer!.root.findAllByProps({ children: "이동 약 28분" })).toHaveLength(0);
        await act(async () => { renderer!.root.findByProps({ accessibilityLabel: "이동 경로 수정" }).props.onPress(); });
        const { sessionId } = mockRouterPush.mock.calls[0][0].params;
        expect(getRoutePlannerInitial(sessionId)?.departureAt).toBe(item.departAt);
        expect(mockUpdateSchedule).not.toHaveBeenCalled();
    });

    test("경로 선택을 취소해도 기존 경로와 출발 알림 초안을 그대로 저장한다", async () => {
        mockGetSchedule.mockResolvedValue(mockItem);
        mockUpdateSchedule.mockImplementation(async (_id, payload) => ({
            ...mockItem,
            ...payload,
        }));
        const tree = () => <ScheduleEditScreen />;

        await act(async () => {
            renderer = TestRenderer.create(tree());
            await Promise.resolve();
            await Promise.resolve();
        });
        await act(async () => {
            renderer!.root
                .findByProps({ accessibilityLabel: "강력한 알람 설정 테스트" })
                .props.onPress();
            renderer!.root.findByProps({ accessibilityLabel: "이동 경로 수정" }).props.onPress();
        });

        mockPathname = "/schedule/route-select";
        await act(async () => {
            renderer!.update(tree());
            await Promise.resolve();
        });

        // 결과를 쓰지 않고 헤더/제스처/시스템 뒤로가기로 편집 화면에 복귀한 경우다.
        mockPathname = "/schedule/1";
        await act(async () => {
            renderer!.update(tree());
            await Promise.resolve();
        });
        await act(async () => {
            await renderer!.root
                .findByProps({ accessibilityLabel: "일정 수정 저장" })
                .props.onPress();
        });

        expect(mockUpdateSchedule).toHaveBeenCalledWith("1", expect.objectContaining({
            origin: mockItem.origin,
            destination: mockItem.destination,
            travelMode: "TRANSIT",
            travelMinutes: 36,
            departAt: mockItem.departAt,
            route: mockOriginalRoute,
            notificationEnabled: true,
            notificationLeadMinutes: 60,
            notificationIntervalMinutes: 10,
            alertMode: "ALARM",
        }));
    });

    test("같은 경로를 다시 적용하면 새 경로 안내가 나타나지 않는다", async () => {
        mockGetSchedule.mockResolvedValue(mockItem);
        const tree = () => <ScheduleEditScreen />;
        await act(async () => {
            renderer = TestRenderer.create(tree());
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "이동 경로 수정" }).props.onPress();
        });
        const sessionId = mockRouterPush.mock.calls[0][0].params.sessionId;
        mockPathname = "/schedule/route-select";
        await act(async () => renderer!.update(tree()));
        setRoutePlannerResult(sessionId, {
            origin: mockItem.origin,
            destination: mockItem.destination,
            travelMode: "TRANSIT",
            travelMinutes: 36,
            departureAt: mockItem.departAt,
            route: { ...mockOriginalRoute, id: "same-candidate-new-ranking" },
        });
        mockPathname = "/schedule/1";
        await act(async () => renderer!.update(tree()));

        expect(renderer!.root.findAllByProps({ children: "일정을 저장하면 새 이동 정보가 반영돼요." })).toHaveLength(0);
    });

    test("느린 상세 재조회와 무관하게 경로 변경 직후 저장할 수 있다", async () => {
        // 최초 상세 조회는 경로 화면에서 돌아온 뒤까지 끝나지 않는 상황을 재현한다.
        mockGetSchedule.mockImplementation(() => new Promise(() => undefined));
        mockUpdateSchedule.mockImplementation(async (_id, payload) => ({
            ...mockItem,
            ...payload,
        }));
        const tree = () => <ScheduleEditScreen />;

        await act(async () => {
            renderer = TestRenderer.create(tree());
            await Promise.resolve();
        });

        await act(async () => {
            renderer!.root
                .findByProps({ accessibilityLabel: "강력한 알람 설정 테스트" })
                .props.onPress();
            renderer!.root.findByProps({ accessibilityLabel: "이동 경로 수정" }).props.onPress();
            await Promise.resolve();
        });
        const sessionId = mockRouterPush.mock.calls[0]?.[0]?.params?.sessionId as string;
        expect(sessionId).toBeTruthy();

        mockPathname = "/schedule/route-select";
        await act(async () => {
            renderer!.update(tree());
            await Promise.resolve();
        });

        const nextRoute = {
            id: "car-new",
            mode: "CAR" as const,
            minutes: 24,
            pathCoords: [
                { lat: 37.5, lng: 126.9 },
                { lat: 37.51, lng: 127.02 },
            ],
            routeInfo: {
                id: "car-new-info",
                originName: "집",
                destinationName: "회사",
                totalDurationMinutes: 24,
                departureTime: "2026-07-20T10:36:00.000Z",
                arrivalTime: "2026-07-20T11:00:00.000Z",
                timeBasis: "estimated" as const,
                steps: [],
            },
        };
        setRoutePlannerResult(sessionId, {
            origin: mockItem.origin,
            destination: mockItem.destination,
            travelMode: "CAR",
            travelMinutes: 24,
            departureAt: "2026-07-20T10:36:00.000Z",
            route: nextRoute,
        });

        mockPathname = "/schedule/1";
        await act(async () => {
            renderer!.update(tree());
            await Promise.resolve();
        });

        const saveButton = renderer!.root.findByProps({ accessibilityLabel: "일정 수정 저장" });
        expect(renderer!.root.findAllByProps({ children: "일정을 저장하면 새 이동 정보가 반영돼요." }).length)
            .toBeGreaterThan(0);
        expect(saveButton.props.disabled).toBe(false);
        expect(mockGetSchedule).toHaveBeenCalledTimes(1);

        await act(async () => {
            await saveButton.props.onPress();
        });

        expect(mockUpdateSchedule).toHaveBeenCalledWith("1", expect.objectContaining({
            travelMode: "CAR",
            travelMinutes: 24,
            departAt: "2026-07-20T10:36:00.000Z",
            route: { ...nextRoute, arrivalLeadMinutes: 0, departureCheckMode: "once" },
            notificationEnabled: true,
            notificationLeadMinutes: 60,
            notificationIntervalMinutes: 10,
            alertMode: "ALARM",
        }));
        expect(mockUpsertMyScheduleTravelPlan).not.toHaveBeenCalled();
        expect(mockRecoverDepartureAlarmsAfterMutation).toHaveBeenCalledTimes(1);
        expect(mockUpdateSchedule.mock.invocationCallOrder[0])
            .toBeLessThan(mockRecoverDepartureAlarmsAfterMutation.mock.invocationCallOrder[0]);
    });

    test("경로 연결 전 승차권의 일정 수정은 표 정보와 출도착 이름을 보존한다", async () => {
        const importedTicket = { version: 1, id: "ticket:12345678-1234-1234-1234-123456789012", kind: "TRAIN", source: "IOS_SHARE_IMAGE", verification: "USER_CONFIRMED", bookingStatus: "UNVERIFIED", departureName: "수서", arrivalName: "공주", departureAt: "2026-10-13T12:20:00+09:00", arrivalAt: "2026-10-13T13:12:00+09:00", trainNumber: "615", grade: "SRT", confirmedAt: "2026-10-12T00:00:00Z" };
        const route = { schemaVersion: 3, importedTicket };
        const item = { ...mockItem, title: "기차 수서 → 공주", origin: { name: "수서" }, destination: { name: "공주" },
            travelMinutes: undefined, departAt: undefined, route, routeSetupRequired: true };
        mockState.itemsById["1"] = item;
        mockGetSchedule.mockResolvedValue(item);
        mockUpdateSchedule.mockImplementation(async (_id, payload) => ({ ...item, ...payload }));
        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve(); await Promise.resolve();
        });
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "일정 제목" }).props.onChangeText("기차 도착 후 약속"));
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "일정 수정 저장" }).props.onPress());
        expect(mockUpdateSchedule).toHaveBeenCalledWith("1", expect.objectContaining({ title: "기차 도착 후 약속", route,
            travelMode: "TRANSIT", origin: { name: "수서" }, destination: { name: "공주" }, routeSetupRequired: true,
            notificationEnabled: false, travelMinutes: undefined, departAt: undefined }));
        expect(mockUpsertMyScheduleTravelPlan).not.toHaveBeenCalled();
    });

    test("저장된 ALARM 값도 출발 알림이 꺼져 있으면 STANDARD로 전송한다", async () => {
        mockGetSchedule.mockResolvedValue(mockItem);
        mockUpdateSchedule.mockImplementation(async (_id, payload) => ({
            ...mockItem,
            ...payload,
        }));

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });

        const saveButton = renderer!.root.findByProps({ accessibilityLabel: "일정 수정 저장" });
        expect(saveButton.props.disabled).toBe(false);
        await act(async () => {
            await saveButton.props.onPress();
        });

        expect(mockUpdateSchedule).toHaveBeenCalledWith("1", expect.objectContaining({
            notificationEnabled: false,
            alertMode: "STANDARD",
        }));
        expect(mockUpsertMyScheduleTravelPlan).not.toHaveBeenCalled();
    });

    test("공유 일정은 공용 수정 후 ALARM 개인 이동계획을 저장하고 응답을 병합한 뒤 닫는다", async () => {
        const sharedItem: ScheduleItem = {
            ...mockItem,
            sharePermission: "EDITOR",
            notificationEnabled: false,
            alertMode: "STANDARD",
        };
        const commonUpdated: ScheduleItem = {
            ...sharedItem,
            title: "공용 저장 완료",
        };
        const savedPlan: ScheduleTravelPlan = {
            scheduleId: 1,
            memberId: 22,
            status: "READY",
            origin: sharedItem.origin,
            destination: sharedItem.destination,
            travelMode: "TRANSIT",
            travelMinutes: 36,
            departAt: "2026-07-20T10:24:00.000Z",
            route: mockOriginalRoute,
            notificationEnabled: true,
            notificationLeadMinutes: 60,
            notificationIntervalMinutes: 10,
            alertMode: "ALARM",
        };
        mockState.itemsById["1"] = sharedItem;
        mockGetSchedule.mockResolvedValue(sharedItem);
        mockUpdateSchedule.mockResolvedValue(commonUpdated);
        mockUpsertMyScheduleTravelPlan.mockResolvedValue(savedPlan);

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });
        await act(async () => {
            renderer!.root
                .findByProps({ accessibilityLabel: "강력한 알람 설정 테스트" })
                .props.onPress();
        });

        await act(async () => {
            await renderer!.root
                .findByProps({ accessibilityLabel: "일정 수정 저장" })
                .props.onPress();
        });

        expect(mockUpdateSchedule).toHaveBeenCalledTimes(1);
        expect(mockUpsertMyScheduleTravelPlan).toHaveBeenCalledWith("1", {
            travelMinutes: 36,
            departAt: "2026-07-20T10:24:00.000Z",
            travelMode: "TRANSIT",
            origin: sharedItem.origin,
            route: mockOriginalRoute,
            notificationEnabled: true,
            notificationLeadMinutes: 60,
            notificationIntervalMinutes: 10,
            alertMode: "ALARM",
        });
        expect(mockUpdateSchedule.mock.invocationCallOrder[0])
            .toBeLessThan(mockUpsertMyScheduleTravelPlan.mock.invocationCallOrder[0]);
        expect(mockRecoverDepartureAlarmsAfterMutation).toHaveBeenCalledTimes(1);
        expect(mockUpsertMyScheduleTravelPlan.mock.invocationCallOrder[0])
            .toBeLessThan(mockRecoverDepartureAlarmsAfterMutation.mock.invocationCallOrder[0]);
        expect(mockDispatch).toHaveBeenCalledWith({
            type: "UPDATE_ITEM",
            item: expect.objectContaining({
                title: "공용 저장 완료",
                origin: savedPlan.origin,
                route: savedPlan.route,
                notificationEnabled: true,
                alertMode: "ALARM",
                myTravelPlan: savedPlan,
            }),
        });
        expect(mockRouterSetParams).toHaveBeenCalledWith({ mode: undefined });
    });

    test("공유 일정의 출발 알림이 꺼져 있으면 개인 계획에도 STANDARD를 저장한다", async () => {
        const sharedItem: ScheduleItem = {
            ...mockItem,
            sharePermission: "OWNER",
            notificationEnabled: false,
            alertMode: "ALARM",
        };
        const commonUpdated: ScheduleItem = {
            ...sharedItem,
            notificationEnabled: false,
            alertMode: "STANDARD",
        };
        mockState.itemsById["1"] = sharedItem;
        mockGetSchedule.mockResolvedValue(sharedItem);
        mockUpdateSchedule.mockResolvedValue(commonUpdated);
        mockUpsertMyScheduleTravelPlan.mockResolvedValue({
            scheduleId: 1,
            memberId: 22,
            status: "READY",
            origin: sharedItem.origin,
            destination: sharedItem.destination,
            travelMode: sharedItem.travelMode,
            travelMinutes: sharedItem.travelMinutes,
            departAt: sharedItem.departAt,
            route: sharedItem.route,
            notificationEnabled: false,
            alertMode: "STANDARD",
        });

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });
        await act(async () => {
            await renderer!.root
                .findByProps({ accessibilityLabel: "일정 수정 저장" })
                .props.onPress();
        });

        expect(mockUpsertMyScheduleTravelPlan).toHaveBeenCalledWith("1", expect.objectContaining({
            notificationEnabled: false,
            notificationLeadMinutes: undefined,
            notificationIntervalMinutes: undefined,
            alertMode: "STANDARD",
        }));
        expect(mockRouterSetParams).toHaveBeenCalledWith({ mode: undefined });
    });

    test("공유 일정의 개인 계획 저장만 실패하면 공용 응답을 보존하고 화면을 열어 둔다", async () => {
        const sharedItem: ScheduleItem = {
            ...mockItem,
            sharePermission: "EDITOR",
            notificationEnabled: false,
            alertMode: "STANDARD",
        };
        const commonUpdated: ScheduleItem = {
            ...sharedItem,
            title: "공용 저장 완료",
        };
        const refreshed: ScheduleItem = {
            ...commonUpdated,
            travelPlanStatus: "STALE",
        };
        mockState.itemsById["1"] = sharedItem;
        mockGetSchedule
            .mockResolvedValueOnce(sharedItem)
            .mockResolvedValueOnce(refreshed);
        mockUpdateSchedule.mockResolvedValue(commonUpdated);
        mockUpsertMyScheduleTravelPlan.mockRejectedValue(
            new Error("개인 계획 서버 오류"),
        );

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });
        await act(async () => {
            renderer!.root
                .findByProps({ accessibilityLabel: "강력한 알람 설정 테스트" })
                .props.onPress();
        });
        await act(async () => {
            await renderer!.root
                .findByProps({ accessibilityLabel: "일정 수정 저장" })
                .props.onPress();
        });

        expect(mockDispatch).toHaveBeenCalledWith({
            type: "UPDATE_ITEM",
            item: commonUpdated,
        });
        expect(mockGetSchedule).toHaveBeenCalledTimes(2);
        expect(mockDispatch).toHaveBeenCalledWith({
            type: "UPDATE_ITEM",
            item: refreshed,
        });
        expect(mockRouterSetParams).not.toHaveBeenCalled();
        expect(Alert.alert).toHaveBeenCalledWith(
            "일정은 저장했어요",
            "출발 알림은 저장하지 못했어요. 다시 저장해 주세요.",
        );
        expect(Alert.alert).not.toHaveBeenCalledWith(
            "일정 수정 실패",
            expect.anything(),
        );
        expect(mockRecoverDepartureAlarmsAfterMutation).toHaveBeenCalledTimes(1);
    });

    test("공유 일정의 경로가 완전하지 않으면 개인 계획 API를 호출하지 않고 서버 응답을 사용한다", async () => {
        const incompleteSharedItem: ScheduleItem = {
            ...mockItem,
            sharePermission: "EDITOR",
            origin: undefined,
            travelMinutes: undefined,
            departAt: undefined,
            route: undefined,
            notificationEnabled: true,
            alertMode: "ALARM",
        };
        const serverUpdated: ScheduleItem = {
            ...incompleteSharedItem,
            notificationEnabled: false,
            alertMode: "STANDARD",
            routeSetupRequired: true,
        };
        mockState.itemsById["1"] = incompleteSharedItem;
        mockGetSchedule.mockResolvedValue(incompleteSharedItem);
        mockUpdateSchedule.mockResolvedValue(serverUpdated);

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });
        await act(async () => {
            await renderer!.root
                .findByProps({ accessibilityLabel: "일정 수정 저장" })
                .props.onPress();
        });

        expect(mockUpdateSchedule).toHaveBeenCalledWith("1", expect.objectContaining({
            notificationEnabled: false,
            alertMode: "STANDARD",
        }));
        expect(mockUpsertMyScheduleTravelPlan).not.toHaveBeenCalled();
        expect(mockDispatch).toHaveBeenCalledWith({
            type: "UPDATE_ITEM",
            item: serverUpdated,
        });
        expect(mockRouterSetParams).toHaveBeenCalledWith({ mode: undefined });
        expect(mockRecoverDepartureAlarmsAfterMutation).toHaveBeenCalledTimes(1);
    });

    test("공용 일정 저장이 실패하면 알람 recovery를 실행하지 않는다", async () => {
        mockGetSchedule.mockResolvedValue(mockItem);
        mockUpdateSchedule.mockRejectedValue(new Error("공용 저장 실패"));

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });
        await act(async () => {
            await renderer!.root
                .findByProps({ accessibilityLabel: "일정 수정 저장" })
                .props.onPress();
        });

        expect(mockRecoverDepartureAlarmsAfterMutation).not.toHaveBeenCalled();
        expect(Alert.alert).toHaveBeenCalledWith(
            "일정 수정 실패",
            "공용 저장 실패",
        );
    });

    test("캘린더 OWNER는 다른 멤버가 만든 일정에도 삭제 버튼을 노출한다", async () => {
        const editorCreatedItem: ScheduleItem = {
            ...mockItem,
            ownerMemberId: 2,
            sharePermission: "OWNER",
        };
        mockState.itemsById["1"] = editorCreatedItem;
        mockGetSchedule.mockResolvedValue(editorCreatedItem);

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });

        expect(renderer!.root.findByProps({ accessibilityLabel: "일정 삭제" })).toBeTruthy();
    });

    test("캘린더 EDITOR도 자신이 만든 일정에는 삭제 버튼을 노출한다", async () => {
        const editorCreatedItem: ScheduleItem = {
            ...mockItem,
            ownerMemberId: 1,
            sharePermission: "EDITOR",
        };
        mockState.itemsById["1"] = editorCreatedItem;
        mockGetSchedule.mockResolvedValue(editorCreatedItem);

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });

        expect(renderer!.root.findByProps({ accessibilityLabel: "일정 삭제" })).toBeTruthy();
    });

    test("다른 멤버가 만든 공유 일정은 현재 캘린더만 표시하고 이동 선택지를 잠근다", async () => {
        const otherMemberSchedule: ScheduleItem = {
            ...mockItem,
            calendarId: 21,
            ownerMemberId: 2,
            sharePermission: "EDITOR",
        };
        mockState.itemsById["1"] = otherMemberSchedule;
        mockGetSchedule.mockResolvedValue(otherMemberSchedule);
        mockGetScheduleCalendars.mockResolvedValue([
            {
                id: 21,
                title: "A E2E V2",
                color: "#2F80FF",
                defaultContentMode: "SCHEDULE_AND_TRAVEL",
                status: "ACTIVE",
                ownerMemberId: 2,
                myRole: "EDITOR",
                memberCount: 2,
                routeReminderEnabled: true,
            },
            {
                id: 22,
                title: "B E2E V2",
                color: "#34C759",
                defaultContentMode: "SCHEDULE_AND_TRAVEL",
                status: "ACTIVE",
                ownerMemberId: 1,
                myRole: "OWNER",
                memberCount: 2,
                routeReminderEnabled: true,
            },
        ]);

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });

        expect(renderer!.root.findByProps({
            testID: "schedule-calendar-assignment-locked",
        })).toBeTruthy();
        expect(renderer!.root.findByProps({
            accessibilityLabel: "A E2E V2, 일정 소유자만 캘린더 변경 가능",
        })).toBeTruthy();
        expect(renderer!.root.findAllByProps({
            accessibilityLabel: "개인 일정 캘린더 선택",
        })).toHaveLength(0);
        expect(renderer!.root.findAllByProps({
            accessibilityLabel: "B E2E V2 캘린더 선택",
        })).toHaveLength(0);
    });

    test("일정 삭제 성공 후 recovery를 한 번 실행하고 이동한다", async () => {
        mockGetSchedule.mockResolvedValue(mockItem);
        mockDeleteSchedule.mockResolvedValue(undefined);

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });
        await act(async () => {
            renderer!.root
                .findByProps({ accessibilityLabel: "일정 삭제" })
                .props.onPress();
        });

        const confirmation = jest.mocked(Alert.alert).mock.calls.find(
            ([title]) => title === "일정을 삭제할까요?",
        );
        const destructiveAction = confirmation?.[2]?.[1];
        await act(async () => {
            await destructiveAction?.onPress?.();
            await new Promise<void>((resolve) => setTimeout(resolve, 0));
        });

        expect(mockDeleteSchedule).toHaveBeenCalledWith("1");
        expect(mockRecoverDepartureAlarmsAfterMutation).toHaveBeenCalledTimes(1);
        expect(mockDeleteSchedule.mock.invocationCallOrder[0])
            .toBeLessThan(mockRecoverDepartureAlarmsAfterMutation.mock.invocationCallOrder[0]);
        expect(mockRouterReplace).toHaveBeenCalledWith("/schedule");
    });

    test("일정 삭제 실패 시 recovery를 실행하지 않는다", async () => {
        mockGetSchedule.mockResolvedValue(mockItem);
        mockDeleteSchedule.mockRejectedValue(new Error("삭제 서버 오류"));

        await act(async () => {
            renderer = TestRenderer.create(<ScheduleEditScreen />);
            await Promise.resolve();
            await Promise.resolve();
        });
        await act(async () => {
            renderer!.root
                .findByProps({ accessibilityLabel: "일정 삭제" })
                .props.onPress();
        });

        const confirmation = jest.mocked(Alert.alert).mock.calls.find(
            ([title]) => title === "일정을 삭제할까요?",
        );
        const destructiveAction = confirmation?.[2]?.[1];
        await act(async () => {
            await destructiveAction?.onPress?.();
        });

        expect(mockRecoverDepartureAlarmsAfterMutation).not.toHaveBeenCalled();
        expect(Alert.alert).toHaveBeenCalledWith(
            "일정 삭제 실패",
            "삭제 서버 오류",
        );
    });
});
