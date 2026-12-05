import React, { useCallback, useMemo, useState } from 'react';
import { View, Linking } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Screen, Card, H, H2, P, Btn, Field, Check } from '../src/ui/kit';
import { SignaturePad } from '../src/ui/SignaturePad';
import { useApp } from '../src/state/AppState';
import { LEGAL_FOOTER, requiredDocumentsForAge, isValidCpf, getDocument } from '../src/legal';
import { ageFromBirth, isValidAge } from '../src/profile/health';
import { saveConsent } from '../src/db';
import { useDraft, getAccepted } from '../src/state/draft';

export default function Onboarding() {
  const r = useRouter();
  const { update, form } = useApp();
  const [d, setDraft] = useDraft('onboarding', { step: 0, name: '', dd: '', mm: '', yy: '', rn: '', cpf: '', rel: '', sig: '', rDecl: false });
  const { step, name, dd, mm, yy, rn, cpf, rel, sig, rDecl } = d;
  const put = (k: keyof typeof d) => (v: any) => setDraft((p) => ({ ...p, [k]: v }));
  const setStep = put('step'), setName = put('name'), setDd = put('dd'), setMm = put('mm'), setYy = put('yy'), setRn = put('rn'), setCpf = put('cpf'), setRel = put('rel'), setSig = put('sig'), setRDecl = put('rDecl');
  const [accepted, setAcc] = useState<Record<string, string>>({});
  useFocusEffect(useCallback(() => { getAccepted().then(setAcc); }, []));
  const birth = `${yy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  const age = useMemo(() => (yy.length === 4 ? ageFromBirth(birth) : NaN), [birth, yy]);
  const minor = age < 18;
  const docs = isValidAge(age) ? requiredDocumentsForAge(age) : [];
  const allAccepted = docs.length > 0 && docs.every((x) => accepted[x.id] === x.version);
  const respOk = !minor || (rn.trim().split(/\s+/).length >= 2 && isValidCpf(cpf) && sig.length > 20 && rDecl);

  const finish = async () => {
    for (const x of docs) {
      await saveConsent({ documentId: x.id, version: x.version, acceptedBy: minor ? 'responsavel' : 'titular',
        responsibleName: minor ? rn.trim() : undefined, responsibleCpf: minor ? cpf.replace(/\D/g, '') : undefined, responsibleRelationship: minor ? rel : undefined, signature: minor ? sig : undefined });
    }
    await update({ name: name.trim(), form: { ...form, birthDate: birth }, onboarded: true });
    r.replace('/saude');
  };

  return (
    <Screen footer={false} onBack={step > 0 ? () => setStep(step - 1) : undefined} back={step > 0}>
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
      </>)}
      {step === 2 && (<>
        <H>Termos e consentimentos</H>
        <P sub>{minor ? 'Quem lê e aceita é o responsável legal.' : 'Toque em cada item: o texto abre e o aceite fica no final do documento.'}</P>
        {docs.map((x) => (
          <Card key={x.id}>
            <H2>{x.title}</H2>
            <Check label={accepted[x.id] === x.version ? `Aceito: ${x.title}` : `Toque para ler e aceitar: ${x.title}`} value={accepted[x.id] === x.version}
              onChange={() => r.push({ pathname: '/documento', params: { id: x.id, aceitar: '1' } })} />
          </Card>
        ))}
        <Btn title="Continuar" disabled={!allAccepted} onPress={() => setStep(minor ? 3 : 4)} />
      </>)}
      {step === 3 && (<>
        <H>Responsável legal</H>
        <P sub>Menores de 18 anos usam o app com acompanhamento e autorização do responsável.</P>
        <Field label="Nome completo do responsável" value={rn} onChangeText={setRn} autoCapitalize="words" />
        <Field label="CPF do responsável" keyboardType="number-pad" value={cpf} onChangeText={setCpf} maxLength={14} />
        {cpf.length >= 11 && !isValidCpf(cpf) && <P style={{ color: '#B3261E' }}>CPF inválido.</P>}
        <Field label="Parentesco (mãe, pai, tutor...)" value={rel} onChangeText={setRel} />
        <P>Assinatura do responsável:</P>
        <SignaturePad onChange={setSig} initial={sig} />
        <Check label="Declaro ser o responsável legal, li os termos e me comprometo a acompanhar os treinos." value={rDecl} onChange={setRDecl} />
        <Btn title="Continuar" disabled={!respOk} onPress={() => setStep(4)} />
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
