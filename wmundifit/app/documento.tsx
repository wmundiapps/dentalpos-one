import React, { useEffect, useState } from 'react';
import { View, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BackBar, Card, H, P, Btn, Check, FooterNav, GlassBackground } from '../src/ui/kit';
import { getDocument } from '../src/legal';
import { getAccepted, setAccepted } from '../src/state/draft';
import { useTheme } from '../src/ui/theme';

export default function Documento() {
  const { id, aceitar } = useLocalSearchParams<{ id: string; aceitar?: string }>();
  const doc = getDocument(String(id));
  const t = useTheme();
  const r = useRouter();
  const [ok, setOk] = useState(false);
  useEffect(() => { getAccepted().then((a) => setOk(a[doc.id] === doc.version)); }, [doc.id, doc.version]);
  const confirm = async () => { await setAccepted(doc.id, ok ? doc.version : null); r.back(); };
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <GlassBackground />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 90, gap: 12 }}>
        <BackBar />
        <H>{doc.title}</H>
        <P sub>Versão {doc.version} · {doc.status}</P>
        <Card><P>{doc.body.replace(/^#+\s*/gm, '').replace(/\*\*/g, '')}</P></Card>
        {aceitar === '1' && (
          <Card>
            <Check label={`Li o documento até o fim e aceito: ${doc.title}`} value={ok} onChange={setOk} />
            <Btn title="Confirmar e voltar" onPress={confirm} />
          </Card>
        )}
      </ScrollView>
      <FooterNav />
    </View>
  );
}
