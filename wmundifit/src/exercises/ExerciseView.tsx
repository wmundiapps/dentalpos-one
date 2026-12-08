import React from 'react';
import { useApp } from '../state/AppState';
import { ExerciseFigure } from './ExerciseFigure';
import { RealFigure } from './RealFigure';
import type { Exercise } from './types';

/** Escolhe o boneco conforme a preferência do usuário (simples ou realista, masculino ou feminino). */
export function ExerciseView({ exercise, size, paused }: { exercise: Exercise; size?: number; paused?: boolean }) {
  const { figStyle, figSex, form } = useApp();
  if (figStyle !== 'realista') return <ExerciseFigure exercise={exercise} size={size} paused={paused} />;
  const sex = figSex === 'auto' ? (form.sex === 'feminino' ? 'feminino' : 'masculino') : figSex;
  return <RealFigure exercise={exercise} sex={sex} size={size} paused={paused} />;
}
