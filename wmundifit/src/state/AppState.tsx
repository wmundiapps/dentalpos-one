import React, { createContext, ReactNode, useContext, useEffect, useState, useCallback } from 'react';
import { getKv, setKv } from '../db';
import { HealthForm, EMPTY_FORM, ageFromBirth } from '../profile/health';
import { DEFAULT_REMINDERS, ReminderSettings, rescheduleReminders } from '../profile/reminders';
import { DEFAULT_CALIBRATION, Spo2Calibration } from '../vitals/spo2';
import { setThemeMode, ThemeMode } from '../ui/theme';

interface AppData {
  ready: boolean; onboarded: boolean; name: string; form: HealthForm; age: number;
  reminders: ReminderSettings; calibration: Spo2Calibration; theme: ThemeMode;
}
interface Ctx extends AppData {
  update: (patch: Partial<AppData>) => Promise<void>;
}
const initial: AppData = { ready: false, onboarded: false, name: '', form: EMPTY_FORM, age: 0, reminders: DEFAULT_REMINDERS, calibration: DEFAULT_CALIBRATION, theme: 'auto' };
const C = createContext<Ctx>({ ...initial, update: async () => {} });
export const useApp = () => useContext(C);

export function AppProvider({ children }: { children: ReactNode }) {
  const [d, setD] = useState<AppData>(initial);
  useEffect(() => {
    (async () => {
      const [onboarded, name, form, reminders, calibration, theme] = await Promise.all([
        getKv('onboarded', false), getKv('name', ''), getKv('form', EMPTY_FORM), getKv('reminders', DEFAULT_REMINDERS),
        getKv('calibration', DEFAULT_CALIBRATION), getKv<ThemeMode>('theme', 'auto'),
      ]);
      setThemeMode(theme);
      setD({ ready: true, onboarded, name, form, age: ageFromBirth(form.birthDate) || 0, reminders, calibration, theme });
      rescheduleReminders(reminders).catch(() => {});
    })();
  }, []);
  const update = useCallback(async (patch: Partial<AppData>) => {
    for (const [k, v] of Object.entries(patch)) if (k !== 'ready' && k !== 'age') await setKv(k, v);
    if (patch.theme) setThemeMode(patch.theme);
    setD((p) => {
      const n = { ...p, ...patch };
      if (patch.form) n.age = ageFromBirth(patch.form.birthDate) || 0;
      if (patch.reminders) rescheduleReminders(patch.reminders).catch(() => {});
      return n;
    });
  }, []);
  return <C.Provider value={{ ...d, update }}>{children}</C.Provider>;
}
