import React from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, Card, Eyebrow, H, H2, P, Btn } from '../../src/ui/kit';
import { Avatar } from '../../src/ui/Avatar';
import { useTeam, KINDS, KIND_LABEL, labelOf } from '../../src/team/store';

export default function Rede() {
  const r = useRouter();
  const { data } = useTeam();
  if (!data) return <Screen><P>Carregando...</P></Screen>;
  return (
    <Screen>
      <Eyebrow>Profissionais</Eyebrow>
      <H>Sua rede de cuidado</H>
      <P sub>Converse com personal, médico, fisioterapeuta, nutricionista e psicólogo. O chat e a videochamada abrem para quem contrata um serviço.</P>
      {KINDS.filter((k) => data.pros.some((p) => p.kind === k)).map((k) => (
        <View key={k} style={{ gap: 12 }}>
          <H2>{KIND_LABEL[k]}</H2>
          {data.pros.filter((p) => p.kind === k).map((p) => (
            <Pressable key={p.id} onPress={() => r.push(`/rede/${p.id}`)} accessibilityRole="button" accessibilityLabel={`${p.name}, ${labelOf(p)}`}>
              <Card>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  <Avatar uri={p.photo} name={p.name} size={64} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <H2>{p.name}</H2>
                    <P sub>{labelOf(p)}{p.council ? ` · ${p.council}` : ''}</P>
                    <P>{p.students.length} {p.kind === 'personal' ? 'alunos' : 'pacientes'}</P>
                  </View>
                </View>
              </Card>
            </Pressable>
          ))}
        </View>
      ))}
      <Btn title="Sou profissional: abrir meu painel" onPress={() => r.push('/painel')} />
    </Screen>
  );
}
