import React, { useCallback, useState } from 'react';
import { View, Text, Pressable, Alert, useWindowDimensions } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Screen, Card, Eyebrow, H2, P, Btn, Chips } from '../../src/ui/kit';
import { LineChart } from '../../src/ui/LineChart';
import { listMeasurements, deleteMeasurement } from '../../src/db';
import { Measurement, Kind, Range, series, summary } from '../../src/vitals/stats';
import { buildReportHtml } from '../../src/vitals/report';
import { useApp } from '../../src/state/AppState';
import { useTheme } from '../../src/ui/theme';

const NAMES: Record<Kind, string> = { bpm: 'Batimentos (bpm)', spo2: 'SpO2 estimada (%)', pressao: 'Pressão (mmHg)' };

export default function Historico() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const { name, age } = useApp();
  const [list, setList] = useState<Measurement[]>([]);
  const [kind, setKind] = useState<Kind>('bpm');
  const [range, setRange] = useState<Range>('semana');
  const load = useCallback(() => { listMeasurements().then(setList); }, []);
  useFocusEffect(load);

  const pts = series(list, kind, range);
  const sm = summary(list, kind, range);
  const shown = list.filter((m) => m.kind === kind).slice(0, 50);

  const exportPdf = async () => {
    const html = buildReportHtml({ name, age, list });
    const { uri } = await Print.printToFileAsync({ html });
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Compartilhar relatório' });
    else Alert.alert('Compartilhamento indisponível neste aparelho.');
  };
  const del = (id: number) => Alert.alert('Apagar medição?', 'Esta ação não pode ser desfeita.', [{ text: 'Cancelar' }, { text: 'Apagar', style: 'destructive', onPress: () => deleteMeasurement(id).then(load) }]);

  return (
    <Screen>
      <Eyebrow>Sua evolução</Eyebrow>
      <Chips value={kind} onChange={setKind} options={[{ id: 'bpm', label: 'Batimentos' }, { id: 'spo2', label: 'SpO2' }, { id: 'pressao', label: 'Pressão' }]} />
      <Chips value={range} onChange={setRange} options={[{ id: 'dia', label: 'Dia' }, { id: 'semana', label: 'Semana' }, { id: 'mes', label: 'Mês' }]} />
      <Card>
        <H2>{NAMES[kind]}</H2>
        <LineChart points={pts} width={width - 66} label={NAMES[kind]} second={kind === 'pressao'} />
        {sm && <P sub>Mínimo {sm.min} · Média {sm.avg} · Máximo {sm.max} · {sm.n} medições{kind === 'pressao' ? ' (sistólica)' : ''}</P>}
        {kind === 'pressao' && <P sub>Linha verde: sistólica · linha amarela: diastólica</P>}
      </Card>
      <Btn title="Exportar PDF para o médico ou clínica" onPress={exportPdf} disabled={list.length === 0} />
      <H2>Registros</H2>
      {shown.length === 0 && <P sub>Nenhuma medição ainda. Use a aba Medir ou Pressão.</P>}
      {shown.map((m) => (
        <Pressable key={m.id} onLongPress={() => del(m.id!)} accessibilityHint="Segure para apagar" style={{ backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.line, padding: 12 }}>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 16 }}>{m.kind === 'pressao' ? `${m.v1}/${m.v2} mmHg${m.v3 ? ` · pulso ${m.v3}` : ''}` : m.kind === 'spo2' ? `${m.v1}% (estimativa)` : `${m.v1} bpm`}</Text>
          <Text style={{ color: t.sub, fontSize: 13 }}>{new Date(m.at).toLocaleString('pt-BR')} · {m.context}{m.note ? ` · ${m.note}` : ''}</Text>
        </Pressable>
      ))}
    </Screen>
  );
}
