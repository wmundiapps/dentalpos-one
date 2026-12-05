import React from 'react';
import { Tabs } from 'expo-router';
import { Icon, IconName } from '../../src/ui/icons';
import { useTheme } from '../../src/ui/theme';

const icon = (n: IconName) => ({ color }: { color: string }) => <Icon name={n} color={color} />;
export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs backBehavior="history" screenOptions={{ headerStyle: { backgroundColor: t.dark ? '#0A0F1E' : '#F3F7FC' }, headerShadowVisible: false, headerTitleStyle: { fontWeight: '800', color: t.text }, headerTintColor: t.text, tabBarStyle: { backgroundColor: t.dark ? '#0A1020' : '#FFFFFF', borderTopColor: t.line, borderTopWidth: 1, elevation: 0, height: 62, paddingBottom: 6 }, tabBarLabelStyle: { fontSize: 11, fontWeight: '700' }, tabBarActiveTintColor: t.accentText, tabBarInactiveTintColor: t.sub }}>
      <Tabs.Screen name="inicio" options={{ title: 'Início', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="medir" options={{ title: 'Medir', tabBarIcon: icon('heart') }} />
      <Tabs.Screen name="treinar" options={{ title: 'Treinar', tabBarIcon: icon('dumbbell') }} />
      <Tabs.Screen name="historico" options={{ title: 'Histórico', tabBarIcon: icon('chart') }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: icon('user') }} />
    </Tabs>
  );
}
