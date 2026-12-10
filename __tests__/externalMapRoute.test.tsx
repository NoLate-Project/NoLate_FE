import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import { Linking } from 'react-native';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { ExternalMapChooser } from '../src/routeSupport/schedule/ExternalMapChooser';
import { externalMapLinks, getExternalMapRoute, mapAppsForRoute } from '../src/modules/schedule/externalMapRoute';
import type { ScheduleItem } from '../src/modules/schedule/types';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 24 }) }));
jest.mock('../src/modules/theme/ThemeContext', () => ({ useTheme: () => ({ mode: 'light', colors: {} }) }));

const origin = { lat: 37.502, lng: 126.98, name: '동작 & 1번' };
const destination = { lat: 37.484, lng: 126.929, name: '신림 #2' };
const item = { id: '1', ownerMemberId: 7, origin, destination, travelMode: 'TRANSIT' } as ScheduleItem;
const route = { origin, destination, mode: 'TRANSIT' as const };

test('uses saved coordinates and transport without exposing a different participant’s plan', () => {
  expect(getExternalMapRoute(item, 7)).toEqual(route);
  expect(getExternalMapRoute({ ...item, ownerMemberId: undefined }, 7)).toEqual(route);
  expect(getExternalMapRoute(item, 8)).toBeNull();
  expect(getExternalMapRoute({ ...item, origin: { lat: 95, lng: 127 } }, 7)).toBeNull();
  const plan = { scheduleId: 1, status: 'READY' as const, memberId: 8, origin: destination, destination: origin, travelMode: 'CAR' as const };
  expect(getExternalMapRoute({ ...item, myTravelPlan: plan }, 8)).toEqual({ origin: destination, destination: origin, mode: 'CAR' });
  expect(getExternalMapRoute({ ...item, myTravelPlan: { ...plan, origin: null } }, 8)).toBeNull();
  expect(getExternalMapRoute({ ...item, myTravelPlan: plan }, 7)).toBeNull();
});

test.each(['CAR', 'TRANSIT'] as const)('preserves coordinates, encoded labels and %s mode', mode => {
  const r = { ...route, mode };
  const links = (app: Parameters<typeof externalMapLinks>[0], os = 'ios') => externalMapLinks(app, r, os, 'app.id');
  const naver = new URL(links('naver')[0]);
  expect(naver.host + naver.pathname).toBe('route/' + (mode === 'CAR' ? 'car' : 'public'));
  expect(Object.fromEntries(naver.searchParams)).toEqual({ slat: '37.502', slng: '126.98', sname: origin.name,
    dlat: '37.484', dlng: '126.929', dname: destination.name, appname: 'app.id' });
  for (const url of links('kakao')) {
    expect(Object.fromEntries(new URL(url).searchParams)).toEqual({ sp: '37.502,126.98', ep: '37.484,126.929', by: mode === 'CAR' ? 'car' : 'publictransit' });
  }
  expect(Object.fromEntries(new URL(links('google')[0]).searchParams)).toEqual({ api: '1', origin: '37.502,126.98', destination: '37.484,126.929', travelmode: mode === 'CAR' ? 'driving' : 'transit' });
  if (mode === 'CAR') {
    expect(mapAppsForRoute(mode)).toContain('tmap');
    expect(Object.fromEntries(new URL(links('tmap')[0]).searchParams)).toEqual({rStName: origin.name, rStX: '126.98', rStY: '37.502', rGoName: destination.name, rGoX: '126.929', rGoY: '37.484'});
    expect(Object.fromEntries(new URL(links('tmap','android')[0]).searchParams)).toEqual({startname: origin.name, startx: '126.98', starty: '37.502', goalname: destination.name, goalx: '126.929', goaly: '37.484'});
  } else {
    expect(mapAppsForRoute(mode)).not.toContain('tmap');
    expect(links('tmap')).toEqual([]);
  }
});

test('failed launch keeps the chooser open and allows a second choice with a web fallback', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('absent'))
    .mockRejectedValueOnce(new Error('absent')).mockResolvedValueOnce(undefined);
  const close = jest.fn();
  let view!: ReactTestRenderer;
  try {
    act(() => { view = TestRenderer.create(<ExternalMapChooser route={route} onClose={close} />); });
    expect(open).not.toHaveBeenCalled();
    await act(async () => view.root.findByProps({accessibilityLabel:'네이버지도'}).props.onPress());
    expect(close).not.toHaveBeenCalled();
    expect(JSON.stringify(view.toJSON())).toContain('설치 여부');
    await act(async () => view.root.findByProps({accessibilityLabel:'카카오맵'}).props.onPress());
    expect(open.mock.calls.map(([url]) => new URL(url).protocol)).toEqual(['nmap:', 'kakaomap:', 'https:']);
    expect(close).toHaveBeenCalledTimes(1);
  } finally {
    act(() => view?.unmount());
    open.mockRestore();
  }
});

test('names the saved trip and offers only the four external driving apps', () => {
  const car = { ...route, mode: 'CAR' as const, destination: { ...destination, name: '', address: '신림역 1번 출구' } };
  let view!: ReactTestRenderer;
  act(() => { view = TestRenderer.create(<ExternalMapChooser route={car} onClose={jest.fn()} />); });
  try {
    expect(view.root.findByProps({ accessibilityLabel: '자동차, 동작 & 1번에서 신림역 1번 출구까지' })).toBeTruthy();
    for (const label of ['네이버지도', '카카오맵', '티맵', '구글 지도']) {
      expect(view.root.findByProps({ accessibilityLabel: label }).props.accessibilityRole).toBe('button');
    }
    expect(view.root.findAllByProps({ accessibilityLabel: 'NoLate 길안내' })).toHaveLength(0);
  } finally {
    act(() => view.unmount());
  }
});


test('remembers a successful choice for one transport and allows opting out on the next manual visit', async () => {
  await AsyncStorage.clear();
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  let view!: ReactTestRenderer;
  const close = jest.fn();
  const departure = { shared: true, pending: false, failed: false, onPress: jest.fn() };
  const preference = { accessibilityLabel: '출발 알림에서 이 앱 바로 열기' };
  const mount = async (alarm: boolean, mode: 'CAR' | 'TRANSIT') => {
    await act(async () => { view = TestRenderer.create(<ExternalMapChooser route={{ ...route, mode }}
      departureAction={departure} fromAlarm={alarm} onClose={close} />); });
  };
  try {
    await mount(false, 'TRANSIT');
    act(() => view.root.findByProps(preference).props.onValueChange(true));
    await act(async () => view.root.findByProps({ accessibilityLabel: '네이버지도' }).props.onPress());
    expect(await AsyncStorage.getItem('nolate:alarm-map:TRANSIT')).toBe('naver');
    act(() => view.unmount());
    await mount(false, 'TRANSIT');
    expect(view.root.findByProps({ accessibilityLabel: '참여자에게 출발 알리기' }).props.disabled).toBe(false);
    expect(view.root.findByProps(preference).props.value).toBe(true);
    expect(open).toHaveBeenCalledTimes(1);
    act(() => view.unmount());
    await mount(true, 'CAR');
    expect(open).toHaveBeenCalledTimes(1);
    act(() => view.unmount());
    await mount(true, 'TRANSIT');
    expect(open).toHaveBeenCalledTimes(2);
    expect(close).toHaveBeenCalledTimes(2);
    act(() => view.unmount());
    open.mockRejectedValueOnce(new Error('uninstalled'));
    await mount(true, 'TRANSIT');
    expect(view.root.findByProps({ accessibilityLabel: '카카오맵' })).toBeTruthy();
    expect(close).toHaveBeenCalledTimes(2);
    await act(async () => view.root.findByProps(preference).props.onValueChange(false));
    expect(await AsyncStorage.getItem('nolate:alarm-map:TRANSIT')).toBeNull();
    expect(departure.onPress).not.toHaveBeenCalled();
  } finally {
    act(() => view?.unmount());
    open.mockRestore();
    await AsyncStorage.clear();
  }
});
