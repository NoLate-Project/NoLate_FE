/** Local scheduling only: loading this module does not register push tokens or ask permissions. */
export function loadStartReminderNotifications() {
    return {
        ...require('expo-notifications/build/NotificationPermissions') as typeof import('expo-notifications/build/NotificationPermissions'),
        ...require('expo-notifications/build/NotificationPermissions.types') as typeof import('expo-notifications/build/NotificationPermissions.types'),
        ...require('expo-notifications/build/NotificationChannelManager.types') as typeof import('expo-notifications/build/NotificationChannelManager.types'),
        ...require('expo-notifications/build/Notifications.types') as typeof import('expo-notifications/build/Notifications.types'),
        getAllScheduledNotificationsAsync: (require('expo-notifications/build/getAllScheduledNotificationsAsync') as typeof import('expo-notifications/build/getAllScheduledNotificationsAsync')).default,
        cancelScheduledNotificationAsync: (require('expo-notifications/build/cancelScheduledNotificationAsync') as typeof import('expo-notifications/build/cancelScheduledNotificationAsync')).default,
        scheduleNotificationAsync: (require('expo-notifications/build/scheduleNotificationAsync') as typeof import('expo-notifications/build/scheduleNotificationAsync')).default,
        setNotificationChannelAsync: (require('expo-notifications/build/setNotificationChannelAsync') as typeof import('expo-notifications/build/setNotificationChannelAsync')).default,
        getNotificationChannelAsync: (require('expo-notifications/build/getNotificationChannelAsync') as typeof import('expo-notifications/build/getNotificationChannelAsync')).default,
    };
}
