import { actionFill } from '../../modules/theme/actions';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import styles from './inbox.styles';

import {
  type ShareLibraryFilter,
  type ShareLibraryRelation,
  type ShareLibrarySort,
  type ShareLibraryStatus,
  type ShareLibraryTab,
} from '../../modules/share/shareInboxPresentation';
import { type AppColors } from '../../modules/theme/ThemeContext';

import { DEFAULT_FILTER } from './shareInboxModel';

/** 현재 탭에 적용할 상태·관계·정렬 필터를 편집하는 하단 시트입니다. */
export function FilterSheet({
  visible,
  tab,
  filter,
  colors,
  accent,
  bottomInset,
  onClose,
  onApply,
}: {
  visible: boolean;
  tab: ShareLibraryTab;
  filter: ShareLibraryFilter;
  colors: AppColors;
  accent: string;
  bottomInset: number;
  onClose: () => void;
  onApply: (filter: ShareLibraryFilter) => void;
}) {
  const [draft, setDraft] = useState<ShareLibraryFilter>(filter);

  useEffect(() => {
    if (visible) setDraft(filter);
  }, [filter, visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.modalRoot} accessibilityViewIsModal>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="필터 닫기"
          onPress={onClose}
          style={styles.modalBackdrop}
        />
        <View
          style={[
            styles.filterSheet,
            {
              backgroundColor: colors.surface,
              paddingBottom: Math.max(bottomInset, 14) + 12,
            },
          ]}
        >
          <View
            style={[styles.sheetHandle, { backgroundColor: colors.border }]}
          />
          <View style={styles.sheetHeading}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.65} style={[styles.sheetTitle, { color: colors.textPrimary }]}>
              목록 필터
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                setDraft({
                  ...DEFAULT_FILTER,
                  query: filter.query,
                })
              }
              style={styles.resetButton}
            >
              <Text maxFontSizeMultiplier={1.65} style={[styles.resetButtonText, { color: accent }]}>
                초기화
              </Text>
            </Pressable>
          </View>

          <ScrollView style={styles.filterOptions} showsVerticalScrollIndicator={false}>
            <FilterGroup title="공유 관계" colors={colors}>
              <SegmentControl
                value={draft.relation}
                options={[
                  ['all', '전체'],
                  ['received', '받은 공유'],
                  ['owned', '내가 공유'],
                ]}
                colors={colors}
                accent={accent}
                onChange={relation =>
                  setDraft(current => ({
                    ...current,
                    relation: relation as ShareLibraryRelation,
                  }))
                }
              />
            </FilterGroup>

            {tab === 'schedule' ? (
              <FilterGroup title="일정 상태" colors={colors}>
                <SegmentControl
                  value={draft.status}
                  options={[
                    ['all', '전체'],
                    ['routeNeeded', '경로 설정 필요'],
                    ['departure', '출발 현황'],
                  ]}
                  colors={colors}
                  accent={accent}
                  onChange={status =>
                    setDraft(current => ({
                      ...current,
                      status: status as ShareLibraryStatus,
                    }))
                  }
                />
              </FilterGroup>
            ) : null}

            <FilterGroup title="정렬" colors={colors}>
              <SortOption
                selected={draft.sort === 'upcoming'}
                title={tab === 'schedule' ? '일정 시작순' : '다음 일정순'}
                colors={colors}
                accent={accent}
                onPress={() =>
                  setDraft(current => ({
                    ...current,
                    sort: 'upcoming',
                  }))
                }
              />
              <SortOption
                selected={draft.sort === 'recent'}
                title="최근 공유순"
                colors={colors}
                accent={accent}
                onPress={() =>
                  setDraft(current => ({
                    ...current,
                    sort: 'recent',
                  }))
                }
              />
            </FilterGroup>
          </ScrollView>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="적용"
            onPress={() =>
              onApply({
                ...draft,
                sort: draft.sort as ShareLibrarySort,
              })
            }
            style={({ pressed }) => [
              styles.applyButton,
              actionFill(pressed),
            ]}
          >
            <Ionicons accessible={false} name="checkmark-outline" size={19} color="#FFFFFF" />
            <Text maxFontSizeMultiplier={2} style={styles.applyButtonText}>적용</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

/** 연관된 필터 선택지를 제목과 함께 묶어 표시합니다. */
function FilterGroup({
  title,
  colors,
  children,
}: {
  title: string;
  colors: AppColors;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.filterGroup}>
      <Text style={[styles.filterGroupTitle, { color: colors.textPrimary }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** 하나의 값만 선택할 수 있는 필터 세그먼트 목록을 렌더링합니다. */
function SegmentControl({
  value,
  options,
  colors,
  accent,
  onChange,
}: {
  value: string;
  options: ReadonlyArray<readonly [string, string]>;
  colors: AppColors;
  accent: string;
  onChange: (value: string) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 365 || fontScale > 1.15;
  return (
    <View style={[styles.segmentControl, stacked && styles.stackedSegments, { backgroundColor: colors.surface2 }]}>
      {options.map(([optionValue, label]) => {
        const selected = optionValue === value;
        return (
          <Pressable
            key={optionValue}
            accessible
            accessibilityLabel={label}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(optionValue)}
            style={[
              styles.segmentOption,
              stacked && styles.stackedOption,
              selected && {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text
              maxFontSizeMultiplier={2}
              style={[
                styles.segmentOptionText,
                { color: selected ? accent : colors.textSecondary },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 정렬 기준과 선택 상태를 표시합니다. */
function SortOption({
  selected,
  title,
  colors,
  accent,
  onPress,
}: {
  selected: boolean;
  title: string;
  colors: AppColors;
  accent: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessible
      accessibilityLabel={title}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.sortOption, { borderBottomColor: colors.border }]}
    >
      <View style={styles.sortCopy}>
        <Text style={[styles.sortTitle, { color: colors.textPrimary }]}>
          {title}
        </Text>
      </View>
      <View
        style={[
          styles.radioCircle,
          {
            borderColor: selected ? accent : colors.border,
            backgroundColor: selected ? accent : undefined,
          },
          !selected && styles.transparentBackground,
        ]}
      >
        {selected ? (
          <Ionicons accessible={false} name="checkmark-outline" size={14} color={colors.background} />
        ) : null}
      </View>
    </Pressable>
  );
}
