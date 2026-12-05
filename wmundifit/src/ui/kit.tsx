import React, { ReactNode } from 'react';
import { View, Text, Pressable, ScrollView, TextInput, Switch, StyleProp, ViewStyle, TextInputProps } from 'react-native';
import { useRouter } from 'expo-router';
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
      <Text style={{ color: t.primary, fontSize: 18, fontWeight: '800' }}>← Voltar</Text>
    </Pressable>
  );
}
export function Screen({ children, footer = true, back = true, onBack }: { children: ReactNode; footer?: boolean; back?: boolean; onBack?: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
        {back && <BackBar onBack={onBack} />}
        {children}{footer && <LegalFooter />}
      </ScrollView>
    </View>
  );
}
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: t.line, gap: 8 }, style]}>{children}</View>;
}
export const H = ({ children }: { children: ReactNode }) => { const t = useTheme(); return <Text accessibilityRole="header" style={{ color: t.text, fontSize: 22, fontWeight: '700' }}>{children}</Text>; };
export const H2 = ({ children }: { children: ReactNode }) => { const t = useTheme(); return <Text accessibilityRole="header" style={{ color: t.text, fontSize: 17, fontWeight: '700' }}>{children}</Text>; };
export const P = ({ children, sub = false, style }: { children: ReactNode; sub?: boolean; style?: any }) => { const t = useTheme(); return <Text style={[{ color: sub ? t.sub : t.text, fontSize: 15, lineHeight: 22 }, style]}>{children}</Text>; };
export function Btn({ title, onPress, kind = 'primary', disabled }: { title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean }) {
  const t = useTheme();
  const bg = kind === 'primary' ? t.primary : kind === 'danger' ? t.danger : 'transparent';
  const fg = kind === 'ghost' ? t.primary : t.onPrimary;
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled }}
      style={{ backgroundColor: bg, borderColor: t.primary, borderWidth: kind === 'ghost' ? 1.5 : 0, padding: 14, borderRadius: 14, opacity: disabled ? 0.5 : 1, minHeight: 48, justifyContent: 'center' }}>
      <Text style={{ color: fg, fontSize: 17, fontWeight: '700', textAlign: 'center' }}>{title}</Text>
    </Pressable>
  );
}
export function Field({ label, ...p }: { label: string } & TextInputProps) {
  const t = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: t.sub, fontSize: 13 }}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={t.sub} {...p}
        style={{ color: t.text, borderWidth: 1, borderColor: t.line, borderRadius: 12, padding: 12, fontSize: 16, backgroundColor: t.card, minHeight: 48 }} />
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
          style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1.5, borderColor: sel(o.id) ? t.primary : t.line, backgroundColor: sel(o.id) ? t.primary : t.card, minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: sel(o.id) ? t.onPrimary : t.text, fontSize: 14 }}>{o.label}</Text>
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
    <View accessibilityRole="alert" style={{ borderLeftWidth: 5, borderLeftColor: c, backgroundColor: t.card, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: t.line }}>
      <Text style={{ color: c, fontWeight: '800', marginBottom: 2 }}>{level === 'procure-ajuda' ? 'Procure ajuda' : 'Atenção'}</Text>
      <Text style={{ color: t.text, lineHeight: 21 }}>{text}</Text>
    </View>
  );
}
