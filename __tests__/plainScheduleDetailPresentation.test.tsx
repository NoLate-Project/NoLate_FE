import React from "react";
import { Animated, Keyboard, StyleSheet, Switch, Text, TextInput } from "react-native";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";

jest.mock("@expo/vector-icons", () => ({
    Ionicons: () => null,
}));

let mockFontScale = 1;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
    default: () => ({ ...require("react-native").Dimensions.get("window"), fontScale: mockFontScale }),
}));

jest.mock("../src/modules/map/TmapMapView", () => () => null);
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ bottom: 24 }) }));
jest.mock("../src/modules/journey/useSavedJourneyGuidanceView", () => ({
    useSavedJourneyGuidanceView: () => ({ snapshot: null, stage: null }),
}));
jest.mock("../src/api/scheduleSharing", () => ({ getShareInbox: jest.fn() }));

import { getShareInbox } from "../src/api/scheduleSharing";
import PlainScheduleDetailView from "../src/modules/schedule/components/detail/PlainScheduleDetailView";
import { buildPlainScheduleDetailPresentation, getDepartureAlertLabel } from "../src/modules/schedule/plainScheduleDetailPresentation";
import { ThemeProvider } from "../src/modules/theme/ThemeContext";
import type { ScheduleItem } from "../src/modules/schedule/types";
import { ScheduleDetailBackground } from "../src/routeSupport/schedule/ScheduleDetailBackground";
import { ScheduleDetailHeader } from "../src/routeSupport/schedule/ScheduleDetailHeader";
import {
    SCHEDULE_EDITOR_EXIT_MS,
    ScheduleDetailEditingContext,
    ScheduleDetailEditResultContext,
} from "../src/routeSupport/schedule/ScheduleDetailEditorTransition";
import type { ScheduleDetailPresentation } from "../src/routeSupport/schedule/scheduleDetailPresentationModel";

function makeSchedule(overrides: Partial<ScheduleItem> = {}): ScheduleItem {
    return {
        id: "plain-schedule",
        title: "QA0713A 일반 일정",
        startAt: "2026-07-14T10:00:00",
        endAt: "2026-07-14T11:30:00",
        hasEndTime: true,
        allDay: false,
        locationName: "회의실 A",
        category: {
            id: "personal",
            title: "개인",
            color: "#2F80FF",
        },
        notes: "자료를 미리 준비하기",
        ...overrides,
    };
}

describe("plain schedule detail presentation", () => {
    test("시간 일정의 상세 요약값을 만든다", () => {
        expect(buildPlainScheduleDetailPresentation(makeSchedule())).toEqual({
            title: "QA0713A 일반 일정",
            categoryTitle: "개인",
            categoryColor: "#2F80FF",
            location: "회의실 A",
            notes: "자료를 미리 준비하기",
            dateLabel: "2026년 7월 14일 (화)",
            timeRangeLabel: "오전 10:00 – 11:30",
            durationLabel: "1시간 30분",
            notificationLabel: "없음",
        });
    });

    test("종일 일정의 end-exclusive 종료일을 마지막 날로 표시한다", () => {
        const presentation = buildPlainScheduleDetailPresentation(makeSchedule({
            startAt: "2026-07-14T00:00:00",
            endAt: "2026-07-16T00:00:00",
            allDay: true,
            hasEndTime: false,
        }));

        expect(presentation.dateLabel).toBe(
            "2026년 7월 14일 (화) – 2026년 7월 15일 (수)",
        );
        expect(presentation.timeRangeLabel).toBe("종일");
        expect(presentation.durationLabel).toBeUndefined();
    });

    test("종료 시각이 없는 일정은 시작 시각만 표시한다", () => {
        const presentation = buildPlainScheduleDetailPresentation(makeSchedule({
            hasEndTime: false,
            endAt: "2026-07-14T10:00:00",
        }));

        expect(presentation.dateLabel).toBe("2026년 7월 14일 (화)");
        expect(presentation.timeRangeLabel).toBe("오전 10:00");
        expect(presentation.durationLabel).toBeUndefined();
    });

    test("locationName이 없으면 저장된 도착지 이름을 장소로 사용한다", () => {
        const presentation = buildPlainScheduleDetailPresentation(makeSchedule({
            locationName: " ",
            destination: {
                name: "서울역",
                address: "서울특별시 용산구",
                lat: 37.5547,
                lng: 126.9706,
            },
        }));

        expect(presentation.location).toBe("서울역");
    });

    test.each([
        ["STANDARD", 60, "1시간 전 · 푸시 알림"],
        ["ALARM", 30, "30분 전 · 출발 알람"],
    ] as const)("켜진 %s 알림의 실제 방식을 표시한다", (alertMode, leadMinutes, expected) => {
        const presentation = buildPlainScheduleDetailPresentation(makeSchedule({
            notificationEnabled: true,
            notificationLeadMinutes: leadMinutes,
            alertMode,
        }));

        expect(presentation.notificationLabel).toBe(expected);
    });

    test("이동 카드에 출발 알림 방식과 지도 확인 시점을 표시한다", () => {
        expect(getDepartureAlertLabel(true, "ALARM")).toBe("출발 알람 · 출발 5분 전 지도 확인");
        expect(getDepartureAlertLabel(true, "STANDARD")).toBe("푸시 알림 · 출발 5분 전 지도 확인");
        expect(getDepartureAlertLabel(false, "ALARM")).toBe("출발 알림 꺼짐");
    });

    test("꺼진 알림은 저장된 ALARM 선호가 남아 있어도 없음으로 표시한다", () => {
        const presentation = buildPlainScheduleDetailPresentation(makeSchedule({
            notificationEnabled: false,
            notificationLeadMinutes: 60,
            alertMode: "ALARM",
        }));

        expect(presentation.notificationLabel).toBe("없음");
    });
});

describe("PlainScheduleDetailView", () => {
    let renderer: ReactTestRenderer | undefined;

    test("저장한 메모만 편집 화면을 닫은 뒤 강조한다", async () => {
        jest.useFakeTimers();
        const previous = makeSchedule();
        const updated = { ...previous, notes: "수정한 메모" };
        const result = { previous, updated };
        const render = (editing: boolean) => (
            <ThemeProvider>
                <ScheduleDetailEditingContext.Provider value={editing}>
                    <ScheduleDetailEditResultContext.Provider value={result}>
                        <PlainScheduleDetailView item={updated} contentTopInset={74} contentBottomInset={48} />
                    </ScheduleDetailEditResultContext.Provider>
                </ScheduleDetailEditingContext.Provider>
            </ThemeProvider>
        );
        try {
            await act(async () => { renderer = TestRenderer.create(render(true)); });
            expect(renderer!.root.findAllByProps({ testID: "schedule-edit-highlight-memo" })).toHaveLength(0);
            await act(async () => { renderer!.update(render(false)); });
            await act(async () => { jest.advanceTimersByTime(SCHEDULE_EDITOR_EXIT_MS); });
            expect(renderer!.root.findAllByProps({ testID: "schedule-edit-highlight-memo" }).length).toBeGreaterThan(0);
            expect(renderer!.root.findAllByProps({ testID: "schedule-edit-highlight-title" })).toHaveLength(0);
            expect(renderer!.root.findAllByProps({ testID: "schedule-edit-highlight-time" })).toHaveLength(0);
        } finally {
            await act(async () => { renderer?.unmount(); });
            renderer = undefined;
            jest.useRealTimers();
        }
    });

    afterEach(async () => {
        await act(async () => renderer?.unmount());
        renderer = undefined;
    });

    test("받은 일정은 서버 권한, 공유 범위, 확인된 공유자를 표시한다", async () => {
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <PlainScheduleDetailView
                        item={makeSchedule({
                            ownerMemberId: 32,
                            sharePermission: "EDITOR",
                            shareContentMode: "SCHEDULE_AND_TRAVEL",
                            departureParticipants: [
                                { memberId: 32, email: "owner@example.test", role: "OWNER", departed: false },
                            ],
                        })}
                        contentTopInset={0}
                        contentBottomInset={0}
                    />
                </ThemeProvider>
            );
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "받은 권한, 편집 가능 · 일정과 경로" })).toBeTruthy();
        expect(renderer!.root.findByProps({ accessibilityLabel: "공유자, owner@example.test" })).toBeTruthy();
        // The time summary and the user's reminder remain separate accessibility targets.
        const group = renderer!.root.findByProps({ testID: "plain-schedule-detail-info-group" });
        expect(group.props.accessible).not.toBe(true);
        expect(group.findByProps({ accessibilityLabel: "일시 2026년 7월 14일 (화) 오전 10:00 – 11:30" })).toBeTruthy();
        expect(group.findByProps({ accessibilityLabel: "일정 알림, 없음", accessibilityRole: "button" })).toBeTruthy();
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "카테고리 개인" })).toHaveLength(0);
        const location = renderer!.root.findByProps({ testID: "plain-schedule-detail-location", accessibilityLabel: "장소 회의실 A" });
        const memo = renderer!.root.findByProps({ testID: "plain-schedule-detail-memo", accessibilityLabel: "메모 자료를 미리 준비하기" });
        expect(StyleSheet.flatten(location.props.style)).toMatchObject({ flexDirection: "row" });
        expect(StyleSheet.flatten(memo.findByProps({ children: "자료를 미리 준비하기" }).props.style))
            .toMatchObject({ fontSize: 15, lineHeight: 22, fontWeight: "500" });
    });

    test("다른 일정의 공유자를 사용하지 않고 같은 받은 캘린더의 공유자를 찾는다", async () => {
        jest.mocked(getShareInbox).mockResolvedValueOnce({
            pendingInvitations: [],
            receivedShares: [
                { shareId: "other", resourceType: "SCHEDULE", resourceId: "different", title: "다른 일정", ownerMemberId: 32, ownerEmail: "other@example.test", permission: "VIEWER" },
                { shareId: "calendar", resourceType: "CALENDAR", resourceId: "17", title: "받은 캘린더", ownerMemberId: 32, ownerEmail: "owner@example.test", permission: "VIEWER" },
            ],
        });
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <PlainScheduleDetailView
                        item={makeSchedule({ ownerMemberId: 32, calendarId: 17, sharePermission: "VIEWER" })}
                        contentTopInset={0}
                        contentBottomInset={0}
                    />
                </ThemeProvider>
            );
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "공유자, owner@example.test" })).toBeTruthy();
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "공유자, other@example.test" })).toHaveLength(0);
    });

    test("저장 경로 지도에 공통 로더를 표시하고 재시도 중에도 상태를 읽을 수 있다", async () => {
        const retry = jest.fn();
        const render = (mapState: "loading" | "error" | "retrying" | "ready") => (
            <ThemeProvider>
                <ScheduleDetailHeader
                    presentation={{
                        item: makeSchedule(),
                        insets: { top: 0 },
                        setRouteHeaderHeight: jest.fn(),
                    } as unknown as ScheduleDetailPresentation}
                    mapState={mapState}
                    onRetryMap={retry}
                />
            </ThemeProvider>
        );
        const indicator = () => renderer!.root.findAllByProps({ testID: "loading-indicator" });
        const status = () => renderer!.root.findByProps({ accessibilityLiveRegion: "polite" });
        const retryButton = () => renderer!.root.findByProps({ accessibilityLabel: "지도 다시 불러오기" });

        await act(async () => { renderer = TestRenderer.create(render("loading")); });
        expect(indicator()[0].props.accessible).toBe(false);
        expect(status().props.children).toBe("지도를 불러오는 중");
        await act(async () => renderer!.update(render("error")));
        expect(indicator()).toHaveLength(0);
        await act(async () => retryButton().props.onPress());
        expect(retry).toHaveBeenCalledTimes(1);
        await act(async () => renderer!.update(render("retrying")));
        expect(indicator().length).toBeGreaterThan(0);
        expect(status().props.children).toBe("지도를 다시 불러오는 중");
        expect(retryButton().props.accessibilityState).toEqual({ busy: true, disabled: true });
        await act(async () => renderer!.update(render("ready")));
        expect(indicator()).toHaveLength(0);
    });

    test("출발 전 지도 헤더는 시트 상태와 관계없이 노선과 뒤로 가기만 표시한다", async () => {
        const render = (sheetMode: 'expanded' | 'compact') => <ThemeProvider><ScheduleDetailHeader
            presentation={{
                item: makeSchedule({ id: "journey-1" }), navigationMode: true, sheetMode,
                insets: { top: 0 }, colors: { background: "#FFFFFF" }, setRouteHeaderHeight: jest.fn(), goBack: jest.fn(),
            } as unknown as ScheduleDetailPresentation}
            mapState="ready" onRetryMap={jest.fn()} /></ThemeProvider>;
        await act(async () => { renderer = TestRenderer.create(render('expanded')); });
        expect(renderer!.root.findAllByProps({testID: 'schedule-navigation-state'})).toHaveLength(0);
        expect(renderer!.root.findByProps({testID: 'schedule-navigation-route-summary'}).props.children).toBe('대중교통');
        expect(renderer!.root.findAllByProps({accessibilityLabel: '길안내 화면에서 돌아가기'}).length).toBeGreaterThan(0);
        await act(async () => renderer!.update(render('compact')));
        expect(renderer!.root.findAllByProps({testID: 'schedule-navigation-state'})).toHaveLength(0);
        expect(renderer!.root.findByProps({testID: 'schedule-navigation-route-summary'}).props.children).toBe('대중교통');
    });

    test("길안내 종료 후 상단 안내도 도착 상태를 표시한다", async () => {
        await act(async () => {
            renderer = TestRenderer.create(<ThemeProvider><ScheduleDetailHeader
                presentation={{
                    item: makeSchedule({ id: "journey-1" }), navigationMode: true,
                    navigationEnd: { scheduleId: "journey-1", reason: "DESTINATION_ARRIVED" },
                    insets: { top: 0 }, colors: { background: "#FFFFFF" },
                    setRouteHeaderHeight: jest.fn(), sheetMode: "compact", goBack: jest.fn(),
                } as unknown as ScheduleDetailPresentation}
                mapState="ready" onRetryMap={jest.fn()} />
            </ThemeProvider>);
        });
        expect(renderer!.root.findAllByProps({ testID: "schedule-navigation-state" })).toHaveLength(0);
        expect(renderer!.root.findByProps({ testID: "schedule-navigation-next-step" })
            .findAllByType(Text)[0].props.children).toBe("목적지에 도착했어요");
    });

    test.each([
        ["title", true, false],
        ["route", false, true],
        ["time", false, false],
    ] as const)("지도형 일정의 %s 수정에서 바뀐 상단 행만 강조한다", async (field, highlightTitle, highlightRoute) => {
        jest.useFakeTimers();
        const route = {
            id: "saved-route", originName: "서울역", destinationName: "강남역",
            totalDurationMinutes: 35, departureTime: "2026-07-14T09:25:00+09:00",
            arrivalTime: "2026-07-14T10:00:00+09:00", steps: [],
        };
        const previous = makeSchedule({ route });
        const updated = makeSchedule(field === "title" ? { route, title: "새 제목" } :
            field === "route" ? { route: { ...route, destinationName: "양재역" } } :
            { startAt: "2026-07-14T11:00:00", route: { ...route, departureTime: "2026-07-14T10:25:00+09:00",
                arrivalTime: "2026-07-14T11:00:00+09:00" } });
        const result = { previous, updated };
        const presentation = {
            item: updated, insets: { top: 0 }, hasRouteSummary: true, showTopRouteBar: true,
            routeTitle: updated.route === route ? "서울역 → 강남역" : "저장 경로",
            setRouteHeaderHeight: jest.fn(),
        } as unknown as ScheduleDetailPresentation;
        const render = (editing: boolean) => (
            <ThemeProvider>
                <ScheduleDetailEditingContext.Provider value={editing}>
                    <ScheduleDetailEditResultContext.Provider value={result}>
                        <ScheduleDetailHeader presentation={presentation} mapState="ready" onRetryMap={jest.fn()} />
                    </ScheduleDetailEditResultContext.Provider>
                </ScheduleDetailEditingContext.Provider>
            </ThemeProvider>
        );
        const hasHighlight = (row: string) => renderer!.root.findAllByProps({
            testID: `schedule-detail-edit-highlight-${row}`,
        }).length > 0;
        try {
            await act(async () => { renderer = TestRenderer.create(render(true)); });
            expect(hasHighlight("title")).toBe(false);
            expect(hasHighlight("route")).toBe(false);
            await act(async () => { renderer!.update(render(false)); });
            await act(async () => { jest.advanceTimersByTime(SCHEDULE_EDITOR_EXIT_MS); });
            expect(hasHighlight("title")).toBe(highlightTitle);
            expect(hasHighlight("route")).toBe(highlightRoute);
        } finally {
            await act(async () => { renderer?.unmount(); });
            renderer = undefined;
            jest.useRealTimers();
        }
    });

    test("경로 설정 전에는 사용자가 펼쳤을 때 가져온 승차권을 보여 준다", async () => {
        const importedTicket = { version: 1, id: "ticket:12345678-1234-1234-1234-123456789012", kind: "TRAIN", source: "IOS_SHARE_IMAGE", verification: "USER_CONFIRMED", bookingStatus: "UNVERIFIED", departureName: "수서", arrivalName: "공주", departureAt: "2026-10-13T12:20:00+09:00", arrivalAt: "2026-10-13T13:12:00+09:00", trainNumber: "615", grade: "SRT", confirmedAt: "2026-10-12T00:00:00Z" };
        await act(async () => {
            renderer = TestRenderer.create(<ThemeProvider><PlainScheduleDetailView
                item={makeSchedule({ route: { schemaVersion: 3, importedTicket }, routeSetupRequired: true })}
                contentTopInset={120} contentBottomInset={40}
            /></ThemeProvider>);
        });
        expect(renderer!.root.findAllByProps({ testID: "imported-ticket-summary" })).toHaveLength(0);
        const disclosure = renderer!.root.findAll(node => node.props.accessibilityLabel === "가져온 승차권 보기"
            && typeof node.props.onPress === "function")[0];
        await act(async () => disclosure.props.onPress());
        const text = renderer!.root.findAllByType(Text).map(node => node.props.children).flat(Infinity).join(" ");
        const compactText = text.replace(/\s+/g, " ");
        expect(compactText).toMatch(/가져온\s+기차\s+승차권/);
        expect(text).toContain("수서");
        expect(text).toContain("공주");
        expect(text).toContain("12:20");
        expect(text).toContain("13:12");
        expect(text).toContain("사용자 확인 · 예매 상태 미검증");
        expect(renderer!.root.findByProps({ testID: "imported-ticket-summary" })).toBeTruthy();
    });

    test.each([undefined, "OWNER"] as const)("기본 상세(%s)는 제목 아래 일시 카드와 장소·메모를 표시한다", async sharePermission => {
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <PlainScheduleDetailView
                        item={makeSchedule({ sharePermission })}
                        contentTopInset={120}
                        contentBottomInset={40}
                    />
                </ThemeProvider>
            );
        });

        const text = renderer!.root
            .findAllByType(Text)
            .map((node) => node.props.children)
            .flat(Infinity)
            .filter((value) => typeof value === "string")
            .join(" ");

        expect(text).not.toContain("일정 정보");
        expect(text).toContain("QA0713A 일반 일정");
        expect(text).toContain("개인");
        expect(text).toContain("2026년 7월 14일 (화)");
        expect(text).toContain("오전 10:00 – 11:30");
        expect(text).toContain("1시간 30분");
        expect(text).toContain("장소");
        expect(text).toContain("회의실 A");
        expect(text).toContain("메모");
        expect(text).toContain("자료를 미리 준비하기");
        expect(renderer!.root.findByProps({ testID: "plain-schedule-detail-info-group" })).toBeTruthy();
        expect(renderer!.root.findAllByProps({
            testID: "plain-schedule-detail-notification",
        })).toHaveLength(0);
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "plain-schedule-detail-info-group" }).props.style,
        )).toMatchObject({
            borderWidth: StyleSheet.hairlineWidth,
            borderRadius: 14,
        });
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({
                accessibilityLabel: "일시 2026년 7월 14일 (화) 오전 10:00 – 11:30 1시간 30분",
            }).props.style,
        )).toMatchObject({
            minHeight: 70,
            paddingVertical: 13,
            gap: 10,
        });
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "plain-schedule-detail-time-icon" }).props.style,
        )).toMatchObject({
            width: 30,
            height: 30,
            borderRadius: 9,
            backgroundColor: "rgba(41,121,255,0.08)",
        });
        expect(renderer!.root.findAllByProps({
            testID: "plain-schedule-detail-time-divider",
        })).toHaveLength(0);
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ accessibilityLabel: "카테고리 개인" }).props.style,
        )).toMatchObject({
            alignSelf: "flex-start",
        });
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ children: "QA0713A 일반 일정" }).props.style,
        )).toMatchObject({
            fontSize: 24,
            lineHeight: 30,
            fontWeight: "700",
        });
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ children: "2026년 7월 14일 (화)" }).props.style,
        )).toMatchObject({
            fontSize: 14,
            fontWeight: "600",
        });
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ children: "오전 10:00 – 11:30" }).props.style,
        )).toMatchObject({
            fontSize: 19,
            lineHeight: 25,
            fontWeight: "700",
        });
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ children: "자료를 미리 준비하기" }).props.style,
        )).toMatchObject({
            fontSize: 15,
            lineHeight: 22,
            fontWeight: "500",
        });
        expect(renderer!.root.findAllByType(TextInput)).toHaveLength(0);
        expect(renderer!.root.findAllByType(Switch)).toHaveLength(0);
    });

    test("큰 글씨에서 일정 카드의 글자가 시스템 설정을 따르고 긴 카테고리가 줄바꿈된다", async () => {
        mockFontScale = 2.5;
        try {
            const item = makeSchedule({ category: { id: "long", title: "함께 진행하는 프로젝트 일정", color: "#2F80FF" } });
            await act(async () => {
                renderer = TestRenderer.create(<ThemeProvider><PlainScheduleDetailView
                    item={item} contentTopInset={120} contentBottomInset={40}
                /></ThemeProvider>);
            });
            const text = (children: string) => renderer!.root.findAllByType(Text).find(node => node.props.children === children)!;
            const time = text("오전 10:00 – 11:30");
            expect(time.props.allowFontScaling).not.toBe(false);
            expect(time.props.maxFontSizeMultiplier).toBe(1.8);
            expect(text(item.category.title).props.numberOfLines).toBeUndefined();
        } finally {
            mockFontScale = 1;
        }
    });

    test("장소와 알림, 메모가 비어 있으면 일시만 표시한다", async () => {
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <PlainScheduleDetailView
                        item={makeSchedule({ locationName: undefined, notes: undefined })}
                        contentTopInset={120}
                        contentBottomInset={40}
                    />
                </ThemeProvider>
            );
        });

        expect(renderer!.root.findByProps({ accessibilityLabel: "일시 2026년 7월 14일 (화) 오전 10:00 – 11:30 1시간 30분" })).toBeTruthy();
        for (const row of ["location", "notification", "memo"]) {
            expect(renderer!.root.findAllByProps({ testID: `plain-schedule-detail-${row}` })).toHaveLength(0);
        }
    });

    test("켜진 알림은 실제 시점과 방식을 함께 표시한다", async () => {
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <PlainScheduleDetailView
                        item={makeSchedule({
                            notificationEnabled: true,
                            notificationLeadMinutes: 60,
                            alertMode: "STANDARD",
                        })}
                        contentTopInset={120}
                        contentBottomInset={40}
                    />
                </ThemeProvider>
            );
        });

        expect(renderer!.root.findByProps({
            accessibilityLabel: "알림 1시간 전 · 푸시 알림",
        })).toBeTruthy();
    });

    test.each(["CAR", "TRANSIT"] as const)("%s 공유 일정에서 장소 다음에 참여자를 펼치고 지도 버튼 아래에 메모를 둔다", async mode => {
        const addMemo = jest.fn();
        const toggle = jest.fn();
        const render = (notes: string, editable: boolean, expanded = false) => (
            <ThemeProvider>
                <PlainScheduleDetailView item={makeSchedule({ notes, sharePermission: editable ? "EDITOR" : "VIEWER", notificationEnabled: true })}
                    contentTopInset={0} contentBottomInset={0} onAddMemo={editable ? addMemo : undefined}
                    participants={{ count: 3, expanded, onToggle: toggle, renderRows: () => <Text>민지</Text> }}
                    travelPlan={{ mapSummary: { mode, origin: "동작역", destination: "신림역", notificationLabel: "푸시 알림" }, statusLabel: "출발 알림 켜짐", actionLabel: "길찾기",
                        pending: false, onPress: jest.fn() }} />
            </ThemeProvider>
        );
        const relevantText = () => renderer!.root.findAllByType(Text).map(node => node.props.children)
            .filter(text => ["장소", "참여자", "민지", "알림", "동작역 → 신림역", "푸시 알림", "길찾기", "메모 추가", "2번 출구"].includes(text));
        const disclosure = () => renderer!.root.findByProps({ accessibilityLabel: "참여자 3명" });
        await act(async () => { renderer = TestRenderer.create(render("", true)); });
        expect(relevantText()).toEqual(["장소", "참여자", "동작역 → 신림역", "푸시 알림", "길찾기", "메모 추가"]);
        expect(disclosure().props.accessibilityState.expanded).toBe(false);
        await act(async () => disclosure().props.onPress());
        expect(toggle).toHaveBeenCalledTimes(1);
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "메모 추가" }).props.onPress());
        expect(addMemo).toHaveBeenCalledTimes(1);
        await act(async () => { renderer!.update(render("2번 출구", false, true)); });
        expect(disclosure().props.accessibilityState.expanded).toBe(true);
        expect(relevantText()).toEqual(["장소", "참여자", "민지", "동작역 → 신림역", "푸시 알림", "길찾기", "2번 출구"]);
        await act(async () => { renderer!.update(render("", false)); });
        expect(relevantText()).toEqual(["장소", "참여자", "동작역 → 신림역", "푸시 알림", "길찾기"]);
    });

    test.each([
        ["신림역", false], ["동작역→신림역", false], ["신림역 3층 회의실", true],
    ] as const)("장소 '%s'와 내 경로가 겹치면 이동 카드에 한 번만 표시한다", async (locationName, separateLocation) => {
        const openMap = jest.fn();
        await act(async () => {
            renderer = TestRenderer.create(<ThemeProvider>
                <PlainScheduleDetailView item={makeSchedule({ locationName })} contentTopInset={0} contentBottomInset={0}
                    travelPlan={{ mapSummary: { mode: "TRANSIT", origin: "동작역", destination: "신림역", departure: "오전 9:10", notificationLabel: "출발 알람 · 출발 5분 전 지도 확인" },
                        statusLabel: "출발 알림 켜짐", actionLabel: "길찾기", pending: false, onPress: openMap }} />
            </ThemeProvider>);
        });
        const labels = renderer!.root.findAllByType(Text).map(node => node.props.children);
        expect(labels.filter(label => label === "동작역 → 신림역")).toHaveLength(1);
        expect(labels).toContain("오전 9:10");
        expect(labels.includes("장소")).toBe(separateLocation);
        if (separateLocation) expect(labels).toContain(locationName);
        await act(async () => renderer!.root.findByProps({ accessibilityLabel: "길찾기" }).props.onPress());
        expect(openMap).toHaveBeenCalledTimes(1);
    });

    test("공유 일정의 개인 이동 경로 상태와 설정 액션을 표시한다", async () => {
        const onPress = jest.fn();
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <PlainScheduleDetailView
                        item={makeSchedule()}
                        contentTopInset={120}
                        contentBottomInset={40}
                        travelPlan={{
                            statusLabel: "경로 미설정",
                            actionLabel: "설정",
                            pending: false,
                            onPress,
                        }}
                    />
                </ThemeProvider>
            );
        });

        const button = renderer!.root.findByProps({ accessibilityLabel: "이동 정보 설정" });
        await act(async () => button.props.onPress());

        const text = renderer!.root
            .findAllByType(Text)
            .map((node) => node.props.children)
            .flat(Infinity)
            .filter((value) => typeof value === "string")
            .join(" ");
        expect(text).toContain("이동 정보");
        expect(text).toContain("경로 미설정");
        expect(text).not.toContain("참여자");
        expect(onPress).toHaveBeenCalledTimes(1);
        expect(onPress).toHaveBeenCalledWith(expect.any(Function));
    });

    test.each([
        { mode: "CAR", participants: 1, label: "출발했어요" },
        { mode: "TRANSIT", participants: 3, label: "참여자에게 출발 알리기" },
    ] as const)("$mode 지도 선택창에서 직접 누른 경우에만 출발을 기록하고 지도 선택을 유지한다", async ({ mode, participants, label }) => {
        const recordDeparture = jest.fn();
        const schedule = makeSchedule({
            id: "40", travelMode: mode, notificationEnabled: true, travelCollaborationEnabled: true,
            origin: { name: "동작역", lat: 37.5, lng: 126.98 },
            destination: { name: "신림역", lat: 37.48, lng: 126.93 },
        });
        const render = (state: Partial<ScheduleDetailPresentation> = {}) => (
            <ThemeProvider><ScheduleDetailBackground
                presentation={{ item: schedule, currentMemberId: 1, authoritativeDetailLoaded: true, isPlainSchedule: true,
                    scheduleScreenVisible: true, nowMs: Date.parse(schedule.startAt) - 3600000, recordDeparture,
                    recommendedDepartureAt: new Date("2026-07-14T09:20:00"),
                    insets: { bottom: 0 }, plainHeaderHeight: 96, colors: { background: "#fff" }, ...state,
                } as unknown as ScheduleDetailPresentation}
                participantCount={participants} renderTravelPlanRows={() => null} mapReady={false} mapRevision={0}
                onMapLoadStateChange={jest.fn()}
            /></ThemeProvider>
        );
        await act(async () => { renderer = TestRenderer.create(render()); });
        const root = renderer!.root;
        const showChooser = () => act(async () => { root.findByProps({ accessibilityLabel: "길찾기" }).props.onPress(); });
        const findRoute = root.findByProps({ accessibilityLabel: "길찾기" });
        expect(findRoute.findByProps({ name: "trail-sign-outline" })).toBeTruthy();
        expect(findRoute.props.accessibilityHint).toContain("지도 앱");
        expect(root.findAllByProps({ accessibilityLabel: label })).toHaveLength(0);
        await showChooser();
        const announce = root.findByProps({ accessibilityLabel: label });
        expect(announce.props.disabled).toBe(false);
        expect(announce.findByProps({ name: participants > 1 ? "people-outline" : "checkmark-circle-outline" })).toBeTruthy();
        await act(async () => root.findByProps({ accessibilityLabel: "닫기" }).props.onPress());
        expect(root.findAllByProps({ accessibilityLabel: label })).toHaveLength(0);
        await showChooser();
        expect(recordDeparture).not.toHaveBeenCalled();
        await act(async () => root.findByProps({ accessibilityLabel: label }).props.onPress());
        expect(recordDeparture).toHaveBeenCalledTimes(1);
        await act(async () => renderer!.update(render({ departureActionPending: true })));
        expect(root.findByProps({ accessibilityLabel: "출발 기록 중" }).props.disabled).toBe(true);
        expect(root.findByProps({ accessibilityLabel: "네이버지도" }).props.disabled).toBe(true);
        await act(async () => renderer!.update(render({ departureSubmissionStatus: "failed" })));
        await act(async () => root.findByProps({ accessibilityLabel: "출발 기록 재시도" }).props.onPress());
        expect(recordDeparture).toHaveBeenCalledTimes(2);
        await act(async () => renderer!.update(render({ currentMemberDepartedAt: "2026-07-14T09:14:00" })));
        expect(root.findByProps({ children: "오전 9:14 출발 완료" })).toBeTruthy();
        expect(root.findByProps({ accessibilityLabel: "네이버지도" }).props.disabled).toBe(false);
        expect(root.findByProps({ children: "출발 완료" })).toBeTruthy();
        expect(root.findByProps({ children: "오전 9:14" })).toBeTruthy();
        expect(root.findAllByProps({ accessibilityLabel: label })).toHaveLength(0);
        expect(root.findAllByProps({ testID: "plain-schedule-detail-notification" })).toHaveLength(0);
        expect(root.findByProps({ accessibilityLabel: "길찾기" })).toBeTruthy();
        await act(async () => root.findByProps({ accessibilityLabel: "닫기" }).props.onPress());
        await showChooser();
        expect(root.findByProps({ children: "오전 9:14 출발 완료" })).toBeTruthy();
        expect(root.findAllByProps({ accessibilityLabel: label })).toHaveLength(0);
        await act(async () => renderer!.update(render({ item: { ...schedule, travelCollaborationEnabled: false } })));
        expect(root.findAllByProps({ accessibilityLabel: label })).toHaveLength(0);
        await act(async () => renderer!.update(render({ nowMs: Date.parse(schedule.endAt!) })));
        expect(root.findAllByProps({ accessibilityLabel: label })).toHaveLength(0);
        await act(async () => renderer!.update(render({ item: { ...schedule, shareContentMode: "SCHEDULE_ONLY" } })));
        expect(root.findAllByProps({ accessibilityLabel: label })).toHaveLength(0);
        if (participants > 1) {
            await act(async () => renderer!.update(render({ item: { ...schedule, origin: undefined } })));
            expect(root.findAllByProps({ accessibilityLabel: "길찾기" })).toHaveLength(0);
            expect(root.findByProps({ accessibilityLabel: "참여자에게 출발 알리기" }).props.disabled).toBe(false);
        }
    });

    test.each([true, false])("상세는 이동 카드에서만 출발 또는 도착 목표를 표시한다 (estimate=%s)", async estimate => {
        const item = makeSchedule({
            startAt: "2026-12-07T21:00:00+09:00", endAt: "2026-12-07T22:00:00+09:00",
            travelMode: "CAR", notificationEnabled: true, route: { departureAlarmOnly: true, arrivalLeadMinutes: 150 },
            origin: { name: "서울역", lat: 37.55, lng: 126.97 }, destination: { name: "공연장", lat: 37.48, lng: 127.01 },
        });
        await act(async () => {
            renderer = TestRenderer.create(<ThemeProvider><ScheduleDetailBackground
                presentation={{ item, currentMemberId: 1, authoritativeDetailLoaded: true, isPlainSchedule: true,
                    recommendedDepartureAt: estimate ? new Date("2026-12-07T17:50:00+09:00") : undefined,
                    insets: { bottom: 0 }, plainHeaderHeight: 96, colors: { background: "#fff" },
                } as unknown as ScheduleDetailPresentation}
                participantCount={0} renderTravelPlanRows={() => null} mapReady={false} mapRevision={0} onMapLoadStateChange={jest.fn()}
            /></ThemeProvider>);
        });
        const root = renderer!.root;
        const text = root.findAllByType(Text).map(node => node.props.children);
        expect(text.filter(value => value === (estimate ? "오후 5:50" : "오후 6:30"))).toHaveLength(1);
        expect(text).toContain(estimate ? "예상 출발" : "도착 목표");
        expect(root.findByProps({ testID: "plain-schedule-detail-date" }).props.children).toBe("2026년 12월 7일 (월)");
        expect(root.findAllByProps({ testID: "plain-schedule-detail-time" })).toHaveLength(0);
        expect(text.join(" ")).not.toContain("오후 9:00");
    });

    test.each([
        { stale: false, modeLabel: "자동차 · 38분", savedClock: false },
        { stale: true, modeLabel: "자동차", savedClock: false },
        { stale: true, modeLabel: "자동차 · 28분", savedClock: true },
    ])("지도 카드에서 출발시각과 같은 조회의 소요시간만 보여 준다 (stale=$stale, savedClock=$savedClock)", async ({ stale, modeLabel, savedClock }) => {
        const departure = "2026-12-05T08:40:00+09:00";
        const schedule = makeSchedule({
            id: "2", travelMode: "CAR", notificationEnabled: true, travelMinutes: 28,
            startAt: "2026-12-05T09:30:00+09:00", endAt: "2026-12-05T10:30:00+09:00",
            departAt: savedClock ? departure : "2026-12-05T08:50:00+09:00",
            route: { departureAlarmOnly: true, departureProvider: "TMAP" },
            origin: { name: "동작역", lat: 37.50, lng: 126.98 }, destination: { name: "신림역", lat: 37.48, lng: 126.93 },
        });
        await act(async () => {
            renderer = TestRenderer.create(<ThemeProvider><ScheduleDetailBackground
                presentation={{ item: schedule, currentMemberId: 1, authoritativeDetailLoaded: true, isPlainSchedule: true,
                    recommendedDepartureAt: new Date(departure), departureStatus: { scheduleId: 2,
                        recommendedDepartureAt: departure, travelMinutes: stale ? 28 : 38, stale },
                    insets: { bottom: 0 }, plainHeaderHeight: 96, colors: { background: "#fff" },
                } as unknown as ScheduleDetailPresentation}
                participantCount={0} renderTravelPlanRows={() => null} mapReady={false} mapRevision={0} onMapLoadStateChange={jest.fn()}
            /></ThemeProvider>);
        });
        const root = renderer!.root;
        expect(root.findByProps({ children: "예상 출발" })).toBeTruthy();
        expect(JSON.stringify(renderer!.toJSON())).not.toMatch(/거리로 (예상|예측)|교통 조회 후|등록 직후/);
        expect(root.findByProps({ children: "오전 8:40" })).toBeTruthy();
        expect(root.findByProps({ children: modeLabel })).toBeTruthy();
        if (!savedClock) expect(root.findAllByProps({ children: "자동차 · 28분" })).toHaveLength(0);
        expect(root.findByProps({ accessibilityLabel: "길찾기" }).props.accessibilityRole).toBe("button");
    });

    test("펼친 경로의 메모 버튼은 시트 움직임을 따르고 기존 메모를 연다", async () => {
        const setMemoSheetVisible = jest.fn();
        const sheetTranslateY = new Animated.Value(0);
        const render = (notesText: string | undefined) => <ScheduleDetailBackground
            presentation={{
                isPlainSchedule: false, item: makeSchedule(), notesText,
                colors: {}, insets: { top: 0, bottom: 0 }, travelPlanParticipants: [],
                sheetMinHeight: 180, sheetMaxHeight: 470, sheetMode: "expanded",
                sheetTranslateY, setMemoSheetVisible,
            } as unknown as ScheduleDetailPresentation}
            participantCount={0} renderTravelPlanRows={() => null} mapReady={false} mapRevision={0}
            onMapLoadStateChange={jest.fn()}
        />;
        await act(async () => { renderer = TestRenderer.create(render("자료를 미리 준비하기")); });
        const button = renderer!.root.findByProps({ testID: "schedule-memo-trigger" });
        const memoOverlay = renderer!.root.findAllByType(Animated.View)
            .find(node => node.findAllByProps({ testID: "schedule-memo-trigger" }).length > 0);
        expect(StyleSheet.flatten(memoOverlay?.props.style).transform?.[0].translateY).toBe(sheetTranslateY);
        await act(async () => button.props.onPress());
        expect(setMemoSheetVisible).toHaveBeenCalledWith(true);
        await act(async () => renderer!.update(render(undefined)));
        expect(renderer!.root.findAllByProps({ testID: "schedule-memo-trigger" })).toHaveLength(0);
    });

    test.each([false, true])("경로 일정의 메모 저장 강조는 동작 줄이기를 따른다 (%s)", async (reduceMotion) => {
        const timing = jest.spyOn(Animated, "timing").mockReturnValue({
            start: jest.fn(),
            stop: jest.fn(),
            reset: jest.fn(),
        });
        const keyboardVisible = jest.spyOn(Keyboard, "isVisible").mockReturnValue(true);
        const addListener = Keyboard.addListener.bind(Keyboard);
        let notifyKeyboardHidden: (() => void) | undefined;
        const keyboardListener = jest.spyOn(Keyboard, "addListener").mockImplementation((event, handler) => {
            notifyKeyboardHidden = () => handler({
                duration: 0,
                easing: "keyboard",
                endCoordinates: { screenX: 0, screenY: 874, width: 402, height: 0 },
            });
            return addListener(event, handler);
        });
        const previous = makeSchedule();
        const updated = { ...previous, notes: "수정한 지도 메모" };
        const result = { previous, updated };
        const render = (editing: boolean) => (
            <ScheduleDetailEditingContext.Provider value={editing}>
                <ScheduleDetailEditResultContext.Provider value={result}>
                    <ScheduleDetailBackground
                        presentation={{
                            isPlainSchedule: false, item: updated, notesText: updated.notes,
                            colors: {}, insets: { top: 0, bottom: 0 }, reduceMotion,
                            sheetMinHeight: 180, travelPlanParticipants: [],
                        } as unknown as ScheduleDetailPresentation}
                        participantCount={0} renderTravelPlanRows={() => null}
                        mapReady={false}
                        mapRevision={0}
                        onMapLoadStateChange={jest.fn()}
                    />
                </ScheduleDetailEditResultContext.Provider>
            </ScheduleDetailEditingContext.Provider>
        );
        const memoPulses = () => timing.mock.calls.filter(([, config]) => config.duration === 180);
        const waitForEditorExit = () => act(async () =>
            new Promise<void>(resolve => setTimeout(resolve, SCHEDULE_EDITOR_EXIT_MS)),
        );
        try {
            await act(async () => { renderer = TestRenderer.create(render(true)); });
            await waitForEditorExit();
            expect(memoPulses()).toHaveLength(0);
            await act(async () => { renderer!.update(render(false)); });
            // Let the editor finish while the keyboard is still visible, then deliver its hide event.
            await waitForEditorExit();
            expect(memoPulses()).toHaveLength(0);
            keyboardVisible.mockReturnValue(false);
            await act(async () => { notifyKeyboardHidden?.(); });
            expect(memoPulses()).toHaveLength(reduceMotion ? 0 : 1);
            expect(renderer!.root.findByProps({ testID: "schedule-detail-edit-highlight-memo" }).props.pointerEvents).toBe("none");
        } finally {
            await act(async () => renderer?.unmount());
            renderer = undefined;
            timing.mockRestore();
            keyboardListener.mockRestore();
            keyboardVisible.mockRestore();
        }
    });

    test("지도 없는 일정도 개인 경로가 적용됐다는 상태를 표시한다", async () => {
        const render = (routeSavePending: boolean, routeSaveConfirmed: boolean) => (
            <ThemeProvider>
                <ScheduleDetailBackground
                    presentation={{
                        isPlainSchedule: true,
                        item: makeSchedule({ travelPlanStatus: "READY", routeSetupRequired: false }),
                        colors: {},
                        insets: { bottom: 0 },
                        travelPlanParticipants: [],
                        plainHeaderHeight: 96,
                        routeSavePending,
                        routeSaveConfirmed,
                    } as unknown as ScheduleDetailPresentation}
                    participantCount={0} renderTravelPlanRows={() => null}
                    mapReady={false}
                    mapRevision={0}
                    onMapLoadStateChange={jest.fn()}
                />
            </ThemeProvider>
        );
        await act(async () => { renderer = TestRenderer.create(render(true, false)); });
        const message = () => renderer!.root.findAllByType(Text).find(node => node.props.accessibilityLiveRegion === "polite");
        const confirmation = () => renderer!.root.findAllByProps({ testID: "plain-schedule-route-confirmed" });
        expect(message()?.props.children).toBe("저장 중");
        expect(confirmation()).toHaveLength(0);
        await act(async () => renderer!.update(render(false, true)));
        expect(message()?.props.children).toBe("저장했어요");
        expect(confirmation().length).toBeGreaterThan(0);
        await act(async () => renderer!.update(render(false, false)));
        expect(message()).toBeUndefined();
        expect(confirmation()).toHaveLength(0);
    });
});
