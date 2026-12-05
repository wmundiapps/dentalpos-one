# WMundi Fit

Aplicativo de bem-estar e exercícios físicos (iOS e Android, React Native + Expo), de 10 a 80 anos.
**Este app é para acompanhamento de bem-estar. Não diagnostica nem substitui avaliação médica.**

## O que tem
- Onboarding com idade de 10 a 80 anos. Menores de 18 exigem termo e assinatura do responsável (nome, CPF validado, parentesco, assinatura).
- Termos de uso, política de privacidade (LGPD), consentimento de dados de saúde, termo de aceite de responsabilidade, termo do responsável pelo menor e termo do profissional (`src/legal`, cópias em `docs/legal`). **São minutas e precisam de revisão jurídica e aprovação antes da publicação.**
- Formulário de saúde (saúde geral, objetivo, tempo por dia, peso, altura, alimentação, estilo de vida, clima onde mora) com triagem que pede liberação médica quando necessário.
- Exercícios por faixa etária (10–17, 18–39, 40–59, 60–80) e objetivo (bem-estar, fit, emagrecimento, fortalecimento, osteoporose, prevenção de sarcopenia), em três níveis (bem-estar, definir o corpo, competição), com gravura dos músculos em cores diferentes, animação curta do movimento e cronômetro.
- Medir: batimentos (BPM) pela câmera traseira e flash por 30 s, onda em tempo real, qualidade do sinal, reinício automático se o dedo sair ou mexer; SpO2 estimada com curva de calibração configurável.
- Pressão: lançamento manual, Bluetooth (Blood Pressure Service), Apple Saúde (HealthKit) e Health Connect.
- Histórico em SQLite local, gráficos por dia, semana e mês, relatório em PDF para compartilhar.
- Alertas de atenção e sinais para procurar ajuda (SAMU 192), sem diagnóstico.
- Lembretes quando o aluno fica dias sem abrir o app e lembrete diário de treino.
- Equipe: sugere professor, médico, nutricionista e fisioterapeuta assinantes; cadastro de profissionais com aceite do valor da primeira avaliação; parte da primeira parcela das mensalidades cobre essas avaliações (`src/pro/split.ts`, padrão 30%, configurável).
- Servidor de profissionais independente em `server/` (veja `server/README.md`).

## Privacidade
O sinal da câmera é processado no aparelho. Cada quadro vira uma média de cor; nenhum vídeo é gravado ou enviado. Dados de saúde ficam no aparelho; à rede de profissionais vão só nome, cidade e tipo de profissional.

## Rodar
```bash
cd wmundifit
npm install
npm test            # algoritmos com sinais simulados, alertas, pressão, histórico, termos, exercícios, profissionais
npm run typecheck
```
A câmera com flash, o Bluetooth e a Saúde usam módulos nativos e **não rodam no Expo Go**. Use um build de desenvolvimento:
```bash
npx expo prebuild
npx expo run:android          # Android Studio instalado e celular com depuração USB
npx expo run:ios              # precisa de Mac com Xcode
```
Em desenvolvimento, `EXPO_PUBLIC_API_URL` aponta para o servidor de profissionais (opcional).

## Gerar o build (EAS)
```bash
npm i -g eas-cli
eas login
eas init                       # preenche extra.eas.projectId em app.json
eas build --profile preview --platform android     # APK para testar
eas build --profile production --platform all      # AAB (Google Play) e IPA (App Store)
```

## Publicar nas lojas
**Google Play** (conta de desenvolvedor, taxa única): crie o app, preencha Política de privacidade (URL pública do texto de `docs/legal`), Segurança dos dados (coleta de saúde e condicional), classificação etária e a declaração de **app de saúde** (informe que não é dispositivo médico). Envie o AAB com `eas submit -p android` e faça os testes fechados exigidos antes da produção.
**App Store** (conta Apple Developer, anual): crie o app com o bundle `br.com.wmundi.fit`, ative HealthKit, preencha "Privacidade do app" (dados de saúde e condicionais), informe idade mínima e que não há diagnóstico. Envie com `eas submit -p ios`. Inclua nas notas de revisão: "Estimativas de bem-estar; não é dispositivo médico".
Antes de publicar: revisão jurídica dos termos, aprovação do texto das lojas (`docs/LOJAS.md`), teste em aparelhos reais (veja `docs/TESTES-NO-APARELHO.md`) e revisão do posicionamento regulatório (a medição de SpO2 e pressão pode ser enquadrada como produto para saúde se houver alegação clínica; mantenha o posicionamento de bem-estar).

## Prévia no navegador
`npm run web` abre uma prévia das telas no navegador (câmera, Bluetooth, Saúde e notificações não funcionam nela, e os dados ficam só em memória). Serve para ver o visual; o teste de verdade é no celular.
