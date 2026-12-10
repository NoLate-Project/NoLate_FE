import React from "react";
import DayEventReturnHighlight from "../src/modules/schedule/components/calendar/DayEventReturnHighlight";
import {
    AccessibilityInfo,
    ActionSheetIOS,
    Animated,
    Dimensions,
    PanResponder,
    ScrollView,
    StyleSheet,
    Text,
    View,
    type GestureResponderEvent,
    type PanResponderGestureState,
} from "react-native";
import TestRenderer, {
    act,
    type ReactTestInstance,
    type ReactTestRenderer,
} from "react-test-renderer";

import {
    getAgendaDateTransitionDuration,
    MonthAgendaList,
    SelectedDayAgendaPanel,
} from "../src/modules/schedule/components/list/ScheduleAgendaViews";
import ScheduleAgendaCard from "../src/modules/schedule/components/list/ScheduleAgendaCard";
import { ThemeProvider } from "../src/modules/theme/ThemeContext";
import type { ScheduleItem } from "../src/modules/schedule/types";

jest.mock("@expo/vector-icons", () => ({
    Ionicons: "Ionicons",
}));
jest.mock("../src/modules/advertising/ScheduleBannerAd", () => ({
    ScheduleBannerAd: ({ placement }: { placement: string }) => {
        const { View } = require("react-native");
        return <View testID={`schedule-${placement}-banner`} />;
    },
}));

const category: ScheduleItem["category"] = {
    id: "work",
    title: "업무",
    color: "#2563EB",
};

function schedule(
    id: string,
    day: number,
    hour: number,
    title = id,
    scheduleCategory = category
): ScheduleItem {
    const start = new Date(2026, 6, day, hour, 0, 0, 0);
    const end = new Date(start.getTime() + 60 * 60_000);
    return {
        id,
        title,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        category: scheduleCategory,
    };
}

function renderedText(renderer: ReactTestRenderer) {
    return renderer.root
        .findAllByType(Text)
        .map((node) => node.props.children)
        .flat(Infinity)
        .filter((value): value is string | number => (
            typeof value === "string" || typeof value === "number"
        ))
        .join(" ");
}

function renderedNodeText(node: ReactTestInstance) {
    return node
        .findAllByType(Text)
        .map((textNode) => textNode.props.children)
        .flat(Infinity)
        .filter((value): value is string | number => (
            typeof value === "string" || typeof value === "number"
        ))
        .join(" ");
}

function gesture(dy: number, vy: number): PanResponderGestureState {
    return {
        stateID: 1,
        moveX: 0,
        moveY: dy,
        x0: 0,
        y0: 0,
        dx: 0,
        dy,
        vx: 0,
        vy,
        numberActiveTouches: 0,
        _accountsForMovesUpTo: 0,
    };
}

function gestureEvent(touchCount = 1): GestureResponderEvent {
    return {
        nativeEvent: {
            touches: Array.from({ length: touchCount }, () => ({})),
        },
    } as GestureResponderEvent;
}

function panResponderFromConfig(
    config: Parameters<typeof PanResponder.create>[0]
): ReturnType<typeof PanResponder.create> {
    return {
        panHandlers: {
            onStartShouldSetResponder: config.onStartShouldSetPanResponder,
            onStartShouldSetResponderCapture:
                config.onStartShouldSetPanResponderCapture,
            onMoveShouldSetResponder: config.onMoveShouldSetPanResponder,
            onMoveShouldSetResponderCapture:
                config.onMoveShouldSetPanResponderCapture,
            onResponderGrant: config.onPanResponderGrant,
            onResponderMove: config.onPanResponderMove,
            onResponderRelease: config.onPanResponderRelease,
            onResponderTerminate: config.onPanResponderTerminate,
            onResponderTerminationRequest:
                config.onPanResponderTerminationRequest,
        },
        getInteractionHandle: () => null,
    } as ReturnType<typeof PanResponder.create>;
}

describe("schedule agenda presentation", () => {
    let renderer: ReactTestRenderer | undefined;

    beforeAll(() => {
        (
            globalThis as typeof globalThis & {
                IS_REACT_ACT_ENVIRONMENT: boolean;
            }
        ).IS_REACT_ACT_ENVIRONMENT = true;
    });

    afterEach(async () => {
        await act(async () => {
            renderer?.unmount();
        });
        renderer = undefined;
        jest.restoreAllMocks();
    });

    test("공유로 빠르게 저장한 일정은 경로 미설정 상태를 표시한다", async () => {
        const item = {
            ...schedule("shared-quick", 14, 19, "저녁 약속"),
            routeSetupRequired: true,
        };

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <ScheduleAgendaCard item={item} onPress={jest.fn()} />
                </ThemeProvider>
            );
        });

        expect(renderedText(renderer!)).toContain("경로 미설정");
        const card = renderer!.root.find((node) => (
            typeof node.props.accessibilityLabel === "string" &&
            node.props.accessibilityLabel.includes("저녁 약속")
        ));
        expect(card.props.accessibilityLabel).toContain("경로 미설정");
    });

    test("목록형에서도 공유 권한을 읽고 경로 미설정 일정의 이전 출발시각은 숨긴다", async () => {
        const onEdit = jest.fn();
        const onDelete = jest.fn();
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <MonthAgendaList
                        visibleMonth="2026-07-14"
                        items={[{
                            ...schedule("shared-list", 14, 9, "긴 제목도 원문을 유지하는 공동 일정"),
                            category: { ...category, shared: true, sharePermission: "EDITOR" },
                            locationName: "회의실 A",
                            departAt: new Date(2026, 6, 14, 8, 17).toISOString(),
                            travelMinutes: 43,
                            routeSetupRequired: true,
                        }]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()}
                        getScheduleSwipeActions={() => ({ onEdit, onDelete })}
                        onRequestViewMode={jest.fn()}
                    />
                </ThemeProvider>
            );
        });
        expect(renderedText(renderer!)).toContain("공유");
        expect(renderedText(renderer!)).toContain("경로 미설정");
        expect(renderedText(renderer!)).not.toContain("8:17");
        const card = renderer!.root.findByProps({ testID: "month-agenda-card" });
        expect(card.props.accessibilityLabel).toContain("공유 일정, 편집 가능");
        expect(card.props.accessibilityLabel).not.toContain("출발");
        act(() => card.props.onAccessibilityAction({ nativeEvent: { actionName: "edit" } }));
        act(() => card.props.onAccessibilityAction({ nativeEvent: { actionName: "delete" } }));
        expect(onEdit).toHaveBeenCalledTimes(1);
        expect(onDelete).toHaveBeenCalledTimes(1);
    });

    test("경로 설정은 해당 일정에만 표시하고 목록 위에 중복 안내를 만들지 않는다", async () => {
        const onOpenRouteSetup = jest.fn();

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <SelectedDayAgendaPanel
                        selectedDay="2026-07-14"
                        items={[
                            { ...schedule("other-day", 15, 9, "내일 회의"), routeSetupRequired: true },
                            { ...schedule("meeting", 14, 10, "회의"), routeSetupRequired: true },
                            schedule("ready", 14, 12, "경로가 있는 일정"),
                        ]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()}
                        onOpenRouteSetup={onOpenRouteSetup}
                        onRequestViewMode={jest.fn()}
                    />
                </ThemeProvider>
            );
        });

        expect(renderedText(renderer!)).not.toContain("경로 미설정 1개");
        expect(renderedText(renderer!)).toContain("경로 설정");
        const scroll = renderer!.root.findByType(ScrollView);
        const notice = scroll.findByProps({ testID: "agenda-route-required-badge" });

        const stopPropagation = jest.fn();
        await act(async () => notice.props.onPress({ stopPropagation }));
        expect(stopPropagation).toHaveBeenCalledTimes(1);
        expect(onOpenRouteSetup).toHaveBeenCalledWith("meeting");
        const card = scroll.findAllByProps({ testID: "selected-day-agenda-card" })
            .find(node => node.props.accessibilityLabel?.startsWith("회의,"))!;
        act(() => card.props.onAccessibilityAction({ nativeEvent: { actionName: "routeSetup" } }));
        expect(onOpenRouteSetup).toHaveBeenCalledTimes(2);
    });

    test("월간 시트의 경로 설정과 일정 본문은 각각 해당 화면을 연다", async () => {
        const onOpenRouteSetup = jest.fn();
        const onOpenSchedule = jest.fn();

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <SelectedDayAgendaPanel
                        sheetDisclosure={{ expanded: true, onChange: jest.fn() }}
                        selectedDay="2026-07-14"
                        items={[
                            { ...schedule("meeting", 14, 10, "회의"), routeSetupRequired: true },
                            schedule("lunch", 14, 12, "점심"),
                        ]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={onOpenSchedule}
                        onOpenRouteSetup={onOpenRouteSetup}
                        onRequestViewMode={jest.fn()}
                    />
                </ThemeProvider>
            );
        });

        const root = renderer!.root;
        const routeAction = root.findByProps({ testID: "agenda-route-setup-action" });
        expect(routeAction.props.accessibilityLabel).toBe("회의 경로 설정");
        expect(root.findAllByProps({ testID: "agenda-route-required-badge" })).toHaveLength(0);
        act(() => routeAction.props.onPress());
        expect(onOpenRouteSetup).toHaveBeenCalledWith("meeting");
        expect(onOpenSchedule).not.toHaveBeenCalled();

        const card = root.findAllByProps({ testID: "selected-day-agenda-card" })
            .find(node => node.props.accessibilityLabel?.startsWith("회의,"))!;
        act(() => card.props.onPress());
        expect(onOpenSchedule).toHaveBeenCalledWith("meeting", expect.any(Function));
    });

    test("월간 시트는 출발 아래에 종료 시각을 표시하고 긴 도착지에 공간을 남긴다", async () => {
        const destination = "서울 성동구 성수동 서울숲 커뮤니티센터 별관";
        const getDimensions = Dimensions.get.bind(Dimensions);
        jest.spyOn(Dimensions, "get").mockImplementation(name => ({ ...getDimensions(name), fontScale: 1 }));
        jest.spyOn(Date, "now").mockReturnValue(new Date(2026, 6, 14, 8).getTime());
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <ScheduleAgendaCard
                        item={{
                            ...schedule("meeting", 14, 10, "고객 미팅"),
                            locationName: destination,
                            notificationEnabled: true, travelMode: "TRANSIT",
                            travelMinutes: 20,
                            departAt: new Date(2026, 6, 14, 9, 40).toISOString(),
                        }}
                        groupRow
                        daily
                        inAgendaSheet
                        onPress={jest.fn()}
                    />
                </ThemeProvider>
            );
        });

        const context = renderer!.root.findByProps({ testID: "agenda-card-context-row" });
        expect(context.findByProps({ name: "location-outline" })).toBeDefined();
        const location = context.findByProps({ testID: "agenda-card-location-row" });
        expect(location.findByType(Text).props).toMatchObject({ children: destination, numberOfLines: 1, ellipsizeMode: "tail" });
        const time = renderer!.root.findByProps({ testID: "agenda-card-time-column" });
        expect(time.findAllByType(Text).map(node => node.props.children)).toEqual(["오전 9:40", "오전 11:00"]);
        expect(context.findAllByProps({ testID: "agenda-card-departure-row" })).toHaveLength(0);
        const label = renderer!.root.findAllByProps({ testID: "selected-day-agenda-card" })[0].props.accessibilityLabel;
        expect(label).toContain("오전 9:40 예상 출발, 오전 11:00 종료");
        expect(label).not.toContain("오전 10:00");
        expect(label).toContain(destination);
    });

    test.each([true, false])("상세형과 목록형은 출발에만 여유와 이동을 반영하고 종료 시각은 유지한다 (daily=%s)", async daily => {
        const item = { ...schedule("rehearsal", 14, 21, "공연 리허설"), travelMode: "CAR" as const,
            notificationEnabled: true, travelMinutes: 40, route: { departureAlarmOnly: true, arrivalLeadMinutes: 150 } };
        const render = (travelMinutes?: number) => <ThemeProvider><ScheduleAgendaCard
            item={{ ...item, travelMinutes }} groupRow daily={daily} inAgendaSheet={daily} onPress={jest.fn()} />
        </ThemeProvider>;
        await act(async () => { renderer = TestRenderer.create(render(40)); });
        const labels = () => renderer!.root.findByProps({ testID: "agenda-card-time-column" })
            .findAllByType(Text).map(node => node.props.children);
        expect(labels()).toEqual(["오후 5:50", "오후 10:00"]);
        expect(renderedText(renderer!)).not.toContain("오후 9:00");
        await act(async () => { renderer!.update(render()); });
        expect(labels()).toEqual(["오후 6:30", "도착 목표", "오후 10:00"]);
    });

    test("전날 출발의 날짜를 유지하고 종료 미설정이나 유효하지 않은 종료 시각은 생략한다", async () => {
        const getDimensions = Dimensions.get.bind(Dimensions);
        jest.spyOn(Dimensions, "get").mockImplementation(name => ({ ...getDimensions(name), fontScale: 1 }));
        const event = {
            ...schedule("early", 14, 1), travelMode: "CAR" as const, notificationEnabled: true,
            travelMinutes: 40, route: { departureAlarmOnly: true, arrivalLeadMinutes: 150 },
            departAt: new Date(2026, 6, 13, 21, 50).toISOString(),
        };
        const render = (changes: Partial<ScheduleItem>) => <ThemeProvider>
            <ScheduleAgendaCard item={{ ...event, ...changes }} groupRow daily inAgendaSheet onPress={jest.fn()} />
        </ThemeProvider>;
        await act(async () => { renderer = TestRenderer.create(render({ hasEndTime: false })); });
        const column = () => renderer!.root.findByProps({ testID: "agenda-card-time-column" }).findAllByType(Text);
        const label = () => renderer!.root.findAllByProps({ testID: "selected-day-agenda-card" })[0].props.accessibilityLabel;
        expect(column().map(node => node.props.children)).toEqual(["전날\n오후 9:50"]);
        expect(column()[0].props.numberOfLines).not.toBe(1);
        expect(label()).not.toContain("종료");
        for (const endAt of ["invalid", event.startAt, event.departAt]) {
            await act(async () => { renderer!.update(render({ endAt })); });
            expect(column()).toHaveLength(1);
            expect(label()).not.toContain("종료");
        }
        await act(async () => { renderer!.update(render({ myDepartedAt: new Date(2026, 6, 13, 21, 40).toISOString() })); });
        expect(column().map(node => node.props.children)).toEqual(["전날\n오후 9:40", "실제 출발", "오전 2:00"]);
        expect(label()).toContain("전날 오후 9:40 실제 출발, 오전 2:00 종료");
    });

    test("월간 시트 연결선은 시간 일정의 첫 점과 마지막 점 사이에만 나타난다", async () => {
        const getDimensions = Dimensions.get.bind(Dimensions);
        jest.spyOn(Dimensions, "get").mockImplementation(name => ({ ...getDimensions(name), fontScale: 1 }));
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <SelectedDayAgendaPanel
                        sheetDisclosure={{ expanded: true, onChange: jest.fn() }}
                        selectedDay="2026-07-14"
                        items={[
                            { ...schedule("all-day", 14, 0), allDay: true },
                            schedule("first", 14, 9),
                            schedule("middle", 14, 12),
                            schedule("last", 14, 15),
                        ]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()}
                        onRequestViewMode={jest.fn()}
                    />
                </ThemeProvider>
            );
        });

        const cards = renderer!.root.findAllByType(ScheduleAgendaCard);
        expect(cards.map(card => card.props.agendaTimeline)).toEqual([
            undefined,
            { above: false, below: true },
            { above: true, below: true },
            { above: true, below: false },
        ]);
        const connectors = renderer!.root.findAllByType(View)
            .filter(node => node.props.testID === "agenda-timeline-connector");
        expect(connectors.map(connector => StyleSheet.flatten(connector.props.style))).toEqual([
            expect.objectContaining({ top: 22.5, bottom: 0 }),
            expect.objectContaining({ top: 0, bottom: 0 }),
            expect.objectContaining({ top: 0, height: 22.5, bottom: undefined }),
        ]);
    });

    test("상세형 하단 손잡이는 위로 스와이프할 때만 목록형을 요청한다", async () => {
        let panResponderConfig: Parameters<typeof PanResponder.create>[0] | undefined;
        jest.spyOn(PanResponder, "create").mockImplementation((config) => {
            panResponderConfig = config;
            return panResponderFromConfig(config);
        });
        const onRequestViewMode = jest.fn();

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <SelectedDayAgendaPanel
                        selectedDay="2026-07-14"
                        items={[]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()}
                        onRequestViewMode={onRequestViewMode}
                    />
                </ThemeProvider>
            );
        });

        const event = {} as GestureResponderEvent;
        expect(panResponderConfig).toBeDefined();
        const gestureHeader = renderer!.root.findByProps({
            testID: "month-agenda-detail-gesture-handle",
        });
        expect(gestureHeader.props.onMoveShouldSetResponderCapture(
            event,
            gesture(-12, -0.1)
        )).toBe(true);
        expect(gestureHeader.props.onResponderTerminationRequest(
            event,
            gesture(-12, -0.1)
        )).toBe(false);

        await act(async () => {
            gestureHeader.props.onResponderGrant(event, gesture(-52, -0.1));
            gestureHeader.props.onResponderMove(event, gesture(-52, -0.1));
            gestureHeader.props.onResponderRelease(
                event,
                gesture(-52, -0.1)
            );
        });
        await act(async () => {
            gestureHeader.props.onResponderGrant(event, gesture(52, 0.1));
            gestureHeader.props.onResponderMove(event, gesture(52, 0.1));
            gestureHeader.props.onResponderRelease(
                event,
                gesture(52, 0.1)
            );
        });

        expect(onRequestViewMode).toHaveBeenNthCalledWith(1, "list");
        expect(onRequestViewMode).toHaveBeenCalledTimes(1);
        expect(renderer!.root.findByType(ScrollView).props
            .onMoveShouldSetResponderCapture).toBeUndefined();
        expect(renderer!.root.findAllByProps({
            children: "7월 14일 화요일",
        })).toHaveLength(0);
    });

    test("목록형 핸들은 아래 드래그만 상세형 전환을 요청한다", async () => {
        let panResponderConfig: Parameters<typeof PanResponder.create>[0] | undefined;
        jest.spyOn(PanResponder, "create").mockImplementation((config) => {
            panResponderConfig = config;
            return panResponderFromConfig(config);
        });
        const onRequestViewMode = jest.fn();

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <MonthAgendaList
                        visibleMonth="2026-07-14"
                        items={[]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()}
                        onRequestViewMode={onRequestViewMode}
                    />
                </ThemeProvider>
            );
        });

        const event = {} as GestureResponderEvent;
        expect(panResponderConfig).toBeDefined();
        const gestureHeader = renderer!.root.findByProps({
            testID: "month-agenda-list-gesture-handle",
        });
        expect(gestureHeader.props.onMoveShouldSetResponderCapture(
            event,
            gesture(12, 0.1)
        )).toBe(true);

        await act(async () => {
            gestureHeader.props.onResponderRelease(
                event,
                gesture(52, 0.1)
            );
            gestureHeader.props.onResponderRelease(
                event,
                gesture(-52, -0.1)
            );
            gestureHeader.props.onResponderRelease(
                event,
                gesture(20, 0.1)
            );
        });

        expect(onRequestViewMode).toHaveBeenCalledTimes(1);
        expect(onRequestViewMode).toHaveBeenCalledWith("detail");

        const handle = renderer!.root.find((node) => (
            node.props.accessibilityLabel === "일정 보기 방식"
        ));
        const scroll = renderer!.root.findByType(ScrollView);
        expect(scroll.findAll((node) => (
            node.props.accessibilityLabel === "일정 보기 방식"
        ))).toHaveLength(0);
        expect(handle.props.accessibilityValue).toEqual({ text: "목록형" });
        expect(handle.props.accessibilityActions).toEqual([
            { name: "decrement", label: "상세형으로 변경" },
        ]);

        await act(async () => handle.props.onAccessibilityAction({
            nativeEvent: { actionName: "decrement" },
        }));
        await act(async () => handle.props.onAccessibilityAction({
            nativeEvent: { actionName: "increment" },
        }));
        expect(onRequestViewMode).toHaveBeenCalledTimes(2);
        expect(onRequestViewMode).toHaveBeenLastCalledWith("detail");
    });

    test("패널 손잡이 드래그 도중 두 번째 손가락이 추가되면 전환을 취소한다", async () => {
        jest.spyOn(PanResponder, "create").mockImplementation((config) => (
            panResponderFromConfig(config)
        ));
        const onRequestViewMode = jest.fn();

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <SelectedDayAgendaPanel
                        selectedDay="2026-07-14"
                        items={[]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()}
                        onRequestViewMode={onRequestViewMode}
                    />
                </ThemeProvider>
            );
        });

        const gestureHeader = renderer!.root.findByProps({
            testID: "month-agenda-detail-gesture-handle",
        });
        const verticalGesture = gesture(-52, -0.1);

        expect(gestureHeader.props.onMoveShouldSetResponderCapture(
            gestureEvent(),
            verticalGesture
        )).toBe(true);

        await act(async () => {
            gestureHeader.props.onResponderGrant(
                gestureEvent(),
                verticalGesture
            );
            gestureHeader.props.onResponderMove(
                gestureEvent(2),
                verticalGesture
            );
            gestureHeader.props.onResponderRelease(
                gestureEvent(0),
                verticalGesture
            );
        });

        expect(onRequestViewMode).not.toHaveBeenCalled();
    });

    test("월간 일정 시트는 낮은 높이에서도 일정을 표시하고 탭으로 펼친다", async () => {
        const onChange = jest.fn();
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <SelectedDayAgendaPanel
                        selectedDay="2026-07-14"
                        items={[schedule("test", 14, 8, "오전 일정")]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        sheetDisclosure={{ expanded: false, onChange }}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()}
                        onRequestViewMode={jest.fn()}
                    />
                </ThemeProvider>
            );
        });
        const toggle = renderer!.root.findAllByProps({ testID: "agenda-sheet-toggle" })
            .find(node => typeof node.props.onPress === "function");
        expect(toggle?.props.accessibilityState).toEqual({ expanded: false });
        expect(renderedText(renderer!)).toContain("오전 일정");
        await act(async () => toggle!.props.onPress());
        expect(onChange).toHaveBeenCalledWith(true);
    });

    test("오늘의 현재 시각은 접힌 시트와 펼친 시트에서 같은 시간순에 표시된다", async () => {
        const getDimensions = Dimensions.get.bind(Dimensions);
        jest.spyOn(Dimensions, "get").mockImplementation(name => ({ ...getDimensions(name), fontScale: 1 }));
        jest.useFakeTimers();
        jest.setSystemTime(new Date(2026, 6, 14, 12, 18));
        const items = [
            schedule("earlier", 14, 8, "오전 일정"),
            { ...schedule("later", 14, 15, "오후 일정"), locationName: "출발 장소 → 도착 장소" },
            schedule("other", 15, 9, "다음 날 일정"),
        ];
        const panel = (selectedDay: string, expanded: boolean) => (
            <ThemeProvider>
                <SelectedDayAgendaPanel selectedDay={selectedDay} items={items} loading={false} error={null}
                    bottomInset={0} onPressRetry={jest.fn()} onOpenSchedule={jest.fn()} onRequestViewMode={jest.fn()}
                    sheetDisclosure={{ expanded, onChange: jest.fn() }} />
            </ThemeProvider>
        );

        try {
            await act(async () => { renderer = TestRenderer.create(panel("2026-07-14", true)); });
            const text = renderedText(renderer!);
            expect(text.indexOf("오전 일정")).toBeLessThan(text.indexOf("오후 12:18"));
            expect(text.indexOf("오후 12:18")).toBeLessThan(text.indexOf("오후 일정"));
            const locationRow = renderer!.root.findByProps({ testID: "agenda-card-location-row" });
            expect(renderedNodeText(locationRow)).toBe("도착 장소");
            expect(locationRow.findByProps({ name: "location-outline" })).toBeDefined();

            await act(async () => { renderer!.update(panel("2026-07-14", false)); });
            expect(renderer!.root.findByProps({ testID: "agenda-now-line" }).props.accessibilityLabel).toBe("현재 시각 오후 12:18");
            expect(renderer!.root.findByType(ScrollView).findByProps({ testID: "agenda-now-line" })).toBeDefined();
            const clockMotion = jest.spyOn(Animated, "timing");
            await act(async () => { jest.advanceTimersByTime(60_024); });
            expect(renderer!.root.findByProps({ testID: "agenda-now-line" }).props.accessibilityLabel).toBe("현재 시각 오후 12:19");
            expect(StyleSheet.flatten(renderer!.root.findByProps({ testID: "agenda-now-rule" }).props.style).opacity).toBe(0.64);
            expect(clockMotion).toHaveBeenCalledWith(expect.any(Animated.Value), expect.objectContaining({ duration: 240, useNativeDriver: true }));
            await act(async () => { renderer!.update(panel("2026-07-15", true)); });
            expect(renderer!.root.findAllByProps({ testID: "agenda-now-line" })).toHaveLength(0);

            jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
            await act(async () => { renderer!.update(panel("2026-07-14", false)); });
            clockMotion.mockClear();
            await act(async () => { jest.advanceTimersByTime(60_000); });
            expect(renderer!.root.findByProps({ testID: "agenda-now-line" }).props.accessibilityLabel).toBe("현재 시각 오후 12:20");
            expect(clockMotion).not.toHaveBeenCalledWith(expect.any(Animated.Value), expect.objectContaining({ duration: 240 }));
        } finally {
            jest.useRealTimers();
        }
    });

    test.each([false, true])("일정 시작을 지나면 같은 현재 시각 선이 일정 아래로 이동한다 (펼침 %s)", async expanded => {
        jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
        const getDimensions = Dimensions.get.bind(Dimensions);
        jest.spyOn(Dimensions, "get").mockImplementation(name => ({ ...getDimensions(name), fontScale: 1 }));
        jest.useFakeTimers();
        jest.setSystemTime(new Date(2026, 6, 14, 12, 18, 58));
        const startingItem = {
            ...schedule("starting", 14, 12, "곧 시작하는 일정"),
            startAt: new Date(2026, 6, 14, 12, 19).toISOString(),
        };
        const scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo").mockImplementation(() => {});

        try {
            await act(async () => {
                renderer = TestRenderer.create(
                    <ThemeProvider>
                        <SelectedDayAgendaPanel selectedDay="2026-07-14" items={[startingItem]}
                            loading={false} error={null} bottomInset={0} onPressRetry={jest.fn()}
                            onOpenSchedule={jest.fn()} onRequestViewMode={jest.fn()}
                            sheetDisclosure={{ expanded, onChange: jest.fn() }} />
                    </ThemeProvider>,
                );
            });
            const marker = () => renderer!.root.findByProps({ testID: "agenda-now-line" });
            const rowOrder = () => renderer!.root.findAll(node =>
                node.props.testID === "agenda-now-line" || node.props.testID === "selected-day-agenda-card",
            ).map(node => node.props.testID);
            const originalMarker = marker();
            const scroll = () => renderer!.root.findByType(ScrollView);
            const layoutClock = (y: number) => {
                const clockRow = renderer!.root.findAll(node => node.props.layout?.duration === 280 && node.props.onLayout)[0];
                clockRow.props.onLayout({ nativeEvent: { layout: { y, height: 28 } } });
            };
            const before = rowOrder();
            expect(before.indexOf("agenda-now-line")).toBeLessThan(before.indexOf("selected-day-agenda-card"));
            await act(async () => {
                scroll().props.onLayout({ nativeEvent: { layout: { height: 72 } } });
                layoutClock(0);
            });

            await act(async () => { jest.advanceTimersByTime(2_024); });
            const after = rowOrder();
            expect(marker()).toBe(originalMarker);
            expect(marker().props.accessibilityLabel).toBe("현재 시각 오후 12:19");
            expect(after.indexOf("selected-day-agenda-card")).toBeLessThan(after.indexOf("agenda-now-line"));
            await act(async () => { layoutClock(64); });
            if (expanded) {
                expect(scrollTo).not.toHaveBeenCalled();
            } else {
                expect(scrollTo).toHaveBeenLastCalledWith({ y: 24, animated: true });
                scrollTo.mockClear();
                await act(async () => {
                    scroll().props.onScrollBeginDrag();
                    layoutClock(96);
                });
                expect(scrollTo).not.toHaveBeenCalled();
            }
        } finally {
            scrollTo.mockRestore();
            jest.useRealTimers();
        }
    });

    test.each([false, true])("날짜 전환 중에는 이전 목록을 숨기고 최근 선택의 일정만 조작한다 (펼침 %s)", async expanded => {
        jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
        const transitionDuration = getAgendaDateTransitionDuration(1);
        const completions: Animated.EndCallback[] = [];
        const timing = Animated.timing.bind(Animated);
        const motion = jest.spyOn(Animated, "timing").mockImplementation((value, config) => (
            config.duration === transitionDuration ? {
                start: callback => { if (callback) completions.push(callback); },
                stop: jest.fn(),
                reset: jest.fn(),
            } : timing(value, config)
        ));
        const items = [schedule("first", 14, 9, "이전 일정"), schedule("next", 15, 9, "다음 일정")];
        const renderDate = (day: string, dayItems = items) => (
            <ThemeProvider>
                <SelectedDayAgendaPanel selectedDay={`2026-07-${day}`} items={dayItems}
                    loading={false} error={null} bottomInset={0} onPressRetry={jest.fn()}
                    onOpenSchedule={jest.fn()} onRequestViewMode={jest.fn()}
                    sheetDisclosure={{ expanded, onChange: jest.fn() }} />
            </ThemeProvider>
        );
        const scrolls = () => renderer!.root.findAllByType(ScrollView);
        await act(async () => { renderer = TestRenderer.create(renderDate("14")); });
        const firstList = scrolls()[0];
        await act(async () => { renderer!.update(renderDate("15")); });

        expect(scrolls()[0]).toBe(firstList);
        expect(scrolls().map(node => node.props.scrollEnabled)).toEqual([false, true]);
        expect(renderedNodeText(scrolls()[1])).toContain("다음 일정");
        expect(renderer!.root.findAll(node => node.props.accessibilityElementsHidden === true &&
            node.props.pointerEvents === "none").length).toBeGreaterThan(0);

        await act(async () => { renderer!.update(renderDate("16")); });
        expect(renderedText(renderer!)).not.toContain("이전 일정");
        expect(renderedNodeText(scrolls()[1])).toContain("일정이 없어요");
        await act(async () => { completions[0]({ finished: true }); });
        expect(scrolls()).toHaveLength(2);
        await act(async () => { completions[1]({ finished: true }); });
        expect(scrolls()).toHaveLength(1);
        expect(renderedText(renderer!)).not.toContain("다음 일정");

        await act(async () => { renderer!.update(renderDate("16", [...items, schedule("late-data", 16, 12)])); });
        expect(motion.mock.calls.filter(([, config]) => config.duration === transitionDuration)).toHaveLength(2);
        expect(renderedNodeText(scrolls()[0])).toContain("late-data");
    });

    test.each(["detail", "list"])("저장은 편집기를 닫은 뒤 새 행만 순서대로 삽입한다 (%s)", async mode => {
        jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
        jest.useFakeTimers();
        const initial = [schedule("earlier", 14, 9, "오전 일정"), schedule("later", 14, 16, "오후 일정")];
        const inserted = schedule("saved", 14, 11, "새 일정");
        const renderPanel = (visible: boolean, saved = false) => {
            const shared = {
                items: saved ? [...initial, inserted] : initial,
                loading: false, error: null, bottomInset: 0, onPressRetry: jest.fn(),
                onOpenSchedule: jest.fn(), onRequestViewMode: jest.fn(),
                saveReturnVisible: visible, reduceEntryMotion: false,
            };
            return <ThemeProvider>
                {mode === "detail" ? <SelectedDayAgendaPanel {...shared} selectedDay="2026-07-14"
                    sheetDisclosure={{ expanded: true, onChange: jest.fn() }} savedItemId={saved ? inserted.id : undefined} />
                    : <MonthAgendaList {...shared} visibleMonth="2026-07-01" entryDate="2026-07-14"
                        savedEntry={saved ? { itemId: inserted.id, categoryId: category.id } : undefined} />}
            </ThemeProvider>;
        };
        const cards = () => renderer!.root.findAllByType(ScheduleAgendaCard);
        const entrances = () => renderer!.root.findAll(node => node.type === View && node.props.entering?.delay === 76);
        try {
            await act(async () => { renderer = TestRenderer.create(renderPanel(false)); });
            const laterCard = cards()[1];
            await act(async () => { renderer!.update(renderPanel(false, true)); });
            expect(cards().map(card => card.props.item.id)).toEqual(["earlier", "later"]);
            await act(async () => { renderer!.update(renderPanel(true, true)); });
            expect(cards().map(card => card.props.item.id)).toEqual(["earlier", "later"]);

            await act(async () => { jest.advanceTimersByTime(40); });
            expect(cards().map(card => card.props.item.id)).toEqual(["earlier", "saved", "later"]);
            expect(cards()[2]).toBe(laterCard);
            expect(entrances()).toHaveLength(1);
            expect(entrances()[0].findByType(ScheduleAgendaCard).props.item.id).toBe("saved");

            await act(async () => { jest.advanceTimersByTime(310); });
            await act(async () => { renderer!.update(renderPanel(false, true)); });
            await act(async () => { renderer!.update(renderPanel(true, true)); });
            expect(cards().map(card => card.props.item.id)).toEqual(["earlier", "saved", "later"]);
            expect(entrances()).toHaveLength(0);
        } finally {
            jest.useRealTimers();
        }
    });

    test("상세형은 선택한 날짜의 일정만 시간순으로 표시한다", async () => {
        const onOpenSchedule = jest.fn();
        const onRequestViewMode = jest.fn();

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <SelectedDayAgendaPanel
                        selectedDay="2026-07-14"
                        items={[
                            schedule("later", 14, 15, "오후 일정"),
                            schedule("outside", 15, 9, "다른 날 일정"),
                            schedule("earlier", 14, 8, "오전 일정"),
                        ]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={onOpenSchedule}
                        onRequestViewMode={onRequestViewMode}
                    />
                </ThemeProvider>
            );
        });

        const text = renderedText(renderer!);
        expect(text).toContain("7월 14일 화요일");
        expect(text).not.toMatch(/2\s*개의 일정/);
        expect(text.indexOf("오전 일정")).toBeLessThan(text.indexOf("오후 일정"));
        expect(text).not.toContain("다른 날 일정");
        const detailCards = renderer!.root.findAllByType(ScheduleAgendaCard);
        expect(detailCards).toHaveLength(2);
        expect(detailCards.every((card) => card.props.groupRow === true)).toBe(true);
        expect(renderer!.root.findByProps({
            testID: "selected-day-agenda-group",
        })).toBeDefined();
        expect(StyleSheet.flatten(renderer!.root.findByProps({
            testID: "selected-day-agenda-group",
        }).props.style).backgroundColor).toBeUndefined();
        const detailScroll = renderer!.root.findByType(ScrollView);
        expect(StyleSheet.flatten(detailScroll.props.style).marginBottom).toBe(70);
        expect(StyleSheet.flatten(detailScroll.props.contentContainerStyle).paddingBottom)
            .toBe(24);
        expect(renderer!.root.findAllByProps({
            testID: "selected-day-agenda-divider",
        }).length).toBeGreaterThan(0);
        const detailCard = renderer!.root.findAllByProps({
            testID: "selected-day-agenda-card",
        })[0];
        expect(StyleSheet.flatten(detailCard.props.style({
            pressed: false,
        })).minHeight).toBe(64);
        expect(StyleSheet.flatten(renderer!.root.findAllByProps({
            testID: "selected-day-agenda-card-rail",
        })[0].props.style).marginVertical).toBe(14);
        expect(StyleSheet.flatten(renderer!.root.findAllByProps({
            testID: "selected-day-agenda-card-content",
        })[0].props.style)).toMatchObject({
            paddingVertical: 12,
            gap: 4,
        });
        expect(renderer!.root.findAllByType(View).filter((node) => (
            node.props.testID === "agenda-card-time-column"
        ))).toHaveLength(2);
        expect(renderer!.root.findAllByProps({
            name: "chevron-forward-outline",
        })).toHaveLength(0);

        const targetCard = renderer!.root.findAll((node) => (
            typeof node.props.onPress === "function"
            && String(node.props.accessibilityLabel).startsWith("오전 일정")
        ))[0];
        await act(async () => targetCard?.props.onPress());
        expect(onOpenSchedule).toHaveBeenCalledWith("earlier", expect.any(Function));

        const handle = renderer!.root.find((node) => (
            node.props.accessibilityLabel === "일정 보기 방식"
        ));
        expect(handle.props.accessibilityValue).toEqual({ text: "상세형" });
        expect(handle.props.accessibilityActions).toEqual([
            { name: "increment", label: "목록형으로 변경" },
        ]);
        await act(async () => handle.props.onAccessibilityAction({
            nativeEvent: { actionName: "increment" },
        }));
        await act(async () => handle.props.onAccessibilityAction({
            nativeEvent: { actionName: "decrement" },
        }));
        expect(onRequestViewMode).toHaveBeenNthCalledWith(1, "list");
        expect(onRequestViewMode).toHaveBeenCalledTimes(1);
    });

    test("상세형 연속 일정 카드는 전체 날짜 범위와 N박 N일을 표시한다", async () => {
        const getDimensions = Dimensions.get.bind(Dimensions);
        jest.spyOn(Dimensions, "get").mockImplementation(name => ({ ...getDimensions(name), fontScale: 1 }));
        const multiDay = {
            ...schedule("multi-day", 14, 9, "인천여행"),
            startAt: new Date(2026, 6, 14, 9).toISOString(),
            endAt: new Date(2026, 6, 16, 11).toISOString(),
            notificationEnabled: true, travelMode: "TRANSIT" as const,
            travelMinutes: 43,
            departAt: new Date(2026, 6, 14, 8, 17).toISOString(),
            locationName: "인천역",
        };

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <SelectedDayAgendaPanel
                        selectedDay="2026-07-15"
                        items={[multiDay]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()}
                        onRequestViewMode={jest.fn()}
                    />
                </ThemeProvider>
            );
        });

        const text = renderedText(renderer!);
        expect(text).toContain("2박 3일");
        expect(text).toContain("7월 14일–16일");
        expect(text).not.toContain("오전 9:00");
        expect(text).toContain("7/16\n오전 11:00");
        expect(text).not.toContain("예상 출발");
        const titleRow = renderer!.root.findByProps({ testID: "agenda-card-title-row" });
        expect(titleRow.findByType(Text).props.numberOfLines).toBe(2);
        const timeColumn = renderer!.root.findByProps({ testID: "agenda-card-time-column" });
        expect(renderedNodeText(timeColumn)).toContain("오전 8:17");
        expect(renderedNodeText(timeColumn)).not.toContain("2박 3일");
        expect(timeColumn.findAllByType(Text).every(node => (
            node.props.adjustsFontSizeToFit === undefined && node.props.minimumFontScale === undefined
        ))).toBe(true);
        expect(renderedNodeText(renderer!.root.findByProps({ testID: "agenda-card-location-row" }))).toBe("인천역");
        expect(renderer!.root.findAllByProps({ testID: "agenda-card-departure-row" })).toHaveLength(0);
        expect(renderer!.root.findByType(ScheduleAgendaCard).props.showMultiDaySummary).toBe(true);
        const pressable = renderer!.root.find(node => node.props.accessibilityLabel?.startsWith("인천여행"));
        expect(pressable.props.accessibilityLabel).toContain("7월 14일–16일 · 2박 3일");
        expect(pressable.props.accessibilityLabel).toContain("대중교통 이동");
        expect(pressable.props.accessibilityLabel).toContain("오전 8:17 예상 출발, 7/16 오전 11:00 종료");
        expect(pressable.props.accessibilityLabel).toContain("43분");
        expect(renderer!.root.findAllByProps({ name: "bus-outline" })).toHaveLength(0);
        expect(renderer!.root.findAllByProps({ name: "chevron-forward-outline" })).toHaveLength(0);
    });

    test("공유와 경로 미설정 상태는 상세형의 제목·맥락 행에 나눠 표시한다", async () => {
        const sharedRouteRequired = {
            ...schedule(
                "shared-route-required",
                14,
                15,
                "병원 예약",
                {
                    ...category,
                    shared: true,
                    sharePermission: "EDITOR" as const,
                }
            ),
            startAt: new Date(2026, 6, 14, 15, 40).toISOString(),
            endAt: new Date(2026, 6, 14, 16, 10).toISOString(),
            locationName: "서울메디컬센터",
            routeSetupRequired: true,
        };

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <SelectedDayAgendaPanel
                        selectedDay="2026-07-14"
                        items={[sharedRouteRequired]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()}
                        onRequestViewMode={jest.fn()}
                    />
                </ThemeProvider>
            );
        });

        const titleRow = renderer!.root.findByProps({
            testID: "agenda-card-title-row",
        });
        const timeColumn = renderer!.root.findByProps({
            testID: "agenda-card-time-column",
        });
        const contextRow = renderer!.root.findByProps({
            testID: "agenda-card-context-row",
        });
        expect(renderedNodeText(renderer!.root.findByProps({ testID: "agenda-shared-badge" }))).toContain("공유");
        expect(renderedNodeText(titleRow)).toBe("병원 예약");
        expect(renderedNodeText(titleRow)).not.toContain("경로 미설정");
        expect(renderedNodeText(timeColumn)).toContain("오후 3:40");
        expect(renderedNodeText(timeColumn)).toContain("오후 4:10");
        const [startTime, endTime] = timeColumn.findAllByType(Text);
        expect(StyleSheet.flatten(startTime.props.style)).toMatchObject({
            color: "#000",
            fontWeight: "700",
        });
        expect(StyleSheet.flatten(endTime.props.style)).toMatchObject({
            color: "#6e6e73",
            fontWeight: "500",
        });
        expect(renderedNodeText(contextRow)).toContain("서울메디컬센터");
        expect(renderedNodeText(contextRow)).toContain("경로 미설정");
        expect(renderer!.root.findByProps({
            testID: "agenda-shared-badge",
        })).toBeDefined();
        expect(renderer!.root.findByProps({
            testID: "agenda-route-required-badge",
        })).toBeDefined();
        expect(renderer!.root.findAllByProps({ name: "people-outline" })).toHaveLength(1);
        expect(renderer!.root.findAllByProps({ name: "navigate-outline" })).toHaveLength(1);

        const pressable = renderer!.root.find((node) => (
            typeof node.props.accessibilityLabel === "string"
            && node.props.accessibilityLabel.startsWith("병원 예약")
        ));
        expect(pressable.props.accessibilityLabel).toContain("공유 일정, 편집 가능");
        expect(pressable.props.accessibilityLabel).toContain("경로 미설정");
    });

    test("장소 없는 경로 미설정 상세 카드에는 경로 아이콘을 한 번만 표시한다", async () => {
        const routeRequired = {
            ...schedule("route-required", 14, 18, "저녁 약속"),
            routeSetupRequired: true,
        };

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <SelectedDayAgendaPanel
                        selectedDay="2026-07-14"
                        items={[routeRequired]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()}
                        onRequestViewMode={jest.fn()}
                    />
                </ThemeProvider>
            );
        });

        expect(renderer!.root.findAllByProps({ name: "navigate-outline" })).toHaveLength(1);
        expect(renderer!.root.findByProps({
            testID: "agenda-route-required-badge",
        })).toBeDefined();
    });

    test("연속 종일 일정은 숙박 수와 시작·종료 날짜를 나눠 표시한다", async () => {
        const multiDayAllDay = {
            ...schedule("multi-all-day", 18, 0, "가족 여행"),
            startAt: new Date(2026, 6, 18).toISOString(),
            endAt: new Date(2026, 6, 21).toISOString(),
            allDay: true,
        };

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <SelectedDayAgendaPanel
                        selectedDay="2026-07-19"
                        items={[multiDayAllDay]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()}
                        onRequestViewMode={jest.fn()}
                    />
                </ThemeProvider>
            );
        });

        const timeColumn = renderer!.root.findByProps({
            testID: "agenda-card-time-column",
        });
        expect(renderedNodeText(renderer!.root.findByProps({ testID: "agenda-multi-day-summary" }))).toContain("2박 3일");
        expect(renderedNodeText(timeColumn)).toContain("7/18 시작");
        expect(renderedNodeText(timeColumn)).toContain("7/20 종료");
        expect(renderer!.root.findAllByProps({
            testID: "agenda-card-context-row",
        })).toHaveLength(0);
    });

    test("당일 일정에는 숙박 정보를 생략하고 목록형 연속 일정에는 실제 날짜를 표시한다", async () => {
        const sameDay = schedule("same-day", 14, 9, "당일 일정");
        const multiDay = {
            ...schedule("multi-day-list", 14, 9, "목록 연속 일정"),
            endAt: new Date(2026, 6, 16, 11).toISOString(),
        };

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <SelectedDayAgendaPanel
                        selectedDay="2026-07-14"
                        items={[sameDay]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()}
                        onRequestViewMode={jest.fn()}
                    />
                </ThemeProvider>
            );
        });
        expect(renderedText(renderer!)).not.toContain("0박 1일");
        expect(renderer!.root.findAllByProps({
            testID: "agenda-multi-day-summary",
        })).toHaveLength(0);

        await act(async () => {
            renderer!.update(
                <ThemeProvider>
                    <MonthAgendaList
                        visibleMonth="2026-07-14"
                        items={[multiDay]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()}
                        onRequestViewMode={jest.fn()}
                    />
                </ThemeProvider>
            );
        });
        expect(renderedText(renderer!)).toContain("2박 3일");
        expect(renderedText(renderer!)).toContain("7/14 오전 9:00");
        expect(renderedText(renderer!)).toContain("7/16 오전 11:00");
        expect(renderer!.root.findByType(ScheduleAgendaCard).props.compact).toBe(true);
        expect(renderer!.root.findByType(ScheduleAgendaCard).props.showMultiDaySummary).toBe(true);
        expect(renderer!.root.findByProps({ testID: "agenda-card-time-column" })).toBeDefined();
    });

    test("목록형은 필터와 날짜별 중립색 묶음에서 일정과 시간을 표시한다", async () => {
        const onOpenSchedule = jest.fn();
        const onRequestScheduleActions = jest.fn();
        const onRequestViewMode = jest.fn();

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <MonthAgendaList
                        visibleMonth="2026-07-14"
                        items={[
                            schedule("same-day-later", 14, 15, "14일 오후"),
                            {
                                ...schedule("outside", 14, 9, "8월 일정"),
                                startAt: new Date(2026, 7, 1, 9).toISOString(),
                                endAt: new Date(2026, 7, 1, 10).toISOString(),
                            },
                            schedule("first", 10, 8, "10일 일정"),
                            schedule("same-day", 14, 10, "14일 오전"),
                        ]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={onOpenSchedule}
                        onRequestScheduleActions={onRequestScheduleActions}
                        onRequestViewMode={onRequestViewMode}
                    />
                </ThemeProvider>
            );
        });

        const text = renderedText(renderer!);
        expect(text).toContain("모든 카테고리");
        expect(text).toMatch(/7월 10일[^\d]*금요일/);
        expect(text).toMatch(/7월 14일[^\d]*화요일/);
        expect(text).toMatch(/1\s*개의 일정/);
        expect(text).toMatch(/2\s*개의 일정/);
        expect(text.indexOf("10일 일정")).toBeLessThan(text.indexOf("14일 오전"));
        expect(text.indexOf("14일 오전")).toBeLessThan(text.indexOf("14일 오후"));
        expect(text).not.toContain("8월 일정");
        const cards = renderer!.root.findAllByType(ScheduleAgendaCard);
        expect(cards).toHaveLength(3);
        expect(cards.every((card) => card.props.compact === true)).toBe(true);
        expect(cards.every((card) => card.props.groupRow === true)).toBe(true);
        expect(renderer!.root.findAllByType(View).filter((node) => node.props.testID === "month-agenda-group")).toHaveLength(2);
        expect(renderer!.root.findAllByType(View).filter((node) => node.props.testID === "month-agenda-divider")).toHaveLength(1);

        const targetCard = renderer!.root.findAll((node) => (
            typeof node.props.onPress === "function"
            && String(node.props.accessibilityLabel).startsWith("14일 오전")
        ))[0];
        await act(async () => targetCard?.props.onPress());
        expect(onOpenSchedule).toHaveBeenCalledWith("same-day", expect.any(Function));

        await act(async () => targetCard?.props.onLongPress());
        expect(onRequestScheduleActions).toHaveBeenCalledWith(
            expect.objectContaining({ id: "same-day", title: "14일 오전" })
        );
        expect(targetCard?.props.delayLongPress).toBe(420);
        expect(targetCard?.props.accessibilityHint).toContain("길게 누르면");
    });

    test("빈 달에서도 전체 일정 필터 pill을 열 수 있다", async () => {
        const showActionSheet = jest
            .spyOn(ActionSheetIOS, "showActionSheetWithOptions")
            .mockImplementation(() => undefined);

        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <MonthAgendaList
                        visibleMonth="2026-07-14"
                        items={[]}
                        loading={false}
                        error={null}
                        bottomInset={0}
                        onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()}
                        onRequestViewMode={jest.fn()}
                    />
                </ThemeProvider>
            );
        });

        const filterPill = renderer!.root.findByProps({
            accessibilityLabel: "일정 필터, 모든 카테고리",
        });
        expect(filterPill.props.accessibilityState).toEqual({ disabled: false });

        act(() => filterPill.props.onPress());

        expect(showActionSheet).toHaveBeenCalledWith(
            expect.objectContaining({
                title: "카테고리 선택",
                options: ["모든 카테고리", "취소"],
                cancelButtonIndex: 1,
            }),
            expect.any(Function)
        );
    });

    test("일정이 없는 선택 날짜를 표시하고 이후 일정을 날짜순으로 이어서 보여 준다", async () => {
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <MonthAgendaList visibleMonth="2026-07-01" entryDate="2026-07-16"
                        items={[schedule("before", 14, 9, "이전 일정"), schedule("after", 17, 12, "다음 일정")]}
                        loading={false} error={null} bottomInset={0} onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()} onRequestViewMode={jest.fn()} />
                </ThemeProvider>,
            );
        });
        const selected = renderer!.root.findByProps({ testID: "month-agenda-entry-date" });
        expect(selected.findByProps({ children: "7월 16일" })).toBeDefined();
        const text = renderedText(renderer!);
        expect(text.indexOf("이전 일정")).toBeLessThan(text.indexOf("등록된 일정이 없어요"));
        expect(text.indexOf("등록된 일정이 없어요")).toBeLessThan(text.indexOf("다음 일정"));
    });

    test("기본 글씨의 목록은 선택 날짜 앞에 이전 날짜 제목의 일부를 남기지 않는다", async () => {
        jest.useFakeTimers();
        const scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo").mockImplementation(() => {});
        const getDimensions = Dimensions.get.bind(Dimensions);
        const dimensions = jest.spyOn(Dimensions, "get").mockImplementation(name => ({ ...getDimensions(name), fontScale: 1 }));
        try {
            const view = (transitionActive: boolean) => (
                <ThemeProvider>
                    <MonthAgendaList visibleMonth="2026-07-01" entryDate="2026-07-16"
                        entryLayoutTransitionActive={transitionActive}
                        items={[schedule("before", 14, 9), schedule("after", 17, 12)]}
                        loading={false} error={null} bottomInset={0} onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()} onRequestViewMode={jest.fn()} />
                </ThemeProvider>
            );
            await act(async () => {
                renderer = TestRenderer.create(view(true));
            });
            const heading = renderer!.root.findByProps({ testID: "month-agenda-entry-date" }).parent!;
            const body = renderer!.root.findByProps({ testID: "month-agenda-body-2026-07-16" });
            const list = renderer!.root.findByType(ScrollView);
            const layout = (y: number, height: number) => ({ nativeEvent: { layout: { y, height } } });
            await act(async () => {
                list.props.onLayout(layout(0, 212));
                list.props.onContentSizeChange(320, 412);
                heading.props.onLayout(layout(120, 28));
                body.props.onLayout(layout(148, 45));
                jest.advanceTimersByTime(50);
            });
            expect(scrollTo).not.toHaveBeenCalled();
            await act(async () => { renderer!.update(view(false)); });
            await act(async () => {
                list.props.onLayout(layout(0, 300));
                jest.advanceTimersByTime(50);
            });
            expect(renderer!.root.findAllByType(View).some(view =>
                view.props.pointerEvents === "box-none" && view.props.style?.minHeight === 8)).toBe(true);
            await act(async () => {
                list.props.onContentSizeChange(320, 420);
                jest.advanceTimersByTime(50);
            });
            expect(scrollTo).toHaveBeenLastCalledWith({ y: 120, animated: false });
            await act(async () => {
                list.props.onScroll({ nativeEvent: {
                    contentOffset: { y: 103 }, layoutMeasurement: { height: 317 }, contentSize: { height: 420 },
                } });
                list.props.onContentSizeChange(320, 437);
                jest.advanceTimersByTime(50);
            });
            expect(scrollTo).toHaveBeenCalledTimes(2);
            expect(scrollTo).toHaveBeenLastCalledWith({ y: 120, animated: false });
        } finally {
            scrollTo.mockRestore();
            dimensions.mockRestore();
            jest.useRealTimers();
        }
    });

    test("여러 날 일정은 시작일에 한 번만 표시하고 선택한 이후 날짜를 함께 표시한다", async () => {
        const trip = { ...schedule("trip", 14, 9, "가족 여행"), endAt: new Date(2026, 6, 15, 18).toISOString() };
        const tree = (entryDate: string) => (
            <ThemeProvider>
                <MonthAgendaList visibleMonth="2026-07-01" entryDate={entryDate} items={[trip]}
                    loading={false} error={null} bottomInset={0} onPressRetry={jest.fn()}
                    onOpenSchedule={jest.fn()} onRequestViewMode={jest.fn()} />
            </ThemeProvider>
        );
        await act(async () => { renderer = TestRenderer.create(tree("2026-07-15")); });
        const heading = renderer!.root.findByProps({ testID: "month-agenda-entry-date" });
        expect(heading.findByProps({ children: "7월 14일" })).toBeDefined();
        expect(heading.findByProps({ children: "선택한 날 7월 15일" })).toBeDefined();
        expect(renderer!.root.findAllByType(ScheduleAgendaCard)).toHaveLength(1);

        await act(async () => { renderer!.update(tree("2026-07-14")); });
        expect(renderer!.root.findAllByProps({ children: "선택한 날 7월 15일" })).toHaveLength(0);
    });

    test.each([[true, 1], [false, 1], [true, 2], [false, 2]])("범위를 바꾸면 보던 날짜가 있는 경우에만 목록 위치를 유지한다 (%s, %s)", async (keepsDate, fontScale) => {
        jest.useFakeTimers();
        const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
        const getDimensions = Dimensions.get.bind(Dimensions);
        const dimensions = jest.spyOn(Dimensions, 'get').mockImplementation(name => ({ ...getDimensions(name), fontScale }));
        try {
            const view = (scope: 'all' | 'personal', days: number[]) => (
                <ThemeProvider>
                    <MonthAgendaList visibleMonth="2026-07-01" entryDate="2026-07-14" calendarScope={scope}
                        items={days.map(day => schedule(String(day), day, 9))} loading={false} error={null}
                        bottomInset={0} onPressRetry={jest.fn()} onOpenSchedule={jest.fn()} onRequestViewMode={jest.fn()} />
                </ThemeProvider>
            );
            const section = (day: number) => {
                let node = renderer!.root.findByProps({ children: `7월 ${day}일` });
                while (node.parent && !node.props.onLayout) node = node.parent;
                return node;
            };
            const layout = (y: number, height: number) => ({ nativeEvent: { layout: { y, height } } });
            const placeSection = (day: number, y: number) => {
                const body = renderer!.root.findAllByType(View).find(view => view.props.testID === `month-agenda-body-2026-07-${day}`);
                section(day).props.onLayout(layout(y, body ? 29 : 70));
                body?.props.onLayout(layout(y + 37, 33));
            };
            await act(async () => { renderer = TestRenderer.create(view('all', [14, 18, 21])); });
            const list = () => renderer!.root.findByType(ScrollView);
            expect(list().props.stickyHeaderIndices).toEqual(fontScale === 1 ? [0, 2, 4] : undefined);
            await act(async () => {
                placeSection(14, 8);
                placeSection(18, 150);
                jest.advanceTimersByTime(50);
            });
            act(() => list().props.onScroll({ nativeEvent: { contentOffset: { y: 175 } } }));
            scrollTo.mockClear();
            await act(async () => { renderer!.update(view('personal', keepsDate ? [14, 18, 21] : [14, 21])); });
            await act(async () => {
                list().props.onLayout({ nativeEvent: { layout: { height: 300 } } });
                list().props.onContentSizeChange(320, 700);
                placeSection(14, 8);
                if (keepsDate) placeSection(18, 100);
                jest.advanceTimersByTime(50);
            });
            const expectedOffset = keepsDate ? 125 : fontScale === 1 ? 8 : 0;
            expect(scrollTo).toHaveBeenLastCalledWith({ y: expectedOffset, animated: false });
        } finally {
            scrollTo.mockRestore();
            dimensions.mockRestore();
            jest.useRealTimers();
        }
    });

    test("목록을 다시 열면 상위 캘린더가 보관한 카테고리로 표시한다", async () => {
        const personal = { ...category, id: "personal", title: "개인" };
        const items = [schedule("work", 14, 9, "업무 일정"), schedule("personal", 14, 12, "개인 일정", personal)];
        const categoryFilter = { id: personal.id, onChange: jest.fn(), onHandleSavedItem: jest.fn() };
        const tree = (showList: boolean) => (
            <ThemeProvider>
                {showList && <MonthAgendaList visibleMonth="2026-07-14" items={items} categoryFilter={categoryFilter}
                    loading={false} error={null} bottomInset={0} onPressRetry={jest.fn()}
                    onOpenSchedule={jest.fn()} onRequestViewMode={jest.fn()} />}
            </ThemeProvider>
        );
        await act(async () => { renderer = TestRenderer.create(tree(true)); });
        await act(async () => { renderer!.update(tree(false)); });
        await act(async () => { renderer!.update(tree(true)); });
        expect(renderedText(renderer!)).toContain("개인 일정");
        expect(renderedText(renderer!)).not.toContain("업무 일정");
        expect(categoryFilter.onChange).not.toHaveBeenCalled();
    });

    test("안내에서 복귀한 일정이 다른 카테고리면 목록에서 해당 일정을 표시한다", async () => {
        const personal = { ...category, id: "personal", title: "개인" };
        const items = [schedule("other", 19, 9, "다른 일정"), schedule("returned", 19, 14, "안내를 종료한 일정", personal)];
        const onChange = jest.fn();
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <MonthAgendaList visibleMonth="2026-07-19" items={items} entryDate="2026-07-19"
                        focusTarget={{ id: "returned", run: "1" }}
                        categoryFilter={{ id: category.id, onChange, onHandleSavedItem: jest.fn() }}
                        loading={false} error={null} bottomInset={0} onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()} onRequestViewMode={jest.fn()} />
                </ThemeProvider>,
            );
        });
        expect(onChange).toHaveBeenCalledWith(null);
        expect(renderedText(renderer!)).toContain("안내를 종료한 일정");
    });

    test.each([true, false])("빠른 저장 뒤 일정이 필터에 포함되는지 확인한다 (%s)", async (matchesFilter) => {
        const personal = { ...category, id: "personal", title: "개인" };
        const items = [schedule("old", 14, 9, "기존 일정"), schedule("personal", 14, 12, "개인 일정", personal)];
        const saved = schedule("saved", 19, 14, "저장한 일정", matchesFilter ? category : personal);
        const showOptions = jest.spyOn(ActionSheetIOS, "showActionSheetWithOptions").mockImplementation(() => undefined);
        const renderList = (afterSave: boolean) => (
            <ThemeProvider>
                <MonthAgendaList visibleMonth="2026-07-14" items={afterSave ? [...items, saved] : items}
                    entryDate={afterSave ? "2026-07-19" : undefined}
                    savedEntry={afterSave ? { itemId: saved.id, categoryId: saved.category.id } : undefined}
                    loading={false} error={null} bottomInset={0} onPressRetry={jest.fn()}
                    onOpenSchedule={jest.fn()} onRequestViewMode={jest.fn()} />
            </ThemeProvider>
        );
        await act(async () => { renderer = TestRenderer.create(renderList(false)); });
        act(() => renderer!.root.findByProps({ accessibilityLabel: "일정 필터, 모든 카테고리" }).props.onPress());
        const [options, select] = showOptions.mock.calls.at(-1)!;
        act(() => select(options.options.indexOf("업무")));
        await act(async () => { renderer!.update(renderList(true)); });
        expect(renderedText(renderer!)).toContain("저장한 일정");
        expect(renderer!.root.findByProps({ accessibilityLabel: `일정 필터, ${matchesFilter ? "업무" : "모든 카테고리"}` })).toBeDefined();
        expect(renderedText(renderer!).includes("필터를 해제했어요")).toBe(!matchesFilter);
    });

    test("저장한 일정만 작성 창이 닫힌 뒤 한 번 강조한다", async () => {
        jest.useFakeTimers();
        const timing = jest.spyOn(Animated, "timing");
        const scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo").mockImplementation(() => {});
        try {
            const saved = schedule("saved", 19, 14);
            const other = schedule("other", 19, 10);
            const renderList = (saveReturnVisible: boolean, reduceEntryMotion = false) => (
                <ThemeProvider>
                    <MonthAgendaList visibleMonth="2026-07-19" items={[other, saved]}
                        entryDate="2026-07-19" savedEntry={{ itemId: saved.id }}
                        saveReturnVisible={saveReturnVisible} reduceEntryMotion={reduceEntryMotion}
                        loading={false} error={null} bottomInset={0} onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()} onRequestViewMode={jest.fn()} />
                </ThemeProvider>
            );
            await act(async () => { renderer = TestRenderer.create(renderList(false)); });
            const scroll = renderer!.root.findByType(ScrollView);
            const section = renderer!.root.findByProps({ testID: "month-agenda-entry-date" }).parent!;
            await act(async () => {
                scroll.props.onLayout({ nativeEvent: { layout: { height: 400 } } });
                scroll.props.onContentSizeChange(350, 700);
                section.props.onLayout({ nativeEvent: { layout: { y: 80 } } });
                jest.advanceTimersByTime(80);
            });
            const cards = renderer!.root.findAllByType(ScheduleAgendaCard);
            expect(cards.find(card => card.props.item.id === "other")?.props.returnHighlightOpacity).toBeUndefined();
            expect(cards.some(card => card.props.item.id === "saved")).toBe(false);
            const fades = () => timing.mock.calls.filter(([, config]) => config.duration === 240);
            expect(fades()).toHaveLength(0);
            await act(async () => { renderer!.update(renderList(true)); });
            await act(async () => { jest.advanceTimersByTime(40); });
            const savedCard = renderer!.root.findAllByType(ScheduleAgendaCard).find(card => card.props.item.id === "saved")!;
            expect(savedCard.props.returnHighlightOpacity).toBeDefined();
            expect(savedCard.findByType(DayEventReturnHighlight).props.radius).toBeGreaterThan(0);
            const measureLayout = jest.fn((_content, onLayout) => onLayout(0, 510, 320, 52));
            savedCard.props.cardRef.current = { measureLayout };
            scroll.props.innerViewRef.current = {};
            expect(measureLayout).not.toHaveBeenCalled();
            await act(async () => { jest.advanceTimersByTime(80); });
            expect(measureLayout).toHaveBeenCalledTimes(1);
            const position = scrollTo.mock.lastCall?.[0];
            expect(position).toEqual({ y: expect.any(Number), animated: false });
            expect(typeof position === "object" ? position.y : undefined).toBeGreaterThan(400);
            expect(fades()).toHaveLength(1);
            await act(async () => { renderer!.update(renderList(false)); });
            await act(async () => { renderer!.update(renderList(true)); });
            expect(fades()).toHaveLength(1);
            await act(async () => { renderer!.update(renderList(true, true)); });
            expect(renderer!.root.findAllByType(ScheduleAgendaCard).every(card => !card.props.returnHighlightOpacity)).toBe(true);
        } finally {
            scrollTo.mockRestore();
            timing.mockRestore();
            jest.useRealTimers();
        }
    });

    test("상세형은 작성 창이 닫히고 저장한 일정이 표시되면 해당 행만 강조한다", async () => {
        jest.useFakeTimers();
        const timing = jest.spyOn(Animated, "timing");
        const scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo").mockImplementation(() => {});
        try {
            const saved = schedule("saved", 19, 14);
            const other = schedule("other", 19, 10);
            const renderPanel = (saveReturnVisible: boolean, items: ScheduleItem[], reduceEntryMotion = false) => (
                <ThemeProvider>
                    <SelectedDayAgendaPanel selectedDay="2026-07-19" items={items}
                        savedItemId={saved.id} saveReturnVisible={saveReturnVisible} reduceEntryMotion={reduceEntryMotion}
                        loading={false} error={null} bottomInset={0} onPressRetry={jest.fn()}
                        onOpenSchedule={jest.fn()} onRequestViewMode={jest.fn()} />
                </ThemeProvider>
            );
            const fades = () => timing.mock.calls.filter(([, config]) => config.duration === 240);
            await act(async () => { renderer = TestRenderer.create(renderPanel(false, [other])); });
            await act(async () => { renderer!.update(renderPanel(true, [other])); });
            expect(fades()).toHaveLength(0);
            await act(async () => { renderer!.update(renderPanel(true, [other, saved])); });
            await act(async () => { jest.advanceTimersByTime(40); });
            const cards = renderer!.root.findAllByType(ScheduleAgendaCard);
            const savedCard = cards.find(card => card.props.item.id === saved.id)!;
            savedCard.props.cardRef.current = {
                measureLayout: (_content: View, onLayout: (x: number, y: number) => void) => onLayout(0, 420),
            };
            renderer!.root.findByType(ScrollView).props.innerViewRef.current = {};
            await act(async () => { jest.advanceTimersByTime(80); });
            expect(scrollTo).toHaveBeenLastCalledWith({ y: 412, animated: false });
            expect(fades()).toHaveLength(1);
            expect(cards.find(card => card.props.item.id === other.id)?.props.returnHighlightOpacity).toBeUndefined();
            expect(savedCard.props.returnHighlightOpacity).toBeDefined();
            expect(savedCard.findByType(DayEventReturnHighlight).props.radius).toBeGreaterThan(0);
            await act(async () => { renderer!.update(renderPanel(true, [other, saved], true)); });
            expect(renderer!.root.findAllByType(ScheduleAgendaCard).every(card => !card.props.returnHighlightOpacity)).toBe(true);
        } finally {
            scrollTo.mockRestore();
            timing.mockRestore();
            jest.useRealTimers();
        }
    });

    test("상세형 배너는 펼친 시트의 마지막 일정과 현재 시각선 뒤에만 나타난다", async () => {
        const getDimensions = Dimensions.get.bind(Dimensions);
        jest.spyOn(Dimensions, "get").mockImplementation(name => ({ ...getDimensions(name), fontScale: 1 }));
        jest.useFakeTimers();
        jest.setSystemTime(new Date(2026, 6, 14, 18, 30));
        const items = [schedule("earlier", 14, 8), schedule("last", 14, 15)];
        const panel = (expanded: boolean, day = "2026-07-14") => (
            <ThemeProvider>
                <SelectedDayAgendaPanel selectedDay={day} items={items} loading={false} error={null}
                    bottomInset={0} onPressRetry={jest.fn()} onOpenSchedule={jest.fn()} onRequestViewMode={jest.fn()}
                    showCalendarBanner sheetDisclosure={{ expanded, onChange: jest.fn() }} />
            </ThemeProvider>
        );
        const banners = () => renderer!.root.findAllByType(View)
            .filter(node => node.props.testID === "schedule-calendar-banner");

        try {
            await act(async () => { renderer = TestRenderer.create(panel(false)); });
            expect(banners()).toHaveLength(0);
            const getScroll = () => renderer!.root.findByType(ScrollView);
            expect(StyleSheet.flatten(getScroll().props.contentContainerStyle).flexGrow).toBeUndefined();
            await act(async () => { renderer!.update(panel(true)); });
            expect(banners()).toHaveLength(1);
            const scroll = getScroll();
            expect(StyleSheet.flatten(scroll.props.contentContainerStyle)).toMatchObject({ flexGrow: 1, paddingBottom: 24 });
            const last = scroll.findAll(node => node.props.testID === "selected-day-agenda-card"
                && node.props.accessibilityLabel?.startsWith("last,"))[0];
            const timeLine = scroll.findByProps({ testID: "agenda-now-line" });
            const [banner] = banners();
            const order = scroll.findAll(node => node === last || node === timeLine || node === banner);
            expect(order).toEqual([last, timeLine, banner]);
            const footer = scroll.findAllByType(View).find(node => StyleSheet.flatten(node.props.style)?.marginTop === "auto");
            expect(footer?.findAllByType(View)).toContain(banner);
            await act(async () => { renderer!.update(panel(true, "2026-07-15")); });
            expect(banners()).toHaveLength(0);
        } finally {
            jest.useRealTimers();
        }
    });

    test("목록형 배너는 마지막 일정 뒤 스크롤 안에서 한 번만 표시한다", async () => {
        const items = [schedule("last", 28, 16), schedule("first", 2, 9)];
        const renderList = (overrides: Partial<React.ComponentProps<typeof MonthAgendaList>> = {}) => (
            <ThemeProvider>
                <MonthAgendaList visibleMonth="2026-07-01" items={items} showCalendarBanner
                    loading={false} error={null} bottomInset={0} onPressRetry={jest.fn()}
                    onOpenSchedule={jest.fn()} onRequestViewMode={jest.fn()} {...overrides} />
            </ThemeProvider>
        );
        await act(async () => { renderer = TestRenderer.create(renderList()); });
        const scroll = renderer!.root.findByType(ScrollView);
        const content = scroll.findAllByType(View).map(node => node.props.testID).filter(id =>
            id === "month-agenda-group" || id === "schedule-calendar-banner"
        );
        expect(content).toEqual(["month-agenda-group", "month-agenda-group", "schedule-calendar-banner"]);

        for (const state of [{ items: [] }, { loading: true }, { error: "오류" }, { showCalendarBanner: false }]) {
            await act(async () => { renderer!.update(renderList(state)); });
            expect(renderer!.root.findAllByProps({ testID: "schedule-calendar-banner" })).toHaveLength(0);
        }
    });

    test("목록형은 월이 바뀌면 스크롤을 맨 위로 되돌린다", async () => {
        const augustItem = {
            ...schedule("august", 14, 9, "8월 일정"),
            startAt: new Date(2026, 7, 1, 9).toISOString(),
            endAt: new Date(2026, 7, 1, 10).toISOString(),
        };
        const renderList = (visibleMonth: string, items: ScheduleItem[]) => (
            <ThemeProvider>
                <MonthAgendaList
                    visibleMonth={visibleMonth}
                    items={items}
                    loading={false}
                    error={null}
                    bottomInset={0}
                    onPressRetry={jest.fn()}
                    onOpenSchedule={jest.fn()}
                    onRequestViewMode={jest.fn()}
                />
            </ThemeProvider>
        );

        await act(async () => {
            renderer = TestRenderer.create(
                renderList("2026-07-14", [schedule("july", 14, 9, "7월 일정")])
            );
        });
        const julyScroll = renderer!.root.findByType(ScrollView);

        await act(async () => {
            renderer!.update(renderList("2026-08-01", [augustItem]));
        });
        const augustScroll = renderer!.root.findByType(ScrollView);
        expect(augustScroll).not.toBe(julyScroll);
        expect(renderedText(renderer!)).toContain("8월 일정");
        expect(renderedText(renderer!)).not.toContain("7월 일정");
    });
});
