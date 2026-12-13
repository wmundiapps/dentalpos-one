import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, Card, Eyebrow, H, H2, P, Btn, Chips, Field, Check } from '../src/ui/kit';
import { Avatar } from '../src/ui/Avatar';
import { pickPhoto } from '../src/team/photo';
import { SecureImage, useSecureScreen } from '../src/ui/SecureImage';
import { Platform } from 'react-native';
import { useTeam, brl, labelOf, uid, KINDS, KIND_LABEL, roomFor, type Kind, type Pro } from '../src/team/store';

const blank = { id: '', title: '', price: '', recurring: false, video: false, instructions: '' };

export default function Painel() {
  useSecureScreen(true);
  const r = useRouter();
  const { data, save } = useTeam();
  const [f, setF] = useState(blank);
  const [np, setNp] = useState({ kind: 'medico' as Kind, name: '', council: '', kindLabel: '' });
  const [err, setErr] = useState('');
  if (!data) return <Screen><P>Carregando...</P></Screen>;
  const me = data.pros.find((x) => x.id === data.me) ?? data.pros[0];
  const upd = (fn: (p: Pro) => Pro) => save((d) => ({ ...d, pros: d.pros.map((x) => (x.id === me.id ? fn(x) : x)) }));

  const changePhoto = async () => { const u = await pickPhoto(); if (u) upd((p) => ({ ...p, photo: u })); };
  const saveService = async () => {
    const cents = Math.round(Number(f.price.replace(',', '.')) * 100);
    if (!f.title.trim()) return setErr('Dê um nome ao serviço.');
    if (!Number.isFinite(cents) || cents < 1000 || cents > 500000) return setErr('Informe um valor entre R$ 10 e R$ 5.000.');
    if (!f.instructions.trim()) return setErr('Escreva as instruções que o aluno recebe ao contratar.');
    setErr('');
    const s = { id: f.id || uid(), title: f.title.trim(), instructions: f.instructions.trim(), priceCents: cents, recurring: f.recurring, video: f.video };
    await upd((p) => ({ ...p, services: f.id ? p.services.map((x) => (x.id === f.id ? s : x)) : [...p.services, s] }));
    setF(blank);
  };
  const addPro = async () => {
    if (!np.name.trim()) return setErr('Informe o nome do profissional.');
    setErr('');
    const id = uid();
    await save((d) => ({ ...d, me: id, pros: [...d.pros, { id, kind: np.kind, kindLabel: np.kind === 'outro' ? np.kindLabel.trim() || undefined : undefined, name: np.name.trim(), council: np.council.trim() || undefined, bio: '', students: [], services: [] }] }));
    setNp({ kind: 'medico', name: '', council: '', kindLabel: '' });
  };
  const studentName = (id: string) => (id === 'eu' ? 'Você (aluno de teste)' : me.students.find((x) => x.id === id)?.name ?? 'Aluno');
  const priv = data.photos.filter((p) => p.proId === me.id && p.repo === 'privado').sort((a, b) => b.at - a.at);
  const pub = data.photos.filter((p) => p.proId === me.id && p.repo === 'divulgacao').sort((a, b) => b.at - a.at);
  const threads = [...me.students.map((s) => ({ id: s.id, name: s.name })), { id: 'eu', name: 'Você (aluno de teste)' }]
    .filter((t) => (data.chats[`${me.id}:${t.id}`] ?? []).length > 0);

  return (
    <Screen>
      <Eyebrow>Painel do profissional</Eyebrow>
      <H>Meu ambiente</H>
      <P sub>Versão de demonstração: os dados ficam neste aparelho. O login do profissional e a sincronização com os alunos chegam quando o servidor for conectado.</P>

      <H2>Quem estou editando</H2>
      <Chips value={me.id} onChange={(v) => save((d) => ({ ...d, me: v }))} options={data.pros.map((p) => ({ id: p.id, label: p.name }))} />

      <Card tinted>
        <View style={{ alignItems: 'center', gap: 10 }}>
          <Avatar uri={me.photo} name={me.name} size={120} />
          <Btn title={me.photo ? 'Trocar foto' : 'Colocar minha foto'} onPress={changePhoto} />
          <P sub>{labelOf(me)}{me.council ? ` · ${me.council}` : ''}</P>
          <P style={{ fontSize: 40, fontWeight: '800', lineHeight: 48 }}>{me.students.length}</P>
          <P style={{ fontWeight: '800' }}>{me.kind === 'personal' ? 'alunos' : 'pacientes'}</P>
        </View>
      </Card>

      <Card>
        <H2>Meus dados</H2>
        <Field label="Nome" value={me.name} onChangeText={(v) => upd((p) => ({ ...p, name: v }))} />
        <Field label="Apresentação (aparece para os alunos)" value={me.bio} onChangeText={(v) => upd((p) => ({ ...p, bio: v }))} multiline />
      </Card>

      <Card>
        <H2>Conversas</H2>
        {threads.length === 0 && <P sub>Nenhuma conversa ainda.</P>}
        {threads.map((t) => (
          <Btn key={t.id} title={`Conversar com ${t.name}`} kind="ghost" onPress={() => r.push({ pathname: '/rede/chat', params: { pro: me.id, aluno: t.id, as: 'pro' } })} />
        ))}
        <Btn title="Entrar na sala de vídeo (teste)" kind="ghost" onPress={() => r.push({ pathname: '/rede/video', params: { room: roomFor(me.id, 'eu'), title: me.name } })} />
      </Card>

      <Card>
        <H2>Lista de {me.kind === 'personal' ? 'alunos' : 'pacientes'}</H2>
        {me.students.length === 0 && <P sub>Ainda ninguém contratou seus serviços.</P>}
        {me.students.map((s) => <P key={s.id}>• {s.name} <P sub>desde {new Date(s.since).toLocaleDateString('pt-BR')}</P></P>)}
      </Card>

      <H2>Fotos dos alunos (só eu vejo)</H2>
      {priv.length === 0 && <Card><P sub>Nenhuma foto privada enviada para você.</P></Card>}
      {priv.map((p) => (
        <Card key={p.id}>
          <P style={{ fontWeight: '800' }}>{studentName(p.studentId)} · {p.kind} · {new Date(p.at).toLocaleDateString('pt-BR')}</P>
          <SecureImage uri={p.data} mark={`${me.name} · confidencial`} height={240} />
          {!!p.note && <P sub>{p.note}</P>}
        </Card>
      ))}
      <H2>Galeria autorizada para divulgação</H2>
      {pub.length === 0 && <Card><P sub>Nenhuma foto autorizada pelos alunos.</P></Card>}
      {pub.map((p) => (
        <Card key={p.id} tinted>
          <P style={{ fontWeight: '800' }}>{studentName(p.studentId)} · {p.kind} · autorizada em {new Date(p.consent?.at ?? p.at).toLocaleDateString('pt-BR')}</P>
          <SecureImage uri={p.data} mark="" height={240} protectedView={false} />
          {!!p.note && <P sub>{p.note}</P>}
          <P sub>Autorização válida enquanto o aluno não retirar. Ao ser retirada, remova a foto das suas publicações.</P>
          {Platform.OS === 'web' && <Btn title="Baixar foto autorizada" kind="ghost" onPress={() => { const a = document.createElement('a'); a.href = p.data; a.download = `foto-autorizada-${p.id}.jpg`; a.click(); }} />}
        </Card>
      ))}

      <H2>Meus serviços e valores</H2>
      {me.services.map((s) => (
        <Card key={s.id}>
          <H2>{s.title}</H2>
          <P>{brl(s.priceCents)} · {s.recurring ? 'recorrente (mensal)' : 'pagamento único'}{s.video ? ' · com videochamada' : ''}</P>
          <P sub>{s.instructions}</P>
          <Btn title="Editar" kind="ghost" onPress={() => setF({ id: s.id, title: s.title, price: String(s.priceCents / 100).replace('.', ','), recurring: s.recurring, video: s.video, instructions: s.instructions })} />
        </Card>
      ))}
      <Card>
        <H2>{f.id ? 'Editar serviço' : 'Novo serviço'}</H2>
        <Field label="Nome do serviço (ex.: Acompanhamento mensal)" value={f.title} onChangeText={(v) => setF({ ...f, title: v })} />
        <Field label="Valor em R$" keyboardType="decimal-pad" value={f.price} onChangeText={(v) => setF({ ...f, price: v })} />
        <Chips value={f.recurring ? 'm' : 'u'} onChange={(v) => setF({ ...f, recurring: v === 'm' })} options={[{ id: 'u', label: 'Pagamento único' }, { id: 'm', label: 'Recorrente (mensal)' }]} />
        <Check label="Inclui consulta por videochamada" value={f.video} onChange={(v) => setF({ ...f, video: v })} />
        <Field label="Instruções que o aluno recebe ao contratar" value={f.instructions} onChangeText={(v) => setF({ ...f, instructions: v })} multiline />
        {!!err && <P style={{ color: '#FF7F96', fontWeight: '800' }}>{err}</P>}
        <Btn title={f.id ? 'Salvar alterações' : 'Adicionar serviço'} onPress={saveService} />
        {!!f.id && <Btn title="Cancelar edição" kind="ghost" onPress={() => setF(blank)} />}
      </Card>

      <Card>
        <H2>Cadastrar outro profissional</H2>
        <P sub>Médico, fisioterapeuta, nutricionista, psicólogo ou outro. Depois de cadastrar, ele aparece em "Quem estou editando" e você define os serviços e valores.</P>
        <Chips value={np.kind} onChange={(v) => setNp({ ...np, kind: v })} options={KINDS.filter((k) => k !== 'personal').map((k) => ({ id: k, label: KIND_LABEL[k] }))} />
        {np.kind === 'outro' && <Field label="Qual profissão? (ex.: Pilates, Terapeuta ocupacional)" value={np.kindLabel} onChangeText={(v) => setNp({ ...np, kindLabel: v })} />}
        <Field label="Nome" value={np.name} onChangeText={(v) => setNp({ ...np, name: v })} autoCapitalize="words" />
        <Field label="Registro no conselho (CRM, CREFITO, CRN, CRP...)" value={np.council} onChangeText={(v) => setNp({ ...np, council: v })} />
        <Btn title="Cadastrar profissional" onPress={addPro} />
      </Card>
      <Btn title="Ver como o aluno enxerga" kind="ghost" onPress={() => r.push(`/rede/${me.id}`)} />
    </Screen>
  );
}
