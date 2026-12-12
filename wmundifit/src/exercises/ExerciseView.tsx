import React, { useState } from 'react';
import { View } from 'react-native';
import { useApp } from '../state/AppState';
import { Chips, P } from '../ui/kit';
import { AnatomyFigure } from './AnatomyFigure';
import { bestView, type View as BodyView } from './anatomy';
import { ExerciseFigure } from './ExerciseFigure';
import type { Exercise } from './types';

/** Escolhe o boneco conforme a preferência: simples (animado) ou anatômico realista, masculino ou feminino. */
export function ExerciseView({ exercise, size = 300, paused }: { exercise: Exercise; size?: number; paused?: boolean }) {
  const { figStyle, figSex, form } = useApp();
  const auto = bestView([...exercise.muscles.primary, ...exercise.muscles.secondary.slice(0, 1)]);
  const [pick, setPick] = useState<BodyView | null>(null);
  if (figStyle !== 'realista') return <ExerciseFigure exercise={exercise} size={size} paused={paused} />;
  const sex = figSex === 'auto' ? (form.sex === 'feminino' ? 'feminino' : 'masculino') : figSex;
  const view = pick ?? auto;
  return (
    <View style={{ gap: 12, alignItems: 'center' }}>
      <AnatomyFigure exercise={exercise} sex={sex} view={view} size={size} paused={paused} />
      <Chips value={view} onChange={(v) => setPick(v)} options={[{ id: 'frente', label: 'Frente' }, { id: 'costas', label: 'Costas' }]} />
      <P sub>Movimento do exercício</P>
      <ExerciseFigure exercise={exercise} size={Math.round(size * 0.62)} paused={paused} legend={false} />
    </View>
  );
}
