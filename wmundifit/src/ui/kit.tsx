import React, { ReactNode } from 'react';
import { View, Text, Pressable, ScrollView, TextInput, Switch, StyleProp, ViewStyle, TextInputProps, StyleSheet, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useRouter, useSegments, Link } from 'expo-router';
import { useTheme } from './theme';
import { LegalFooter } from './LegalFooter';

export function BackBar({ onBack }: { onBack?: () => void }) {
  const t = useTheme();
  const r = useRouter();
  const go = onBack ?? (() => (r.canGoBack() ? r.back() : r.replace('/(tabs)/inicio')));
  if (!onBack && !r.canGoBack()) return null;
  return (
    <Pressable onPress={go} accessibilityRole="button" accessibilityLabel="Voltar para a tela anterior"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' }}>
      <Text style={{ color: t.accentText, fontSize: 16, fontWeight: '800' }}>← Voltar</Text>
    </Pressable>
  );
}
export function GlassBackground() {
  const t = useTheme();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={t.grad} style={StyleSheet.absoluteFill} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} />
      <View style={{ position: 'absolute', top: -140, right: -120, width: 380, height: 380, borderRadius: 190, backgroundColor: t.primary, opacity: t.dark ? 0.10 : 0.16, ...(Platform.OS === 'web' ? ({ filter: 'blur(90px)' } as any) : {}) }} />
    </View>
  );
}
export function FooterNav() {
  const t = useTheme();
  const seg = useSegments();
  const first = String(seg[0] ?? '');
  if (first === '(tabs)' || first === 'onboarding' || first === 'treino') return null;
  const item = { flex: 1, minHeight: 48, justifyContent: 'center' as const, alignItems: 'center' as const };
  const txt = { color: t.accentText, fontWeight: '800' as const, fontSize: 15, textAlign: 'center' as const };
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: 1, borderTopColor: t.line, backgroundColor: t.dark ? '#0A1020' : '#F3F7FC', flexDirection: 'row', paddingBottom: 6, paddingTop: 4 }}>
      <Link href="/(tabs)/inicio" replace style={item as any}><Text style={txt}>Início</Text></Link>
      <Link href="/(tabs)/treinar" replace style={item as any}><Text style={txt}>Planejamento</Text></Link>
      <Link href="/(tabs)/medir" replace style={item as any}><Text style={txt}>Medir</Text></Link>
    </View>
  );
}
export function Screen({ children, footer = true, back = true, onBack }: { children: ReactNode; footer?: boolean; back?: boolean; onBack?: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <GlassBackground />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 90, gap: 12 }} keyboardShouldPersistTaps="handled">
        {back && <BackBar onBack={onBack} />}
        {children}{footer && <LegalFooter />}
      </ScrollView>
      <FooterNav />
    </View>
  );
}
export function Glass({ children, style, radius = 24, tinted = false }: { children: ReactNode; style?: StyleProp<ViewStyle>; radius?: number; tinted?: boolean }) {
  const t = useTheme();
  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden', borderWidth: 1, borderColor: tinted ? t.tintBorder : t.line, backgroundColor: t.card }, style]}>
      {tinted && <LinearGradient colors={[t.tint, 'rgba(0,0,0,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} pointerEvents="none" />}
      {children}
    </View>
  );
}
export function Card({ children, style, tinted }: { children: ReactNode; style?: StyleProp<ViewStyle>; tinted?: boolean }) {
  return <Glass tinted={tinted}><View style={[{ padding: 20, gap: 8 }, style]}>{children}</View></Glass>;
}
export function Eyebrow({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <Text style={{ color: t.accentText, fontSize: 12, fontWeight: '800', letterSpacing: 2.4, textTransform: 'uppercase' }}>{children}</Text>;
}
export function NavCard({ eyebrow, title, desc, onPress, tinted }: { eyebrow: string; title: string; desc?: string; onPress: () => void; tinted?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. ${desc ?? ''}`}>
      <Glass tinted={tinted}>
        <View style={{ padding: 20, gap: 6 }}>
          <Eyebrow>{eyebrow}</Eyebrow>
          <Text style={{ color: t.text, fontSize: 24, fontWeight: '800', letterSpacing: -0.5 }}>{title}</Text>
          {!!desc && <Text style={{ color: t.sub, fontSize: 15, lineHeight: 22 }}>{desc}</Text>}
          <Text style={{ color: t.accentText, fontSize: 15, fontWeight: '800', marginTop: 4 }}>Abrir →</Text>
        </View>
      </Glass>
    </Pressable>
  );
}
export const H = ({ children }: { children: ReactNode }) => { const t = useTheme(); return <Text accessibilityRole="header" style={{ color: t.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.9, lineHeight: 36 }}>{children}</Text>; };
export const H2 = ({ children }: { children: ReactNode }) => { const t = useTheme(); return <Text accessibilityRole="header" style={{ color: t.text, fontSize: 19, fontWeight: '800', letterSpacing: -0.3 }}>{children}</Text>; };
export const P = ({ children, sub = false, style }: { children: ReactNode; sub?: boolean; style?: any }) => { const t = useTheme(); return <Text style={[{ color: sub ? t.sub : t.text, fontSize: 15, lineHeight: 23 }, style]}>{children}</Text>; };
export function Btn({ title, onPress, kind = 'primary', disabled }: { title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean }) {
  const t = useTheme();
  const base = { minHeight: 52, justifyContent: 'center' as const, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 14, opacity: disabled ? 0.45 : 1 };
  const solid = kind === 'primary' || kind === 'danger';
  const bg = kind === 'danger' ? t.danger : t.primary;
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled }}
      style={[base, solid ? { backgroundColor: bg } : { borderWidth: 1, borderColor: t.line, backgroundColor: t.card }]}>
      <Text style={{ color: solid ? t.onPrimary : t.accentText, fontSize: 16, fontWeight: '800', textAlign: 'center', letterSpacing: -0.1 }}>{solid ? title : `${title}  →`}</Text>
    </Pressable>
  );
}
export function Field({ label, ...p }: { label: string } & TextInputProps) {
  const t = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: t.sub, fontSize: 13 }}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={t.sub} {...p}
        style={{ color: t.text, borderWidth: 1, borderColor: t.line, borderRadius: 14, padding: 13, fontSize: 16, backgroundColor: t.dark ? 'rgba(255,255,255,0.04)' : '#FFFFFF', minHeight: 50 }} />
    </View>
  );
}
export function Chips<T extends string>({ options, value, onChange, multi }: { options: { id: T; label: string }[]; value: T | T[]; onChange: (v: any) => void; multi?: boolean }) {
  const t = useTheme();
  const sel = (id: T) => (Array.isArray(value) ? value.includes(id) : value === id);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => (
        <Pressable key={o.id} accessibilityRole={multi ? 'checkbox' : 'radio'} accessibilityState={{ selected: sel(o.id), checked: sel(o.id) }}
          onPress={() => onChange(multi ? (sel(o.id) ? (value as T[]).filter((x) => x !== o.id) : [...(value as T[]), o.id]) : o.id)}
          style={{ paddingVertical: 10, paddingHorizontal: 15, borderRadius: 999, borderWidth: 1, borderColor: sel(o.id) ? t.primary : t.line, backgroundColor: sel(o.id) ? t.tint : 'transparent', minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: sel(o.id) ? t.accentText : t.text, fontSize: 14, fontWeight: sel(o.id) ? '800' : '500' }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
export function Check({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={() => onChange(!value)} accessibilityRole="checkbox" accessibilityState={{ checked: value }} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 44 }}>
      <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 1.5, borderColor: value ? t.primary : t.sub, backgroundColor: value ? t.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {value && <Text style={{ color: t.onPrimary, fontWeight: '800' }}>✓</Text>}
      </View>
      <Text style={{ color: t.text, flex: 1, fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}
export function Row({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme();
  return (<View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 }}><Text style={{ color: t.text, flex: 1 }}>{label}</Text><Switch value={value} onValueChange={onChange} accessibilityLabel={label} /></View>);
}
export function AlertBox({ level, text }: { level: 'atencao' | 'procure-ajuda'; text: string }) {
  const t = useTheme();
  const c = level === 'procure-ajuda' ? t.danger : t.warn;
  return (
    <View accessibilityRole="alert" style={{ borderRadius: 20, borderWidth: 1, borderColor: c + '66', backgroundColor: c + '14', padding: 16, gap: 4 }}>
      <Text style={{ color: c, fontSize: 12, fontWeight: '800', letterSpacing: 2.2, textTransform: 'uppercase' }}>{level === 'procure-ajuda' ? 'Procure ajuda' : 'Atenção'}</Text>
      <Text style={{ color: t.text, lineHeight: 22, fontSize: 15 }}>{text}</Text>
    </View>
  );
}
