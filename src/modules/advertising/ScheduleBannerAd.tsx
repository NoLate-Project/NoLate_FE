import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState, Keyboard, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { getFloatingActionBarClearance } from '../schedule/components/shared/floatingActionBarLayout';
import { canRequestAdvertising, loadBannerAdvertisingModule, primeRouteDetailAdvertising, productionBannerAdUnitId, subscribeAdvertising } from './routeDetailInterstitial';

type AdsModule = typeof import('react-native-google-mobile-ads');

/** Inline footer; never covers calendar controls, departure actions or the map. */
export function ScheduleBannerAd({ enabled, placement = 'detail', bottomInset = 0 }: {
    enabled: boolean;
    placement?: 'detail' | 'calendar' | 'search' | 'notifications' | 'share' | 'profile';
    bottomInset?: number;
}) {
    const { colors } = useTheme();
    const { width: screenWidth } = useWindowDimensions();
    const allowed = useSyncExternalStore(subscribeAdvertising, canRequestAdvertising, () => false);
    const [active, setActive] = useState(AppState.currentState === 'active');
    const [keyboardVisible, setKeyboardVisible] = useState(Keyboard.isVisible());
    const [ads, setAds] = useState<AdsModule>();
    const [failed, setFailed] = useState(false);
    const [width, setWidth] = useState(0);
    const unitId = __DEV__ ? ads?.TestIds.BANNER : productionBannerAdUnitId();
    const configured = __DEV__ || Boolean(productionBannerAdUnitId());

    useEffect(() => {
        const subscription = AppState.addEventListener('change', state => setActive(state === 'active'));
        return () => subscription.remove();
    }, []);
    useEffect(() => {
        const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
        const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
        return () => { show.remove(); hide.remove(); };
    }, []);
    useEffect(() => {
        if (!enabled || !active || !configured || Platform.OS === 'web') return;
        primeRouteDetailAdvertising().catch(() => undefined);
        // Recheck entitlement, not the ad: refreshing inventory is owned by AdMob.
        const timer = setInterval(() => { primeRouteDetailAdvertising(false, 30_000).catch(() => undefined); }, 30_000);
        return () => clearInterval(timer);
    }, [enabled, active, configured]);
    useEffect(() => {
        if (!enabled || !active || !allowed || !configured || Platform.OS === 'web') return;
        let current = true;
        loadBannerAdvertisingModule().then(module => {
            if (current) setAds(module);
        }).catch(() => { if (current) setFailed(true); });
        return () => { current = false; };
    }, [enabled, active, allowed, configured]);

    if (screenWidth < 360 || keyboardVisible || !enabled || !active || !allowed || !configured || failed || !ads || !unitId || Platform.OS === 'web') return null;
    const Banner = ads.BannerAd;
    return (
        <View testID={`schedule-${placement}-banner`} onLayout={event => setWidth(event.nativeEvent.layout.width)}
            style={[styles.container, { borderTopColor: colors.border }, placement === 'calendar' && {
                marginTop: 0,
                paddingHorizontal: 16,
                paddingBottom: getFloatingActionBarClearance(bottomInset) + 16,
                backgroundColor: colors.calendarBackground,
            }]}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>광고</Text>
            {/* Standard SDK banner stays within the measured content width, including small phones. */}
            {width >= 320 && <View style={styles.inventory}>
                <Banner unitId={unitId} size={ads.BannerAdSize.BANNER} onAdFailedToLoad={() => setFailed(true)} />
            </View>}
        </View>
    );
}
const styles = StyleSheet.create({
    container: { marginTop: 32, paddingTop: 16, paddingBottom: 16, borderTopWidth: StyleSheet.hairlineWidth, gap: 8 },
    label: { fontSize: 14, lineHeight: 20 },
    inventory: { alignItems: 'center', minHeight: 50 },
});
