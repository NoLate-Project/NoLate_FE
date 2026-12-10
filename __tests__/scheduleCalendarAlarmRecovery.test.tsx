import React from "react";
import TestRenderer, { act, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { Alert, Text } from "react-native";

const mockGetScheduleCalendars = jest.fn();
const mockGetScheduleCalendarMembers = jest.fn();
const mockUpdateScheduleCalendar = jest.fn();
const mockUpdateMyScheduleCalendarPreferences = jest.fn();
const mockArchiveScheduleCalendar = jest.fn();
const mockLeaveScheduleCalendar = jest.fn();
const mockRecoverDepartureAlarmsAfterMutation = jest.fn();
const mockRouterReplace = jest.fn();
const mockRouterPush = jest.fn();
const mockCloseActiveScene = jest.fn(() => false);
const mockRunWithTransitionShell = jest.fn((_shell: unknown, action: () => void) => action());

jest.mock("../src/modules/performance/ImmediateNavigationTransition", () => ({
    useImmediateNavigationTransition: () => ({
        closeActiveScene: mockCloseActiveScene,
        runWithTransitionShell: mockRunWithTransitionShell,
    }),
}));
const mockParams: { id?: string; view?: string } = {};
let calendarResponse: ScheduleCalendar[];
let mockCachedCalendarResponse: ScheduleCalendar[] | null;
let mockScreenFocused = true;

// Preserve alarm-recovery assertions without importing the native ESM navigator.
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => mockScreenFocused }));

jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("expo-router", () => ({
    useLocalSearchParams: () => mockParams,
    useRouter: () => ({
        canGoBack: () => false,
        replace: mockRouterReplace,
        push: mockRouterPush,
    }),
}));
jest.mock("react-native-safe-area-context", () => ({
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock("../src/api/scheduleCalendars", () => ({
    archiveScheduleCalendar: (...args: unknown[]) =>
        mockArchiveScheduleCalendar(...args),
    createScheduleCalendar: jest.fn(),
    getScheduleCalendarMembers: (...args: unknown[]) =>
        mockGetScheduleCalendarMembers(...args),
    getScheduleCalendars: () => mockGetScheduleCalendars(),
    leaveScheduleCalendar: (...args: unknown[]) =>
        mockLeaveScheduleCalendar(...args),
    removeScheduleCalendarMember: jest.fn(),
    transferScheduleCalendarOwnership: jest.fn(),
    updateMyScheduleCalendarPreferences: (...args: unknown[]) =>
        mockUpdateMyScheduleCalendarPreferences(...args),
    updateScheduleCalendar: (...args: unknown[]) =>
        mockUpdateScheduleCalendar(...args),
    updateScheduleCalendarMember: jest.fn(),
}));
jest.mock("../src/modules/notification/departureAlarmMutationRecovery", () => ({
    recoverDepartureAlarmsAfterMutation: () =>
        mockRecoverDepartureAlarmsAfterMutation(),
}));
jest.mock("../src/modules/schedule/scheduleCalendarMemoryCache", () => ({
    getCachedScheduleCalendars: () => mockCachedCalendarResponse,
}));
jest.mock("../src/modules/schedule/components/share/ShareInvitationSheet", () => "ShareInvitationSheet");
jest.mock("../src/modules/theme/ThemeContext", () => ({
    useTheme: () => ({
        colors: {
            background: "#fff",
            border: "#ddd",
            inputBackground: "#fff",
            inputBorder: "#ddd",
            inputPlaceholder: "#777",
            surface: "#fff",
            surface2: "#f5f5f5",
            textPrimary: "#111",
            textSecondary: "#555",
        },
        mode: "light",
    }),
}));
jest.mock("../src/ui/BrandedLoader", () => "BrandedLoader");

import ScheduleCalendarsScreen from "../app/schedule/calendars";
import { createScheduleCalendar, updateScheduleCalendarMember } from "../src/api/scheduleCalendars";
import type {
    ScheduleCalendar,
    ScheduleCalendarMember,
} from "../src/api/scheduleCalendars";

const ownerCalendar: ScheduleCalendar = {
    id: 7,
    title: "가족",
    color: "#2F80FF",
    defaultContentMode: "SCHEDULE_AND_TRAVEL",
    status: "ACTIVE",
    ownerMemberId: 1,
    myRole: "OWNER",
    memberCount: 1,
    routeReminderEnabled: true,
};

const secondOwnerCalendar: ScheduleCalendar = {
    ...ownerCalendar,
    id: 8,
    title: "업무",
    color: "#AF52DE",
};

const familyMember: ScheduleCalendarMember = {
    id: 71,
    calendarId: 7,
    memberId: 1,
    role: "OWNER",
    status: "ACTIVE",
    routeReminderEnabled: true,
    name: "가족 멤버",
};

const workMember: ScheduleCalendarMember = {
    id: 81,
    calendarId: 8,
    memberId: 2,
    role: "OWNER",
    status: "ACTIVE",
    routeReminderEnabled: true,
    name: "업무 멤버",
};

describe("schedule calendar departure-alarm recovery", () => {
    let renderer: ReactTestRenderer | undefined;

    beforeAll(() => {
        (
            globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
        ).IS_REACT_ACT_ENVIRONMENT = true;
    });

    beforeEach(() => {
        jest.clearAllMocks();
        mockCloseActiveScene.mockReturnValue(false);
        delete mockParams.id;
        delete mockParams.view;
        calendarResponse = [ownerCalendar];
        mockCachedCalendarResponse = null;
        mockScreenFocused = true;
        mockGetScheduleCalendarMembers.mockResolvedValue([]);
        mockRecoverDepartureAlarmsAfterMutation.mockResolvedValue(undefined);
        jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    });

    afterEach(async () => {
        await act(async () => renderer?.unmount());
        renderer = undefined;
        jest.restoreAllMocks();
    });

    async function renderScreen(): Promise<void> {
        const calendarLoad = deferred<ScheduleCalendar[]>();
        mockGetScheduleCalendars.mockReturnValueOnce(calendarLoad.promise);
        await act(() => {
            renderer = TestRenderer.create(<ScheduleCalendarsScreen />);
        });
        await act(async () => {
            calendarLoad.resolve(calendarResponse);
            await calendarLoad.promise;
        });
        for (let attempt = 0; attempt < 6; attempt += 1) {
            await act(async () => {
                await Promise.resolve();
            });
        }
    }

    async function openCalendarList() {
        const selector = renderer!.root.findByProps({ accessibilityHint: "다른 캘린더를 선택하거나 새로 만들어요" });
        expect(selector.props.disabled).toBe(false);
        await act(async () => selector.props.onPress());
    }

    async function selectCalendar(title: string) {
        await openCalendarList();
        await act(async () => findPressableByText(renderer!.root, title).props.onPress());
    }

    const memberList = () => renderer!.root.findByProps({ testID: "calendar-members-toggle" });
    const toggleMembers = () => act(async () => memberList().props.onPress());

    it("멤버 수와 초대는 남기고 명단은 접어 두며 다시 열 때 권한 편집을 초기화한다", async () => {
        const editors = Array.from({ length: 11 }, (_, index) => ({
            ...familyMember, id: 72 + index, memberId: 2 + index, name: `동료 ${index + 1}`, role: "EDITOR" as const,
        }));
        mockGetScheduleCalendarMembers.mockResolvedValue([familyMember, ...editors]);
        await renderScreen();
        const root = renderer!.root;
        expect(memberList().props.accessibilityLabel).toBe("멤버 12명");
        expect(memberList().props.accessibilityState.expanded).toBe(false);
        expect(getRenderedText(root)).not.toContain("동료 11");
        expect(root.findByProps({ accessibilityLabel: "가족 멤버 초대" }).props.disabled).toBe(false);
        await toggleMembers();
        expect(memberList().props.accessibilityState.expanded).toBe(true);
        expect(getRenderedText(root)).toContain("동료 11");
        const lastMember = () => root.findByProps({ accessibilityLabel: "동료 11, 편집, 권한 관리" });
        await act(async () => lastMember().props.onPress());
        expect(getRenderedText(root)).toContain("소유권 이전");
        await toggleMembers();
        expect(getRenderedText(root)).not.toMatch(/동료 11|소유권 이전/);
        await toggleMembers();
        expect(lastMember().props.accessibilityState.expanded).toBe(false);
        expect(mockGetScheduleCalendarMembers).toHaveBeenCalledTimes(1);
    });

    it("다른 캘린더를 고르면 명단이 닫히고 보기 전용 멤버에게는 초대와 권한 관리가 없다", async () => {
        calendarResponse = [ownerCalendar, { ...secondOwnerCalendar, myRole: "VIEWER" }];
        mockGetScheduleCalendarMembers.mockResolvedValueOnce([familyMember]).mockResolvedValueOnce([workMember]);
        await renderScreen();
        await toggleMembers();
        await selectCalendar(secondOwnerCalendar.title);
        await flushMicrotasks();
        const root = renderer!.root;
        expect(memberList().props.accessibilityState.expanded).toBe(false);
        expect(root.findAllByProps({ accessibilityLabel: "업무 멤버 초대" })).toHaveLength(0);
        await toggleMembers();
        expect(getRenderedText(root)).toContain(workMember.name);
        expect(getRenderedText(root)).not.toContain(familyMember.name);
        expect(root.findByProps({ accessibilityLabel: "업무 멤버, 소유자" }).props.disabled).toBe(true);
    });

    it("소유자가 멤버의 역할을 고르고 저장해야 공동 소유자로 변경된다", async () => {
        const editor = { ...familyMember, id: 72, role: "EDITOR" as const, name: "서연", memberId: 2 };
        mockGetScheduleCalendarMembers.mockResolvedValue([familyMember, editor]);
        jest.mocked(updateScheduleCalendarMember).mockResolvedValueOnce({ ...editor, role: "CO_OWNER" });
        await renderScreen();
        await toggleMembers();
        const root = renderer!.root;
        await act(async () => root.findByProps({ accessibilityLabel: "서연, 편집, 권한 관리" }).props.onPress());
        await act(async () => root.findByProps({ accessibilityLabel: "공동 소유자" }).props.onPress());
        expect(updateScheduleCalendarMember).not.toHaveBeenCalled();
        expect(getRenderedText(root)).toContain("소유권 이전");
        await act(async () => findPressableByText(root, "권한 저장").props.onPress());
        expect(updateScheduleCalendarMember).toHaveBeenCalledWith(7, 2, { role: "CO_OWNER" });
        expect(root.findByProps({ accessibilityLabel: "서연, 공동 소유자, 권한 관리" }).props.accessibilityState.expanded).toBe(false);
    });

    it("공동 소유자는 일반 멤버만 관리할 수 있고 공개 범위와 소유권은 변경할 수 없다", async () => {
        calendarResponse = [{ ...ownerCalendar, myRole: "CO_OWNER", defaultContentMode: "SCHEDULE_ONLY" }];
        mockGetScheduleCalendarMembers.mockResolvedValue([familyMember,
            { ...familyMember, id: 72, role: "EDITOR", name: "서연", memberId: 2 },
            { ...familyMember, id: 73, role: "CO_OWNER", name: "지우", memberId: 3 }]);
        await renderScreen();
        await toggleMembers();
        const root = renderer!.root;
        expect(root.findByProps({ accessibilityLabel: "지우, 공동 소유자" }).props.disabled).toBe(true);
        expect(root.findByProps({ accessibilityLabel: "가족 멤버, 소유자" }).props.disabled).toBe(true);
        expect(root.findByProps({ accessibilityLabel: "가족 멤버 초대" })).toBeDefined();
        await act(async () => root.findByProps({ accessibilityLabel: "서연, 편집, 권한 관리" }).props.onPress());
        expect(root.findAllByProps({ accessibilityLabel: "공동 소유자" })).toHaveLength(0);
        expect(getRenderedText(root)).toContain("멤버 내보내기");
        expect(getRenderedText(root)).toContain("내 경로는 나만 볼 수 있어요");
        expect(getRenderedText(root)).not.toMatch(/소유권 이전|캘린더 보관|경로 설정 알림/);
        expect(root.findAllByProps({ accessibilityLabel: "일정과 경로" })).toHaveLength(0);
    });

    it("새 캘린더는 색상과 공유 범위를 한 번에 하나씩 열고 선택한 값으로 한 번만 만든다", async () => {
        const creation = deferred<ScheduleCalendar>();
        jest.mocked(createScheduleCalendar).mockReturnValueOnce(creation.promise);
        await renderScreen();
        const root = renderer!.root;
        const field = (accessibilityLabel: string) => root.findByProps({ accessibilityLabel });
        const press = async (label: string) => act(async () => field(label).props.onPress());
        await openCalendarList();
        expect(field("새 캘린더 만들기").props.accessibilityState.expanded).toBe(false);
        expect(root.findAllByProps({ accessibilityLabel: "새 캘린더 이름" })).toHaveLength(0);
        await press("새 캘린더 만들기");
        expect(field("새 캘린더 만들기").props.accessibilityState.expanded).toBe(true);
        expect(field("공유 캘린더 추가").props.disabled).toBe(true);
        expect(field("표시 색상").props.accessibilityValue.text).toBe("파랑");
        expect(field("공유 범위").props.accessibilityValue.text).toBe("일정만");
        expect(root.findAllByProps({ accessibilityLabel: "보라 색상" })).toHaveLength(0);
        expect(root.findAllByProps({ accessibilityLabel: "일정만" })).toHaveLength(0);

        await press("표시 색상");
        expect(field("파랑 색상").props.accessibilityState.selected).toBe(true);
        await press("공유 범위");
        expect(root.findAllByProps({ accessibilityLabel: "파랑 색상" })).toHaveLength(0);
        expect(field("일정만").props.accessibilityState.selected).toBe(true);
        await press("일정과 경로");
        expect(field("공유 범위").props.accessibilityValue.text).toBe("일정과 경로");
        await press("표시 색상");
        expect(root.findAllByProps({ accessibilityLabel: "일정만" })).toHaveLength(0);
        await press("보라 색상");
        expect(field("표시 색상").props.accessibilityValue.text).toBe("보라");
        await act(async () => field("새 캘린더 이름").props.onChangeText("  업무  "));
        expect(field("공유 캘린더 추가").props.disabled).toBe(false);

        await act(async () => {
            field("새 캘린더 이름").props.onSubmitEditing();
            field("공유 캘린더 추가").props.onPress();
        });
        expect(createScheduleCalendar).toHaveBeenCalledTimes(1);
        expect(createScheduleCalendar).toHaveBeenCalledWith({
            title: "업무", color: "#AF52DE", defaultContentMode: "SCHEDULE_AND_TRAVEL",
        });
        expect(field("새 캘린더 이름").props.editable).toBe(false);
        expect(field("표시 색상").props.disabled).toBe(true);
        expect(field("공유 범위").props.disabled).toBe(true);
        expect(field("공유 캘린더 추가").props.accessibilityState).toMatchObject({ disabled: true, busy: true });
        await act(async () => {
            creation.resolve(secondOwnerCalendar);
            await creation.promise;
        });
        expect(root.findAllByProps({ accessibilityLabel: "새 캘린더 만들기" })).toHaveLength(0);
        expect(root.findAllByProps({ accessibilityLabel: "새 캘린더 이름" })).toHaveLength(0);
        expect(field("업무, 소유자, 1명").props.accessibilityState.selected).toBe(true);
    });

    it.each([false, true])("shows list recovery after a failed load (focused=%s)", async (focused) => {
        if (focused) Object.assign(mockParams, { id: "7", view: "calendar" });
        mockGetScheduleCalendars
            .mockRejectedValueOnce(new Error("503"))
            .mockResolvedValueOnce([ownerCalendar]);
        await act(async () => {
            renderer = TestRenderer.create(<ScheduleCalendarsScreen />);
        });
        const root = renderer!.root;
        const readText = () => root.findAllByType(Text)
            .map(node => React.Children.toArray(node.props.children).join("")).join("\n");
        expect(readText()).toContain("공유 캘린더를 불러오지 못했어요.");
        expect(readText()).not.toContain("공유 캘린더가 없어요");
        expect(readText()).not.toContain("이 공유 캘린더를 열 수 없어요.");
        expect(Alert.alert).not.toHaveBeenCalled();
        expect(mockGetScheduleCalendarMembers).not.toHaveBeenCalled();

        await act(async () => {
            await root.findByProps({ accessibilityLabel: "공유 캘린더 목록 다시 불러오기" }).props.onPress();
        });
        await flushMicrotasks();
        expect(readText()).not.toContain("공유 캘린더를 불러오지 못했어요.");
        expect(readText()).toContain(ownerCalendar.title);
        expect(mockGetScheduleCalendarMembers).toHaveBeenCalledWith(ownerCalendar.id);
    });

    it("keeps the last verified calendar rows visible when refresh fails", async () => {
        await renderScreen();
        mockGetScheduleCalendars.mockRejectedValueOnce(new Error("503"));
        const root = renderer!.root;
        await act(async () => {
            await root.findByProps({ accessibilityLabel: "공유 캘린더 새로고침" }).props.onPress();
        });
        expect(findPressableByText(root, ownerCalendar.title)).toBeDefined();
        expect(root.findByProps({ accessibilityLabel: "공유 캘린더 목록 다시 불러오기" })).toBeDefined();
        expect(root.findAllByProps({ accessibilityLabel: "캘린더 설정 불러오는 중" })).toHaveLength(0);
    });

    it("shows loading for a requested calendar absent from the cached list", async () => {
        Object.assign(mockParams, { id: "7", view: "calendar" });
        mockCachedCalendarResponse = [secondOwnerCalendar];
        const load = deferred<ScheduleCalendar[]>();
        mockGetScheduleCalendars.mockReturnValueOnce(load.promise);
        await act(async () => {
            renderer = TestRenderer.create(<ScheduleCalendarsScreen />);
        });
        const root = renderer!.root;
        expect(root.findByProps({ accessibilityLabel: "캘린더 불러오는 중" })).toBeDefined();
        expect(mockGetScheduleCalendarMembers).not.toHaveBeenCalled();
        await act(async () => load.resolve([ownerCalendar, secondOwnerCalendar]));
        await flushMicrotasks();
        expect(root.findAllByProps({ accessibilityLabel: "캘린더 불러오는 중" })).toHaveLength(0);
        expect(mockGetScheduleCalendarMembers).toHaveBeenCalledWith(ownerCalendar.id);
    });

    it("returns to the previous mounted scene without resetting to the root calendar", async () => {
        mockCloseActiveScene.mockReturnValue(true);
        await renderScreen();
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "뒤로 가기" }).props.onPress();
        });
        expect(mockCloseActiveScene).toHaveBeenCalledTimes(1);
        expect(mockRunWithTransitionShell).not.toHaveBeenCalled();
        expect(mockRouterReplace).not.toHaveBeenCalled();
    });

    it("falls back to the calendar root when opened directly without router history", async () => {
        await renderScreen();
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "뒤로 가기" }).props.onPress();
        });
        expect(mockCloseActiveScene).toHaveBeenCalledTimes(1);
        expect(mockRouterReplace).toHaveBeenCalledWith("/schedule");
    });

    it("keeps the selected calendar as the category screen's return destination", async () => {
        calendarResponse = [ownerCalendar, secondOwnerCalendar];
        await renderScreen();
        const root = renderer!.root;
        await selectCalendar("업무");
        await act(async () => {
            root.findByProps({ accessibilityLabel: "업무 카테고리 관리" }).props.onPress();
        });
        expect(mockRouterPush).toHaveBeenCalledWith({
            pathname: "/schedule/categories",
            params: { calendarId: "8", calendarTitle: "업무", returnTo: "calendar-stack" },
        });
    });

    it("uses router history when the calendar manager is already a routed screen", async () => {
        await renderScreen();
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "가족 카테고리 관리" }).props.onPress();
        });
        expect(mockRouterPush).toHaveBeenCalledWith({
            pathname: "/schedule/categories",
            params: { calendarId: "7", calendarTitle: "가족", returnTo: "calendar-stack" },
        });
    });

    it("keeps a rename draft per calendar and only saves a changed name", async () => {
        calendarResponse = [ownerCalendar, secondOwnerCalendar];
        mockUpdateScheduleCalendar.mockResolvedValue({ ...ownerCalendar, title: "가족 모임" });
        await renderScreen();
        const root = renderer!.root;
        expect(root.findAllByProps({ accessibilityLabel: "캘린더 이름" })).toHaveLength(0);
        const edit = () => root.findByProps({ accessibilityLabel: "캘린더 이름 수정" });
        const input = () => root.findByProps({ accessibilityLabel: "캘린더 이름" });
        const save = () => root.findByProps({ accessibilityLabel: "캘린더 이름 저장" });
        await act(async () => edit().props.onPress());
        expect(save().props.disabled).toBe(true);
        await act(async () => input().props.onChangeText("  가족 모임  "));
        expect(save().props.disabled).toBe(false);

        await selectCalendar("업무");
        expect(root.findAllByProps({ accessibilityLabel: "캘린더 이름" })).toHaveLength(0);
        await selectCalendar("가족");
        expect(input().props.value).toBe("  가족 모임  ");
        await act(async () => save().props.onPress());
        expect(mockUpdateScheduleCalendar).toHaveBeenCalledWith(7, { title: "가족 모임" });
        expect(root.findAllByProps({ accessibilityLabel: "캘린더 이름" })).toHaveLength(0);
    });

    it("waits for the calendar manager route to focus before loading its list and members", async () => {
        mockScreenFocused = false;
        mockGetScheduleCalendars.mockResolvedValue([ownerCalendar]);
        await act(async () => {
            renderer = TestRenderer.create(<ScheduleCalendarsScreen />);
        });
        await flushMicrotasks();
        expect(mockGetScheduleCalendars).not.toHaveBeenCalled();
        expect(mockGetScheduleCalendarMembers).not.toHaveBeenCalled();
        await act(async () => {
            mockScreenFocused = true;
            renderer!.update(<ScheduleCalendarsScreen />);
        });
        await flushMicrotasks();
        expect(mockGetScheduleCalendars).toHaveBeenCalledTimes(1);
        expect(mockGetScheduleCalendarMembers).toHaveBeenCalledWith(ownerCalendar.id);
    });

    it("does not issue background calendar or member requests", async () => {
        mockScreenFocused = false;
        mockCachedCalendarResponse = [ownerCalendar];
        mockGetScheduleCalendars.mockResolvedValue([ownerCalendar]);
        await act(async () => {
            renderer = TestRenderer.create(<ScheduleCalendarsScreen />);
        });
        await flushMicrotasks();
        expect(mockGetScheduleCalendars).not.toHaveBeenCalled();
        expect(mockGetScheduleCalendarMembers).not.toHaveBeenCalled();
        expect(Alert.alert).not.toHaveBeenCalled();
    });

    it("validates restored calendar ids before requesting members", async () => {
        mockCachedCalendarResponse = [ownerCalendar];
        const list = deferred<ScheduleCalendar[]>();
        mockGetScheduleCalendars.mockReturnValue(list.promise);
        mockGetScheduleCalendarMembers.mockResolvedValue([workMember]);
        await act(async () => {
            renderer = TestRenderer.create(<ScheduleCalendarsScreen />);
        });
        await flushMicrotasks();
        expect(mockGetScheduleCalendarMembers).not.toHaveBeenCalled();
        await act(async () => {
            list.resolve([secondOwnerCalendar]);
            await list.promise;
        });
        await flushMicrotasks();
        expect(mockGetScheduleCalendarMembers).toHaveBeenCalledWith(secondOwnerCalendar.id);
        expect(mockGetScheduleCalendarMembers).not.toHaveBeenCalledWith(ownerCalendar.id);
        expect(Alert.alert).not.toHaveBeenCalled();
    });

    it("ignores a member failure after blur and revalidates on focus", async () => {
        const members = deferred<ScheduleCalendarMember[]>();
        mockGetScheduleCalendarMembers.mockReturnValue(members.promise);
        await renderScreen();
        expect(mockGetScheduleCalendarMembers).toHaveBeenCalledWith(ownerCalendar.id);
        await act(async () => {
            mockScreenFocused = false;
            renderer!.update(<ScheduleCalendarsScreen />);
        });
        jest.mocked(Alert.alert).mockClear();
        await act(async () => {
            members.reject(new Error("공유 캘린더가 존재하지 않습니다."));
            await members.promise.catch(() => undefined);
        });
        await flushMicrotasks();
        expect(Alert.alert).not.toHaveBeenCalled();
        mockGetScheduleCalendars.mockResolvedValue([ownerCalendar]);
        mockGetScheduleCalendarMembers.mockResolvedValue([familyMember]);
        await act(async () => {
            mockScreenFocused = true;
            renderer!.update(<ScheduleCalendarsScreen />);
        });
        await flushMicrotasks();
        expect(mockGetScheduleCalendarMembers).toHaveBeenCalledTimes(2);
        await toggleMembers();
        expect(getRenderedText(renderer!.root)).toContain(familyMember.name);
    });

    it("ignores a calendar-list failure after unmount", async () => {
        const list = deferred<ScheduleCalendar[]>();
        mockGetScheduleCalendars.mockReturnValue(list.promise);
        await act(async () => {
            renderer = TestRenderer.create(<ScheduleCalendarsScreen />);
        });
        await act(async () => renderer!.unmount());
        renderer = undefined;
        await act(async () => {
            list.reject(new Error("offline"));
            await list.promise.catch(() => undefined);
        });
        await flushMicrotasks();
        expect(Alert.alert).not.toHaveBeenCalled();
    });

    it("still reports a current focused member failure", async () => {
        mockGetScheduleCalendarMembers.mockRejectedValue(new Error("active member failure"));
        await renderScreen();
        expect(Alert.alert).toHaveBeenCalledWith("멤버 목록을 불러오지 못했어요", "잠시 후 다시 시도해 주세요.");
    });

    function scopeConfirmation() {
        const prompts = jest.mocked(Alert.alert).mock.calls.filter(
            ([title]) => title === "모든 멤버의 공유 범위를 바꿀까요?",
        );
        expect(prompts).toHaveLength(1);
        expect(mockUpdateScheduleCalendar).not.toHaveBeenCalled();
        return prompts[0][2]!;
    }

    async function confirmScope() {
        const change = scopeConfirmation().find(button => button.text === "공유 범위 변경")!;
        await act(async () => { change.onPress?.(); });
        expect(mockUpdateScheduleCalendar).toHaveBeenCalledTimes(1);
    }

    it("keeps the current scope on cancellation", async () => {
        await renderScreen();
        const option = findPressableByText(renderer!.root, "일정만", node => node.props.accessibilityState?.selected === false);
        await act(async () => { option.props.onPress(); });
        const cancel = scopeConfirmation().find(button => button.style === "cancel")!;
        act(() => { cancel.onPress?.(); });
        expect(mockUpdateScheduleCalendar).not.toHaveBeenCalled();
        expect(mockRecoverDepartureAlarmsAfterMutation).not.toHaveBeenCalled();
        jest.mocked(Alert.alert).mockClear();
        await act(async () => { option.props.onPress(); });
        scopeConfirmation();
    });

    it("recovers once after travel sharing is downgraded", async () => {
        mockUpdateScheduleCalendar.mockResolvedValue({
            ...ownerCalendar,
            defaultContentMode: "SCHEDULE_ONLY",
        });
        await renderScreen();

        const scheduleOnlyOption = findPressableByText(
            renderer!.root,
            "일정만",
            (node) => node.props.accessibilityState?.selected === false,
        );
        await act(async () => {
            await scheduleOnlyOption.props.onPress();
            await Promise.resolve();
        });
        await confirmScope();

        expect(mockUpdateScheduleCalendar).toHaveBeenCalledWith(7, {
            defaultContentMode: "SCHEDULE_ONLY",
        });
        expect(mockRecoverDepartureAlarmsAfterMutation).toHaveBeenCalledTimes(1);
        expect(mockUpdateScheduleCalendar.mock.invocationCallOrder[0])
            .toBeLessThan(mockRecoverDepartureAlarmsAfterMutation.mock.invocationCallOrder[0]);
    });

    it("does not recover when a calendar mode mutation fails", async () => {
        mockUpdateScheduleCalendar.mockRejectedValue(new Error("mode failed"));
        await renderScreen();

        const scheduleOnlyOption = findPressableByText(
            renderer!.root,
            "일정만",
            (node) => node.props.accessibilityState?.selected === false,
        );
        await act(async () => {
            scheduleOnlyOption.props.onPress();
            await Promise.resolve();
            await Promise.resolve();
        });
        await confirmScope();

        expect(mockRecoverDepartureAlarmsAfterMutation).not.toHaveBeenCalled();
    });

    it("keeps a saved sharing scope after switching calendars and sends only one pending request", async () => {
        calendarResponse = [ownerCalendar, secondOwnerCalendar];
        const update = deferred<ScheduleCalendar>();
        mockUpdateScheduleCalendar.mockReturnValue(update.promise);
        await renderScreen();

        const chooseScope = () => renderer!.root.findAllByProps({
            accessibilityLabel: "일정만",
        }).find(node => typeof node.props.onPress === "function")!;
        const action = chooseScope().props.onPress;
        await act(async () => { action(); action(); });
        await confirmScope();
        expect(chooseScope().props.accessibilityState).toMatchObject({ disabled: true, busy: true });

        await selectCalendar(secondOwnerCalendar.title);
        await flushMicrotasks();
        await act(async () => {
            update.resolve({ ...ownerCalendar, defaultContentMode: "SCHEDULE_ONLY" });
            await update.promise;
        });
        await flushMicrotasks();
        expect(chooseScope().props.accessibilityState.selected).toBe(false);

        await selectCalendar(ownerCalendar.title);
        await flushMicrotasks();
        expect(chooseScope().props.accessibilityState).toMatchObject({ selected: true, disabled: false });
        expect(mockUpdateScheduleCalendar).toHaveBeenCalledTimes(1);
    });

    it("uses the saved reminder for its calendar after switching during a request", async () => {
        calendarResponse = [{ ...ownerCalendar, myRole: "VIEWER" }, secondOwnerCalendar];
        const update = deferred<ScheduleCalendarMember>();
        mockUpdateMyScheduleCalendarPreferences.mockReturnValue(update.promise);
        await renderScreen();
        const reminder = () => renderer!.root.findAllByProps({ accessibilityLabel: "경로 설정 알림" })
            .find(node => typeof node.props.onValueChange === "function")!;
        await act(async () => { void reminder().props.onValueChange(false); });
        expect(reminder().props.accessibilityState).toMatchObject({ disabled: true, busy: true });
        await selectCalendar(secondOwnerCalendar.title);
        await flushMicrotasks();
        await act(async () => {
            update.resolve({ ...familyMember, routeReminderEnabled: false });
            await update.promise;
        });
        expect(reminder().props.value).toBe(true);

        await selectCalendar(ownerCalendar.title);
        await flushMicrotasks();
        expect(reminder().props.value).toBe(false);
        expect(mockUpdateMyScheduleCalendarPreferences).toHaveBeenCalledWith(ownerCalendar.id, false);
    });

    it("does not recover when travel sharing is upgraded", async () => {
        calendarResponse = [{
            ...ownerCalendar,
            defaultContentMode: "SCHEDULE_ONLY",
        }];
        mockUpdateScheduleCalendar.mockResolvedValue(ownerCalendar);
        await renderScreen();

        const scheduleAndTravelOptions = renderer!.root.findAll((node) => (
            typeof node.props.onPress === "function"
            && node.props.accessibilityState?.selected === false
            && getRenderedText(node).includes("일정과 경로")
        ));
        const selectedCalendarOption = scheduleAndTravelOptions[scheduleAndTravelOptions.length - 1];
        expect(selectedCalendarOption).toBeDefined();
        await act(async () => {
            await selectedCalendarOption.props.onPress();
            await Promise.resolve();
        });
        await confirmScope();

        expect(mockUpdateScheduleCalendar).toHaveBeenCalledWith(7, {
            defaultContentMode: "SCHEDULE_AND_TRAVEL",
        });
        expect(mockRecoverDepartureAlarmsAfterMutation).not.toHaveBeenCalled();
    });

    it("recovers once after an owner archives a calendar", async () => {
        mockArchiveScheduleCalendar.mockResolvedValue(undefined);
        await renderScreen();

        await act(async () => {
            findPressableByText(renderer!.root, "캘린더 보관").props.onPress();
        });
        const confirmation = jest.mocked(Alert.alert).mock.calls.find(
            ([title]) => title === "캘린더 보관",
        );
        await act(async () => {
            await confirmation?.[2]?.[1]?.onPress?.();
        });

        expect(mockArchiveScheduleCalendar).toHaveBeenCalledWith(7);
        expect(mockRecoverDepartureAlarmsAfterMutation).toHaveBeenCalledTimes(1);
    });

    it("recovers once after a member leaves a calendar", async () => {
        calendarResponse = [{
            ...ownerCalendar,
            myRole: "VIEWER",
        }];
        mockLeaveScheduleCalendar.mockResolvedValue(undefined);
        await renderScreen();

        await act(async () => {
            findPressableByText(renderer!.root, "캘린더 나가기").props.onPress();
        });
        const confirmation = jest.mocked(Alert.alert).mock.calls.find(
            ([title]) => title === "캘린더 나가기",
        );
        await act(async () => {
            await confirmation?.[2]?.[1]?.onPress?.();
        });

        expect(mockLeaveScheduleCalendar).toHaveBeenCalledWith(7);
        expect(mockRecoverDepartureAlarmsAfterMutation).toHaveBeenCalledTimes(1);
    });

    it("does not recover when leaving a calendar fails", async () => {
        calendarResponse = [{
            ...ownerCalendar,
            myRole: "VIEWER",
        }];
        mockLeaveScheduleCalendar.mockRejectedValue(new Error("leave failed"));
        await renderScreen();

        await act(async () => {
            findPressableByText(renderer!.root, "캘린더 나가기").props.onPress();
        });
        const confirmation = jest.mocked(Alert.alert).mock.calls.find(
            ([title]) => title === "캘린더 나가기",
        );
        await act(async () => {
            await confirmation?.[2]?.[1]?.onPress?.();
        });

        expect(mockLeaveScheduleCalendar).toHaveBeenCalledWith(7);
        expect(mockRecoverDepartureAlarmsAfterMutation).not.toHaveBeenCalled();
        expect(Alert.alert).toHaveBeenCalledWith(
            "캘린더에서 나가지 못했어요",
            "잠시 후 다시 시도해 주세요.",
        );
    });

    it("does not recover when calendar archival fails", async () => {
        mockArchiveScheduleCalendar.mockRejectedValue(new Error("archive failed"));
        await renderScreen();

        await act(async () => {
            findPressableByText(renderer!.root, "캘린더 보관").props.onPress();
        });
        const confirmation = jest.mocked(Alert.alert).mock.calls.find(
            ([title]) => title === "캘린더 보관",
        );
        await act(async () => {
            await confirmation?.[2]?.[1]?.onPress?.();
        });

        expect(mockRecoverDepartureAlarmsAfterMutation).not.toHaveBeenCalled();
        expect(Alert.alert).toHaveBeenCalledWith(
            "캘린더를 보관하지 못했어요",
            "잠시 후 다시 시도해 주세요.",
        );
    });

    it("opens the requested invitation calendar instead of a stale cached calendar", async () => {
        mockParams.id = String(secondOwnerCalendar.id);
        mockCachedCalendarResponse = [ownerCalendar];
        calendarResponse = [ownerCalendar, secondOwnerCalendar];
        mockGetScheduleCalendarMembers.mockImplementation((calendarId: number) => (
            Promise.resolve(calendarId === secondOwnerCalendar.id ? [workMember] : [familyMember])
        ));

        await renderScreen();

        const selectedRows = renderer!.root.findAll((node) => (
            typeof node.props.onPress === "function"
            && node.props.accessibilityState?.selected === true
            && getRenderedText(node).includes(secondOwnerCalendar.title)
        ));
        expect(selectedRows).toHaveLength(1);
        await toggleMembers();
        expect(getRenderedText(renderer!.root)).toContain(workMember.name);
        expect(getRenderedText(renderer!.root)).not.toContain(familyMember.name);
        expect(mockGetScheduleCalendarMembers).not.toHaveBeenCalledWith(ownerCalendar.id);
        expect(mockGetScheduleCalendarMembers).toHaveBeenCalledWith(secondOwnerCalendar.id);
    });

    it("keeps settings locked to the selected calendar and ignores stale member responses", async () => {
        calendarResponse = [ownerCalendar, secondOwnerCalendar];
        const familyMembersLoad = deferred<ScheduleCalendarMember[]>();
        const workMembersLoad = deferred<ScheduleCalendarMember[]>();
        mockGetScheduleCalendarMembers.mockImplementation((calendarId: number) => (
            calendarId === ownerCalendar.id
                ? familyMembersLoad.promise
                : workMembersLoad.promise
        ));
        mockArchiveScheduleCalendar.mockResolvedValue(undefined);
        await renderScreen();

        await selectCalendar(secondOwnerCalendar.title);

        expect(renderer!.root.findAll((node) => (
            typeof node.props.onPress === "function"
            && getRenderedText(node).includes("캘린더 보관")
        ))).toHaveLength(0);
        expect(renderer!.root.findByProps({
            accessibilityLabel: `${secondOwnerCalendar.title} 설정 불러오는 중`,
        })).toBeDefined();

        await act(async () => {
            workMembersLoad.resolve([workMember]);
            await workMembersLoad.promise;
        });
        await flushMicrotasks();

        await toggleMembers();
        expect(getRenderedText(renderer!.root)).toContain(workMember.name);
        expect(getRenderedText(renderer!.root)).not.toContain(familyMember.name);

        await act(async () => {
            familyMembersLoad.resolve([familyMember]);
            await familyMembersLoad.promise;
        });
        await flushMicrotasks();

        expect(getRenderedText(renderer!.root)).toContain(workMember.name);
        expect(getRenderedText(renderer!.root)).not.toContain(familyMember.name);

        await act(async () => {
            findPressableByText(renderer!.root, "캘린더 보관").props.onPress();
        });
        const confirmation = jest.mocked(Alert.alert).mock.calls.find(
            ([title]) => title === "캘린더 보관",
        );
        await act(async () => {
            await confirmation?.[2]?.[1]?.onPress?.();
        });

        expect(mockArchiveScheduleCalendar).toHaveBeenCalledTimes(1);
        expect(mockArchiveScheduleCalendar).toHaveBeenCalledWith(secondOwnerCalendar.id);
    });

    it("rejects a stale detail handler and deduplicates archive confirmation and execution", async () => {
        calendarResponse = [ownerCalendar, secondOwnerCalendar];
        const workMembersLoad = deferred<ScheduleCalendarMember[]>();
        mockGetScheduleCalendarMembers.mockImplementation((calendarId: number) => (
            calendarId === ownerCalendar.id
                ? Promise.resolve([familyMember])
                : workMembersLoad.promise
        ));
        const archiveLoad = deferred<void>();
        mockArchiveScheduleCalendar.mockReturnValue(archiveLoad.promise);
        await renderScreen();

        const staleArchiveHandler = findPressableByText(
            renderer!.root,
            "캘린더 보관",
        ).props.onPress;
        const staleModeHandler = findPressableByText(
            renderer!.root,
            "일정만",
            (node) => node.props.accessibilityState?.selected === false,
        ).props.onPress;
        await selectCalendar(secondOwnerCalendar.title);
        jest.mocked(Alert.alert).mockClear();

        await act(async () => {
            staleArchiveHandler();
            staleModeHandler();
            await Promise.resolve();
        });
        expect(Alert.alert).not.toHaveBeenCalled();
        expect(mockArchiveScheduleCalendar).not.toHaveBeenCalled();
        expect(mockUpdateScheduleCalendar).not.toHaveBeenCalled();

        await act(async () => {
            workMembersLoad.resolve([workMember]);
            await workMembersLoad.promise;
        });
        await flushMicrotasks();

        const currentArchiveButton = findPressableByText(renderer!.root, "캘린더 보관");
        await act(async () => {
            currentArchiveButton.props.onPress();
            currentArchiveButton.props.onPress();
        });
        const confirmations = jest.mocked(Alert.alert).mock.calls.filter(
            ([title]) => title === "캘린더 보관",
        );
        expect(confirmations).toHaveLength(1);

        let firstExecution: Promise<void> | undefined;
        await act(async () => {
            firstExecution = confirmations[0]?.[2]?.[1]?.onPress?.() as Promise<void> | undefined;
            await confirmations[0]?.[2]?.[1]?.onPress?.();
        });
        expect(mockArchiveScheduleCalendar).toHaveBeenCalledTimes(1);
        expect(mockArchiveScheduleCalendar).toHaveBeenCalledWith(secondOwnerCalendar.id);

        await act(async () => {
            archiveLoad.resolve();
            await archiveLoad.promise;
            await firstExecution;
        });
    });
});

function findPressableByText(
    root: ReactTestInstance,
    text: string,
    predicate: (node: ReactTestInstance) => boolean = () => true,
): ReactTestInstance {
    return root.find((node) => (
        typeof node.props.onPress === "function"
        && predicate(node)
        && getRenderedText(node).includes(text)
    ));
}

function getRenderedText(node: ReactTestInstance): string {
    return node.children.map((child) => (
        typeof child === "string" ? child : getRenderedText(child)
    )).join("");
}

function deferred<T>(): {
    promise: Promise<T>;
    resolve: (value: T) => void;
    reject: (reason: unknown) => void;
} {
    let resolve: (value: T) => void = () => undefined;
    let reject: (reason: unknown) => void = () => undefined;
    const promise = new Promise<T>((next, fail) => {
        resolve = next;
        reject = fail;
    });
    return { promise, resolve, reject };
}

async function flushMicrotasks(): Promise<void> {
    for (let attempt = 0; attempt < 6; attempt += 1) {
        await act(async () => {
            await Promise.resolve();
        });
    }
}
