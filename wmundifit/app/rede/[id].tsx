import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, Card, H, H2, P, Btn, AlertBox } from '../../src/ui/kit';
import { Avatar } from '../../src/ui/Avatar';
import { useTeam, brl, labelOf, hasPaid, roomFor, uid, type Service } from '../../src/team/store';

export default function Profissional() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const r = useRouter();
  const { data, save } = useTeam();
  const [ask, setAsk] = useState<string | null>(null);
  if (!data) return <Screen><P>Carregando...</P></Screen>;
  const p = data.pros.find((x) => x.id === id);
  if (!p) return <Screen><P>Profissional não encontrado.</P></Screen>;
  const paid = data.paid[p.id] ?? [];
  const unlocked = hasPaid(data, p.id);
  const hasVideo = p.services.some((s) => paid.includes(s.id) && s.video);

  const hire = async (s: Service) => {
    await save((d) => {
      const key = `${p.id}:eu`;
      const msgs = d.chats[key] ?? [];
      const first = msgs.length === 0;
      return {
        ...d,
        paid: { ...d.paid, [p.id]: [...new Set([...(d.paid[p.id] ?? []), s.id])] },
        chats: first ? { ...d.chats, [key]: [{ id: uid(), from: 'pro', text: `Olá! Seja bem-vindo(a). Sobre "${s.title}": ${s.instructions}`, at: Date.now() }] } : d.chats,
      };
    });
    setAsk(null);
  };

  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Avatar uri={p.photo} name={p.name} size={112} />
        <H>{p.name}</H>
        <P sub>{labelOf(p)}{p.council ? ` · ${p.council}` : ''}</P>
        <P style={{ fontWeight: '800' }}>{p.students.length} {p.kind === 'personal' ? 'alunos' : 'pacientes'}</P>
      </View>
      {!!p.bio && <Card><P>{p.bio}</P></Card>}
      <H2>Serviços e valores</H2>
      {p.services.length === 0 && <Card><P sub>Este profissional ainda não cadastrou serviços.</P></Card>}
      {p.services.map((s) => (
        <Card key={s.id} tinted={paid.includes(s.id)}>
          <H2>{s.title}</H2>
          <P style={{ fontSize: 22, fontWeight: '800' }}>{brl(s.priceCents)} <P sub>{s.recurring ? 'por mês' : 'pagamento único'}</P></P>
          {s.video && <P sub>Inclui videochamada dentro do app</P>}
          <P>{s.instructions}</P>
          {paid.includes(s.id) ? <P style={{ fontWeight: '800' }}>✓ Contratado</P> : ask === s.id ? (
            <>
              <AlertBox level="atencao" text="O pagamento ainda não está conectado. Nesta versão de demonstração a contratação é de teste e não cobra nada." />
              <Btn title="Confirmar contratação de teste" onPress={() => hire(s)} />
              <Btn title="Cancelar" kind="ghost" onPress={() => setAsk(null)} />
            </>
          ) : <Btn title={s.recurring ? 'Assinar' : 'Contratar'} onPress={() => setAsk(s.id)} />}
        </Card>
      ))}
      <Btn title="Abrir chat" disabled={!unlocked} onPress={() => r.push({ pathname: '/rede/chat', params: { pro: p.id, aluno: 'eu', as: 'aluno' } })} />
      {!unlocked && <P sub>O chat abre para quem contrata um serviço.</P>}
      <Btn title="Consulta por videochamada" kind="ghost" disabled={!hasVideo} onPress={() => r.push({ pathname: '/rede/video', params: { room: roomFor(p.id, 'eu'), title: p.name } })} />
      {unlocked && !hasVideo && <P sub>Contrate um serviço com videochamada para liberar a consulta on-line.</P>}
    </Screen>
  );
}
