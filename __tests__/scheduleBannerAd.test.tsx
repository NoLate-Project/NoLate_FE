import React from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ScheduleBannerAd } from '../src/modules/advertising/ScheduleBannerAd';
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }) }));
let mockAllowed = true;
let mockListener = () => {};
let mockBannerProps: { onAdFailedToLoad: () => void; onAdLoaded?: () => void; unitId: string };
jest.mock('../src/modules/theme/ThemeContext', () => ({ useTheme: () => ({ colors: { border: '#e6e6ea', textSecondary: '#6e6e73' } }) }));
jest.mock('../src/modules/advertising/routeDetailInterstitial', () => ({
    canRequestAdvertising: () => mockAllowed,
    subscribeAdvertising: (listener: () => void) => { mockListener = listener; return () => {}; },
    primeRouteDetailAdvertising: jest.fn().mockResolvedValue(undefined),
    productionBannerAdUnitId: () => undefined,
    loadBannerAdvertisingModule: async () => require("react-native-google-mobile-ads"),
}));
jest.mock('react-native-google-mobile-ads', () => ({
    BannerAd: (props: typeof mockBannerProps) => { mockBannerProps = props; return null; },
    BannerAdSize: { BANNER: 'BANNER' }, TestIds: { BANNER: 'test-banner' },
}));
describe('schedule detail banner', () => {
    let tree: TestRenderer.ReactTestRenderer;
    beforeEach(() => {
        mockAllowed = true;
        const { AppState } = require('react-native');
        Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'active' });
    });
    afterEach(() => { act(() => tree?.unmount()); jest.restoreAllMocks(); });
    async function mount(enabled = true) { await act(async () => { tree = TestRenderer.create(<ScheduleBannerAd enabled={enabled} />); }); }
    test('keeps preview and inactive placements empty', async () => {
        await mount(false);
        expect(tree.toJSON()).toBeNull();
    });
    test('keeps ads away from the keyboard while searching or editing', async () => {
        jest.spyOn(Keyboard, 'isVisible').mockReturnValue(true);
        await mount();
        expect(tree.toJSON()).toBeNull();
    });
    test('does not render inventory without verified consent and policy', async () => {
        mockAllowed = false;
        await mount();
        expect(tree.toJSON()).toBeNull();
    });
    test('loads test inventory, then removes it immediately on policy revocation', async () => {
        await mount();
        const slot = tree.root.findAllByType(View).find(node => node.props.testID === 'schedule-detail-banner')!;
        act(() => slot.props.onLayout({ nativeEvent: { layout: { width: 350 } } }));
        expect(mockBannerProps.unitId).toBe('test-banner');
        act(() => { mockAllowed = false; mockListener(); });
        expect(tree.toJSON()).toBeNull();
    });
    test('no-fill removes the entire slot without retry loops', async () => {
        await mount();
        const slot = tree.root.findAllByType(View).find(node => node.props.testID === 'schedule-detail-banner')!;
        act(() => slot.props.onLayout({ nativeEvent: { layout: { width: 350 } } }));
        act(() => mockBannerProps.onAdFailedToLoad());
        expect(tree.toJSON()).toBeNull();
    });
    test('in-flow calendar banner takes space only once it fills', async () => {
        const banner = (enabled: boolean) => <ScheduleBannerAd enabled={enabled} placement="calendar" />;
        await act(async () => { tree = TestRenderer.create(banner(true)); });
        const slot = () => tree.root.findAllByType(View).find(node => node.props.testID === 'schedule-calendar-banner')!;
        expect(StyleSheet.flatten(slot().props.style)).toMatchObject({ height: 0, marginTop: 0 });
        expect(slot().props.pointerEvents).toBe('none');
        expect(slot().findAllByType(Text)).toHaveLength(0);
        act(() => slot().props.onLayout({ nativeEvent: { layout: { width: 328 } } }));
        expect(mockBannerProps.unitId).toBe('test-banner');
        act(() => mockBannerProps.onAdLoaded?.());
        expect(StyleSheet.flatten(slot().props.style)).toMatchObject({ marginTop: 16, paddingBottom: 0 });
        expect(StyleSheet.flatten(slot().props.style).height).toBeUndefined();
        expect(slot().findByType(Text).props.children).toBe('광고');
        act(() => tree.update(banner(false)));
        expect(tree.toJSON()).toBeNull();
        act(() => tree.update(banner(true)));
        expect(StyleSheet.flatten(slot().props.style).height).toBe(0);
        act(() => mockBannerProps.onAdFailedToLoad());
        expect(tree.toJSON()).toBeNull();
    });
});
