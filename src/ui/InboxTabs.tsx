import React, { forwardRef } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useTheme } from '../modules/theme/ThemeContext';
import { actions } from '../modules/theme/actions';
import { typography } from '../modules/theme/typography';

type TabProps = {
  label: string;
  accessibilityLabel: string;
  count?: number;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
};

export const InboxTab = forwardRef<View, TabProps>(function InboxTab(
  { label, accessibilityLabel, count = 0, selected, disabled = false, onPress }, ref,
) {
  const { colors, mode } = useTheme();
  const accent = actions[mode].accent;
  return (
    <Pressable
      ref={ref}
      accessibilityRole="tab"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
    >
      <Text maxFontSizeMultiplier={1.8} style={[
        styles.label, selected && styles.selected, { color: selected ? colors.textPrimary : colors.textSecondary },
      ]}>{label}</Text>
      {count > 0 && (
        <Text maxFontSizeMultiplier={1.5} style={[styles.count, { color: accent }]}>
          {count > 99 ? '99+' : count}
        </Text>
      )}
      {selected && <View accessible={false} style={[styles.indicator, { backgroundColor: accent }]} />}
    </Pressable>
  );
});

export function InboxTabs({ children, tools }: { children: React.ReactNode; tools?: React.ReactNode }) {
  const { colors } = useTheme();
  const { fontScale, width } = useWindowDimensions();
  const stacked = !!tools && width < 116 + Math.min(1.8, fontScale) * 186;
  return (
    <View style={[styles.bar, stacked && styles.stacked, { borderBottomColor: colors.border }]}>
      <View accessibilityRole="tablist" style={styles.tabs}>{children}</View>
      {stacked ? <View style={styles.trailing}>{tools}</View> : tools}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingLeft: 18, paddingRight: 10, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  trailing: { alignSelf: 'flex-end' },
  tabs: { flexDirection: 'row', gap: 18, flexShrink: 1 },
  tab: {
    minHeight: 48, minWidth: 44, flexShrink: 1, paddingVertical: 12, paddingHorizontal: 2,
    flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center',
  },
  label: { ...typography.heading, fontWeight: '500', flexShrink: 1 },
  selected: { fontWeight: '700' },
  count: { ...typography.control, fontVariant: ['tabular-nums'] },
  indicator: { position: 'absolute', height: 3, left: 0, right: 0, bottom: 0, borderRadius: 2 },
  pressed: { opacity: 0.6 },
});
