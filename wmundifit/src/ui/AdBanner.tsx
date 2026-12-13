import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Linking, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useShop } from '../shop/store';

const MS = 5200;

/** Banner de publicidade: troca sozinho, com formas animadas. Sempre marcado como "Publicidade". */
export function AdBanner({ height = 184 }: { height?: number }) {
  const r = useRouter();
  const { data } = useShop();
  const ads = (data?.ads ?? []).filter((a) => a.active);
  const [i, setI] = useState(0);
  const slide = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const n = ads.length;

  useEffect(() => {
    Animated.loop(Animated.timing(spin, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true })).start();
  }, [spin]);
  useEffect(() => {
    if (n === 0) return;
    slide.setValue(0); bar.setValue(0);
    Animated.timing(slide, { toValue: 1, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    Animated.timing(bar, { toValue: 1, duration: MS, easing: Easing.linear, useNativeDriver: false }).start();
    const id = setTimeout(() => setI((k) => (k + 1) % n), MS);
    return () => clearTimeout(id);
  }, [i, n, slide, bar]);

  if (n === 0) return null;
  const a = ads[i % n];
  const open = () => {
    if (a.route) r.push(a.route as never);
    else if (a.url) Linking.openURL(a.url).catch(() => {});
  };
  const rot = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <View accessibilityRole="button" accessibilityLabel={`Publicidade: ${a.advertiser}. ${a.title}. ${a.text}`} style={{ gap: 8 }}>
      <Pressable onPress={open} style={{ height, borderRadius: 26, overflow: 'hidden', backgroundColor: a.color, borderWidth: 2, borderColor: '#FFFFFF' }}>
        {/* formas animadas ao fundo */}
        <Animated.View pointerEvents="none" style={{ position: 'absolute', right: -50, top: -50, width: 190, height: 190, borderRadius: 95, borderWidth: 6, borderColor: '#04101A', opacity: 0.18, transform: [{ rotate: rot }] }}>
          <View style={{ position: 'absolute', left: 20, top: 8, width: 26, height: 26, borderRadius: 13, backgroundColor: '#04101A' }} />
        </Animated.View>
        <Animated.View pointerEvents="none" style={{ position: 'absolute', right: 28, bottom: -60, width: 140, height: 140, borderRadius: 70, backgroundColor: '#04101A', opacity: 0.12, transform: [{ scale: spin.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.18, 1] }) }] }} />
        <Animated.View style={{ flex: 1, padding: 14, justifyContent: 'space-between', opacity: slide, transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [36, 0] }) }] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ backgroundColor: '#04101A', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}><Text style={{ color: a.color, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 }}>PUBLICIDADE</Text></View>
            <Text style={{ color: '#04101A', fontSize: 13, fontWeight: '800', flexShrink: 1 }} numberOfLines={1}>{a.advertiser}</Text>
          </View>
          <View style={{ gap: 4 }}>
            <Text style={{ color: '#04101A', fontSize: 20, fontWeight: '900', letterSpacing: -0.5, lineHeight: 23 }} numberOfLines={2}>{a.title}</Text>
            <Text style={{ color: '#04101A', fontSize: 13, lineHeight: 18 }} numberOfLines={2}>{a.text}</Text>
          </View>
          <View style={{ alignSelf: 'flex-start', backgroundColor: '#04101A', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 7 }}><Text style={{ color: a.color, fontSize: 14, fontWeight: '800' }}>{a.cta} →</Text></View>
        </Animated.View>
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: 0, height: 5, backgroundColor: '#04101A', width: bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
      </Pressable>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        {ads.map((x, k) => (
          <Pressable key={x.id} onPress={() => setI(k)} accessibilityRole="button" accessibilityLabel={`Anúncio ${k + 1} de ${n}`} hitSlop={8}>
            <View style={{ width: k === i % n ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: x.color, borderWidth: 1, borderColor: '#FFFFFF' }} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
