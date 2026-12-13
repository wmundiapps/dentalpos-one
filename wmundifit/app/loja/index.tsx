import React, { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, Eyebrow, H, P, Btn, Chips } from '../../src/ui/kit';
import { AdBanner } from '../../src/ui/AdBanner';
import { useTheme } from '../../src/ui/theme';
import { useShop, CATEGORIES, CATEGORY_LABEL, brl, artUri, Category } from '../../src/shop/store';

export default function Loja() {
  const r = useRouter();
  const t = useTheme();
  const { data } = useShop();
  const [cat, setCat] = useState<'todos' | Category>('todos');
  if (!data) return <Screen><P>Carregando...</P></Screen>;
  const items = data.products.filter((p) => p.active && (cat === 'todos' || p.category === cat));
  const qty = data.cart.reduce((s, c) => s + c.qty, 0);
  return (
    <Screen>
      <Eyebrow>Loja</Eyebrow>
      <H>Loja WMundi Fit</H>
      <AdBanner />
      <Chips options={[{ id: 'todos', label: 'Todos' }, ...CATEGORIES.map((c) => ({ id: c, label: CATEGORY_LABEL[c] }))] as any} value={cat} onChange={setCat} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {items.map((p) => (
          <Pressable key={p.id} onPress={() => r.push(`/loja/${p.id}`)} accessibilityRole="button" accessibilityLabel={`${p.name}, ${brl(p.priceCents)}`} style={{ width: '47.5%', borderRadius: 20, borderWidth: 2, borderColor: t.primary, overflow: 'hidden', backgroundColor: t.card }}>
            <Image source={{ uri: p.photo ?? artUri(p.art, p.hue) }} style={{ width: '100%', aspectRatio: 1 }} resizeMode="cover" />
            <View style={{ padding: 10, gap: 2 }}>
              <Text style={{ color: t.text, fontSize: 14, fontWeight: '700' }} numberOfLines={2}>{p.name}</Text>
              <Text style={{ color: t.primary, fontSize: 17, fontWeight: '900' }}>{brl(p.priceCents)}</Text>
            </View>
          </Pressable>
        ))}
      </View>
      {items.length === 0 && <P sub>Nenhum produto nesta categoria.</P>}
      <Btn title={qty ? `Ver carrinho (${qty})` : 'Carrinho vazio'} disabled={!qty} onPress={() => r.push('/loja/carrinho')} />
      <Btn title="Sou o professor: gerenciar loja e anúncios" kind="ghost" onPress={() => r.push('/painel-loja')} />
      <P sub>Demonstração: o pagamento e a entrega ainda não estão ligados. Suplementos não substituem a alimentação; converse com um nutricionista.</P>
    </Screen>
  );
}
