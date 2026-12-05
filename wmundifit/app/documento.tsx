import React from 'react';
import { Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Screen, Card, H, P } from '../src/ui/kit';
import { getDocument } from '../src/legal';

export default function Documento() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const doc = getDocument(String(id));
  return (
    <Screen>
      <H>{doc.title}</H>
      <P sub>Versão {doc.version} · {doc.status}</P>
      <Card><P>{doc.body.replace(/^#+\s*/gm, '').replace(/\*\*/g, '')}</P></Card>
    </Screen>
  );
}
