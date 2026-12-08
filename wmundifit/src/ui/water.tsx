import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Path, Defs, RadialGradient, Stop, Rect } from 'react-native-svg';
import { useTheme } from './theme';

const nd = Platform.OS !== 'web';

/** Ondas animadas que sobem do rodapé de um cartão, como o nível da água. */
export function Waves({ height = 46 }: { height?: number }) {
  const t = useTheme();
  const x1 = useRef(new Animated.Value(0)).current;
  const x2 = useRef(new Animated.Value(0)).current;
  const x3 = useRef(new Animated.Value(0)).current;
  const [w, setW] = React.useState(300);
  useEffect(() => {
    const run = (v: Animated.Value, ms: number, rev: boolean) =>
      Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: nd })).start();
    run(x1, 9000, false); run(x2, 13000, true); run(x3, 6500, false);
  }, [x1, x2, x3]);
  const layer = (v: Animated.Value, color: string, amp: number, base: number, op: number, rev: boolean) => {
    const d = `M0 ${base} C ${w * 0.125} ${base - amp}, ${w * 0.25} ${base - amp}, ${w * 0.5} ${base} S ${w * 0.875} ${base + amp}, ${w} ${base} S ${w * 1.375} ${base - amp}, ${w * 1.5} ${base} S ${w * 1.875} ${base + amp}, ${w * 2} ${base} V${height} H0 Z`;
    const tx = v.interpolate({ inputRange: [0, 1], outputRange: rev ? [-w, 0] : [0, -w] });
    return (
      <Animated.View style={{ position: 'absolute', left: 0, bottom: 0, width: w * 2, height, opacity: op, transform: [{ translateX: tx }] }}>
        <Svg width={w * 2} height={height}><Path d={d} fill={color} /></Svg>
      </Animated.View>
    );
  };
  return (
    <View pointerEvents="none" onLayout={(e) => setW(Math.max(120, e.nativeEvent.layout.width))} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height, overflow: 'hidden' }}>
      {layer(x3, t.c, 8, height * 0.45, 0.35, false)}
      {layer(x1, t.b, 9, height * 0.55, 0.6, false)}
      {layer(x2, t.primary, 8, height * 0.7, 0.9, true)}
    </View>
  );
}

/** Bolhas que sobem devagar pelo fundo. */
function Bubble({ left, size, delay, dur, h }: { left: number; size: number; delay: number; dur: number; h: number }) {
  const t = useTheme();
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(y, { toValue: 1, duration: dur, easing: Easing.in(Easing.quad), useNativeDriver: nd }),
      Animated.timing(y, { toValue: 0, duration: 0, useNativeDriver: nd }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [y, delay, dur]);
  return (
    <Animated.View pointerEvents="none" style={{
      position: 'absolute', left: `${left}%` as any, bottom: 70, width: size, height: size, borderRadius: size / 2,
      backgroundColor: t.primary + '22', borderWidth: 1, borderColor: '#FFFFFF88',
      opacity: y.interpolate({ inputRange: [0, 0.1, 0.85, 1], outputRange: [0, 1, 0.8, 0] }),
      transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [0, -h] }) }, { scale: y.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.1] }) }],
    }}>
      <View style={{ position: 'absolute', left: size * 0.2, top: size * 0.16, width: size * 0.26, height: size * 0.18, borderRadius: size, backgroundColor: '#FFFFFFCC' }} />
    </Animated.View>
  );
}
export function Bubbles({ height = 700 }: { height?: number }) {
  const set = [[8, 14, 0, 11000], [30, 9, 3500, 9500], [58, 20, 1500, 13000], [78, 12, 6000, 10000], [92, 16, 8500, 12000], [45, 8, 9500, 8500]];
  return <>{set.map(([l, s, d, u], i) => <Bubble key={i} left={l} size={s} delay={d} dur={u} h={height} />)}</>;
}

/** Luz difusa (mancha de cor) com bordas suaves, sem depender de CSS. */
export function Glow({ color, size, style, opacity = 0.5 }: { color: string; size: number; style: any; opacity?: number }) {
  const id = React.useId ? React.useId().replace(/[^a-zA-Z0-9]/g, '') : 'g' + size;
  return (
    <View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size, opacity }, style]}>
      <Svg width={size} height={size}>
        <Defs><RadialGradient id={id} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={color} stopOpacity="1" /><Stop offset="1" stopColor={color} stopOpacity="0" /></RadialGradient></Defs>
        <Rect width={size} height={size} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** Ondulações que se abrem a partir do botão, como uma gota na água. */
export function Ripples({ radius }: { radius: number }) {
  const t = useTheme();
  const a = useRef(new Animated.Value(0)).current;
  const b = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const mk = (v: Animated.Value, d: number) => Animated.loop(Animated.sequence([Animated.delay(d), Animated.timing(v, { toValue: 1, duration: 2800, easing: Easing.out(Easing.quad), useNativeDriver: nd }), Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: nd })]));
    const l1 = mk(a, 0), l2 = mk(b, 1400); l1.start(); l2.start();
    return () => { l1.stop(); l2.stop(); };
  }, [a, b]);
  const ring = (v: Animated.Value, c: string) => (
    <Animated.View pointerEvents="none" style={{ ...StyleSheet.absoluteFillObject, borderRadius: radius, borderWidth: 1.5, borderColor: c,
      opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }), transform: [{ scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) }, { scaleY: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] }) }] }} />
  );
  return <>{ring(a, t.primary)}{ring(b, t.b)}</>;
}

/** Gota pequena (marca de título). */
export function DropDot({ size = 10 }: { size?: number }) {
  const t = useTheme();
  return <View style={{ width: size, height: size, borderTopLeftRadius: size / 2, borderTopRightRadius: 0, borderBottomLeftRadius: size / 2, borderBottomRightRadius: size / 2, backgroundColor: t.primary, transform: [{ rotate: '-45deg' }], shadowColor: t.primary, shadowOpacity: 0.9, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } }} />;
}
