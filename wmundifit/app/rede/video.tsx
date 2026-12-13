import React from 'react';
import { Linking, Platform, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Screen, Card, H, P, Btn } from '../../src/ui/kit';
import { useApp } from '../../src/state/AppState';

export default function Video() {
  const { room, title } = useLocalSearchParams<{ room: string; title?: string }>();
  const { name } = useApp();
  const url = `https://meet.jit.si/${room}#config.prejoinPageEnabled=false&config.disableDeepLinking=true&userInfo.displayName=${encodeURIComponent(name || 'Aluno')}`;
  return (
    <Screen footer={false}>
      <H>Consulta por vídeo</H>
      {!!title && <P sub>{title}</P>}
      {Platform.OS === 'web' ? (
        <View style={{ height: 520, borderRadius: 20, overflow: 'hidden', borderWidth: 2, borderColor: '#00FFD5', backgroundColor: '#000' }}>
          {React.createElement('iframe', { src: url, allow: 'camera; microphone; fullscreen; display-capture; autoplay', style: { width: '100%', height: '100%', border: 0 }, title: 'Videochamada' })}
        </View>
      ) : (
        <Card><P>A videochamada abre dentro do navegador do celular.</P><Btn title="Entrar na videochamada" onPress={() => Linking.openURL(url).catch(() => {})} /></Card>
      )}
      <P sub>Permita o uso da câmera e do microfone quando o navegador pedir. O profissional entra na mesma sala pelo painel dele. Esta sala usa um serviço público de vídeo para testes; para a versão final usaremos uma sala com acesso controlado.</P>
    </Screen>
  );
}
