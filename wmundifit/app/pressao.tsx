import React, { useState } from 'react';
import { Screen, Card, H2, P, Btn, Field, Chips, AlertBox } from '../src/ui/kit';
import { validateManualBp } from '../src/vitals/bloodPressure';
import { evaluateVitals } from '../src/vitals/alerts';
import { addMeasurement } from '../src/db';
import { useApp } from '../src/state/AppState';
import { readFromCuff } from '../src/vitals/bleBp';
import { importBloodPressure } from '../src/vitals/healthSync';
import { Platform } from 'react-native';

export default function Pressao() {
  const { age } = useApp();
  const [sys, setSys] = useState(''); const [dia, setDia] = useState(''); const [pul, setPul] = useState('');
  const [ctx, setCtx] = useState<'repouso' | 'apos-exercicio' | 'outro'>('repouso');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<{ s: number; d: number } | null>(null);

  const record = async (s: number, d: number, p: number | null, source: string, at = Date.now()) => {
    await addMeasurement({ kind: 'pressao', v1: s, v2: d, v3: p, context: ctx, note, source, at });
    setLast({ s, d });
  };
  const saveManual = async () => {
    const s = Number(sys), d = Number(dia), p = pul ? Number(pul) : null;
    const e = validateManualBp(s, d, p);
    setErr(e ?? ''); if (e) return;
    await record(s, d, p, 'manual'); setMsg('Medição salva no histórico.'); setSys(''); setDia(''); setPul('');
  };
  const bluetooth = async () => {
    setErr(''); setBusy(true);
    try { const r = await readFromCuff(setMsg); await record(r.systolic, r.diastolic, r.pulse, 'bluetooth', r.at?.getTime() ?? Date.now()); setMsg(`Recebido: ${r.systolic}/${r.diastolic} mmHg.`); }
    catch (e: any) { setErr(e?.message ?? 'Não foi possível ler o aparelho. Este recurso exige o app instalado (não funciona no Expo Go).'); }
    setBusy(false);
  };
  const health = async () => {
    setErr(''); setBusy(true);
    try {
      const rows = await importBloodPressure();
      for (const r of rows) await addMeasurement({ kind: 'pressao', v1: r.systolic, v2: r.diastolic, v3: null, context: 'outro', note: '', source: Platform.OS === 'ios' ? 'apple-saude' : 'health-connect', at: r.at });
      setMsg(`${rows.length} medições importadas dos últimos 30 dias.`);
    } catch (e: any) { setErr(e?.message ?? 'Não foi possível importar.'); }
    setBusy(false);
  };
  const verdict = last ? evaluateVitals({ age: age || 30, context: ctx, systolic: last.s, diastolic: last.d }) : null;

  return (
    <Screen>
      <Card>
        <H2>Lançar manualmente</H2>
        <Field label="Sistólica (máxima)" keyboardType="number-pad" value={sys} onChangeText={setSys} />
        <Field label="Diastólica (mínima)" keyboardType="number-pad" value={dia} onChangeText={setDia} />
        <Field label="Pulso (opcional)" keyboardType="number-pad" value={pul} onChangeText={setPul} />
        <Chips value={ctx} onChange={setCtx} options={[{ id: 'repouso', label: 'Em repouso' }, { id: 'apos-exercicio', label: 'Após exercício' }, { id: 'outro', label: 'Outra situação' }]} />
        <Field label="Observação (opcional)" value={note} onChangeText={setNote} />
        <Btn title="Salvar" onPress={saveManual} />
      </Card>
      <Card>
        <H2>Aparelho de braço (Bluetooth)</H2>
        <P sub>Funciona com aparelhos que usam o perfil padrão Blood Pressure Service.</P>
        <Btn title="Receber do aparelho" kind="ghost" onPress={bluetooth} disabled={busy} />
      </Card>
      <Card>
        <H2>{Platform.OS === 'ios' ? 'Apple Saúde' : 'Health Connect'}</H2>
        <P sub>Importa as medições de pressão dos últimos 30 dias, só se você permitir.</P>
        <Btn title="Importar" kind="ghost" onPress={health} disabled={busy} />
      </Card>
      {!!err && <AlertBox level="atencao" text={err} />}
      {!!msg && <P sub>{msg}</P>}
      {verdict?.items.map((i, k) => <AlertBox key={k} level={i.level === 'ok' ? 'atencao' : i.level} text={i.text} />)}
      <P sub>O app não mede pressão pela câmera: use um aparelho de braço validado.</P>
    </Screen>
  );
}
