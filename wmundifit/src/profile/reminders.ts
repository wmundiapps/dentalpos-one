import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export interface ReminderSettings { inactivityDays: number; dailyEnabled: boolean; dailyHour: number; enabled: boolean }
export const DEFAULT_REMINDERS: ReminderSettings = { inactivityDays: 3, dailyEnabled: true, dailyHour: 18, enabled: true };

/** Datas de lembrete por ausência: N dias, 2N e 4N depois da última abertura. */
export function inactivityDates(from: Date, days: number): Date[] {
  return [1, 2, 4].map((k) => new Date(from.getTime() + k * days * 86400000));
}
export const inactivityMessages = [
  'Sentimos sua falta! Que tal 10 minutos de movimento hoje?',
  'Seu corpo agradece: abra o WMundi Fit e faça um treino leve.',
  'Faz alguns dias que você não aparece. Retome com calma, no seu ritmo.',
];

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function ensureNotificationPermission(): Promise<boolean> {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const r = await Notifications.requestPermissionsAsync();
  return r.granted;
}

/** Chamado a cada abertura do app: reprograma os avisos de ausência. */
export async function rescheduleReminders(s: ReminderSettings) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!s.enabled) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('lembretes', { name: 'Lembretes', importance: Notifications.AndroidImportance.DEFAULT });
  const dates = inactivityDates(new Date(), s.inactivityDays);
  for (let i = 0; i < dates.length; i++) {
    await Notifications.scheduleNotificationAsync({
      content: { title: 'WMundi Fit', body: inactivityMessages[i] },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: dates[i] },
    });
  }
  if (s.dailyEnabled) {
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Hora de se mexer', body: 'Seu treino de hoje está esperando. Vá no seu ritmo.' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: s.dailyHour, minute: 0 },
    });
  }
}
