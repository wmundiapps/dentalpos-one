import React, { useEffect, useRef, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';
import { Screen, Card, H, H2, P, Btn, Chips } from '../../src/ui/kit';
import { useApp } from '../../src/state/AppState';
import { CATALOG } from '../../src/exercises/catalog';
import { ExerciseFigure } from '../../src/exercises/ExerciseFigure';
import { ExerciseView } from '../../src/exercises/ExerciseView';
import { BodyMap } from '../../src/exercises/BodyMap';
import { MUSCLE_LABEL } from '../../src/exercises/muscles';

export default function Detalhe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const e = CATALOG.find((x) => x.id === id);
  const { width } = useWindowDimensions();
  const { figStyle, figSex, update } = useApp();
  const [left, setLeft] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  if (!e) return <Screen><P>Exercício não encontrado.</P></Screen>;
  const start = () => {
    if (timer.current) clearInterval(timer.current);
    setLeft(e.workSec);
    timer.current = setInterval(() => setLeft((s) => { if (s === null || s <= 1) { if (timer.current) clearInterval(timer.current); return 0; } return s - 1; }), 1000);
  };
  return (
    <Screen>
      <H>{e.name}</H>
      <Card>
        <H2>Tempo</H2>
        <P>{e.sets} série(s) de {e.workSec} s{e.reps ? ` (${e.reps} repetições)` : ''} · descanso {e.restSec} s</P>
        <P style={{ fontSize: 34, fontWeight: '800' }}>{left === null ? '--' : left === 0 ? 'Feito!' : `${left} s`}</P>
        <Btn title={left === null || left === 0 ? 'Iniciar cronômetro' : 'Reiniciar'} onPress={start} />
      </Card>
      <Card><H2>Veja o movimento</H2><View style={{ alignItems: 'center' }}><ExerciseFigure exercise={e} size={Math.min(width - 60, 300)} /></View></Card>
      <Card><H2>Como fazer</H2><P>{e.description}</P>{e.steps.map((s, i) => <P key={i}>{i + 1}. {s}</P>)}</Card>
      <Card><H2>Segurança</H2>{e.safety.map((s, i) => <P key={i}>• {s}</P>)}<P sub>Pare se sentir dor, tontura ou falta de ar fora do normal.</P></Card>
      <Card><H2>Guia muscular</H2>
        <ExerciseView exercise={e} size={Math.min(width - 90, 300)} />
        <Chips value={figStyle} onChange={(v) => update({ figStyle: v })} options={[{ id: 'simples', label: 'Simples' }, { id: 'realista', label: 'Realista' }]} />
        {figStyle === 'realista' && <Chips value={figSex} onChange={(v) => update({ figSex: v })} options={[{ id: 'auto', label: 'Pelo perfil' }, { id: 'masculino', label: 'Masculino' }, { id: 'feminino', label: 'Feminino' }]} />}
        <BodyMap muscles={e.muscles} />
        <P>Principais: {e.muscles.primary.map((m) => MUSCLE_LABEL[m]).join(', ')}</P>
        {e.muscles.secondary.length > 0 && <P sub>Auxiliares: {e.muscles.secondary.map((m) => MUSCLE_LABEL[m]).join(', ')}</P>}
      </Card>
    </Screen>
  );
}
