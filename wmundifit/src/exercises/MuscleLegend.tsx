import React from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '../ui/theme';
import { MUSCLE_COLOR, MUSCLE_LABEL } from './muscles';
import type { MuscleId } from './types';

interface Props {
  primary: MuscleId[];
  secondary: MuscleId[];
}

/** Legenda de cores: um item por músculo. Oculta para leitores de tela (o rótulo da figura já descreve). */
export function MuscleLegend({ primary, secondary }: Props) {
  const t = useTheme();
  const items = [
    ...primary.map((m) => ({ m, role: 'principal' })),
    ...secondary.filter((m) => !primary.includes(m)).map((m) => ({ m, role: 'apoio' })),
  ];
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 }}
    >
      {items.map(({ m, role }) => (
        <View key={m} style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 6, marginVertical: 3 }}>
          <View
            style={{
              width: 12, height: 12, borderRadius: 6, marginRight: 5,
              backgroundColor: MUSCLE_COLOR[m], opacity: role === 'principal' ? 1 : 0.65,
              borderWidth: 1, borderColor: t.line,
            }}
          />
          <Text style={{ color: t.text, fontSize: 12, fontWeight: role === 'principal' ? '700' : '400' }}>
            {MUSCLE_LABEL[m]}
            <Text style={{ color: t.sub, fontWeight: '400' }}>{role === 'principal' ? ' (principal)' : ' (apoio)'}</Text>
          </Text>
        </View>
      ))}
    </View>
  );
}

export function describeMuscles(primary: MuscleId[], secondary: MuscleId[]): string {
  const p = primary.map((m) => MUSCLE_LABEL[m]).join(', ');
  const s = secondary.filter((m) => !primary.includes(m)).map((m) => MUSCLE_LABEL[m]).join(', ');
  return `Músculos principais: ${p || 'nenhum'}.${s ? ` Músculos de apoio: ${s}.` : ''}`;
}
