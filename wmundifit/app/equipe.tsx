import React, { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { Screen, Card, Eyebrow, H, H2, P, Btn, Chips, AlertBox } from '../src/ui/kit';
import { useApp } from '../src/state/AppState';
import { screen, PROFESSIONAL_LABEL, Professional } from '../src/profile/health';
import { searchProfessionals, requestEvaluation, PublicProfessional } from '../src/pro/api';
import { Mode } from '../src/pro/types';

const brl = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default function Equipe() {
  const { form, age, name } = useApp();
  const r = useRouter();
  const team = screen(form, age || 30).team;
  const [kind, setKind] = useState<Professional>(team[0] ?? 'educador_fisico');
  const [mode, setMode] = useState<Mode>('online');
  const [pros, setPros] = useState<PublicProfessional[] | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { setPros(null); searchProfessionals({ city: mode === 'presencial' ? form.city : undefined, kind, mode }).then(setPros).catch(() => setPros([])); }, [kind, mode, form.city]);

  const ask = async (p?: PublicProfessional) => {
    const res = await requestEvaluation({ studentName: name || 'Aluno', city: form.city || 'não informada', kind, mode, professionalId: p?.id });
    setMsg('queued' in res && res.queued ? 'Pedido guardado. Será enviado assim que houver conexão com a rede de profissionais.' : 'Pedido enviado. O profissional entrará em contato pelo app.');
  };

  return (
    <Screen>
      <Eyebrow>Equipe</Eyebrow>
      <H>Sua equipe</H>
      <Card>
        <P>Recomendamos acompanhamento de profissionais assinantes do app. A primeira avaliação (presencial ou on-line) é coberta por uma parte da primeira parcela das mensalidades.</P>
        <P sub>Só enviamos seu nome, cidade e o tipo de profissional escolhido. Seus dados de saúde não saem do aparelho.</P>
      </Card>
      <H2>Sugeridos para você</H2>
      <Chips value={kind} onChange={setKind} options={(['educador_fisico', 'medico', 'nutricionista', 'fisioterapeuta'] as Professional[]).map((k) => ({ id: k, label: PROFESSIONAL_LABEL[k] + (team.includes(k) ? ' ★' : '') }))} />
      <Chips value={mode} onChange={setMode} options={[{ id: 'online', label: 'On-line' }, { id: 'presencial', label: 'Presencial' }]} />
      {pros === null && <P sub>Buscando profissionais...</P>}
      {pros?.length === 0 && <Card><P>Ainda não há profissionais listados para esta busca.</P><Btn title="Pedir primeira avaliação mesmo assim" onPress={() => ask()} /></Card>}
      {pros?.map((p) => (
        <Card key={p.id}>
          <H2>{p.name}</H2>
          <P sub>{PROFESSIONAL_LABEL[p.kind]} · {p.council} · {p.city}/{p.state}</P>
          <P>Primeira avaliação: {brl(p.firstEvaluationCents)}</P>
          <Btn title="Pedir primeira avaliação" onPress={() => ask(p)} />
        </Card>
      ))}
      {!!msg && <AlertBox level="atencao" text={msg} />}
      <Btn title="Ir para meu planejamento" onPress={() => r.replace('/(tabs)/treinar')} />
      <Btn title="Sou profissional e quero participar" kind="ghost" onPress={() => r.push('/profissional')} />
    </Screen>
  );
}
