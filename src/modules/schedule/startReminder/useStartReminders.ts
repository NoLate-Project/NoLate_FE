import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { subscribeScheduleMutation } from '../scheduleMutationEvents';
import { refreshStartReminders } from './runtime';

const refresh = () => { refreshStartReminders().catch(() => undefined); };

/** Calendar focus is separate from visible-month data and never blocks calendar rendering. */
export function useCalendarStartReminders() {
    useFocusEffect(useCallback(() => { refresh(); }, []));
}

export function useStartReminderLifecycle() {
    const { isAuthenticated } = useAuth();
    useEffect(() => {
        if (!isAuthenticated) return;
        refresh();
        const app = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
        const mutations = subscribeScheduleMutation(refresh);
        return () => { app.remove(); mutations(); };
    }, [isAuthenticated]);
}
