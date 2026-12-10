import React from "react";
import { Dimensions, Modal, ScrollView, Text } from "react-native";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { newRouteArrivalLead, saveArrivalLeadPreference, saveCategoryArrivalLead } from "../src/modules/schedule/arrivalLeadPreference";
import CalendarScopeSheet from "../src/modules/schedule/components/calendar/CalendarScopeSheet";

jest.mock("../src/modules/auth/authStorage", () => ({ getAuthMember: async () => ({ id: 7 }) }));
jest.mock("../src/modules/theme/ThemeModeSwitch", () => () => null);
jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("react-native-safe-area-context", () => ({
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock("../src/modules/theme/ThemeContext", () => ({
    useTheme: () => ({
        mode: "light",
        colors: {
            background: "#ffffff",
            border: "#dddddd",
            surface2: "#f3f4f6",
            textPrimary: "#111111",
            textSecondary: "#666666",
        },
    }),
}));
jest.mock(
    "../src/modules/schedule/components/calendar/CalendarGlassSurface",
    () => {
        const { View } = jest.requireActual("react-native");
        return ({ children, ...props }: React.ComponentProps<typeof View>) => (
            <View {...props}>{children}</View>
        );
    },
);

const calendars = [{
    id: 21,
    title: "가족 캘린더",
    color: "#2F80FF",
    defaultContentMode: "SCHEDULE_ONLY",
    status: "ACTIVE",
    ownerMemberId: 7,
    myRole: "OWNER",
    memberCount: 4,
    routeReminderEnabled: true,
}] as const;

describe("CalendarScopeSheet", () => {
    let renderer: ReactTestRenderer | undefined;

    beforeAll(() => {
        (
            globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
        ).IS_REACT_ACT_ENVIRONMENT = true;
    });

    afterEach(async () => {
        await act(async () => renderer?.unmount());
        renderer = undefined;
        jest.clearAllMocks();
        jest.restoreAllMocks();
    });

    const renderSheet = async (overrides: Partial<React.ComponentProps<typeof CalendarScopeSheet>> = {}) => {
        const props: React.ComponentProps<typeof CalendarScopeSheet> = {
            visible: true,
            calendars: calendars as never,
            categories: [
                { id: "71", title: "공연", color: "#165db2", calendarId: 21 },
                { id: "72", title: "회의", color: "#239352", calendarId: 21 },
                { id: "73", title: "운동", color: "#bb5651" },
                { id: "74", title: "관람", color: "#83621f", shared: true, sharePermission: "VIEWER" },
            ],
            value: 21,
            onChange: jest.fn(),
            onShareCalendar: jest.fn(),
            firstDay: 0,
            onChangeFirstDay: jest.fn(),
            onClose: jest.fn(),
            ...overrides,
        };
        await act(async () => {
            renderer = TestRenderer.create(<CalendarScopeSheet {...props} />);
        });
        return props;
    };

    test("이전 프로필 기본값을 이어받고 새 기본값은 별도 설정이 없는 카테고리에만 적용한다", async () => {
        await AsyncStorage.clear();
        await saveArrivalLeadPreference(7, 5);
        await saveCategoryArrivalLead(7, "71", 0);
        await saveCategoryArrivalLead(7, "72", 150);
        const props = await renderSheet();
        const button = (accessibilityLabel: string) => renderer!.root.findByProps({ accessibilityLabel });
        const press = (label: string) => act(async () => { await button(label).props.onPress(); });

        await press("도착 여유시간");
        expect(button("기본 도착 여유시간 5분 전").props.accessibilityState.checked).toBe(true);
        await press("기본 도착 여유시간 10분 전");
        expect(button("공연 도착 여유시간").props.accessibilityValue.text).toBe("정시");
        expect(button("운동 도착 여유시간").props.accessibilityValue.text).toBe("앱 기본값 · 10분 전");
        expect(await newRouteArrivalLead(undefined, "71")).toBe(0);
        expect(await newRouteArrivalLead(undefined, "72")).toBe(150);
        expect(await newRouteArrivalLead({ arrivalLeadMinutes: 15 }, "73")).toBe(15);
        await press("기본 도착 여유시간 정시");
        expect(await newRouteArrivalLead(undefined, "73")).toBe(0);
        await press("캘린더 선택으로 돌아가기");
        await press("도착 여유시간");
        expect(button("기본 도착 여유시간 정시").props.accessibilityState.checked).toBe(true);
        await press("회의 도착 여유시간");
        expect(button("앱 기본값 사용").props.accessibilityValue.text).toBe("정시");
        await press("앱 기본값 사용");
        expect(await newRouteArrivalLead(undefined, "72")).toBe(0);
        expect(props.onChange).not.toHaveBeenCalled();
    });

    test("카테고리를 불러오지 못해도 기본값 변경과 저장 실패 후 재시도가 가능하다", async () => {
        await AsyncStorage.clear();
        const onRetryCategories = jest.fn();
        await renderSheet({ categories: [], categoryError: "offline", onRetryCategories });
        const button = (accessibilityLabel: string) => renderer!.root.findByProps({ accessibilityLabel });
        const press = (label: string) => act(async () => { await button(label).props.onPress(); });
        await press("도착 여유시간");
        jest.spyOn(AsyncStorage, "setItem").mockRejectedValueOnce(new Error("storage"));
        await press("기본 도착 여유시간 5분 전");
        expect(button("기본 도착 여유시간 10분 전").props.accessibilityState.checked).toBe(true);
        expect(renderer!.root.findAllByProps({ accessibilityRole: "alert" }).some(element =>
            String(element.props.children).includes("기본값을 저장하지 못했어요"))).toBe(true);
        await press("기본 도착 여유시간 5분 전");
        expect(await newRouteArrivalLead(undefined)).toBe(5);
        await press("카테고리 다시 불러오기");
        expect(onRetryCategories).toHaveBeenCalledTimes(1);
    });

    test("같은 캘린더 안의 한 카테고리에만 2시간 30분을 저장하고 앱 기본값으로 되돌린다", async () => {
        await AsyncStorage.clear();
        const props = await renderSheet();
        const button = (accessibilityLabel: string) => renderer!.root.findByProps({ accessibilityLabel });
        const press = async (label: string) => act(async () => { await button(label).props.onPress(); });
        await press("도착 여유시간");
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "관람 도착 여유시간" })).toHaveLength(0);
        await press("공연 도착 여유시간");
        for (let i = 0; i < 2; i++) await press("1시간 늘리기");
        for (let i = 0; i < 4; i++) await press("5분 늘리기");
        expect(await newRouteArrivalLead(undefined, "71")).toBe(10);
        await press("도착 여유시간 저장");
        expect(await newRouteArrivalLead(undefined, "71")).toBe(150);
        expect(await newRouteArrivalLead(undefined, "72")).toBe(10);
        expect(await newRouteArrivalLead(undefined, "73")).toBe(10);
        await press("캘린더 선택으로 돌아가기");
        await press("도착 여유시간");
        expect(button("공연 도착 여유시간").props.accessibilityValue.text).toBe("2시간 30분 전");
        await press("공연 도착 여유시간");
        await press("앱 기본값 사용");
        expect(await newRouteArrivalLead(undefined, "71")).toBe(10);
        expect(props.onChange).not.toHaveBeenCalled();
    });

    test("설정 아이콘은 선택이나 공유 없이 해당 캘린더의 카테고리를 열고 뒤로 가면 목록 위치를 복원한다", async () => {
        await AsyncStorage.clear();
        const props = await renderSheet({ value: "personal" });
        const root = renderer!.root;
        const button = (accessibilityLabel: string) => root.findByProps({ accessibilityLabel });
        const press = async (label: string) => act(async () => { await button(label).props.onPress(); });
        expect(root.findAllByProps({ accessibilityLabel: "전체 일정 설정" })).toHaveLength(0);
        await act(async () => root.findByType(ScrollView).props.onScroll({ nativeEvent: { contentOffset: { y: 100 } } }));
        await press("가족 캘린더 설정");
        expect(root.findAllByProps({ accessibilityLabel: "기본 도착 여유시간" })).toHaveLength(0);
        expect(root.findAllByProps({ accessibilityLabel: "운동 도착 여유시간" })).toHaveLength(0);
        await press("공연 도착 여유시간");
        await press("1시간 늘리기");
        await press("도착 여유시간 저장");
        await press("캘린더 선택으로 돌아가기");
        expect(root.findByType(ScrollView).props.contentOffset).toEqual({ x: 0, y: 100 });
        expect(button("개인 일정 보기").props.accessibilityState.selected).toBe(true);
        expect(await newRouteArrivalLead(undefined, "71")).toBe(70);
        await press("개인 일정 설정");
        await press("운동 도착 여유시간");
        expect(button("5분 늘리기").props.accessibilityValue.text).toBe("10분 전");
        await press("5분 줄이기");
        await press("캘린더 선택으로 돌아가기");
        expect(await newRouteArrivalLead(undefined, "73")).toBe(10);
        await press("가족 캘린더 설정");
        await press("공연 도착 여유시간");
        expect(button("5분 늘리기").props.accessibilityValue.text).toBe("1시간 10분 전");
        await press("앱 기본값 사용");
        expect(await newRouteArrivalLead(undefined, "71")).toBe(10);
        expect(props.onChange).not.toHaveBeenCalled();
        expect(props.onShareCalendar).not.toHaveBeenCalled();
        expect(props.onClose).not.toHaveBeenCalled();
    });

    test("현재 캘린더를 선택 상태로 표시한다", async () => {
        jest.spyOn(require("react-native"), "useWindowDimensions")
            .mockReturnValue({ ...Dimensions.get("window"), fontScale: 1 });
        await renderSheet();

        const shared = renderer!.root.findByProps({ accessibilityLabel: "가족 캘린더 보기" });
        const all = renderer!.root.findByProps({ accessibilityLabel: "전체 일정 보기" });
        expect(shared.props.accessibilityState).toEqual({ selected: true });
        expect(all.props.accessibilityState).toEqual({ selected: false });
        expect(renderer!.root.findAllByProps({ children: "가족 캘린더", numberOfLines: 2 }).length).toBeGreaterThan(0);
        expect(renderer!.root.findAllByProps({ children: "전체 일정", numberOfLines: 1 }).length).toBeGreaterThan(0);
    });

    test("캘린더를 선택하면 범위를 변경하고 시트를 닫는다", async () => {
        const props = await renderSheet();

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "개인 일정 보기" }).props.onPress();
        });

        expect(props.onChange).toHaveBeenCalledWith("personal");
        expect(props.onClose).toHaveBeenCalledTimes(1);
    });

    test("보기 설정에서 주 시작일을 바꾸고 같은 범위로 돌아간다", async () => {
        const props = await renderSheet({ reduceMotionEnabled: true });

        expect(renderer!.root.findAllByProps({ accessibilityLabel: "공유 캘린더 관리" })).toHaveLength(0);
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "캘린더 보기 설정" }).props.onPress();
        });
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "가족 캘린더 보기" })).toHaveLength(0);

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "한 주의 시작 월요일" }).props.onPress();
        });
        expect(props.onChangeFirstDay).toHaveBeenCalledWith(1);

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "캘린더 선택으로 돌아가기" }).props.onPress();
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "가족 캘린더 보기" }).props.accessibilityState)
            .toEqual({ selected: true });
        expect(props.onClose).not.toHaveBeenCalled();
        expect(props.onChange).not.toHaveBeenCalled();
    });

    test("보기 설정에서 닫으면 시트를 닫고 다음 진입은 선택 화면이다", async () => {
        const props = await renderSheet({ reduceMotionEnabled: true });

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "캘린더 보기 설정" }).props.onPress();
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "보기 설정과 캘린더 선택 닫기" }).props.onPress();
            renderer!.update(<CalendarScopeSheet {...props} visible={false} />);
        });
        expect(props.onClose).toHaveBeenCalledTimes(1);

        await act(async () => renderer!.update(<CalendarScopeSheet {...props} />));
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "캘린더 선택 닫기" }).length).toBeGreaterThan(0);
    });

    test("보기 설정에서 상세형과 목록형을 선택할 수 있다", async () => {
        const onChangeLayout = jest.fn();
        const props = await renderSheet({ calendarLayout: { value: "detail", onChange: onChangeLayout } });

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "캘린더 보기 설정" }).props.onPress();
        });

        expect(renderer!.root.findByProps({ accessibilityLabel: "상세형" }).props.accessibilityState)
            .toEqual({ selected: true });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "목록형" }).props.onPress();
        });
        expect(onChangeLayout).toHaveBeenCalledWith("list");
        expect(props.onChange).not.toHaveBeenCalled();
    });

    test("소유한 캘린더에는 바로 공유하기 버튼을 표시한다", async () => {
        const props = await renderSheet();

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "가족 캘린더 공유하기" }).props.onPress();
        });

        expect(props.onClose).not.toHaveBeenCalled();
        expect(props.onShareCalendar).toHaveBeenCalledWith(expect.objectContaining({ id: 21 }));
        expect(props.onChange).not.toHaveBeenCalled();
    });

    test("공유 옵션에서 같은 캘린더와 목록 위치로 돌아온다", async () => {
        const onCloseShare = jest.fn();
        const props = await renderSheet({ onCloseShare });
        const root = renderer!.root;
        await act(async () => {
            root.findByType(ScrollView).props.onScroll({ nativeEvent: { contentOffset: { y: 160 } } });
            root.findByProps({ accessibilityLabel: "가족 캘린더 공유하기" }).props.onPress();
            renderer!.update(<CalendarScopeSheet {...props} shareContent={<Text>공유 옵션</Text>} />);
        });
        expect(root.findAllByProps({ accessibilityLabel: "가족 캘린더 보기" })).toHaveLength(0);
        await act(async () => root.findByType(Modal).props.onRequestClose());
        expect(onCloseShare).toHaveBeenCalledTimes(1);
        expect(props.onClose).not.toHaveBeenCalled();

        await act(async () => renderer!.update(<CalendarScopeSheet {...props} />));
        expect(root.findByType(ScrollView).props.contentOffset).toEqual({ x: 0, y: 160 });
        expect(root.findByProps({ accessibilityLabel: "가족 캘린더 보기" }).props.accessibilityState)
            .toEqual({ selected: true });
    });

});
