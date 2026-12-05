import React from 'react';
import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { useTheme } from '../../src/ui/theme';

const icon = (e: string) => () => <Text style={{ fontSize: 20 }}>{e}</Text>;
export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs backBehavior="history" screenOptions={{ headerStyle: { backgroundColor: t.card }, headerTintColor: t.text, tabBarStyle: { backgroundColor: t.card, borderTopColor: t.line }, tabBarActiveTintColor: t.primary, tabBarInactiveTintColor: t.sub }}>
      <Tabs.Screen name="inicio" options={{ title: 'Início', tabBarIcon: icon('🏠') }} />
      <Tabs.Screen name="medir" options={{ title: 'Medir', tabBarIcon: icon('❤️') }} />
      <Tabs.Screen name="treinar" options={{ title: 'Treinar', tabBarIcon: icon('🏋️') }} />
      <Tabs.Screen name="historico" options={{ title: 'Histórico', tabBarIcon: icon('📈') }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: icon('👤') }} />
    </Tabs>
  );
}
