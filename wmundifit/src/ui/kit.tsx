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
      <Text style={{ color: t.accentText, fontSize: 18, fontWeight: '800' }}>← Voltar</Text>
    </Pressable>
  );
}
export function GlassBackground() {
  const t = useTheme();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={t.grad} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
      <View style={{ position: 'absolute', top: -80, right: -90, width: 280, height: 280, borderRadius: 140, backgroundColor: t.primary, opacity: t.dark ? 0.22 : 0.28, ...(Platform.OS === 'web' ? ({ filter: 'blur(70px)' } as any) : {}) }} />
      <View style={{ position: 'absolute', bottom: 40, left: -110, width: 300, height: 300, borderRadius: 150, backgroundColor: t.primaryLight, opacity: t.dark ? 0.14 : 0.3, ...(Platform.OS === 'web' ? ({ filter: 'blur(80px)' } as any) : {}) }} />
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
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: 1, borderTopColor: t.line, backgroundColor: t.dark ? 'rgba(5,11,20,0.98)' : 'rgba(234,248,251,0.98)', flexDirection: 'row', paddingBottom: 6, paddingTop: 4 }}>
      <Link href="/(tabs)/inicio" replace style={item as any}><Text style={txt}>🏠 Início</Text></Link>
      <Link href="/(tabs)/treinar" replace style={item as any}><Text style={txt}>🏋️ Planejamento</Text></Link>
      <Link href="/(tabs)/medir" replace style={item as any}><Text style={txt}>❤️ Medir</Text></Link>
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
export function Glass({ children, style, radius = 20 }: { children: ReactNode; style?: StyleProp<ViewStyle>; radius?: number }) {
  const t = useTheme();
  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden', borderWidth: 1, borderColor: t.line, backgroundColor: t.card, shadowColor: t.glow, shadowOpacity: t.dark ? 0.35 : 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 4 } }, style]}>
      <BlurView intensity={t.dark ? 28 : 40} tint={t.blurTint} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={[t.dark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.7)', 'rgba(255,255,255,0)']} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 56 }} pointerEvents="none" />
      {children}
    </View>
  );
}
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <Glass><View style={[{ padding: 16, gap: 8 }, style]}>{children}</View></Glass>;
}
export const H = ({ children }: { children: ReactNode }) => { const t = useTheme(); return <Text accessibilityRole="header" style={{ color: t.text, fontSize: 22, fontWeight: '700' }}>{children}</Text>; };
export const H2 = ({ children }: { children: ReactNode }) => { const t = useTheme(); return <Text accessibilityRole="header" style={{ color: t.text, fontSize: 17, fontWeight: '700' }}>{children}</Text>; };
export const P = ({ children, sub = false, style }: { children: ReactNode; sub?: boolean; style?: any }) => { const t = useTheme(); return <Text style={[{ color: sub ? t.sub : t.text, fontSize: 15, lineHeight: 22 }, style]}>{children}</Text>; };
export function Btn({ title, onPress, kind = 'primary', disabled }: { title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean }) {
  const t = useTheme();
  const common = { minHeight: 50, justifyContent: 'center' as const, borderRadius: 16, opacity: disabled ? 0.45 : 1 };
  if (kind === 'primary' || kind === 'danger') {
    const cols: [string, string] = kind === 'danger' ? ['#FF5C7A', '#FF9AAE'] : [t.primary, t.primaryLight];
    return (
      <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled }}
        style={[common, { shadowColor: kind === 'danger' ? '#FF5C7A' : t.glow, shadowOpacity: 0.7, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } }]}>
        <LinearGradient colors={cols} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16, padding: 14, minHeight: 50, justifyContent: 'center' }}>
          <Text style={{ color: kind === 'danger' ? '#2A0008' : t.onPrimary, fontSize: 17, fontWeight: '800', textAlign: 'center' }}>{title}</Text>
        </LinearGradient>
      </Pressable>
    );
  }
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled }}
      style={[common, { borderWidth: 1.5, borderColor: t.primary, padding: 14, backgroundColor: t.dark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.4)' }]}>
      <Text style={{ color: t.accentText, fontSize: 17, fontWeight: '800', textAlign: 'center' }}>{title}</Text>
    </Pressable>
  );
}
export function Field({ label, ...p }: { label: string } & TextInputProps) {
  const t = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: t.sub, fontSize: 13 }}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={t.sub} {...p}
        style={{ color: t.text, borderWidth: 1, borderColor: t.line, borderRadius: 14, padding: 12, fontSize: 16, backgroundColor: t.dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.65)', minHeight: 48 }} />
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
          style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1.5, borderColor: sel(o.id) ? t.primary : t.line, backgroundColor: sel(o.id) ? t.primary : (t.dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.55)'), shadowColor: t.glow, shadowOpacity: sel(o.id) ? 0.7 : 0, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: sel(o.id) ? t.onPrimary : t.text, fontSize: 14, fontWeight: sel(o.id) ? '700' : '400' }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
export function Check({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={() => onChange(!value)} accessibilityRole="checkbox" accessibilityState={{ checked: value }} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 44 }}>
      <View style={{ width: 26, height: 26, borderRadius: 6, borderWidth: 2, borderColor: t.primary, backgroundColor: value ? t.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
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
    <View accessibilityRole="alert" style={{ borderLeftWidth: 5, borderLeftColor: c, borderRadius: 14, overflow: 'hidden' }}>
      <Glass radius={14}><View style={{ padding: 12 }}>
        <Text style={{ color: c, fontWeight: '800', marginBottom: 2 }}>{level === 'procure-ajuda' ? 'Procure ajuda' : 'Atenção'}</Text>
        <Text style={{ color: t.text, lineHeight: 21 }}>{text}</Text>
      </View></Glass>
    </View>
  );
}
