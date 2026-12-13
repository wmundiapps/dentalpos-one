import React, { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, Card, Eyebrow, H, P, Btn, AlertBox } from '../../src/ui/kit';
import { useTheme } from '../../src/ui/theme';
import { useShop, CATEGORY_LABEL, brl, artUri } from '../../src/shop/store';

export default function Produto() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const r = useRouter();
  const t = useTheme();
  const { data, save } = useShop();
  const [qty, setQty] = useState(1);
  const [ok, setOk] = useState(false);
  if (!data) return <Screen><P>Carregando...</P></Screen>;
  const p = data.products.find((x) => x.id === id);
  if (!p) return <Screen><P>Produto não encontrado.</P><Btn title="Voltar à loja" onPress={() => r.replace('/loja')} /></Screen>;
  const add = async () => {
    await save((d) => {
      const has = d.cart.find((c) => c.productId === p.id);
      return { ...d, cart: has ? d.cart.map((c) => (c.productId === p.id ? { ...c, qty: c.qty + qty } : c)) : [...d.cart, { productId: p.id, qty }] };
    });
    setOk(true);
  };
  return (
    <Screen>
      <Eyebrow>{CATEGORY_LABEL[p.category]}</Eyebrow>
      <H>{p.name}</H>
      <Image source={{ uri: p.photo ?? artUri(p.art, p.hue) }} style={{ width: '100%', aspectRatio: 1, borderRadius: 24, borderWidth: 2, borderColor: t.primary }} resizeMode="cover" />
      <Text style={{ color: t.primary, fontSize: 32, fontWeight: '900' }}>{brl(p.priceCents)}</Text>
      <P>{p.desc}</P>
      {p.category === 'suplementos' && <AlertBox level="atencao" text="Suplemento não substitui a alimentação nem trata doença. Converse com um nutricionista ou médico antes de usar, principalmente se tiver doença, estiver grávida ou for menor de 18 anos." />}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <P>Quantidade</P>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Btn title="−" kind="ghost" onPress={() => setQty(Math.max(1, qty - 1))} />
            <Text style={{ color: t.text, fontSize: 22, fontWeight: '800', minWidth: 26, textAlign: 'center' }}>{qty}</Text>
            <Btn title="+" kind="ghost" onPress={() => setQty(Math.min(20, qty + 1))} />
          </View>
        </View>
      </Card>
      <Btn title={`Adicionar ao carrinho · ${brl(p.priceCents * qty)}`} onPress={add} />
      {ok && <Btn title="Ver carrinho" kind="ghost" onPress={() => r.push('/loja/carrinho')} />}
    </Screen>
  );
}
