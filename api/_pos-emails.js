// Funil das especializações Dental Pós 2027.
// grupo 'cand' = preencheu a inscrição e ainda não pagou o PIX; grupo 'aluno' = pagou (inscrição = 1ª parcela).
// Cada e-mail: { chave, grupo, dia | data, slot, assunto, abertura, blocos: [[titulo, texto]], dica, cta: [texto, link] }
// dia = dias desde a inscrição (candidato) ou desde o pagamento (aluno); data = dia fixo (YYYY-MM-DD).
import { EMAILS } from './_funil-emails.js'

export const POS_URL = 'https://one.dentalpos.com.br/pos/'
export const CAD = 'https://app.completodonto.com.br/cadastro'
export const APP = 'https://app.completodonto.com.br'
const ZAP = 'https://wa.me/5544999466451'
const ZAP_TXT = '(44) 99946-6451'
export const INICIO = '26/02/2027'
export const FIM_CANDIDATO = '2027-02-26'

export const CURSOS = {
  'Ortodontia': { coord: 'Me. Adriana Oliveira', parcela: '1.100' },
  'Implantodontia': { coord: 'Me. Robson Ravel', parcela: '1.400' },
  'Prótese': { coord: 'Me. Robson Ravel', parcela: '1.400' },
  'Harmonização Orofacial': { coord: 'Prof. Júlio Nozimoto', parcela: '1.400' }
}

const GARANTIA = 'Se não houver número suficiente de alunos para abrir a turma, o valor pago é devolvido integralmente.'
const AVISO = 'Você vai receber e-mails com avisos importantes (datas, acesso ao CompletoDonto e condições). Abra o seu e-mail todos os dias e leia cada um: é por eles que a gente avisa tudo. Se algum cair no spam, marque como "não é spam".'
const OFERTA_FIM = 'quem assina o CompletoDonto antes de acabarem os 6 meses grátis ganha <strong>50% de desconto por 4 meses</strong> (Básico R$ 98,50, Intermediário R$ 198,50 ou Plenum R$ 298,50 por mês, em vez de R$ 197, R$ 397 ou R$ 597)'

const L = []
function add(o) { L.push(o) }

// ------------------------------------------------------------------ CANDIDATOS
add({ chave: 'c00', grupo: 'cand', dia: 0, slot: 'x', imediato: true,
  assunto: 'Falta só o PIX para garantir a sua vaga na especialização em {curso}',
  abertura: 'Recebemos a sua inscrição na <strong>especialização em {curso}</strong> da Dental Pós (início em ' + INICIO + '). Para garantir a vaga, é só pagar o PIX de <strong>R$ 500,00</strong>, que vale como a <strong>1ª parcela</strong>.',
  blocos: [
    ['Garantia', GARANTIA],
    ['Bônus para quem se matricula', 'CompletoDonto, o sistema de gestão da clínica, <strong>6 meses grátis</strong>, contados a partir da sua inscrição.'],
    ['Fique de olho no e-mail', AVISO]],
  dica: 'O código PIX acima também aparece na tela em que você preencheu a inscrição. Se tiver qualquer dificuldade, chame no WhatsApp ' + ZAP_TXT + '.',
  cta: ['Ver a página da turma', POS_URL] })

function cand(chave, dia, assunto, abertura, blocos, dica) {
  add({ chave: chave, grupo: 'cand', dia: dia, slot: 'm', assunto: assunto, abertura: abertura, blocos: blocos, dica: dica,
    cta: ['Garantir minha vaga com PIX', POS_URL + '#inscricao'] })
}
cand('c01', 1, 'Sua vaga em {curso} ainda está livre. Veja como garantir',
  'Você começou a sua inscrição na especialização em {curso} e ainda falta um passo: o PIX de R$ 500,00, que vale como a 1ª parcela. Sem ele, a vaga não fica reservada.',
  [['Pagamento simples', 'PIX de R$ 500,00 agora. As demais parcelas ficam em R$ {parcela}, conforme o calendário da turma.'],
   ['Sem risco', GARANTIA],
   ['Aviso importante', AVISO]],
  'Dúvida? Responda este e-mail ou chame no WhatsApp ' + ZAP_TXT + '.')
cand('c02', 2, 'Quem vai coordenar a sua turma de {curso}',
  'Uma especialização vale pelo que você aprende e com quem aprende. A turma de {curso} tem coordenação de <strong>{coord}</strong>, com atendimento clínico de verdade e acompanhamento próximo.',
  [['Aprender fazendo', 'Casos clínicos com acompanhamento, para você sair preparado(a) para a rotina real do consultório.'],
   ['Presencial em Maringá', 'Aulas na sede da Dental Pós, na Av. XV de Novembro, 255, com turma reduzida.'],
   ['Início em ' + INICIO, 'As vagas são limitadas e a turma abre quando atinge o número mínimo de alunos.']],
  'Quer conversar com a coordenação antes de decidir? Chame no WhatsApp ' + ZAP_TXT + '.')
cand('c03', 3, 'Entenda as parcelas da especialização em {curso}',
  'Transparência em primeiro lugar: aqui está como funciona o investimento na especialização em {curso}.',
  [['1ª parcela: R$ 500,00 via PIX', 'É a sua inscrição. Ela garante a vaga e já conta como a 1ª parcela.'],
   ['4 primeiras parcelas de R$ 500,00', 'Para você começar com tranquilidade.'],
   ['Demais parcelas de R$ {parcela}', 'Pagas conforme o calendário da turma.'],
   ['Devolução integral', GARANTIA]],
  'A inscrição leva 2 minutos e não exige cartão.')
cand('c04', 5, 'Mais de 1.000 especialistas formados: a nossa experiência',
  'A Dental Pós é credenciada pelo MEC desde 2007 e já formou <strong>mais de 1.000 especialistas</strong>. Ao se matricular, você entra para uma escola com história, endereço e equipe que você conhece.',
  [['Credenciamento no MEC', 'Curso credenciado, com certificação reconhecida.'],
   ['Experiência na prática', 'Coordenação formada por profissionais que atendem todos os dias.'],
   ['Suporte de verdade', 'Equipe pelo WhatsApp ' + ZAP_TXT + ' e na sede, em Maringá.']],
  'A turma de {curso} começa em ' + INICIO + '.')
cand('c05', 7, 'Bônus: CompletoDonto 6 meses grátis para quem se matricula',
  'Além da especialização, quem garante a vaga leva de presente o <strong>CompletoDonto, 6 meses grátis</strong>, contados a partir da inscrição. É o sistema que organiza agenda, prontuário, financeiro e laboratório da sua clínica.',
  [['Agenda e confirmação automática', 'O paciente confirma por WhatsApp e a agenda fica cheia.'],
   ['Prontuário e odontograma', 'Tudo registrado durante o atendimento.'],
   ['Financeiro e orçamentos', 'Cobrança por PIX e boleto, contas a pagar e a receber.'],
   ['Treinamento por e-mail', 'Depois de se inscrever você recebe instruções curtas para usar cada parte do sistema.']],
  'O bônus começa a contar no dia da inscrição. Quanto antes você garantir a vaga, mais tempo aproveita.')
cand('c06', 10, 'Perguntas que costumam aparecer antes da matrícula',
  'Separei as dúvidas mais comuns de quem está decidindo. Se a sua não estiver aqui, responda este e-mail.',
  [['E se a turma não abrir?', GARANTIA],
   ['Preciso pagar tudo agora?', 'Não. Agora é só a 1ª parcela, de R$ 500,00, por PIX.'],
   ['Recebo nota fiscal?', 'Sim. Por isso pedimos CPF e endereço na inscrição.'],
   ['Quando começa?', 'Em ' + INICIO + ', presencial em Maringá.']],
  'Pronto(a) para garantir? A inscrição leva 2 minutos.')
cand('c07', 14, 'As vagas de {curso} são limitadas',
  'A turma de {curso} tem número de vagas limitado para manter o acompanhamento de perto. Quem confirma antes garante o lugar e o bônus do CompletoDonto.',
  [['Vaga garantida só com a 1ª parcela', 'PIX de R$ 500,00. É rápido e a confirmação é automática.'],
   ['Bônus', 'CompletoDonto 6 meses grátis, a partir da inscrição.'],
   ['Sem risco', GARANTIA]],
  'Lembrete: abra o seu e-mail todos os dias para não perder nenhum aviso.')
cand('c08', 20, 'Ainda pensando na especialização em {curso}?',
  'Faz alguns dias que você começou a inscrição. Se alguma coisa ficou no caminho, conte para a gente: pode ser dúvida sobre parcelas, rotina de aulas ou o conteúdo. Eu respondo pessoalmente.',
  [['Falar com a equipe', 'WhatsApp ' + ZAP_TXT + ' ou responda este e-mail.'],
   ['Quando você decidir', 'A inscrição por PIX leva 2 minutos e confirma sozinha.']],
  'A turma começa em ' + INICIO + '.')
cand('c09', 27, 'Faltam poucas semanas para a turma de {curso}',
  'O início da turma de {curso} está chegando (' + INICIO + '). Quem se inscreve agora tem tempo de organizar a agenda e ainda aproveita os 6 meses do CompletoDonto desde o primeiro dia.',
  [['Para garantir a vaga', 'PIX de R$ 500,00, que vale como 1ª parcela.'],
   ['Devolução integral', GARANTIA]],
  'Se não for o momento, tudo bem. Você pode parar de receber estes e-mails pelo link no rodapé.')
cand('c10', 40, 'Última chamada para a turma de {curso}',
  'Esta é uma das últimas mensagens desta sequência. A turma de {curso} começa em ' + INICIO + ' e as vagas estão acabando.',
  [['Como garantir', 'Abra a página da turma, preencha a inscrição e pague o PIX de R$ 500,00.'],
   ['Bônus', 'CompletoDonto 6 meses grátis para quem se matricula.']],
  'Obrigado pelo interesse na Dental Pós.')

// ------------------------------------------------------------------ ALUNOS (pagaram)
add({ chave: 'a00', grupo: 'aluno', dia: 0, slot: 'x', imediato: true,
  assunto: 'Inscrição confirmada! Bem-vindo(a) à turma de {curso} 2027',
  abertura: 'Recebemos o seu PIX de <strong>R$ 500,00</strong>. Sua <strong>vaga na especialização em {curso}</strong> está garantida e esse valor vale como a <strong>1ª parcela</strong>. Seja muito bem-vindo(a) à Dental Pós!',
  blocos: [
    ['Início das aulas', 'Em ' + INICIO + ', presencial em Maringá. Antes disso você recebe as orientações da turma por e-mail.'],
    ['Seu presente: CompletoDonto 6 meses grátis', 'O prazo de 6 meses começou hoje e vai até <strong>{fim6}</strong>. Crie o seu acesso agora, <strong>usando este mesmo e-mail</strong>, e o sistema já é liberado para você.'],
    ['Nota fiscal', 'A nota fiscal será emitida com os dados informados na inscrição. Se precisar corrigir algo, responda este e-mail.'],
    ['Garantia', GARANTIA],
    ['Avisos importantes', AVISO]],
  dica: 'Missão de hoje: criar o seu acesso ao CompletoDonto com este e-mail.',
  cta: ['Criar meu acesso ao CompletoDonto', CAD] })

add({ chave: 'a01', grupo: 'aluno', dia: 1, slot: 'm',
  assunto: 'Crie o seu acesso ao CompletoDonto (6 meses grátis até {fim6})',
  abertura: 'Seu presente de matrícula está esperando: o <strong>CompletoDonto grátis por 6 meses</strong>, até <strong>{fim6}</strong>. Para liberar, crie o acesso com o <strong>mesmo e-mail da inscrição</strong>. Leva 2 minutos.',
  blocos: [
    ['1. Abra o endereço de cadastro', 'Use o botão abaixo e preencha os dados da clínica.'],
    ['2. Use o e-mail da inscrição', 'É assim que identificamos que você é aluno(a) da turma e liberamos os 6 meses.'],
    ['3. Cadastre 3 pacientes e abra a agenda', 'Com dados reais, o sistema mostra valor logo no primeiro dia.']],
  dica: 'Se preferir, a gente cria junto com você: chame no WhatsApp ' + ZAP_TXT + '.',
  cta: ['Criar meu acesso', CAD] })

// treinamento: reaproveita o conteúdo do funil do CompletoDonto, espaçado ao longo dos 6 meses
function doFunil(chave) { return EMAILS.find(function (x) { return x.chave === chave }) }
function limpa(s) { return String(s).replace(/^Dia \d+:\s*/, '') }
function treino(novaChave, dia, orig) {
  const e = doFunil(orig)
  if (!e) return
  add({ chave: novaChave, grupo: 'aluno', dia: dia, slot: 'm',
    assunto: 'Treinamento CompletoDonto: ' + limpa(e.assunto),
    abertura: e.abertura, blocos: e.blocos,
    dica: e.dica ? e.dica.replace('Missão de hoje', 'Missão desta semana') : '',
    cta: e.cta })
}
treino('a02', 2, 'd02')
treino('a03', 3, 'd03')
treino('a04', 4, 'd04')
const SEQ = ['d05', 'd06', 'd08', 'd09', 'd10', 'd11', 'd12', 'd13', 'd15', 'd16', 'd17', 'd18', 'd19', 'd20']
const DIAS = [6, 9, 12, 16, 20, 25, 30, 37, 44, 51, 58, 70, 85, 100]
SEQ.forEach(function (k, i) { treino('t' + String(i + 1).padStart(2, '0'), DIAS[i], k) })

// contagem para o início das aulas (datas fixas)
add({ chave: 'p01', grupo: 'aluno', data: '2027-02-12', slot: 'm',
  assunto: 'Faltam 2 semanas para o início da especialização em {curso}',
  abertura: 'A contagem regressiva começou: as aulas de {curso} começam em <strong>' + INICIO + '</strong>, em Maringá. Hora de organizar a agenda para os dias de aula.',
  blocos: [['Local', 'Dental Pós, Av. XV de Novembro, 255, Maringá-PR.'],
           ['Coordenação', '{coord}.'],
           ['Dúvidas', 'Chame no WhatsApp ' + ZAP_TXT + ' ou responda este e-mail.']],
  dica: 'Lembre-se de abrir o seu e-mail todos os dias: as orientações finais chegam por aqui.',
  cta: ['Falar com a equipe', ZAP] })
add({ chave: 'p02', grupo: 'aluno', data: '2027-02-23', slot: 'm',
  assunto: 'Faltam 3 dias: sua turma de {curso} começa em ' + INICIO,
  abertura: 'Falta muito pouco! A turma de <strong>{curso}</strong> começa em <strong>' + INICIO + '</strong>.',
  blocos: [['Confirme a sua presença', 'Responda este e-mail com um "ok" para sabermos que está tudo certo.'],
           ['Documentos e orientações', 'Se a equipe precisar de algo de você, avisamos por e-mail e WhatsApp.']],
  dica: '',
  cta: ['Falar com a equipe', ZAP] })
add({ chave: 'p03', grupo: 'aluno', data: '2027-02-25', slot: 'm',
  assunto: 'Amanhã começa a sua especialização em {curso}',
  abertura: 'Amanhã, <strong>' + INICIO + '</strong>, começa a sua jornada na especialização em {curso}. Estamos prontos para receber você.',
  blocos: [['Onde', 'Dental Pós, Av. XV de Novembro, 255, Maringá-PR.'],
           ['Qualquer imprevisto', 'WhatsApp ' + ZAP_TXT + '.']],
  dica: '', cta: ['Falar com a equipe', ZAP] })

// relacionamento ao longo do semestre
add({ chave: 'n115', grupo: 'aluno', dia: 115, slot: 'm',
  assunto: 'Como está o seu uso do CompletoDonto?',
  abertura: 'Você já passou da metade do seu período gratuito de 6 meses. Este é um bom momento para conferir se o sistema está trabalhando por você.',
  blocos: [['Agenda', 'Confirmações automáticas ligadas e horários livres sendo reencaixados.'],
           ['Financeiro', 'Cobranças e contas a pagar registradas, com aviso do que vence.'],
           ['Prontuário', 'Evoluções e orçamentos registrados no dia do atendimento.']],
  dica: 'Se algo não estiver funcionando, responda este e-mail: a gente ajusta com você.',
  cta: ['Abrir o CompletoDonto', APP] })
add({ chave: 'n130', grupo: 'aluno', dia: 130, slot: 'm',
  assunto: 'O que o CompletoDonto já mostra sobre a sua clínica',
  abertura: 'Depois de alguns meses de uso, os indicadores começam a contar a história da clínica: produção, faltas e origem dos pacientes.',
  blocos: [['Produção do mês', 'Quanto a clínica faturou e quanto ainda está a receber.'],
           ['Faltas e reencaixes', 'Quantos horários você recuperou.'],
           ['Origem dos pacientes', 'De onde vêm e quais canais compensam.']],
  dica: 'Abra os indicadores hoje e anote um número que você quer melhorar.',
  cta: ['Abrir os indicadores', APP] })
add({ chave: 'n142', grupo: 'aluno', dia: 142, slot: 'm',
  assunto: 'Qual plano do CompletoDonto combina com a sua clínica?',
  abertura: 'Seu período gratuito termina em <strong>{fim6}</strong>. Já vale pensar em como seguir: ' + OFERTA_FIM + '.',
  blocos: [['Básico', 'Para quem atende sozinho(a) ou com pouca equipe.'],
           ['Intermediário', 'Para clínicas com mais profissionais e rotina de laboratório.'],
           ['Plenum', 'Para clínicas com operação completa e várias frentes.']],
  dica: 'Dá para mudar de plano conforme a clínica cresce.',
  cta: ['Ver os planos', APP] })

// oferta de fechamento no fim dos 6 meses
add({ chave: 'o150', grupo: 'aluno', dia: 150, slot: 'm',
  assunto: 'Faltam 30 dias do seu CompletoDonto grátis: 50% por 4 meses para continuar',
  abertura: 'Seu período gratuito de 6 meses termina em <strong>{fim6}</strong>. Para você que é aluno(a) da Dental Pós: ' + OFERTA_FIM + '.',
  blocos: [['Como funciona', 'Você assina antes de {fim6}, continua com tudo que já registrou e paga metade nos 4 primeiros meses.'],
           ['Seus dados', 'Pacientes, agenda, prontuários e financeiro continuam exatamente como estão.']],
  dica: 'Tem dúvida sobre qual plano escolher? Chame no WhatsApp ' + ZAP_TXT + '.',
  cta: ['Assinar com 50% por 4 meses', APP] })
add({ chave: 'o160', grupo: 'aluno', dia: 160, slot: 'm',
  assunto: 'Faltam 20 dias: 50% de desconto por 4 meses ao assinar',
  abertura: 'Faltam 20 dias para o fim do seu período gratuito ({fim6}). A condição especial para a turma: ' + OFERTA_FIM + '.',
  blocos: [['Por que assinar agora', 'Assinando antes do fim do período gratuito você não interrompe o uso e garante o desconto.'],
           ['Facilidade de pagamento', 'PIX, boleto ou cartão, pelo Asaas.']],
  dica: '', cta: ['Assinar agora', APP] })
add({ chave: 'o168', grupo: 'aluno', dia: 168, slot: 'm',
  assunto: 'Faltam 12 dias: garanta os 4 meses com 50% de desconto',
  abertura: 'Faltam <strong>12 dias</strong> para o fim dos seus 6 meses gratuitos ({fim6}). Para fechar, ' + OFERTA_FIM + '.',
  blocos: [['O que você mantém', 'Tudo o que já está no sistema: pacientes, agenda, orçamentos e financeiro.'],
           ['O que você ganha', '4 meses com metade do valor, só para quem assina antes do fim do período gratuito.']],
  dica: 'Chame no WhatsApp ' + ZAP_TXT + ' se quiser ajuda para escolher o plano.',
  cta: ['Assinar agora', APP] })
add({ chave: 'o173', grupo: 'aluno', dia: 173, slot: 'm',
  assunto: 'Faltam 7 dias para o fim do período gratuito',
  abertura: 'Falta uma semana. Seu acesso gratuito vai até <strong>{fim6}</strong>, e ' + OFERTA_FIM + '.',
  blocos: [['Sem fidelidade', 'Você escolhe o plano e pode mudar depois.'],
           ['Ajuda na migração do pagamento', 'A equipe te acompanha pelo WhatsApp ' + ZAP_TXT + '.']],
  dica: '', cta: ['Assinar agora', APP] })
add({ chave: 'o177', grupo: 'aluno', dia: 177, slot: 'm',
  assunto: 'Faltam 3 dias: sua condição de 50% por 4 meses termina em {fim6}',
  abertura: 'Faltam <strong>3 dias</strong> para o fim do seu período gratuito ({fim6}). Assinando até lá: ' + OFERTA_FIM + '.',
  blocos: [['Depois dessa data', 'O desconto de 4 meses deixa de valer e o plano passa ao valor normal.']],
  dica: '', cta: ['Assinar agora', APP] })
add({ chave: 'o177t', grupo: 'aluno', dia: 177, slot: 't',
  assunto: 'Lembrete: 3 dias para garantir 50% por 4 meses',
  abertura: 'Passando para lembrar com carinho: seu período gratuito termina em <strong>{fim6}</strong>. Quem assina até lá tem 50% de desconto por 4 meses.',
  blocos: [['Leva poucos minutos', 'Escolha o plano e conclua o pagamento pelo Asaas.']],
  dica: '', cta: ['Assinar agora', APP] })
add({ chave: 'o179', grupo: 'aluno', dia: 179, slot: 'm',
  assunto: 'Amanhã termina o seu período gratuito',
  abertura: 'Amanhã, <strong>{fim6}</strong>, termina o seu CompletoDonto grátis. Assine hoje ou amanhã e leve <strong>50% de desconto por 4 meses</strong>.',
  blocos: [['Não perca o acesso', 'Quem assina antes do fim continua usando sem interrupção.']],
  dica: '', cta: ['Assinar agora', APP] })
add({ chave: 'o179t', grupo: 'aluno', dia: 179, slot: 't',
  assunto: 'Última chamada: 50% por 4 meses só até amanhã',
  abertura: 'Última chamada: seu período gratuito termina em <strong>{fim6}</strong>. Assinando até lá você leva 50% de desconto por 4 meses.',
  blocos: [['Qualquer dúvida', 'WhatsApp ' + ZAP_TXT + '.']],
  dica: '', cta: ['Assinar agora', APP] })
add({ chave: 'o181', grupo: 'aluno', dia: 181, slot: 'm',
  assunto: 'Seu CompletoDonto grátis terminou. Seus dados continuam guardados',
  abertura: 'O seu período gratuito terminou em {fim6}, mas tudo o que você registrou continua guardado. Se quiser retomar, é só escolher o plano.',
  blocos: [['Retomada fácil', 'Você continua de onde parou, sem refazer nada.'],
           ['Ajuda', 'Chame no WhatsApp ' + ZAP_TXT + ' e a gente te ajuda a retomar.']],
  dica: '', cta: ['Retomar o CompletoDonto', APP] })

export const POS_EMAILS = L

function d2(n) { return String(n).padStart(2, '0') }
function fmtBR(dt) { return d2(dt.getDate()) + '/' + d2(dt.getMonth() + 1) + '/' + dt.getFullYear() }
export function fim6(baseIso) {
  const d = new Date(String(baseIso))
  d.setMonth(d.getMonth() + 6)
  return fmtBR(d)
}
export function hojeBR() {
  const p = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
  return p
}

export function render(e, ctx) {
  const c = CURSOS[ctx.curso] || { coord: 'a coordenação', parcela: '1.400' }
  const sub = function (t) {
    return String(t).replace(/\{curso\}/g, ctx.curso || 'sua especialização').replace(/\{coord\}/g, c.coord)
      .replace(/\{parcela\}/g, c.parcela).replace(/\{fim6\}/g, ctx.fim6 || 'o fim do período')
  }
  const nome = (ctx.nome || '').trim()
  const blocos = e.blocos.map(function (b) {
    return '<tr><td style="padding:12px 0;border-top:1px solid #EFE7D6"><div style="font-weight:700;color:#1D1D1F;font-size:16px">' + sub(b[0]) +
      '</div><div style="color:#4A453D;font-size:15px;line-height:1.55;margin-top:3px">' + sub(b[1]) + '</div></td></tr>'
  }).join('')
  const dica = e.dica ? '<p style="background:#FBF3E0;border-radius:12px;padding:12px 14px;color:#6B4E12;font-size:14.5px;line-height:1.5;margin:18px 0 6px">' + sub(e.dica) + '</p>' : ''
  let pix = ''
  if (ctx.pix && ctx.pix.payload) {
    pix = '<div style="margin:16px 0;padding:14px;border:1px dashed #C99A2E;border-radius:12px;background:#FFFCF4"><div style="font-weight:700;margin-bottom:6px">PIX copia e cola (R$ 500,00)</div>' +
      '<div style="font-family:ui-monospace,Menlo,monospace;font-size:12px;word-break:break-all;color:#1D1D1F">' + ctx.pix.payload + '</div>' +
      (ctx.pix.vence ? '<div style="font-size:12.5px;color:#6B6660;margin-top:8px">Válido até ' + ctx.pix.vence + '.</div>' : '') + '</div>'
  }
  const sair = ctx.sairUrl
  return '<div style="background:#F7F3EA;padding:22px 10px"><div style="font-family:system-ui,Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;background:#fff;border-radius:18px;padding:26px;color:#1D1D1F">' +
    '<div style="font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#B9821F;font-weight:700">Dental Pós</div>' +
    '<h2 style="margin:8px 0 12px;font-size:21px;line-height:1.25">' + (nome ? 'Olá, ' + nome + '!' : 'Olá!') + '</h2>' +
    '<p style="line-height:1.6;margin:0 0 10px;font-size:15.5px">' + sub(e.abertura) + '</p>' + pix +
    '<table style="border-collapse:collapse;width:100%">' + blocos + '</table>' + dica +
    '<p style="margin:22px 0"><a href="' + e.cta[1] + '" style="background:#E0A83E;color:#1D1D1F;text-decoration:none;font-weight:800;padding:13px 22px;border-radius:999px;display:inline-block">' + e.cta[0] + '</a></p>' +
    '<p style="color:#6B6660;font-size:13.5px;line-height:1.6;margin:0">Dúvidas? Responda este e-mail ou chame no WhatsApp <a href="' + ZAP + '" style="color:#B9821F;font-weight:700">' + ZAP_TXT + '</a>.</p>' +
    '<p style="margin:22px 0 0;color:#8A847A;font-size:12px;line-height:1.5">Dental Pós · Instituto Ravel de Ensino Superior Ltda · Av. XV de Novembro, 255, Maringá-PR · Powered by WMundi Technologies®<br>Você recebe este e-mail porque se inscreveu na especialização. ' +
    (sair ? '<a href="' + sair + '" style="color:#8A847A">Parar de receber estes e-mails</a>.' : '') + '</p>' +
    '</div></div>'
}
