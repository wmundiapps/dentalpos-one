import React from 'react';
import { useRouter } from 'expo-router';
import { Screen, Card, Eyebrow, H, H2, P, Btn, Chips } from '../../src/ui/kit';
import { useApp } from '../../src/state/AppState';
import { bmi, bmiLabel, screen, GOALS, LEVELS, PROFESSIONAL_LABEL } from '../../src/profile/health';

export default function Perfil() {
  const { name, form, age, update } = useApp();
  const r = useRouter();
  const b = bmi(form.weightKg, form.heightCm);
  const sc = form.birthDate ? screen(form, age) : null;
  return (
    <Screen>
      <Eyebrow>Seu perfil</Eyebrow>
      <H>{name || 'Meu perfil'}</H>
      <Card>
        <P>Idade: {age || '--'} anos</P>
        <P>Peso: {form.weightKg || '--'} kg · Altura: {form.heightCm || '--'} cm</P>
        {b && <P>IMC: {b}</P>}
        {b && <P sub>{bmiLabel(b, age)}</P>}
        <P sub>Cidade: {form.city || '--'} · Clima: {form.climate}</P>
      </Card>
      <Card>
        <H2>Objetivo</H2>
        <Chips value={form.goal} onChange={(v) => update({ form: { ...form, goal: v } })} options={GOALS.map((g) => ({ id: g.id, label: g.name }))} />
        <H2>Nível</H2>
        <Chips value={form.level} onChange={(v) => update({ form: { ...form, level: v } })} options={LEVELS.map((g) => ({ id: g.id, label: g.name }))} />
        <P sub>{LEVELS.find((l) => l.id === form.level)?.desc}</P>
      </Card>
      {sc && <Card><H2>Equipe recomendada</H2>{sc.team.map((k) => <P key={k}>• {PROFESSIONAL_LABEL[k]}</P>)}</Card>}
      <Btn title="Editar formulário de saúde" onPress={() => r.push('/saude')} />
      <Btn title="Meus exames" onPress={() => r.push('/exames')} />
      <Btn title="Minhas fotos (antes e depois)" onPress={() => r.push('/fotos')} />
      <Btn title="Loja" kind="ghost" onPress={() => r.push('/loja')} />
      <Btn title="Profissionais e chats" kind="ghost" onPress={() => r.push('/rede')} />
      <Btn title="Painel do profissional" kind="ghost" onPress={() => r.push('/painel')} />
      <Btn title="Minha equipe" kind="ghost" onPress={() => r.push('/equipe')} />
      <Btn title="Configurações" kind="ghost" onPress={() => r.push('/config')} />
    </Screen>
  );
}
