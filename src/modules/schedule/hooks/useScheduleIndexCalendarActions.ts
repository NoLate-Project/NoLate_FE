import {
  useCallback,
  type Dispatch,
  type SetStateAction,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { buildRouteSetupEntryRoute } from '../routeSetupNavigation';
import { useImmediateNavigationTransition } from '../../performance/ImmediateNavigationTransition';

type UseScheduleIndexCalendarActionsParams = {
  closeToolbarMenu: (onClosed?: () => void) => void;
  firstDayStorageKey: string;
  setCalendarScopeSelectorVisible: Dispatch<SetStateAction<boolean>>;
  setFirstDay: Dispatch<SetStateAction<0 | 1>>;
};

/**
 * 캘린더 선택기에서 실행되는 설정·공유·경로 설정 이동 동작을 제공한다.
 */
export function useScheduleIndexCalendarActions({
  closeToolbarMenu,
  firstDayStorageKey,
  setCalendarScopeSelectorVisible,
  setFirstDay,
}: UseScheduleIndexCalendarActionsParams) {
  const router = useRouter();
  const { runWithTransitionShell } = useImmediateNavigationTransition();

  /** 프로필과 사용자 설정 화면으로 이동한다. */
  const openAccountSettings = useCallback(() => {
    runWithTransitionShell(
      {
        route: '/profile',
        title: '프로필',
        backAccessibilityLabel: '일정 목록으로 돌아가기',
      },
      () => router.push('/profile'),
    );
  }, [router, runWithTransitionShell]);

  /** 현재 툴바 메뉴가 닫힌 뒤 캘린더 범위 선택기를 표시한다. */
  const openCalendarScopeSelector = useCallback(() => {
    closeToolbarMenu(() => setCalendarScopeSelectorVisible(true));
  }, [closeToolbarMenu, setCalendarScopeSelectorVisible]);

  const openRouteSetupTarget = useCallback((id: string) => {
    router.push(buildRouteSetupEntryRoute(id));
  }, [router]);

  /** 주 시작 요일을 즉시 반영하고 다음 실행에도 유지되도록 로컬 저장소에 기록한다. */
  const handleFirstDayChange = useCallback(
    (nextFirstDay: 0 | 1) => {
      setFirstDay(nextFirstDay);
      AsyncStorage.setItem(firstDayStorageKey, String(nextFirstDay)).catch(
        () => undefined,
      );
    },
    [firstDayStorageKey, setFirstDay],
  );

  return {
    handleFirstDayChange,
    openAccountSettings,
    openCalendarScopeSelector,
    openRouteSetupTarget,
  };
}
