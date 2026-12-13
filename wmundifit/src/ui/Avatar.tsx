import React from 'react';
import { Image, Text, View } from 'react-native';
import { useTheme } from './theme';

/** Foto redonda do profissional; sem foto, mostra as iniciais. */
export function Avatar({ uri, name, size = 64 }: { uri?: string; name: string; size?: number }) {
  const t = useTheme();
  const ini = name.replace(/^(Dra?\.|Prof\.)\s*/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: t.primary, backgroundColor: t.tint, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      {uri ? <Image source={{ uri }} style={{ width: size, height: size }} accessibilityLabel={`Foto de ${name}`} /> : <Text style={{ color: t.accentText, fontWeight: '800', fontSize: size * 0.36 }}>{ini}</Text>}
    </View>
  );
}
