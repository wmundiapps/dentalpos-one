import React, { createContext, ReactNode, useContext, useEffect, useState, useCallback } from 'react';
import { getKv, setKv } from '../db';
import { HealthForm, EMPTY_FORM, ageFromBirth } from '../profile/health';
import { DEFAULT_REMINDERS, ReminderSettings, rescheduleReminders } from '../profile/reminders';
import { DEFAULT_CALIBRATION, Spo2Calibration } from '../vitals/spo2';
import { setThemeMode, setAccent, ThemeMode, AccentId } from '../ui/theme';

interface AppData {
  ready: boolean; onboarded: boolean; name: string; form: HealthForm; age: number;
  reminders: ReminderSettings; calibration: Spo2Calibration; theme: ThemeMode; accent: AccentId;
  figStyle: 'simples' | 'realista'; figSex: 'auto' | 'masculino' | 'feminino';
  workMode: 'repeticao' | 'tempo'; restPref: number; alternate: boolean; cycleStart: number; variant: number;
}
interface Ctx extends AppData {
  update: (patch: Partial<AppData>) => Promise<void>;
}
const initial: AppData = { ready: false, onboarded: false, name: '', form: EMPTY_FORM, age: 0, reminders: DEFAULT_REMINDERS, calibration: DEFAULT_CALIBRATION, theme: 'escuro', accent: 'verde', figStyle: 'realista', figSex: 'auto', workMode: 'repeticao', restPref: 0, alternate: false, cycleStart: 0, variant: 0 };
const C = createContext<Ctx>({ ...initial, update: async () => {} });
export const useApp = () => useContext(C);

export function AppProvider({ children }: { children: ReactNode }) {
  const [d, setD] = useState<AppData>(initial);
  useEffect(() => {
    (async () => {
      const [onboarded, name, form, reminders, calibration, theme, accent, figStyle, figSex, workMode, restPref, alternate, cycleStart, variant] = await Promise.all([
        getKv('onboarded', false), getKv('name', ''), getKv('form', EMPTY_FORM), getKv('reminders', DEFAULT_REMINDERS),
        getKv('calibration', DEFAULT_CALIBRATION), getKv<ThemeMode>('theme', 'escuro'), getKv<AccentId>('accent', 'verde'),
        getKv<AppData['figStyle']>('figStyle', 'realista'), getKv<AppData['figSex']>('figSex', 'auto'),
        getKv<AppData['workMode']>('workMode', 'repeticao'), getKv('restPref', 0), getKv('alternate', false), getKv('cycleStart', 0), getKv('variant', 0),
      ]);
      setThemeMode(theme); setAccent(accent);
      setD({ ready: true, onboarded, name, form, age: ageFromBirth(form.birthDate) || 0, reminders, calibration, theme, accent, figStyle, figSex, workMode, restPref, alternate, cycleStart, variant });
      rescheduleReminders(reminders).catch(() => {});
    })();
  }, []);
  const update = useCallback(async (patch: Partial<AppData>) => {
    for (const [k, v] of Object.entries(patch)) if (k !== 'ready' && k !== 'age') await setKv(k, v);
    if (patch.theme) setThemeMode(patch.theme);
    if (patch.accent) setAccent(patch.accent);
    setD((p) => {
      const n = { ...p, ...patch };
      if (patch.form) n.age = ageFromBirth(patch.form.birthDate) || 0;
      if (patch.reminders) rescheduleReminders(patch.reminders).catch(() => {});
      return n;
    });
  }, []);
  return <C.Provider value={{ ...d, update }}>{children}</C.Provider>;
}
