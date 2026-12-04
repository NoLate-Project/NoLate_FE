import apiClient from "../src/api/api";
import type { RouteAlternativeOption, TransitLegDetail } from "../src/modules/map/tmapApiCore";
import { refreshOdsayScheduleTiming } from "../src/modules/schedule/refreshOdsayScheduleTiming";
import { getRouteInfoFromRoute } from "../src/modules/schedule/routeInfo";

jest.mock("../src/api/api", () => ({ __esModule: true, default: { post: jest.fn() } }));

const origin = { name: "노원역", lat: 37.65636195, lng: 127.06342739 };
const destination = { name: "신림역", lat: 37.48426844, lng: 126.92977778 };
const requestedTarget = "2026-11-22T10:44:00Z";
const originalTarget = "2026-11-22T10:50:00Z";
const originalDeparture = "2026-11-22T09:40:00Z";

function subwayLeg(line: string, from: string, next: string, to: string, startID: string, endID: string): TransitLegDetail {
    return {
        kind: "SUBWAY", label: `${line}호선`, startName: from, endName: to,
        navigationEvidence: {
            version: 1,
            provider: "odsay",
            subwayIdentifiers: { startID, endID, lanes: [{ sourceIndex: 0, subwayCityCode: "1000", subwayCode: line }] },
            stopOccurrences: [from, next, to].map((name, index) => ({
                name, sourceIndex: index, providerSequence: index,
                routingStationID: [startID, `${startID}-next`, endID][index],
            })),
        },
    };
}

const candidate: RouteAlternativeOption = {
    id: "nowon-sillim", mode: "TRANSIT", minutes: 60, provider: "odsay", source: "api",
    transitLegs: [
        { kind: "WALK", label: "접근", durationSeconds: 60 },
        subwayLeg("4", "노원", "창동", "사당", "411", "433"),
        { kind: "WALK", label: "환승", durationSeconds: 157 },
        subwayLeg("2", "사당", "낙성대", "신림", "226", "230"),
        { kind: "WALK", label: "도착", durationSeconds: 60 },
    ],
};
const route = {
    ...candidate,
    routeInfo: {
        id: candidate.id, provider: "odsay", originName: origin.name, destinationName: destination.name,
        timeBasis: "provider_schedule", providerTimeBasis: "timetable",
        departureTime: originalDeparture, arrivalTime: "2026-11-22T10:46:30Z",
        totalDurationMinutes: 67, totalDurationSeconds: 3990, steps: [],
    },
};
const input = {
    route, origin, destination, departAt: originalDeparture, travelMinutes: 67,
    plannedArrivalAt: originalTarget, nextArrivalAt: requestedTarget,
};

describe("refreshOdsayScheduleTiming", () => {
    beforeEach(() => {
        jest.useFakeTimers().setSystemTime(new Date("2026-11-15T10:30:00Z"));
        jest.mocked(apiClient.post).mockReset();
    });
    afterEach(() => jest.useRealTimers());

    test("이전 경로의 시각 변경은 저장된 소요시간만 사용한다", async () => {
        const saved = await refreshOdsayScheduleTiming(input);
        expect(saved.departAt).toBe("2026-11-22T09:37:30.000Z");
        expect(getRouteInfoFromRoute(saved.route)).toMatchObject({ timeBasis: "estimated", providerTimeBasis: "route_estimate" });
        expect(apiClient.post).not.toHaveBeenCalled();
    });

    test("시각이 같으면 저장된 경로를 그대로 사용한다", async () => {
        expect((await refreshOdsayScheduleTiming({ ...input, nextArrivalAt: originalTarget })).route).toBe(route);
        expect(apiClient.post).not.toHaveBeenCalled();
    });

    test("처음 설정한 알림은 서버가 계산할 때까지 출발시각을 비워 둔다", async () => {
        const alarm = { departureAlarmOnly: true, departureCheckMode: "once", arrivalLeadMinutes: 10 };
        expect(await refreshOdsayScheduleTiming({ ...input, route: alarm, departAt: undefined, travelMinutes: undefined }))
            .toEqual({ route: alarm, departAt: undefined, travelMinutes: undefined });
        expect(apiClient.post).not.toHaveBeenCalled();
    });
});
