import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { Screen, Card, H, H2, P, Btn } from '../src/ui/kit';
import { useApp } from '../src/state/AppState';
import { buildWorkout } from '../src/exercises/recommend';
import { Goal, Level } from '../src/exercises/types';
import { ExerciseFigure } from '../src/exercises/ExerciseFigure';
import { addWorkout } from '../src/db';
import { loadExams } from '../src/exams/store';
import { activeFlags } from '../src/exams/rules';
import { applyFlags } from '../src/exams/tags';
import { Flag } from '../src/exams/types';

type Step = { kind: 'trabalho' | 'descanso'; idx: number; set: number; secs: number };

export default function Treino() {
  useKeepAwake();
  const { goal, level } = useLocalSearchParams<{ goal: Goal; level: Level }>();
  const { age, form } = useApp();
  const r = useRouter();
  const { width } = useWindowDimensions();
  const [flags, setFlags] = useState<Flag[] | null>(null);
  useEffect(() => { loadExams().then((l) => setFlags(activeFlags(l))); }, []);
  const plan = useMemo(() => (flags ? applyFlags(buildWorkout({ age, goal, level, minutes: Math.max(10, Math.min(90, form.minutesPerDay || 30)) }), flags).kept : []), [age, goal, level, form.minutesPerDay, flags]);
  const steps = useMemo<Step[]>(() => plan.flatMap((p, idx) => Array.from({ length: p.sets }).flatMap((_, s) => [
    { kind: 'trabalho' as const, idx, set: s + 1, secs: p.exercise.workSec },
    ...(s < p.sets - 1 || idx < plan.length - 1 ? [{ kind: 'descanso' as const, idx, set: s + 1, secs: p.exercise.restSec }] : []),
  ])), [plan]);
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(steps[0]?.secs ?? 0);
  const [paused, setPaused] = useState(false);
  const total = useRef(0);
  const finished = i >= steps.length;

  useEffect(() => {
    if (finished || paused) return;
    const id = setInterval(() => {
      total.current += 1;
      setLeft((s) => {
        if (s > 1) return s - 1;
        setI((k) => k + 1);
        return 0;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [finished, paused]);
  useEffect(() => { if (!finished && left === 0) setLeft(steps[i].secs); }, [i, left, finished, steps]);
  useEffect(() => { if (finished && steps.length) addWorkout(`${goal} · ${level}`, total.current, plan.length); }, [finished]);

  if (!flags || !plan.length || flags.includes('suspender-ate-liberacao')) return <Screen><P>{flags ? 'Não há treino seguro para montar agora. Veja seus exames e converse com seu médico.' : 'Carregando...'}</P></Screen>;
  if (finished) return (
    <Screen>
      <H>Treino concluído!</H>
      <Card><P>Parabéns por se mexer hoje. Tempo total: {Math.round(total.current / 60)} min.</P><P sub>Se quiser, meça seus batimentos agora e marque "Após exercício".</P></Card>
      <Btn title="Medir batimentos" onPress={() => r.replace('/(tabs)/medir')} />
      <Btn title="Voltar" kind="ghost" onPress={() => r.replace('/(tabs)/treinar')} />
    </Screen>
  );
  const s = steps[i], p = plan[s.idx];
  return (
    <Screen>
      <P sub>Exercício {s.idx + 1} de {plan.length} · série {s.set} de {p.sets}</P>
      <H>{s.kind === 'trabalho' ? p.exercise.name : 'Descanso'}</H>
      {s.kind === 'trabalho' && <ExerciseFigure exercise={p.exercise} size={Math.min(width - 32, 300)} paused={paused} />}
      <Card>
        <P style={{ fontSize: 56, fontWeight: '800', textAlign: 'center' }} >{left}s</P>
        {s.kind === 'descanso' && <P sub>Próximo: {plan[Math.min(s.idx + (s.set >= p.sets ? 1 : 0), plan.length - 1)].exercise.name}</P>}
        {s.kind === 'trabalho' && <P sub>{p.exercise.safety[0]}</P>}
      </Card>
      <Btn title={paused ? 'Continuar' : 'Pausar'} onPress={() => setPaused(!paused)} />
      <Btn title="Pular" kind="ghost" onPress={() => { setI(i + 1); setLeft(steps[i + 1]?.secs ?? 0); }} />
      <Btn title="Encerrar treino" kind="danger" onPress={() => r.replace('/(tabs)/treinar')} />
    </Screen>
  );
}
