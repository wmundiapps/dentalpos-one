import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, Card, Eyebrow, H, H2, P, Btn } from '../../src/ui/kit';
import { useTheme } from '../../src/ui/theme';
import { useShop, brl, uid } from '../../src/shop/store';

export default function Carrinho() {
  const r = useRouter();
  const t = useTheme();
  const { data, save } = useShop();
  const [done, setDone] = useState<string | null>(null);
  if (!data) return <Screen><P>Carregando...</P></Screen>;
  const lines = data.cart.map((c) => ({ c, p: data.products.find((x) => x.id === c.productId) })).filter((l) => l.p);
  const total = lines.reduce((s, l) => s + l.p!.priceCents * l.c.qty, 0);
  const setQty = (id: string, q: number) => save((d) => ({ ...d, cart: q <= 0 ? d.cart.filter((c) => c.productId !== id) : d.cart.map((c) => (c.productId === id ? { ...c, qty: q } : c)) }));
  const finish = async () => {
    const order = { id: uid(), at: Date.now(), items: lines.map((l) => ({ name: l.p!.name, qty: l.c.qty, priceCents: l.p!.priceCents })), totalCents: total };
    await save((d) => ({ ...d, orders: [order, ...d.orders], cart: [] }));
    setDone(order.id);
  };
  if (done) return (
    <Screen>
      <Eyebrow>Pedido</Eyebrow>
      <H>Pedido registrado</H>
      <P>Pedido {done.toUpperCase()} salvo como demonstração. Nenhum valor foi cobrado e nada será entregue por enquanto.</P>
      <Btn title="Voltar à loja" onPress={() => r.replace('/loja')} />
    </Screen>
  );
  return (
    <Screen>
      <Eyebrow>Carrinho</Eyebrow>
      <H>Seu carrinho</H>
      {lines.length === 0 && <P sub>Seu carrinho está vazio.</P>}
      {lines.map(({ c, p }) => (
        <Card key={c.productId}>
          <H2>{p!.name}</H2>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: t.primary, fontSize: 18, fontWeight: '900' }}>{brl(p!.priceCents * c.qty)}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Btn title="−" kind="ghost" onPress={() => setQty(c.productId, c.qty - 1)} />
              <Text style={{ color: t.text, fontSize: 18, fontWeight: '800' }}>{c.qty}</Text>
              <Btn title="+" kind="ghost" onPress={() => setQty(c.productId, c.qty + 1)} />
            </View>
          </View>
        </Card>
      ))}
      {lines.length > 0 && (
        <>
          <Text style={{ color: t.text, fontSize: 24, fontWeight: '900' }}>Total: {brl(total)}</Text>
          <Btn title="Finalizar pedido (demonstração)" onPress={finish} />
        </>
      )}
      <Btn title="Continuar comprando" kind="ghost" onPress={() => r.replace('/loja')} />
    </Screen>
  );
}
