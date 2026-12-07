import { createContext } from 'react';
import type { LayoutChangeEvent } from 'react-native';

/** The root uses the calendar's native layout to time the cold-start reveal. */
export const StartupCalendarReadyContext = createContext<((event: LayoutChangeEvent) => void) | null>(null);
