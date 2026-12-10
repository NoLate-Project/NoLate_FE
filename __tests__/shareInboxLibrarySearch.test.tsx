import React, { useRef, useState } from 'react';
import { TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ThemeProvider, useTheme } from '../src/modules/theme/ThemeContext';
import type { ShareLibraryTab } from '../src/modules/share/shareInboxPresentation';
import ShareInboxLibraryView from '../src/routeSupport/share/ShareInboxLibraryView';
import { DEFAULT_FILTER } from '../src/routeSupport/share/shareInboxModel';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('../src/ui/BrandedLoader', () => ({ __esModule: true, default: 'BrandedLoader' }));

function TestInbox({ total }: { total: number }) {
  const { colors } = useTheme();
  const [tab, setTab] = useState<ShareLibraryTab>('schedule');
  const [queries, setQueries] = useState({ schedule: '', calendar: '' });
  const input = useRef<TextInput>(null);
  const noop = () => {};
  return (
    <ShareInboxLibraryView
      colors={colors} accent="#205DD1" topInset={0} bottomInset={0}
      hasModal={false} refreshing={false} pullRefreshing={false}
      unseenCounts={{ schedule: 0, calendar: 0 }} selectedTab={tab}
      selectedFilter={{ ...DEFAULT_FILTER, query: queries[tab] }}
      activeFilterCount={0} tabTotal={total} groupColor={colors.surface}
      loading={false} error={null} hasData visibleItems={[]} reduceMotion
      scheduleGroups={[]} safetyPendingKey={null} searchInputRef={input}
      onGoBack={noop} onOpenSafetyManagement={noop} onOpenCalendarManager={noop}
      onRefresh={noop} onPullRefresh={noop} onSelectTab={setTab}
      onUpdateQuery={query => setQueries(current => ({ ...current, [tab]: query }))}
      onOpenFilters={noop} onClearFilters={noop}
      onOpenItem={noop} onManageItem={noop} onSafetyItem={noop}
    />
  );
}

async function renderInbox(total = 1) {
  let screen!: TestRenderer.ReactTestRenderer;
  await act(async () => { screen = TestRenderer.create(<ThemeProvider><TestInbox total={total} /></ThemeProvider>); });
  const button = (label: string) => screen.root.findAllByProps({ accessibilityLabel: label })
    .find(node => typeof node.props.onPress === 'function');
  const press = (label: string) => act(() => button(label)!.props.onPress());
  const input = () => screen.root.findAll(node => typeof node.props.onChangeText === 'function')[0];
  return { button, press, input, unmount: () => act(() => screen.unmount()) };
}

it('탭별 검색어를 보존하고 취소한 탭의 검색어만 지운다', async () => {
  const { press, input, unmount } = await renderInbox();
  expect(input()).toBeUndefined();
  press('공유 일정 검색');
  expect(input().props.autoFocus).toBe(true);
  act(() => input().props.onChangeText('지우'));
  press('캘린더');
  expect(input()).toBeUndefined();
  press('공유 캘린더 검색');
  act(() => input().props.onChangeText('동아리'));
  press('일정');
  expect(input().props.value).toBe('지우');
  expect(input().props.autoFocus).toBe(false);
  press('검색 닫기');
  expect(input()).toBeUndefined();
  press('캘린더');
  expect(input().props.value).toBe('동아리');
  press('일정');
  expect(input()).toBeUndefined();
  unmount();
});

it('빈 탭은 검색 도구를 숨기고 캘린더 관리 진입은 유지한다', async () => {
  const { button, press, unmount } = await renderInbox(0);
  expect(button('공유 일정 검색')).toBeUndefined();
  expect(button('공유 목록 필터')).toBeUndefined();
  press('캘린더');
  expect(button('공유 캘린더 검색')).toBeUndefined();
  expect(button('공유 캘린더 만들기 및 관리')).toBeDefined();
  unmount();
});
