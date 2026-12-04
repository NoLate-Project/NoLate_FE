import {
  getNavigationFollowCamera, getStableWalkingBearing, getWalkingRouteBearing,
  shouldMoveFollowingCamera, shouldPauseFollowingCamera,
} from '../src/routeSupport/schedule/navigationMapFollow';

const position = { latitude: 37.502, longitude: 127.027 };

describe('navigation map follow', () => {
  it('keeps the camera stable through GPS jitter while following a real move', () => {
    expect(shouldMoveFollowingCamera(undefined, position)).toBe(true);
    expect(shouldMoveFollowingCamera(position, { ...position, latitude: position.latitude + 0.00003 })).toBe(false);
    expect(shouldMoveFollowingCamera(position, { ...position, latitude: position.latitude + 0.0002 })).toBe(true);
  });

  it('lets the rider inspect another area without snapping the map back', () => {
    const pannedCamera = { ...position, longitude: position.longitude + 0.001 };
    expect(shouldPauseFollowingCamera(pannedCamera, position, 1000, 1600)).toBe(false);
    expect(shouldPauseFollowingCamera(pannedCamera, position, 1700, 1600)).toBe(true);
    expect(shouldPauseFollowingCamera(position, position, 1700, 1600)).toBe(false);
  });

  it('uses the forward direction of the accepted walking path near the user', () => {
    const east = { ...position, longitude: position.longitude + 0.001 };
    const north = { ...east, latitude: east.latitude + 0.001 };
    expect(getWalkingRouteBearing(position, [position, east, north])).toBeCloseTo(90);
    expect(getWalkingRouteBearing(east, [position, east, north])).toBeCloseTo(0);
    expect(getWalkingRouteBearing({ ...position, latitude: position.latitude - 0.001 }, [position, east])).toBeUndefined();
    expect(getStableWalkingBearing(4, 353)).toBe(353);
    expect(getStableWalkingBearing(43, 353)).toBe(43);
  });

  it('moves the camera center ahead in the same direction as the tilted view', () => {
    const viewport = { width: 402, height: 874, padding: { top: 150, right: 44, bottom: 164, left: 44 } };
    const north = getNavigationFollowCamera(position, viewport, true, 0)!;
    const east = getNavigationFollowCamera(position, viewport, true, 90)!;
    expect(north.latitude).toBeGreaterThan(position.latitude);
    expect(east.longitude).toBeGreaterThan(position.longitude);
    expect(east.latitude).toBeCloseTo(position.latitude, 8);
    expect(east).toMatchObject({ pitchDegrees: 32, bearingDegrees: 90, zoom: 17 });
    expect(getNavigationFollowCamera(position, viewport, false, 0)).toMatchObject({ pitchDegrees: 0, zoom: 16 });
  });
});
