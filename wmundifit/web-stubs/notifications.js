const f = async () => ({ granted: false });
module.exports = { setNotificationHandler() {}, getPermissionsAsync: f, requestPermissionsAsync: f, cancelAllScheduledNotificationsAsync: f,
  scheduleNotificationAsync: f, setNotificationChannelAsync: f, AndroidImportance: { DEFAULT: 3 }, SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' } };
