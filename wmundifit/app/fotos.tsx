import React, { useState } from 'react';
import { View } from 'react-native';
import { Screen, Card, Eyebrow, H, H2, P, Btn, Chips, Field, Check, AlertBox } from '../src/ui/kit';
import { SecureImage, useSecureScreen } from '../src/ui/SecureImage';
import { useApp } from '../src/state/AppState';
import { pickPhoto } from '../src/team/photo';
import { IMAGE_CONSENT_TEXT, IMAGE_CONSENT_VERSION } from '../src/team/consent';
import { useTeam, uid, type Photo, type PhotoKind } from '../src/team/store';

const KIND: Record<PhotoKind, string> = { antes: 'Antes', progresso: 'Progresso', depois: 'Depois' };
const fmt = (t: number) => new Date(t).toLocaleDateString('pt-BR');

export default function Fotos() {
  useSecureScreen(true);
  const { name, age } = useApp();
  const { data, save } = useTeam();
  const [kind, setKind] = useState<PhotoKind>('antes');
  const [note, setNote] = useState('');
  const [to, setTo] = useState('eu');
  const [consentFor, setConsentFor] = useState<string | null>(null);
  const [agree, setAgree] = useState(false);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  if (!data) return <Screen><P>Carregando...</P></Screen>;
  const mine = data.photos.filter((p) => p.studentId === 'eu').sort((a, b) => b.at - a.at);
  const hired = Object.keys(data.paid).filter((k) => (data.paid[k] ?? []).length > 0).map((k) => data.pros.find((p) => p.id === k)).filter(Boolean) as { id: string; name: string }[];
  const proName = (id?: string) => data.pros.find((p) => p.id === id)?.name ?? 'só você';
  const minor = age > 0 && age < 18;
  const mark = `${name || 'Aluno'} · privado`;

  const add = async () => {
    const data64 = await pickPhoto(720, 0.8);
    if (!data64) return;
    const photo: Photo = { id: uid(), studentId: 'eu', proId: to === 'eu' ? undefined : to, repo: 'privado', kind, note: note.trim(), at: Date.now(), data: data64 };
    try { await save((d) => ({ ...d, photos: [photo, ...d.photos] })); setNote(''); setMsg('Foto salva como privada.'); }
    catch { setMsg('Não deu para salvar: o espaço do aparelho para fotos acabou. Remova fotos antigas e tente de novo.'); }
  };
  const authorize = async (id: string) => {
    await save((d) => ({ ...d, photos: d.photos.map((p) => (p.id === id ? { ...p, repo: 'divulgacao' as const, consent: { at: Date.now(), version: IMAGE_CONSENT_VERSION } } : p)) }));
    setConsentFor(null); setAgree(false);
  };
  const revoke = (id: string) => save((d) => ({ ...d, photos: d.photos.map((p) => (p.id === id ? { ...p, repo: 'privado' as const, consent: undefined } : p)) }));
  const remove = async (id: string) => { await save((d) => ({ ...d, photos: d.photos.filter((p) => p.id !== id) })); setRemoveId(null); };

  const first = [...mine].reverse().find((p) => p.kind === 'antes') ?? mine[mine.length - 1];
  const last = mine.find((p) => p.kind === 'depois') ?? mine[0];
  const compare = first && last && first.id !== last.id ? { a: first, b: last } : null;

  return (
    <Screen>
      <Eyebrow>Minhas fotos</Eyebrow>
      <H>Antes e depois</H>
      <AlertBox level="atencao" text="Suas fotos são privadas: só você e o profissional que você escolher podem vê-las. Só vão para a galeria de divulgação se você autorizar, foto por foto." />

      <Card>
        <H2>Nova foto</H2>
        <Chips value={kind} onChange={setKind} options={(Object.keys(KIND) as PhotoKind[]).map((k) => ({ id: k, label: KIND[k] }))} />
        <Field label="Anotação (ex.: semana 4, 72 kg)" value={note} onChangeText={setNote} />
        <P sub>Quem pode ver</P>
        <Chips value={to} onChange={setTo} options={[{ id: 'eu', label: 'Só eu' }, ...hired.map((h) => ({ id: h.id, label: h.name }))]} />
        {hired.length === 0 && <P sub>Contrate um profissional (aba Profissionais) para mostrar suas fotos a ele.</P>}
        <Btn title="Escolher foto" onPress={add} />
        {!!msg && <P sub>{msg}</P>}
      </Card>

      {compare && (
        <Card tinted>
          <H2>Antes e depois</H2>
          <P sub>{Math.max(1, Math.round((compare.b.at - compare.a.at) / 864e5))} dias de diferença</P>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1, gap: 4 }}><P style={{ fontWeight: '800' }}>{KIND[compare.a.kind]} · {fmt(compare.a.at)}</P><SecureImage uri={compare.a.data} mark={mark} height={220} /></View>
            <View style={{ flex: 1, gap: 4 }}><P style={{ fontWeight: '800' }}>{KIND[compare.b.kind]} · {fmt(compare.b.at)}</P><SecureImage uri={compare.b.data} mark={mark} height={220} /></View>
          </View>
        </Card>
      )}

      <H2>Histórico ({mine.length})</H2>
      {mine.length === 0 && <Card><P sub>Nenhuma foto ainda. Comece com a foto do "Antes".</P></Card>}
      {mine.map((p) => (
        <Card key={p.id}>
          <P style={{ fontWeight: '800' }}>{KIND[p.kind]} · {fmt(p.at)}</P>
          <SecureImage uri={p.data} mark={mark} />
          {!!p.note && <P>{p.note}</P>}
          <P sub>{p.repo === 'divulgacao' ? `Autorizada para divulgação por ${proName(p.proId)}` : `Privada · vista por: ${proName(p.proId)}`}</P>
          {p.repo === 'privado' && consentFor !== p.id && (minor
            ? <P sub>Menores de 18 anos só podem autorizar divulgação com o responsável legal.</P>
            : <Btn title="Autorizar divulgação" kind="ghost" disabled={!p.proId} onPress={() => { setConsentFor(p.id); setAgree(false); }} />)}
          {p.repo === 'privado' && !p.proId && <P sub>Para autorizar divulgação, escolha um profissional ao enviar a foto.</P>}
          {consentFor === p.id && (
            <>
              <AlertBox level="atencao" text={IMAGE_CONSENT_TEXT} />
              <Check label="Li e autorizo o uso desta foto para divulgação" value={agree} onChange={setAgree} />
              <Btn title="Confirmar autorização" disabled={!agree} onPress={() => authorize(p.id)} />
              <Btn title="Cancelar" kind="ghost" onPress={() => setConsentFor(null)} />
            </>
          )}
          {p.repo === 'divulgacao' && <Btn title="Retirar autorização (volta a ser privada)" kind="ghost" onPress={() => revoke(p.id)} />}
          {removeId === p.id ? (
            <>
              <P>Remover esta foto de vez?</P>
              <Btn title="Sim, remover" kind="danger" onPress={() => remove(p.id)} />
              <Btn title="Cancelar" kind="ghost" onPress={() => setRemoveId(null)} />
            </>
          ) : <Btn title="Remover foto" kind="ghost" onPress={() => setRemoveId(p.id)} />}
        </Card>
      ))}
      <P sub>Aviso: no celular (aplicativo) o sistema bloqueia print de tela nas fotos privadas. No navegador não existe bloqueio real: por isso as fotos têm marca d'água, não têm botão de salvar e ficam borradas quando você sai da janela. Nenhum bloqueio impede alguém de fotografar a tela com outro aparelho.</P>
    </Screen>
  );
}
