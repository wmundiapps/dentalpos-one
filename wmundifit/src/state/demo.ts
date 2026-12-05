import { setKv, addMeasurement, addWorkout, listMeasurements } from '../db';
import { requiredDocumentsForAge } from '../legal';
import { setAccepted } from './draft';
import { EMPTY_FORM, HealthForm } from '../profile/health';

/** Dados de exemplo só para demonstração (ficam apenas neste aparelho/navegador). */
export async function seedDemo(name = 'César') {
  const now = new Date();
  const birth = `${now.getFullYear() - 34}-03-12`;
  const form: HealthForm = { ...EMPTY_FORM, birthDate: birth, sex: 'masculino', weightKg: 78, heightCm: 178, goal: 'fit', level: 'definir-corpo',
    minutesPerDay: 45, daysPerWeek: 5, currentActivity: 'intenso', sittingHours: 4, stress: 'medio', sleepHours: 7, waterLiters: 2.5,
    fruitVegDaily: true, climate: 'quente', city: 'Maringá' };
  for (const d of requiredDocumentsForAge(34)) await setAccepted(d.id, d.version);
  await setKv('name', name); await setKv('form', form); await setKv('onboarded', true); await setKv('demo', true);
  if ((await listMeasurements()).length === 0) {
    const day = 86400000;
    for (let i = 13; i >= 0; i--) {
      const at = Date.now() - i * day - 3600000 * (i % 3);
      const w = Math.sin(i * 1.7);
      await addMeasurement({ kind: 'bpm', v1: Math.round(64 + w * 4 + (i % 4)), quality: 0.9, context: 'repouso', note: '', source: 'camera', at });
      await addMeasurement({ kind: 'spo2', v1: Math.round(97 + w), quality: 0.85, context: 'repouso', note: '', source: 'camera', at: at + 60000 });
      if (i % 2 === 0) await addMeasurement({ kind: 'pressao', v1: Math.round(118 + w * 4), v2: Math.round(77 + w * 3), v3: Math.round(66 + w * 3), context: 'repouso', note: '', source: 'manual', at: at + 120000 });
    }
    for (let i = 0; i < 6; i++) await addWorkout(['Treino A — superiores', 'Treino B — inferiores', 'Mobilidade e core'][i % 3], 2400 + i * 120, 8);
  }
}
