import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Link } from 'expo-router';
import { LegalFooter } from '../src/ui/LegalFooter';
import { useTheme } from '../src/ui/theme';

export default function Home() {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, padding: 20, justifyContent: 'space-between' }}>
      <View>
        <Text accessibilityRole="header" style={{ color: t.text, fontSize: 26, fontWeight: '700' }}>Bem-estar e sinais vitais</Text>
        <Text style={{ color: t.sub, marginTop: 8, fontSize: 16 }}>Meça seus batimentos com a câmera e acompanhe sua evolução.</Text>
        <Link href="/medir" asChild>
          <Pressable accessibilityRole="button" style={{ backgroundColor: t.primary, padding: 16, borderRadius: 14, marginTop: 24 }}>
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700', textAlign: 'center' }}>Medir batimentos</Text>
          </Pressable>
        </Link>
      </View>
      <LegalFooter />
    </View>
  );
}
