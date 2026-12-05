import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, Card, Eyebrow, H, H2, P, Btn, Chips, AlertBox } from '../../src/ui/kit';
import { useApp } from '../../src/state/AppState';
import { useTheme } from '../../src/ui/theme';
import { recommend, buildWorkout, ageBandOf } from '../../src/exercises/recommend';
import { GOAL_LABEL, LEVEL_LABEL, GOALS, LEVELS, Goal, Level } from '../../src/exercises/types';
import { screen } from '../../src/profile/health';
import { loadExams } from '../../src/exams/store';
import { activeFlags, activeReasons } from '../../src/exams/rules';
import { applyFlags } from '../../src/exams/tags';
import { FLAG_LABEL, Flag } from '../../src/exams/types';
import { useFocusEffect } from 'expo-router';

export default function Treinar() {
  const t = useTheme();
  const r = useRouter();
  const { form, age } = useApp();
  const [goal, setGoal] = useState<Goal>(form.goal as Goal);
  const [level, setLevel] = useState<Level>(form.level as Level);
  const valid = age >= 10 && age <= 80;
  const minutes = Math.max(10, Math.min(90, form.minutesPerDay || 30));
  const [flags, setFlags] = useState<Flag[]>([]);
  const [reasons, setReasons] = useState<string[]>([]);
  useFocusEffect(useCallback(() => { loadExams().then((l) => { setFlags(activeFlags(l)); setReasons([...new Set(activeReasons(l).map((x) => x.text))]); }); }, []));
  const suspended = flags.includes('suspender-ate-liberacao');
  const base = useMemo(() => (valid ? recommend({ age, goal, level }) : []), [valid, age, goal, level]);
  const rawPlan = useMemo(() => (valid ? buildWorkout({ age, goal, level, minutes }) : []), [valid, age, goal, level, minutes]);
  const { kept: list, removed } = useMemo(() => applyFlags(base, flags), [base, flags]);
  const plan = useMemo(() => applyFlags(rawPlan, flags).kept, [rawPlan, flags]);
  const clearance = form.birthDate ? screen(form, age).needsMedicalClearance : false;

  if (!valid) return (<Screen><Eyebrow>Seu plano</Eyebrow>
      <H>Treinar</H><Card><P>Preencha seu formulário de saúde para receber treinos da sua faixa etária.</P><Btn title="Preencher" onPress={() => r.push('/saude')} /></Card></Screen>);
  return (
    <Screen>
      <Eyebrow>Seu plano</Eyebrow>
      <H>Treinar</H>
      <P sub>Faixa etária: {ageBandOf(age)} anos</P>
      {clearance && <AlertBox level="atencao" text="Pelo seu formulário, converse com um médico e peça liberação antes de treinar. Vá devagar e pare se sentir qualquer sinal de alerta." />}
      {flags.length > 0 && (
        <Card>
          <H2>Cuidados dos seus exames</H2>
          {flags.map((f) => <P key={f}>• {FLAG_LABEL[f]}</P>)}
          {reasons.slice(0, 3).map((x, i) => <P key={i} sub>{x}</P>)}
          {removed.length > 0 && <P sub>{removed.length} exercícios foram retirados da sua lista por segurança.</P>}
          <Btn title="Ver meus exames" kind="ghost" onPress={() => r.push('/exames')} />
        </Card>)}
      {suspended && <AlertBox level="procure-ajuda" text="Seus exames indicam que você deve falar com seu médico antes de treinar. Os treinos ficam bloqueados até você atualizar os exames com a liberação." />}
      <Eyebrow>Objetivo</Eyebrow>
      <Chips value={goal} onChange={setGoal} options={GOALS.map((g) => ({ id: g, label: GOAL_LABEL[g] }))} />
      <Eyebrow>Nível</Eyebrow>
      <Chips value={level} onChange={setLevel} options={LEVELS.map((l) => ({ id: l, label: LEVEL_LABEL[l] }))} />
      <Card>
        <H2>Treino de hoje ({minutes} min)</H2>
        {plan.map((p, i) => <P key={i}>{i + 1}. {p.exercise.name} · {p.sets} série(s)</P>)}
        <Btn title="Iniciar treino" disabled={suspended || plan.length === 0} onPress={() => r.push({ pathname: '/treino', params: { goal, level } })} />
      </Card>
      <H2>Biblioteca ({suspended ? 0 : list.length})</H2>
      {(suspended ? [] : list).map((e) => (
        <Pressable key={e.id} onPress={() => r.push({ pathname: '/exercicio/[id]', params: { id: e.id } })} accessibilityRole="button"
          style={{ backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.line, padding: 12 }}>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 16 }}>{e.name}</Text>
          <Text style={{ color: t.sub, fontSize: 13 }}>{e.workSec} s · {e.sets} séries</Text>
        </Pressable>
      ))}
    </Screen>
  );
}
