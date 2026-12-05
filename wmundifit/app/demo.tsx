import React, { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { seedDemo } from '../src/state/demo';
import { useApp } from '../src/state/AppState';
import { useTheme } from '../src/ui/theme';

/** Link de entrada direta (sem senha) para demonstração. */
export default function Demo() {
  const { update, ready } = useApp(); const r = useRouter(); const t = useTheme();
  useEffect(() => {
    if (!ready) return;
    (async () => { await seedDemo(); await update({ onboarded: true, name: 'César' }); r.replace('/(tabs)/inicio'); })();
  }, [ready]); // eslint-disable-line
  return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: t.bg }}><ActivityIndicator color={t.primary} /></View>;
}
