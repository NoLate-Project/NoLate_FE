import React from "react";
import { Alert, ScrollView, StyleSheet, Text } from "react-native";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";

import apiClient from "../src/api/api";
import { saveCategoryArrivalLead } from "../src/modules/schedule/arrivalLeadPreference";
import QuickScheduleModal from "../src/modules/schedule/components/form/QuickScheduleModal";
import { QuickScheduleModalShell } from "../src/modules/schedule/components/form/QuickScheduleModalShell";
import { getRoutePlannerInitial, setRoutePlannerResult } from "../src/modules/schedule/routePlannerSession";
import { ThemeProvider } from "../src/modules/theme/ThemeContext";
import type { ScheduleCategory, ScheduleParseResult } from "../src/modules/schedule/types";

const mockRouterPush = jest.fn();
let mockPathname = "/schedule";

jest.mock("../src/modules/notification/departureAlarm", () => ({
    ...jest.requireActual("../src/modules/notification/departureAlarm"),
    getDepartureAlarmCapabilities: async () => ({
        platform: "ios", supported: true, notificationAuthorized: true,
        notificationAuthorization: "authorized", soundAuthorization: "enabled",
        deliveryMode: "timeSensitive", timeSensitiveAuthorization: "enabled",
    }),
}));
jest.mock("../src/modules/auth/authStorage", () => ({ getAuthMember: async () => ({ id: 7 }) }));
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
jest.mock("expo-av", () => ({
    Audio: {
        Recording: { createAsync: jest.fn() },
        RecordingOptionsPresets: { HIGH_QUALITY: {} },
        requestPermissionsAsync: jest.fn(),
        setAudioModeAsync: jest.fn().mockResolvedValue(undefined),
    },
}));
jest.mock("../src/ui/NoLateLoadingMark", () => "NoLateLoadingMark");
jest.mock("../src/ui/BrandedLoader", () => "BrandedLoader");
jest.mock("../src/api/api", () => ({ __esModule: true, default: { post: jest.fn() } }));

function parsed(overrides: Partial<ScheduleParseResult> = {}): ScheduleParseResult {
    return {
        title: "서울역 약속",
        startAt: "2026-07-17T20:00:00+09:00",
        destination: { name: "서울역" },
        originSource: "REQUIRED",
        originRequired: false,
        parseSource: "RULE",
        aiAttempted: false,
        needsReview: false,
        warnings: [],
        missingFields: [],
        confidence: {
            overall: 0.97,
            level: "HIGH",
            fields: { date: 0.98, time: 0.98, destination: 0.94 },
            reasons: [],
        },
        ...overrides,
    };
}

function parsedWithReadyRoute(overrides: Partial<ScheduleParseResult> = {}): ScheduleParseResult {
    return parsed({
        origin: { name: "집", lat: 37.5, lng: 127 },
        destination: { name: "서울역", lat: 37.55, lng: 126.97 },
        travelMode: "TRANSIT",
        travelMinutes: 30,
        route: {
            routeInfo: {
                id: "route-1",
                originName: "집",
                destinationName: "서울역",
                totalDurationMinutes: 30,
                departureTime: "2026-07-17T10:30:00.000Z",
                arrivalTime: "2026-07-17T11:00:00.000Z",
                timeBasis: "estimated",
                steps: [
                    {
                        id: "bus-1",
                        type: "BUS",
                        title: "버스 이동",
                        coordinates: [
                            { latitude: 37.5, longitude: 127 },
                            { latitude: 37.55, longitude: 126.97 },
                        ],
                    },
                ],
            },
        },
        notificationEnabled: true,
        notificationLeadMinutes: 30,
        alertMode: "STANDARD",
        ...overrides,
    });
}

describe("QuickScheduleModal flow", () => {
    let renderer: ReactTestRenderer | undefined;
    let alertSpy: jest.SpyInstance;

    beforeAll(() => {
        (
            globalThis as typeof globalThis & {
                IS_REACT_ACT_ENVIRONMENT: boolean;
            }
        ).IS_REACT_ACT_ENVIRONMENT = true;
    });

    beforeEach(() => {
        jest.useFakeTimers();
        jest.mocked(apiClient.post).mockReset();
        mockRouterPush.mockReset();
        mockPathname = "/schedule";
        alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    });

    afterEach(async () => {
        await act(async () => {
            renderer?.unmount();
        });
        renderer = undefined;
        alertSpy.mockRestore();
        jest.clearAllTimers();
        jest.useRealTimers();
    });

    async function renderAndAnalyze(
        onAnalyze: jest.Mock<Promise<ScheduleParseResult>, [string, unknown?]>,
        onSave: jest.Mock = jest.fn(),
        defaultCategory: ScheduleCategory = {
            id: "category-1",
            title: "일정",
            color: "#246BFE",
        },
        onFeedback: jest.Mock = jest.fn(),
        categories: ScheduleCategory[] = [defaultCategory],
        destination?: Pick<React.ComponentProps<typeof QuickScheduleModal>, "calendars" | "initialCalendarId">,
    ) {
        let renderedCategories = categories;
        const renderTree = () => (
            <ThemeProvider>
                <QuickScheduleModal
                    visible
                    defaultDay="2026-07-17"
                    defaultCategory={defaultCategory}
                    categories={renderedCategories}
                    {...destination}
                    onAnalyze={onAnalyze}
                    onSave={onSave}
                    onFeedback={onFeedback}
                    onClose={jest.fn()}
                />
            </ThemeProvider>
        );
        await act(async () => {
            renderer = TestRenderer.create(renderTree());
        });

        await act(async () => {
            renderer!.root
                .findByProps({ accessibilityLabel: "빠른 일정 문장" })
                .props.onChangeText("7월 17일 오후 8시 서울역 약속");
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "입력 내용으로 일정 미리보기" }).props.onPress();
            await Promise.resolve();
        });
        expect(renderer!.root.findAllByProps({ testID: "quick-schedule-loading" })).toHaveLength(0);

        return async (nextCategories?: ScheduleCategory[]) => {
            if (nextCategories) renderedCategories = nextCategories;
            await act(async () => {
                renderer!.update(renderTree());
            });
        };
    }

    test.each(["팀", "개인", "직접 공유"] as const)("빠른 일정의 %s 저장 위치를 캘린더와 카테고리에 함께 반영한다", async target => {
        const personal = { id: "9", title: "나", color: "#246BFE" };
        const work = { ...personal, id: "10", title: "업무", calendarId: 51 };
        const meeting = { ...work, id: "11", title: "회의" };
        const direct = { ...work, id: "12", title: "모임", calendarId: 53, shared: true, sharePermission: "EDITOR" as const };
        const team = { id: 51, title: "팀", color: "#246BFE", defaultContentMode: "SCHEDULE_ONLY" as const,
            status: "ACTIVE" as const, myRole: "CO_OWNER" as const, memberCount: 2, ownerMemberId: 1, routeReminderEnabled: false };
        const save = jest.fn().mockResolvedValue(undefined);
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()), save, personal, jest.fn(), [personal, work, meeting, direct], {
            calendars: [team, { ...team, id: 52, title: "열람", myRole: "VIEWER" }],
            initialCalendarId: target === "팀" ? null : 51,
        });
        const press = async (accessibilityLabel: string) => act(async () => {
            renderer!.root.findByProps({ accessibilityLabel }).props.onPress();
        });
        await press("저장할 캘린더");
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "열람 캘린더 선택" })).toHaveLength(0);
        if (target === "팀") {
            await press("팀 캘린더 선택");
            await press("카테고리 선택, 현재 업무");
            expect(renderer!.root.findAllByProps({ accessibilityLabel: "나 카테고리" })).toHaveLength(0);
            await press("회의 카테고리");
        } else {
            await press("개인 일정 캘린더 선택");
            if (target === "직접 공유") {
                await press("카테고리 선택, 현재 나");
                await press("모임 카테고리");
            }
        }
        await act(async () => { findButtonByText("일정 저장").props.onPress(); });
        const expected = target === "팀" ? meeting : target === "개인" ? personal : direct;
        expect(save).toHaveBeenCalledWith(expect.objectContaining({
            category: expected, calendarId: "calendarId" in expected ? expected.calendarId : null,
        }));
    });

    async function openTimeEditor() {
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "일정 시간 편집" }).props.onPress());
    }

    test("날짜만 있는 사진은 원문 메모를 보존하고 접거나 펼쳐도 기본 시각을 표시하지 않는다", async () => {
        const source = "일정\n2026.12.10 ~ 2026.12.10\n[할일/계획] 테스트제조 구미공장 중간보고\n[등록자] 담당가 부장 등록일: 2026.12.03";
        const onSave = jest.fn();
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed({
            title: "테스트제조 구미공장 중간보고", date: "2026-12-10",
            startAt: undefined, time: undefined, destination: undefined,
            notes: source, needsReview: true, missingFields: ["time"],
        })), onSave);

        const visibleText = () => renderer!.root.findAllByType(Text)
            .map(node => node.props.children).flat().join(" ");
        expect(visibleText()).toContain("테스트제조 구미공장 중간보고");
        expect(visibleText()).toContain(source);
        expect(visibleText()).toContain("시간 선택");
        expect(visibleText()).not.toContain("7:00");
        const clock = renderer!.root.findByProps({ accessibilityLabel: "시간 수정" });
        expect(clock.props.accessibilityValue.text).toContain("시간 미확정");
        expect(clock.props.accessibilityValue.text).not.toContain("7:00");
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "일정 시간 접기" }).props.onPress());
        expect(renderer!.root.findByProps({ accessibilityLabel: "일정 시간 편집" }).props.accessibilityValue.text)
            .toContain("시간 선택");
        expect(visibleText()).not.toContain("7:00");
        expect(onSave).not.toHaveBeenCalled();
    });

    async function openSourceFromPreview() {
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 수정" }).props.onPress();
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "입력 내용 수정" }).props.onPress();
        });
    }

    async function completeRouteFromNotification(rerender: () => Promise<void>) {
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "알림 수정" })).toHaveLength(0);
        mockPathname = "/schedule/route-select";
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "경로 설정" }).props.onPress();
        });
        await rerender();

        const sessionId = mockRouterPush.mock.calls.at(-1)?.[0].params.sessionId as string;
        const routeResult = {
            origin: { name: "집", lat: 37.5, lng: 127 },
            destination: { name: "서울역", lat: 37.55, lng: 126.97 },
            travelMode: "TRANSIT",
            travelMinutes: 30,
            departureAt: "2026-07-17T10:30:00.000Z",
            route: {
                routeInfo: {
                    id: "route-1",
                    originName: "집",
                    destinationName: "서울역",
                    totalDurationMinutes: 30,
                    departureTime: "2026-07-17T10:30:00.000Z",
                    arrivalTime: "2026-07-17T11:00:00.000Z",
                    timeBasis: "estimated",
                    steps: [
                        {
                            id: "bus-1",
                            type: "BUS",
                            title: "버스 이동",
                            coordinates: [
                                { latitude: 37.5, longitude: 127 },
                                { latitude: 37.55, longitude: 126.97 },
                            ],
                        },
                    ],
                },
            },
        } satisfies Parameters<typeof setRoutePlannerResult>[1];
        setRoutePlannerResult(sessionId, routeResult);

        mockPathname = "/schedule";
        await rerender();
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "알림 수정" }).props.onPress();
        });
        return routeResult;
    }

    function findButtonByText(label: string) {
        const button = renderer!.root.findAll(
            node =>
                node.props.accessibilityRole === "button" &&
                typeof node.props.onPress === "function" &&
                node.findAll(child => child.props.children === label).length > 0,
        )[0];

        if (!button) throw new Error(`버튼을 찾지 못했습니다: ${label}`);
        return button;
    }

    test.each([undefined, { name: "회사" }])("업무 일정은 장소 선택 여부와 관계없이 저장하며 장소를 만들어 넣지 않는다 (%j)", async (place) => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed({
            title: "위클리 리포트 준비", destination: place,
            missingFields: place ? [] : ["destination", "origin"], needsReview: !place,
        })), onSave);
        expect(renderer!.root.findByProps({ accessibilityLabel: "장소 수정" }).props.accessibilityValue.text)
            .toBe(place ? "회사" : "미정");
        await act(async () => { findButtonByText("일정 저장").props.onPress(); await Promise.resolve(); });
        expect(onSave).toHaveBeenCalledTimes(1);
        const payload = onSave.mock.calls[0][0];
        expect(payload.title).toBe("위클리 리포트 준비");
        expect(payload.destination).toEqual(place);
        expect(payload.notificationEnabled).toBe(false);
        expect(payload.departAt).toBeUndefined();
        expect(mockRouterPush).not.toHaveBeenCalled();
    });

    test.each(["date", "time"] as const)("정정된 %s만 확인한 뒤 장소 없는 일정을 저장한다", async (field) => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        const confirmed = { status: "CONFIRMED" as const, source: "RULE" as const, evidence: [], reasonCodes: [] };
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed({
            title: "보고서 작성", startAt: "2026-12-10T11:00:00Z", date: "2026-12-10", time: "20:00", destination: undefined,
            needsReview: true, warnings: ["정정 표현을 감지해 뒤의 날짜와 시간으로 해석했습니다. 확인이 필요합니다."],
            fieldEvidence: {
                date: { ...confirmed, status: field === "date" ? "NEEDS_REVIEW" : "CONFIRMED" },
                time: { ...confirmed, status: field === "time" ? "NEEDS_REVIEW" : "CONFIRMED" },
                destination: { status: "ABSENT", source: "NONE", evidence: [], reasonCodes: ["NOT_MENTIONED"] },
            },
        })), onSave);
        expect(renderer!.root.findByProps({ accessibilityLabel: "일정 시간 접기" })).toBeTruthy();
        await act(async () => { findButtonByText(field === "date" ? "날짜 확인하기" : "시간 확인하기").props.onPress(); });
        expect(onSave).not.toHaveBeenCalled();
        const pickerValue = renderer!.root.findByProps({ mode: field }).props.value as Date;
        if (field === "date") {
            expect([pickerValue.getFullYear(), pickerValue.getMonth() + 1, pickerValue.getDate()]).toEqual([2026, 12, 10]);
        } else {
            expect([pickerValue.getHours(), pickerValue.getMinutes()]).toEqual([20, 0]);
        }
        await act(async () => { renderer!.root.findByProps({ accessibilityLabel: "수정 확인" }).props.onPress(); });
        await act(async () => { findButtonByText("일정 저장").props.onPress(); await Promise.resolve(); });
        expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: "보고서 작성", startAt: "2026-12-10T11:00:00.000Z", notificationEnabled: false }));
        expect(onSave.mock.calls[0][0].destination).toBeUndefined();
    });

    test("미리보기에서 장소는 편집하고 경로 설정은 바로 경로 선택으로 이동한다", async () => {
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()));

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "장소 수정" }).props.onPress();
        });
        expect(mockRouterPush).not.toHaveBeenCalled();
        expect(renderer!.root.findByProps({ accessibilityLabel: "빠른 일정 목적지" })).toBeDefined();
        expect(renderer!.root.findByProps({ accessibilityLabel: "장소 설정" })).toBeDefined();
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "장소만 적용" })).toHaveLength(0);

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 미리보기로 돌아가기" }).props.onPress();
        });
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "알림 수정" })).toHaveLength(0);
        expect(mockRouterPush).not.toHaveBeenCalled();

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "경로 설정" }).props.onPress();
        });
        expect(mockRouterPush).toHaveBeenCalledTimes(1);
        expect(mockRouterPush).toHaveBeenCalledWith({
            pathname: "/schedule/route-select",
            params: { sessionId: expect.stringMatching(/^quick-route-/) },
        });
    });

    test("경로가 있는 장소를 바꾸면 미리보기에서 새 경로를 바로 설정한다", async () => {
        const rerender = await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()));
        const previousRoute = await completeRouteFromNotification(rerender);
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 미리보기로 돌아가기" }).props.onPress();
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "장소 수정" }).props.onPress();
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "빠른 일정 목적지" }).props.onChangeText("용산역");
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "장소만 적용" }).props.onPress();
        });

        expect(renderer!.root.findAllByProps({ children: "변경한 장소로 출발 알림을 설정해 주세요." }).length).toBeGreaterThan(0);
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "알림 수정" })).toHaveLength(0);
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "이동 정보 설정" }).props.onPress();
        });
        expect(mockRouterPush).toHaveBeenCalledTimes(2);
        const sessionId = mockRouterPush.mock.calls.at(-1)?.[0].params.sessionId as string;
        expect(getRoutePlannerInitial(sessionId)).toMatchObject({
            destination: { name: "용산역" },
            route: undefined,
        });

        mockPathname = "/schedule/route-select";
        await rerender();
        setRoutePlannerResult(sessionId, {
            ...previousRoute,
            destination: { name: "용산역", lat: 37.529, lng: 126.964 },
            route: {
                routeInfo: {
                    ...previousRoute.route.routeInfo,
                    id: "route-2",
                    destinationName: "용산역",
                },
            },
        });
        mockPathname = "/schedule";
        await rerender();

        expect(renderer!.root.findAllByProps({ accessibilityLabel: "이동 정보 설정" })).toHaveLength(0);
        expect(renderer!.root.findByProps({ accessibilityLabel: "장소 수정" }).props.accessibilityValue.text).toBe("용산역");
        expect(renderer!.root.findByProps({ accessibilityLabel: "알림 수정" }).props.accessibilityValue.text).toBe("없음");
        expect(renderer!.root.findAllByProps({ children: "일정을 저장하면 새 이동 정보가 반영돼요." }).length).toBeGreaterThan(0);
    });

    test("장소 수정에서 장소 설정를 취소하면 장소 초안을 복원하고 새 경로에만 반영한다", async () => {
        const initial = parsedWithReadyRoute();
        const rerender = await renderAndAnalyze(jest.fn().mockResolvedValue(initial));
        const openPlace = () => renderer!.root.findByProps({ accessibilityLabel: "장소 수정" }).props.onPress();
        const destination = () => renderer!.root.findByProps({ accessibilityLabel: "빠른 일정 목적지" });
        const openRoute = () => renderer!.root.findByProps({ accessibilityLabel: "장소 설정" }).props.onPress();

        await act(async () => openPlace());
        await act(async () => destination().props.onChangeText("서울 역"));
        expect(renderer!.root.findByProps({ accessibilityLabel: "장소 수정" })).toBeDefined();
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "장소만 적용" })).toHaveLength(0);

        await act(async () => destination().props.onChangeText("용산역"));
        expect(renderer!.root.findByProps({ accessibilityLabel: "장소만 적용" })).toBeDefined();
        expect(renderer!.root.findAllByProps({ children: "기존 경로와 출발 알림이 해제돼요." }).length).toBeGreaterThan(0);
        await act(async () => openRoute());
        const canceledSession = mockRouterPush.mock.calls.at(-1)?.[0].params.sessionId;
        expect(mockRouterPush).toHaveBeenLastCalledWith({
            pathname: "/schedule/route-select",
            params: { sessionId: canceledSession, entrySource: "quick-schedule-location" },
        });
        expect(getRoutePlannerInitial(canceledSession)).toMatchObject({ destination: { name: "용산역" }, route: undefined });
        mockPathname = "/schedule/route-select";
        await rerender();
        mockPathname = "/schedule";
        await rerender();
        expect(destination().props.value).toBe("용산역");
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "일정 미리보기로 돌아가기" }).props.onPress());
        expect(renderer!.root.findByProps({ accessibilityLabel: "장소 수정" }).props.accessibilityValue.text).toBe("서울역");
        const previousNotification = renderer!.root.findByProps({ accessibilityLabel: "알림 수정" }).props.accessibilityValue.text;
        expect(previousNotification).not.toContain("없음");

        await act(async () => openPlace());
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "장소 수정" }).props.onPress());
        const appliedSession = mockRouterPush.mock.calls.at(-1)?.[0].params.sessionId;
        expect(getRoutePlannerInitial(appliedSession)).toMatchObject({ destination: initial.destination, route: initial.route });
        mockPathname = "/schedule/route-select";
        await rerender();
        setRoutePlannerResult(appliedSession, {
            origin: initial.origin,
            destination: { name: "용산역", lat: 37.529, lng: 126.964 },
            travelMode: "TRANSIT",
            travelMinutes: 30,
            departureAt: "2026-07-17T10:30:00.000Z",
            route: initial.route,
        });
        mockPathname = "/schedule";
        await rerender();
        expect(renderer!.root.findByProps({ accessibilityLabel: "장소 수정" }).props.accessibilityValue.text).toBe("용산역");
        expect(renderer!.root.findByProps({ accessibilityLabel: "알림 수정" }).props.accessibilityValue.text).toBe("없음");
    });

    test("분석 신뢰도 수치는 숨기고 경로가 없으면 장소와 경로 설정만 보여준다", async () => {
        await renderAndAnalyze(
            jest.fn().mockResolvedValue(
                parsed({
                    confidence: {
                        overall: 0.86,
                        level: "MEDIUM",
                        recognition: 0.84,
                        fields: { date: 0.98, time: 0.86, destination: 0.82 },
                        reasons: ["음성 인식 결과를 확인해 주세요."],
                    },
                }),
            ),
        );

        expect(renderer!.root.findAllByProps({ accessibilityRole: "summary" })).toHaveLength(0);
        expect(renderer!.root.findByProps({ accessibilityLabel: "장소 수정" })).toBeDefined();
        expect(renderer!.root.findByProps({ accessibilityLabel: "경로 설정" })).toBeDefined();
    });

    test("접힌 원문을 펼칠 때만 첫 문장을 스크롤로 드러낸다", async () => {
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()));
        const scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo").mockImplementation(() => {});
        try {
            const root = renderer!.root;
            const scroll = root.findByProps({ testID: "quick-preview-scroll" });
            const toggle = root.findByProps({ testID: "quick-schedule-preview-source-summary" });
            const section = root.findByProps({ testID: "quick-schedule-preview-source-section" });
            act(() => scroll.props.onLayout({ nativeEvent: { layout: { height: 260 } } }));
            act(() => scroll.props.onScroll({ nativeEvent: { contentOffset: { y: 180 } } }));
            act(() => toggle.props.onPress());
            const layout = { nativeEvent: { layout: { y: 400, height: 220 } } };
            act(() => section.props.onLayout(layout));
            expect(scrollTo).toHaveBeenCalledWith({ y: 284, animated: expect.any(Boolean) });
            act(() => section.props.onLayout(layout));
            expect(scrollTo).toHaveBeenCalledTimes(1);
        } finally {
            scrollTo.mockRestore();
        }
    });

    test("분석에 사용한 문장은 펼친 원문에서, 미리보기 항목의 값은 해당 행에서 제공한다", async () => {
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()));

        expect(renderer!.root.findByProps({ accessibilityLabel: "일정 수정" }).props.accessibilityValue).toBeUndefined();
        expect(renderer!.root.findByProps({ accessibilityLabel: "제목 수정" }).props.accessibilityValue).toEqual({
            text: "서울역 약속",
        });
        await openTimeEditor();
        expect(renderer!.root.findByProps({ accessibilityLabel: "날짜 수정" }).props.accessibilityValue).toEqual({
            text: "2026년 7월 17일 (금)",
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "시간 수정" }).props.accessibilityValue).toEqual({
            text: "오후 8:00",
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "장소 수정" }).props.accessibilityValue).toEqual({
            text: "서울역",
        });
        expect(renderer!.root.findAllByProps({ children: "출발 알림" })).toHaveLength(0);
        expect(renderer!.root.findByProps({ accessibilityLabel: "경로 설정" }).props.accessibilityHint).toContain("출발 알림");
        expect(renderer!.root.findByProps({ accessibilityLabel: "메모 수정" }).props.accessibilityValue).toEqual({
            text: "없음",
        });
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "빠른 일정 입력 수정" })).toHaveLength(0);
        const sourceToggle = renderer!.root.findByProps({ testID: "quick-schedule-preview-source-summary" });
        expect(sourceToggle.props.accessibilityRole).toBe("button");
        expect(sourceToggle.props.accessibilityState).toEqual({ expanded: false });
        expect(renderer!.root.findAllByProps({ testID: "quick-schedule-preview-source-text" })).toHaveLength(0);
        await act(async () => { sourceToggle.props.onPress(); });
        expect(sourceToggle.props.accessibilityState).toEqual({ expanded: true });
        expect(renderer!.root.findByProps({ testID: "quick-schedule-preview-source-text" }).props.children)
            .toBe("7월 17일 오후 8시 서울역 약속");
        await act(async () => { sourceToggle.props.onPress(); });
        expect(sourceToggle.props.accessibilityState).toEqual({ expanded: false });
        expect(renderer!.root.findByProps({ testID: "quick-schedule-preview-edit-button" }).props.accessibilityLabel)
            .toBe("일정 수정");
        const titleAction = renderer!.root.findByProps({ accessibilityLabel: "제목 수정" });
        expect(StyleSheet.flatten(titleAction.props.style({ pressed: false }))).toMatchObject({ minHeight: 44 });
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "quick-schedule-preview-title-category-line" }).props.style,
        )).toMatchObject({ minHeight: 44, flexDirection: "row", alignItems: "center" });
        expect(titleAction.findAllByProps({ numberOfLines: 2 }).length).toBeGreaterThan(0);
        for (const field of ["제목", "날짜", "시간", "장소", "메모"]) {
            const action = renderer!.root.findByProps({ accessibilityLabel: `${field} 수정` });
            expect(action.findAllByProps({ name: "pencil-outline", accessible: false })).toHaveLength(0);
            expect(action.findAllByProps({ name: "chevron-forward-outline", accessible: false })).toHaveLength(0);
        }
        for (const group of ["basic", "time", "place", "memo"]) {
            expect(renderer!.root.findByProps({ testID: `quick-schedule-preview-${group}-group` })).toBeTruthy();
        }
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "quick-schedule-preview-edit-button" }).props.style({ pressed: false }),
        )).toMatchObject({ flex: 1, minHeight: 52 });
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "quick-schedule-preview-primary-button" }).props.style({ pressed: false }),
        )).toMatchObject({ flex: 1.22, minHeight: 52 });
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "quick-schedule-preview-actions" }).props.style,
        )).toMatchObject({ flexDirection: "row", alignItems: "center", gap: 8 });
        expect(findButtonByText("일정 수정")).toBeDefined();
        expect(findButtonByText("일정 저장")).toBeDefined();

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 수정" }).props.onPress();
        });
        expect(findButtonByText("입력 수정")).toBeDefined();
        expect(titleAction.findAllByProps({ name: "chevron-forward-outline", accessible: false }).length).toBeGreaterThan(0);
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "항목 수정 닫기" }).props.onPress();
        });
        expect(findButtonByText("일정 수정")).toBeDefined();
    });

    test("요청한 출발 알림에 경로가 없으면 미리보기에서 경로 필요를 표시한다", async () => {
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed({ notificationEnabled: true, notificationLeadMinutes: 30 })));
        const route = renderer!.root.findByProps({ accessibilityLabel: "경로 설정" });
        expect(route.findByProps({ children: "출발 알림에 필요해요" })).toBeDefined();
    });

    test("제목 아래 선택 항목에서 쓰기 가능한 카테고리를 고르고 그대로 저장한다", async () => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        const personalCategory: ScheduleCategory = {
            id: "personal",
            title: "개인",
            color: "#34C759",
        };
        const workCategory: ScheduleCategory = {
            id: "work",
            title: "업무",
            color: "#FF9500",
        };
        const sharedEditorCategory: ScheduleCategory = {
            id: "shared-editor",
            title: "프로젝트",
            color: "#AF52DE",
            shared: true,
            sharePermission: "EDITOR",
        };
        const sharedViewerCategory: ScheduleCategory = {
            id: "shared-viewer",
            title: "받은 일정",
            color: "#8E8E93",
            shared: true,
            sharePermission: "VIEWER",
        };

        await renderAndAnalyze(
            jest.fn().mockResolvedValue(parsed()),
            onSave,
            personalCategory,
            jest.fn(),
            [personalCategory, workCategory, sharedEditorCategory, sharedViewerCategory],
        );

        const categoryTrigger = renderer!.root.findByProps({ accessibilityLabel: "카테고리 선택, 현재 개인" });
        expect(categoryTrigger.props.accessibilityState).toMatchObject({ expanded: false, disabled: false });
        const categoryStyle = StyleSheet.flatten(categoryTrigger.props.style({ pressed: false }));
        expect(categoryStyle.minHeight).toBeGreaterThanOrEqual(44);
        expect(categoryStyle.borderWidth ?? 0).toBe(0);
        expect(renderer!.root.findAllByProps({ accessibilityRole: "radiogroup" })).toHaveLength(0);

        await act(async () => {
            categoryTrigger.props.onPress();
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "카테고리 선택, 현재 개인" }).props.accessibilityState)
            .toMatchObject({ expanded: true });
        const openPickerSlot = StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "quick-schedule-preview-category-picker-slot" }).props.style,
        );
        expect(openPickerSlot.marginBottom._config.outputRange).toEqual([-12, 0]);
        expect(openPickerSlot.paddingTop._config.outputRange).toEqual([0, 6]);
        expect(renderer!.root.findByProps({ accessibilityLabel: "업무 카테고리" })).toBeDefined();
        expect(renderer!.root.findByProps({ accessibilityLabel: "프로젝트 카테고리" })).toBeDefined();
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "받은 일정 카테고리" })).toHaveLength(0);
        expect(renderer!.root.findByProps({ accessibilityLabel: "개인 카테고리" }).props.accessibilityState)
            .toMatchObject({ checked: true });

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "업무 카테고리" }).props.onPress();
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "카테고리 선택, 현재 업무" }).props.accessibilityState)
            .toMatchObject({ expanded: false, disabled: false });

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "메모 수정" }).props.onPress();
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 미리보기로 돌아가기" }).props.onPress();
        });
        expect(alertSpy).not.toHaveBeenCalled();
        expect(renderer!.root.findByProps({ accessibilityLabel: "카테고리 선택, 현재 업무" })).toBeDefined();

        await act(async () => {
            findButtonByText("일정 저장").props.onPress();
            await Promise.resolve();
        });

        expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ category: workCategory }));
    });

    test("선택한 카테고리가 갱신 목록에서 사라지면 유효한 기본 카테고리로 복구한다", async () => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        const personalCategory: ScheduleCategory = {
            id: "personal",
            title: "개인",
            color: "#34C759",
        };
        const workCategory: ScheduleCategory = {
            id: "work",
            title: "업무",
            color: "#FF9500",
        };
        const rerender = await renderAndAnalyze(
            jest.fn().mockResolvedValue(parsed()),
            onSave,
            personalCategory,
            jest.fn(),
            [personalCategory, workCategory],
        );

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "카테고리 선택, 현재 개인" }).props.onPress();
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "업무 카테고리" }).props.onPress();
        });
        await rerender([personalCategory]);

        expect(renderer!.root.findAllByProps({ accessibilityLabel: "업무 카테고리" })).toHaveLength(0);
        expect(renderer!.root.findByProps({ accessibilityLabel: "카테고리 선택, 현재 개인" })).toBeDefined();

        await act(async () => {
            findButtonByText("일정 저장").props.onPress();
            await Promise.resolve();
        });
        expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ category: personalCategory }));
    });

    test("기본 카테고리가 서버 목록에서 사라지면 남아 있는 카테고리로 복구한다", async () => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        const personalCategory: ScheduleCategory = {
            id: "personal",
            title: "개인",
            color: "#34C759",
        };
        const workCategory: ScheduleCategory = {
            id: "work",
            title: "업무",
            color: "#FF9500",
        };
        const rerender = await renderAndAnalyze(
            jest.fn().mockResolvedValue(parsed()),
            onSave,
            personalCategory,
            jest.fn(),
            [personalCategory, workCategory],
        );

        await rerender([workCategory]);

        expect(renderer!.root.findAllByProps({ accessibilityLabel: "개인 카테고리" })).toHaveLength(0);
        expect(renderer!.root.findByProps({ accessibilityLabel: "카테고리 선택, 현재 업무" })).toBeDefined();

        await act(async () => {
            findButtonByText("일정 저장").props.onPress();
            await Promise.resolve();
        });
        expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ category: workCategory }));
    });

    test("열린 상태에서 카테고리가 비면 선택 박스를 닫고 비활성화한다", async () => {
        const personalCategory: ScheduleCategory = {
            id: "personal",
            title: "개인",
            color: "#34C759",
        };
        const rerender = await renderAndAnalyze(
            jest.fn().mockResolvedValue(parsed()),
            jest.fn(),
            personalCategory,
            jest.fn(),
            [personalCategory],
        );

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "카테고리 선택, 현재 개인" }).props.onPress();
        });
        await rerender([]);

        expect(renderer!.root.findAllByProps({ accessibilityLabel: "개인 카테고리" })).toHaveLength(0);
        expect(renderer!.root.findByProps({ accessibilityLabel: "카테고리 선택, 현재 없음" }).props.accessibilityState)
            .toMatchObject({ expanded: false, disabled: true });
    });

    test("읽기 전용 기본값은 건너뛰고 첫 쓰기 가능 카테고리를 최초 선택한다", async () => {
        const viewerCategory: ScheduleCategory = {
            id: "viewer",
            title: "받은 일정",
            color: "#8E8E93",
            shared: true,
            sharePermission: "VIEWER",
        };
        const writableCategory: ScheduleCategory = {
            id: "writable",
            title: "내 일정",
            color: "#246BFE",
        };

        await renderAndAnalyze(
            jest.fn().mockResolvedValue(parsed()),
            jest.fn(),
            viewerCategory,
            jest.fn(),
            [viewerCategory, writableCategory],
        );

        expect(renderer!.root.findAllByProps({ accessibilityLabel: "받은 일정 카테고리" })).toHaveLength(0);
        expect(renderer!.root.findByProps({ accessibilityLabel: "카테고리 선택, 현재 내 일정" })).toBeDefined();
    });

    test("제목·날짜·시간은 반복 화살표 없이 편집 동작을 제공한다", async () => {
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()));

        expect(renderer!.root.findByProps({ accessibilityLabel: "제목 수정" })).toBeDefined();
        expect(renderer!.root.findByProps({ accessibilityLabel: "일정 시간 편집" }).props.accessibilityState.expanded).toBe(false);
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "시간 수정" })).toHaveLength(0);
        await openTimeEditor();
        expect(renderer!.root.findByProps({ accessibilityLabel: "날짜 수정" })).toBeDefined();
        expect(renderer!.root.findByProps({ accessibilityLabel: "시간 수정" })).toBeDefined();
        expect(
            renderer!.root
                .findByProps({ testID: "quick-schedule-preview-date-time" })
                .findAllByProps({ name: "chevron-forward" }),
        ).toHaveLength(0);
        expect(
            renderer!.root
                .findByProps({ testID: "quick-schedule-preview-title-category-line" })
                .findAllByProps({ name: "chevron-forward" }),
        ).toHaveLength(0);
    });

    test("날짜와 시간은 각각 해당 편집기를 연다", async () => {
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()));

        await openTimeEditor();
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "날짜 수정" }).props.onPress();
        });
        expect(renderer!.root.findByProps({ mode: "date" })).toBeDefined();

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "일정 미리보기로 돌아가기" }).props.onPress();
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "시간 수정" }).props.onPress();
        });
        expect(renderer!.root.findByProps({ mode: "time" })).toBeDefined();
    });

    test("미리보기는 선택한 카테고리를 따르고 직접 바꾼 값은 유지한다", async () => {
        const a = { id: "71", title: "공연", color: "#16A085", calendarId: 21 };
        const b = { ...a, id: "72", title: "회의" };
        await saveCategoryArrivalLead(7, a.id, 150);
        try {
            await renderAndAnalyze(jest.fn().mockResolvedValue(parsedWithReadyRoute({
                startAt: "2026-07-17T21:00:00+09:00", route: { departureAlarmOnly: true },
            })), jest.fn(), a, jest.fn(), [a, b]);
            const button = (accessibilityLabel: string) => renderer!.root.findByProps({ accessibilityLabel });
            const press = async (label: string) => act(async () => { button(label).props.onPress(); });
            await openTimeEditor();
            expect(button("예상 출발 오후 6:00").props.onPress).toBeUndefined();
            expect(button("도착 여유").props.accessibilityValue.text).toBe("카테고리 기본값 2시간 30분");
            await press("카테고리 선택, 현재 공연");
            await press("회의 카테고리");
            expect(button("예상 출발 오후 8:20")).toBeTruthy();
            await act(async () => { await saveCategoryArrivalLead(7, b.id, 30); });
            expect(button("예상 출발 오후 8:00")).toBeTruthy();
            await press("도착 여유");
            await press("5분 줄이기");
            await press("카테고리 선택, 현재 회의");
            await press("공연 카테고리");
            expect(button("예상 출발 오후 8:05")).toBeTruthy();
            expect(button("도착 여유").props.accessibilityValue.text).toBe("이 일정만 25분");
            await press("기본값으로 복원");
            expect(button("도착 여유").props.accessibilityValue.text).toBe("카테고리 기본값 2시간 30분");
            expect(button("예상 출발 오후 6:00")).toBeTruthy();
            await press("카테고리 선택, 현재 공연");
            await press("회의 카테고리");
            expect(button("예상 출발 오후 8:00")).toBeTruthy();
        } finally {
            await act(async () => {
                await saveCategoryArrivalLead(7, a.id, null);
                await saveCategoryArrivalLead(7, b.id, null);
            });
        }
    });

    test("미리보기에서 여유시간을 0분으로 바꾼 뒤 다시 열어도 시작과 종료는 유지한다", async () => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsedWithReadyRoute({
            startAt: "2026-07-17T21:00:00+09:00", endAt: "2026-07-17T22:00:00+09:00", hasExplicitEndTime: true,
            route: { departureAlarmOnly: true, arrivalLeadMinutes: 5 },
        })), onSave);
        const button = (accessibilityLabel: string) => renderer!.root.findByProps({ accessibilityLabel });
        await openTimeEditor();
        const lead = () => button("도착 여유");
        expect(lead().findByProps({ children: "도착 여유" })).toBeTruthy();
        expect(lead().props.accessibilityState.expanded).toBe(false);
        expect(lead().props.accessibilityValue.text).toBe("이 일정만 5분");
        await act(async () => lead().props.onPress());
        expect(button("예상 출발 오후 8:25").props.onPress).toBeUndefined();
        expect(renderer!.root.findAllByProps({ mode: "time" })).toHaveLength(0);
        await act(async () => button("5분 줄이기").props.onPress());
        expect(button("예상 출발 오후 8:30")).toBeTruthy();
        expect(button("5분 줄이기").props.disabled).toBe(true);
        await act(async () => button("일정 시간 접기").props.onPress());
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "5분 늘리기" })).toHaveLength(0);
        expect(button("일정 시간 편집").props.accessibilityValue.text).toContain("오후 8:30 출발");
        await openTimeEditor();
        expect(lead().props.accessibilityState.expanded).toBe(false);
        expect(lead().props.accessibilityValue.text).toBe("이 일정만 없음");
        await act(async () => lead().props.onPress());
        expect(button("5분 늘리기").props.disabled).toBeFalsy();
        await act(async () => lead().props.onPress());
        await act(async () => findButtonByText("일정 저장").props.onPress());
        expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
            startAt: "2026-07-17T12:00:00.000Z", endAt: "2026-07-17T13:00:00.000Z",
            route: expect.objectContaining({ arrivalLeadMinutes: 0 }),
        }));
    });

    test("빠른 일정은 실제 시간 범위와 도착 목표를 구분해 편집하고 저장한다", async () => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsedWithReadyRoute({
            startAt: "2026-07-17T21:00:00+09:00", endAt: "2026-07-17T22:00:00+09:00", hasExplicitEndTime: true,
            route: { departureAlarmOnly: true, arrivalLeadMinutes: 150 },
        })), onSave);
        const button = (accessibilityLabel: string) => renderer!.root.findByProps({ accessibilityLabel });
        const summary = button("일정 시간 편집");
        expect(summary.props.accessibilityValue.text).toContain("오후 6:00 출발");
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "도착 여유" })).toHaveLength(0);
        await openTimeEditor();
        expect(button("시간 수정").props.accessibilityValue.text).toContain("오후 9:00 ~ 오후 10:00");
        expect(button("예상 출발 오후 6:00").props.onPress).toBeUndefined();
        expect(button("도착 여유").props.accessibilityValue.text).toBe("이 일정만 2시간 30분");
        await act(async () => button("도착 여유").props.onPress());
        expect(button("5분 늘리기").props.accessibilityHint).toBe("도착 목표가 앞당겨져요.");
        await act(async () => button("5분 늘리기").props.onPress());
        expect(button("예상 출발 오후 5:55")).toBeTruthy();
        expect(button("도착 여유").props.accessibilityValue.text).toBe("이 일정만 2시간 35분");
        expect(button("시간 수정").props.accessibilityValue.text).toContain("오후 9:00 ~ 오후 10:00");
        expect(button("5분 줄이기").props.accessibilityHint).toBe("도착 목표가 늦춰져요.");
        await act(async () => button("5분 줄이기").props.onPress());
        expect(button("예상 출발 오후 6:00")).toBeTruthy();
        await act(async () => button("5분 줄이기").props.onPress());
        expect(button("예상 출발 오후 6:05")).toBeTruthy();
        await act(async () => button("시간 수정").props.onPress());
        const body = renderer!.root.findByProps({ testID: "quick-date-time-scroll" });
        expect(body.findAllByProps({ accessibilityLabel: "예상 출발 오후 6:05" })).toHaveLength(0);
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "5분 줄이기" })).toHaveLength(0);
        expect(body.findAllByProps({ accessibilityLabel: "수정 확인" })).toHaveLength(0);
        const picker = () => renderer!.root.findByProps({ mode: "time" });
        expect(picker().props.value).toEqual(new Date("2026-07-17T21:00:00+09:00"));
        await act(async () => button("수정 확인").props.onPress());
        expect(button("시간 수정").props.accessibilityValue.text).toContain("오후 9:00 ~ 오후 10:00");
        expect(button("도착 여유").props.accessibilityState.expanded).toBe(false);
        await act(async () => button("시간 수정").props.onPress());
        await act(async () => picker().props.onChange({ type: "set" }, new Date("2026-07-17T22:00:00+09:00")));
        await act(async () => button("수정 확인").props.onPress());
        expect(button("시간 수정").props.accessibilityValue.text).toContain("오후 10:00 ~ 오후 11:00");
        expect(button("예상 출발 오후 7:05")).toBeTruthy();
        await act(async () => findButtonByText("일정 저장").props.onPress());
        expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
            startAt: "2026-07-17T13:00:00.000Z", endAt: "2026-07-17T14:00:00.000Z",
            route: expect.objectContaining({ arrivalLeadMinutes: 145 }),
        }));
    });

    test("미리보기에서 종료 시간만 바꾸면 시작과 출발은 그대로 저장한다", async () => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsedWithReadyRoute({
            startAt: "2026-07-17T21:00:00+09:00", endAt: "2026-07-17T22:00:00+09:00", hasExplicitEndTime: true,
            route: { departureAlarmOnly: true, arrivalLeadMinutes: 150 },
        })), onSave);
        const button = (accessibilityLabel: string) => renderer!.root.findByProps({ accessibilityLabel });
        await openTimeEditor();
        await act(async () => button("종료 시간 오후 10:00").props.onPress());
        const picker = () => renderer!.root.findByProps({ mode: "time" });
        expect(picker().props.value).toEqual(new Date("2026-07-17T22:00:00+09:00"));
        await act(async () => picker().props.onChange({ type: "set" }, new Date("2026-07-17T21:00:00+09:00")));
        await act(async () => button("수정 확인").props.onPress());
        expect(alertSpy).toHaveBeenCalledWith("종료 시간을 확인해 주세요", expect.any(String));
        await act(async () => picker().props.onChange({ type: "set" }, new Date("2026-07-17T22:30:00+09:00")));
        await act(async () => button("수정 확인").props.onPress());
        expect(button("시간 수정").props.accessibilityValue.text).toContain("오후 9:00 ~ 오후 10:30");
        expect(button("예상 출발 오후 6:00")).toBeTruthy();
        await act(async () => findButtonByText("일정 저장").props.onPress());
        expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
            startAt: "2026-07-17T12:00:00.000Z", endAt: "2026-07-17T13:30:00.000Z",
            route: expect.objectContaining({ arrivalLeadMinutes: 150 }),
        }));
    });

    test("미리보기에서 자정을 넘긴 종료 시간과 종료 날짜를 독립적으로 편집한다", async () => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed({
            startAt: "2026-07-17T21:00:00+09:00", endAt: "2026-07-17T22:00:00+09:00", hasExplicitEndTime: true,
        })), onSave);
        const button = (accessibilityLabel: string) => renderer!.root.findByProps({ accessibilityLabel });
        await openTimeEditor();
        await act(async () => button("종료 시간 오후 10:00").props.onPress());
        await act(async () => renderer!.root.findByProps({ mode: "time" }).props.onChange(
            { type: "set" }, new Date("2026-07-17T00:30:00+09:00"),
        ));
        await act(async () => button("수정 확인").props.onPress());
        expect(button("종료 시간 오전 12:30")).toBeTruthy();
        await act(async () => button("종료 날짜 2026. 7. 18.").props.onPress());
        const picker = () => renderer!.root.findByProps({ mode: "date" });
        expect(picker().props.value.getDate()).toBe(18);
        await act(async () => picker().props.onChange({ type: "set" }, new Date(2026, 6, 16)));
        await act(async () => button("수정 확인").props.onPress());
        expect(alertSpy).toHaveBeenCalledWith("종료 시간을 확인해 주세요", expect.any(String));
        await act(async () => picker().props.onChange({ type: "set" }, new Date(2026, 6, 19)));
        await act(async () => button("수정 확인").props.onPress());
        expect(button("종료 날짜 2026. 7. 19.")).toBeTruthy();
        await act(async () => findButtonByText("일정 저장").props.onPress());
        expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
            startAt: "2026-07-17T12:00:00.000Z", endAt: "2026-07-18T15:30:00.000Z",
        }));
    });

    test("빠른 일정의 목표 시각을 수정해 저장하면 저장된 이동시간으로 표시하고 교통 API를 호출하지 않는다", async () => {
        jest.setSystemTime(new Date("2026-11-15T10:30:00Z"));
        const onSave = jest.fn().mockResolvedValue(undefined);
        const base = parsedWithReadyRoute();
        const { routeInfo } = base.route as { routeInfo: Record<string, unknown> };
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsedWithReadyRoute({
            startAt: "2026-11-22T10:50:00Z",
            route: {
                id: "odsay-subway", mode: "TRANSIT", provider: "odsay", source: "api", minutes: 30, arrivalLeadMinutes: 0,
                transitLegs: [{
                    kind: "SUBWAY", startName: "남영", endName: "서울역", label: "1호선",
                    navigationEvidence: {
                        provider: "odsay", version: 1,
                        subwayIdentifiers: { startID: "133", endID: "132", lanes: [{ sourceIndex: 0, subwayCityCode: "1000", subwayCode: "1" }] },
                        stopOccurrences: [
                            { name: "남영", routingStationID: "133", providerSequence: 0, sourceIndex: 0 },
                            { name: "서울역", routingStationID: "132", providerSequence: 1, sourceIndex: 1 },
                        ],
                    },
                }],
                routeInfo: { ...routeInfo, provider: "odsay", providerTimeBasis: "timetable", timeBasis: "provider_schedule",
                    departureTime: "2026-11-22T10:17:00Z", arrivalTime: "2026-11-22T10:47:00Z",
                    steps: [{ id: "rail", type: "SUBWAY", title: "1호선", durationMinutes: 28 }],
                },
            },
        })), onSave);
        jest.mocked(apiClient.post).mockResolvedValue({ data: { success: true, data: { preview: {
            departureAt: "2026-11-22T10:11:45Z", arrivalAt: "2026-11-22T10:40:00Z",
            rides: [{ boardingAt: "2026-11-22T10:13:00Z", arrivalAt: "2026-11-22T10:40:00Z" }],
            transferTimings: [],
        } } } });

        await openTimeEditor();
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "시간 수정" }).props.onPress());
        await act(async () => renderer!.root.findByProps({ mode: "time" }).props.onChange(
            { type: "set" }, new Date("2026-11-22T10:44:00Z"),
        ));
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "수정 확인" }).props.onPress());
        await act(async () => findButtonByText("일정 저장").props.onPress());

        expect(apiClient.post).not.toHaveBeenCalled();
        expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
            startAt: "2026-11-22T10:44:00.000Z", departAt: "2026-11-22T10:14:00.000Z",
            travelMinutes: 30, notificationEnabled: true, notificationLeadMinutes: 30,
        }));
    });

    test("명시적 종료 시간이 있어도 날짜와 전체 시간 범위를 각각 읽고 편집할 수 있다", async () => {
        await renderAndAnalyze(
            jest.fn().mockResolvedValue(
                parsed({
                    endAt: "2026-07-17T21:00:00+09:00",
                    hasExplicitEndTime: true,
                }),
            ),
        );

        await openTimeEditor();
        const dateTimeGroup = renderer!.root.findByProps({ testID: "quick-schedule-preview-date-time" });
        const dateButton = renderer!.root.findByProps({ accessibilityLabel: "날짜 수정" });
        const timeButton = renderer!.root.findByProps({ accessibilityLabel: "시간 수정" });

        expect(dateButton.props.accessibilityValue).toEqual({ text: "2026년 7월 17일 (금)" });
        expect(timeButton.props.accessibilityValue).toEqual({ text: "오후 8:00 ~ 오후 9:00" });
        expect(StyleSheet.flatten(dateButton.props.style({ pressed: false })).minHeight).toBeGreaterThanOrEqual(44);
        expect(StyleSheet.flatten(timeButton.props.style({ pressed: false })).minHeight).toBeGreaterThanOrEqual(44);
        expect(dateTimeGroup.findAll(node => node.props.children === "·")).toHaveLength(0);
    });

    test("큰 제목을 누르면 같은 모달의 제목 편집기를 연다", async () => {
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()));

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "제목 수정" }).props.onPress();
        });

        expect(renderer!.root.findByProps({ placeholder: "제목 입력" }).props.value).toBe("서울역 약속");
        expect(renderer!.root.findByProps({ accessibilityLabel: "일정 미리보기로 돌아가기" })).toBeDefined();
    });

    test("입력 방식 탭을 본문 스크롤 영역 밖에 유지한다", async () => {
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()));
        await openSourceFromPreview();

        const root = renderer!.root;
        const inputScroll = root.findAllByProps({ testID: "quick-schedule-input-scroll" })[0];
        expect(root.findAllByProps({ accessibilityRole: "tab" }).length).toBeGreaterThanOrEqual(3);
        expect(inputScroll.findAllByProps({ accessibilityRole: "tab" })).toHaveLength(0);
    });

    test("붙여넣은 내용의 공백과 줄바꿈을 미리보기와 입력 복귀에서 보존한다", async () => {
        const analyze = jest.fn().mockResolvedValue(parsed());
        await renderAndAnalyze(analyze);

        await openSourceFromPreview();

        const input = () => renderer!.root.findByProps({ accessibilityLabel: "빠른 일정 문장" });
        expect(input().props.value).toBe("7월 17일 오후 8시 서울역 약속");

        const pasted = "\n  7월 17일 오후 8시\n서울역 약속  \n";
        await act(async () => { input().props.onChangeText(pasted); });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "입력 내용으로 일정 미리보기" }).props.onPress();
        });
        expect(analyze).toHaveBeenLastCalledWith(pasted.trim(), expect.objectContaining({ inputMode: "text" }));
        await act(async () => {
            renderer!.root.findByProps({ testID: "quick-schedule-preview-source-summary" }).props.onPress();
        });
        expect(renderer!.root.findByProps({ testID: "quick-schedule-preview-source-text" }).props.children).toBe(pasted);
        await openSourceFromPreview();
        expect(input().props.value).toBe(pasted);
    });

    test("빈 빠른 일정은 확인 없이 닫는다", async () => {
        const onClose = jest.fn();

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <QuickScheduleModal
                        visible
                        defaultDay="2026-07-17"
                        defaultCategory={{ id: "category-1", title: "일정", color: "#246BFE" }}
                        onAnalyze={jest.fn()}
                        onSave={jest.fn()}
                        onClose={onClose}
                    />
                </ThemeProvider>,
            );
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "빠른 일정 등록 닫기" }).props.onPress();
            jest.runAllTimers();
        });

        expect(alertSpy).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test("작성 중 X를 누르면 계속 작성하거나 작성을 취소할 수 있다", async () => {
        const onClose = jest.fn();

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <QuickScheduleModal
                        visible
                        defaultDay="2026-07-17"
                        defaultCategory={{ id: "category-1", title: "일정", color: "#246BFE" }}
                        onAnalyze={jest.fn()}
                        onSave={jest.fn()}
                        onClose={onClose}
                    />
                </ThemeProvider>,
            );
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "빠른 일정 문장" }).props.onChangeText("저녁 약속");
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "빠른 일정 등록 닫기" }).props.onPress();
        });

        expect(alertSpy).toHaveBeenCalledWith(
            "작성 중인 일정이 있어요",
            "지금 닫으면 입력한 내용은 저장되지 않아요.",
            expect.arrayContaining([
                expect.objectContaining({ text: "계속 작성", style: "cancel" }),
                expect.objectContaining({ text: "작성 취소", style: "destructive" }),
            ]),
            expect.objectContaining({ cancelable: true }),
        );
        expect(onClose).not.toHaveBeenCalled();

        const continueButton = jest.mocked(Alert.alert).mock.calls.at(-1)?.[2]?.find(button => button.text === "계속 작성");
        await act(async () => continueButton?.onPress?.());
        expect(renderer!.root.findByProps({ accessibilityLabel: "빠른 일정 문장" }).props.value).toBe("저녁 약속");

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "빠른 일정 등록 닫기" }).props.onPress();
        });
        const discardButton = jest.mocked(Alert.alert).mock.calls.at(-1)?.[2]?.find(button => button.text === "작성 취소");
        await act(async () => {
            discardButton?.onPress?.();
            jest.runAllTimers();
        });

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test("미리보기 배경을 눌러도 작성 중인 초안을 바로 버리지 않는다", async () => {
        const onClose = jest.fn();
        const renderTree = () => (
            <ThemeProvider>
                <QuickScheduleModal
                    visible
                    defaultDay="2026-07-17"
                    defaultCategory={{ id: "category-1", title: "일정", color: "#246BFE" }}
                    onAnalyze={jest.fn().mockResolvedValue(parsed())}
                    onSave={jest.fn()}
                    onClose={onClose}
                />
            </ThemeProvider>
        );

        await act(async () => {
            renderer = TestRenderer.create(renderTree());
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "빠른 일정 문장" }).props.onChangeText("서울역 약속");
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "입력 내용으로 일정 미리보기" }).props.onPress();
            await Promise.resolve();
        });
        await act(async () => jest.advanceTimersByTime(230));
        await act(async () => {
            renderer!.root.findByProps({ testID: "quick-schedule-backdrop" }).props.onPress();
        });

        expect(alertSpy).toHaveBeenCalledWith(
            "작성 중인 일정이 있어요",
            "지금 닫으면 입력한 내용은 저장되지 않아요.",
            expect.any(Array),
            expect.objectContaining({ cancelable: true }),
        );
        expect(onClose).not.toHaveBeenCalled();
        expect(renderer!.root.findByProps({ accessibilityLabel: "제목 수정" })).toBeDefined();
    });

    test("메모를 적용하면 같은 모달의 열린 미리보기에 반영한다", async () => {
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()));

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "메모 수정" }).props.onPress();
        });
        expect(renderer!.root.findByProps({ placeholder: "메모 입력" }).props.value).toBe("");
        await act(async () => {
            renderer!.root.findByProps({ placeholder: "메모 입력" }).props.onChangeText("예약자 이름 확인");
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "수정 확인" }).props.onPress();
        });

        expect(renderer!.root.findByProps({ accessibilityLabel: "메모 수정" }).props.accessibilityValue).toEqual({
            text: "예약자 이름 확인",
        });
        const memoButton = renderer!.root.findByProps({ accessibilityLabel: "메모 수정" });
        expect(memoButton.findAll(node => node.props.children === "예약자 이름 확인")[0].props.numberOfLines).toBe(2);
    });

    test("일정 만들기 실패 뒤 모달을 닫지 않고 입력 내용을 수정할 수 있다", async () => {
        const onAnalyze = jest.fn().mockRejectedValue(new Error("분석 서버 오류"));
        await renderAndAnalyze(onAnalyze);

        const labels = renderer!.root.findAllByType(Text).map(node => node.props.children);
        expect(labels).toContain("일정을 확인하지 못했어요");
        expect(labels).toContain("7월 17일 오후 8시 서울역 약속");
        expect(renderer!.root.findByProps({ accessibilityLabel: "빠른 일정 입력 수정" })).toBeDefined();
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "빠른 일정 입력 수정" }).props.onPress();
        });

        expect(renderer!.root.findByProps({ accessibilityLabel: "빠른 일정 문장" }).props.value).toBe(
            "7월 17일 오후 8시 서울역 약속",
        );
    });

    test("경로 설정을 취소하면 기존 초안의 미리보기로 돌아온다", async () => {
        const rerender = await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()));

        expect(renderer!.root.findAllByProps({ accessibilityLabel: "알림 수정" })).toHaveLength(0);
        mockPathname = "/schedule/route-select";
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "경로 설정" }).props.onPress();
        });

        await rerender();
        mockPathname = "/schedule";
        await rerender();

        expect(renderer!.root.findByProps({ accessibilityLabel: "장소 수정" }).props.accessibilityValue.text).toBe("서울역");
        expect(renderer!.root.findByProps({ accessibilityLabel: "경로 설정" })).toBeDefined();
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "알림 수정" })).toHaveLength(0);
    });

    test("경로 설정을 완료하면 미리보기에서 출발 알림을 수정할 수 있다", async () => {
        const rerender = await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()));

        expect(renderer!.root.findAllByProps({ accessibilityLabel: "알림 수정" })).toHaveLength(0);
        mockPathname = "/schedule/route-select";
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "경로 설정" }).props.onPress();
        });
        await rerender();

        const sessionId = mockRouterPush.mock.calls[0][0].params.sessionId as string;
        setRoutePlannerResult(sessionId, {
            origin: { name: "집", lat: 37.5, lng: 127 },
            destination: { name: "서울역", lat: 37.55, lng: 126.97 },
            travelMode: "TRANSIT",
            travelMinutes: 30,
            departureAt: "2026-07-17T10:30:00.000Z",
            route: {
                routeInfo: {
                    id: "route-1",
                    originName: "집",
                    destinationName: "서울역",
                    totalDurationMinutes: 30,
                    departureTime: "2026-07-17T10:30:00.000Z",
                    arrivalTime: "2026-07-17T11:00:00.000Z",
                    timeBasis: "estimated",
                    steps: [
                        {
                            id: "bus-1",
                            type: "BUS",
                            title: "버스 이동",
                            coordinates: [
                                { latitude: 37.5, longitude: 127 },
                                { latitude: 37.55, longitude: 126.97 },
                            ],
                        },
                    ],
                },
            },
        });

        mockPathname = "/schedule";
        await rerender();

        expect(renderer!.root.findAllByProps({ accessibilityLabel: "경로 설정" })).toHaveLength(0);
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "알림 수정" }).props.onPress();
        });
        expect(
            renderer!.root.findByProps({
                accessibilityLabel: "일정 미리보기로 돌아가기",
            }),
        ).toBeDefined();
        expect(renderer!.root.findByProps({ accessibilityLabel: "수정 확인" })).toBeDefined();
        expect(
            renderer!.root.findAllByProps({
                accessibilityLabel: "경로 설정",
            }),
        ).toHaveLength(0);
    });

    test("출발 알림을 켜면 지도 확인 시점을 한 번 안내하고 알림 방식을 고른다", async () => {
        const rerender = await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()));
        await completeRouteFromNotification(rerender);

        const notificationSwitch = renderer!.root.findByProps({
            accessibilityLabel: "출발 알림 사용",
        });
        expect(notificationSwitch.props.value).toBe(false);
        expect(renderer!.root.findAllByProps({ accessibilityRole: "radio" })).toHaveLength(0);

        await act(async () => {
            notificationSwitch.props.onValueChange(true);
        });

        expect(renderer!.root.findByProps({ accessibilityLabel: "출발 알림 사용" }).props.value).toBe(true);
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "교통 확인 시작 시점" })).toHaveLength(0);
        expect(renderer!.root.findAllByType(Text).filter(node => node.props.children === "출발 5분 전에 지도 확인 알림을 보내요.")).toHaveLength(1);
        expect(renderer!.root.findByProps({ accessibilityLabel: "출발 알림 방식" }).props.accessibilityRole).toBe("radiogroup");
    });

    test("알림 편집 중 경로를 바꿔도 선택한 알람 방식과 지도 확인 안내가 남는다", async () => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        const rerender = await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()), onSave);
        const firstRoute = await completeRouteFromNotification(rerender);
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "출발 알림 사용" }).props.onValueChange(true);
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "출발 알람 선택" }).props.onPress();
        });
        mockPathname = "/schedule/route-select";
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "빠른 일정 이동 정보 수정" }).props.onPress();
        });
        await rerender();
        const sessionId = mockRouterPush.mock.calls.at(-1)?.[0].params.sessionId as string;
        const routeInfo = { ...firstRoute.route.routeInfo, id: "rerouted", totalDurationMinutes: 44 };
        setRoutePlannerResult(sessionId, { ...firstRoute, travelMinutes: 44, route: { routeInfo } });
        mockPathname = "/schedule";
        await rerender();

        expect(renderer!.root.findByProps({ children: "출발 5분 전에 지도 확인 알림을 보내요." })).toBeTruthy();
        expect(renderer!.root.findByProps({ accessibilityLabel: "출발 알람 선택" }).props.accessibilityState).toEqual({ checked: true });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "수정 확인" }).props.onPress();
        });
        await act(async () => {
            findButtonByText("일정 저장").props.onPress();
            await Promise.resolve();
        });
        expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
            travelMinutes: 44,
            notificationEnabled: true,
            notificationLeadMinutes: 60,
            alertMode: "ALARM",
        }));
    });

    test("지도 확인 시각을 교통 조회 설정에 덮어쓰지 않고 푸시 방식을 저장한다", async () => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        const rerender = await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()), onSave);
        await completeRouteFromNotification(rerender);

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "출발 알림 사용" }).props.onValueChange(true);
        });

        expect(renderer!.root.findAllByProps({ accessibilityLabel: "교통 확인 시작 시점" })).toHaveLength(0);
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "수정 확인" }).props.onPress();
        });
        await act(async () => {
            findButtonByText("일정 저장").props.onPress();
            await Promise.resolve();
        });

        expect(onSave).toHaveBeenCalledTimes(1);
        expect(onSave).toHaveBeenCalledWith(
            expect.objectContaining({
                notificationEnabled: true,
                notificationLeadMinutes: 60,
                notificationIntervalMinutes: 20,
                alertMode: "STANDARD",
            }),
        );
    });

    test("저장 성공 후 모델 점수와 분리된 품질 피드백을 전송한다", async () => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        const onFeedback = jest.fn().mockResolvedValue(undefined);
        await renderAndAnalyze(
            jest.fn().mockResolvedValue(parsed({ analysisId: "analysis-1" })),
            onSave,
            { id: "category-1", title: "일정", color: "#246BFE" },
            onFeedback,
        );

        await act(async () => {
            findButtonByText("일정 저장").props.onPress();
            await Promise.resolve();
            await Promise.resolve();
        });

        expect(onFeedback).toHaveBeenCalledWith({
            analysisId: "analysis-1",
            outcome: "SAVED",
            date: "UNTOUCHED",
            time: "UNTOUCHED",
            destination: "UNTOUCHED",
            globalConfirmed: false,
        });
    });

    test("출발 알람을 선택해 적용하면 미리보기와 저장 payload에 반영한다", async () => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsedWithReadyRoute()), onSave);

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "알림 수정" }).props.onPress();
        });

        expect(renderer!.root.findByProps({ accessibilityLabel: "푸시 알림 선택" }).props.accessibilityState).toEqual({
            checked: true,
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "푸시 알림 선택" }).props.accessibilityHint).toBe(
            "알림 배너로 알려드려요.",
        );
        expect(renderer!.root.findByProps({ accessibilityLabel: "출발 알람 선택" }).props.accessibilityState).toEqual({
            checked: false,
        });
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "교통 상황이 바뀌면 푸시 알림을 보내요" })).toHaveLength(
            0,
        );

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "출발 알람 선택" }).props.onPress();
        });

        expect(renderer!.root.findByProps({ accessibilityLabel: "푸시 알림 선택" }).props.accessibilityState).toEqual({
            checked: false,
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "출발 알람 선택" }).props.accessibilityState).toEqual({
            checked: true,
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "출발 알람 선택" }).props.accessibilityHint).toBe(
            "출발 시간에 알람이 울려요.",
        );
        expect(
            renderer!.root.findByProps({
                children: "출발 5분 전에 지도 확인 알림을 보내요.",
            }),
        ).toBeTruthy();

        await act(async () => {
            renderer!.root.findByProps({ testID: "notification-alarm-sound-row" }).props.onPress();
        });
        expect(renderer!.root.findByProps({ children: "기본 알람음" })).toBeTruthy();
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "알람음 선택 닫기" }).props.onPress();
        });

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "수정 확인" }).props.onPress();
        });

        expect(renderer!.root.findAll(node => node.props.children === "출발 알람")).not.toHaveLength(0);

        await act(async () => {
            findButtonByText("일정 저장").props.onPress();
            await Promise.resolve();
        });

        expect(onSave).toHaveBeenCalledWith(
            expect.objectContaining({
                notificationEnabled: true,
                notificationLeadMinutes: 30,
                alertMode: "ALARM",
            }),
        );
    });

    test("알람 방식 변경을 취소하면 원래 STANDARD 초안이 유지된다", async () => {
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsedWithReadyRoute()));

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "알림 수정" }).props.onPress();
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "출발 알람 선택" }).props.onPress();
        });
        await act(async () => {
            findButtonByText("취소").props.onPress();
        });

        expect(renderer!.root.findAll(node => node.props.children === "푸시 알림")).not.toHaveLength(0);

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "알림 수정" }).props.onPress();
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "푸시 알림 선택" }).props.accessibilityState).toEqual({
            checked: true,
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "출발 알람 선택" }).props.accessibilityState).toEqual({
            checked: false,
        });
    });

    test("출발 알림을 OFF로 적용하면 저장 payload에서 알림 설정값을 제거한다", async () => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        const rerender = await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()), onSave);
        await completeRouteFromNotification(rerender);

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "출발 알림 사용" }).props.onValueChange(true);
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "출발 알람 선택" }).props.onPress();
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "출발 알림 사용" }).props.onValueChange(false);
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "수정 확인" }).props.onPress();
        });
        await act(async () => {
            findButtonByText("일정 저장").props.onPress();
            await Promise.resolve();
        });

        expect(onSave).toHaveBeenCalledTimes(1);
        expect(onSave).toHaveBeenCalledWith(
            expect.objectContaining({
                notificationEnabled: false,
                notificationLeadMinutes: undefined,
                notificationIntervalMinutes: undefined,
                alertMode: "STANDARD",
            }),
        );
    });

    test("읽기 전용 공유 카테고리로는 빠른 일정을 저장하지 않는다", async () => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()), onSave, {
            id: "viewer-category",
            title: "받은 일정",
            color: "#34C759",
            shared: true,
            sharePermission: "VIEWER",
        });

        await act(async () => {
            findButtonByText("일정 저장").props.onPress();
            await Promise.resolve();
        });

        expect(onSave).not.toHaveBeenCalled();
    });

    test("분석 버튼을 빠르게 연속으로 눌러도 파서 요청은 한 번만 보낸다", async () => {
        let resolveAnalysis!: (value: ScheduleParseResult) => void;
        const onAnalyze = jest.fn(
            () =>
                new Promise<ScheduleParseResult>(resolve => {
                    resolveAnalysis = resolve;
                }),
        );

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <QuickScheduleModal
                        visible
                        defaultDay="2026-07-17"
                        defaultCategory={{
                            id: "category-1",
                            title: "일정",
                            color: "#246BFE",
                        }}
                        onAnalyze={onAnalyze}
                        onSave={jest.fn()}
                        onClose={jest.fn()}
                    />
                </ThemeProvider>,
            );
        });
        await act(async () => {
            renderer!.root
                .findByProps({ accessibilityLabel: "빠른 일정 문장" })
                .props.onChangeText("금요일 오후 7시 서울역 약속");
        });

        const analyzeButton = renderer!.root.findByProps({
            accessibilityLabel: "입력 내용으로 일정 미리보기",
        });
        await act(async () => {
            analyzeButton.props.onPress();
            analyzeButton.props.onPress();
            await Promise.resolve();
        });

        expect(onAnalyze).toHaveBeenCalledTimes(1);
        expect(renderer!.root.findByProps({ accessibilityLabel: "빠른 일정 문장" })).toBeDefined();
        await act(async () => jest.advanceTimersByTime(119));
        expect(renderer!.root.findAllByProps({ testID: "quick-schedule-loading" })).toHaveLength(0);
        await act(async () => jest.advanceTimersByTime(1));
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "빠른 일정 문장" })).toHaveLength(0);
        const loader = renderer!.root.findByProps({ motion: "analysis", delayMs: 90, durationMs: 320 });
        expect(loader.props.size).toBeGreaterThanOrEqual(96);
        const waitingCardFrame = renderer!.root.findByType(QuickScheduleModalShell).props.cardMotionStyle.__mockFactory();
        await act(async () => {
            resolveAnalysis(parsed());
            await Promise.resolve();
        });
        expect(findButtonByText("일정 저장")).toBeDefined();
        const previewCardFrame = renderer!.root.findByType(QuickScheduleModalShell).props.cardMotionStyle.__mockFactory();
        expect(waitingCardFrame).toMatchObject({
            top: previewCardFrame.top,
            height: previewCardFrame.height,
            width: previewCardFrame.width,
        });
    });

    test("확인 취소는 입력을 유지하고 이전 요청의 늦은 결과를 무시한다", async () => {
        let resolveCancelled!: (result: ScheduleParseResult) => void;
        const onAnalyze = jest.fn()
            .mockImplementationOnce(() => new Promise<ScheduleParseResult>(resolve => { resolveCancelled = resolve; }))
            .mockResolvedValueOnce(parsed({ title: "다시 확인한 일정" }));
        await renderAndAnalyze(onAnalyze);
        await act(async () => jest.advanceTimersByTime(120));

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "확인 취소" }).props.onPress();
        });
        expect(Alert.alert).not.toHaveBeenCalled();
        expect(renderer!.root.findByProps({ accessibilityLabel: "빠른 일정 문장" }).props.value)
            .toBe("7월 17일 오후 8시 서울역 약속");

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "입력 내용으로 일정 미리보기" }).props.onPress();
        });
        await act(async () => {
            resolveCancelled(parsed({ title: "취소한 결과" }));
        });

        expect(onAnalyze).toHaveBeenCalledTimes(2);
        expect(renderer!.root.findAllByProps({ children: "취소한 결과" })).toHaveLength(0);
        expect(renderer!.root.findAllByProps({ children: "다시 확인한 일정" }).length).toBeGreaterThan(0);
    });

    test("빠른 분석 응답은 미리보기 이후에도 대기 화면을 띄우지 않는다", async () => {
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()));
        await act(async () => jest.advanceTimersByTime(540));
        expect(renderer!.root.findAllByProps({ testID: "quick-schedule-loading" })).toHaveLength(0);
        expect(findButtonByText("일정 저장")).toBeDefined();
    });

    test("저장 실패 후 수정한 장소와 펼친 원문을 유지하고 같은 초안으로 재시도한다", async () => {
        const onSave = jest.fn().mockRejectedValueOnce(new Error("Service unavailable")).mockResolvedValueOnce(undefined);
        const onFeedback = jest.fn(() => { throw new Error("Feedback unavailable"); });
        await renderAndAnalyze(
            jest.fn().mockResolvedValue({ ...parsedWithReadyRoute(), analysisId: "retry-review" }),
            onSave,
            undefined,
            onFeedback,
        );
        const root = renderer!.root;
        await act(async () => root.findByProps({ accessibilityLabel: "장소 수정" }).props.onPress());
        await act(async () => root.findByProps({ accessibilityLabel: "빠른 일정 목적지" }).props.onChangeText("용산역"));
        await act(async () => root.findByProps({ accessibilityLabel: "장소만 적용" }).props.onPress());
        await act(async () => root.findByProps({ testID: "quick-schedule-preview-source-summary" }).props.onPress());
        await act(async () => findButtonByText("일정 저장").props.onPress());

        expect(alertSpy).not.toHaveBeenCalled();
        expect(root.findByProps({ testID: "quick-schedule-save-error" }).props.children).toBe("일정을 저장하지 못했어요.");
        expect(root.findByProps({ accessibilityLabel: "장소 수정" }).props.accessibilityValue.text).toBe("용산역");
        expect(root.findByProps({ testID: "quick-schedule-preview-source-text" }).props.children)
            .toBe("7월 17일 오후 8시 서울역 약속");
        await act(async () => findButtonByText("다시 저장").props.onPress());
        expect(onSave).toHaveBeenCalledTimes(2);
        expect(onSave.mock.calls[1]).toEqual(onSave.mock.calls[0]);
        expect(onFeedback).toHaveBeenCalledWith(expect.objectContaining({ analysisId: "retry-review", outcome: "SAVED" }));
        expect(findButtonByText("캘린더에서 보기")).toBeDefined();
    });

    test("저장 버튼을 빠르게 연속으로 눌러도 생성 요청은 한 번만 보낸다", async () => {
        let resolveSave!: () => void;
        const onSave = jest.fn(
            () =>
                new Promise<void>(resolve => {
                    resolveSave = resolve;
                }),
        );
        await renderAndAnalyze(jest.fn().mockResolvedValue(parsed()), onSave);

        const saveButton = findButtonByText("일정 저장");
        await act(async () => {
            saveButton.props.onPress();
            saveButton.props.onPress();
            await Promise.resolve();
        });

        expect(onSave).toHaveBeenCalledTimes(1);
        const saving = renderer!.root.findAllByProps({ testID: "quick-schedule-loading" })[0];
        expect(saving.props.accessibilityLabel).toBe("일정 저장 중. 서울역 약속");
        expect(saving.findByProps({ size: 82, delayMs: 0, durationMs: 320 })).toBeDefined();
        await act(async () => {
            resolveSave();
            await Promise.resolve();
        });
        expect(renderer!.root.findAllByProps({ testID: "quick-schedule-loading" })).toHaveLength(0);
        expect(findButtonByText("캘린더에서 보기")).toBeDefined();
    });
    it.each([
        ["text", { testID: "quick-schedule-input-text" }],
        ["photo", { accessibilityLabel: "사진 선택" }],
        ["voice", { testID: "quick-schedule-voice-action" }],
    ] as const)("opens the requested %s input from a widget", async (mode, input) => {
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <QuickScheduleModal
                        visible
                        requestedInput={{ mode }}
                        defaultDay="2026-07-17"
                        onAnalyze={jest.fn()}
                        onSave={jest.fn()}
                        onClose={jest.fn()}
                    />
                </ThemeProvider>,
            );
        });
        expect(renderer!.root.findAllByProps(input).length).toBeGreaterThan(0);
    });

    it("starts in the regular tabbed composer even when categories failed to load", async () => {
        const onRetryCategories = jest.fn();
        const onSave = jest.fn();
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <QuickScheduleModal
                        visible
                        defaultDay="2026-07-17"
                        categories={[]}
                        categoryError="카테고리를 불러오지 못했어요."
                        onRetryCategories={onRetryCategories}
                        onAnalyze={jest.fn().mockResolvedValue(parsed())}
                        onSave={onSave}
                        onClose={jest.fn()}
                    />
                </ThemeProvider>,
            );
        });
        const root = renderer!.root;
        const input = root.findAllByProps({ testID: "quick-schedule-input-text" })[0];
        expect(input).toBeDefined();
        expect(root.findAllByProps({ accessibilityRole: "tab" }).length).toBeGreaterThanOrEqual(3);
        expect(root.findAllByProps({ accessibilityLabel: "카테고리 다시 불러오기" })).toHaveLength(0);

        await act(async () => input.props.onChangeText("7월 17일 오후 8시 서울역 약속"));
        await act(async () => root.findByProps({ accessibilityLabel: "입력 내용으로 일정 미리보기" }).props.onPress());
        expect(root.findAllByProps({ accessibilityLabel: "카테고리 다시 불러오기" })).toHaveLength(0);
        expect(alertSpy).not.toHaveBeenCalled();

        await act(async () => findButtonByText("일정 저장").props.onPress());
        expect(onSave).not.toHaveBeenCalled();
        expect(alertSpy).toHaveBeenCalledWith("카테고리를 불러오지 못했어요", undefined, [
            { text: "취소", style: "cancel" },
            { text: "다시 불러오기", onPress: onRetryCategories },
        ]);
    });
});
