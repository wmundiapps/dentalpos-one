export type LegalDocumentId =
  | 'termos-de-uso'
  | 'politica-de-privacidade'
  | 'consentimento-dados-saude'
  | 'termo-de-aceite-responsabilidade'
  | 'termo-responsavel-menor'
  | 'termo-profissional'
  | 'aviso-emergencia'
  | 'consentimento-analise-exames';

export type LegalAudience = 'todos' | 'menores' | 'profissionais';

export interface LegalDocument {
  id: LegalDocumentId;
  title: string;
  version: string;
  status: string;
  body: string;
  required: boolean;
  audience: LegalAudience;
}

export const LEGAL_VERSION = '2026-12-05';
export const LEGAL_STATUS = 'minuta — pendente de revisão jurídica e aprovação';

const TERMOS_DE_USO = `# Termos de Uso do WMundi Fit

Versão ${LEGAL_VERSION}

## 1. Quem somos e o que é o aplicativo

1.1. O WMundi Fit ("aplicativo") é oferecido pelo Instituto Ravel de Ensino Superior Ltda., CNPJ 03.162.275/0001-10, sob a marca WMundi ("WMundi", "nós").

1.2. O aplicativo é uma ferramenta de bem-estar e acompanhamento de exercícios físicos, destinada a pessoas de 10 a 80 anos. Ele oferece medição estimada de batimentos cardíacos e de saturação de oxigênio (SpO2) pela câmera do aparelho, registro e importação de pressão arterial informada pelo usuário, histórico, formulário de saúde e uma rede de profissionais (professores de educação física, médicos, nutricionistas e fisioterapeutas).

## 2. O que o aplicativo NÃO é

2.1. O aplicativo não é dispositivo médico, não diagnostica, não trata, não previne nem cura doenças e não substitui consulta, exame ou avaliação feita por profissional de saúde.

2.2. Os valores de batimentos e de SpO2 são estimativas obtidas pela câmera, sujeitas a erro por iluminação, movimento, pele, posição do dedo, aparelho e outros fatores. A pressão arterial exibida é a que o próprio usuário lançou ou importou; o aplicativo não a mede.

2.3. Nenhuma informação do aplicativo deve ser usada para iniciar, alterar ou interromper tratamento ou medicamento sem orientação de profissional habilitado.

## 3. Cadastro e conta

3.1. Para usar o aplicativo é preciso ter entre 10 e 80 anos e informar dados verdadeiros, completos e atualizados.

3.2. Menores de 18 anos só podem usar o aplicativo com autorização e acompanhamento de pai, mãe ou responsável legal, nos termos do Termo do Responsável pelo Menor.

3.3. O usuário é responsável por manter o sigilo de seu acesso e por todas as atividades feitas em sua conta. Em caso de uso indevido, deve avisar o suporte imediatamente.

## 4. Documentos que fazem parte destes Termos

4.1. Fazem parte destes Termos, conforme o caso: Política de Privacidade; Consentimento para Tratamento de Dados de Saúde; Termo de Aceite e Responsabilidade; Termo do Responsável pelo Menor; Aviso de Emergência. Para profissionais, também o Termo do Profissional.

4.2. O uso das funções que envolvem dados de saúde depende do aceite específico do Consentimento para Tratamento de Dados de Saúde e do Termo de Aceite e Responsabilidade.

## 5. Regras de uso

5.1. O usuário se compromete a: (a) usar o aplicativo apenas para fins pessoais e lícitos; (b) não inserir dados falsos ou de terceiros sem autorização; (c) não tentar acessar áreas restritas, copiar, descompilar ou alterar o aplicativo; (d) não usar o aplicativo para fingir diagnóstico, atestado ou laudo.

5.2. Antes de iniciar ou intensificar qualquer programa de exercícios, o usuário deve buscar avaliação e liberação médica, especialmente se tiver doença cardíaca, pressão alta, diabetes, problemas respiratórios, estiver grávida, for idoso ou tiver qualquer dúvida sobre sua saúde.

5.3. O usuário deve interromper o exercício e procurar ajuda ao sentir qualquer sinal de alerta descrito no Aviso de Emergência.

## 6. Rede de profissionais

6.1. Os profissionais da rede são independentes, têm registro em seu conselho profissional e respondem tecnicamente por seus atos. A WMundi apresenta e facilita o contato, mas não presta o serviço de saúde nem de educação física.

6.2. O compartilhamento de dados com um profissional só ocorre se o usuário o escolher e autorizar, conforme a Política de Privacidade.

6.3. A primeira avaliação com o profissional (presencial ou on-line) segue o valor informado no aplicativo antes da contratação. A WMundi informará de forma clara as condições antes de qualquer cobrança.

## 7. Planos, pagamentos e cancelamento

7.1. As condições, valores e formas de pagamento da assinatura são apresentados no aplicativo antes da contratação.

7.2. O usuário pode cancelar a assinatura a qualquer momento pelo aplicativo ou pelo suporte, sem prejuízo do direito de arrependimento em contratações feitas fora do estabelecimento comercial, previsto no art. 49 do Código de Defesa do Consumidor (prazo de 7 dias).

## 8. Propriedade intelectual

8.1. O aplicativo, a marca WMundi, os textos, as telas e os programas são protegidos por lei. O usuário recebe licença pessoal, limitada, revogável e não exclusiva de uso, apenas para as finalidades previstas nestes Termos.

## 9. Responsabilidade

9.1. A WMundi empenha-se em manter o aplicativo funcionando e seguro, mas não garante funcionamento ininterrupto nem ausência de erros; pode haver indisponibilidades por manutenção, atualização ou falhas de terceiros (internet, lojas de aplicativos, servidores).

9.2. O uso do aplicativo é feito por conta e risco do usuário, dentro dos limites da lei. A WMundi não se responsabiliza por resultados do uso do aplicativo nem por decisões tomadas pelo usuário com base nas estimativas e informações exibidas, quando o usuário tiver sido avisado de suas limitações, como nestes Termos.

9.3. Nada nestes Termos exclui ou limita a responsabilidade da WMundi quando a lei não permitir, em especial a responsabilidade por defeito na prestação do serviço e por falha no dever de informar, prevista no Código de Defesa do Consumidor (Lei 8.078/1990), nem os direitos do titular previstos na LGPD (Lei 13.709/2018).

## 10. Alterações destes Termos

10.1. Podemos atualizar estes Termos. Mudanças relevantes serão comunicadas no aplicativo e, quando exigirem novo consentimento, será pedido novo aceite. A versão vigente está indicada no início deste documento.

## 11. Lei aplicável e contato

11.1. Aplica-se a lei brasileira. Fica garantido ao consumidor o direito de ajuizar ação no foro de seu domicílio.

11.2. Dúvidas, solicitações e reclamações: encarregado de dados e suporte, robsonravel@wmundi.com.
`;

const POLITICA_DE_PRIVACIDADE = `# Política de Privacidade do WMundi Fit

Versão ${LEGAL_VERSION}

## 1. Quem é o controlador

1.1. O controlador dos dados pessoais tratados pelo aplicativo é o Instituto Ravel de Ensino Superior Ltda., CNPJ 03.162.275/0001-10, marca WMundi.

1.2. Encarregado pelo tratamento de dados pessoais (DPO): robsonravel@wmundi.com.

## 2. Quais dados tratamos

2.1. Dados de cadastro: nome, data de nascimento, e-mail, telefone, cidade e senha (armazenada de forma protegida).

2.2. Dados pessoais sensíveis de saúde, tratados somente com seu consentimento específico e destacado: medições de batimentos e SpO2 estimados, pressão arterial lançada ou importada, respostas do formulário de saúde (condições, medicamentos, lesões, histórico de exercícios), peso, altura e histórico de treinos.

2.3. Dados do responsável legal, quando o usuário é menor de 18 anos: nome, CPF e grau de parentesco.

2.4. Dados de profissionais: nome, número de registro no conselho (CREF, CRM, CRN, CREFITO), especialidade, cidade, forma de atendimento e dados para repasse.

2.5. Dados técnicos: modelo do aparelho, sistema operacional, versão do aplicativo, registros de erro e de acesso, necessários à segurança e ao funcionamento.

2.6. Câmera: a câmera é usada para estimar batimentos e SpO2. O sinal é processado no próprio aparelho. Nenhum vídeo ou imagem é gravado nem enviado aos nossos servidores; apenas o resultado numérico da medição é guardado, se você assim escolher.

## 3. Para que usamos os dados e em que base legal (LGPD, arts. 7º, 11 e 14)

3.1. Execução do contrato e dos procedimentos preliminares (art. 7º, V): criar e manter sua conta, fornecer as funções do aplicativo e gerir a assinatura.

3.2. Consentimento (art. 7º, I e art. 11, I): tratar dados de saúde, exibir histórico e gráficos e, se você escolher, compartilhá-los com profissionais. O consentimento é dado em documento separado, de forma específica e destacada, e pode ser revogado a qualquer momento.

3.3. Cumprimento de obrigação legal ou regulatória (art. 7º, II): guarda de registros de acesso (Marco Civil da Internet), obrigações fiscais e atendimento a ordens de autoridades.

3.4. Exercício regular de direitos (art. 7º, VI): defesa em processos judiciais, administrativos ou arbitrais.

3.5. Legítimo interesse (art. 7º, IX), com avaliação de impacto e sem prejudicar seus direitos: segurança, prevenção a fraudes, melhoria do aplicativo com dados agregados e não identificados. Dados de saúde não são tratados com base em legítimo interesse.

3.6. Não vendemos dados pessoais e não os usamos para publicidade de terceiros. Não tomamos decisões automatizadas que produzam efeitos jurídicos sobre você; as estimativas exibidas têm função informativa.

## 4. Compartilhamento

4.1. Profissionais: seus dados de saúde só são compartilhados com o profissional que você escolher e autorizar, para a finalidade indicada (por exemplo, a primeira avaliação), e você pode retirar o acesso quando quiser. O profissional passa a ser responsável pelo tratamento dos dados que receber e está obrigado a sigilo pelo Termo do Profissional e pelas normas de seu conselho.

4.2. Operadores: prestadores que tratam dados em nosso nome (hospedagem, banco de dados, envio de e-mails e mensagens, pagamentos, suporte), sob contrato e com dever de segurança e confidencialidade.

4.3. Autoridades: quando houver obrigação legal ou ordem de autoridade competente.

4.4. Não compartilhamos dados de saúde com anunciantes, planos de saúde, empregadores ou instituições de ensino.

## 5. Transferência internacional

5.1. Alguns prestadores de serviço podem armazenar ou processar dados em servidores fora do Brasil. Nesses casos, a transferência observa o art. 33 da LGPD, com garantias adequadas (como cláusulas contratuais padrão ou país com grau de proteção adequado) e, quando exigido, seu consentimento.

## 6. Por quanto tempo guardamos os dados

6.1. Dados de cadastro e de saúde: enquanto sua conta estiver ativa. Ao excluir a conta ou revogar o consentimento, os dados de saúde são eliminados ou anonimizados em até 30 dias, salvo se houver obrigação legal de guarda ou necessidade de defesa em processo.

6.2. Registros de consentimento e de aceite dos termos: 5 anos após o encerramento da conta, para comprovação.

6.3. Registros de acesso ao aplicativo: 6 meses, conforme o art. 15 do Marco Civil da Internet, ou por mais tempo se exigido por ordem legal.

6.4. Dados fiscais e financeiros: pelo prazo exigido pela legislação tributária.

6.5. Os prazos desta cláusula são propostos e dependem de confirmação na revisão jurídica.

## 7. Seus direitos como titular (LGPD, art. 18)

7.1. Você pode solicitar, a qualquer momento e gratuitamente: (a) confirmação de que tratamos seus dados; (b) acesso; (c) correção de dados incompletos, inexatos ou desatualizados; (d) anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desacordo com a lei; (e) portabilidade; (f) eliminação dos dados tratados com consentimento; (g) informação sobre com quem compartilhamos; (h) informação sobre a possibilidade de não consentir e suas consequências; (i) revogação do consentimento; (j) revisão de decisões automatizadas, se houver; (k) oposição a tratamento feito sem consentimento, quando em desacordo com a lei.

7.2. Para exercer esses direitos, escreva para robsonravel@wmundi.com. Responderemos em prazo razoável e, no máximo, no prazo da regulamentação aplicável. Podemos pedir confirmação de identidade para sua segurança.

7.3. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).

## 8. Crianças e adolescentes (LGPD, art. 14)

8.1. O aplicativo admite usuários a partir de 10 anos. O tratamento de dados de crianças (até 12 anos incompletos) e de adolescentes (de 12 a 17 anos) é feito no seu melhor interesse e depende de consentimento específico e em destaque dado por pelo menos um dos pais ou pelo responsável legal, registrado no Termo do Responsável pelo Menor.

8.2. Coletamos apenas os dados necessários ao uso do aplicativo pelo menor. Não usamos dados de menores para publicidade nem os compartilhamos com profissionais sem autorização do responsável.

8.3. O responsável pode, a qualquer momento, acessar, corrigir, excluir os dados do menor e revogar o consentimento, escrevendo para o encarregado.

## 9. Segurança

9.1. Adotamos medidas técnicas e administrativas razoáveis para proteger os dados: criptografia em trânsito, controle de acesso, separação de dados de saúde, registro de acessos e limitação de pessoas autorizadas. Nenhum sistema é totalmente imune a incidentes.

9.2. Em caso de incidente de segurança que possa acarretar risco ou dano relevante, comunicaremos você e a ANPD, conforme a LGPD, art. 48.

## 10. Cookies e tecnologias semelhantes

10.1. O aplicativo móvel usa armazenamento local do aparelho para manter sua sessão e preferências. Eventual site da WMundi terá política de cookies própria.

## 11. Alterações desta Política

11.1. Podemos atualizar esta Política. Mudanças relevantes serão informadas no aplicativo e, se alterarem a finalidade do tratamento de dados sensíveis, será pedido novo consentimento.

## 12. Contato

12.1. Encarregado de dados (DPO): robsonravel@wmundi.com.
`;

const CONSENTIMENTO_DADOS_SAUDE = `# Consentimento para Tratamento de Dados de Saúde

Versão ${LEGAL_VERSION}

Este documento é separado dos Termos de Uso e da Política de Privacidade. Você pode usar partes do aplicativo sem aceitá-lo, mas as funções de medição, histórico e formulário de saúde dependem dele.

## 1. Quem pede o consentimento

1.1. Instituto Ravel de Ensino Superior Ltda., CNPJ 03.162.275/0001-10, marca WMundi, controlador dos dados. Encarregado: robsonravel@wmundi.com.

## 2. Quais dados de saúde serão tratados

2.1. Estimativas de batimentos cardíacos e de SpO2 obtidas pela câmera; pressão arterial que você lançar ou importar; respostas do formulário de saúde (condições, medicamentos, lesões, histórico de exercícios); peso, altura e histórico de treinos e medições.

## 3. Para que

3.1. Exclusivamente para: (a) exibir suas medições, histórico e gráficos; (b) personalizar a orientação geral de exercícios do aplicativo; (c) permitir que você, se quiser, compartilhe seus dados com o profissional que escolher; (d) segurança, correção de erros e cumprimento de obrigações legais.

3.2. Não usaremos seus dados de saúde para publicidade, nem os venderemos ou compartilharemos com planos de saúde, empregadores ou anunciantes.

## 4. Como o sinal da câmera é tratado

4.1. O processamento do sinal da câmera acontece no aparelho. Nenhum vídeo ou imagem é enviado. Somente o resultado numérico é guardado, conforme sua escolha.

## 5. Compartilhamento com profissionais

5.1. O compartilhamento com um profissional só ocorre se você o escolher e autorizar, de forma separada, para cada profissional, e pode ser desfeito a qualquer momento.

## 6. Seus direitos e a revogação

6.1. Você pode revogar este consentimento a qualquer momento, de forma gratuita e facilitada, no aplicativo (Perfil, Privacidade) ou por e-mail para robsonravel@wmundi.com.

6.2. A revogação não afeta o tratamento já feito com base neste consentimento antes dela. Após a revogação, as funções que dependem dos dados de saúde deixam de funcionar e os dados serão eliminados ou anonimizados em até 30 dias, salvo obrigação legal de guarda.

6.3. Você pode, ainda, exercer todos os direitos do art. 18 da LGPD, descritos na Política de Privacidade.

## 7. Consequência de não consentir

7.1. Se você não consentir, não poderá usar medições, histórico e formulário de saúde. O restante do aplicativo que não dependa de dados de saúde poderá continuar disponível, quando tecnicamente possível.

## 8. Declaração

8.1. Declaro que li e entendi este documento e consinto, de forma livre, informada, inequívoca, específica e destacada, com o tratamento dos meus dados pessoais sensíveis de saúde para as finalidades acima (LGPD, art. 11, I).

8.2. Se o titular é menor de 18 anos, o consentimento é dado por um dos pais ou pelo responsável legal, conforme o Termo do Responsável pelo Menor.
`;

const TERMO_DE_ACEITE_RESPONSABILIDADE = `# Termo de Aceite e Responsabilidade ("Li e aceito")

Versão ${LEGAL_VERSION}

## 1. Ciência sobre a natureza do aplicativo

1.1. Declaro estar ciente de que o WMundi Fit é um aplicativo de bem-estar e acompanhamento de exercícios; não é dispositivo médico, não diagnostica doenças e não substitui consulta, exame ou avaliação médica.

1.2. Sei que os batimentos e a SpO2 exibidos são estimativas feitas pela câmera, que podem divergir de aparelhos médicos certificados, e que a pressão arterial exibida é a que eu mesmo lancei ou importei.

## 2. Liberação médica antes de começar

2.1. Entendo que, antes de iniciar ou aumentar a intensidade de exercícios, devo procurar avaliação e liberação de um médico, especialmente se tiver ou suspeitar de doença cardíaca, pressão alta, diabetes, doença respiratória, tontura ou desmaios, dores no peito, se estiver grávida, se for idoso ou se tiver qualquer dúvida.

2.2. Declaro que informei no formulário de saúde dados verdadeiros e que atualizarei as informações quando minha condição mudar.

## 3. Quando parar e procurar ajuda

3.1. Comprometo-me a parar imediatamente o exercício e procurar atendimento ao sentir dor ou aperto no peito, falta de ar intensa, tontura forte, desmaio, confusão, fraqueza de um lado do corpo, fala arrastada, batimentos muito irregulares ou qualquer mal-estar importante, conforme o Aviso de Emergência (SAMU 192, Bombeiros 193).

3.2. Sei que um valor estimado "normal" no aplicativo não significa que estou bem se eu sentir sintomas, e que um valor "alterado" também pode ser erro de medição. Em ambos os casos, o que prevalece é como me sinto e a orientação de um profissional de saúde.

## 4. Uso por conta e risco, dentro da lei

4.1. Entendo que a prática de exercícios envolve riscos e que uso o aplicativo por minha conta e risco, na medida permitida pela lei. Reconheço que as decisões que tomo (como treinar, interromper ou mudar tratamento) são minhas.

4.2. Declaro ter sido informado de que a WMundi não assume responsabilidade por resultados do uso do aplicativo nem por decisões minhas tomadas contra os avisos aqui dados, dentro dos limites da lei.

4.3. Este termo não afasta os direitos que a lei me assegura, em especial os do Código de Defesa do Consumidor e da LGPD, nem a responsabilidade da WMundi por defeito do serviço ou por falha no dever de informar.

## 5. Aceite

5.1. Declaro que li, entendi e aceito este termo. O aceite fica registrado com data, hora e versão do documento.
`;

const TERMO_RESPONSAVEL_MENOR = `# Termo do Responsável Legal pelo Menor (10 a 17 anos)

Versão ${LEGAL_VERSION}

## 1. Identificação

1.1. O responsável legal (pai, mãe, tutor ou curador) informa no aplicativo: nome completo, CPF, grau de parentesco com o menor e contato. Também são registrados o nome e a idade do menor.

1.2. O CPF é validado e usado apenas para identificar o responsável e comprovar a autorização.

## 2. Autorização

2.1. Declaro ser o responsável legal pelo menor indicado e autorizo o uso do WMundi Fit por ele, ciente de que o aplicativo é de bem-estar, não é dispositivo médico e não diagnostica nem substitui avaliação médica.

2.2. Declaro ter lido e aceito, em nome do menor e no meu próprio nome, os Termos de Uso, a Política de Privacidade, o Termo de Aceite e Responsabilidade e o Aviso de Emergência.

## 3. Compromisso de acompanhamento e supervisão

3.1. Comprometo-me a acompanhar os treinos do menor, estando presente ou garantindo supervisão de adulto responsável, especialmente em exercícios de maior esforço e nas medições.

3.2. Comprometo-me a buscar avaliação médica antes do início das atividades e sempre que houver mudança na saúde do menor, e a interromper o exercício diante de qualquer sinal do Aviso de Emergência.

3.3. Entendo que o aplicativo deve ser usado apenas com exercícios adequados à idade e à fase de desenvolvimento do menor, sem cargas excessivas, sem restrição alimentar e sem foco em metas estéticas ou de peso, salvo orientação de profissional de saúde.

## 4. Tratamento de dados do menor (LGPD, art. 14)

4.1. Consinto, de forma específica e em destaque, com o tratamento dos dados pessoais e de saúde do menor, no melhor interesse dele, para as finalidades do Consentimento para Tratamento de Dados de Saúde. Os dados são limitados ao necessário.

4.2. Os dados do menor não são usados para publicidade e só são compartilhados com um profissional se eu autorizar expressamente.

## 5. Direito de revogar

5.1. Posso, a qualquer momento, acessar, corrigir ou excluir os dados do menor, revogar este termo e cancelar a conta, pelo aplicativo ou por robsonravel@wmundi.com. Revogado o termo, o menor deixa de poder usar o aplicativo.

## 6. Mudança de maioridade

6.1. Quando o menor completar 18 anos, ele assume pessoalmente seus aceites e consentimentos, e novo aceite poderá ser solicitado.

## 7. Declaração

7.1. Declaro que as informações prestadas são verdadeiras e que li e entendi este termo. O aceite fica registrado com data, hora, versão e identificação do responsável.
`;

const TERMO_PROFISSIONAL = `# Termo de Cadastro e Adesão do Profissional

Versão ${LEGAL_VERSION}

Aplica-se a professores de educação física, médicos, nutricionistas, fisioterapeutas e outros profissionais que se cadastrem na rede do WMundi Fit.

## 1. Partes e objeto

1.1. Este termo é firmado entre o Instituto Ravel de Ensino Superior Ltda., CNPJ 03.162.275/0001-10, marca WMundi, e o profissional cadastrado.

1.2. Seu objeto é permitir que o profissional integre a rede do aplicativo e seja indicado aos usuários que o escolherem, para realizar uma primeira avaliação, presencial ou on-line.

## 2. Registro profissional e veracidade

2.1. O profissional declara possuir registro ativo e regular no conselho de sua profissão (CREF, CRM, CRN, CREFITO ou outro aplicável), informar o número verdadeiro e comunicar imediatamente qualquer suspensão, cancelamento ou restrição.

2.2. As informações do cadastro (formação, especialidade, cidade, forma de atendimento) devem ser verdadeiras e atualizadas. A WMundi poderá conferir o registro junto ao conselho e suspender o cadastro em caso de irregularidade.

## 3. Valor da primeira avaliação e repasse

3.1. O profissional informa e aceita o valor da primeira avaliação (presencial e/ou on-line), que será exibido ao usuário antes da escolha.

3.2. O repasse do valor da primeira avaliação é feito a partir de parte da primeira parcela da mensalidade paga pelo aluno que assinar o aplicativo e escolher o profissional, nos percentuais e prazos informados no cadastro. O repasse depende do pagamento efetivo da parcela e da realização da avaliação, e não há garantia de número mínimo de alunos nem de ganho.

3.3. Os tributos, taxas e encargos incidentes sobre os valores recebidos são de responsabilidade de cada parte, na forma da lei. O profissional emitirá os documentos fiscais exigidos para o repasse.

3.4. Em caso de estorno, cancelamento ou devolução ao aluno nos termos da lei, o repasse correspondente poderá ser ajustado ou compensado em repasses futuros.

## 4. Autonomia, ausência de vínculo e responsabilidade técnica

4.1. O profissional atua com plena autonomia técnica e profissional, define seus métodos, horários e condutas e responde exclusivamente por seus atos técnicos, éticos e civis, inclusive perante seu conselho.

4.2. Este termo não cria vínculo empregatício, societário, de representação ou de exclusividade entre o profissional e a WMundi.

4.3. A WMundi não presta serviços de saúde nem de educação física, e não responde pela conduta técnica do profissional, ressalvada a responsabilidade que a lei atribuir à plataforma.

## 5. Ética e sem promessa de resultado

5.1. O profissional compromete-se a cumprir o código de ética de sua profissão, tratar os alunos com respeito e não discriminar.

5.2. É vedado prometer resultados, cura, emagrecimento ou ganhos garantidos, bem como usar as estimativas do aplicativo como diagnóstico. O profissional deve avaliar o aluno por seus próprios meios e critérios, e orientar procura de atendimento médico quando necessário.

5.3. O profissional deve respeitar as regras de publicidade de seu conselho.

## 6. Sigilo e proteção de dados

6.1. Os dados do aluno, em especial os de saúde, são sigilosos. O profissional só os acessará se o aluno o autorizar, usará apenas para a avaliação e o acompanhamento combinados, não os repassará a terceiros e os eliminará ou guardará conforme as normas de seu conselho e a LGPD.

6.2. O profissional é controlador independente dos dados que receber e responde por seu tratamento, devendo comunicar à WMundi, em até 48 horas, qualquer incidente envolvendo esses dados.

6.3. Atendimentos de menores de 18 anos exigem a presença ou o consentimento do responsável legal.

## 7. Vigência e encerramento

7.1. O termo vale por prazo indeterminado. Qualquer parte pode encerrá-lo mediante aviso, sem multa, respeitadas as avaliações já agendadas e os repasses devidos.

7.2. A WMundi poderá suspender ou excluir o profissional em caso de descumprimento, denúncias fundamentadas ou irregularidade de registro, garantido o direito de explicação.

## 8. Disposições finais

8.1. Aplica-se a lei brasileira. Dúvidas e comunicações: robsonravel@wmundi.com.

8.2. O aceite fica registrado com data, hora, versão e dados do profissional, inclusive número do registro no conselho.
`;

const AVISO_EMERGENCIA = `# Aviso de Emergência

Versão ${LEGAL_VERSION}

## 1. Quando procurar ajuda imediatamente

1.1. Pare o exercício e procure atendimento de urgência se sentir ou observar em alguém:
- dor ou aperto no peito;
- falta de ar intensa ou que não passa em repouso;
- desmaio ou quase desmaio;
- confusão mental ou dificuldade de acordar;
- fraqueza ou formigamento em um lado do corpo;
- fala arrastada ou dificuldade de falar;
- batimentos muito irregulares, muito rápidos ou muito lentos, com mal-estar;
- SpO2 estimada persistentemente baixa, principalmente se houver sintomas;
- pressão arterial muito alta, principalmente se houver dor de cabeça forte, dor no peito, falta de ar, confusão ou alterações da visão.

## 2. Como pedir ajuda no Brasil

2.1. Ligue para o SAMU: 192.

2.2. Ligue para os Bombeiros: 193.

2.3. Se possível, não fique sozinho, sente-se ou deite-se em local seguro e informe o que está sentindo.

## 3. Importante

3.1. O aplicativo não diagnostica. Os valores são estimativas e podem estar errados; um valor aparentemente normal não afasta uma emergência se você tem sintomas.

3.2. Não adie atendimento para repetir medições no aplicativo.

3.3. O que prevalece é como você se sente e a orientação de profissional de saúde.
`;

export const TERMOS_DE_USO_DOC: LegalDocument = {
  id: 'termos-de-uso',
  title: 'Termos de Uso',
  version: LEGAL_VERSION,
  status: LEGAL_STATUS,
  body: TERMOS_DE_USO,
  required: true,
  audience: 'todos',
};

export const POLITICA_DE_PRIVACIDADE_DOC: LegalDocument = {
  id: 'politica-de-privacidade',
  title: 'Política de Privacidade',
  version: LEGAL_VERSION,
  status: LEGAL_STATUS,
  body: POLITICA_DE_PRIVACIDADE,
  required: true,
  audience: 'todos',
};

export const CONSENTIMENTO_DADOS_SAUDE_DOC: LegalDocument = {
  id: 'consentimento-dados-saude',
  title: 'Consentimento para Tratamento de Dados de Saúde',
  version: LEGAL_VERSION,
  status: LEGAL_STATUS,
  body: CONSENTIMENTO_DADOS_SAUDE,
  required: true,
  audience: 'todos',
};

export const TERMO_DE_ACEITE_RESPONSABILIDADE_DOC: LegalDocument = {
  id: 'termo-de-aceite-responsabilidade',
  title: 'Termo de Aceite e Responsabilidade',
  version: LEGAL_VERSION,
  status: LEGAL_STATUS,
  body: TERMO_DE_ACEITE_RESPONSABILIDADE,
  required: true,
  audience: 'todos',
};

export const TERMO_RESPONSAVEL_MENOR_DOC: LegalDocument = {
  id: 'termo-responsavel-menor',
  title: 'Termo do Responsável Legal pelo Menor',
  version: LEGAL_VERSION,
  status: LEGAL_STATUS,
  body: TERMO_RESPONSAVEL_MENOR,
  required: true,
  audience: 'menores',
};

export const TERMO_PROFISSIONAL_DOC: LegalDocument = {
  id: 'termo-profissional',
  title: 'Termo de Cadastro e Adesão do Profissional',
  version: LEGAL_VERSION,
  status: LEGAL_STATUS,
  body: TERMO_PROFISSIONAL,
  required: true,
  audience: 'profissionais',
};

export const AVISO_EMERGENCIA_DOC: LegalDocument = {
  id: 'aviso-emergencia',
  title: 'Aviso de Emergência',
  version: LEGAL_VERSION,
  status: LEGAL_STATUS,
  body: AVISO_EMERGENCIA,
  required: true,
  audience: 'todos',
};

const CONSENTIMENTO_ANALISE_EXAMES = `# Consentimento para leitura automática de exames

Versão ${LEGAL_VERSION}

## 1. O que acontece

1.1. Ao enviar a foto ou o PDF de um exame, o arquivo é enviado pela internet, de forma protegida, a um serviço automatizado que lê os valores e sugere restrições de exercícios. O arquivo não é guardado pela WMundi: o aplicativo guarda apenas os valores lidos e as restrições, no seu aparelho.

1.2. O serviço automatizado pode errar ao ler ou interpretar. Confira os valores mostrados e corrija o que estiver errado antes de salvar.

## 2. O que a leitura NÃO é

2.1. A leitura não é laudo, diagnóstico nem prescrição. As restrições sugeridas servem apenas para escolher exercícios com mais cuidado e para lembrar você de conversar com seu médico.

2.2. A decisão sobre treinar ou não é sua e do seu médico. Sinais de alerta (dor no peito, falta de ar intensa, tontura, desmaio) exigem parar e procurar atendimento.

## 3. Dados sensíveis e consentimento

3.1. Dados de exames são dados pessoais sensíveis de saúde (LGPD, art. 11). Este consentimento é específico para esta finalidade, vale para cada envio e pode ser retirado a qualquer momento, apagando o exame no aplicativo.

3.2. Para menores de 18 anos, o envio de exames exige a presença e a autorização do responsável legal.

3.3. Encarregado de dados: robsonravel@wmundi.com.

Marque "Li e aceito" no final para autorizar.`;

export const CONSENTIMENTO_ANALISE_EXAMES_DOC: LegalDocument = {
  id: 'consentimento-analise-exames',
  title: 'Consentimento para leitura automática de exames',
  version: LEGAL_VERSION,
  status: LEGAL_STATUS,
  body: CONSENTIMENTO_ANALISE_EXAMES,
  required: false,
  audience: 'todos',
};
