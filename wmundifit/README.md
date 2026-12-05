# WMundi Fit

App de bem-estar (iOS e Android, React Native + Expo). Não diagnostica nem substitui avaliação médica.

## Rodar
```bash
cd wmundifit
npm install
npm test            # algoritmo de BPM e sessão de medição, com sinais simulados
npm run typecheck
```

## Testar a tela Medir no celular
A câmera com flash usa `react-native-vision-camera`, que **não roda no Expo Go**. Gere um build de desenvolvimento:
```bash
npx expo prebuild
npx expo run:android      # ou: npx expo run:ios (precisa de Mac e Xcode)
```
Abra o app, toque em **Medir batimentos** > **Começar**, permita a câmera, cubra a lente traseira e o flash com a ponta do dedo e fique parado por 30 s.

## Privacidade
O processamento do sinal é feito no aparelho. Cada quadro vira uma média de cor; nenhum vídeo é gravado ou enviado.
