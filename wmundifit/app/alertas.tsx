import React from 'react';
import { Linking } from 'react-native';
import { Screen, Card, H, H2, P, Btn } from '../src/ui/kit';
import { EMERGENCY_SIGNS, getDocument } from '../src/legal';

export default function Alertas() {
  return (
    <Screen>
      <H>Sinais para procurar ajuda</H>
      <Card>
        <H2>Procure atendimento imediato se tiver:</H2>
        {EMERGENCY_SIGNS.map((s) => <P key={s}>• {s}</P>)}
        <Btn title="Ligar para o SAMU (192)" kind="danger" onPress={() => Linking.openURL('tel:192')} />
        <Btn title="Ligar para os Bombeiros (193)" kind="ghost" onPress={() => Linking.openURL('tel:193')} />
      </Card>
      <Card>
        <P sub>O app não diagnostica. Valores fora da faixa esperada são apenas um aviso para você buscar avaliação de um profissional de saúde.</P>
        <P sub>Pare o exercício e descanse ao sentir dor, tontura, falta de ar fora do normal ou mal-estar.</P>
      </Card>
    </Screen>
  );
}
