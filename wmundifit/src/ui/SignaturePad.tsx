import React, { useRef, useState } from 'react';
import { PanResponder, View, Text, Pressable } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from './theme';

/** Assinatura desenhada com o dedo; devolve o caminho SVG (fica só no aparelho). */
export function SignaturePad({ onChange, initial = '' }: { onChange: (svgPath: string) => void; initial?: string }) {
  const t = useTheme();
  const [d, setD] = useState(initial);
  const cur = useRef(initial);
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { cur.current += `M${e.nativeEvent.locationX.toFixed(1)},${e.nativeEvent.locationY.toFixed(1)} `; setD(cur.current); },
    onPanResponderMove: (e) => { cur.current += `L${e.nativeEvent.locationX.toFixed(1)},${e.nativeEvent.locationY.toFixed(1)} `; setD(cur.current); },
    onPanResponderRelease: () => onChange(cur.current),
  })).current;
  return (
    <View>
      <View {...pan.panHandlers} accessibilityLabel="Área para desenhar a assinatura" style={{ height: 140, borderWidth: 1.5, borderColor: t.line, borderRadius: 12, backgroundColor: t.card, overflow: 'hidden' }}>
        <Svg width="100%" height="140"><Path d={d} stroke={t.text} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
      </View>
      <Pressable onPress={() => { cur.current = ''; setD(''); onChange(''); }} accessibilityRole="button" style={{ padding: 10 }}>
        <Text style={{ color: t.accentText, fontWeight: '700' }}>Limpar assinatura</Text>
      </Pressable>
    </View>
  );
}
