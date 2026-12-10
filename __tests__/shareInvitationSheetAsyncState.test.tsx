import React from "react";
import { Share, Text, TextInput } from "react-native";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";

import ShareInvitationSheet from "../src/modules/schedule/components/share/ShareInvitationSheet";
import { createCalendarShare, createCalendarShareInvitation, createScheduleShare, createScheduleShareInvitation, getScheduleShareInvitations } from "../src/api/scheduleSharing";
import type { ScheduleShare, ScheduleShareInvitation } from "../src/api/scheduleSharing";
import { ThemeProvider } from "../src/modules/theme/ThemeContext";

jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("expo-linking", () => ({ createURL: (path: string) => `nolate://${path}` }));
jest.mock("react-native-safe-area-context", () => ({
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock("react-native-reanimated", () => {
    const { View } = require("react-native");
    const transition = {
        springify() { return this; },
        damping() { return this; },
        stiffness() { return this; },
        mass() { return this; },
        overshootClamping() { return this; },
        reduceMotion() { return this; },
    };
    return {
        __esModule: true,
        default: { View },
        LinearTransition: transition,
        ReduceMotion: { System: "system" },
        useReducedMotion: () => true,
    };
});
jest.mock("../src/api/scheduleSharing", () => ({
    createCalendarShare: jest.fn(),
    createCalendarShareInvitation: jest.fn(),
    createCategoryShare: jest.fn(),
    createCategoryShareInvitation: jest.fn(),
    createScheduleShare: jest.fn(),
    createScheduleShareInvitation: jest.fn(),
    getCategoryShareInvitations: jest.fn(async () => []),
    getCalendarShareInvitations: jest.fn(async () => []),
    getScheduleShareInvitations: jest.fn(),
    revokeCategoryShareInvitation: jest.fn(),
    revokeScheduleShareInvitation: jest.fn(),
}));
jest.mock("../src/ui/BrandedLoader", () => ({
    __esModule: true,
    default: "BrandedLoader",
}));

const mockGetInvitations = getScheduleShareInvitations as jest.MockedFunction<
    typeof getScheduleShareInvitations
>;

function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (reason: Error) => void;
    const promise = new Promise<T>((next, fail) => { resolve = next; reject = fail; });
    return { promise, resolve, reject };
}

function invitation(
    id: string,
    resourceId: string,
    acceptedCount: number,
    maxAcceptCount: number,
): ScheduleShareInvitation {
    return {
        id,
        resourceType: "SCHEDULE",
        resourceId,
        ownerMemberId: 1,
        permission: "EDITOR",
        status: "PENDING",
        expiresAt: "2026-07-20T12:00:00+09:00",
        acceptedCount,
        maxAcceptCount,
    };
}

describe("ShareInvitationSheet async resource state", () => {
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
    });

    test("이전 일정의 늦은 초대 응답이 새 일정 공유 시트를 덮지 않는다", async () => {
        const first = deferred<ScheduleShareInvitation[]>();
        const second = deferred<ScheduleShareInvitation[]>();
        mockGetInvitations.mockImplementation((resourceId) => (
            resourceId === "schedule-a" ? first.promise : second.promise
        ));

        const renderSheet = (resourceId: string) => (
            <ThemeProvider>
                <ShareInvitationSheet
                    visible
                    resourceType="schedule"
                    resourceId={resourceId}
                    title={resourceId}
                    onClose={jest.fn()}
                />
            </ThemeProvider>
        );

        await act(async () => {
            renderer = TestRenderer.create(renderSheet("schedule-a"));
        });
        await act(async () => {
            renderer!.root.findAll((node) => (
                node.props.accessibilityRole === "tab"
                && typeof node.props.onPress === "function"
            ))[1].props.onPress();
            renderer!.update(renderSheet("schedule-b"));
        });

        await act(async () => {
            second.resolve([invitation("invite-b", "schedule-b", 2, 5)]);
            await second.promise;
        });
        await act(async () => {
            first.resolve([invitation("invite-a", "schedule-a", 1, 1)]);
            await first.promise;
        });

        const textValues = renderer!.root
            .findAllByType(Text)
            .map((node) => React.Children.toArray(node.props.children).join(""));
        expect(textValues.some((value) => value.includes("2/5명 수락"))).toBe(true);
        expect(textValues.some((value) => value.includes("1/1명 수락"))).toBe(false);
    });

    async function renderDirectShare(resourceType: "schedule" | "calendar" | "category" = "schedule") {
        mockGetInvitations.mockResolvedValue([]);
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <ShareInvitationSheet visible resourceType={resourceType} resourceId="schedule-a"
                        title="공유 검토 일정" onClose={jest.fn()} />
                </ThemeProvider>
            );
        });
        const field = () => renderer!.root.findByType(TextInput);
        const button = (label: string) => renderer!.root.findAll((node) => (
            node.props.accessibilityLabel === label && typeof node.props.onPress === "function"
        ))[0];
        const visibleText = () => renderer!.root.findAllByType(Text)
            .map((node) => React.Children.toArray(node.props.children).join("")).join("\n");
        const press = (label: string) => act(async () => { await button(label).props.onPress(); });
        const radios = () => renderer!.root.findAllByProps({ accessibilityRole: "radio" });
        return { field, button, visibleText, press, radios };
    }

    test.each(["calendar", "category"] as const)("%s 직접 공유는 받는 사람이 먼저 나오고 링크 초대에는 수신자 입력이 없다", async resourceType => {
        const { field, press, visibleText } = await renderDirectShare(resourceType);
        const labels = visibleText().split("\n");
        expect(labels.indexOf("받는 사람")).toBeGreaterThanOrEqual(0);
        expect(labels.indexOf("권한")).toBeGreaterThan(labels.indexOf("받는 사람"));
        if (resourceType === "calendar") {
            expect(visibleText()).toContain("일정만 공유해요.");
            expect(labels).not.toContain("캘린더 전체 공유 범위");
        }
        expect(renderer!.root.findAllByType(TextInput)).toHaveLength(1);
        act(() => field().props.onChangeText("user@example.test"));
        await press("링크 초대");
        expect(renderer!.root.findAllByType(TextInput)).toHaveLength(0);
        expect(visibleText()).toContain("유효 기간");
        await press("직접 공유");
        expect(field().props.value).toBe("user@example.test");
    });

    test("캘린더 초대 실패 후 입력과 오류를 유지하고 링크 실패도 다시 시도할 수 있다", async () => {
        const { field, button, press, visibleText } = await renderDirectShare("calendar");
        jest.mocked(createCalendarShare).mockRejectedValueOnce(new Error("받는 사람을 확인해 주세요."));
        act(() => field().props.onChangeText("pilot@example.test"));
        await act(async () => button("공유하기").props.onPress());
        expect(field().props.value).toBe("pilot@example.test");
        expect(visibleText()).toContain("받는 사람을 확인해 주세요.");
        await press("링크 초대");
        jest.mocked(createCalendarShareInvitation).mockRejectedValueOnce(new Error("링크를 만들지 못했어요."));
        await act(async () => button("링크 만들고 공유").props.onPress());
        expect(visibleText()).toContain("링크를 만들지 못했어요.");
        expect(button("링크 만들고 공유").props.disabled).toBeFalsy();
        await press("직접 공유");
        expect(field().props.value).toBe("pilot@example.test");
    });

    test("일정 공유는 받는 사람과 현재 설정만 보이고 권한과 범위를 하나씩 펼친다", async () => {
        const { field, button, press, radios } = await renderDirectShare();
        expect(field().props.accessibilityLabel).toBe("공유 대상 회원 번호 또는 이메일");
        expect(button("공유 권한").props.accessibilityValue.text).toBe("보기만 가능");
        expect(button("공유 범위").props.accessibilityValue.text).toBe("일정만");
        expect(radios()).toHaveLength(0);

        await press("공유 권한");
        expect(button("보기 권한, 이 일정 조회").props.accessibilityState.selected).toBe(true);
        expect(button("편집 권한, 이 일정 수정·삭제")).toBeDefined();
        await press("공유 범위");
        expect(button("편집 권한, 이 일정 수정·삭제")).toBeUndefined();
        expect(button("일정만").props.accessibilityState.selected).toBe(true);
        await press("일정과 경로");
        expect(button("공유 범위").props.accessibilityValue.text).toBe("일정과 경로");
        expect(radios()).toHaveLength(0);

        await press("공유 권한");
        await press("편집 권한, 이 일정 수정·삭제");
        expect(button("공유 권한").props.accessibilityValue.text).toBe("수정·삭제 가능");
        expect(radios()).toHaveLength(0);
        await press("공유 범위");
        await press("링크 초대");
        expect(radios()).toHaveLength(0);
        expect(button("공유 권한").props.accessibilityValue.text).toBe("수정·삭제 가능");
        expect(button("공유 범위").props.accessibilityValue.text).toBe("일정과 경로");
        expect(createScheduleShare).not.toHaveBeenCalled();
        expect(createScheduleShareInvitation).not.toHaveBeenCalled();
    });

    test("링크 초대는 만료 기간과 인원을 요약하고 탭을 바꾸면 선택지를 접는다", async () => {
        const { button, press, radios } = await renderDirectShare();
        expect(button("링크 설정")).toBeUndefined();
        await press("링크 초대");
        expect(button("링크 설정").props.accessibilityValue.text).toBe("3일 · 1명까지");
        expect(radios()).toHaveLength(0);
        await press("링크 설정");
        for (const label of ["24시간", "3일", "7일", "1명", "5명", "10명"]) {
            expect(button(label).props.accessibilityState.selected).toBe(label === "3일" || label === "1명");
        }
        await press("공유 권한");
        expect(button("3일")).toBeUndefined();
        expect(button("보기 권한, 이 일정 조회")).toBeDefined();
        await press("직접 공유");
        expect(button("링크 설정")).toBeUndefined();
        expect(radios()).toHaveLength(0);
        await press("링크 초대");
        expect(radios()).toHaveLength(0);
        expect(createScheduleShare).not.toHaveBeenCalled();
        expect(createScheduleShareInvitation).not.toHaveBeenCalled();
    });

    test("다른 일정을 열면 이전 편집 권한과 링크 제한이 기본값으로 돌아온다", async () => {
        const { button, press, radios } = await renderDirectShare();
        await press("공유 권한");
        await press("편집 권한, 이 일정 수정·삭제");
        await press("링크 초대");
        await press("링크 설정");
        await press("7일");
        await press("10명");
        expect(button("링크 설정").props.accessibilityValue.text).toBe("7일 · 10명까지");
        await act(async () => {
            renderer!.update(
                <ThemeProvider>
                    <ShareInvitationSheet visible resourceType="schedule" resourceId="schedule-b"
                        title="두 번째 일정" onClose={jest.fn()} />
                </ThemeProvider>
            );
        });
        expect(button("공유 권한").props.accessibilityValue.text).toBe("보기만 가능");
        expect(button("링크 설정").props.accessibilityValue.text).toBe("3일 · 1명까지");
        expect(radios()).toHaveLength(0);
    });

    test("직접 공유 중 발생한 초대 조회 오류는 링크 탭에서 다시 시도할 수 있다", async () => {
        mockGetInvitations.mockRejectedValueOnce(new Error("network"));
        const { press, button } = await renderDirectShare();
        await press("링크 초대");
        const retry = "네트워크 상태를 확인한 뒤 다시 시도해 주세요. 최근 공유 초대 다시 불러오기";
        expect(button(retry)).toBeDefined();
        await press(retry);
        expect(mockGetInvitations).toHaveBeenCalledTimes(2);
        expect(button(retry)).toBeUndefined();
    });

    test("기존 링크와 다른 권한이나 제한을 고르면 이전 링크의 재공유 동작을 숨긴다", async () => {
        const send = jest.spyOn(Share, "share").mockResolvedValue({ action: Share.dismissedAction });
        try {
            const { press, button } = await renderDirectShare();
            jest.mocked(createScheduleShareInvitation).mockResolvedValueOnce({
                ...invitation("test-id", "schedule-a", 0, 1), token: "local-mock-token",
            });
            await press("링크 초대");
            await press("공유 권한");
            await press("편집 권한, 이 일정 수정·삭제");
            await act(async () => button("링크 만들고 공유").props.onPress());
            expect(button("생성한 공유 링크 다시 공유")).toBeDefined();
            await press("공유 권한");
            await press("보기 권한, 이 일정 조회");
            expect(button("생성한 공유 링크 다시 공유")).toBeUndefined();
            expect(button("공유 링크 해제")).toBeDefined();
            await press("공유 권한");
            await press("편집 권한, 이 일정 수정·삭제");
            expect(button("생성한 공유 링크 다시 공유")).toBeDefined();
            await press("링크 설정");
            await press("5명");
            expect(button("생성한 공유 링크 다시 공유")).toBeUndefined();
            expect(send).toHaveBeenCalledTimes(1);
        } finally {
            send.mockRestore();
        }
    });

    test("공유 대상 입력을 지우면 현재 검증 오류가 함께 사라진다", async () => {
        const { field, button, visibleText } = await renderDirectShare();
        act(() => field().props.onChangeText("invalid@"));
        await act(async () => button("공유하기").props.onPress());
        expect(visibleText()).toContain("이메일 형식을 확인해 주세요.");
        act(() => button("공유 대상 입력 지우기").props.onPress());
        expect(field().props.value).toBe("");
        expect(visibleText()).not.toContain("이메일 형식을 확인해 주세요.");
        expect(createScheduleShare).not.toHaveBeenCalled();
    });

    test.each(["success", "failure"])("늦은 공유 %s 응답 뒤에도 새로 입력한 대상을 유지한다", async (outcome) => {
        const request = deferred<ScheduleShare>();
        jest.mocked(createScheduleShare).mockReturnValueOnce(request.promise);
        const { field, button, visibleText } = await renderDirectShare();
        act(() => field().props.onChangeText("first@example.test"));
        act(() => { button("공유하기").props.onPress(); });
        act(() => field().props.onChangeText("next@example.test"));
        await act(async () => {
            if (outcome === "success") {
                request.resolve({ id: "share-a", resourceId: "schedule-a", ownerMemberId: 1,
                    targetMemberId: 2, permission: "VIEWER", status: "ACTIVE" });
            } else {
                request.reject(new Error("처음 대상의 공유 오류"));
            }
        });
        expect(field().props.value).toBe("next@example.test");
        expect(visibleText()).not.toContain("처음 대상의 공유 오류");
        if (outcome === "success") {
            expect(visibleText()).toContain("first@example.test에게 공유했습니다");
        }
    });
});
