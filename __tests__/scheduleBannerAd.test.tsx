import React from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { getFloatingActionBarClearance } from '../src/modules/schedule/components/shared/floatingActionBarLayout';
import TestRenderer, { act } from 'react-test-renderer';
import { ScheduleBannerAd } from '../src/modules/advertising/ScheduleBannerAd';
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }) }));
let mockAllowed = true;
let mockListener = () => {};
let mockBannerProps: { onAdFailedToLoad: () => void; unitId: string };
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
    test('calendar reserves navigation clearance and removes inventory when an editor opens', async () => {
        await act(async () => { tree = TestRenderer.create(<ScheduleBannerAd enabled placement="calendar" bottomInset={34} />); });
        const slot = tree.root.findAllByType(View).find(node => node.props.testID === 'schedule-calendar-banner')!;
        const style = StyleSheet.flatten(slot.props.style);
        expect(style.position).toBeUndefined();
        expect(style.paddingBottom).toBe(getFloatingActionBarClearance(34) + 16);
        act(() => slot.props.onLayout({ nativeEvent: { layout: { width: 390 } } }));
        expect(mockBannerProps.unitId).toBe('test-banner');
        act(() => tree.update(<ScheduleBannerAd enabled={false} placement="calendar" bottomInset={34} />));
        expect(tree.toJSON()).toBeNull();
    });
});
