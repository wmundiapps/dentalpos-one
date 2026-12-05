import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';
export { LEGAL_FOOTER } from '../core/constants';

export const light = { bg: '#F6F8FA', card: '#FFFFFF', text: '#0F1B2D', sub: '#52606F', primary: '#0A7F6B', danger: '#B3261E', warn: '#8A5A00', line: '#D5DCE3', onPrimary: '#FFFFFF' };
export const dark = { bg: '#0B1117', card: '#151E27', text: '#EAF0F6', sub: '#9AA8B6', primary: '#3DD6B5', danger: '#FF8A80', warn: '#FFC857', line: '#2A3744', onPrimary: '#06241D' };

export type ThemeMode = 'auto' | 'claro' | 'escuro';
let mode: ThemeMode = 'auto';
const subs = new Set<() => void>();
export function setThemeMode(m: ThemeMode) { mode = m; subs.forEach((f) => f()); }
export function getThemeMode() { return mode; }
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export const useTheme = () => {
  const m = useSyncExternalStore(sub, () => mode, () => mode);
  const sys = useColorScheme();
  return (m === 'auto' ? sys === 'dark' : m === 'escuro') ? dark : light;
};
