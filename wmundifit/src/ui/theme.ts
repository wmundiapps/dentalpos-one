import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';
export { LEGAL_FOOTER } from '../core/constants';

export type AccentId = 'verde' | 'roxo' | 'azul' | 'rosa';
export const ACCENTS: Record<AccentId, { name: string; neon: string; ink: string; light: string }> = {
  verde: { name: 'Verde', neon: '#2BFF88', ink: '#0A8F4B', light: '#7DFFC0' },
  roxo: { name: 'Roxo', neon: '#B65CFF', ink: '#7420C4', light: '#D9A8FF' },
  azul: { name: 'Azul', neon: '#22D3FF', ink: '#0A7BA3', light: '#9BEBFF' },
  rosa: { name: 'Rosa', neon: '#FF4FD8', ink: '#B0157F', light: '#FFA3EA' },
};

export interface Theme {
  dark: boolean; accentId: AccentId;
  bg: string; grad: [string, string, string]; card: string; blurTint: 'dark' | 'light';
  text: string; sub: string; primary: string; primaryLight: string; accentText: string; onPrimary: string;
  danger: string; warn: string; line: string; glow: string;
}

function build(dark: boolean, id: AccentId): Theme {
  const a = ACCENTS[id];
  return dark
    ? { dark, accentId: id, bg: '#050B14', grad: ['#050B14', '#0A1B2B', '#150B2A'], card: 'rgba(255,255,255,0.07)', blurTint: 'dark',
        text: '#F1F7FF', sub: '#A9B8CC', primary: a.neon, primaryLight: a.light, accentText: a.neon, onPrimary: '#03130B',
        danger: '#FF8A9B', warn: '#FFD24D', line: a.neon + '59', glow: a.neon }
    : { dark, accentId: id, bg: '#EAF8FB', grad: ['#E6FBF3', '#E3F1FF', '#F3E8FF'], card: 'rgba(255,255,255,0.58)', blurTint: 'light',
        text: '#0B1B2E', sub: '#4B5B70', primary: a.neon, primaryLight: a.light, accentText: a.ink, onPrimary: '#03130B',
        danger: '#B3261E', warn: '#7A4F00', line: a.neon + 'AA', glow: a.neon };
}

export type ThemeMode = 'auto' | 'claro' | 'escuro';
let mode: ThemeMode = 'auto';
let accent: AccentId = 'verde';
const subs = new Set<() => void>();
const bump = () => subs.forEach((f) => f());
export function setThemeMode(m: ThemeMode) { mode = m; ver++; bump(); }
export function setAccent(a: AccentId) { accent = a; ver++; bump(); }
export const getThemeMode = () => mode;
export const getAccent = () => accent;
let ver = 0;
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export const useTheme = (): Theme => {
  useSyncExternalStore(sub, () => ver, () => ver);
  const sys = useColorScheme();
  const dark = mode === 'auto' ? sys === 'dark' : mode === 'escuro';
  return build(dark, accent);
};
