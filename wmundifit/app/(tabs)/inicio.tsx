import React, { useCallback, useState } from 'react';
import { View, Text } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { AdBanner } from '../../src/ui/AdBanner';
import { Screen, Card, Eyebrow, H, P, Btn, AlertBox, NavCard } from '../../src/ui/kit';
import { useApp } from '../../src/state/AppState';
import { useTheme } from '../../src/ui/theme';
import { listMeasurements } from '../../src/db';
import { Measurement } from '../../src/vitals/stats';
import { evaluateVitals } from '../../src/vitals/alerts';
import { screen } from '../../src/profile/health';
import { LEGAL_FOOTER } from '../../src/core/constants';

export default function Inicio() {
  const { name, form, age } = useApp();
  const t = useTheme();
  const r = useRouter();
  const [list, setList] = useState<Measurement[]>([]);
  useFocusEffect(useCallback(() => { listMeasurements().then(setList); }, []));
  const lastOf = (k: Measurement['kind']) => list.find((m) => m.kind === k);
  const bpm = lastOf('bpm'), sp = lastOf('spo2'), pr = lastOf('pressao');
  const verdict = evaluateVitals({ age: age || 30, bpm: bpm?.context === 'repouso' ? bpm.v1 : null, spo2: sp?.v1, systolic: pr?.v1, diastolic: pr?.v2 });
  const sc = form.birthDate ? screen(form, age) : null;
  const stat = (label: string, v: string) => (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={{ color: t.sub, fontSize: 12, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase' }}>{label}</Text>
      <Text style={{ color: t.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.4 }}>{v}</Text>
    </View>
  );

  return (
    <Screen>
      <Card style={{ padding: 24, gap: 12 }} tinted waves>
        <Eyebrow>WMundi Fit</Eyebrow>
        <H>{name ? `${name}, seu bem-estar com acompanhamento.` : 'Seu bem-estar com acompanhamento.'}</H>
        <P sub>Exercícios para a sua idade e objetivo, medições pela câmera e uma equipe de profissionais ao seu lado.</P>
        <Btn title="Medir batimentos" onPress={() => r.push('/(tabs)/medir')} />
      </Card>
      <Card>
        <Eyebrow>Últimas medições</Eyebrow>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
          {stat('Batimentos', bpm ? `${bpm.v1}` : '--')}
          {stat('SpO2 estimada', sp ? `${sp.v1}%` : '--')}
          {stat('Pressão', pr ? `${pr.v1}/${pr.v2}` : '--')}
        </View>
      </Card>
      <AdBanner />
      {!form.weightKg && <NavCard eyebrow="Primeiro passo" title="Formulário de saúde" desc="Conte sobre você para receber treinos adequados." onPress={() => r.push('/saude')} tinted />}
      {sc?.needsMedicalClearance && <AlertBox level="atencao" text="Antes de treinar, converse com um médico e peça liberação (informações do seu formulário)." />}
      {verdict.items.map((i, k) => <AlertBox key={k} level={i.level === 'ok' ? 'atencao' : i.level} text={i.text} />)}
      <NavCard eyebrow="Disponível agora" title="Treinar hoje" desc="Treino do dia, por faixa etária e objetivo, com a figura dos músculos." onPress={() => r.push('/(tabs)/treinar')} tinted />
      <NavCard eyebrow="Acompanhe" title="Pressão arterial" desc="Lance manualmente, receba do aparelho de braço ou importe da Saúde." onPress={() => r.push('/pressao')} />
      <NavCard eyebrow="Seus exames" title="Exames e restrições" desc="Envie ou preencha seus exames e veja o que ajustar nos treinos." onPress={() => r.push('/exames')} />
      <NavCard eyebrow="Evolução" title="Fotos antes e depois" desc="Guarde suas fotos com privacidade e acompanhe o resultado. Divulgação só se você autorizar." onPress={() => r.push('/fotos')} />
      <NavCard eyebrow="Chat e vídeo" title="Profissionais e chats" desc="Personal, médico, fisioterapeuta, nutricionista e psicólogo: converse, receba instruções e faça consultas por vídeo." onPress={() => r.push('/rede')} tinted />
      <NavCard eyebrow="Compre" title="Loja WMundi Fit" desc="Roupas, suplementos, barras, natação e acessórios de treino." onPress={() => r.push('/loja')} tinted />
      <NavCard eyebrow="Equipe" title="Primeira avaliação" desc="Peça a primeira avaliação com um profissional da rede." onPress={() => r.push('/equipe')} />
      <NavCard eyebrow="Segurança" title="Quando procurar ajuda" desc="Sinais de alerta e telefones de emergência." onPress={() => r.push('/alertas')} />
      <Text style={{ color: t.sub, fontSize: 12, textAlign: 'center', paddingHorizontal: 12 }}>{LEGAL_FOOTER}</Text>
    </Screen>
  );
}
