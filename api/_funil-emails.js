// Funil de acompanhamento do CompletoDonto: 30 dias de instruções + recuperação.
// Cada e-mail: { chave, dia, slot, assunto, abertura, blocos: [[titulo, texto]], dica, cta: [texto, link], fecho }
// slot "m" = manhã (1 por dia); "t" = tarde (só nos 3 últimos dias); "r" = recuperação.

const APP = 'https://app.completodonto.com.br'
const ZAP = 'https://wa.me/5544999466451'
const ZAP_TXT = '(44) 99946-6451'

// Oferta (ajuste aqui se mudar)
// Promoção de Natal (única válida): 30 dias grátis + 3 meses com 50%; +1 mês com 50% se fechar antes de acabarem os 30 dias grátis.
// Vale só para quem se cadastrou a partir do início do funil; quem aderiu a campanha anterior mantém as regras do cadastro.
const OFERTA = '3 meses com 50% de desconto (promoção de Natal)'
const OFERTA_BONUS = 'mais 1 mês com 50% (4 meses no total)'

const E = []
function add(o) { E.push(o) }

// ---------- Semana 1: começar certo ----------
add({ chave: 'd01', dia: 1, slot: 'm',
  assunto: 'Bem-vindo(a)! Nos próximos 30 dias você vai receber um e-mail por dia',
  abertura: 'Seu teste de 30 dias começou, e eu quero que você aproveite cada dia dele. Por isso, a partir de hoje você vai receber <strong>um e-mail por dia, durante 30 dias</strong>, com instruções curtas de como usar o sistema. Abra cada e-mail e leia: são 2 minutos e cada um deixa a sua clínica um passo mais organizada.',
  blocos: [
    ['Agenda inteligente e sala de espera', 'Comece cadastrando seus profissionais e abrindo a agenda. É a base de todo o resto.'],
    ['Cadastro de paciente', 'Cadastre 3 pacientes reais hoje. Com os seus dados de verdade, o sistema mostra valor muito mais rápido.'],
    ['Prontuário e odontograma', 'Abra o prontuário de um deles e veja como o atendimento fica registrado enquanto acontece.'],
    ['Avisos automáticos do sistema', 'Além destes e-mails com instruções, o próprio sistema vai te enviar avisos automáticos sobre o seu teste (quantos dias faltam e quando ele termina). Não ignore: abra e leia cada um, porque eles dizem o que fazer para não perder o acesso e para continuar de onde parou. Se algum for para o spam, marque como "não é spam". Qualquer dúvida, responda o e-mail ou chame no WhatsApp.']],
  dica: 'Missão de hoje: cadastrar 3 pacientes e criar 1 agendamento.',
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd02', dia: 2, slot: 'm',
  assunto: 'Dia 2: valide o número de WhatsApp da clínica (leva poucos minutos)',
  abertura: 'Hoje é o passo que mais faz diferença: deixar o <strong>WhatsApp da clínica</strong> pronto para o sistema falar com seus pacientes. Quanto antes você fizer, mais cedo as confirmações começam a trabalhar por você.',
  blocos: [
    ['1. Tenha uma conta Meta Business', 'Entre em business.facebook.com com o login da clínica e crie (ou escolha) o seu negócio.'],
    ['2. Adicione o número no WhatsApp Manager', 'Cadastre o número que a clínica usa para atender e confirme com o código que chega por SMS ou ligação.'],
    ['3. Número livre', 'O número precisa estar livre no aplicativo comum do WhatsApp ou ser migrado. Se tiver dúvida nesta etapa, chame a gente: fazemos junto com você.']],
  dica: 'Travou em algum ponto? Chame no WhatsApp ' + ZAP_TXT + ' e a gente resolve com você.',
  cta: ['Falar com a equipe no WhatsApp', ZAP] })

add({ chave: 'd03', dia: 3, slot: 'm',
  assunto: 'Dia 3: ligue os botões de confirmação do paciente',
  abertura: 'Com o WhatsApp validado, agora é a hora de ligar a <strong>confirmação automática</strong>. O paciente recebe o lembrete e confirma ou remarca com um toque, sem ninguém da recepção precisar ligar.',
  blocos: [
    ['Confirmação automática por WhatsApp', 'Ative as mensagens de confirmação e escolha com quanto tempo de antecedência elas saem.'],
    ['Reorganização de faltas', 'Quando o paciente não confirma ou cancela, o horário aparece livre para você reencaixar.'],
    ['Sala de espera', 'Acompanhe quem chegou e quem está aguardando, em tempo real.']],
  dica: 'Missão de hoje: ativar a confirmação e testar com o seu próprio número.',
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd04', dia: 4, slot: 'm',
  assunto: 'Dia 4: abra a sua conta no Asaas para receber dos pacientes',
  abertura: 'Hoje o assunto é dinheiro entrando. Para cobrar seus pacientes pelo sistema, a clínica precisa ter a <strong>sua própria conta no Asaas</strong> (a abertura é gratuita). Os pagamentos dos pacientes caem direto nessa conta, e o CompletoDonto emite boletos, Pix e cobranças e dá baixa automática. Quem faz isso desde o primeiro mês não volta para a planilha.',
  blocos: [
    ['1. Abra a conta da clínica no Asaas', 'Acesse asaas.com e cadastre a clínica (CNPJ ou CPF). Se já tem conta, use a mesma.'],
    ['2. Conecte ao CompletoDonto', 'No sistema, vá em integrações, escolha Asaas e conecte a conta da sua clínica.'],
    ['3. Cobre pelo orçamento aprovado', 'Boletos e links de pagamento saem direto do orçamento, e o recebimento aparece sozinho no financeiro.']],
  dica: 'Missão de hoje: abrir a conta no Asaas. A aprovação pode levar um tempo, por isso vale começar já. Dúvidas? WhatsApp ' + ZAP_TXT + '.',
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd05', dia: 5, slot: 'm',
  assunto: 'Dia 5: agenda cheia sem ninguém correr atrás',
  abertura: 'Uma agenda com buracos custa caro. Veja como o sistema ajuda a mantê-la cheia.',
  blocos: [
    ['Agenda inteligente', 'Visualize por profissional, sala e procedimento, sem choque de horário.'],
    ['Reorganização de faltas', 'Cada falta vira uma oportunidade de reencaixe com a lista de espera.'],
    ['Origem de cada paciente', 'Descubra de onde vêm os pacientes e invista no que funciona.']],
  dica: 'Missão de hoje: marcar a origem dos 3 pacientes que você cadastrou.',
  cta: ['Abrir a agenda', APP] })

add({ chave: 'd06', dia: 6, slot: 'm',
  assunto: 'Dia 6: prontuário e odontograma, registro feito durante o atendimento',
  abertura: 'O melhor prontuário é o que fica pronto quando a consulta termina.',
  blocos: [
    ['Odontograma', 'Marque dente por dente e acompanhe a evolução ao longo do tempo.'],
    ['Evolução clínica', 'Registre o que foi feito em cada visita, com data e profissional.'],
    ['Documentos', 'Gere receitas, atestados e termos a partir do próprio prontuário.']],
  dica: 'Missão de hoje: registrar uma evolução no prontuário de um paciente.',
  cta: ['Abrir o prontuário', APP] })

add({ chave: 'd07', dia: 7, slot: 'm',
  assunto: 'Dia 7: orçamento e contrato num clique',
  abertura: 'Primeira semana concluída! Agora vamos transformar atendimento em receita.',
  blocos: [
    ['Plano de tratamento', 'Monte o plano com os procedimentos e acompanhe cada etapa.'],
    ['Orçamento', 'Envie o orçamento ao paciente com as condições de pagamento.'],
    ['Contrato gerado a partir do orçamento', 'Aprovou? O contrato sai pronto, sem redigitar nada.']],
  dica: 'Missão de hoje: criar um orçamento de teste e gerar o contrato.',
  cta: ['Abrir o CompletoDonto', APP] })

// ---------- Semana 2 ----------
add({ chave: 'd08', dia: 8, slot: 'm',
  assunto: 'Dia 8: orçamento enviado nunca mais fica esquecido',
  abertura: 'A maior parte das vendas se perde no silêncio depois do orçamento. O sistema acompanha por você.',
  blocos: [
    ['Acompanhamento de orçamento', 'Veja quais orçamentos estão abertos e há quanto tempo.'],
    ['Funil de leads e CRM', 'Cada interessado fica no funil até virar paciente.']],
  dica: 'Missão de hoje: olhar o funil e retomar o contato com um orçamento aberto.',
  cta: ['Abrir o funil', APP] })

add({ chave: 'd09', dia: 9, slot: 'm',
  assunto: 'Dia 9: recupere quem parou de voltar com o recall automático',
  abertura: 'Todo consultório tem pacientes que sumiram sem querer. O recall vai buscá-los.',
  blocos: [
    ['Recall de pacientes inativos', 'O sistema identifica quem está há tempo sem voltar e envia o convite.'],
    ['Campanhas por WhatsApp, e-mail e SMS', 'Escolha o canal e o texto, e a mensagem sai no momento certo.']],
  dica: 'Missão de hoje: ativar o recall para pacientes com mais de 6 meses sem retorno.',
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd10', dia: 10, slot: 'm',
  assunto: 'Dia 10: nada vence sem você saber',
  abertura: 'Conta vencida custa multa e estresse. Deixe o sistema avisar.',
  blocos: [
    ['Contas a pagar', 'Cadastre as contas fixas e receba o aviso diário do que vence.'],
    ['Contas a receber', 'Acompanhe o que entrou, o que está para entrar e o que atrasou.']],
  dica: 'Missão de hoje: lançar as 5 contas fixas mais importantes da clínica.',
  cta: ['Abrir o financeiro', APP] })

add({ chave: 'd11', dia: 11, slot: 'm',
  assunto: 'Dia 11: quanto a clínica produziu este mês?',
  abertura: 'Decidir com número na mão é muito diferente de decidir no palpite.',
  blocos: [
    ['Indicadores em tempo real', 'Produção, faltas, retorno e receita atualizados a cada atendimento.'],
    ['Painel executivo', 'Uma tela só para o dono enxergar a clínica inteira.']],
  dica: 'Missão de hoje: abrir o painel e anotar 1 número que te surpreendeu.',
  cta: ['Abrir o painel', APP] })

add({ chave: 'd12', dia: 12, slot: 'm',
  assunto: 'Dia 12: laboratório com prazo e etapa sempre à vista',
  abertura: 'Prótese atrasada é paciente insatisfeito. Acompanhe cada trabalho passo a passo.',
  blocos: [
    ['Próteses e aparelhos', 'Registre o trabalho enviado e a etapa em que ele está.'],
    ['Aviso de atraso', 'Receba o alerta antes de o paciente cobrar.'],
    ['Guias cirúrgicos e alinhadores', 'Tudo no mesmo fluxo, com prazo definido.']],
  dica: 'Missão de hoje: cadastrar um trabalho de laboratório com a data de entrega.',
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd13', dia: 13, slot: 'm',
  assunto: 'Dia 13: descubra que o material vai acabar antes de acabar',
  abertura: 'Faltar material no meio do atendimento é evitável.',
  blocos: [
    ['Entrada e saída por atendimento', 'O estoque baixa automaticamente conforme os procedimentos.'],
    ['Alerta de estoque mínimo', 'Você é avisado antes de faltar.'],
    ['Reposição ligada às contas a pagar', 'A compra já entra no financeiro.']],
  dica: 'Missão de hoje: cadastrar 5 materiais e definir o estoque mínimo de cada um.',
  cta: ['Abrir o estoque', APP] })

add({ chave: 'd14', dia: 14, slot: 'm',
  assunto: 'Dia 14: duas semanas! Veja o que já está funcionando',
  abertura: 'Você chegou na metade do caminho. Vale parar um minuto e conferir o que já está rodando sozinho na sua clínica.',
  blocos: [
    ['Confirmação automática', 'Já está ligada? Se sim, você já está economizando ligações toda semana.'],
    ['Financeiro no Asaas', 'Cobranças sendo emitidas pelo sistema são o começo do fim da planilha.'],
    ['Recall', 'Cada paciente que volta por ele é receita que estava parada.']],
  dica: 'Se algum desses ainda não está ligado, responda este e-mail ou chame no WhatsApp ' + ZAP_TXT + ' e a gente ajuda.',
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd15', dia: 15, slot: 'm',
  assunto: 'Dia 15: fale com seus pacientes sem pegar no telefone',
  abertura: 'A clínica continua se comunicando mesmo quando a recepção está ocupada.',
  blocos: [
    ['Campanhas', 'Aniversário, retorno, promoção: monte uma vez e deixe programado.'],
    ['Relacionamento', 'Mensagens certas no momento certo fortalecem a confiança.']],
  dica: 'Missão de hoje: criar uma campanha de aniversariantes do mês.',
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd16', dia: 16, slot: 'm',
  assunto: 'Dia 16: pesquisa de satisfação depois do atendimento',
  abertura: 'Saber o que o paciente achou é o jeito mais barato de melhorar.',
  blocos: [
    ['Pesquisa pós-atendimento', 'O paciente responde em segundos e você enxerga o resultado.'],
    ['Avaliação da clínica', 'Use as respostas para reconhecer a equipe e corrigir o que precisa.']],
  dica: 'Missão de hoje: ativar a pesquisa de satisfação.',
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd17', dia: 17, slot: 'm',
  assunto: 'Dia 17: o RH da clínica em um lugar só',
  abertura: 'Equipe organizada é clínica tranquila.',
  blocos: [
    ['Ponto, folha e férias', 'Controle de jornada, folha e período de férias sem papel.'],
    ['Documentos com validade', 'Receba aviso antes de vencer cada documento.']],
  dica: 'Missão de hoje: cadastrar sua equipe no módulo de RH.',
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd18', dia: 18, slot: 'm',
  assunto: 'Dia 18: cada pessoa vê só o que precisa ver',
  abertura: 'Dar acesso certo para cada função protege a clínica e simplifica o dia a dia.',
  blocos: [
    ['Usuários e permissões', 'Defina o que cada pessoa pode fazer no sistema.'],
    ['Auditoria', 'Saiba quem fez o quê e quando.']],
  dica: 'Missão de hoje: convidar a recepção e definir as permissões dela.',
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd19', dia: 19, slot: 'm',
  assunto: 'Dia 19: de onde vem cada paciente?',
  abertura: 'Sem saber a origem, é impossível investir bem em marketing.',
  blocos: [
    ['Origem de cada paciente', 'Registre se veio por indicação, Instagram, Google ou outro canal.'],
    ['Funil de leads', 'Veja quantos interessados viraram pacientes.']],
  dica: 'Missão de hoje: preencher a origem dos pacientes mais recentes.',
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd20', dia: 20, slot: 'm',
  assunto: 'Dia 20: a clínica segue rodando quando você para',
  abertura: 'O objetivo final é simples: você só precisa atender.',
  blocos: [
    ['Rotinas automáticas', 'Confirmação, cobrança e lembrete acontecem sem ninguém lembrar.'],
    ['Aviso diário', 'Receba o resumo do que precisa da sua atenção, e só isso.']],
  dica: 'Missão de hoje: revisar suas automações e ligar as que faltam.',
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd21', dia: 21, slot: 'm',
  assunto: 'Dia 21: checklist da terceira semana',
  abertura: 'Faltam 9 dias de teste. Confira se o essencial já está no lugar.',
  blocos: [
    ['Agenda e confirmação', 'Profissionais cadastrados e confirmação automática ligada.'],
    ['Financeiro', 'Asaas conectado e contas fixas lançadas.'],
    ['Relacionamento', 'Recall e pesquisa de satisfação ativos.']],
  dica: 'Falta algum? Responda este e-mail ou chame no WhatsApp ' + ZAP_TXT + '.',
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd22', dia: 22, slot: 'm',
  assunto: 'Dia 22: para professores e supervisores',
  abertura: 'Se você ensina ou supervisiona, o sistema acompanha a turma sem você perder o controle do caso.',
  blocos: [
    ['Supervisão dos atendimentos', 'Veja o que cada aluno ou profissional está atendendo.'],
    ['Registro de quem fez o quê', 'Cada ato clínico fica identificado.'],
    ['Avaliação do desempenho', 'Acompanhe a evolução de cada pessoa.']],
  dica: 'Missão de hoje: abrir o módulo de supervisão e explorar.',
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd23', dia: 23, slot: 'm',
  assunto: 'Dia 23: cursos dentro do próprio sistema',
  abertura: 'O CompletoDonto Educacional leva aprendizado para dentro da rotina da clínica.',
  blocos: [
    ['Cursos gratuitos e on-line', 'Conteúdo para você e para a equipe, no próprio sistema.'],
    ['Certificados', 'Aperfeiçoamento e extensão com certificado.']],
  dica: 'Missão de hoje: abrir a área de cursos e escolher um para a equipe.',
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd24', dia: 24, slot: 'm',
  assunto: 'Dia 24: seus dados ficam guardados',
  abertura: 'Uma tranquilidade para quem está decidindo: tudo o que você registrou no teste fica guardado, mesmo que ainda não seja o momento de assinar.',
  blocos: [
    ['Sem risco para decidir', 'Seus dados são mantidos ao final do período gratuito.'],
    ['Quem fez o quê', 'A auditoria registra as ações dentro do sistema.']],
  dica: 'Continue usando: quanto mais dados reais, mais claro fica o valor.',
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd25', dia: 25, slot: 'm',
  assunto: 'Dia 25: como outras clínicas e professores estão usando',
  abertura: 'O CompletoDonto nasceu da experiência de gestores e professores de odontologia, e hoje já é usado por professores e clínicas no dia a dia.',
  blocos: [
    ['Comunidade', 'Você não está sozinho: tem gente da área testando e trocando ideias sobre o sistema.'],
    ['Feito por quem vive a rotina', 'Cada módulo resolve algo que já foi vivido na prática da clínica.']],
  dica: 'Quer conversar com quem já usa? Chame no WhatsApp ' + ZAP_TXT + '.',
  cta: ['Falar no WhatsApp', ZAP] })

add({ chave: 'd26', dia: 26, slot: 'm',
  assunto: 'Dia 26: qual plano combina com a sua clínica?',
  abertura: 'Hoje, uma conversa franca sobre planos.',
  blocos: [
    ['Basic, R$ 197/mês', 'Agenda, pacientes, prontuário, documentos, tratamento, configurações e integrações. Ideal para quem está começando.'],
    ['Intermedium, R$ 397/mês', 'Tudo do Basic, mais financeiro e fiscal, laboratório, estoque e painel executivo.'],
    ['Plenum, R$ 597/mês', 'Tudo do Intermedium, mais equipe e RH, marketing e relacionamento, comercial e vendas e acadêmico.']],
  dica: 'Dúvida sobre qual escolher? Responda este e-mail e a gente indica o melhor para o seu caso.',
  cta: ['Ver os planos', APP] })

add({ chave: 'd27', dia: 27, slot: 'm',
  assunto: 'Dia 27: faltam 3 dias do seu teste. Já pensou em como seria seguir?',
  abertura: 'Seu período gratuito termina em <strong>{fim}</strong>. Até lá, tudo o que você registrou continua com você. Se estiver gostando, a promoção de Natal é esta: <strong>' + OFERTA + '</strong>, e quem fecha <strong>antes de acabarem os 30 dias grátis</strong> ganha <strong>' + OFERTA_BONUS + '</strong>.',
  blocos: [
    ['O que você já construiu', 'Pacientes, agenda, orçamentos e rotinas já estão no sistema. Seguir é continuar de onde parou.'],
    ['Sem fidelidade', 'Você pode cancelar quando quiser.']],
  dica: 'Nos próximos dias vou te contar com calma o que muda ao assinar.',
  cta: ['Ver os planos', APP] })

// ---------- Últimos 3 dias: 2 e-mails por dia ----------
add({ chave: 'd28m', dia: 28, slot: 'm',
  assunto: 'Faltam 3 dias: o que a sua clínica ganha com o CompletoDonto',
  abertura: 'Faltam 3 dias para o fim do teste. Hoje, três coisas que a sua clínica passa a ter com o sistema funcionando.',
  blocos: [
    ['Confirmação e recall automáticos', 'Menos faltas e pacientes voltando sem ninguém ligar.'],
    ['Financeiro organizado', 'Cobrança, contas e aviso diário do que vence.'],
    ['Indicadores em tempo real', 'Você sabe o que a clínica produz sem esperar relatório.']],
  cta: ['Abrir o CompletoDonto', APP] })

add({ chave: 'd28t', dia: 28, slot: 't',
  assunto: 'Por que ter uma sede e uma pessoa de verdade para conversar importa',
  abertura: 'Sistema bom é aquele que tem gente por trás. Por trás do CompletoDonto estão a WMundi Technologies, com sede em Maringá, e uma equipe que você consegue chamar quando precisar.',
  blocos: [
    ['Uma pessoa para conversar', 'Dúvida de configuração, de uso ou de plano: você fala com alguém, pelo WhatsApp ' + ZAP_TXT + '.'],
    ['Empresa com endereço', 'Av. XV de Novembro, 255, Maringá-PR. Você sabe com quem está contratando.']],
  dica: 'Se quiser, marque uma conversa rápida e eu mostro o seu caso funcionando.',
  cta: ['Falar com a equipe no WhatsApp', ZAP] })

add({ chave: 'd29m', dia: 29, slot: 'm',
  assunto: 'Atualizações gratuitas no primeiro ano (e o que muda depois)',
  abertura: 'Quem assina agora recebe <strong>todas as atualizações gratuitas durante o primeiro ano</strong>. Estamos evoluindo o sistema com frequência, e você acompanha tudo sem pagar a mais.',
  blocos: [
    ['Versão atual', 'Os planos de lançamento reúnem em um só lugar módulos que muitos sistemas vendem separadamente.'],
    ['Próximas versões', 'As versões futuras não terão os mesmos bônus e poderão ter reajuste de valores. Assinar agora garante as condições de hoje.']],
  cta: ['Ver os planos', APP] })

add({ chave: 'd29t', dia: 29, slot: 't',
  assunto: 'Uma ajuda para decidir: o que professores e gestores têm feito',
  abertura: 'O CompletoDonto foi criado por professores e gestores de odontologia, e hoje professores já usam o sistema na rotina. Muitos começam pelo plano que cabe agora e sobem quando a clínica cresce.',
  blocos: [
    ['Comece pelo que cabe', 'Dá para mudar de plano conforme a clínica evolui.'],
    ['Promoção de Natal', 'Esta versão está mais completa do que o normalmente oferecido nesse valor, e as vagas com a condição especial são limitadas.']],
  dica: 'Responda este e-mail com a sua dúvida. Vou te ajudar a escolher.',
  cta: ['Ver os planos', APP] })

add({ chave: 'd30m', dia: 30, slot: 'm',
  assunto: 'Último dia do teste: ' + OFERTA + ' + bônus para fechar hoje',
  abertura: 'Hoje é o último dia do seu teste gratuito ({fim}). A promoção de Natal é <strong>' + OFERTA + '</strong>, e quem fecha <strong>hoje</strong> ganha <strong>' + OFERTA_BONUS + '</strong>.',
  blocos: [
    ['O que você mantém', 'Tudo o que já registrou, sem recomeçar.'],
    ['Sem fidelidade', 'Cancele quando quiser.']],
  dica: 'Se ficou alguma dúvida, é só responder este e-mail ou chamar no WhatsApp ' + ZAP_TXT + '.',
  cta: ['Assinar agora', APP] })

add({ chave: 'd30t', dia: 30, slot: 't',
  assunto: 'Seu teste termina hoje: ainda dá tempo do bônus',
  abertura: 'Só passando para avisar com carinho: seu teste termina hoje. Se fechar até o fim do dia, você leva <strong>' + OFERTA_BONUS + '</strong>.',
  blocos: [
    ['Fechar leva poucos minutos', 'Escolha o plano e siga de onde parou.']],
  dica: 'Prefere conversar antes? Chame no WhatsApp ' + ZAP_TXT + '.',
  cta: ['Assinar e garantir o bônus', APP] })

// ---------- Recuperação (depois do fim do teste) ----------
add({ chave: 'r31', dia: 31, slot: 'r',
  assunto: 'Prorrogamos a sua promoção de Natal por mais 3 dias',
  abertura: 'Percebi que o seu teste terminou e você ainda não escolheu um plano. Sem problema: <strong>prorroguei a promoção por mais 3 dias, até {prorroga}</strong>, com ' + OFERTA + ' e ' + OFERTA_BONUS + '.',
  blocos: [
    ['Facilitei o pagamento', 'Você pode pagar em até 2 cartões, por Pix ou boleto via Asaas, ou pelo Mercado Pago.'],
    ['Seus dados continuam guardados', 'Pacientes, agenda e orçamentos estão do jeito que você deixou.']],
  dica: 'Prefere conversar? Chame no WhatsApp ' + ZAP_TXT + '.',
  cta: ['Retomar de onde parei', APP] })

add({ chave: 'r34', dia: 34, slot: 'r',
  assunto: 'Última chamada: sua promoção de Natal termina hoje',
  abertura: 'Este é o último aviso sobre a promoção de Natal: <strong>' + OFERTA + '</strong> com <strong>' + OFERTA_BONUS + '</strong>. Depois de hoje, o bônus de prorrogação deixa de valer.',
  blocos: [
    ['Se foi a falta de tempo', 'Eu e a equipe te ajudamos a configurar em poucos minutos pelo WhatsApp.'],
    ['Se foi a dúvida', 'Responda este e-mail com a sua dúvida e eu respondo pessoalmente.']],
  cta: ['Assinar agora', APP] })


// ---------- Funil de LEADS: abriu a landing e ainda NÃO se cadastrou no sistema ----------
// grupo:'lead'. Para quando a pessoa cria o acesso no sistema (aí começa o funil de conversão) ou pede para sair.
const CAD = 'https://app.completodonto.com.br/cadastro'
function lead(chave, dia, assunto, abertura, blocos, dica, cta) {
  add({ chave: chave, dia: dia, slot: 'm', grupo: 'lead', assunto: assunto, abertura: abertura, blocos: blocos, dica: dica, cta: cta || ['Criar meu acesso grátis', CAD] })
}
lead('L01', 2, 'Seu acesso ao CompletoDonto está esperando por você',
  'Você abriu a porta do CompletoDonto, mas ainda não criou o seu acesso. Falta só um passo: <strong>criar a sua conta, em 2 minutos</strong>. São 30 dias grátis, sem cartão de crédito.',
  [['Sem compromisso', 'Você testa o sistema inteiro com a sua clínica e só decide no fim.'],
   ['Seus dados ficam guardados', 'Mesmo que decida não seguir, o que você registrar continua com você.']],
  'Se preferir que a gente faça junto, chame no WhatsApp ' + ZAP_TXT + '.')
lead('L02', 3, 'O que o CompletoDonto resolve na sua clínica',
  'Antes de criar o acesso, veja em três pontos o que muda no dia a dia de quem usa.',
  [['Agenda cheia e sem falta', 'Confirmação automática por WhatsApp e reencaixe dos horários que ficam livres.'],
   ['Dinheiro sob controle', 'Contas a pagar e a receber, cobrança por boleto e Pix e aviso diário do que vence.'],
   ['Prontuário completo', 'Odontograma, evolução, imagens, orçamento e contrato num lugar só.']],
  'O mais difícil é começar. Em 2 minutos você tem o acesso.')
lead('L03', 5, 'Você só precisa atender',
  'Essa é a ideia do CompletoDonto: a rotina da clínica roda, e você atende. Alguns exemplos do que fica automático.',
  [['Recall de pacientes', 'O sistema chama quem está há tempo sem voltar.'],
   ['Laboratório sem atraso', 'Prazo de entrega sempre à vista, com alerta antes de atrasar.'],
   ['Indicadores em tempo real', 'Produção, faltas e receita sem esperar relatório.']],
  'Quem cria o acesso hoje já começa a usar ainda esta semana.')
lead('L04', 7, 'Tem gente de verdade por trás do sistema',
  'Sistema bom é aquele que tem gente por trás. O CompletoDonto é da WMundi Technologies, com sede em Maringá, e você consegue falar com uma pessoa quando precisar.',
  [['Uma pessoa para conversar', 'Dúvida de configuração ou de uso: chame no WhatsApp ' + ZAP_TXT + '.'],
   ['Acompanhamento durante o teste', 'Quem cria o acesso recebe um e-mail por dia, durante 30 dias, ensinando a usar o sistema passo a passo.'],
   ['Empresa com endereço', 'Av. XV de Novembro, 255, Maringá-PR.']],
  'Quer que eu crie o seu acesso com você? Responda este e-mail.')
lead('L05', 10, 'Criado por quem vive a rotina da clínica',
  'O CompletoDonto nasceu da experiência de gestores e professores de odontologia, e hoje já é usado por professores e clínicas no dia a dia. Cada módulo resolve algo que foi vivido na prática.',
  [['Para clínicas', 'Agenda, prontuário, financeiro, laboratório, estoque e equipe.'],
   ['Para professores e supervisores', 'Acompanhamento dos atendimentos e da evolução de cada aluno.'],
   ['Para acadêmicos', 'Uso gratuito no último ano da graduação.']],
  'São 30 dias grátis, sem cartão de crédito e sem fidelidade.')
lead('L06', 14, 'Os primeiros passos em 10 minutos',
  'Se o que falta é tempo, aqui vai o caminho mais curto: crie o acesso, cadastre 3 pacientes e abra a agenda. Nos dias seguintes você recebe, por e-mail, uma instrução curta por dia.',
  [['1. Crie o acesso', 'São 2 minutos e sem cartão de crédito.'],
   ['2. Cadastre 3 pacientes', 'Com dados reais, o valor aparece rápido.'],
   ['3. Abra a agenda', 'Veja os horários da semana organizados.']],
  'Se travar em qualquer ponto, é só chamar no WhatsApp ' + ZAP_TXT + '.')
lead('L07', 19, 'Ainda faz sentido para você?',
  'Faz alguns dias que você conheceu o CompletoDonto. Se ficou alguma dúvida que impediu você de criar o acesso, me conta respondendo este e-mail. Eu respondo pessoalmente.',
  [['Dúvida de preço', 'O teste é grátis por 30 dias e depois você escolhe o plano que cabe.'],
   ['Dúvida de uso', 'A gente ajuda a configurar, pelo WhatsApp.']],
  'Se não for o momento, tudo bem. Você pode parar de receber pelo link no rodapé.')
lead('L08', 25, 'Última lembrança: seu acesso gratuito continua disponível',
  'Esta é a última mensagem desta sequência. Seu acesso de 30 dias grátis continua disponível sempre que você quiser começar.',
  [['Quando quiser', 'Crie o acesso em 2 minutos e comece de onde parar.']],
  'Obrigado pelo interesse no CompletoDonto.')

// Contas criadas antes da promoção de Natal: NUNCA oferecer outra condição; vale o combinado no cadastro.
const COMB = 'as condições combinadas no seu cadastro'
const LEGADO = {
  d27: { abertura: 'Seu período gratuito termina em <strong>{fim}</strong>. Até lá, tudo o que você registrou continua com você. Se estiver gostando, ao assinar valem para você <strong>' + COMB + '</strong>.' },
  d29t: { blocos: [['Comece pelo que cabe', 'Dá para mudar de plano conforme a clínica evolui.'], ['Suas condições', 'Para você valem ' + COMB + ', sem mudança.']] },
  d30m: { assunto: 'Último dia do seu teste gratuito', abertura: 'Hoje é o último dia do seu teste gratuito ({fim}). Ao assinar valem para você <strong>' + COMB + '</strong>.' },
  d30t: { assunto: 'Seu teste termina hoje', abertura: 'Só passando para avisar com carinho: seu teste termina hoje. Ao assinar valem ' + COMB + '.' },
  r31: { assunto: 'Seu acesso continua esperando por você', abertura: 'Percebi que o seu teste terminou e você ainda não escolheu um plano. Sem problema: seus dados continuam guardados e, ao assinar, valem <strong>' + COMB + '</strong>.' },
  r34: { assunto: 'Posso te ajudar a retomar?', abertura: 'Passando uma última vez para saber se posso ajudar você a retomar de onde parou. Ao assinar valem <strong>' + COMB + '</strong>.' }
}

function fmt(d) {
  const x = new Date(String(d).replace(' ', 'T') + (/Z|[+-]\d\d:?\d\d$/.test(String(d)) ? '' : 'Z'))
  return String(x.getDate()).padStart(2, '0') + '/' + String(x.getMonth() + 1).padStart(2, '0')
}

function render(e0, ctx) {
  const e = (ctx.legado && LEGADO[e0.chave]) ? Object.assign({}, e0, LEGADO[e0.chave]) : e0
  const nome = (ctx.nome || '').trim()
  const fim = ctx.fim ? fmt(ctx.fim) : 'em breve'
  const prorroga = ctx.fim ? fmt(new Date(new Date(String(ctx.fim).replace(' ', 'T') + 'Z').getTime() + 3 * 86400000)) : 'em 3 dias'
  const sub = function (t) { return String(t).replace(/\{fim\}/g, fim).replace(/\{prorroga\}/g, prorroga) }
  const blocos = e.blocos.map(function (b) {
    return '<tr><td style="padding:12px 0;border-top:1px solid #EFE7D6"><div style="font-weight:700;color:#1D1D1F;font-size:16px">' + b[0] +
           '</div><div style="color:#4A453D;font-size:15px;line-height:1.55;margin-top:3px">' + sub(b[1]) + '</div></td></tr>'
  }).join('')
  const dica = e.dica ? '<p style="background:#FBF3E0;border-radius:12px;padding:12px 14px;color:#6B4E12;font-size:14.5px;line-height:1.5;margin:18px 0 6px">' + sub(e.dica) + '</p>' : ''
  const sair = ctx.sairUrl
  return '<div style="background:#F7F3EA;padding:22px 10px"><div style="font-family:system-ui,Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;background:#fff;border-radius:18px;padding:26px;color:#1D1D1F">' +
    '<div style="font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#B9821F;font-weight:700">CompletoDonto</div>' +
    '<h2 style="margin:8px 0 12px;font-size:21px;line-height:1.25">' + (nome ? 'Olá, ' + nome + '!' : 'Olá!') + '</h2>' +
    '<p style="line-height:1.6;margin:0 0 10px;font-size:15.5px">' + sub(e.abertura) + '</p>' +
    '<table style="border-collapse:collapse;width:100%">' + blocos + '</table>' + dica +
    '<p style="margin:22px 0"><a href="' + e.cta[1] + '" style="background:#E0A83E;color:#1D1D1F;text-decoration:none;font-weight:800;padding:13px 22px;border-radius:999px;display:inline-block">' + e.cta[0] + '</a></p>' +
    '<p style="color:#6B6660;font-size:13.5px;line-height:1.6;margin:0">Dúvidas? Responda este e-mail ou chame no WhatsApp <a href="' + ZAP + '" style="color:#B9821F;font-weight:700">' + ZAP_TXT + '</a>.</p>' +
    '<p style="margin:22px 0 0;color:#8A847A;font-size:12px;line-height:1.5">CompletoDonto · WMundi Technologies · Av. XV de Novembro, 255, Maringá-PR.<br>Você recebe este e-mail porque criou um acesso de teste. ' +
    (sair ? '<a href="' + sair + '" style="color:#8A847A">Parar de receber estes e-mails</a>.' : '') + '</p>' +
    '</div></div>'
}

export const EMAILS = E
export { render, LEGADO }
