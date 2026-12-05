import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';
export { LEGAL_FOOTER } from '../core/constants';

export type AccentId = 'verde' | 'roxo' | 'azul' | 'rosa';
/** Tons luminosos e suaves (estilo água). Todas as cores seguem o mesmo padrão. */
export const ACCENTS: Record<AccentId, { name: string; neon: string; ink: string; light: string }> = {
  verde: { name: 'Água', neon: '#7FE8C8', ink: '#0B8468', light: '#B8F5E2' },
  roxo: { name: 'Lavanda', neon: '#BBA8FF', ink: '#6446D0', light: '#DDD2FF' },
  azul: { name: 'Céu', neon: '#7DCBFF', ink: '#0B71B2', light: '#BDE4FF' },
  rosa: { name: 'Rosé', neon: '#FF9ED2', ink: '#BD2D7C', light: '#FFD0E8' },
};

export interface Theme {
  dark: boolean; accentId: AccentId;
  bg: string; grad: [string, string, string]; card: string; blurTint: 'dark' | 'light';
  text: string; sub: string; primary: string; primaryLight: string; accentText: string; onPrimary: string;
  danger: string; warn: string; line: string; glow: string; tint: string; tintBorder: string; tintSoft: string;
}

function build(dark: boolean, id: AccentId): Theme {
  const a = ACCENTS[id];
  return dark
    ? { dark, accentId: id, bg: '#0A0F1E', grad: ['#0A0F1E', '#0B1426', '#0A1A2C'], card: 'rgba(255,255,255,0.035)', blurTint: 'dark',
        text: '#F2F6FF', sub: '#8F9CB8', primary: a.neon, primaryLight: a.light, accentText: a.neon, onPrimary: '#071018',
        danger: '#FF8FA3', warn: '#FFD27A', line: 'rgba(140,165,215,0.20)', glow: a.neon, tint: a.neon + '1F', tintBorder: a.neon + '47', tintSoft: a.neon + '12' }
    : { dark, accentId: id, bg: '#F3F7FC', grad: ['#F3F7FC', '#EAF3FA', '#F1F0FB'], card: 'rgba(255,255,255,0.85)', blurTint: 'light',
        text: '#0E1A2E', sub: '#5A6B85', primary: a.neon, primaryLight: a.light, accentText: a.ink, onPrimary: '#071018',
        danger: '#B3261E', warn: '#8A5A00', line: 'rgba(60,90,140,0.16)', glow: a.neon, tint: a.neon + '33', tintBorder: a.ink + '55', tintSoft: a.neon + '1F' };
}

export type ThemeMode = 'auto' | 'claro' | 'escuro';
let mode: ThemeMode = 'escuro';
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
