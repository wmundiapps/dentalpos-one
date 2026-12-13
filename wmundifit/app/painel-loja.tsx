import React, { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Screen, Card, Eyebrow, H, H2, P, Btn, Field, Chips } from '../src/ui/kit';
import { useTheme } from '../src/ui/theme';
import { pickPhoto } from '../src/team/photo';
import { useShop, CATEGORIES, CATEGORY_LABEL, COLORS, brl, uid, artUri, Category, Ad, Product } from '../src/shop/store';

export default function PainelLoja() {
  const t = useTheme();
  const { data, save } = useShop();
  const [ad, setAd] = useState<Ad>({ id: '', advertiser: '', title: '', text: '', cta: 'Saiba mais', color: COLORS[0], active: true });
  const [pr, setPr] = useState({ id: '', name: '', desc: '', price: '', category: 'roupas' as Category, photo: undefined as string | undefined });
  if (!data) return <Screen><P>Carregando...</P></Screen>;

  const saveAd = async () => {
    if (!ad.title.trim() || !ad.advertiser.trim()) return;
    const a = { ...ad, id: ad.id || uid() };
    await save((d) => ({ ...d, ads: d.ads.some((x) => x.id === a.id) ? d.ads.map((x) => (x.id === a.id ? a : x)) : [...d.ads, a] }));
    setAd({ id: '', advertiser: '', title: '', text: '', cta: 'Saiba mais', color: COLORS[0], active: true });
  };
  const saveProduct = async () => {
    const cents = Math.round(parseFloat(pr.price.replace(',', '.')) * 100);
    if (!pr.name.trim() || !isFinite(cents) || cents <= 0) return;
    const base: Product = { id: pr.id || uid(), name: pr.name.trim(), category: pr.category, art: 'camiseta', hue: 190, priceCents: cents, desc: pr.desc.trim(), photo: pr.photo, active: true };
    await save((d) => {
      const old = d.products.find((x) => x.id === base.id);
      const next = old ? { ...old, ...base, art: old.art, hue: old.hue, active: old.active } : base;
      return { ...d, products: old ? d.products.map((x) => (x.id === base.id ? next : x)) : [...d.products, next] };
    });
    setPr({ id: '', name: '', desc: '', price: '', category: 'roupas', photo: undefined });
  };

  return (
    <Screen>
      <Eyebrow>Painel</Eyebrow>
      <H>Loja e anúncios</H>
      <H2>Anúncios (publicidade)</H2>
      <P sub>Os anúncios ativos passam no banner do Início e da Loja, sempre marcados como "Publicidade".</P>
      {data.ads.map((a) => (
        <Card key={a.id}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: a.color, borderWidth: 2, borderColor: '#FFFFFF' }} />
            <View style={{ flex: 1 }}><Text style={{ color: t.text, fontWeight: '800' }}>{a.title}</Text><P sub>{a.advertiser}{a.active ? '' : ' · pausado'}</P></View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn title="Editar" kind="ghost" onPress={() => setAd(a)} />
            <Btn title={a.active ? 'Pausar' : 'Ativar'} kind="ghost" onPress={() => save((d) => ({ ...d, ads: d.ads.map((x) => (x.id === a.id ? { ...x, active: !x.active } : x)) }))} />
          </View>
        </Card>
      ))}
      <Card>
        <H2>{ad.id ? 'Editar anúncio' : 'Novo anúncio'}</H2>
        <Field label="Anunciante" value={ad.advertiser} onChangeText={(v) => setAd({ ...ad, advertiser: v })} />
        <Field label="Título" value={ad.title} onChangeText={(v) => setAd({ ...ad, title: v })} />
        <Field label="Texto" value={ad.text} onChangeText={(v) => setAd({ ...ad, text: v })} multiline />
        <Field label="Botão" value={ad.cta} onChangeText={(v) => setAd({ ...ad, cta: v })} />
        <Field label="Link (opcional, https://...)" value={ad.url ?? ''} onChangeText={(v) => setAd({ ...ad, url: v.trim() || undefined, route: v.trim() ? undefined : ad.route })} autoCapitalize="none" />
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
          {COLORS.map((c) => (
            <Pressable key={c} onPress={() => setAd({ ...ad, color: c })} accessibilityRole="button" accessibilityLabel={`Cor ${c}`} style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c, borderWidth: ad.color === c ? 4 : 1, borderColor: '#FFFFFF' }} />
          ))}
        </View>
        <Btn title="Salvar anúncio" onPress={saveAd} />
        {ad.id !== '' && <Btn title="Cancelar edição" kind="ghost" onPress={() => setAd({ id: '', advertiser: '', title: '', text: '', cta: 'Saiba mais', color: COLORS[0], active: true })} />}
      </Card>

      <H2>Produtos</H2>
      {data.products.map((p) => (
        <Card key={p.id}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Image source={{ uri: p.photo ?? artUri(p.art, p.hue) }} style={{ width: 56, height: 56, borderRadius: 12 }} />
            <View style={{ flex: 1 }}><Text style={{ color: t.text, fontWeight: '800' }}>{p.name}</Text><P sub>{CATEGORY_LABEL[p.category]} · {brl(p.priceCents)}{p.active ? '' : ' · oculto'}</P></View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn title="Editar" kind="ghost" onPress={() => setPr({ id: p.id, name: p.name, desc: p.desc, price: (p.priceCents / 100).toFixed(2).replace('.', ','), category: p.category, photo: p.photo })} />
            <Btn title={p.active ? 'Ocultar' : 'Mostrar'} kind="ghost" onPress={() => save((d) => ({ ...d, products: d.products.map((x) => (x.id === p.id ? { ...x, active: !x.active } : x)) }))} />
          </View>
        </Card>
      ))}
      <Card>
        <H2>{pr.id ? 'Editar produto' : 'Novo produto'}</H2>
        <Field label="Nome" value={pr.name} onChangeText={(v) => setPr({ ...pr, name: v })} />
        <Field label="Preço (R$)" value={pr.price} onChangeText={(v) => setPr({ ...pr, price: v })} keyboardType="decimal-pad" />
        <Field label="Descrição" value={pr.desc} onChangeText={(v) => setPr({ ...pr, desc: v })} multiline />
        <Chips options={CATEGORIES.map((c) => ({ id: c, label: CATEGORY_LABEL[c] }))} value={pr.category} onChange={(v: Category) => setPr({ ...pr, category: v })} />
        <Btn title={pr.photo ? 'Trocar foto' : 'Escolher foto'} kind="ghost" onPress={async () => { const u = await pickPhoto(600, 0.8); if (u) setPr({ ...pr, photo: u }); }} />
        {pr.photo && <Image source={{ uri: pr.photo }} style={{ width: 120, height: 120, borderRadius: 14 }} />}
        <Btn title="Salvar produto" onPress={saveProduct} />
        {pr.id !== '' && <Btn title="Cancelar edição" kind="ghost" onPress={() => setPr({ id: '', name: '', desc: '', price: '', category: 'roupas', photo: undefined })} />}
      </Card>

      <H2>Pedidos recebidos (demonstração)</H2>
      {data.orders.length === 0 && <P sub>Nenhum pedido ainda.</P>}
      {data.orders.map((o) => (
        <Card key={o.id}>
          <Text style={{ color: t.text, fontWeight: '800' }}>Pedido {o.id.toUpperCase()} · {brl(o.totalCents)}</Text>
          <P sub>{new Date(o.at).toLocaleString('pt-BR')}</P>
          {o.items.map((i, k) => <P key={k}>{i.qty}× {i.name}</P>)}
        </Card>
      ))}
    </Screen>
  );
}
