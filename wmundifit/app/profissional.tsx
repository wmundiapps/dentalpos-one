import React, { useCallback, useState } from 'react';
import { useRouter, useFocusEffect } from 'expo-router';
import { Screen, Card, H, H2, P, Btn, Field, Chips, Check, AlertBox } from '../src/ui/kit';
import { ProfessionalInput, ProfessionalKind, KIND_COUNCIL, UFS, Mode, validateProfessional, CURRENT_TERM_VERSION } from '../src/pro/types';
import { submitProfessional } from '../src/pro/api';
import { PROFESSIONAL_LABEL } from '../src/profile/health';
import { useDraft, getAccepted } from '../src/state/draft';

export default function Profissional() {
  const r = useRouter();
  const [d, setD] = useDraft('profissional', { kind: 'educador_fisico' as ProfessionalKind, name: '', num: '', cuf: '', city: '', uf: '', email: '', modes: ['online'] as Mode[], val: '', bio: '', term: false, accV: false });
  const { kind, name, num, cuf, city, uf, email, modes, val, bio, term, accV } = d;
  const put = (k: keyof typeof d) => (v: any) => setD((p) => ({ ...p, [k]: v }));
  const setKind = put('kind'), setName = put('name'), setNum = put('num'), setCuf = put('cuf'), setCity = put('city'), setUf = put('uf'), setEmail = put('email'), setModes = put('modes'), setVal = put('val'), setBio = put('bio'), setTerm = put('term'), setAccV = put('accV');
  useFocusEffect(useCallback(() => { getAccepted().then((a) => setTerm(a['termo-profissional'] === CURRENT_TERM_VERSION)); }, []));
  const [errs, setErrs] = useState<string[]>([]); const [res, setRes] = useState('');

  const send = async () => {
    const cents = Math.round(Number(val.replace(',', '.')) * 100);
    const input: ProfessionalInput = {
      name: name.trim(), kind, council: KIND_COUNCIL[kind], councilNumber: num.replace(/\D/g, ''), councilState: cuf.toUpperCase(), city: city.trim(), state: uf.toUpperCase(),
      modes, firstEvaluationCents: cents, bio: bio.trim() || undefined, contactEmail: email.trim(), acceptedTermVersion: term ? CURRENT_TERM_VERSION : '', acceptedValue: accV,
    };
    const e = validateProfessional(input);
    setErrs(e); if (e.length) return;
    const out = await submitProfessional(input);
    setRes('queued' in out && out.queued ? 'Cadastro guardado e será enviado quando houver conexão. Após a verificação do seu registro, você aparece na rede.' : 'Cadastro enviado. Seu registro no conselho será verificado antes de você aparecer na rede.');
  };

  if (res) return (<Screen><H>Obrigado!</H><Card><P>{res}</P></Card><Btn title="Voltar" onPress={() => r.back()} /></Screen>);
  return (
    <Screen>
      <H>Cadastro de profissional</H>
      <Card><P>Profissionais assinantes atendem a primeira avaliação dos alunos. O app destina uma parte da primeira parcela das mensalidades para cobrir essas avaliações.</P></Card>
      <Chips value={kind} onChange={setKind} options={(Object.keys(KIND_COUNCIL) as ProfessionalKind[]).map((k) => ({ id: k, label: PROFESSIONAL_LABEL[k] }))} />
      <Field label="Nome completo" value={name} onChangeText={setName} autoCapitalize="words" />
      <Field label={`Número do registro (${KIND_COUNCIL[kind]})`} keyboardType="number-pad" value={num} onChangeText={setNum} />
      <Field label={`UF do registro (${UFS.slice(0, 3).join(', ')}...)`} value={cuf} onChangeText={setCuf} maxLength={2} autoCapitalize="characters" />
      <Field label="Cidade de atendimento" value={city} onChangeText={setCity} />
      <Field label="UF da cidade" value={uf} onChangeText={setUf} maxLength={2} autoCapitalize="characters" />
      <Field label="E-mail de contato (não é exibido aos alunos)" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
      <H2>Modalidade</H2>
      <Chips multi value={modes} onChange={setModes} options={[{ id: 'online', label: 'On-line' }, { id: 'presencial', label: 'Presencial' }]} />
      <Field label="Valor da primeira avaliação (R$, entre 30 e 1.000)" keyboardType="decimal-pad" value={val} onChangeText={setVal} />
      <Field label="Apresentação curta (opcional)" value={bio} onChangeText={setBio} multiline />
      <Card>
        <Check label="Toque para ler e aceitar o termo de adesão do profissional" value={term} onChange={() => r.push({ pathname: '/documento', params: { id: 'termo-profissional', aceitar: '1' } })} />
        <Check label="Aceito o valor da primeira avaliação informado acima e a forma de repasse" value={accV} onChange={setAccV} />
      </Card>
      {errs.map((e) => <AlertBox key={e} level="atencao" text={e} />)}
      <Btn title="Enviar cadastro" onPress={send} />
    </Screen>
  );
}
