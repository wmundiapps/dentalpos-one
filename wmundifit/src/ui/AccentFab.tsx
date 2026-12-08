import React, { useState } from 'react';
import { View, Pressable, Text } from 'react-native';
import { ACCENTS, AccentId, useTheme } from './theme';
import { useApp } from '../state/AppState';
import { Glass } from './kit';

/** Botão flutuante de cores, como o das luzes internas de um carro: toque e escolha a cor do app. */
export function AccentFab() {
  const t = useTheme();
  const { accent, theme, update } = useApp();
  const [open, setOpen] = useState(false);
  const nextMode = theme === 'auto' ? 'escuro' : theme === 'escuro' ? 'claro' : 'auto';
  return (
    <View style={{ position: 'absolute', right: 12, bottom: 78, alignItems: 'flex-end', gap: 8 }} pointerEvents="box-none">
      {open && (
        <Glass radius={26}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 }}>
            {(Object.keys(ACCENTS) as AccentId[]).map((id) => (
              <Pressable key={id} onPress={() => update({ accent: id })} accessibilityRole="button" accessibilityLabel={`Cor ${ACCENTS[id].name}`} accessibilityState={{ selected: accent === id }}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: ACCENTS[id].neon, shadowColor: ACCENTS[id].neon, shadowOpacity: 0.9, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, borderWidth: accent === id ? 3 : 1, borderColor: accent === id ? t.text : 'rgba(255,255,255,0.35)', }} />
            ))}
            <Pressable onPress={() => update({ theme: nextMode })} accessibilityRole="button" accessibilityLabel={`Modo ${nextMode}`}
              style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: t.line, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: t.text, fontSize: 16 }}>{theme === 'claro' ? '☀' : theme === 'escuro' ? '☾' : '◐'}</Text>
            </Pressable>
          </View>
        </Glass>
      )}
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityLabel="Escolher cor do aplicativo"
        style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.dark ? t.bg : '#FFFFFF', shadowColor: t.primary, shadowOpacity: 0.9, shadowRadius: 12, shadowOffset: { width: 0, height: 0 }, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: t.primary }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: t.primary }} />
      </Pressable>
    </View>
  );
}
