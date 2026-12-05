import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Link, useFocusEffect, useRouter } from 'expo-router';
import { Screen, Card, H, H2, P, Btn, AlertBox } from '../../src/ui/kit';
import { useApp } from '../../src/state/AppState';
import { listMeasurements } from '../../src/db';
import { Measurement } from '../../src/vitals/stats';
import { evaluateVitals } from '../../src/vitals/alerts';
import { screen } from '../../src/profile/health';
import { LEGAL_FOOTER } from '../../src/core/constants';

export default function Inicio() {
  const { name, form, age } = useApp();
  const r = useRouter();
  const [list, setList] = useState<Measurement[]>([]);
  useFocusEffect(useCallback(() => { listMeasurements().then(setList); }, []));
  const lastOf = (k: Measurement['kind']) => list.find((m) => m.kind === k);
  const bpm = lastOf('bpm'), sp = lastOf('spo2'), pr = lastOf('pressao');
  const verdict = evaluateVitals({ age: age || 30, bpm: bpm?.context === 'repouso' ? bpm.v1 : null, spo2: sp?.v1, systolic: pr?.v1, diastolic: pr?.v2 });
  const sc = form.birthDate ? screen(form, age) : null;

  return (
    <Screen>
      <H>Olá{name ? `, ${name}` : ''}!</H>
      <Card><P style={{ fontWeight: '700' }}>{LEGAL_FOOTER}</P></Card>
      {!form.weightKg && <Card><P>Complete seu formulário de saúde para receber treinos adequados.</P><Btn title="Preencher agora" onPress={() => r.push('/saude')} /></Card>}
      {sc?.needsMedicalClearance && <AlertBox level="atencao" text="Antes de treinar, converse com um médico e peça liberação (informações do seu formulário)." />}
      {verdict.items.map((i, k) => <AlertBox key={k} level={i.level === 'ok' ? 'atencao' : i.level} text={i.text} />)}
      <Card>
        <H2>Últimas medições</H2>
        <P>Batimentos: {bpm ? `${bpm.v1} bpm` : '--'}</P>
        <P>SpO2 (estimativa): {sp ? `${sp.v1}%` : '--'}</P>
        <P>Pressão: {pr ? `${pr.v1}/${pr.v2} mmHg` : '--'}</P>
      </Card>
      <Btn title="Medir batimentos e SpO2" onPress={() => r.push('/(tabs)/medir')} />
      <Btn title="Registrar pressão arterial" kind="ghost" onPress={() => r.push('/pressao')} />
      <Btn title="Treinar hoje" kind="ghost" onPress={() => r.push('/(tabs)/treinar')} />
      <Btn title="Meus exames" kind="ghost" onPress={() => r.push('/exames')} />
      <Btn title="Minha equipe de profissionais" kind="ghost" onPress={() => r.push('/equipe')} />
      <Btn title="Quando procurar ajuda" kind="ghost" onPress={() => r.push('/alertas')} />
    </Screen>
  );
}
