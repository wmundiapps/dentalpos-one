import React, { useMemo, useState } from 'react';
import { View, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, Card, H, H2, P, Btn, Field, Check } from '../src/ui/kit';
import { SignaturePad } from '../src/ui/SignaturePad';
import { useApp } from '../src/state/AppState';
import { LEGAL_FOOTER, requiredDocumentsForAge, isValidCpf, getDocument } from '../src/legal';
import { ageFromBirth, isValidAge } from '../src/profile/health';
import { saveConsent } from '../src/db';

export default function Onboarding() {
  const r = useRouter();
  const { update, form } = useApp();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [dd, setDd] = useState(''); const [mm, setMm] = useState(''); const [yy, setYy] = useState('');
  const [accepted, setAccepted] = useState<Record<string, boolean>>({});
  const [rn, setRn] = useState(''); const [cpf, setCpf] = useState(''); const [rel, setRel] = useState('');
  const [sig, setSig] = useState(''); const [rDecl, setRDecl] = useState(false);
  const birth = `${yy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  const age = useMemo(() => (yy.length === 4 ? ageFromBirth(birth) : NaN), [birth, yy]);
  const minor = age < 18;
  const docs = isValidAge(age) ? requiredDocumentsForAge(age) : [];
  const allAccepted = docs.length > 0 && docs.every((d) => accepted[d.id]);
  const respOk = !minor || (rn.trim().split(/\s+/).length >= 2 && isValidCpf(cpf) && sig.length > 20 && rDecl);

  const finish = async () => {
    for (const d of docs) {
      await saveConsent({ documentId: d.id, version: d.version, acceptedBy: minor ? 'responsavel' : 'titular',
        responsibleName: minor ? rn.trim() : undefined, responsibleCpf: minor ? cpf.replace(/\D/g, '') : undefined, responsibleRelationship: minor ? rel : undefined, signature: minor ? sig : undefined });
    }
    await update({ name: name.trim(), form: { ...form, birthDate: birth }, onboarded: true });
    r.replace('/saude');
  };

  return (
    <Screen footer={false}>
      {step === 0 && (<>
        <H>Bem-vindo ao WMundi Fit</H>
        <Card>
          <P>Exercícios por faixa etária, medição de batimentos e oxigenação estimadas pela câmera, pressão arterial e acompanhamento da sua evolução.</P>
          <P style={{ fontWeight: '700' }}>{LEGAL_FOOTER}</P>
        </Card>
        <Field label="Como podemos chamar você?" value={name} onChangeText={setName} autoCapitalize="words" />
        <Btn title="Continuar" disabled={name.trim().length < 2} onPress={() => setStep(1)} />
      </>)}
      {step === 1 && (<>
        <H>Data de nascimento</H>
        <P sub>O app atende pessoas de 10 a 80 anos. Menores de 18 anos precisam do responsável legal.</P>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Field label="Dia" keyboardType="number-pad" maxLength={2} value={dd} onChangeText={setDd} /></View>
          <View style={{ flex: 1 }}><Field label="Mês" keyboardType="number-pad" maxLength={2} value={mm} onChangeText={setMm} /></View>
          <View style={{ flex: 2 }}><Field label="Ano" keyboardType="number-pad" maxLength={4} value={yy} onChangeText={setYy} /></View>
        </View>
        {yy.length === 4 && !isValidAge(age) && <P style={{ color: '#B3261E' }}>O app é para pessoas de 10 a 80 anos.</P>}
        {isValidAge(age) && <P sub>Idade: {age} anos{minor ? ' · será necessário o aceite do responsável' : ''}</P>}
        <Btn title="Continuar" disabled={!isValidAge(age)} onPress={() => setStep(2)} />
        <Btn title="Voltar" kind="ghost" onPress={() => setStep(0)} />
      </>)}
      {step === 2 && (<>
        <H>Termos e consentimentos</H>
        <P sub>{minor ? 'Quem lê e aceita é o responsável legal.' : 'Leia cada documento e marque que aceita.'}</P>
        {docs.map((d) => (
          <Card key={d.id}>
            <H2>{d.title}</H2>
            <Btn title="Ler documento" kind="ghost" onPress={() => r.push({ pathname: '/documento', params: { id: d.id } })} />
            <Check label={`Li e aceito: ${d.title}`} value={!!accepted[d.id]} onChange={(v) => setAccepted({ ...accepted, [d.id]: v })} />
          </Card>
        ))}
        <Btn title="Continuar" disabled={!allAccepted} onPress={() => setStep(minor ? 3 : 4)} />
        <Btn title="Voltar" kind="ghost" onPress={() => setStep(1)} />
      </>)}
      {step === 3 && (<>
        <H>Responsável legal</H>
        <P sub>Menores de 18 anos usam o app com acompanhamento e autorização do responsável.</P>
        <Field label="Nome completo do responsável" value={rn} onChangeText={setRn} autoCapitalize="words" />
        <Field label="CPF do responsável" keyboardType="number-pad" value={cpf} onChangeText={setCpf} maxLength={14} />
        {cpf.length >= 11 && !isValidCpf(cpf) && <P style={{ color: '#B3261E' }}>CPF inválido.</P>}
        <Field label="Parentesco (mãe, pai, tutor...)" value={rel} onChangeText={setRel} />
        <P>Assinatura do responsável:</P>
        <SignaturePad onChange={setSig} />
        <Check label="Declaro ser o responsável legal, li os termos e me comprometo a acompanhar os treinos." value={rDecl} onChange={setRDecl} />
        <Btn title="Continuar" disabled={!respOk} onPress={() => setStep(4)} />
        <Btn title="Voltar" kind="ghost" onPress={() => setStep(2)} />
      </>)}
      {step === 4 && (<>
        <H>Tudo certo</H>
        <Card><P>Seus aceites ficam guardados no aparelho, com data, hora e versão dos documentos. Você pode consultá-los ou revogar em Configurações.</P>
          <P>Agora vamos conhecer você com um formulário de saúde.</P></Card>
        <Btn title="Preencher formulário de saúde" onPress={finish} />
      </>)}
    </Screen>
  );
}
