import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, Card, H, H2, P, Btn, Field, Chips, Check, AlertBox } from '../src/ui/kit';
import { useApp } from '../src/state/AppState';
import { useDraft } from '../src/state/draft';
import { CONDITIONS, HealthForm, GOALS, LEVELS, validateForm, screen, bmi, bmiLabel, ageFromBirth, PROFESSIONAL_LABEL } from '../src/profile/health';

const num = (s: string) => Number(s.replace(',', '.')) || 0;

export default function Saude() {
  const { form: saved, update } = useApp();
  const r = useRouter();
  const [dr, setDr] = useDraft('saude', { f: saved, w: saved.weightKg ? String(saved.weightKg) : '', h: saved.heightCm ? String(saved.heightCm) : '' });
  const f = { ...saved, ...dr.f, birthDate: saved.birthDate || dr.f.birthDate };
  const w = dr.w, h = dr.h;
  const setW = (v: string) => setDr((p) => ({ ...p, w: v }));
  const setH = (v: string) => setDr((p) => ({ ...p, h: v }));
  const [errs, setErrs] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const set = <K extends keyof HealthForm>(k: K, v: HealthForm[K]) => setDr((p) => ({ ...p, f: { ...p.f, [k]: v } }));
  const age = ageFromBirth(f.birthDate);
  const full = { ...f, weightKg: num(w), heightCm: num(h) };
  const sc = screen(full, age);

  const save = async () => {
    const e = validateForm(full);
    setErrs(e);
    if (e.length) return;
    await update({ form: full });
    setDone(true);
  };

  if (done) {
    const b = bmi(full.weightKg, full.heightCm);
    return (
      <Screen onBack={() => setDone(false)}>
        <H>Seu resumo</H>
        {b && <Card><P>IMC: {b}</P><P sub>{bmiLabel(b, age)}</P></Card>}
        {sc.needsMedicalClearance && <AlertBox level="atencao" text={`Antes de começar a treinar, converse com um médico e peça liberação. Motivos: ${sc.reasons.join('; ')}.`} />}
        <Card>
          <H2>Sua equipe sugerida</H2>
          {sc.team.map((k) => <P key={k}>• {PROFESSIONAL_LABEL[k]}</P>)}
          <P sub>Recomendamos sempre contar com profissionais assinantes do app para a primeira avaliação.</P>
        </Card>
        <Card><H2>Dicas para o seu clima</H2>{sc.tips.map((t) => <P key={t}>• {t}</P>)}</Card>
        <Btn title="Ver minha equipe" onPress={() => r.push('/equipe')} />
        <Btn title="Ir para meu planejamento" kind="ghost" onPress={() => r.replace('/(tabs)/treinar')} />
      </Screen>
    );
  }
  return (
    <Screen>
      <H>Conte sobre você</H>
      <P sub>Estas respostas ficam no seu aparelho e servem para sugerir treinos e avisar quando buscar um profissional. Não é diagnóstico.</P>
      <Card><H2>Medidas</H2>
        <Field label="Peso (kg)" keyboardType="decimal-pad" value={w} onChangeText={setW} />
        <Field label="Altura (cm)" keyboardType="number-pad" value={h} onChangeText={setH} />
        <P sub>Sexo</P>
        <Chips value={f.sex} onChange={(v) => set('sex', v)} options={[{ id: 'feminino', label: 'Feminino' }, { id: 'masculino', label: 'Masculino' }]} />
      </Card>
      <Card><H2>Objetivo</H2>
        <Chips value={f.goal} onChange={(v) => set('goal', v)} options={GOALS.map((g) => ({ id: g.id, label: g.name }))} />
        <P sub>Nível</P>
        <Chips value={f.level} onChange={(v) => set('level', v)} options={LEVELS.map((g) => ({ id: g.id, label: g.name }))} />
        <Field label="Tempo por dia para treinar (minutos)" keyboardType="number-pad" value={String(f.minutesPerDay)} onChangeText={(s) => set('minutesPerDay', num(s))} />
        <Field label="Dias por semana" keyboardType="number-pad" value={String(f.daysPerWeek)} onChangeText={(s) => set('daysPerWeek', num(s))} />
      </Card>
      <Card><H2>Saúde geral</H2><P sub>Marque o que se aplica a você:</P>
        <Chips multi value={f.conditions} onChange={(v) => set('conditions', v)} options={CONDITIONS.map((c) => ({ id: c.id, label: c.label }))} />
        <Field label="Outras informações importantes (opcional)" value={f.otherNotes} onChangeText={(s) => set('otherNotes', s)} multiline />
      </Card>
      <Card><H2>Alimentação e hábitos</H2>
        <Field label="Refeições por dia" keyboardType="number-pad" value={String(f.mealsPerDay)} onChangeText={(s) => set('mealsPerDay', num(s))} />
        <Field label="Água por dia (litros)" keyboardType="decimal-pad" value={String(f.waterLiters)} onChangeText={(s) => set('waterLiters', num(s))} />
        <Check label="Como frutas e verduras todos os dias" value={f.fruitVegDaily} onChange={(v) => set('fruitVegDaily', v)} />
        <Check label="Como ultraprocessados com frequência" value={f.ultraProcessedOften} onChange={(v) => set('ultraProcessedOften', v)} />
      </Card>
      <Card><H2>Estilo de vida</H2>
        <Field label="Horas de sono por noite" keyboardType="decimal-pad" value={String(f.sleepHours)} onChangeText={(s) => set('sleepHours', num(s))} />
        <Field label="Horas sentado por dia" keyboardType="decimal-pad" value={String(f.sittingHours)} onChangeText={(s) => set('sittingHours', num(s))} />
        <Check label="Fumo" value={f.smoker} onChange={(v) => set('smoker', v)} />
        <P sub>Bebida alcoólica</P>
        <Chips value={f.alcohol} onChange={(v) => set('alcohol', v)} options={[{ id: 'nunca', label: 'Nunca' }, { id: 'raro', label: 'Raramente' }, { id: 'frequente', label: 'Frequente' }]} />
        <P sub>Atividade física hoje</P>
        <Chips value={f.currentActivity} onChange={(v) => set('currentActivity', v)} options={[{ id: 'sedentario', label: 'Sedentário' }, { id: 'leve', label: 'Leve' }, { id: 'moderado', label: 'Moderada' }, { id: 'intenso', label: 'Intensa' }]} />
        <P sub>Estresse no dia a dia</P>
        <Chips value={f.stress} onChange={(v) => set('stress', v)} options={[{ id: 'baixo', label: 'Baixo' }, { id: 'medio', label: 'Médio' }, { id: 'alto', label: 'Alto' }]} />
      </Card>
      <Card><H2>Onde você mora</H2>
        <Field label="Cidade" value={f.city} onChangeText={(s) => set('city', s)} />
        <Chips value={f.climate} onChange={(v) => set('climate', v)} options={[{ id: 'quente', label: 'Mais quente' }, { id: 'frio', label: 'Mais frio' }, { id: 'umido', label: 'Úmido' }, { id: 'seco', label: 'Seco' }, { id: 'temperado', label: 'Temperado' }]} />
      </Card>
      {errs.map((e) => <AlertBox key={e} level="atencao" text={e} />)}
      <Btn title="Salvar e ver resumo" onPress={save} />
    </Screen>
  );
}
