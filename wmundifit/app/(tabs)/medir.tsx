import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, useWindowDimensions } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { MeasureSession, SessionState, FrameSampleRGB, DURATION_S } from '../../src/measure/session';
import { CameraSource, CameraInfo } from '../../src/measure/CameraSource';
import { FINGER_MIN_RED_NO_TORCH } from '../../src/measure/session';
import { Waveform } from '../../src/ui/Waveform';
import { qualityLabel } from '../../src/core/ppg';
import { estimateSpo2 } from '../../src/vitals/spo2';
import { evaluateVitals } from '../../src/vitals/alerts';
import { addMeasurement } from '../../src/db';
import { useApp } from '../../src/state/AppState';
import { useTheme } from '../../src/ui/theme';
import { Screen, Card, Eyebrow, P, Btn, Chips, Field, AlertBox } from '../../src/ui/kit';

export default function Medir() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const { calibration, age } = useApp();
  const session = useRef(new MeasureSession()).current;
  const [st, setSt] = useState<SessionState>(session.getState());
  const [active, setActive] = useState(false);
  const [ctx, setCtx] = useState<'repouso' | 'apos-exercicio' | 'outro'>('repouso');
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState(false);
  const [denied, setDenied] = useState(false);
  const [noTorch, setNoTorch] = useState(false);
  const last = useRef(0);
  useEffect(() => { if (!active) return; activateKeepAwakeAsync('medir').catch(() => {}); return () => { deactivateKeepAwake('medir').catch(() => {}); }; }, [active]);

  const onSample = useCallback((s: FrameSampleRGB) => {
    const next = session.feed(s);
    const now = Date.now();
    if (now - last.current > 66 || next.phase === 'concluido') { last.current = now; setSt(next); }
    if (next.phase === 'concluido') setActive(false);
  }, [session]);
  const onInfo = useCallback((i: CameraInfo) => { setNoTorch(!i.torch); session.setMinRed(i.torch ? 100 : FINGER_MIN_RED_NO_TORCH); }, [session]);
  const onDenied = useCallback(() => { setDenied(true); setActive(false); }, []);

  const start = () => {
    setDenied(false); setSaved(false);
    session.reset(); setSt(session.getState()); setActive(true);
  };
  const stop = () => { setActive(false); session.reset(); setSt(session.getState()); };

  const done = st.phase === 'concluido';
  const bpm = done ? st.result!.bpm : null;
  const spo2 = useMemo(() => (done ? (noTorch ? { spo2: null, ratio: null, quality: 0, message: 'A oximetria precisa do flash ligado: use o aplicativo instalado.' } : estimateSpo2(session.getSamples(), calibration)) : null), [done, session, calibration, noTorch]);
  const verdict = useMemo(() => (done ? evaluateVitals({ age: age || 30, context: ctx, bpm, spo2: spo2?.spo2 }) : null), [done, age, ctx, bpm, spo2]);

  const save = async () => {
    const at = Date.now();
    if (bpm) await addMeasurement({ kind: 'bpm', v1: bpm, quality: st.quality, context: ctx, note, source: 'camera', at });
    if (spo2?.spo2) await addMeasurement({ kind: 'spo2', v1: spo2.spo2, quality: spo2.quality, context: ctx, note, source: 'camera-estimativa', at });
    setSaved(true);
  };

  return (
    <Screen>
      <Eyebrow>Batimentos e oxigenação</Eyebrow>
      <Card tinted>
        <P sub>{st.message}</P>
        <Text accessibilityLiveRegion="polite" style={{ color: t.text, fontSize: 56, fontWeight: '800' }}>
          {bpm ?? '--'} <Text style={{ fontSize: 18, color: t.sub }}>bpm</Text>
        </Text>
        <Waveform data={st.wave} color={t.accentText} width={width - 66} />
        <View style={{ height: 8, backgroundColor: t.line, borderRadius: 4 }}>
          <View style={{ height: 8, width: `${Math.round(st.progress * 100)}%`, backgroundColor: t.primary, borderRadius: 4 }} />
        </View>
        <P sub>
          {active ? `${Math.max(0, Math.ceil(DURATION_S * (1 - st.progress)))} s restantes` : done ? `Qualidade do sinal: ${qualityLabel(st.quality)}` : `Duração: ${DURATION_S} s`}
          {st.restarts > 0 && !done ? `  ·  reinícios: ${st.restarts}` : ''}
        </P>
        {done && (
          <View style={{ borderTopWidth: 1, borderTopColor: t.line, paddingTop: 8 }}>
            <P>SpO2 (estimativa): <Text style={{ fontWeight: '800' }}>{spo2?.spo2 ? `${spo2.spo2}%` : '--'}</Text></P>
            <P sub>Estimativa pela câmera; não substitui um oxímetro certificado. {spo2?.spo2 == null ? spo2?.message : ''}</P>
          </View>
        )}
      </Card>

      {denied && <AlertBox level="atencao" text="Sem a permissão da câmera não é possível medir. Libere em Ajustes do aparelho > WMundi Fit > Câmera." />}
      {verdict?.items.map((i, k) => <AlertBox key={k} level={i.level === 'ok' ? 'atencao' : i.level} text={i.text} />)}

      <CameraSource active={active} onSample={onSample} onDenied={onDenied} onInfo={onInfo} />
      {active && noTorch && <AlertBox level="atencao" text="Este aparelho ou navegador não liga o flash. Aponte a câmera traseira para uma luz forte (lâmpada ou janela), cubra a lente com a ponta do dedo e fique bem parado. A medição fica menos precisa; no aplicativo instalado o flash liga sozinho." />}

      {done && !saved && (
        <Card>
          <P>Como foi a medição?</P>
          <Chips value={ctx} onChange={setCtx} options={[{ id: 'repouso', label: 'Em repouso' }, { id: 'apos-exercicio', label: 'Após exercício' }, { id: 'outro', label: 'Outra situação' }]} />
          <Field label="Observação (opcional)" value={note} onChangeText={setNote} />
          <Btn title="Salvar no histórico" onPress={save} />
        </Card>
      )}
      {saved && <P sub>Medição salva no histórico.</P>}
      <Btn title={done ? 'Medir de novo' : active ? 'Cancelar' : 'Começar'} onPress={active ? stop : start} kind={active ? 'ghost' : 'primary'} />
      <P sub>Apoie o cotovelo, respire normalmente e cubra a lente traseira e o flash com a ponta do dedo, sem apertar demais.</P>
    </Screen>
  );
}
