import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator } from 'react-native';
import { getKv } from '../src/db';
import { AppProvider, useApp } from '../src/state/AppState';
import { useTheme } from '../src/ui/theme';
import { AccentFab } from '../src/ui/AccentFab';

function Gate() {
  const { ready, onboarded } = useApp();
  const seg = useSegments();
  const router = useRouter();
  const t = useTheme();
  useEffect(() => {
    if (!ready || (seg as string[]).length === 0) return;
    const inOnb = ['onboarding','documento','entrar','demo'].includes(seg[0] as string);
    if (!onboarded && !inOnb) getKv('onboarded', false).then((v) => { if (!v) router.replace('/entrar'); });
  }, [ready, onboarded, seg, router]);
  if (!ready) return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: t.bg }}><ActivityIndicator /></View>;
  return (
    <View style={{ flex: 1 }}>
    <Stack screenOptions={{ headerStyle: { backgroundColor: t.bg }, headerShadowVisible: false, headerTitleStyle: { fontWeight: '800', color: t.text }, headerTintColor: t.text, headerBackVisible: false, contentStyle: { backgroundColor: t.bg } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="entrar" options={{ headerShown: false }} />
      <Stack.Screen name="demo" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ title: 'Boas-vindas' }} />
      <Stack.Screen name="saude" options={{ title: 'Seu formulário de saúde' }} />
      <Stack.Screen name="exames" options={{ title: 'Meus exames' }} />
      <Stack.Screen name="pressao" options={{ title: 'Pressão arterial' }} />
      <Stack.Screen name="equipe" options={{ title: 'Sua equipe' }} />
      <Stack.Screen name="profissional" options={{ title: 'Sou profissional' }} />
      <Stack.Screen name="rede/index" options={{ title: 'Profissionais' }} />
      <Stack.Screen name="rede/[id]" options={{ title: 'Profissional' }} />
      <Stack.Screen name="rede/chat" options={{ title: 'Chat' }} />
      <Stack.Screen name="rede/video" options={{ title: 'Videochamada' }} />
      <Stack.Screen name="loja/index" options={{ title: 'Loja' }} />
      <Stack.Screen name="loja/[id]" options={{ title: 'Produto' }} />
      <Stack.Screen name="loja/carrinho" options={{ title: 'Carrinho' }} />
      <Stack.Screen name="painel-loja" options={{ title: 'Loja e anúncios' }} />
      <Stack.Screen name="fotos" options={{ title: 'Minhas fotos' }} />
      <Stack.Screen name="painel" options={{ title: 'Painel do profissional' }} />
      <Stack.Screen name="config" options={{ title: 'Configurações' }} />
      <Stack.Screen name="alertas" options={{ title: 'Quando procurar ajuda' }} />
      <Stack.Screen name="documento" options={{ title: 'Documento' }} />
      <Stack.Screen name="treino" options={{ title: 'Treino', gestureEnabled: false }} />
      <Stack.Screen name="exercicio/[id]" options={{ title: 'Exercício' }} />
    </Stack>
    <AccentFab />
    </View>
  );
}
export default function Layout() {
  return (<AppProvider><StatusBar style="auto" /><Gate /></AppProvider>);
}
