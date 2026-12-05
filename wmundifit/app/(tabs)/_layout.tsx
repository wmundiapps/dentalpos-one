import React from 'react';
import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';
import { Icon, IconName } from '../../src/ui/icons';
import { useTheme } from '../../src/ui/theme';

const icon = (n: IconName) => ({ color }: { color: string }) => <Icon name={n} color={color} />;
export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs backBehavior="history" screenOptions={{ headerStyle: { backgroundColor: t.dark ? '#08121E' : '#EAF8FB' }, headerTintColor: t.text, tabBarStyle: { position: 'absolute', backgroundColor: 'transparent', borderTopColor: t.line, borderTopWidth: 1, elevation: 0 }, tabBarBackground: () => <BlurView intensity={40} tint={t.blurTint} style={StyleSheet.absoluteFill} />, tabBarActiveTintColor: t.primary, tabBarInactiveTintColor: t.sub }}>
      <Tabs.Screen name="inicio" options={{ title: 'Início', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="medir" options={{ title: 'Medir', tabBarIcon: icon('heart') }} />
      <Tabs.Screen name="treinar" options={{ title: 'Treinar', tabBarIcon: icon('dumbbell') }} />
      <Tabs.Screen name="historico" options={{ title: 'Histórico', tabBarIcon: icon('chart') }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: icon('user') }} />
    </Tabs>
  );
}
