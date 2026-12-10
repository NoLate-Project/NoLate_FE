import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import {
  AccessibilityInfo,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { Easing, FadeIn, interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { InboxTab, InboxTabs } from '../../ui/InboxTabs';
import type {
  ShareLibraryFilter,
  ShareLibraryItem,
  ShareLibraryTab,
} from '../../modules/share/shareInboxPresentation';
import type { AppColors } from '../../modules/theme/ThemeContext';
import styles from './inbox.styles';
import { EmptyState, InlineErrorCard, StateView } from './ShareInboxManage';
import {
  CalendarShareRow,
  ScheduleShareRow,
} from './ShareInboxRows';

const tabContentEntry = FadeIn.duration(140).reduceMotion(ReduceMotion.System);

type ShareInboxLibraryViewProps = {
  footer?: React.ReactNode;
  colors: AppColors;
  accent: string;
  topInset: number;
  bottomInset: number;
  hasModal: boolean;
  refreshing: boolean;
  pullRefreshing: boolean;
  unseenCounts: { schedule: number; calendar: number };
  selectedTab: ShareLibraryTab;
  selectedFilter: ShareLibraryFilter;
  activeFilterCount: number;
  tabTotal: number;
  groupColor: string;
  loading: boolean;
  error: string | null;
  hasData: boolean;
  visibleItems: ShareLibraryItem[];
  invitationRowKey?: string;
  reduceMotion: boolean;
  scheduleGroups: Array<{ label: string; items: ShareLibraryItem[] }>;
  safetyPendingKey: string | null;
  searchInputRef: RefObject<TextInput | null>;
  calendarManagerButtonRef?: RefObject<View | null>;
  safetyButtonRef?: RefObject<View | null>;
  onGoBack: () => void;
  onOpenSafetyManagement: () => void;
  onOpenCalendarManager: () => void;
  onRefresh: () => void;
  onPullRefresh: () => void;
  onSelectTab: (tab: ShareLibraryTab) => void;
  onUpdateQuery: (query: string) => void;
  onOpenFilters: () => void;
  onClearFilters: () => void;
  onOpenItem: (item: ShareLibraryItem) => void;
  onResourceRowRef?: (key: string, node: View | null) => void;
  onManageItem: (item: ShareLibraryItem) => void;
  onSafetyItem: (item: ShareLibraryItem) => void;
};

/**
 * 공유함의 헤더, 탭, 검색 도구와 공유 목록을 렌더링합니다.
 * 데이터 조회·변경 로직은 상위 화면에 남기고 표시와 사용자 이벤트 전달만 담당합니다.
 */
export default function ShareInboxLibraryView({
  footer,
  colors,
  accent,
  topInset,
  bottomInset,
  hasModal,
  refreshing,
  pullRefreshing,
  unseenCounts,
  selectedTab,
  selectedFilter,
  activeFilterCount,
  tabTotal,
  groupColor,
  loading,
  error,
  hasData,
  visibleItems,
  invitationRowKey,
  reduceMotion,
  scheduleGroups,
  safetyPendingKey,
  searchInputRef,
  safetyButtonRef,
  calendarManagerButtonRef,
  onGoBack,
  onOpenSafetyManagement,
  onOpenCalendarManager,
  onRefresh,
  onPullRefresh,
  onSelectTab,
  onUpdateQuery,
  onOpenFilters,
  onClearFilters,
  onOpenItem,
  onResourceRowRef,
  onManageItem,
  onSafetyItem,
}: ShareInboxLibraryViewProps) {
  const largeText = useWindowDimensions().fontScale > 1.35;
  const pinnedError = !largeText && hasData ? error : null;
  const filterButton = useRef<View>(null);
  const searchButton = useRef<View>(null);
  const [searchTab, setSearchTab] = React.useState<ShareLibraryTab | null>(null);
  const recoveryFocus = useRef<'search' | 'filters' | null>(null);
  const [recoveryCount, setRecoveryCount] = React.useState(0);
  useEffect(() => {
    const target = recoveryFocus.current;
    if (!target) return;
    const frame = requestAnimationFrame(() => {
      recoveryFocus.current = null;
      if (target === 'search') searchInputRef.current?.focus();
      else if (filterButton.current) AccessibilityInfo.sendAccessibilityEvent?.(filterButton.current, 'focus');
    });
    return () => cancelAnimationFrame(frame);
  }, [recoveryCount, searchInputRef]);
  const recover = (target: 'search' | 'filters', action: () => void) => {
    recoveryFocus.current = target;
    action();
    setRecoveryCount(count => count + 1);
  };
  const hasQuery = Boolean(selectedFilter.query.trim());
  const hasResettableFilters = selectedFilter.relation !== 'all'
    || (selectedTab === 'schedule' && selectedFilter.status !== 'all');
  const tabScrollOffsets = useRef<Record<ShareLibraryTab, number>>({ schedule: 0, calendar: 0 });
  const list = useRef<ScrollView>(null);
  const previousTabFilters = useRef<Partial<Record<ShareLibraryTab, ShareLibraryFilter>>>({});
  useLayoutEffect(() => {
    const { relation, status, sort } = selectedFilter;
    const previous = previousTabFilters.current[selectedTab];
    previousTabFilters.current[selectedTab] = selectedFilter;
    if (!previous || (
      previous.relation === relation && previous.status === status && previous.sort === sort
    )) return;

    tabScrollOffsets.current[selectedTab] = 0;
    list.current?.scrollTo({ y: 0, animated: false });
  }, [selectedFilter, selectedTab]);
  const listContent = useRef<View>(null);
  const invitationRow = useRef<View | null>(null);
  const revealedInvitation = useRef<string | undefined>(undefined);
  const invitationHighlight = useSharedValue(0);
  const invitationHighlightStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(invitationHighlight.value, [0, 1], ['transparent', `${accent}1F`]),
  }));
  useEffect(() => {
    if (!invitationRowKey || revealedInvitation.current === invitationRowKey) return;
    let cancelled = false;
    let focusFrame: number | undefined;
    const frame = requestAnimationFrame(() => {
      const row = invitationRow.current;
      const content = listContent.current;
      if (!row || !content) return;
      const reveal = (y?: number) => {
        if (cancelled) return;
        revealedInvitation.current = invitationRowKey;
        if (y !== undefined) list.current?.scrollTo({ y: Math.max(0, y - 12), animated: false });
        focusFrame = requestAnimationFrame(() => AccessibilityInfo.sendAccessibilityEvent?.(row, 'focus'));
        if (!reduceMotion) {
          invitationHighlight.value = 1;
          invitationHighlight.value = withTiming(0, { duration: 300, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System });
        }
      };
      row.measureLayout(content, (_x, y) => reveal(y), () => reveal());
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      if (focusFrame !== undefined) cancelAnimationFrame(focusFrame);
    };
  }, [invitationHighlight, invitationRowKey, reduceMotion]);
  const firstTab = useRef(selectedTab);
  const hasSwitchedTab = useRef(false);
  const initialTabOffset = useMemo(() => {
    return { x: 0, y: tabScrollOffsets.current[selectedTab] };
  }, [selectedTab]);
  if (selectedTab !== firstTab.current) hasSwitchedTab.current = true;

  const searchLabel = selectedTab === 'schedule' ? '일정 또는 공유자 검색' : '캘린더 또는 소유자 검색';
  const searchPlaceholder = largeText ? `${selectedTab === 'schedule' ? '일정' : '캘린더'} 검색` : searchLabel;
  const updateSearchQuery = (query: string) => {
    if (tabScrollOffsets.current[selectedTab] > 0) {
      tabScrollOffsets.current[selectedTab] = 0;
      list.current?.scrollTo({ y: 0, animated: false });
    }
    onUpdateQuery(query);
  };

  const showSearch = tabTotal > 0 || selectedFilter.query.length > 0 || activeFilterCount > 0;
  const emptyTab = hasData && !showSearch;
  const searchOpen = showSearch && (searchTab === selectedTab || selectedFilter.query.length > 0);
  const closeSearch = () => {
    searchInputRef.current?.blur();
    setSearchTab(null);
    updateSearchQuery('');
    requestAnimationFrame(() => {
      if (searchButton.current) AccessibilityInfo.sendAccessibilityEvent?.(searchButton.current, 'focus');
    });
  };
  const tools = showSearch && (
    <View style={styles.headerActions}>
      {!searchOpen && (
        <Pressable
          ref={searchButton}
          accessibilityRole="button"
          accessibilityLabel={selectedTab === 'schedule' ? '공유 일정 검색' : '공유 캘린더 검색'}
          onPress={() => setSearchTab(selectedTab)}
          style={({ pressed }) => [styles.headerButton, { opacity: pressed ? 0.62 : 1 }]}
        >
          <Ionicons name="search-outline" size={21} color={colors.textPrimary} />
        </Pressable>
      )}
      <Pressable
        ref={filterButton}
        accessibilityRole="button"
        accessibilityLabel={'공유 목록 필터' + (activeFilterCount > 0 ? ', ' + activeFilterCount + '개 적용됨' : '')}
        onPress={onOpenFilters}
        style={({ pressed }) => [styles.headerButton, { opacity: pressed ? 0.62 : 1 }]}
      >
        <Ionicons name="options-outline" size={22} color={activeFilterCount > 0 ? accent : colors.textPrimary} />
        {activeFilterCount > 0 && (
          <View style={[styles.filterCount, { backgroundColor: accent, borderColor: colors.background }]}>
            <Text maxFontSizeMultiplier={1} style={[styles.filterCountText, { color: colors.background }]}>
              {activeFilterCount}
            </Text>
          </View>
        )}
      </Pressable>
    </View>
  );
  const tabBar = (
    <InboxTabs tools={tools}>
      {(['schedule', 'calendar'] as const).map(tab => {
        const label = tab === 'schedule' ? '일정' : '캘린더';
        const count = unseenCounts[tab];
        return (
          <InboxTab
            key={tab}
            label={label}
            count={count}
            accessibilityLabel={label + (count > 0 ? ', 미확인 ' + count + '개' : '')}
            selected={selectedTab === tab}
            onPress={() => {
              if (selectedTab === tab) return;
              searchInputRef.current?.blur();
              setSearchTab(null);
              onSelectTab(tab);
            }}
          />
        );
      })}
    </InboxTabs>
  );
  const searchTools = searchOpen && (
    <View style={styles.searchTools}>
      <View style={[styles.searchField, { backgroundColor: colors.surface2 }]}>
        <Ionicons name="search-outline" size={19} color={colors.textSecondary} />
        <TextInput
          ref={searchInputRef}
          autoFocus={searchTab === selectedTab}
          value={selectedFilter.query}
          onChangeText={query => {
            setSearchTab(selectedTab);
            updateSearchQuery(query);
          }}
          accessibilityLabel={searchLabel}
          maxFontSizeMultiplier={1.65}
          placeholder={searchPlaceholder}
          placeholderTextColor={colors.textSecondary}
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={[styles.searchInput, { color: colors.textPrimary }]}
        />
      </View>
      <Pressable
        accessibilityRole="button" accessibilityLabel="검색 닫기" onPress={closeSearch}
        style={({ pressed }) => [styles.cancelSearch, { opacity: pressed ? 0.62 : 1 }]}
      >
        <Text maxFontSizeMultiplier={1.65} style={[styles.cancelText, { color: accent }]}>취소</Text>
      </Pressable>
    </View>
  );

  return (
    <View
      style={[styles.screen, { paddingTop: topInset }]}
      accessibilityElementsHidden={hasModal}
      importantForAccessibility={hasModal ? 'no-hide-descendants' : 'auto'}
    >
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="뒤로 가기"
          onPress={onGoBack}
          style={({ pressed }) => [
            styles.headerButton,
            { opacity: pressed ? 0.62 : 1 },
          ]}
        >
          <Ionicons
            name="chevron-back-outline"
            size={22}
            color={colors.textPrimary}
          />
        </Pressable>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.65} style={[styles.headerTitle, { color: colors.textPrimary }]}>
          공유함
        </Text>
        <View style={styles.headerActions}>
          <Pressable
            ref={safetyButtonRef}
            accessibilityRole="button"
            accessibilityLabel="공유 안전 관리"
            onPress={onOpenSafetyManagement}
            style={({ pressed }) => [
              styles.headerButton,
              { opacity: pressed ? 0.62 : 1 },
            ]}
          >
            <Ionicons name="shield-checkmark-outline" size={22} color={colors.textPrimary} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="공유함 새로고침"
            accessibilityState={{ disabled: refreshing, busy: refreshing }}
            disabled={refreshing} onPress={onRefresh}
            style={({ pressed }) => [styles.headerButton, { opacity: refreshing || pressed ? 0.55 : 1 }]}>
            <Ionicons name="refresh-outline" size={21} color={colors.textPrimary} />
          </Pressable>
        </View>
      </View>

      {tabBar}
      {searchTools}

      <ScrollView
        ref={list}
        innerViewRef={listContent as RefObject<View>}
        testID="share-inbox-results"
        key={selectedTab}
        contentOffset={initialTabOffset}
        onScroll={({ nativeEvent }) => {
          tabScrollOffsets.current[selectedTab] = Math.max(0, nativeEvent.contentOffset.y);
        }}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={largeText ? refreshing : pullRefreshing}
            onRefresh={onPullRefresh}
            tintColor={accent}
          />
        }
        contentContainerStyle={[
          styles.content,
          emptyTab && styles.fillEmpty,
          { paddingBottom: Math.max(bottomInset, 18) + (pinnedError ? 68 : 24) },
        ]}
      >
        {selectedTab === 'calendar' && (
          <View style={[styles.listToolbar, largeText && styles.listToolbarLarge]}>
            {hasData && tabTotal > 0 && (
              <Text maxFontSizeMultiplier={1.8} style={[styles.groupTitle, { color: colors.textSecondary }]}>
                {hasQuery || hasResettableFilters ? `결과 ${visibleItems.length}개` : `전체 ${tabTotal}개`}
              </Text>
            )}
            <Pressable
              accessibilityRole="button"
              ref={calendarManagerButtonRef}
              accessibilityLabel="공유 캘린더 만들기 및 관리"
              onPress={onOpenCalendarManager}
              style={({ pressed }) => [
                styles.calendarManageAction,
                { marginLeft: 'auto' },
                { opacity: pressed ? 0.62 : 1 },
              ]}
            >
              <Text
                maxFontSizeMultiplier={1.8}
                style={[styles.calendarManageActionText, { color: accent }]}
              >
                캘린더 관리
              </Text>
            </Pressable>
          </View>
        )}

        <Animated.View
          key={recoveryCount}
          style={emptyTab && styles.fillEmpty}
          entering={hasSwitchedTab.current || recoveryCount > 0 ? tabContentEntry : undefined}
        >
          {largeText && error && hasData && !refreshing ? (
            <InlineErrorCard colors={colors} text={error} onRetry={onRefresh} />
          ) : null}

          {loading || (refreshing && !hasData) ? (
            <StateView
              colors={colors}
              text="불러오는 중이에요"
              loading
            />
          ) : error && !hasData ? (
            <StateView colors={colors} text={error} onRetry={onRefresh} />
          ) : visibleItems.length === 0 ? (
            <EmptyState
              colors={colors}
              accent={accent}
              tab={selectedTab}
              standardText={!largeText}
              onClearSearch={hasQuery ? () => recover('search', () => {
                setSearchTab(selectedTab);
                updateSearchQuery('');
              }) : undefined}
              onClearFilters={hasResettableFilters ? () => recover('filters', onClearFilters) : undefined}
            />
          ) : selectedTab === 'schedule' ? (
            <View style={styles.groupStack}>
              {scheduleGroups.map(group => (
                <View key={group.label} style={styles.listGroup}>
                  <Text
                    accessibilityRole="header"
                    style={[styles.groupTitle, { color: colors.textSecondary }]}
                  >
                    {group.label}
                  </Text>
                  <View style={[styles.rowGroup, { backgroundColor: groupColor }]}>
                    {group.items.map((item, index) => (
                      <ScheduleShareRow
                        divider={index > 0}
                        key={item.key}
                        item={item}
                        colors={colors}
                        accent={accent}
                        arrivalStyle={item.key === invitationRowKey && invitationHighlightStyle}
                        onOpen={() => onOpenItem(item)}
                        openButtonRef={node => {
                          onResourceRowRef?.(item.key, node);
                          if (item.key === invitationRowKey) invitationRow.current = node;
                        }}
                        onManage={() => onManageItem(item)}
                        onSafety={() => onSafetyItem(item)}
                        safetyPending={safetyPendingKey === item.key}
                      />
                    ))}
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <View style={[styles.rowGroup, { backgroundColor: groupColor }]}>
              {visibleItems.map((item, index) => (
                <CalendarShareRow
                  divider={index > 0}
                  key={item.key}
                  item={item}
                  colors={colors}
                  accent={accent}
                  onOpen={() => onOpenItem(item)}
                  openButtonRef={onResourceRowRef ? node => onResourceRowRef(item.key, node) : undefined}
                  onManage={() => onManageItem(item)}
                  onSafety={() => onSafetyItem(item)}
                  safetyPending={safetyPendingKey === item.key}
                />
              ))}
            </View>
          )}
        </Animated.View>
        {footer}
      </ScrollView>
      {pinnedError ? (
        <View pointerEvents="box-none" style={[styles.pinnedErrorPosition, { bottom: Math.max(bottomInset, 18) }]}>
          <InlineErrorCard
            colors={colors}
            text={refreshing ? '새로고침 중' : pinnedError}
            onRetry={onRefresh}
            pinned
            refreshing={refreshing}
          />
        </View>
      ) : null}
    </View>
  );
}
