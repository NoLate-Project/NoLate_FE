import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import styles from './inbox.styles';

import {
  ShareInboxButton,
  ShareInboxDecoration,
} from '../../modules/share/ShareInboxAccessibility';
import { type ShareLibraryItem } from '../../modules/share/shareInboxPresentation';
import { type AppColors } from '../../modules/theme/ThemeContext';

import {
  contentModeLabel,
  DEPARTURE_GREEN,
  formatScheduleDate,
  formatScheduleTimeRange,
  formatShortDate,
  ownerLabel,
  calendarAccessLabel,
  ROUTE_AMBER,
  scheduleLocationLabel,
  shareItemColor,
  toDate,
} from './shareInboxModel';

/** 공유 일정의 권한, 소유자, 시간·장소 정보를 한 행으로 표시합니다. */
export function ScheduleShareRow({
  item,
  divider,
  colors,
  accent,
  arrivalStyle,
  onOpen,
  openButtonRef,
  onManage,
  onSafety,
  safetyPending,
}: {
  item: ShareLibraryItem;
  divider?: boolean;
  colors: AppColors;
  accent: string;
  arrivalStyle?: StyleProp<ViewStyle>;
  onOpen: () => void;
  openButtonRef?: React.Ref<View>;
  onManage: () => void;
  onSafety: () => void;
  safetyPending: boolean;
}) {
  const { width, fontScale } = useWindowDimensions();
  const largeText = fontScale > 1.35;
  const day = width >= 355 && fontScale <= 1.15 ? toDate(item.schedule?.startAt) : null;
  const timeRange = formatScheduleTimeRange(item.schedule);
  const itemColor = shareItemColor(item, accent);
  const location = scheduleLocationLabel(item.schedule);
  const dateTime = formatScheduleDate(item.schedule) + ' · ' + timeRange;
  const scheduleMeta = [dateTime, location].filter(Boolean).join(' · ');
  const relationMeta =
    item.relation === 'owned'
      ? item.shareCount > 0
        ? `내가 공유 · ${item.shareCount}명`
        : item.activeInvitations.length ? `초대 링크 ${item.activeInvitations.length}개` : '내 일정'
      : item.ownerName || item.ownerEmail ? `${ownerLabel(item)}에게 받음` : '받은 일정';
  const departureColor =
    item.departedCount && item.departedCount > 0
      ? DEPARTURE_GREEN
      : colors.textSecondary;
  const cardStatus = item.isPending
    ? {
        icon: 'hourglass-outline' as const,
        label: '수락 대기',
        color: colors.textSecondary,
      }
    : item.routeState === 'needed'
    ? {
        icon: 'navigate-outline' as const,
        label: '경로 설정 필요',
        color: ROUTE_AMBER,
      }
    : item.relation === 'owned' && item.departureSummary
    ? {
        icon: 'walk-outline' as const,
        label: item.departureSummary,
        color: departureColor,
      }
    : item.routeState === 'ready'
    ? {
        icon: 'navigate-circle-outline' as const,
        label: '경로 설정됨',
        color: accent,
      }
    : null;
  return (
    <Animated.View style={[styles.shareListRow, divider && [styles.rowDivider, { borderTopColor: colors.border }], arrivalStyle]}>
      <ShareInboxButton
        ref={openButtonRef}
        testID={`share-inbox-schedule-${item.resourceId}`}
        accessibilityLabel={`${item.title}, ${scheduleMeta}, ${relationMeta}${item.isUnseen ? ', 새 공유' : ''}${
          cardStatus ? `, ${cardStatus.label}` : ''
        }, 열기`}
        onPress={onOpen}
        style={({ pressed }) => [
          styles.shareListOpenButton,
          { opacity: pressed ? 0.62 : 1 },
        ]}
      >
        <View style={styles.shareListDetails}>
          {day && (
            <ShareInboxDecoration style={styles.dateColumn}>
              <Text style={[styles.dateMonth, { color: colors.textSecondary }]}>{day.getMonth() + 1}월</Text>
              <Text style={[styles.dateNumber, { color: colors.textPrimary }]}>{day.getDate()}</Text>
              <Text style={[styles.weekday, { color: colors.textSecondary }]}>{'일월화수목금토'[day.getDay()]}요일</Text>
            </ShareInboxDecoration>
          )}
          <ShareInboxDecoration style={[styles.shareListRail, { backgroundColor: itemColor }]} />
          <View style={styles.shareCardCopy}>
            <View style={styles.titleLine}>
              <Text
                style={[styles.shareCardTitle, { color: colors.textPrimary }]}
                numberOfLines={largeText ? undefined : 2}
                maxFontSizeMultiplier={2}
                lineBreakStrategyIOS="hangul-word"
              >
                {item.title}
              </Text>
              {item.isUnseen ? (
                <View style={[styles.unreadDot, { backgroundColor: accent }]} />
              ) : null}
            </View>
            <Text
              style={[styles.scheduleTimeRange, { color: colors.textPrimary }]}
              maxFontSizeMultiplier={2}
              lineBreakStrategyIOS="hangul-word"
            >
              {day ? timeRange : dateTime}
            </Text>
            {location || cardStatus ? (
              <View style={[styles.scheduleCardBottomLine, largeText && styles.cardStacked]}>
                {location ? (
                  <View style={[styles.scheduleCardLocation, largeText && styles.stackedCardLine]}>
                    <Ionicons
                      accessible={false}
                      name="location-outline"
                      size={16}
                      color={colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.scheduleCardLocationText,
                        { color: colors.textSecondary },
                      ]}
                      numberOfLines={largeText ? undefined : 1}
                      maxFontSizeMultiplier={2}
                      lineBreakStrategyIOS="hangul-word"
                    >
                      {location}
                    </Text>
                  </View>
                ) : null}
                {cardStatus ? (
                  <View style={styles.scheduleCardStatus}>
                    <Ionicons
                      accessible={false}
                      name={cardStatus.icon}
                      size={15}
                      color={cardStatus.color}
                    />
                    <Text
                      style={[
                        styles.scheduleCardStatusText,
                        { color: cardStatus.color },
                      ]}
                      numberOfLines={largeText ? undefined : 1}
                      maxFontSizeMultiplier={2}
                      lineBreakStrategyIOS="hangul-word"
                    >
                      {cardStatus.label}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
            <Text
              style={[styles.shareListRelation, { color: colors.textSecondary }]}
              numberOfLines={largeText ? undefined : 1}
              maxFontSizeMultiplier={2}
              lineBreakStrategyIOS="hangul-word"
            >
              {relationMeta}
            </Text>
          </View>
        </View>
      </ShareInboxButton>

      <View style={styles.shareCardAction}>
        {item.relation === 'owned' ? (
          <ShareInboxButton
            accessibilityLabel={`${item.title} 공유 관리`}
            onPress={onManage}
            style={({ pressed }) => [
              styles.moreButton,
              { opacity: pressed ? 0.52 : 1 },
            ]}
          >
            <ShareInboxDecoration>
              <Ionicons
                name="ellipsis-horizontal-outline"
                size={20}
                color={colors.textSecondary}
              />
            </ShareInboxDecoration>
          </ShareInboxButton>
        ) : item.isPending ? (
          <ShareInboxDecoration>
            <Ionicons
              name="chevron-forward-outline"
              size={18}
              color={colors.textDisabled}
            />
          </ShareInboxDecoration>
        ) : (
          <ShareInboxButton
            accessibilityLabel={`${item.title} 신고 또는 사용자 차단`}
            accessibilityState={{
              busy: safetyPending,
              disabled: safetyPending,
            }}
            disabled={safetyPending}
            onPress={onSafety}
            style={({ pressed }) => [
              styles.moreButton,
              { opacity: safetyPending ? 0.42 : pressed ? 0.52 : 1 },
            ]}
          >
            <ShareInboxDecoration>
              <Ionicons
                name="ellipsis-horizontal-outline"
                size={20}
                color={colors.textSecondary}
              />
            </ShareInboxDecoration>
          </ShareInboxButton>
        )}
      </View>
    </Animated.View>
  );
}

/** 공유 캘린더의 멤버 관계와 공유 범위를 한 행으로 표시합니다. */
export function CalendarShareRow({
  item,
  divider,
  colors,
  accent,
  onOpen,
  openButtonRef,
  onManage,
  onSafety,
  safetyPending,
}: {
  item: ShareLibraryItem;
  divider?: boolean;
  colors: AppColors;
  accent: string;
  onOpen: () => void;
  openButtonRef?: React.Ref<View>;
  onManage: () => void;
  onSafety: () => void;
  safetyPending: boolean;
}) {
  const largeText = useWindowDimensions().fontScale > 1.35;
  const itemColor = item.color || accent;
  const ownedMemberCount =
    item.shareCount > 0
      ? item.shareCount
      : Math.max(0, (item.memberCount ?? 1) - 1);
  const relationMeta = item.relation === 'owned'
    ? ownedMemberCount > 0
      ? `내 캘린더 · ${ownedMemberCount}명과 공유 중`
      : item.activeInvitations.length ? `내 캘린더 · 초대 링크 ${item.activeInvitations.length}개` : '내 캘린더'
    : calendarAccessLabel(item);
  const next = item.nextSchedule;
  const nextTime = next ? [formatShortDate(next.startAt), formatScheduleTimeRange(next)].filter(Boolean).join(' ') : '';
  const nextMeta = next ? [next.title, nextTime].filter(Boolean).join(' · ') : null;
  const calendarMode = contentModeLabel(item.contentMode);
  const owner = item.relation === 'received' && (item.ownerName || item.ownerEmail)
    ? `${ownerLabel(item)}에게 받음` : undefined;

  return (
    <View style={[styles.shareListRow, divider && [styles.rowDivider, { borderTopColor: colors.border }]]}>
      <ShareInboxButton
        ref={openButtonRef}
        testID={`share-inbox-calendar-${item.resourceId}`}
        accessibilityLabel={[item.title, relationMeta, calendarMode, owner, nextMeta, item.isUnseen && '새 공유', '열기'].filter(Boolean).join(', ')}
        onPress={onOpen}
        style={({ pressed }) => [
          styles.shareListOpenButton,
          styles.calendarShareOpenButton,
          { opacity: pressed ? 0.62 : 1 },
        ]}
      >
        <View style={styles.shareListDetails}>
          <ShareInboxDecoration style={[styles.calendarIcon, {
            backgroundColor: /^#[a-f\d]{6}$/i.test(itemColor) ? itemColor + '1A' : colors.surface2,
          }]}>
            <Ionicons name="calendar-outline" size={22} color={colors.textPrimary} />
            <View style={[styles.calendarDot, { backgroundColor: itemColor }]} />
          </ShareInboxDecoration>
          <View style={styles.shareCardCopy}>
            <View style={styles.titleLine}>
              <Text
                style={[styles.shareCardTitle, { color: colors.textPrimary }]}
                numberOfLines={largeText ? undefined : 2}
                maxFontSizeMultiplier={2}
                lineBreakStrategyIOS="hangul-word"
              >
                {item.title}
              </Text>
              {item.isUnseen ? (
                <View style={[styles.unreadDot, { backgroundColor: accent }]} />
              ) : null}
            </View>
            <Text
              style={[styles.shareListRelation, { color: colors.textSecondary }]}
              maxFontSizeMultiplier={2}
              lineBreakStrategyIOS="hangul-word"
            >
              {relationMeta} · {calendarMode}
            </Text>
            {owner && (
              <Text numberOfLines={largeText ? undefined : 1} maxFontSizeMultiplier={2}
                style={[styles.shareListRelation, { color: colors.textSecondary }]}>
                {owner}
              </Text>
            )}
            {next ? (
              <View style={styles.cardDetailLine}>
                <Ionicons accessible={false} name="time-outline" size={16} color={colors.textSecondary} />
                <View style={styles.shareCardCopy}>
                  <Text
                    style={[styles.nextTitle, { color: colors.textPrimary }]}
                    numberOfLines={largeText ? undefined : 2}
                    maxFontSizeMultiplier={2}
                    lineBreakStrategyIOS="hangul-word"
                  >
                    {next.title}
                  </Text>
                  <Text style={[styles.cardDetailText, { color: colors.textSecondary }]} maxFontSizeMultiplier={2}>
                    {nextTime}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </ShareInboxButton>

      <View style={styles.shareCardAction}>
        {item.relation === 'owned' ? (
          <ShareInboxButton
            accessibilityLabel={`${item.title} 공유 관리`}
            onPress={onManage}
            style={({ pressed }) => [
              styles.moreButton,
              { opacity: pressed ? 0.52 : 1 },
            ]}
          >
            <ShareInboxDecoration>
              <Ionicons
                name="ellipsis-horizontal-outline"
                size={20}
                color={colors.textSecondary}
              />
            </ShareInboxDecoration>
          </ShareInboxButton>
        ) : item.isPending ? (
          <ShareInboxDecoration>
            <Ionicons
              name="chevron-forward-outline"
              size={18}
              color={colors.textDisabled}
            />
          </ShareInboxDecoration>
        ) : (
          <ShareInboxButton
            accessibilityLabel={`${item.title} 신고 또는 사용자 차단`}
            accessibilityState={{
              busy: safetyPending,
              disabled: safetyPending,
            }}
            disabled={safetyPending}
            onPress={onSafety}
            style={({ pressed }) => [
              styles.moreButton,
              { opacity: safetyPending ? 0.42 : pressed ? 0.52 : 1 },
            ]}
          >
            <ShareInboxDecoration>
              <Ionicons
                name="ellipsis-horizontal-outline"
                size={20}
                color={colors.textSecondary}
              />
            </ShareInboxDecoration>
          </ShareInboxButton>
        )}
      </View>
    </View>
  );
}
