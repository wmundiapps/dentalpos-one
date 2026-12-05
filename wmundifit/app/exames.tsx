import React, { useCallback, useState } from 'react';
import { Platform, Alert } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { Screen, Card, Eyebrow, H, H2, P, Btn, Field, Chips, Check, AlertBox } from '../src/ui/kit';
import { Exam, ExamValues, NUMERIC_FIELDS, CATEGORY_FIELDS, FLAG_LABEL, Flag } from '../src/exams/types';
import { evaluateExam } from '../src/exams/rules';
import { analyzeExam, MAX_FILE_BYTES } from '../src/exams/api';
import { loadExams, saveExams } from '../src/exams/store';
import { getAccepted, setAccepted, useDraft } from '../src/state/draft';
import { getDocument } from '../src/legal';

async function toBase64(uri: string): Promise<{ base64: string; size: number }> {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    const base64: string = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] ?? ''); fr.onerror = rej; fr.readAsDataURL(blob); });
    return { base64, size: blob.size };
  }
  const FS = require('expo-file-system');
  const info = await FS.getInfoAsync(uri);
  return { base64: await FS.readAsStringAsync(uri, { encoding: 'base64' }), size: info.size ?? 0 };
}

const emptyDraft = { title: '', notes: '', nums: {} as Record<string, string>, cats: {} as Record<string, string>, lib: '' as string, autoFlags: [] as Flag[], autoAdvice: [] as string[], autoSummary: '', source: 'manual' as Exam['source'] };

export default function Exames() {
  const r = useRouter();
  const [list, setList] = useState<Exam[]>([]);
  const [d, setD] = useDraft('exame', emptyDraft);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [adding, setAdding] = useState(false);
  const DOC = getDocument('consentimento-analise-exames');
  useFocusEffect(useCallback(() => { loadExams().then(setList); getAccepted().then((a) => setConsent(a[DOC.id] === DOC.version)); }, [DOC.id, DOC.version]));

  const pick = async () => {
    setMsg('');
    if (!consent) { r.push({ pathname: '/documento', params: { id: DOC.id, aceitar: '1' } }); return; }
    const res = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    setBusy(true);
    try {
      const { base64, size } = await toBase64(a.uri);
      if (size > MAX_FILE_BYTES) throw new Error('Arquivo grande demais (máximo 4 MB). Tire uma foto menor ou envie só a página principal.');
      const mediaType = a.mimeType ?? (a.name?.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
      const out = await analyzeExam({ base64, mediaType });
      if (!out.legivel) throw new Error('Não consegui ler este exame. Tente uma foto mais nítida ou preencha manualmente.');
      setD((p) => ({ ...p, title: out.titulo, source: 'leitura-automatica', nums: { ...p.nums, ...Object.fromEntries(Object.entries(out.valores).filter(([k]) => NUMERIC_FIELDS.some((f) => f.key === k)).map(([k, v]) => [k, String(v)])) },
        cats: { ...p.cats, ...Object.fromEntries(Object.entries(out.valores).filter(([k]) => CATEGORY_FIELDS.some((f) => f.key === k)).map(([k, v]) => [k, String(v)])) },
        autoFlags: out.restricoes, autoAdvice: out.orientacoes, autoSummary: out.resumo }));
      setMsg('Leitura concluída. Confira e corrija os valores abaixo antes de salvar.');
      setAdding(true);
    } catch (e: any) { setMsg(e?.message ?? 'Erro ao ler o exame.'); }
    setBusy(false);
  };

  const values = (): ExamValues => {
    const v: any = {};
    for (const f of NUMERIC_FIELDS) { const n = Number((d.nums[f.key] ?? '').replace(',', '.')); if ((d.nums[f.key] ?? '') !== '' && isFinite(n)) v[f.key] = n; }
    for (const f of CATEGORY_FIELDS) if (d.cats[f.key]) v[f.key] = d.cats[f.key];
    if (d.cats.liberacaoMedica) v.liberacaoMedica = d.cats.liberacaoMedica;
    return v;
  };
  const preview = evaluateExam(values());

  const save = async () => {
    const v = values();
    if (Object.keys(v).length === 0 && !d.notes.trim()) { setMsg('Preencha pelo menos um valor ou observação.'); return; }
    const ex: Exam = { id: String(Date.now()), createdAt: Date.now(), title: d.title.trim() || 'Exame', source: d.source, values: v, notes: d.notes, autoFlags: d.autoFlags, autoAdvice: d.autoAdvice, autoSummary: d.autoSummary };
    const nl = [ex, ...list]; await saveExams(nl); setList(nl); setD(emptyDraft); setAdding(false); setMsg('Exame salvo. Seus treinos já consideram as restrições.');
  };
  const remove = (id: string) => Alert.alert('Apagar exame?', 'As restrições dele deixam de valer.', [{ text: 'Cancelar' }, { text: 'Apagar', style: 'destructive', onPress: async () => { const nl = list.filter((e) => e.id !== id); await saveExams(nl); setList(nl); } }]);

  return (
    <Screen>
      <Eyebrow>Saúde</Eyebrow>
      <H>Meus exames</H>
      <Card><P sub>Envie a foto ou o PDF de um exame, ou preencha os valores. O app usa isso só para escolher exercícios com mais cuidado e dizer quando falar com seu médico. Não é laudo nem diagnóstico.</P></Card>
      {!adding && (<>
        <Btn title={busy ? 'Lendo o exame...' : 'Enviar foto ou PDF do exame'} onPress={pick} disabled={busy} />
        {!consent && <P sub>Na primeira vez abrimos o consentimento para você ler e aceitar.</P>}
        <Btn title="Preencher valores manualmente" kind="ghost" onPress={() => setAdding(true)} />
      </>)}
      {!!msg && <AlertBox level="atencao" text={msg} />}
      {adding && (<>
        <Card>
          <H2>Novo exame</H2>
          <Field label="Nome do exame (ex.: Check-up 2026)" value={d.title} onChangeText={(s) => setD((p) => ({ ...p, title: s }))} />
          {NUMERIC_FIELDS.map((f) => <Field key={f.key} label={`${f.label}${f.unit ? ` (${f.unit})` : ''}`} keyboardType="decimal-pad" value={d.nums[f.key] ?? ''} onChangeText={(s) => setD((p) => ({ ...p, nums: { ...p.nums, [f.key]: s } }))} />)}
          {CATEGORY_FIELDS.map((f) => (<React.Fragment key={f.key}><P sub>{f.label}</P>
            <Chips value={d.cats[f.key] ?? ''} onChange={(v) => setD((p) => ({ ...p, cats: { ...p.cats, [f.key]: v } }))} options={[{ id: 'normal', label: 'Normal' }, { id: 'alterado', label: 'Alterado' }]} /></React.Fragment>))}
          <P sub>Seu médico liberou exercícios?</P>
          <Chips value={d.cats.liberacaoMedica ?? ''} onChange={(v) => setD((p) => ({ ...p, cats: { ...p.cats, liberacaoMedica: v } }))} options={[{ id: 'sim', label: 'Sim' }, { id: 'com-restricoes', label: 'Com restrições' }, { id: 'nao', label: 'Não' }]} />
          <Field label="Observações ou trecho do laudo (opcional)" value={d.notes} onChangeText={(s) => setD((p) => ({ ...p, notes: s }))} multiline />
        </Card>
        {(preview.flags.length > 0 || d.autoFlags.length > 0) && (
          <Card><H2>Como isso muda seus treinos</H2>
            {[...new Set([...preview.flags, ...d.autoFlags])].map((f) => <P key={f}>• {FLAG_LABEL[f]}</P>)}
            {preview.reasons.map((x, i) => <P key={i} sub>{x.text}</P>)}
            {[...preview.advice, ...d.autoAdvice].map((a, i) => <P key={'a' + i} sub>{a}</P>)}
          </Card>)}
        <Btn title="Salvar exame" onPress={save} />
        <Btn title="Cancelar" kind="ghost" onPress={() => { setAdding(false); }} />
      </>)}
      <H2>Exames salvos</H2>
      {list.length === 0 && <P sub>Nenhum exame ainda.</P>}
      {list.map((e) => { const ev = evaluateExam(e.values); const fl = [...new Set([...ev.flags, ...(e.autoFlags ?? [])])]; return (
        <Card key={e.id}>
          <H2>{e.title}</H2>
          <P sub>{new Date(e.createdAt).toLocaleDateString('pt-BR')} · {e.source === 'manual' ? 'preenchido por você' : 'leitura automática'}</P>
          {fl.length === 0 ? <P>Nenhuma restrição de exercício.</P> : fl.map((f) => <P key={f}>• {FLAG_LABEL[f]}</P>)}
          {ev.reasons.map((x, i) => <P key={i} sub>{x.text}</P>)}
          <Btn title="Apagar" kind="ghost" onPress={() => remove(e.id)} />
        </Card>); })}
    </Screen>
  );
}
