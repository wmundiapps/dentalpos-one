import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';
export { LEGAL_FOOTER } from '../core/constants';

export type AccentId = 'verde' | 'roxo' | 'lima' | 'azul' | 'laser';
/** Estilo água neon: cada cor tem 3 tons que se misturam com transparência. */
export const ACCENTS: Record<AccentId, { name: string; neon: string; b: string; c: string; ink: string; light: string; bg: string }> = {
  verde: { name: 'Aqua Néon', neon: '#00FFD5', b: '#00B8FF', c: '#7A5CFF', ink: '#008C78', light: '#9DFFEF', bg: '#031318' },
  roxo: { name: 'Ultravioleta', neon: '#FF2BD6', b: '#8B5CFF', c: '#00E5FF', ink: '#B5008F', light: '#FFB3F0', bg: '#0B0418' },
  lima: { name: 'Lima Elétrico', neon: '#B6FF00', b: '#00FFC8', c: '#00A2FF', ink: '#4C7A00', light: '#E1FF8F', bg: '#06100A' },
  laser: { name: 'Verde Laser', neon: '#2BFF3A', b: '#00FFA3', c: '#C6FF00', ink: '#0A8A28', light: '#A6FFAE', bg: '#020F06' },
  azul: { name: 'Oceano Néon', neon: '#00B4FF', b: '#00FFC6', c: '#FF4FD8', ink: '#0072B8', light: '#A8E3FF', bg: '#020A1C' },
};

export interface Theme {
  dark: boolean; accentId: AccentId;
  bg: string; grad: [string, string, string]; card: string; blurTint: 'dark' | 'light';
  text: string; sub: string; primary: string; primaryLight: string; accentText: string; onPrimary: string;
  danger: string; warn: string; line: string; glow: string; tint: string; tintBorder: string; tintSoft: string;
  b: string; c: string;
}

function build(dark: boolean, id: AccentId): Theme {
  const a = ACCENTS[id] ?? ACCENTS.verde;
  return dark
    ? { dark, accentId: id, bg: a.bg, grad: [a.bg, mix(a.bg, a.c, 0.10), mix(a.bg, a.b, 0.14)], card: 'rgba(255,255,255,0.06)', blurTint: 'dark',
        text: '#F2F8FF', sub: '#9FB0C8', primary: a.neon, primaryLight: a.light, accentText: a.neon, onPrimary: '#04101A',
        danger: '#FF8FA3', warn: '#FFD27A', line: a.neon + '40', glow: a.neon, tint: a.neon + '2E', tintBorder: a.neon + '99', tintSoft: a.neon + '18', b: a.b, c: a.c }
    : { dark, accentId: id, bg: '#F1FBFB', grad: ['#F1FBFB', mix('#F1FBFB', a.neon, 0.16), mix('#F1FBFB', a.b, 0.18)], card: 'rgba(255,255,255,0.78)', blurTint: 'light',
        text: '#0A1A2A', sub: '#4E6277', primary: a.neon, primaryLight: a.light, accentText: a.ink, onPrimary: '#04101A',
        danger: '#B3261E', warn: '#8A5A00', line: a.ink + '40', glow: a.neon, tint: a.neon + '40', tintBorder: a.ink + '77', tintSoft: a.neon + '26', b: a.b, c: a.c };
}
function mix(x: string, y: string, k: number): string {
  const f = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const m = (i: number) => Math.round(f(x, i) * (1 - k) + f(y, i) * k).toString(16).padStart(2, '0');
  return `#${m(0)}${m(1)}${m(2)}`;
}

export type ThemeMode = 'auto' | 'claro' | 'escuro';
let mode: ThemeMode = 'escuro';
let accent: AccentId = 'verde';
const subs = new Set<() => void>();
const bump = () => subs.forEach((f) => f());
export function setThemeMode(m: ThemeMode) { mode = m; ver++; bump(); }
export function setAccent(a: AccentId) { accent = ACCENTS[a] ? a : 'verde'; ver++; bump(); }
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
