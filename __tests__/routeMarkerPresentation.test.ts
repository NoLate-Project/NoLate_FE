import { buildWalkingRouteMarkers, getRouteEndpointMarkerPresentation, overlapsCurrentLocation } from "../src/modules/map/routeMarkerPresentation";
import type { TmapMarker } from "../src/modules/map/tmapMapViewCore";

const origin = { lat: 37.5547, lng: 126.9706 };
const nearbyDestination = { lat: 37.5624, lng: 126.9769 };

describe("route endpoint marker presentation", () => {
    it("저배율에서 가까운 출발·도착 라벨을 축약한다", () => {
        const presentation = getRouteEndpointMarkerPresentation(origin, nearbyDestination, 12);
        expect(presentation.showLabels).toBe(false);
        expect(presentation.markerScale).toBe(0.84);
    });

    it("서울역에서 강남역까지 전체 경로를 보여주는 저배율에서도 두 핀이 떨어져 있으면 라벨을 유지한다", () => {
        const gangnam = { lat: 37.4979, lng: 127.0276 };
        expect(getRouteEndpointMarkerPresentation(origin, gangnam, 10)).toMatchObject({
            showLabels: true,
            markerScale: 0.84,
        });
    });

    it("확대하면 같은 경로의 핀 라벨을 다시 표시한다", () => {
        const presentation = getRouteEndpointMarkerPresentation(origin, nearbyDestination, 14);
        expect(presentation.showLabels).toBe(true);
        expect(presentation.markerScale).toBe(0.92);
    });

    it("같은 줌 LOD 안에서는 핀 크기를 고정해 카메라 이동 중 재생성을 막는다", () => {
        expect(getRouteEndpointMarkerPresentation(origin, nearbyDestination, 12.01).markerScale).toBe(0.92);
        expect(getRouteEndpointMarkerPresentation(origin, nearbyDestination, 16.49).markerScale).toBe(0.92);
    });

    it("한쪽 좌표만 있으면 핀 의미를 유지한다", () => {
        expect(getRouteEndpointMarkerPresentation(origin, undefined, 17)).toEqual({
            showLabels: true,
            markerScale: 1,
        });
    });
});

it("shows a walking glyph on the actual route when there is room between the route pins", () => {
    const path = { id: "access", legIndex: 0, coords: [
        { latitude: 37.5547, longitude: 126.9706 },
        { latitude: 37.5547, longitude: 126.9736 },
    ] };
    const pins: TmapMarker[] = path.coords.map((point, index) => ({
        ...point, id: `pin-${index}`, displayType: "pin",
    }));

    expect(buildWalkingRouteMarkers([path], pins, 13)).toEqual([]);
    const [marker] = buildWalkingRouteMarkers([path], pins, 17);
    expect(marker).toMatchObject({ id: "walk-marker-access", markerStyle: "walk", displayType: "station", caption: "도보" });
    expect(marker.latitude).toBeCloseTo(37.5547, 7);
    expect(marker.longitude).toBeCloseTo(126.9721, 7);
    expect(buildWalkingRouteMarkers([path], [...pins, { ...marker, id: "subway", markerStyle: "subway" }], 17)).toEqual([]);
});

it("reserves room for the live location while retaining route endpoints and distant labels", () => {
    const position = { latitude: origin.lat, longitude: origin.lng };
    const nearby: TmapMarker = { id: "nearby-label", latitude: origin.lat, longitude: origin.lng + 0.0001, displayType: "routeLabel" };
    expect(overlapsCurrentLocation(nearby, position, 16)).toBe(true);
    expect(overlapsCurrentLocation({ ...nearby, displayType: "station", stationVariant: "compact" }, position, 16)).toBe(true);
    expect(overlapsCurrentLocation({ ...nearby, displayType: "pin" }, position, 16)).toBe(false);
    expect(overlapsCurrentLocation({ ...nearby, longitude: nearbyDestination.lng }, position, 16)).toBe(false);
});
