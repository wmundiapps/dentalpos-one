import React, { useCallback, useRef, useState } from 'react';
import { View, Text, Pressable, Platform, useWindowDimensions } from 'react-native';
import { Camera, useCameraDevice, useCameraPermission } from 'react-native-vision-camera';
import { useKeepAwake } from 'expo-keep-awake';
import { MeasureSession, SessionState, FrameSampleRGB, DURATION_S } from '../src/measure/session';
import { useFrameSampler } from '../src/measure/useFrames';
import { Waveform } from '../src/ui/Waveform';
import { LegalFooter } from '../src/ui/LegalFooter';
import { qualityLabel } from '../src/core/ppg';
import { useTheme } from '../src/ui/theme';

export default function Medir() {
  useKeepAwake();
  const t = useTheme();
  const { width } = useWindowDimensions();
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const session = useRef(new MeasureSession()).current;
  const [st, setSt] = useState<SessionState>(session.getState());
  const [active, setActive] = useState(false);
  const last = useRef(0);

  const onSample = useCallback((s: FrameSampleRGB) => {
    const next = session.feed(s);
    const now = Date.now();
    if (now - last.current > 66 || next.phase === 'concluido') { last.current = now; setSt(next); }
    if (next.phase === 'concluido') setActive(false);
  }, [session]);

  const frameProcessor = useFrameSampler(onSample);

  const start = async () => {
    if (!hasPermission && !(await requestPermission())) return; // permissão só quando o usuário toca em medir
    session.reset();
    setSt(session.getState());
    setActive(true);
  };

  const done = st.phase === 'concluido';
  const card = { backgroundColor: t.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: t.line };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, padding: 16 }}>
      <View style={card}>
        <Text style={{ color: t.sub }}>{st.message}</Text>
        <Text accessibilityLiveRegion="polite" style={{ color: t.text, fontSize: 56, fontWeight: '800', marginTop: 4 }}>
          {done ? st.result!.bpm : '--'} <Text style={{ fontSize: 18, color: t.sub }}>bpm</Text>
        </Text>
        <Waveform data={st.wave} color={t.primary} width={width - 66} />
        <View style={{ height: 8, backgroundColor: t.line, borderRadius: 4, marginTop: 8 }}>
          <View style={{ height: 8, width: `${Math.round(st.progress * 100)}%`, backgroundColor: t.primary, borderRadius: 4 }} />
        </View>
        <Text style={{ color: t.sub, marginTop: 6 }}>
          {active ? `${Math.max(0, Math.ceil(DURATION_S * (1 - st.progress)))} s restantes` : done ? `Qualidade do sinal: ${qualityLabel(st.quality)}` : `Duração: ${DURATION_S} s`}
          {st.restarts > 0 && !done ? `  ·  reinícios: ${st.restarts}` : ''}
        </Text>
      </View>

      {device && hasPermission && active && Platform.OS !== 'web' && (
        <Camera style={{ width: 1, height: 1, opacity: 0 }} device={device} isActive={active} torch="on" fps={30}
          frameProcessor={frameProcessor} pixelFormat="yuv" />
      )}

      <Pressable onPress={start} accessibilityRole="button" style={{ backgroundColor: t.primary, padding: 16, borderRadius: 14, marginTop: 16 }}>
        <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700', textAlign: 'center' }}>{done ? 'Medir de novo' : active ? 'Reiniciar' : 'Começar'}</Text>
      </Pressable>
      <Text style={{ color: t.sub, marginTop: 12 }}>Apoie o cotovelo, respire normalmente e cubra a lente e o flash sem apertar demais. A medição é uma estimativa de bem-estar.</Text>
      <View style={{ flex: 1 }} />
      <LegalFooter />
    </View>
  );
}
