import React from 'react';
import { Link } from 'expo-router';
import { Screen, Card, Eyebrow, H, P } from '../src/ui/kit';
import { useTheme } from '../src/ui/theme';
import { Text } from 'react-native';

export default function NotFound() {
  const t = useTheme();
  return (
    <Screen back={false}>
      <Eyebrow>Página não encontrada</Eyebrow>
      <H>Vamos voltar ao início</H>
      <Card><P sub>Este endereço não existe no aplicativo.</P>
        <Link href="/(tabs)/inicio" replace><Text style={{ color: t.accentText, fontWeight: '800', fontSize: 16 }}>Ir para o início →</Text></Link></Card>
    </Screen>
  );
}
