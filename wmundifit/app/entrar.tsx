import React, { useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { GlassBackground, Glass, Field, Btn, Eyebrow } from '../src/ui/kit';
import { useTheme } from '../src/ui/theme';
import { LEGAL_FOOTER } from '../src/core/constants';

export default function Entrar() {
  const t = useTheme(); const r = useRouter();
  const [user, setUser] = useState(''); const [pass, setPass] = useState('');
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <GlassBackground />
      <View pointerEvents="none" style={{ position: 'absolute', bottom: -160, left: -120, width: 420, height: 420, borderRadius: 210, backgroundColor: t.primary, opacity: t.dark ? 0.07 : 0.12 }} />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 22, gap: 26, maxWidth: 520, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', gap: 14 }}>
          <View style={{ width: 92, height: 92, borderRadius: 46, borderWidth: 1.5, borderColor: t.tintBorder, backgroundColor: t.tint, alignItems: 'center', justifyContent: 'center', shadowColor: t.glow, shadowOpacity: 0.55, shadowRadius: 28, shadowOffset: { width: 0, height: 0 } }}>
            <Text style={{ fontSize: 40, color: t.accentText }}>♡</Text>
          </View>
          <Text style={{ color: t.text, fontSize: 38, fontWeight: '800', letterSpacing: -1.4 }}>WMundi <Text style={{ color: t.accentText }}>Fit</Text></Text>
          <Text style={{ color: t.sub, fontSize: 16, textAlign: 'center', lineHeight: 23 }}>Treino, batimentos, oxigenação e pressão{'\n'}em um só lugar.</Text>
        </View>
        <Glass radius={28} tinted style={{ padding: 20, gap: 14 }}>
          <Eyebrow>Acesse sua conta</Eyebrow>
          <Field label="Usuário ou e-mail" value={user} onChangeText={setUser} autoCapitalize="none" autoComplete="username" />
          <Field label="Senha" value={pass} onChangeText={setPass} secureTextEntry autoComplete="password" />
          <Btn title="Entrar" onPress={() => r.replace('/demo')} />
          <Text style={{ color: t.sub, fontSize: 12, textAlign: 'center' }}>Versão de demonstração: qualquer usuário e senha entram.</Text>
        </Glass>
        <View style={{ gap: 10 }}>
          <Btn title="Criar minha conta" kind="ghost" onPress={() => r.push('/onboarding')} />
        </View>
        <Text style={{ color: t.sub, fontSize: 11, textAlign: 'center', lineHeight: 16 }}>{LEGAL_FOOTER}</Text>
      </ScrollView>
    </View>
  );
}
