import React from 'react';
import { Animated } from 'react-native';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import CalendarScopeFilters from '../src/modules/schedule/components/calendar/CalendarScopeFilters';
import { CurationProgress } from '../src/routeSupport/onboarding/CalendarImportConsent';

let mockReduceMotion = false;
jest.mock('../src/modules/performance/useSystemReduceMotion', () => ({
  useSystemReduceMotion: () => mockReduceMotion,
}));
jest.mock('../src/modules/theme/ThemeContext', () => ({
  useTheme: () => ({ mode: 'light', colors: { textSecondary: '#586170' } }),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../src/routeSupport/onboarding/calendarImportModel', () => ({
  BRAND_BLUE: '#246BFE', CURATION_PROGRESS_SEGMENT_COUNT: 6, STEP_MOTION_DURATION_MS: 220,
}));

describe('calendar selection motion', () => {
  let renderer: ReactTestRenderer | undefined;

  beforeAll(() => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(async () => {
    await act(async () => renderer?.unmount());
    renderer = undefined;
    mockReduceMotion = false;
    jest.restoreAllMocks();
  });

  test('highlights only the newly selected filter and keeps accessible selection immediate', async () => {
    const onChange = jest.fn();
    const filters = (value: 'all' | 'personal') => (
      <CalendarScopeFilters calendars={[]} value={value} onChange={onChange} />
    );
    const selectionAnimations = () => renderer!.root.findAll(node => node.props.entering?.duration === 160);

    await act(async () => { renderer = TestRenderer.create(filters('all')); });
    expect(selectionAnimations()).toHaveLength(0);
    await act(async () => { renderer!.update(filters('personal')); });
    expect(renderer!.root.findByProps({ accessibilityLabel: '개인 일정 필터' }).props.accessibilityState.selected).toBe(true);
    expect(renderer!.root.findByProps({ accessibilityLabel: '전체 일정 필터' }).props.accessibilityState.selected).toBe(false);
    expect(selectionAnimations().length).toBeGreaterThan(0);

    mockReduceMotion = true;
    await act(async () => { renderer!.update(filters('all')); });
    expect(selectionAnimations()).toHaveLength(0);
    expect(renderer!.root.findByProps({ accessibilityLabel: '전체 일정 필터' }).props.accessibilityState.selected).toBe(true);
  });

  test('updates the onboarding progress rail only when the visible stage changes', async () => {
    const timing = jest.spyOn(Animated, 'timing').mockReturnValue({
      start: jest.fn(), stop: jest.fn(), reset: jest.fn(),
    });
    const progressValue = () => renderer!.root.findByProps({ accessibilityRole: 'progressbar' }).props.accessibilityValue.now;

    await act(async () => { renderer = TestRenderer.create(<CurationProgress step="provider" />); });
    expect(progressValue()).toBe(2);
    expect(timing).not.toHaveBeenCalled();
    await act(async () => { renderer!.update(<CurationProgress step="permission" />); });
    expect(progressValue()).toBe(3);
    expect(timing).toHaveBeenLastCalledWith(expect.any(Animated.Value), expect.objectContaining({ toValue: 3, useNativeDriver: true }));
    await act(async () => { renderer!.update(<CurationProgress step="scanning" />); });
    expect(timing).toHaveBeenCalledTimes(1);

    mockReduceMotion = true;
    await act(async () => { renderer!.update(<CurationProgress step="provider" />); });
    expect(progressValue()).toBe(2);
    expect(timing).toHaveBeenCalledTimes(1);
  });
});
