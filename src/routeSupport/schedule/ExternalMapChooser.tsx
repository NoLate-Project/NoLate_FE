import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Image, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import config from '../../../app.json';
import { DepartureButton, type DepartureAction } from '../../modules/schedule/components/detail/DepartureButton';
import { externalMapLinks, mapAppNames, mapAppsForRoute, mapPlaceLabel, type ExternalMapApp, type ExternalMapRoute } from '../../modules/schedule/externalMapRoute';
import { useTheme } from '../../modules/theme/ThemeContext';
import { useSystemReduceMotion } from '../../modules/performance/useSystemReduceMotion';

const appIcons = {
  naver: require('../../../assets/map-apps/naver.png'),
  kakao: require('../../../assets/map-apps/kakao.png'),
  tmap: require('../../../assets/map-apps/tmap.png'),
  google: require('../../../assets/map-apps/google.png'),
} satisfies Record<ExternalMapApp, number>;

type Props = {
  fromAlarm?: boolean;
  route: ExternalMapRoute;
  departureAction?: DepartureAction;
  actualDeparture?: string;
  onClose: () => void;
};

export function ExternalMapChooser({ route, fromAlarm = false, departureAction, actualDeparture, onClose }: Props) {
  const { colors, mode } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const reduceMotion = useSystemReduceMotion();
  const apps = mapAppsForRoute(route.mode);
  const useRows = fontScale >= 1.35 || (Math.min(width, 520) - 32) / apps.length < 74;
  const from = mapPlaceLabel(route.origin);
  const to = mapPlaceLabel(route.destination);
  const opening = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const [openingApp, setOpeningApp] = useState<ExternalMapApp>();
  const busy = openingApp !== undefined || !!departureAction?.pending;
  const [error, setError] = useState('');
  const preferenceKey = 'nolate:alarm-map:' + route.mode;
  const [remember, setRemember] = useState(false);
  const preferenceEdited = useRef(false);
  const [checkingPreference, setCheckingPreference] = useState(fromAlarm);
  const launchOnLoad = useRef((app: ExternalMapApp) => open(app, false));
  useEffect(() => {
    let active = true;
    async function readPreference() {
      try {
        const value = await AsyncStorage.getItem(preferenceKey);
        if (!active || preferenceEdited.current || !mapAppsForRoute(route.mode).includes(value as ExternalMapApp)) return;
        setRemember(true);
        if (fromAlarm) await launchOnLoad.current(value as ExternalMapApp);
      } catch {
        // A missing local preference still leaves every supported map available.
      } finally {
        if (active) setCheckingPreference(false);
      }
    }
    void readPreference();
    return () => { active = false; };
  }, [fromAlarm, preferenceKey, route.mode]);
  async function open(app: ExternalMapApp, saveChoice = remember) {
    if (opening.current || departureAction?.pending) return;
    opening.current = true;
    setOpeningApp(app);
    setError('');
    try {
      const appId = Platform.OS === 'android' ? config.android.package : config.ios.bundleIdentifier;
      for (const link of externalMapLinks(app, route, Platform.OS, appId)) {
        if (!mounted.current) return;
        try { await Linking.openURL(link); }
        catch { continue; }
        if (saveChoice) await AsyncStorage.setItem(preferenceKey, app).catch(() => undefined);
        if (mounted.current) onClose();
        return;
      }
      if (mounted.current) setError(`${mapAppNames[app]} 앱을 열 수 없어요. 설치 여부를 확인하거나 다른 지도를 선택해 주세요.`);
    } finally {
      opening.current = false;
      if (mounted.current) setOpeningApp(undefined);
    }
  }

  if (checkingPreference) return null;
  return <Modal transparent visible onRequestClose={onClose} animationType={reduceMotion ? 'none' : 'fade'}>
    <View style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={onClose} />
      <View key={fontScale} accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: Math.max(12, bottom) }]}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>길안내 앱 선택</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose}
            style={({ pressed }) => [styles.closeTarget, { opacity: pressed ? 0.55 : 1 }]}>
            <View style={[styles.closeCircle, { backgroundColor: colors.surface2 }]}>
              <Ionicons name="close-outline" size={20} color={colors.textSecondary} />
            </View>
          </Pressable>
        </View>
        <ScrollView bounces={false} keyboardShouldPersistTaps="handled">
          <View accessible accessibilityLabel={`${route.mode === 'CAR' ? '자동차' : '대중교통'}, ${from}에서 ${to}까지`}
            style={styles.route}>
            <Ionicons name={route.mode === 'CAR' ? 'car-outline' : 'bus-outline'} size={17}
              color={mode === 'dark' ? '#8CB7FF' : '#2463DB'} />
            <Text numberOfLines={2} style={[styles.place, { color: colors.textSecondary }]}>{from}</Text>
            <Ionicons name="arrow-forward-outline" size={14} color={colors.textSecondary} />
            <Text numberOfLines={2} style={[styles.place, { color: colors.textPrimary }]}>{to}</Text>
          </View>
          <View style={[styles.choices, !useRows && styles.shelf]}>
            {apps.map(app => (
              <Pressable key={app} accessibilityRole="button" accessibilityLabel={mapAppNames[app]}
                disabled={busy} accessibilityState={{ disabled: busy, busy: openingApp === app }} onPress={() => void open(app)}
                style={({ pressed }) => [styles.choice, useRows ? styles.choiceRow : styles.tile, {
                  backgroundColor: pressed || openingApp === app ? colors.surface2 : colors.surface,
                }]}>
                <View style={[styles.appIcon, useRows && styles.smallIcon, { borderColor: colors.border }]}>
                  <Image accessible={false} accessibilityIgnoresInvertColors source={appIcons[app]} style={styles.image} />
                </View>
                <Text style={[styles.appName, useRows && styles.rowName, { color: colors.textPrimary }]}>{mapAppNames[app]}</Text>
              </Pressable>
            ))}
          </View>
          <View style={[styles.preferenceRow, { borderTopColor: colors.border }]}>
            <Text style={[styles.nativeLabel, { color: colors.textPrimary }]}>출발 알림에서 이 앱 바로 열기</Text>
            <Switch accessibilityLabel="출발 알림에서 이 앱 바로 열기" value={remember} disabled={busy} onValueChange={value => {
              preferenceEdited.current = true;
              setRemember(value);
              if (!value) void AsyncStorage.removeItem(preferenceKey).catch(() => undefined);
            }} />
          </View>
          {error ? <View style={[styles.feedback, { backgroundColor: colors.surface2 }]}>
            <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.error, { color: colors.textPrimary }]}>{error}</Text>
          </View> : null}
          {actualDeparture ? (
            <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${actualDeparture} 출발 완료`}
              style={[styles.departure, styles.completed]}>
              <Ionicons name="checkmark-circle-outline" size={20} color={colors.textSecondary} accessible={false} importantForAccessibility="no" />
              <Text style={[styles.completedLabel, { color: colors.textPrimary }]}>
                {`${actualDeparture} 출발 완료`}
              </Text>
            </View>
          ) : departureAction ? (
            <View style={styles.departure}>
              <DepartureButton {...departureAction} disabled={openingApp !== undefined} />
            </View>
          ) : null}
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(9,16,26,0.38)' },
  sheet: { width: '100%', maxWidth: 520, maxHeight: '90%', paddingTop: 12, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 24, paddingRight: 12 },
  title: { flex: 1, fontSize: 24, fontWeight: '700' },
  closeTarget: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  closeCircle: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  route: { marginHorizontal: 24, flexDirection: 'row', alignItems: 'center', gap: 6 },
  place: { flexShrink: 1, fontSize: 15, fontWeight: '500' },
  choices: { marginHorizontal: 16, marginTop: 20, marginBottom: 8 },
  shelf: { flexDirection: 'row' },
  choice: { alignItems: 'center', borderRadius: 16 },
  tile: { flex: 1, paddingVertical: 8, gap: 10 },
  choiceRow: { flexDirection: 'row', padding: 8, gap: 14 },
  appIcon: { width: 56, height: 56, borderRadius: 13, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  smallIcon: { width: 44, height: 44, borderRadius: 10 },
  image: { width: '100%', height: '100%' },
  appName: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
  rowName: { flex: 1, textAlign: 'left' },
  preferenceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, marginHorizontal: 24, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  departure: { marginTop: 8, marginHorizontal: 20 },
  completed: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 52, gap: 8, paddingVertical: 12 },
  completedLabel: { flexShrink: 1, fontSize: 16, lineHeight: 22, fontWeight: '600', textAlign: 'center' },
  nativeLabel: { flex: 1, fontSize: 16, fontWeight: '600' },
  feedback: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 12, padding: 12, marginHorizontal: 20, marginVertical: 8 },
  error: { flex: 1, fontSize: 15, lineHeight: 22 },
});
