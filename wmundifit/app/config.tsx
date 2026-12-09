import React, { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, Card, H2, P, Btn, Chips, Row, Field } from '../src/ui/kit';
import { useApp } from '../src/state/AppState';
import { listConsents, ConsentRow, wipeAll } from '../src/db';
import { ensureNotificationPermission } from '../src/profile/reminders';
import { DEFAULT_CALIBRATION } from '../src/vitals/spo2';
import { DOCUMENTS } from '../src/legal';

export default function Config() {
  const { theme, accent, figStyle, figSex, reminders, calibration, update } = useApp();
  const r = useRouter();
  const [cons, setCons] = useState<ConsentRow[]>([]);
  const [a, setA] = useState(String(calibration.a)); const [b, setB] = useState(String(calibration.b));
  useFocusEffect(useCallback(() => { listConsents().then(setCons); }, []));

  const toggleRem = async (enabled: boolean) => {
    if (enabled && !(await ensureNotificationPermission())) { Alert.alert('Permissão de notificações negada', 'Libere nas configurações do aparelho para receber lembretes.'); return; }
    await update({ reminders: { ...reminders, enabled } });
  };
  const saveCal = async () => {
    const na = Number(a.replace(',', '.')), nb = Number(b.replace(',', '.'));
    if (!isFinite(na) || !isFinite(nb) || na < 80 || na > 130 || nb < 0 || nb > 60) { Alert.alert('Valores inválidos', 'A entre 80 e 130; B entre 0 e 60.'); return; }
    await update({ calibration: { a: na, b: nb } });
  };
  const wipe = () => Alert.alert('Apagar todos os dados?', 'Medições, formulário e aceites serão apagados deste aparelho. Esta ação não pode ser desfeita.', [
    { text: 'Cancelar' },
    { text: 'Apagar tudo', style: 'destructive', onPress: async () => { await wipeAll(); await update({ onboarded: false, name: '' }); r.replace('/onboarding'); } },
  ]);

  return (
    <Screen>
      <Card><H2>Aparência</H2>
        <Chips value={theme} onChange={(v) => update({ theme: v })} options={[{ id: 'auto', label: 'Automático' }, { id: 'claro', label: 'Claro' }, { id: 'escuro', label: 'Escuro' }]} />
      </Card>
      <Card><H2>Cor do app</H2>
        <Chips value={accent} onChange={(v) => update({ accent: v })} options={[{ id: 'verde', label: 'Aqua Néon' }, { id: 'roxo', label: 'Ultravioleta' }, { id: 'lima', label: 'Lima Elétrico' }, { id: 'laser', label: 'Verde Laser' }, { id: 'azul', label: 'Oceano Néon' }]} />
      </Card>
      <Card><H2>Boneco dos exercícios</H2>
        <Chips value={figStyle} onChange={(v) => update({ figStyle: v })} options={[{ id: 'simples', label: 'Simples' }, { id: 'realista', label: 'Realista (músculos)' }]} />
        <Chips value={figSex} onChange={(v) => update({ figSex: v })} options={[{ id: 'auto', label: 'Pelo meu perfil' }, { id: 'masculino', label: 'Masculino' }, { id: 'feminino', label: 'Feminino' }]} />
      </Card>
      <Card><H2>Lembretes</H2>
        <Row label="Receber lembretes" value={reminders.enabled} onChange={toggleRem} />
        <Row label="Lembrete diário de treino" value={reminders.dailyEnabled} onChange={(v) => update({ reminders: { ...reminders, dailyEnabled: v } })} />
        <P sub>Aviso se ficar sem abrir o app por:</P>
        <Chips value={String(reminders.inactivityDays)} onChange={(v) => update({ reminders: { ...reminders, inactivityDays: Number(v) } })} options={[{ id: '2', label: '2 dias' }, { id: '3', label: '3 dias' }, { id: '5', label: '5 dias' }, { id: '7', label: '7 dias' }]} />
        <P sub>Horário do lembrete diário:</P>
        <Chips value={String(reminders.dailyHour)} onChange={(v) => update({ reminders: { ...reminders, dailyHour: Number(v) } })} options={['7', '12', '18', '20'].map((h) => ({ id: h, label: `${h}h` }))} />
      </Card>
      <Card><H2>Curva de calibração da SpO2</H2>
        <P sub>SpO2 estimada = A − B × R. Padrão A = {DEFAULT_CALIBRATION.a}, B = {DEFAULT_CALIBRATION.b}. Altere só se um profissional orientar; a medição continua sendo uma estimativa.</P>
        <Field label="A" keyboardType="decimal-pad" value={a} onChangeText={setA} />
        <Field label="B" keyboardType="decimal-pad" value={b} onChangeText={setB} />
        <Btn title="Salvar calibração" kind="ghost" onPress={saveCal} />
      </Card>
      <Card><H2>Documentos</H2>
        {DOCUMENTS.filter((d) => d.audience !== 'profissionais').map((d) => <Btn key={d.id} title={d.title} kind="ghost" onPress={() => r.push({ pathname: '/documento', params: { id: d.id } })} />)}
        <H2>Meus aceites</H2>
        {cons.length === 0 && <P sub>Nenhum aceite registrado.</P>}
        {cons.map((c, i) => <P key={i} sub>{c.document_id} · v{c.version} · {new Date(c.accepted_at).toLocaleString('pt-BR')} · {c.accepted_by === 'responsavel' ? `responsável: ${c.responsible_name}` : 'titular'}</P>)}
      </Card>
      <Card><H2>Seus dados</H2>
        <P sub>Tudo fica neste aparelho. Nenhum vídeo da câmera é gravado ou enviado. Para exercer seus direitos da LGPD, fale com o encarregado: robsonravel@wmundi.com.</P>
        <Btn title="Apagar todos os meus dados" kind="danger" onPress={wipe} />
      </Card>
    </Screen>
  );
}
