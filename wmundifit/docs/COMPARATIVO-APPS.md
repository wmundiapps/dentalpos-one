# WMundi Fit — Comparativo de apps de saúde, bem-estar e treino

Data da pesquisa: 05/12/2026. Foco: o que é relevante para o Brasil.

Legenda de confiança: **[confirmado]** = encontrado em fonte citada no fim; **[não confirmado]** = não apareceu nas fontes desta pesquisa (vem de conhecimento geral e precisa ser conferido antes de decidir qualquer coisa). Preços mudam por região, loja de aplicativos e promoção: conferir sempre no app ou site oficial.

---

## 1. Plataformas de saúde dos celulares e relógios

### Apple Saúde (Apple Health / Apple Watch)
- **O que faz bem:** central de dados do iPhone, com integração ampla de apps e relógio. Aviso de possível hipertensão no Apple Watch (Series 9, 10, 11, Ultra 2 e Ultra 3 nas fontes), liberado no Brasil em 27/01/2026 após aval da Anvisa; funciona em segundo plano, analisando períodos de 30 dias. [confirmado]
- **O que falta:** não mede a pressão de fato; só indica risco e não substitui consulta. Exige relógio recente e watchOS 26. Sem plano de exercício por faixa etária ou condição (osteoporose, sarcopenia) e sem rede de profissionais. [confirmado / lacunas por inferência]
- **Preço:** app Saúde gratuito; o custo está no hardware. Serviço de treino por assinatura (Fitness+) [não confirmado no Brasil].
- **Avisos legais e dados:** recurso tratado como dispositivo médico regularizado na Anvisa, com texto de que não substitui avaliação médica. [confirmado] Criptografia dos dados e política de privacidade: [não confirmado].

### Samsung Health (e Samsung Health Monitor)
- **O que faz bem:** pressão arterial e ECG no relógio com registro na Anvisa (aprovação de 2020 para Galaxy Watch Active 2 e Galaxy Watch 3; matéria da Exame cita Watch 6 e 7, a conferir no cadastro da Anvisa). [confirmado / parcial]
- **O que falta:** a pressão exige calibração com aparelho de braçadeira registrado na Anvisa e certificado pelo Inmetro, vale só para a pessoa que calibrou, com recalibração periódica. Não indicado para menores de 22 anos, durante atividade física, sobre tatuagem no pulso e fora de 12 a 40 °C. Não diagnostica hipertensão. [confirmado]
- **Preço:** app gratuito; custo no relógio. [não confirmado em detalhe]
- **Avisos legais e dados:** manual de uso (IFU) específico para o Brasil, com restrições explícitas. É o melhor exemplo local de como tratar medição de pressão. [confirmado]

### Google Fit / Health Connect / Fitbit (agora Google Health)
- **O que faz bem:** o Health Connect é a camada de troca de dados no Android; apps de terceiros leem e gravam passos, frequência cardíaca, pressão etc. com permissão do usuário. [confirmado em parte]
- **Situação atual:** as APIs do Google Fit só terão suporte até o fim de 2026, e o Google recomenda Health Connect (mobile) e Google Health API (nuvem). A Fitbit Web API legada será desligada em 30/09/2026. O app Fitbit virou o app Google Health em 19/05/2026. A data de encerramento do app Google Fit em si tem fontes conflitantes. [confirmado, com conflito]
- **O que falta:** foco em coleta, não em orientação de exercício por condição de saúde. A migração deixa usuários e desenvolvedores em transição.
- **Preço:** Fitbit Premium e preços atuais no Brasil: [não confirmado].
- **Avisos legais e dados:** permissões por tipo de dado, controladas pelo usuário (Health Connect). Detalhes de retenção: [não confirmado].

**Lição para o WMundi Fit:** não construir nada novo sobre a API do Google Fit. Usar Health Connect (Android) e HealthKit (iOS).

---

## 2. Apps de treino

### Nike Training Club
- **Bem:** conteúdo de treino em vídeo, variado e gratuito. O plano Premium (antes US$ 14,99/mês) foi encerrado em 2020 e o app ficou gratuito o ano todo. [confirmado]
- **Falta:** pensado para público jovem e saudável; sem triagem de saúde, sem foco em osteoporose, sarcopenia ou idosos, sem profissional humano. [inferência]
- **Preço:** gratuito. [confirmado]
- **Avisos/dados:** padrão de aviso para consultar médico antes de iniciar; política de dados da Nike [não confirmado].

### Freeletics
- **Bem:** treino com peso do corpo, plano personalizado por objetivo; versão gratuita limitada. [confirmado]
- **Falta:** foco em HIIT e público ativo; sem rede de profissionais locais; reclamações de renovação automática no Trustpilot. [confirmado em parte]
- **Preço:** planos de 3, 6 e 12 meses, sem opção mensal (US$ 34,99 a 79,99 nos EUA segundo uma resenha de 2026; na Europa, 12 meses a 79,99 euros). Valor em reais: [não confirmado].
- **Avisos/dados:** [não confirmado].

### Strava
- **Bem:** rede social de corrida e ciclismo, comunidade e segmentos. [conhecimento geral]
- **Falta:** público esportivo; sem orientação para saúde, idosos ou reabilitação.
- **Preço:** nos EUA, US$ 11,99/mês ou US$ 79,99/ano; plano família US$ 139,99/ano; estudantes com 50% de desconto no anual. Valores no Brasil: [não confirmado].
- **Avisos/dados:** mapas e rotas públicas por padrão podem expor local de moradia; [não confirmado nas fontes], mas é um ponto de atenção conhecido.

### Smart Fit (app)
- **Bem:** app ligado à maior rede de academias do país (1.500+ unidades segundo cupons), com reserva e treino. [confirmado em parte]
- **Falta:** depende de ser aluno; foco em quem frequenta academia; pouca coisa para osteoporose ou sarcopenia. [inferência]
- **Preço:** planos de academia (referência de sites de cupom: Smart a partir de R$ 99,90 e Black de R$ 129,90 a R$ 139,90; preços variam por unidade e promoção, além de taxa anual de cerca de R$ 150). Fonte não oficial. [parcialmente confirmado]
- **Avisos/dados:** contrato da academia; detalhes de dados de saúde [não confirmado].

### Wellhub (antigo Gympass)
- **Bem:** benefício corporativo com mais de 39 mil academias e estúdios, uma assinatura para várias atividades. [confirmado]
- **Falta:** só acessível por empresa contratante (sem assinatura direta de pessoa física, segundo o Canaltech); não cuida de saúde clínica nem de idosos fora do mercado de trabalho. [confirmado]
- **Preço:** varia com número de colaboradores e plano; o colaborador vê o valor no app; reajuste ao menos uma vez por ano. Planos citados em reportagem sem data (R$ 35 a R$ 699) são duvidosos. [confirmado em parte]
- **Avisos/dados:** [não confirmado].

### Tecnofit
- **Bem:** software de gestão de academias e estúdios, com app do aluno (login com e-mail e CPF cadastrados na academia), app de gestão (agenda, fichas, faturamento, lista de espera) e app para personal trainer (gratuito para baixar; plano grátis até cerca de 20 alunos e taxa de 10% por cobrança via Stripe, segundo comparativo de terceiros). [confirmado, preços de terceiros]
- **Falta:** ferramenta para quem já é aluno; não é app de bem-estar aberto ao público nem de saúde. [inferência]
- **Preço:** tabela oficial da Tecnofit para academias não foi encontrada. [não confirmado]
- **Avisos/dados:** [não confirmado].

### MyFitnessPal
- **Bem:** maior base de alimentos para contar calorias; útil para emagrecimento. [conhecimento geral]
- **Falta:** não é app de exercício; foco em nutrição, base de alimentos brasileiros e porções locais é ponto a conferir [não confirmado]; sem orientação por condição de saúde.
- **Preço:** versão gratuita e Premium+ citada a US$ 24,99/mês ou US$ 99,99/ano, com teste de 7 dias (fonte agregadora, valor único, não oficial). [parcialmente confirmado]
- **Avisos/dados:** [não confirmado].

---

## 3. Frequência cardíaca por câmera e variabilidade

### Cardiio e apps semelhantes de BPM por câmera
- **Bem:** o estudo de validação do Cardiio (2017, adultos jovens saudáveis, comparado a ECG de 12 derivações) concluiu que a frequência cardíaca era precisa em repouso e depois de exercício moderado e intenso. Medir com o dedo na câmera é mais preciso do que pelo rosto, que sofre mais com movimento. [confirmado]
- **Falta:** amostra pequena, jovem e saudável; a qualidade cai com luz fraca, movimento, câmera simples e ângulo/distância. Não foram encontrados dados de SpO2 por câmera nem testes de tom de pele específicos do Cardiio. [confirmado como lacuna de evidência]
- **Preço e avisos:** [não confirmado].

### Welltory
- **Bem:** variabilidade da frequência cardíaca (HRV) por câmera ou dispositivo, com foco em estresse e energia. Declara que a precisão do método equivale a ECG, mas é alegação do fabricante, sem validação independente verificada. [confirmado como alegação]
- **Falta:** o próprio app diz que não mede pressão arterial nem outros sinais vitais pela câmera e que serve para bem-estar, não diagnóstico. [confirmado]
- **Preço:** [não confirmado].
- **Avisos/dados:** avisos nas lojas de que não substitui orientação médica; política específica para dados de saúde do consumidor, que lista leituras de câmera, condições e medicamentos informados pelo usuário. Compartilhamento e retenção não foram lidos por completo. [confirmado em parte]

---

## 4. Osteoporose, sarcopenia e idosos

Os apps tradicionais pedidos (Burst, Keep Moving, OsteoStrong, SilverSneakers) não apareceram nesta pesquisa e não são tratados aqui. [não confirmado]

- **Bone-IQ (osteoporose):** treino de força, equilíbrio e impacto de 30 a 40 minutos; 2 semanas de teste grátis, depois plano pago. [confirmado]
- **Brick House Bones (osteopenia, osteoporose, baixa densidade óssea):** treino de força estruturado, baseado em pesquisa. [confirmado]
- **Exercise for Older Adults:** app geral de exercícios e recomendações de atividade para idosos, com compras dentro do app; não é específico para condição óssea ou muscular. [confirmado]
- **Evidência:** ensaio clínico de 2025 (58 idosos com sarcopenia) mostrou que 4 semanas de treino de resistência remoto deram ganho de força e equilíbrio comparável ao feito com fisioterapeuta, mas com baixa adesão em treino sem supervisão, por medo de lesão e falta de motivação. [confirmado]
- **Lacuna:** todos em inglês e para o público americano; nenhum encontrado em português do Brasil com rede de profissionais e triagem de saúde.

---

## 5. Contexto regulatório no Brasil

- **RDC 657/2022 (Anvisa):** regula software como dispositivo médico (SaMD), em vigor desde 01/07/2022. Software com finalidade médica precisa ser regularizado. Uma fonte indica que software apenas de bem-estar fica fora da regra. [confirmado em parte] A Anvisa informou (2025) que a RDC 657 será revisada, então o texto pode ter mudado. [confirmar o texto atual no Diário Oficial]
- **Consequência prática:** BPM, SpO2 e pressão do WMundi Fit devem ser comunicados como **estimativa de bem-estar**, sem diagnóstico, sem alerta de doença e sem indicação de conduta. Qualquer função que sugira diagnóstico ou risco clínico pode exigir regularização. Esta leitura é uma análise de produto, não parecer jurídico: **levar à revisão da Dra. Roberta antes de publicar qualquer texto** (regra do projeto: texto legal só muda com aprovação do Robson).
- **LGPD:** dados de saúde são dado pessoal sensível. [conhecimento geral, base legal e consentimento a validar com a assessoria jurídica]

---

## 6. Tabela de lacunas do mercado

| Necessidade | Quem atende hoje | Lacuna que o WMundi Fit pode ocupar |
|---|---|---|
| Treino por faixa etária de 10 a 80 anos | Apps gerais (NTC, Freeletics) focam adultos jovens | Plano por idade e objetivo em um só app, em português |
| Osteoporose e sarcopenia | Bone-IQ e Brick House Bones (inglês, EUA) | Conteúdo em português do Brasil, com triagem e orientação de segurança |
| Supervisão humana | Wellhub e Tecnofit dependem de academia ou empresa | Profissional da rede acompanha o paciente, sem exigir academia |
| Pressão arterial | Apple e Samsung (relógio caro, calibração) | Registro manual, Bluetooth e leitura do app Saúde, para quem não tem relógio |
| BPM e SpO2 pela câmera | Cardiio e Welltory (BPM e HRV); SpO2 sem evidência encontrada | BPM e SpO2 como estimativa, com avisos claros e qualidade da medição visível |
| Triagem antes de treinar | Apps gerais só trazem aviso genérico | Questionário de prontidão por idade e condição, com bloqueio de conteúdo de risco |
| Integração de dados | Google Fit em desativação | Health Connect e Apple Saúde desde o início |
| Preço acessível | Assinaturas em dólar, sem plano mensal (Freeletics) | Preço em reais, mensal, cancelamento fácil |
| Encaminhamento a profissional | Praticamente nenhum | Rede de assinantes com primeira avaliação paga com parte da primeira mensalidade |
| Transparência de dados de saúde | Política longa e genérica na maioria | Resumo claro do que é coletado, por quê, e exclusão fácil |

---

## 7. Dez recomendações concretas para o WMundi Fit

1. **Triagem de prontidão antes do primeiro treino** (idade, condições, medicamentos, dores, quedas recentes), em passos curtos. Respostas de risco levam a conteúdo mais leve ou ao convite para avaliação com profissional. Inspirado nas restrições explícitas da Samsung.
2. **Trilhas por faixa etária e objetivo** (10 a 17, 18 a 39, 40 a 59, 60 a 80), com os seis objetivos (bem-estar, fit, emagrecimento, fortalecimento, osteoporose, sarcopenia). Para osteoporose e sarcopenia, combinar força, equilíbrio e impacto controlado, como os apps específicos fazem, com revisão de um profissional de educação física ou fisioterapia.
3. **Tratar BPM e SpO2 por câmera como estimativa de bem-estar.** Rótulo "estimativa" em toda tela e no histórico; indicador de qualidade da leitura (luz, movimento, dedo bem posicionado); sem diagnóstico e sem alerta de doença. A evidência de SpO2 por câmera não foi encontrada, então tratar com ainda mais cautela. Revisão jurídica antes de publicar.
4. **Pressão arterial em três origens, sempre com a origem visível:** digitada à mão, aparelho Bluetooth e leitura do Apple Saúde ou Health Connect. Aparelhos com registro na Anvisa devem ser a recomendação de compra. Mostrar só valores e tendência, sem dizer "você tem hipertensão"; a mensagem é "converse com seu médico" quando os valores repetirem fora do esperado, com texto aprovado.
5. **Integrar Health Connect e Apple Saúde desde a primeira versão** e não depender da API do Google Fit, que será encerrada em 2026. Pedir permissão dado a dado, com explicação em uma frase.
6. **Aviso legal curto na tela, completo em um clique.** Padrão: "não substitui avaliação médica; em caso de dor no peito, falta de ar ou tontura, pare e procure atendimento". Texto legal só com aprovação do Robson e revisão da Dra. Roberta, com versão e data (como já feito na política de privacidade da WMundi).
7. **Proteção a menores e idosos:** de 10 a 17 anos, cadastro e consentimento do responsável e sem medições de pressão e SpO2; para idosos, letras grandes, poucos toques, opção de familiar ou cuidador acompanhar com autorização.
8. **Rede de profissionais assinantes:** o paciente agenda a primeira avaliação paga dentro do app e uma parte da primeira mensalidade do profissional cobre esse valor, como previsto no modelo. Contato do profissional nunca aberto antes do aceite, no mesmo estilo do Indicador profissional do DentalPos. Ponto de cuidado: regras dos conselhos (CREF, CREFITO, CFM) sobre publicidade e captação [não confirmado, consultar a assessoria].
9. **Preço simples em reais, mensal, com cancelamento dentro do app.** Evitar a queixa mais comum nos concorrentes (renovação confusa). Comunicar o que é gratuito (treinos básicos e medições) e o que é pago (planos personalizados e acompanhamento).
10. **Privacidade como diferencial:** coletar o mínimo, não vender nem compartilhar dados de saúde, permitir apagar tudo no app, guardar medições com acesso restrito e logs de quem viu o quê. Política publicada em linguagem simples, com versão e data e aprovação prévia.

---

## Fontes (URLs)

Todas consultadas em 05/12/2026 por resultados de busca; algumas páginas só foram vistas em trecho de resultado, não abertas por completo.

- Wellhub: https://wellhub.com/pt-br/plans-pricing/ ; https://support.gympass.com/hc/pt-pt/articles/34530600168339-Compreender-os-pre%C3%A7os-do-plano-Wellhub ; https://canaltech.com.br/apps/o-que-e-gympass/ ; https://www.correio24horas.com.br/saude/alem-da-academia-veja-como-usar-seu-wellhub-ou-totalpass-0925
- Smart Fit: https://apps.apple.com/BR/app/id1308265270 ; https://www.cupomonline.com.br/cupom-smart-fit/ ; https://www.fm2s.com.br/blog/smart-fit
- Nike Training Club: https://appleinsider.com/articles/19/05/09/nike-training-club-adds-paid-multi-week-training-programs-nutritional-guidance ; https://www.yahoo.com/now/nike-training-club-premium-app-164643085.html ; https://tomsguide.com/reviews/nike-training-club-app
- Freeletics: https://www.sensai.fit/blog/freeletics-review ; https://apps.apple.com/us/app/id654810212?l=en-us ; https://www.trustpilot.com/review/freeletics.com
- Strava e MyFitnessPal: https://www.bikeradar.com/au/road/news/article/strava-summit-premium-details-price-52756/ ; https://www.wareable.com/sport/is-strava-premium-worth-it ; https://recurdash.com/subscription-pricing/myfitnesspal ; https://getpulsesignal.com/compare/myfitnesspal-vs-strava
- Tecnofit: https://apps.apple.com/BR/app/id1109478634 ; https://apps.apple.com/us/app/-/id6612039534 ; https://apps.apple.com/app/id1456964677 ; https://hackceleration.com/pt/labs/gratis/app-personal-trainer ; https://www.capterra.com/p/10013461/Studiio-by-Tecnofit/
- Google Fit, Health Connect, Fitbit: https://developer.android.com/health-and-fitness/health-connect/migration/fit ; https://developers.google.com/health/newsletters ; https://support.google.com/googlehealth/answer/17068213 ; https://blog.google/products-and-platforms/products/google-health/google-health-app/ ; https://9to5google.com/2026/05/10/google-health-kills-the-fitbit-we-knew-but-maybe-thats-not-a-bad-thing/ ; https://www.bgr.com/2325941/what-to-do-with-your-old-google-fit-data/
- Samsung: https://tecnoblog.net/noticias/apps-da-samsung-para-pressao-e-ecg-sao-aprovados-pela-anvisa/ ; https://news.samsung.com/br/novo-aplicativo-samsung-health-monitor-realiza-medicao-de-pressao-e-eletrocardiograma/1000 ; https://images.samsung.com/is/content/samsung/assets/br/apps/samsung-health-monitor/IFU_BP_BR_202306.pdf ; https://ictq.com.br/assuntos-regulatorios/anvisa-aprova-aplicativos-para-eletrocardiograma-e-pressao-arterial ; https://exame.com/tecnologia/examelab/smartwatch-com-eletrocardiograma-quais-realmente-funcionam-e-valem-o-investimento/
- Apple: https://tecnoblog.net/noticias/alerta-de-hipertensao-chega-ao-apple-watch-no-brasil-saiba-como-ativar/ ; https://9to5mac.com/2026/01/27/apple-watch-hypertension-notifications-now-supported-in-seven-additional-countries/ ; https://exame.com/tecnologia/apos-aval-anvisa-alerta-hipertensao-chega-apple-watch-brasil/ ; https://olhardigital.com.br/2026/01/27/reviews/apple-libera-alerta-de-pressao-alta-no-apple-watch-no-brasil/
- Welltory: https://apps.apple.com/us/app/welltory-health-heart-rate/id1074367771 ; https://welltory.com/consumer-health-data-privacy-policy/
- Cardiio e câmera: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5368348/ ; https://pubmed.ncbi.nlm.nih.gov/32047863/ ; https://mhealth.jmir.org/2021/6/e26006
- Osteoporose, sarcopenia e idosos: https://www.jmir.org/2025/1/e67846/ ; https://play.google.com/store/apps/details?id=com.boneiq ; https://apps.apple.com/app/id6762003397 ; https://apps.apple.com/us/app/id1499804902
- Regulação (Anvisa): https://antigo.anvisa.gov.br/documents/10181/5141677/RDC_657_2022_COMP.pdf/d2da154d-bd76-40ba-87ee-3d9baadb5dd3 ; https://www.mattosfilho.com.br/unico/marco-regulatorio-softwares/ ; https://www.gov.br/anvisa/pt-br/centraisdeconteudo/publicacoes/produtos-para-a-saude/manuais/manual-regularizacao-gquip

## Itens não confirmados nesta pesquisa

- Preços oficiais em reais de Wellhub, Freeletics, Strava, MyFitnessPal, Fitbit Premium e Tecnofit (academias); preço do Apple Fitness+ no Brasil.
- Políticas de privacidade e retenção de dados de Apple Saúde, Samsung Health, Fitbit/Google Health, Strava, Nike, Freeletics, MyFitnessPal, Wellhub, Tecnofit, Smart Fit e Cardiio.
- Precisão de SpO2 por câmera (nenhum estudo encontrado) e testes de tom de pele específicos do Cardiio.
- Apps de osteoporose e sarcopenia pedidos pelo nome (Burst, Keep Moving, OsteoStrong, SilverSneakers): não encontrados.
- Lista atual de modelos Samsung com pressão e ECG registrados na Anvisa (só matéria da Exame, sem fonte oficial).
- Data exata de encerramento do app Google Fit (fontes em conflito).
- Texto vigente da RDC 657/2022 após a revisão anunciada, enquadramento exato das funções do WMundi Fit, regras dos conselhos profissionais e base legal da LGPD: exigem revisão jurídica.
