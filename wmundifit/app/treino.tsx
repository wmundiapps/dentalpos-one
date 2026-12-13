import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { Screen, Card, H, H2, P, Btn } from '../src/ui/kit';
import { useApp } from '../src/state/AppState';
import { buildWorkout } from '../src/exercises/recommend';
import { Goal, Level } from '../src/exercises/types';
import { ExerciseFigure } from '../src/exercises/ExerciseFigure';
import { ExerciseView } from '../src/exercises/ExerciseView';
import { addWorkout } from '../src/db';
import { loadExams } from '../src/exams/store';
import { activeFlags } from '../src/exams/rules';
import { applyFlags } from '../src/exams/tags';
import { Flag } from '../src/exams/types';

type Step = { kind: 'trabalho' | 'descanso'; idx: number; set: number; secs: number; byReps: boolean; reps?: number; pair?: number };

export default function Treino() {
  useKeepAwake();
  const { goal, level } = useLocalSearchParams<{ goal: Goal; level: Level }>();
  const { age, form, workMode, restPref, alternate, variant, update } = useApp();
  const r = useRouter();
  const { width } = useWindowDimensions();
  const [flags, setFlags] = useState<Flag[] | null>(null);
  useEffect(() => { loadExams().then((l) => setFlags(activeFlags(l))); }, []);
  const plan = useMemo(
    () => (flags ? applyFlags(buildWorkout({ age, goal, level, minutes: Math.max(10, Math.min(90, form.minutesPerDay || 30)), variant }), flags).kept : []),
    [age, goal, level, form.minutesPerDay, flags, variant],
  );

  // Monta os passos: por repetição (a pessoa toca "Série feita") ou por tempo; descanso sempre cronometrado.
  // Com "alternar", os exercícios vão de dois em dois: A, B, A, B...
  const steps = useMemo<Step[]>(() => {
    const out: Step[] = [];
    const groups: number[][] = [];
    for (let i = 0; i < plan.length; i += alternate ? 2 : 1) groups.push(alternate && i + 1 < plan.length ? [i, i + 1] : [i]);
    groups.forEach((g, gi) => {
      const rounds = Math.max(...g.map((i) => plan[i].sets));
      for (let rd = 0; rd < rounds; rd++) {
        for (const idx of g) {
          const p = plan[idx];
          if (rd >= p.sets) continue;
          const byReps = workMode === 'repeticao' && !!p.reps && !p.holdSec;
          const pair = g.length === 2 ? g.find((x) => x !== idx) : undefined;
          out.push({ kind: 'trabalho', idx, set: rd + 1, secs: p.workSec, byReps, reps: p.reps, pair });
        }
        const last = gi === groups.length - 1 && rd === rounds - 1;
        if (!last) {
          const rest = restPref || Math.max(...g.map((i) => plan[i].restSec));
          out.push({ kind: 'descanso', idx: g[g.length - 1], set: rd + 1, secs: rest, byReps: false });
        }
      }
    });
    return out;
  }, [plan, workMode, restPref, alternate]);

  const [i, setI] = useState(0);
  const [left, setLeft] = useState(steps[0]?.secs ?? 0);
  const [paused, setPaused] = useState(false);
  const [guide, setGuide] = useState(false);
  const total = useRef(0);
  const saved = useRef(false);
  const finished = steps.length > 0 && i >= steps.length;
  const cur = steps[i];
  const manual = !!cur && cur.kind === 'trabalho' && cur.byReps;

  useEffect(() => { if (!finished && steps[i]) setLeft(steps[i].secs); }, [i, steps]);
  useEffect(() => {
    if (finished || paused || manual || !cur) return;
    const id = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [finished, paused, manual, cur, i]);
  useEffect(() => { if (!finished && !manual && cur && left <= 0) setI((k) => k + 1); }, [left]);
  useEffect(() => {
    if (finished || paused || !steps.length) return;
    const id = setInterval(() => { total.current += 1; }, 1000);
    return () => clearInterval(id);
  }, [finished, paused, steps.length]);
  useEffect(() => {
    if (finished && !saved.current) { saved.current = true; addWorkout(`${goal} · ${level}`, total.current, plan.length); }
  }, [finished]);

  if (!flags || !plan.length || flags.includes('suspender-ate-liberacao')) return <Screen><P>{flags ? 'Não há treino seguro para montar agora. Veja seus exames e converse com seu médico.' : 'Carregando...'}</P></Screen>;
  if (finished) return (
    <Screen>
      <H>Treino feito!</H>
      <Card tinted>
        <P>Parabéns por se mexer hoje. Tempo total: {Math.max(1, Math.round(total.current / 60))} min.</P>
        <P sub>Se quiser, meça seus batimentos agora e marque "Após exercício".</P>
      </Card>
      <Btn title="Medir batimentos" onPress={() => r.replace('/(tabs)/medir')} />
      <Btn title="Trocar de treino" kind="ghost" onPress={() => { update({ variant: variant + 1, cycleStart: Date.now() }); r.replace('/(tabs)/treinar'); }} />
      <Btn title="Voltar" kind="ghost" onPress={() => r.replace('/(tabs)/treinar')} />
    </Screen>
  );

  const s = steps[i], p = plan[s.idx];
  const next = steps[i + 1];
  const nextName = next ? plan[next.idx].exercise.name : '';
  const work = s.kind === 'trabalho';
  return (
    <Screen>
      <P sub>Exercício {s.idx + 1} de {plan.length} · série {s.set} de {p.sets}</P>
      <H>{work ? p.exercise.name : 'Descanso'}</H>
      <Card tinted>
        {work && s.byReps ? (
          <>
            <P style={{ fontSize: 64, lineHeight: 76, fontWeight: '800', textAlign: 'center' }}>{s.reps}</P>
            <P style={{ textAlign: 'center', fontSize: 20, fontWeight: '800' }}>repetições</P>
          </>
        ) : (
          <P style={{ fontSize: 64, lineHeight: 76, fontWeight: '800', textAlign: 'center' }}>{Math.max(0, left)}s</P>
        )}
        {work && s.pair !== undefined && <P sub>Depois alterne com: {plan[s.pair].exercise.name}</P>}
        {!work && <P sub>Próximo: {nextName}</P>}
        {work && <P sub>{p.exercise.safety[0]}</P>}
      </Card>
      {work && s.byReps && <Btn title="Série feita" onPress={() => setI(i + 1)} />}
      {(!work || !s.byReps) && <Btn title={paused ? 'Continuar' : 'Pausar'} onPress={() => setPaused(!paused)} />}
      {!work && <Btn title="Pular descanso" kind="ghost" onPress={() => setI(i + 1)} />}
      {work && !s.byReps && <Btn title="Pular série" kind="ghost" onPress={() => setI(i + 1)} />}
      {work && <View style={{ alignItems: 'center' }}><ExerciseFigure exercise={p.exercise} size={Math.min(width - 32, 280)} paused={paused} /></View>}
      {work && <Card><H2>Como fazer</H2>{p.exercise.steps.map((t, k) => <P key={k}>{k + 1}. {t}</P>)}</Card>}
      <Btn title="Finalizar treino (conta como feito)" kind="ghost" onPress={() => setI(steps.length)} />
      <Btn title="Sair sem registrar" kind="danger" onPress={() => r.replace('/(tabs)/treinar')} />
      {work && (
        <>
          <Btn title={guide ? 'Ocultar guia muscular' : 'Ver guia muscular ↓'} kind="ghost" onPress={() => setGuide(!guide)} />
          {guide && <ExerciseView exercise={p.exercise} size={Math.min(width - 32, 300)} paused={paused} />}
        </>
      )}
    </Screen>
  );
}
