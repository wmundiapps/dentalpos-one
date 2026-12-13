import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, View, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, Card, H, P, Btn, Field } from '../../src/ui/kit';
import { useTheme } from '../../src/ui/theme';
import { useTeam, hasPaid, uid } from '../../src/team/store';

export default function Chat() {
  const { pro, aluno = 'eu', as: who = 'aluno' } = useLocalSearchParams<{ pro: string; aluno?: string; as?: 'aluno' | 'pro' }>();
  const t = useTheme();
  const r = useRouter();
  const { data, save } = useTeam();
  const [text, setText] = useState('');
  const end = useRef<ScrollView>(null);
  const key = `${pro}:${aluno}`;
  const msgs = data?.chats[key] ?? [];
  useEffect(() => { setTimeout(() => end.current?.scrollToEnd?.({ animated: false }), 50); }, [msgs.length]);
  if (!data) return <Screen><P>Carregando...</P></Screen>;
  const p = data.pros.find((x) => x.id === pro);
  const s = p?.students.find((x) => x.id === aluno);
  const title = who === 'pro' ? (aluno === 'eu' ? 'Você (aluno de teste)' : s?.name ?? 'Aluno') : p?.name ?? 'Profissional';
  if (who === 'aluno' && !hasPaid(data, String(pro))) return (
    <Screen><H>Chat</H><Card><P>O chat abre para quem contrata um serviço deste profissional.</P></Card><Btn title="Ver serviços" onPress={() => r.replace(`/rede/${pro}`)} /></Screen>
  );
  const send = async () => {
    const v = text.trim();
    if (!v) return;
    setText('');
    await save((d) => ({ ...d, chats: { ...d.chats, [key]: [...(d.chats[key] ?? []), { id: uid(), from: who, text: v, at: Date.now() }] } }));
  };
  return (
    <Screen footer={false}>
      <H>{title}</H>
      <Card style={{ minHeight: 280, maxHeight: 460 }}>
        <ScrollView ref={end} style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 8 }}>
          {msgs.length === 0 && <P sub>Nenhuma mensagem ainda. Escreva a primeira.</P>}
          {msgs.map((m) => {
            const mine = m.from === who;
            return (
              <View key={m.id} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '85%', backgroundColor: mine ? t.primary : t.tint, borderRadius: 18, borderWidth: 2, borderColor: t.primary, paddingVertical: 8, paddingHorizontal: 12 }}>
                <Text style={{ color: mine ? t.onPrimary : t.text, fontSize: 15, lineHeight: 21 }}>{m.text}</Text>
                <Text style={{ color: mine ? t.onPrimary : t.sub, fontSize: 11, marginTop: 2 }}>{new Date(m.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</Text>
              </View>
            );
          })}
        </ScrollView>
      </Card>
      <Field label="Mensagem" value={text} onChangeText={setText} multiline onSubmitEditing={send} />
      <Btn title="Enviar" onPress={send} />
      <P sub>Chat de demonstração: as mensagens ficam só neste aparelho até o servidor ser conectado. Não use para urgências: em emergência, ligue 192 (SAMU).</P>
    </Screen>
  );
}
