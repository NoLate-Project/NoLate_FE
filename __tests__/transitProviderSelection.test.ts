import api from "../src/api/api";
import { getTransitRouteOptions } from "../src/modules/map/tmapApi";
import { getRouteAlternativeOptions, invalidateRouteSearch } from "../src/modules/map/routingService";

jest.mock("../src/api/api", () => ({ __esModule: true, default: { post: jest.fn() } }));
const post = jest.mocked(api.post);
const origin = { name: "동작역", lat: 37.503, lng: 126.981 };
const destination = { name: "신림역", lat: 37.484, lng: 126.929 };
const departureAt = new Date("2026-12-13T15:51:00Z");

beforeEach(() => {
    post.mockReset();
    invalidateRouteSearch(origin, destination, "TRANSIT");
});

test("internal transit lookup uses the authenticated TMAP server endpoint exactly once in Korean local time", async () => {
    post.mockResolvedValue({ data: { success: true, data: {
        metaData: { plan: { itineraries: [{ totalTime: 3000 }, { totalTime: 2383 }] } },
    } } });
    const routes = await getTransitRouteOptions(origin, destination, { departureAt });
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith("/api/routes/transit", {
        startX: origin.lng, startY: origin.lat, endX: destination.lng, endY: destination.lat,
        searchDttm: "202612140051",
    }, { timeout: 10_000 });
    expect(routes.map(route => route.provider)).toEqual(["tmap", "tmap"]);
    expect(routes[0]).toMatchObject({ totalDurationSeconds: 2383, providerTimeBasis: "route_estimate" });
});

test("incomplete places do not trigger a billable lookup", async () => {
    expect(await getTransitRouteOptions(origin, {}, { departureAt })).toEqual([]);
    expect(post).not.toHaveBeenCalled();
});

test("a key or server failure does not launch a second provider", async () => {
    post.mockRejectedValue({ response: { status: 429 } });
    await expect(getRouteAlternativeOptions(origin, destination, "TRANSIT", { departureAt }))
        .rejects.toMatchObject({ code: "PROVIDER_QUOTA_EXCEEDED" });
    expect(post).toHaveBeenCalledTimes(1);
});

test("a retired response format never gets attributed to TMAP", async () => {
    post.mockResolvedValue({ data: { success: true, data: { result: { paths: [{ totalTime: 10 }] } } } });
    expect(await getTransitRouteOptions(origin, destination, { departureAt })).toEqual([]);
    expect(post).toHaveBeenCalledTimes(1);
});
