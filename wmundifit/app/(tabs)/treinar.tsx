import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, Card, H, H2, P, Btn, Chips, AlertBox } from '../../src/ui/kit';
import { useApp } from '../../src/state/AppState';
import { useTheme } from '../../src/ui/theme';
import { recommend, buildWorkout, ageBandOf } from '../../src/exercises/recommend';
import { GOAL_LABEL, LEVEL_LABEL, GOALS, LEVELS, Goal, Level } from '../../src/exercises/types';
import { screen } from '../../src/profile/health';

export default function Treinar() {
  const t = useTheme();
  const r = useRouter();
  const { form, age } = useApp();
  const [goal, setGoal] = useState<Goal>(form.goal as Goal);
  const [level, setLevel] = useState<Level>(form.level as Level);
  const valid = age >= 10 && age <= 80;
  const minutes = Math.max(10, Math.min(90, form.minutesPerDay || 30));
  const list = useMemo(() => (valid ? recommend({ age, goal, level }) : []), [valid, age, goal, level]);
  const plan = useMemo(() => (valid ? buildWorkout({ age, goal, level, minutes }) : []), [valid, age, goal, level, minutes]);
  const clearance = form.birthDate ? screen(form, age).needsMedicalClearance : false;

  if (!valid) return (<Screen><H>Treinar</H><Card><P>Preencha seu formulário de saúde para receber treinos da sua faixa etária.</P><Btn title="Preencher" onPress={() => r.push('/saude')} /></Card></Screen>);
  return (
    <Screen>
      <H>Treinar</H>
      <P sub>Faixa etária: {ageBandOf(age)} anos</P>
      {clearance && <AlertBox level="atencao" text="Pelo seu formulário, converse com um médico e peça liberação antes de treinar. Vá devagar e pare se sentir qualquer sinal de alerta." />}
      <H2>Objetivo</H2>
      <Chips value={goal} onChange={setGoal} options={GOALS.map((g) => ({ id: g, label: GOAL_LABEL[g] }))} />
      <H2>Nível</H2>
      <Chips value={level} onChange={setLevel} options={LEVELS.map((l) => ({ id: l, label: LEVEL_LABEL[l] }))} />
      <Card>
        <H2>Treino de hoje ({minutes} min)</H2>
        {plan.map((p, i) => <P key={i}>{i + 1}. {p.exercise.name} · {p.sets} série(s)</P>)}
        <Btn title="Iniciar treino" onPress={() => r.push({ pathname: '/treino', params: { goal, level } })} />
      </Card>
      <H2>Biblioteca ({list.length})</H2>
      {list.map((e) => (
        <Pressable key={e.id} onPress={() => r.push({ pathname: '/exercicio/[id]', params: { id: e.id } })} accessibilityRole="button"
          style={{ backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.line, padding: 12 }}>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 16 }}>{e.name}</Text>
          <Text style={{ color: t.sub, fontSize: 13 }}>{e.workSec} s · {e.sets} séries</Text>
        </Pressable>
      ))}
    </Screen>
  );
}
