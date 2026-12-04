import * as core from '../src/modules/map/tmapApiCore';
import { buildRouteInfoFromAlternative } from "../src/modules/schedule/routeInfo";
import { getDrivingAlternatives, getDrivingRouteViaTmap } from '../src/modules/map/tmapRouteProviders';

jest.mock('../src/api/env', () => ({ getEnv: jest.fn(() => undefined) }));

const origin = { name: '동작역 인근', lat: 37.502650, lng: 126.980630 };
const destination = { name: '신림역 인근', lat: 37.481531, lng: 126.931210 };
const at = new Date('2026-12-01T09:00:00+09:00');
const expected = '2026-12-01T09:00:00+0900';
const post = jest.fn();

beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-30T22:22:38+09:00'));
    post.mockReset();
    jest.spyOn(core, 'tmapClient').mockReturnValue({ post } as unknown as ReturnType<typeof core.tmapClient>);
});
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

test.each([
    { timing: { targetArrivalAt: at }, type: 'departure', returnedClock: 'arrivalTime' },
    { timing: { departureAt: at }, type: 'arrival', returnedClock: 'departureTime' },
])('requests a $type prediction and checks the returned reference time', async ({ timing, type, returnedClock }) => {
    const properties = { totalTime: 2519, totalDistance: 13557, [returnedClock]: expected };
    const reply = { data: { features: [{ properties }] } };
    post.mockResolvedValue(reply);
    const route = await getDrivingRouteViaTmap(origin, destination, '2', timing);
    expect(post).toHaveBeenCalledWith('/tmap/routes/prediction', {
        routesInfo: {
            departure: { lat: '37.50265', lon: '126.98063', name: origin.name, depSearchFlag: '03' },
            destination: { lat: '37.481531', lon: '126.93121', name: destination.name, destSearchFlag: '03' },
            predictionType: type, predictionTime: expected, searchOption: '02', trafficInfo: 'Y',
        },
    }, { params: { version: 1, reqCoordType: 'WGS84GEO', resCoordType: 'WGS84GEO' } });
    expect(route.minutes).toBe(42);

    properties[returnedClock] = '2026-11-30T22:22:38+0900';
    await expect(getDrivingRouteViaTmap(origin, destination, '2', timing)).rejects.toThrow();
});

test('leaving now uses current traffic with the saved route option', async () => {
    post.mockResolvedValue({ data: { features: [{ properties: { totalTime: 1767, totalDistance: 13475 } }] } });
    expect((await getDrivingRouteViaTmap(origin, destination, '0')).minutes).toBe(30);
    expect(post.mock.calls[0][0]).toBe('/tmap/routes');
    expect(post.mock.calls[0][1]).toContain('trafficInfo=Y');
});

test("retains the exact elapsed seconds of the Dongjak departure forecast through route selection", async () => {
    const properties = { totalTime: 2187, totalDistance: 12803,
        departureTime: "2026-12-02T08:30:00+0900", arrivalTime: "2026-12-02T09:06:27+0900" };
    post.mockResolvedValue({ data: { features: [{ properties }] } });
    const departureAt = new Date("2026-12-02T08:30:00+09:00");
    const [option] = await getDrivingAlternatives(origin, destination, "CAR", { departureAt });
    const info = buildRouteInfoFromAlternative(option, origin, destination, departureAt);
    expect(option.minutes).toBe(37);
    expect(info.arrivalTime).toBe("2026-12-02T00:06:27.000Z");
    expect(info.totalDurationSeconds).toBe(2187);
});
