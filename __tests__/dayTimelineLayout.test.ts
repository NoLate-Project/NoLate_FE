import {
    DAY_TIMELINE_CARD_VERTICAL_PADDING,
    DAY_TIMELINE_COMPACT_EVENT_HEIGHT,
    DAY_TIMELINE_HOUR_HEIGHT,
    DAY_TIMELINE_META_LINE_HEIGHT,
    DAY_TIMELINE_MIN_EVENT_HEIGHT,
    DAY_TIMELINE_MIN_TRAVEL_EVENT_HEIGHT,
    DAY_TIMELINE_TITLE_LINE_HEIGHT,
    DAY_TIMELINE_TRAVEL_LINE_HEIGHT,
    buildPositionedEvents,
    formatDayTimelineDeparture,
    formatDayTimelineTimeRange,
    getDayTimelineEventMetadata,
    getCalendarDepartureLabel,
    getSingleDayTimelineEntryOffset,
    getTimelineDisplayEntries,
} from "../src/modules/schedule/dayTimelineLayout";
import { getAgendaTravelClock, getScheduleTravelClock } from "../src/modules/schedule/scheduleTravelClock";
import type { ScheduleItem } from "../src/modules/schedule/types";
import observedDongjakDeparture from "./fixtures/eta-dongjak-protected-departure-20261130.json";

function makeItem(
    id: string,
    startAt: string,
    endAt: string,
    overrides: Partial<ScheduleItem> = {}
): ScheduleItem {
    return {
        id,
        title: `일정 ${id}`,
        startAt,
        endAt,
        hasEndTime: true,
        notificationEnabled: true,
        category: {
            id: "category",
            title: "약속",
            color: "#ff3b30",
        },
        ...overrides,
    };
}

describe("day timeline layout", () => {
    test("전날 출발과 도착 목표를 구별하고 이미 계산된 출발에 여유시간을 또 빼지 않는다", () => {
        const event = makeItem("71", "2026-12-08T01:00:00", "2026-12-08T02:00:00", {
            travelMode: "CAR", route: { departureAlarmOnly: true, arrivalLeadMinutes: 150 },
        });
        expect(getAgendaTravelClock(event)).toMatchObject({ label: "도착 목표", day: "전날", clock: "오후 10:30" });
        const planned = { ...event, travelMinutes: 40, departAt: "2026-12-07T21:50:00" };
        expect(getAgendaTravelClock(planned)).toMatchObject({ label: "예상 출발", day: "전날", clock: "오후 9:50" });
        expect(getAgendaTravelClock({ ...planned, myDepartedAt: "2026-12-07T21:40:00" }))
            .toMatchObject({ label: "실제 출발", clock: "오후 9:40" });
        expect(getAgendaTravelClock({ ...planned, routeSetupRequired: true })).toBeUndefined();
        expect(getAgendaTravelClock({ ...planned, allDay: true })).toBeUndefined();
        expect(getScheduleTravelClock({ ...event, route: { arrivalLeadMinutes: 0 } })).toBeUndefined();
    });

    test("공유 일정은 내 출발 예상이 없어도 내가 설정한 도착 목표를 쓴다", () => {
        const event = makeItem("71", "2026-12-07T21:00:00", "2026-12-07T22:00:00", {
            travelMode: "CAR", travelMinutes: 10, route: { departureAlarmOnly: true, arrivalLeadMinutes: 5 },
            myTravelPlan: { scheduleId: 71, memberId: 7, status: "READY", notificationEnabled: false,
                travelMode: "TRANSIT", route: { departureAlarmOnly: true, arrivalLeadMinutes: 150 } },
        });
        expect(getAgendaTravelClock(event)).toMatchObject({ label: "도착 목표", clock: "오후 6:30" });
    });

    test.each([undefined, false])("알림 설정이 없는 이전 일정의 캐시된 ETA를 숨긴다 (%s)", notificationEnabled => {
        const event = makeItem("disabled", "2026-07-10T09:00:00", "2026-07-10T10:00:00", {
            travelMode: "CAR", travelMinutes: 25, notificationEnabled,
        });
        expect(getDayTimelineEventMetadata(event).departureAt).toBeUndefined();
        expect(getDayTimelineEventMetadata(event).travelMinutes).toBeUndefined();
    });
    test("일간 진입 시 종일 일정을 제외하고 첫 시간 일정 전 한 시간을 보여준다", () => {
        const date = "2026-07-10";
        const allDay = makeItem("all-day", `${date}T00:00:00`, "2026-07-11T00:00:00", { allDay: true });
        const morning = makeItem("morning", `${date}T09:35:00`, `${date}T10:00:00`);
        const evening = makeItem("evening", `${date}T18:00:00`, `${date}T19:00:00`);
        const [first] = buildPositionedEvents([evening, allDay, morning], date);

        expect(first.item.id).toBe("morning");
        expect(getSingleDayTimelineEntryOffset(first, 250)).toBe(8 * DAY_TIMELINE_HOUR_HEIGHT - 10);
        expect(getSingleDayTimelineEntryOffset(undefined, 250)).toBe(250);
        expect(getSingleDayTimelineEntryOffset({ ...first, startMinute: 15 }, 250)).toBe(0);
    });

    test("선택한 날짜와 겹치지 않는 일정은 타임라인에 배치하지 않는다", () => {
        const previousDay = makeItem(
            "previous",
            "2026-07-09T09:00:00",
            "2026-07-09T10:00:00"
        );
        const nextDay = makeItem(
            "next",
            "2026-07-11T09:00:00",
            "2026-07-11T10:00:00"
        );

        expect(buildPositionedEvents([previousDay, nextDay], "2026-07-10")).toEqual([]);
    });

    test("정오나 자정을 넘기면 시작과 종료의 오전·오후를 각각 표시한다", () => {
        const midday = makeItem("midday", "2026-07-10T11:45:00", "2026-07-10T12:15:00");
        const overnight = makeItem("overnight", "2026-07-10T23:45:00", "2026-07-11T00:15:00");

        expect(formatDayTimelineTimeRange(midday)).toBe("오전 11:45 - 오후 12:15");
        expect(formatDayTimelineTimeRange(overnight)).toBe("오후 11:45 - 오전 12:15");
        expect(formatDayTimelineTimeRange({ ...midday, hasEndTime: false })).toBe("오전 11:45");
    });

    test("짧은 일정도 제목과 시간 두 줄이 잘리지 않는 최소 높이를 가진다", () => {
        const item = makeItem(
            "short",
            "2026-07-10T20:03:00",
            "2026-07-10T20:26:00"
        );
        const [positioned] = buildPositionedEvents([item], "2026-07-10");

        expect(positioned.height).toBe(DAY_TIMELINE_MIN_EVENT_HEIGHT);
        expect(positioned.visualEndMinute).toBe(20 * 60 + 3 + 60);
        expect(formatDayTimelineTimeRange(item)).toBe("오후 8:03 - 8:26");
        expect(DAY_TIMELINE_MIN_EVENT_HEIGHT).toBeGreaterThanOrEqual(
            DAY_TIMELINE_CARD_VERTICAL_PADDING * 2
            + DAY_TIMELINE_TITLE_LINE_HEIGHT
            + DAY_TIMELINE_META_LINE_HEIGHT
        );
    });

    test("최소 표시 높이가 겹치는 짧은 일정은 서로 다른 lane을 사용한다", () => {
        const first = makeItem(
            "first",
            "2026-07-10T20:03:00",
            "2026-07-10T20:06:00"
        );
        const second = makeItem(
            "second",
            "2026-07-10T20:30:00",
            "2026-07-10T20:35:00"
        );
        const positioned = buildPositionedEvents([first, second], "2026-07-10");

        expect(positioned.map((event) => event.lane)).toEqual([0, 1]);
        expect(positioned.every((event) => event.laneCount === 2)).toBe(true);
    });

    test("좁은 열의 겹친 일정은 하나의 진입점으로 표시하고 실제 일정과 다음 구간은 보존한다", () => {
        const simultaneous = Array.from({ length: 40 }, (_, index) =>
            makeItem(`item-${index}`, "2026-07-10T09:00:00", "2026-07-10T09:15:00"));
        const next = makeItem("next", "2026-07-10T11:00:00", "2026-07-10T12:00:00");
        const positioned = buildPositionedEvents([...simultaneous, next], "2026-07-10");
        const entries = getTimelineDisplayEntries(positioned, 340);
        expect(entries).toHaveLength(2);
        expect(entries[0]).toMatchObject({ events: positioned.slice(0, 40), startMinute: 9 * 60 });
        expect(entries[1]).toBe(positioned[40]);

        const pair = buildPositionedEvents(simultaneous.slice(0, 2), "2026-07-10", { compact: true });
        expect(getTimelineDisplayEntries(pair, 200)).toEqual(pair);
        expect(getTimelineDisplayEntries(pair, 100)).toMatchObject([
            { events: pair, startMinute: 9 * 60, height: DAY_TIMELINE_COMPACT_EVENT_HEIGHT },
        ]);
    });

    test("이동 일정은 시안의 세 번째 정보 줄을 위한 높이와 메타데이터를 가진다", () => {
        const item = makeItem(
            "travel",
            "2026-07-10T19:00:00",
            "2026-07-10T19:30:00",
            {
                title: "강남역 약속",
                departAt: "2026-07-10T18:12:00",
                travelMinutes: 43,
                travelMode: "TRANSIT",
                locationName: "기존 장소",
                destination: { name: "강남역" },
            }
        );
        const metadata = getDayTimelineEventMetadata(item);
        const [positioned] = buildPositionedEvents([item], "2026-07-10");

        expect(positioned.height).toBe(DAY_TIMELINE_MIN_TRAVEL_EVENT_HEIGHT);
        expect(metadata).toMatchObject({
            travelMinutes: 43,
            travelMode: "TRANSIT",
            isTravel: true,
        });
        expect(metadata.location).toBeUndefined();
        expect(formatDayTimelineDeparture(metadata.departureAt)).toBe("오후 6:12");
        expect(DAY_TIMELINE_MIN_TRAVEL_EVENT_HEIGHT).toBeGreaterThanOrEqual(
            DAY_TIMELINE_CARD_VERTICAL_PADDING * 2
            + DAY_TIMELINE_TITLE_LINE_HEIGHT
            + DAY_TIMELINE_META_LINE_HEIGHT
            + DAY_TIMELINE_TRAVEL_LINE_HEIGHT
        );
    });

    test("출발 시각이 없으면 일정 시작과 이동 시간으로 계산한다", () => {
        const item = makeItem(
            "computed-travel",
            "2026-07-10T09:00:00",
            "2026-07-10T10:00:00",
            { travelMinutes: 20, travelMode: "CAR" }
        );
        const metadata = getDayTimelineEventMetadata(item);

        expect(formatDayTimelineDeparture(metadata.departureAt)).toBe("오전 8:40");
    });

    test("검증된 ODsay 출발은 표시용 소요시간을 올림해 다시 역산하지 않는다", () => {
        const departureTime = "2026-11-15T07:53:15.000Z";
        const arrivalTime = "2026-11-15T08:59:29.000Z";
        const routeInfo = {
            id: "odsay-with-timetable", provider: "odsay",
            originName: "노원역", destinationName: "신림역",
            timeBasis: "provider_schedule", providerTimeBasis: "timetable",
            departureTime, arrivalTime, totalDurationMinutes: 67, totalDurationSeconds: 3974,
            steps: [{ id: "subway", type: "SUBWAY", title: "노원" }],
        };
        const item = makeItem("odsay", arrivalTime, arrivalTime, {
            travelMode: "TRANSIT", departAt: departureTime, travelMinutes: 67, route: { routeInfo },
        });
        expect(getDayTimelineEventMetadata(item).departureAt).toBe(departureTime);
        expect(getDayTimelineEventMetadata({ ...item, departAt: undefined }).departureAt).toBe(departureTime);
        expect(getDayTimelineEventMetadata({ ...item, departAt: "2026-11-15T07:50:00.000Z" }).departureAt)
            .toBe("2026-11-15T07:50:00.000Z");
    });

    test("ODsay의 초 단위 경로 추정값을 저장 후에도 그대로 사용한다", () => {
        const startAt = "2026-11-15T13:40:00.000Z";
        const departure = "2026-11-15T13:25:23.000Z";
        const routeInfo = {
            id: "odsay-estimate", provider: "odsay", originName: "강남역", destinationName: "역삼역",
            timeBasis: "estimated", providerTimeBasis: "route_estimate",
            departureTime: departure, arrivalTime: startAt,
            totalDurationMinutes: 15, totalDurationSeconds: 877,
            steps: [{ id: "bus", type: "BUS", title: "360" }],
        };
        const item = makeItem("odsay", startAt, startAt, {
            travelMode: "TRANSIT", travelMinutes: 15, departAt: departure, route: { routeInfo },
        });
        expect(getDayTimelineEventMetadata(item).departureAt).toBe(departure);
        expect(getDayTimelineEventMetadata({ ...item, departAt: undefined }).departureAt).toBe(departure);
        expect(getDayTimelineEventMetadata({ ...item, route: { routeInfo: { ...routeInfo, totalDurationSeconds: 876 } } }).departureAt)
            .toBe("2026-11-15T13:25:00.000Z");
    });

    test.each(["CAR", "TRANSIT"] as const)("%s 달력은 서버가 갱신한 출발시각과 소요시간을 함께 표시한다", travelMode => {
        const startAt = "2026-11-30T14:25:00+09:00";
        const departure = "2026-11-30T04:47:00.000Z";
        const savedDeparture = "2026-11-30T04:50:00.000Z";
        const item = makeItem("363", startAt, startAt, {
            travelMode, departAt: savedDeparture, travelMinutes: 35,
        });
        const summary = {
            scheduleId: 363, targetArrivalAt: "2026-11-30T05:25:00.000Z",
            recommendedDepartureAt: departure, travelMinutes: 37,
        };

        expect(getDayTimelineEventMetadata(item)).toMatchObject({ departureAt: savedDeparture, travelMinutes: 35 });
        expect(getDayTimelineEventMetadata({ ...item, departureSummary: summary }))
            .toMatchObject({ departureAt: departure, travelMinutes: 37 });
        expect(getDayTimelineEventMetadata({ ...item, departureSummary: { ...summary, travelMinutes: null } }))
            .toMatchObject({ departureAt: departure, travelMinutes: undefined });
        expect(getDayTimelineEventMetadata({ ...item, departureSummary: { ...summary, targetArrivalAt: "2026-11-30T05:35:00.000Z" } }))
            .toMatchObject({ departureAt: savedDeparture, travelMinutes: 35 });
        expect(item.departAt).toBe(savedDeparture);
    });

    test.each(["CAR", "TRANSIT"] as const)("TMAP %s 출발시각은 이동시간으로 다시 계산하지 않는다", travelMode => {
        const start = "2026-12-14T14:00:00+09:00";
        const clock = "2026-12-14T13:10:17+09:00";
        const now = Date.parse("2026-12-07T11:00:00+09:00");
        const item = makeItem("1207", start, start, { travelMode, departAt: clock, travelMinutes: 40,
            notificationEnabled: true, route: { departureAlarmOnly: true, arrivalLeadMinutes: 10, departureProvider: "TMAP" } });
        expect(getDayTimelineEventMetadata(item).departureAt).toBe(new Date(clock).toISOString());
        expect(getCalendarDepartureLabel(item, clock, 1, true, now).departureLabel).toContain("예상 출발");
        expect(getCalendarDepartureLabel(item, "2026-12-14T13:00:00+09:00", 1, true, now).departureLabel).toContain("예상 출발");
    });

    test("달력에는 본인이 확인한 출발을 표시하고 공유자의 출발은 본인 추천을 덮어쓰지 않는다", () => {
        const start = "2026-12-04T00:45:00+09:00";
        const plan = "2026-12-03T23:28:00+09:00";
        const actual = "2026-12-03T23:04:18+09:00";
        const now = Date.parse("2026-12-03T23:11:00+09:00");
        const item = makeItem("563", start, start, { travelMode: "TRANSIT", ownerMemberId: 496, departedAt: actual, departAt: plan });
        const own = getCalendarDepartureLabel(item, plan, 496, true, now);
        expect(own.departureLabel).toBe(`실제 출발 ${formatDayTimelineDeparture(actual)}`);
        expect(own.recommendsDeparture).toBe(false);
        expect(getCalendarDepartureLabel(item, plan, 498, true, now).departureLabel)
            .toBe(`${formatDayTimelineDeparture(plan)} 예상 출발`);
        expect(getCalendarDepartureLabel({ ...item, myDepartedAt: actual }, plan, 498, true, now)).toEqual(own);
        expect(getDayTimelineEventMetadata(item).departureAt).toBe(new Date(plan).toISOString());
    });

    test("실제 동작역 재조회가 보존한 13:00을 저장 경로의 12:59로 되돌리지 않는다", () => {
        const target = "2026-11-30T04:38:00Z";
        const schedule = makeItem("363", target, target, {
            travelMode: "TRANSIT", departAt: observedDongjakDeparture.savedRouteEstimatedDepartureAt, travelMinutes: 39,
        });
        const before = getDayTimelineEventMetadata(schedule);
        const after = getDayTimelineEventMetadata({
            ...schedule,
            departureSummary: {
                scheduleId: observedDongjakDeparture.scheduleId,
                targetArrivalAt: target,
                recommendedDepartureAt: observedDongjakDeparture.recommendedDepartureAt,
                travelMinutes: null,
            },
        });
        expect(new Date(before.departureAt!).toISOString()).toBe("2026-11-30T03:59:00.000Z");
        expect(after).toMatchObject({ departureAt: "2026-11-30T04:00:00Z", travelMinutes: undefined });
    });

    test.each([
        ["2026-11-07T10:00:00+09:00", "2026-11-07T09:56:00+09:00", 65, "2026-11-07T08:55:00+09:00"],
        ["2026-11-01T15:20:00+09:00", "2026-11-01T17:35:00+09:00", 73, "2026-11-01T14:07:00+09:00"],
    ])("일정에 늦는 저장 출발 시각을 그대로 권장하지 않는다 (%s)", (startAt, departAt, travelMinutes, expected) => {
        const item = makeItem("inconsistent", startAt, startAt, { departAt, travelMinutes, travelMode: "TRANSIT" });
        expect(new Date(getDayTimelineEventMetadata(item).departureAt!).toISOString()).toBe(new Date(expected).toISOString());
    });

    test("레거시 raw route의 현재 시각 대신 일정 기준 출발 시각을 사용한다", () => {
        const item = makeItem(
            "legacy-route",
            "2026-07-10T09:00:00",
            "2026-07-10T10:00:00",
            {
                notificationEnabled: true, travelMode: "CAR", travelMinutes: 20,
                route: {
                    id: "legacy-route-option",
                    mode: "CAR",
                    minutes: 20,
                    source: "fallback",
                },
            }
        );

        expect(formatDayTimelineDeparture(getDayTimelineEventMetadata(item).departureAt)).toBe("오전 8:40");
    });

    test("nested routeInfo가 오래된 현재 시각이어도 일정 기준 출발 시각을 사용한다", () => {
        const item = makeItem(
            "stale-nested-route",
            "2026-07-10T09:00:00",
            "2026-07-10T10:00:00",
            {
                notificationEnabled: true, travelMode: "CAR", travelMinutes: 20,
                route: {
                    routeInfo: {
                        id: "stale-nested-route-info",
                        originName: "서울역",
                        destinationName: "금천구청역",
                        totalDurationMinutes: 20,
                        departureTime: "2026-07-09T01:20:00.000Z",
                        arrivalTime: "2026-07-09T01:40:00.000Z",
                        timeBasis: "estimated",
                        steps: [],
                    },
                },
            }
        );

        expect(formatDayTimelineDeparture(getDayTimelineEventMetadata(item).departureAt)).toBe("오전 8:40");
    });

    test("빈 목적지는 장소 fallback을 막지 않고 다일 보기는 compact 높이를 쓴다", () => {
        const item = makeItem(
            "location-fallback",
            "2026-07-10T12:30:00",
            "2026-07-10T12:35:00",
            {
                title: "점심 약속",
                destination: { name: "   " },
                locationName: "강남역",
            }
        );
        const [compact] = buildPositionedEvents([item], "2026-07-10", { compact: true });

        expect(getDayTimelineEventMetadata(item).location).toBe("강남역");
        expect(compact.height).toBe(DAY_TIMELINE_COMPACT_EVENT_HEIGHT);
    });
});
