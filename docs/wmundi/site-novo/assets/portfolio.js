/* Portfólio: ordem alfabética por segmento, busca e demonstrações interativas.
   Tudo é simulado no navegador: nenhum dado é enviado, coletado ou salvo. */
(function () {
  var g = document.querySelector('.pgrid'); if (!g) return; g.classList.add('fila');

  /* ---- Demonstrações por produto: abas com itens e uma ação que funciona ---- */
  // [aba, adicionar, concluir, [[item, valor], ...]]
  function T(a, add, ok, rows) { return { a: a, add: add, ok: ok, rows: rows }; }
  var D = {
    'AlignSystem®': [T('Pacientes', 'Novo paciente', 'Aprovar plano', [['Ana Souza · alinhadores', 'Etapa 3/12'], ['Bruno Lima · retenção', 'Etapa 12/12'], ['Carla Dias · avaliação', 'Aguardando']]), T('Consultas', 'Agendar consulta', 'Confirmar', [['Teleconsulta 09:30', 'Dr. Paulo'], ['Teleconsulta 11:00', 'Dra. Lívia']]), T('Relatório', 'Gerar resumo', 'Marcar visto', [['Casos ativos', '38'], ['Casos finalizados', '12']])],
    'Agentes de IA': [T('Conversas', 'Nova conversa', 'Resolver', [['Cliente pergunta horário', 'Agente 1'], ['Pedido de orçamento', 'Agente 2'], ['Reagendar consulta', 'Agente 1']]), T('Agentes', 'Criar agente', 'Ativar', [['Atendimento', 'Ativo'], ['Cobrança educada', 'Pausado']]), T('Resultados', 'Atualizar', 'Marcar visto', [['Atendimentos do mês', '214'], ['Tempo médio', '1 min']])],
    'AllCollege': [T('Cursos', 'Nova aula', 'Concluir aula', [['Anatomia dental · aula 4', 'Em andamento'], ['Farmacologia · aula 2', 'Nova']]), T('Exercícios', 'Novo exercício', 'Corrigir', [['Lista 3 · 10 questões', '8 acertos'], ['Simulado geral', 'Pendente']]), T('Progresso', 'Atualizar', 'Marcar visto', [['Aulas concluídas', '27'], ['Meta da semana', '80%']])],
    'App58': [T('Descrição', 'Descrever solução', 'Gerar protótipo', [['Controle de visitas de campo', 'Rascunho'], ['Fila de atendimento', 'Rascunho']]), T('Protótipos', 'Novo protótipo', 'Aprovar', [['Visitas · v1', 'Pronto'], ['Fila · v1', 'Em revisão']]), T('Publicados', 'Publicar', 'Marcar visto', [['Visitas de campo', 'No ar']])],
    'ContabilPro': [T('Clientes', 'Novo cliente', 'Abrir', [['Empresa Alfa · Simples', 'Em dia'], ['Empresa Beta · Lucro presumido', 'Pendência']]), T('Obrigações', 'Nova obrigação', 'Marcar entregue', [['DAS · vence dia 20', 'Pendente'], ['Folha · vence dia 5', 'Pendente']]), T('Documentos', 'Receber documento', 'Conferir', [['Notas de novembro', 'Recebido'], ['Extrato bancário', 'Aguardando']])],
    'SuperMundi': [T('Tarefa', 'Nova tarefa', 'Dividir em partes', [['Montar proposta para hotel', 'Aguardando'], ['Atualizar tabela de preços', 'Aguardando']]), T('Execução', 'Executar em paralelo', 'Testar', [['Parte 1 · textos', 'Concluída'], ['Parte 2 · cálculos', 'Em andamento']]), T('Revisão', 'Nova revisão', 'Aprovar', [['Conferência final', 'Pendente']])],
    'Cashbacksmart': [T('Clientes', 'Novo cliente', 'Dar cashback', [['Ana Souza', 'R$ 12,40'], ['Bruno Lima', 'R$ 3,10'], ['Carla Dias', 'R$ 27,00']]), T('Vendas', 'Registrar venda', 'Conferir', [['Venda #1042', 'R$ 240,00'], ['Venda #1043', 'R$ 89,90']]), T('Resgates', 'Novo resgate', 'Liberar', [['Resgate Ana', 'R$ 10,00']])],
    'Clubefaz': [T('Serviços', 'Novo serviço', 'Aceitar', [['Limpeza residencial', 'R$ 180'], ['Pintura de sala', 'R$ 650']]), T('Prestadores', 'Novo prestador', 'Aprovar', [['Marcos Prado', 'Eletricista'], ['Gina Alves', 'Diarista']]), T('Pagamentos', 'Gerar cobrança', 'Confirmar', [['Serviço #88', 'R$ 180'], ['Serviço #91', 'R$ 650']])],
    'CobrançaHub': [T('Cobranças', 'Nova cobrança', 'Enviar lembrete', [['Mensalidade · Ana', 'R$ 197 · vencida'], ['Mensalidade · Bruno', 'R$ 397 · a vencer']]), T('Pagamentos', 'Registrar', 'Baixar', [['Pix recebido', 'R$ 197'], ['Boleto compensado', 'R$ 397']]), T('Relatório', 'Atualizar', 'Marcar visto', [['Inadimplência', '4,2%'], ['Recebido no mês', 'R$ 18.420']])],
    'BoletoHub': [T('Boletos', 'Novo boleto', 'Enviar', [['Boleto #301 · Ana', 'R$ 197'], ['Boleto #302 · Bruno', 'R$ 397']]), T('Remessa', 'Gerar remessa', 'Conferir', [['Remessa de hoje', '12 boletos']]), T('Retorno', 'Importar retorno', 'Baixar', [['Pagos', '9'], ['Em aberto', '3']])],
    'Completodonto': [T('Agenda', 'Novo agendamento', 'Confirmar', [['08:00 Ana Souza · limpeza', 'Pendente'], ['09:00 Bruno Lima · canal', 'Pendente'], ['10:30 Carla Dias · avaliação', 'Pendente']]), T('Pacientes', 'Novo paciente', 'Abrir prontuário', [['Ana Souza', 'Ficha completa'], ['Bruno Lima', 'Retorno em 30 dias']]), T('Financeiro', 'Gerar financeiro', 'Dar baixa', [['Ana · Pix', 'R$ 180'], ['Bruno · cartão', 'R$ 850']])],
    'Controle de estoque': [T('Itens', 'Novo item', 'Dar entrada', [['Luvas (caixa)', '12 un.'], ['Anestésico', '4 un.'], ['Resina A2', '2 un.']]), T('Pedidos', 'Novo pedido', 'Receber', [['Pedido #55 · fornecedor X', 'R$ 640'], ['Pedido #56 · fornecedor Y', 'R$ 210']]), T('Alertas', 'Atualizar', 'Resolver', [['Resina A2 abaixo do mínimo', 'Comprar'], ['Luvas vencem em 60 dias', 'Atenção']])],
    'EarlyCar': [T('Veículos', 'Novo veículo', 'Liberar', [['ABC-1D23 · Gol', 'Em revisão'], ['QWE-4R56 · Onix', 'Pronto']]), T('Serviços', 'Novo serviço', 'Concluir', [['Troca de óleo', 'R$ 220'], ['Alinhamento', 'R$ 120']]), T('Clientes', 'Novo cliente', 'Avisar', [['Marcos Prado', 'Retirar hoje']])],
    'EduMaster Pro': [T('Turmas', 'Nova turma', 'Abrir matrícula', [['Turma A · manhã', '28 alunos'], ['Turma B · noite', '31 alunos']]), T('Notas', 'Lançar nota', 'Publicar', [['Prova 1 · Turma A', 'Média 7,4'], ['Trabalho · Turma B', 'Média 8,1']]), T('Financeiro', 'Gerar boleto', 'Dar baixa', [['Mensalidade · Ana', 'R$ 320'], ['Mensalidade · Bruno', 'R$ 320']])],
    'ERP sob medida por segmento': [T('Vendas', 'Nova venda', 'Faturar', [['Pedido #2201', 'R$ 3.400'], ['Pedido #2202', 'R$ 980']]), T('Estoque', 'Nova entrada', 'Conferir', [['Produto A', '120 un.'], ['Produto B', '45 un.']]), T('Financeiro', 'Novo lançamento', 'Conciliar', [['A receber hoje', 'R$ 6.200'], ['A pagar hoje', 'R$ 2.100']])],
    'Equivalia': [T('Equivalências', 'Nova solicitação', 'Aprovar', [['Disciplina A ↔ B', 'Em análise'], ['Disciplina C ↔ D', 'Aprovada']]), T('Alunos', 'Novo aluno', 'Validar', [['Ana Souza', 'Documentos ok'], ['Bruno Lima', 'Falta histórico']]), T('Relatório', 'Atualizar', 'Marcar visto', [['Solicitações do mês', '18']])],
    'Gerenciador de RH': [T('Funcionários', 'Novo funcionário', 'Admitir', [['Ana Souza · recepção', 'Ativa'], ['Bruno Lima · auxiliar', 'Ativo']]), T('Férias', 'Nova solicitação', 'Aprovar', [['Ana · 10 dias', 'Pendente'], ['Bruno · 15 dias', 'Pendente']]), T('Documentos', 'Novo documento', 'Assinar', [['Contrato · Ana', 'Aguardando'], ['Atestado · Bruno', 'Recebido']])],
    'Gerenciador fiscal e contábil': [T('Notas', 'Nova nota', 'Emitir', [['NF-e #910', 'R$ 1.800'], ['NFS-e #311', 'R$ 640']]), T('Impostos', 'Calcular', 'Gerar guia', [['Simples Nacional', 'R$ 1.240'], ['ISS', 'R$ 190']]), T('Clientes', 'Novo cliente', 'Abrir', [['Empresa Alfa', 'Em dia'], ['Empresa Beta', 'Pendência']])],
    'Gerenciador de vendas (Manager)': [T('Funil', 'Nova oportunidade', 'Avançar etapa', [['Clínica Sorriso', 'Contato'], ['Hotel Aurora', 'Proposta'], ['Escola Futuro', 'Negociação']]), T('Vendedores', 'Novo vendedor', 'Ver metas', [['Ana · 82% da meta', 'R$ 41.000'], ['Bruno · 64% da meta', 'R$ 32.000']]), T('Resultados', 'Atualizar', 'Marcar visto', [['Vendas do mês', 'R$ 118.000']])],
    'Lavacar Smartwash': [T('Agenda', 'Novo agendamento', 'Iniciar lavagem', [['09:00 Gol · lavagem completa', 'Agendado'], ['10:00 Onix · simples', 'Agendado']]), T('Serviços', 'Novo serviço', 'Concluir', [['Lavagem completa', 'R$ 80'], ['Polimento', 'R$ 220']]), T('Caixa', 'Registrar pagamento', 'Dar baixa', [['Pix · Gol', 'R$ 80'], ['Cartão · Onix', 'R$ 45']])],
    'MeuEmprego': [T('Vagas', 'Nova vaga', 'Publicar', [['Recepcionista · Maringá', 'Rascunho'], ['Auxiliar administrativo', 'Rascunho']]), T('Candidatos', 'Novo candidato', 'Aprovar', [['Ana Souza', '8 anos de experiência'], ['Bruno Lima', '3 anos']]), T('Entrevistas', 'Agendar', 'Confirmar', [['Quarta 14:00 · Ana', 'Pendente']])],
    'MedicinaOnline': [T('Consultas', 'Nova consulta', 'Iniciar', [['09:00 Ana Souza', 'Aguardando'], ['09:30 Bruno Lima', 'Aguardando']]), T('Prontuário', 'Nova anotação', 'Assinar', [['Ana · retorno', 'Rascunho'], ['Bruno · exame', 'Rascunho']]), T('Receitas', 'Nova receita', 'Enviar', [['Receita #77', 'Pronta']])],
    'Mundi Business': [T('Campanhas', 'Nova campanha', 'Enviar', [['Promoção de dezembro', 'Rascunho'], ['Aviso de horário', 'Rascunho']]), T('Contatos', 'Novo contato', 'Incluir na lista', [['Ana Souza', 'Aceitou receber'], ['Bruno Lima', 'Aceitou receber']]), T('Resultados', 'Atualizar', 'Marcar visto', [['Entregues', '96%'], ['Respostas', '41']])],
    'WMossadArchitect': [T('Segmento', 'Nova varredura', 'Concluir', [['Clínicas odontológicas · Maringá', 'Em andamento']]), T('Concorrentes', 'Adicionar concorrente', 'Analisar', [['Concorrente A', 'Anúncios ativos'], ['Concorrente B', 'Novo site']]), T('Plano de ação', 'Nova ação', 'Marcar feita', [['Criar oferta de limpeza', 'Pendente'], ['Testar anúncio local', 'Pendente']])],
    'Pague e Retire': [T('Pedidos', 'Novo pedido', 'Confirmar pagamento', [['Senha 12 · Ana · picanha 1,2 kg', 'R$ 96,00 · aguardando'], ['Senha 13 · Bruno · linguiça 2 kg', 'R$ 48,00 · aguardando']]), T('Fila (tablet)', 'Chamar próxima', 'Entregar', [['Senha 10 · Carla', 'Pago · retirar até 13:00']]), T('Admin', 'Novo produto', 'Salvar preço', [['Picanha (kg)', 'R$ 80,00'], ['Linguiça (kg)', 'R$ 24,00']])],
    'Ponto por Reconhecimento Facial': [T('Registros', 'Registro manual', 'Aprovar', [['08:01 Ana · entrada', 'Facial'], ['12:00 Bruno · saída', 'Facial'], ['13:02 Bruno · volta', 'Manual']]), T('Alertas', 'Atualizar', 'Resolver', [['Atraso de Carla', 'Pendente'], ['Registro sem foto', 'Revisar']]), T('Folha', 'Gerar espelho', 'Marcar visto', [['Horas do mês', '168 h']])],
    'Precificação': [T('Custos', 'Novo custo', 'Incluir no preço', [['Aluguel (fixo)', 'R$ 4.000'], ['Insumos (variável)', 'R$ 18/un.']]), T('Impostos', 'Escolher regime', 'Aplicar', [['Simples Nacional', '6%'], ['Taxa local', '2%']]), T('Preço', 'Calcular', 'Marcar visto', [['Preço de equilíbrio', 'R$ 62,00'], ['Ocupação mínima', '48%']])],
    'REVAH': [T('Conversas', 'Nova conversa', 'Atender', [['WhatsApp · Ana', 'Nova'], ['Instagram · Bruno', 'Nova']]), T('CRM', 'Novo contato', 'Mover etapa', [['Ana · interessada', 'Etapa 2'], ['Bruno · orçamento', 'Etapa 3']]), T('Campanhas', 'Nova campanha', 'Enviar', [['Retorno de clientes', 'Rascunho']])],
    'SoloBar': [T('Comandas', 'Nova comanda', 'Fechar conta', [['Mesa 4 · 3 itens', 'R$ 112,00'], ['Mesa 7 · 5 itens', 'R$ 236,00']]), T('Cardápio', 'Novo item', 'Salvar preço', [['Pizza grande', 'R$ 68,00'], ['Chopp 500 ml', 'R$ 14,00']]), T('Caixa', 'Abrir caixa', 'Conferir', [['Vendas de hoje', 'R$ 2.480'], ['Pix', 'R$ 1.120']])],
    'SpaceHour': [T('Reservas', 'Nova reserva', 'Confirmar', [['Sala 1 · 14:00', 'Pendente'], ['Quadra 2 · 19:00', 'Pendente']]), T('Espaços', 'Novo espaço', 'Publicar', [['Sala 1', 'R$ 60/h'], ['Quadra 2', 'R$ 90/h']]), T('Repasses', 'Atualizar', 'Marcar visto', [['Reservas do mês', '41'], ['Taxa de 5%', 'R$ 184']])],
    'Smartcar': [T('Veículos', 'Novo veículo', 'Liberar', [['Gol · placa ABC-1D23', 'Estoque'], ['Onix · placa QWE-4R56', 'Estoque']]), T('Clientes', 'Novo cliente', 'Agendar visita', [['Ana Souza', 'Interessada'], ['Bruno Lima', 'Test drive']]), T('Vendas', 'Registrar venda', 'Fechar', [['Proposta #17', 'R$ 58.900']])],
    'Studio BeautyBarber': [T('Agenda', 'Novo horário', 'Confirmar', [['09:00 Ana · corte', 'Pendente'], ['10:00 Bruno · barba', 'Pendente']]), T('Clientes', 'Novo cliente', 'Abrir ficha', [['Ana Souza', '5 visitas'], ['Bruno Lima', '2 visitas']]), T('Caixa', 'Registrar pagamento', 'Dar baixa', [['Corte', 'R$ 60'], ['Barba', 'R$ 40']])],
    'UrbanFlow': [T('Vagas', 'Nova vaga', 'Liberar', [['Setor Verde · 12 vagas livres', 'Tempo real'], ['Setor Azul · 3 livres', 'Tempo real']]), T('Alertas', 'Atualizar', 'Resolver', [['Carro sem ativação · ABC-1D23', 'Ronda'], ['Tempo excedido · QWE-4R56', 'Aviso']]), T('Arrecadação', 'Gerar relatório', 'Marcar visto', [['Hoje', 'R$ 3.150'], ['Mês', 'R$ 61.800']])],
    'Venda de Empresas': [T('Empresas', 'Nova empresa', 'Publicar', [['Padaria · Maringá', 'À venda'], ['Clínica · Sarandi', 'À venda']]), T('Interessados', 'Novo interessado', 'Qualificar', [['Ana Souza', 'Capital ok'], ['Bruno Lima', 'Em análise']]), T('Negociações', 'Nova proposta', 'Avançar', [['Padaria · proposta 1', 'Enviada']])],
    'WMundi AI Agent': [T('Conversas', 'Nova conversa', 'Resolver', [['Pergunta sobre preço', 'Agente'], ['Agendar visita', 'Agente']]), T('Voz', 'Nova chamada', 'Encerrar', [['Ligação · Ana', '2 min']]), T('Resultados', 'Atualizar', 'Marcar visto', [['Atendimentos', '188'], ['Vendas assistidas', '23']])],
    'WMundiFit': [T('Alunos', 'Novo aluno', 'Matricular', [['Ana Souza · plano mensal', 'Ativo'], ['Bruno Lima · trimestral', 'Ativo']]), T('Treinos', 'Novo treino', 'Enviar ao aluno', [['Treino A · pernas', 'Rascunho'], ['Treino B · costas', 'Rascunho']]), T('Cobrança', 'Gerar mensalidade', 'Dar baixa', [['Ana · Pix', 'R$ 120'], ['Bruno · cartão', 'R$ 330']])],
    'WhatSpeak': [T('Aulas', 'Nova aula', 'Concluir', [['Inglês · lição 5', 'Em andamento'], ['Espanhol · lição 2', 'Nova']]), T('Conversação', 'Nova prática', 'Corrigir', [['Diálogo no restaurante', 'Pendente']]), T('Progresso', 'Atualizar', 'Marcar visto', [['Lições feitas', '34'], ['Sequência', '6 dias']])],
    'Gerenciador de Hotelaria': [T('Reservas', 'Nova reserva', 'Confirmar', [['Apto 101 · 2 diárias', 'Pendente'], ['Apto 204 · 4 diárias', 'Pendente']]), T('Apartamentos', 'Novo apto', 'Liberar', [['101 · limpo', 'Livre'], ['102 · ocupado', 'Hóspede']]), T('Diária', 'Calcular preço', 'Marcar visto', [['Diária sugerida', 'R$ 340']])]
  };

  function seed(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return function () { h = (h * 1664525 + 1013904223) >>> 0; return h / 4294967296; }; }
  var GENERICO = [T('Painel', 'Novo registro', 'Concluir', [['Item de exemplo 1', 'Pendente'], ['Item de exemplo 2', 'Pendente']]), T('Registros', 'Novo registro', 'Concluir', [['Registro de exemplo', 'Pendente']]), T('Relatório', 'Atualizar', 'Marcar visto', [['Resumo do mês', '—']])];

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* Demonstrações completas já prontas (aplicativo de verdade, simulado): abrem dentro do cartão */
  var DEMO_PRONTA = { 'Pague e Retire': 'https://acougue-pague-e-retire.vercel.app' };

  function montarSim(nome) {
    if (DEMO_PRONTA[nome]) {
      var w = document.createElement('div'); w.className = 'sim sim-real';
      w.innerHTML = '<div class="tb"><i></i><i></i><i></i><b>DEMONSTRAÇÃO · DADOS FICTÍCIOS</b></div>' +
        '<iframe src="' + DEMO_PRONTA[nome] + '" title="Demonstração de ' + nome + '" loading="lazy" referrerpolicy="no-referrer"></iframe>' +
        '<div class="aviso">Demonstração completa: nenhum pagamento é real. <a href="' + DEMO_PRONTA[nome] + '" target="_blank" rel="noopener" style="color:#ffd166">Abrir em tela cheia</a></div>';
      return w;
    }
    var abas = (D[nome] && D[nome].length) ? D[nome] : GENERICO;
    var estado = abas.map(function (t) { return t.rows.map(function (r) { return { a: r[0], b: r[1], feito: false }; }); });
    var cur = 0;
    var sim = document.createElement('div'); sim.className = 'sim'; sim.setAttribute('aria-label', 'Demonstração de ' + nome + ' com dados fictícios');
    function desenhar() {
      var t = abas[cur], rows = estado[cur];
      var feitos = rows.filter(function (r) { return r.feito; }).length;
      var h = '<div class="tb"><i></i><i></i><i></i><b>DEMONSTRAÇÃO · DADOS FICTÍCIOS</b></div>';
      h += '<div class="tabs">' + abas.map(function (x, i) { return '<button type="button" data-i="' + i + '" aria-pressed="' + (i == cur) + '">' + esc(x.a) + '</button>'; }).join('') + '</div>';
      h += '<div class="kp"><div><b>' + rows.length + '</b><span>itens</span></div><div><b>' + (rows.length - feitos) + '</b><span>pendentes</span></div><div><b>' + feitos + '</b><span>concluídos</span></div></div>';
      h += '<ul>' + rows.map(function (r, i) { return '<li' + (r.feito ? ' class="ok"' : '') + '><span>' + esc(r.a) + '<small>' + esc(r.b) + '</small></span><button type="button" data-ok="' + i + '"' + (r.feito ? ' disabled' : '') + '>' + (r.feito ? '✓ feito' : esc(t.ok)) + '</button></li>'; }).join('') + '</ul>';
      h += '<button type="button" class="add" data-add="1">+ ' + esc(t.add) + '</button>';
      h += '<div class="aviso">Tudo aqui é simulado: nada é real, enviado, coletado ou salvo.</div>';
      sim.innerHTML = h;
    }
    sim.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-i')) cur = +b.getAttribute('data-i');
      else if (b.hasAttribute('data-ok')) estado[cur][+b.getAttribute('data-ok')].feito = true;
      else if (b.hasAttribute('data-add')) estado[cur].push({ a: abas[cur].add.replace(/^(Nov[oa]|Registrar|Gerar|Criar|Agendar|Adicionar)\s*/i, '') + ' de exemplo ' + (estado[cur].length + 1), b: 'Novo', feito: false });
      desenhar();
    });
    desenhar();
    return sim;
  }

  /* ---- Estrutura dos cartões: esquerda (texto) + direita (demonstração) ---- */
  var cards = Array.prototype.slice.call(g.querySelectorAll('.pc'));
  cards.forEach(function (c) {
    var nome = c.getAttribute('data-nome') || 'Solução';
    var esq = document.createElement('div'); esq.className = 'pcl';
    while (c.firstChild) esq.appendChild(c.firstChild);
    c.appendChild(esq); c.appendChild(montarSim(nome));
  });

  /* ---- Ordem alfabética por segmento ---- */
  function seg(c) { var s = c.querySelector('.cat'); return s ? s.textContent.trim() : 'Outros'; }
  var ord = cards.slice().sort(function (a, b) {
    var sa = seg(a), sb = seg(b);
    return sa.localeCompare(sb, 'pt') || a.getAttribute('data-nome').localeCompare(b.getAttribute('data-nome'), 'pt', { sensitivity: 'base' });
  });
  var cab = []; var ultimo = null;
  ord.forEach(function (c) {
    var s = seg(c);
    if (s !== ultimo) { var h = document.createElement('h3'); h.className = 'grupo'; h.textContent = s; h.setAttribute('data-seg', s); g.appendChild(h); cab.push(h); ultimo = s; }
    c.setAttribute('data-seg', s); g.appendChild(c);
  });

  /* ---- Busca e atalhos por segmento ---- */
  var bar = document.createElement('div'); bar.className = 'busca';
  bar.innerHTML = '<label for="buscaProd" class="sr">Buscar solução</label><input id="buscaProd" type="search" placeholder="Buscar solução pelo nome (ex.: ponto, clínica, bar)" autocomplete="off">';
  g.parentNode.insertBefore(bar, g);
  function visivel(c) { return !c.hasAttribute('hidden') && !c.classList.contains('oculto'); }
  function atualizarGrupos() {
    cab.forEach(function (h) {
      var alguem = ord.some(function (c) { return c.getAttribute('data-seg') === h.getAttribute('data-seg') && visivel(c); });
      h.style.display = alguem ? '' : 'none';
    });
  }
  bar.querySelector('input').addEventListener('input', function (e) {
    var q = e.target.value.trim().toLowerCase();
    ord.forEach(function (c) { c.classList.toggle('oculto', !!q && (c.textContent.toLowerCase().indexOf(q) < 0)); });
    atualizarGrupos();
  });
  new MutationObserver(atualizarGrupos).observe(g, { attributes: true, subtree: true, attributeFilter: ['hidden'] });
  atualizarGrupos();

  /* ---- Subpágina de demonstração (tela cheia, com setas para voltar e pedido) ---- */
  function slug(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  var porSlug = {};
  ord.forEach(function (c) {
    var nome = c.getAttribute('data-nome'); porSlug[slug(nome)] = c;
    var alvo = c.querySelector('.pcl'); if (!alvo) return;
    var b = document.createElement('a'); b.href = '#demo-' + slug(nome); b.className = 'btn sm sec abrir-demo'; b.textContent = 'Abrir demonstração em tela cheia';
    alvo.appendChild(b);
  });
  var ov = document.createElement('div'); ov.className = 'demo-ov'; ov.hidden = true; document.body.appendChild(ov);
  function fechar() { ov.hidden = true; ov.innerHTML = ''; document.body.style.overflow = ''; }
  var CAT = window.WM_CAT || {};
  function abrir(sl) {
    var c = porSlug[sl]; if (!c) { fechar(); return; }
    var nome = c.getAttribute('data-nome');
    var desc = c.querySelector('.pcl > p'); var preco = c.querySelector('.price');
    var barra = function (pos) {
      return '<div class="demo-bar ' + pos + '"><a href="#portfolio-lista" class="demo-volta" data-volta="1">← Voltar ao portfólio</a>' +
        '<span class="demo-tit">' + esc(nome) + '</span>' +
        (CAT[nome] && CAT[nome].tipo !== 'consulta' ? '<a class="btn sm quero" href="' + esc(CAT[nome].url) + '" data-produto="' + esc(nome) + '">Quero esta solução</a>' : '<a class="btn sm" href="/produtos/#pedido" data-produto="' + esc(nome) + '">Pedir orçamento</a>') + '</div>';
    };
    ov.innerHTML = barra('topo') + '<div class="demo-corpo"><p class="demo-aviso">Demonstração com dados fictícios. Experimente os botões: nada é real, enviado ou salvo.</p>' +
      '<p class="demo-desc">' + (desc ? esc(desc.textContent) : '') + ' ' + (preco ? '<b>' + esc(preco.textContent) + '</b>' : '') + '</p><div class="demo-tela"></div></div>' + barra('base');
    ov.querySelector('.demo-tela').appendChild(montarSim(nome));
    ov.hidden = false; document.body.style.overflow = 'hidden'; ov.scrollTop = 0;
  }
  function rota() {
    var h = location.hash || '';
    if (h.indexOf('#demo-') === 0) abrir(h.slice(6)); else if (!ov.hidden) fechar();
  }
  ov.addEventListener('click', function (e) {
    var a = e.target.closest('[data-volta]');
    if (a) { e.preventDefault(); if (history.length > 1 && location.hash.indexOf('#demo-') === 0) history.back(); else { location.hash = ''; fechar(); } }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !ov.hidden) { if (location.hash.indexOf('#demo-') === 0) history.back(); else fechar(); } });
  window.addEventListener('hashchange', rota);
  g.id = g.id || 'portfolio-lista';
  rota();
})();
