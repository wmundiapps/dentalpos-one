"""Fonte única do catálogo WMundi (preços aprovados pelo Robson em 06/12/2026).
Gera: assets/catalogo.js do site, CSVs da loja, textos para Hotmart/Mercado Livre e o calendário de promoções.
Rodar:  python3 catalogo.py
Preços na moeda local: mensalidade e implantação têm o mesmo número em R$, US$ ou €."""
import json, pathlib

AQUI = pathlib.Path(__file__).resolve().parent
SITE = AQUI.parent / "site-novo"
LOJA = AQUI.parent / "wordpress" / "loja"
LOJA_URL = "https://wmundi.com/produto/"

# chave = data-nome do cartão no site
# tipo: 'simples' (1 preço), 'planos' (variável), 'consulta'
P = {}


def add(nome, tipo, mensal=None, impl=0, planos=None, slug=None, sku=None, loja=None, area="", promessa="", bens=None, nota="", extra=None):
    P[nome] = dict(nome=nome, tipo=tipo, mensal=mensal, impl=impl, planos=planos or [], slug=slug, sku=sku, loja=loja or nome,
                   area=area, promessa=promessa, bens=bens or [], nota=nota, extra=extra or "")


# ---------- Saúde ----------
add("Completodonto", "planos", planos=[("Basic", 197), ("Intermedium", 397), ("Plenum", 597)], impl=2500,
    sku="WM-COMPLETODONTO-P", loja="Completodonto · Planos", slug="completodonto-planos", area="Saúde",
    nota="30 dias grátis para profissionais, sem cartão. Implantação cobrada só depois do teste.",
    promessa="A sua clínica organizada em um só lugar: agenda cheia, prontuário em dia e financeiro sem planilha.",
    bens=["Agenda que confirma consultas e reduz faltas", "Prontuário, orçamentos e financeiro integrados", "Teste grátis por 30 dias, sem cartão"])
add("AlignSystem®", "simples", 197, 0, sku="WM-ALIGNSYSTEM", loja="AlignSystem®", slug="alignsystem", area="Saúde",
    promessa="Acompanhe os seus pacientes de alinhadores e receba novos casos por consulta on-line.",
    bens=["Consulta on-line para o próximo paciente", "Acompanhamento de cada etapa do tratamento", "Sem taxa de implantação"])
add("MedicinaOnline", "simples", 297, 0, sku="WM-MEDICINAONLINE", loja="MedicinaOnline", slug="medicinaonline", area="Saúde",
    promessa="Atenda os seus pacientes por vídeo, com agenda, prontuário e receita em um só lugar.",
    bens=["Teleconsulta com agenda integrada", "Prontuário e receitas digitais", "Sem taxa de implantação"])
add("WMundiFit", "simples", 147, 0, sku="WM-WMUNDIFIT", loja="WMundiFit", slug="wmundifit", area="Saúde",
    promessa="Alunos, treinos e mensalidades da sua academia ou estúdio sem planilha e sem cobrança atrasada.",
    bens=["Treinos enviados ao aluno", "Mensalidade com Pix, boleto e cartão", "Sem taxa de implantação"])
# ---------- Marketing e vendas ----------
add("REVAH", "simples", 247, 0, sku="WM-REVAH", loja="REVAH", slug="revah", area="Marketing e vendas",
    promessa="Todas as conversas dos seus clientes em um só lugar, com CRM e inteligência artificial.",
    bens=["WhatsApp, Instagram e e-mail em uma caixa só", "CRM com etapas de venda", "Agentes de IA que respondem por você"])
add("Mundi Business", "simples", 247, 0, sku="WM-MUNDIBUSINESS", loja="Mundi Business", slug="mundi-business", area="Marketing e vendas",
    promessa="Fale com quem autorizou receber as suas novidades, no momento certo.",
    bens=["Mensagens segmentadas por interesse", "Consentimento registrado e opção de sair", "Resultados de cada envio"])
add("Venda de Empresas", "simples", 297, 690, sku="WM-VENDAEMPRESAS", loja="Venda de Empresas", slug="venda-de-empresas", area="Marketing e vendas",
    promessa="Anuncie a sua empresa e encontre compradores interessados, com contato reservado.",
    bens=["Anúncio de empresas à venda", "Encontro entre vendedores e compradores", "Contato reservado e seguro"])
add("Agentes de IA", "simples", 197, 490, sku="WM-AGENTES", loja="Agentes de IA", slug="agentes-de-ia", area="Marketing e vendas",
    nota="Agente personalizado: sob consulta.",
    promessa="Robôs com inteligência artificial que atendem, agendam e cobram enquanto você cuida do negócio.",
    bens=["Atendente 24 horas por dia", "Agenda, cobrança de atraso e pós-atendimento", "Agentes sob medida: fale com a equipe"])
add("WMossadArchitect", "simples", 19, 0, sku="WM-MOSSADARCHITECT", loja="WMossadArchitect", slug="mossadarchitect", area="Marketing e vendas",
    promessa="Descubra o que os concorrentes do seu segmento estão fazendo e receba um plano de ação.",
    bens=["Varredura do seu segmento", "Concorrentes, anúncios e ofertas em um relatório", "Plano de ação com próximos passos"])
add("WMundi AI Agent", "consulta", area="Marketing e vendas", promessa="Agente de IA por texto e por voz para atender e vender.",
    bens=["Atendimento por texto e voz", "Passa para uma pessoa quando precisa", "Personalizado para o seu negócio"])
# ---------- Educação ----------
add("WhatSpeak", "simples", 19, 0, sku="WM-WHATSPEAK", loja="WhatSpeak", slug="whatspeak", area="Educação",
    nota="Brasil: R$ 19 por mês. Demais países: US$ 10 ou € 10 por mês.",
    promessa="Pratique idiomas todos os dias com aulas curtas e conversação guiada.",
    bens=["Lições curtas e conversação", "Correção das suas respostas", "Assinatura de baixo custo"])
add("AllCollege", "simples", 19, 0, sku="WM-ALLCOLLEGE", loja="AllCollege", slug="allcollege", area="Educação",
    promessa="Estude com cursos, exercícios e acompanhamento do seu progresso.",
    bens=["Aulas e exercícios com correção", "Acompanhamento do progresso", "Planos para estudantes e acadêmicos"])
add("EduMaster Pro", "planos", planos=[("Simples", 2499), ("Intermediário", 3990), ("Premium", 12990)], impl=0,
    sku="WM-EDUMASTER-P", loja="EduMaster Pro · Planos", slug="edumaster-pro-planos", area="Educação",
    promessa="Gestão acadêmica completa para a sua escola ou curso: turmas, notas, financeiro e comunicação.",
    bens=["Turmas, notas e frequência", "Mensalidades e boletos integrados", "Plano por tamanho da instituição"])
# ---------- Comércio e serviços ----------
add("Studio BeautyBarber", "simples", 147, 490, sku="WM-STUDIOBB", loja="Studio BeautyBarber", slug="studio-beautybarber", area="Comércio e serviços",
    promessa="Agenda, clientes e caixa do seu salão ou barbearia, com lembretes automáticos.",
    bens=["Agenda por profissional", "Ficha e histórico do cliente", "Caixa e comissões"])
add("Lavacar Smartwash", "simples", 197, 690, sku="WM-LAVACAR", loja="Lavacar Smartwash", slug="lavacar-smartwash", area="Comércio e serviços",
    promessa="Organize a fila, os serviços e o caixa do seu lava-car e avise o cliente quando o carro ficar pronto.",
    bens=["Agendamento e fila de lavagem", "Serviços e preços por tipo de carro", "Aviso ao cliente pelo WhatsApp"])
add("SoloBar", "simples", 197, 690, sku="WM-SOLOBAR", loja="SoloBar", slug="solobar", area="Comércio e serviços",
    promessa="Comandas, cardápio e caixa do seu bar, restaurante ou pizzaria em um só lugar.",
    bens=["Comanda por mesa e fechamento de conta", "Cardápio digital com preços", "Caixa e estoque integrados"])
add("Cashbacksmart", "simples", 107, 0, sku="WM-CASHBACK", loja="Cashbacksmart", slug="cashbacksmart", area="Comércio e serviços",
    extra="+ 0,5% do valor de cada venda (split Mercado Pago)",
    promessa="Faça o cliente voltar: cashback automático para qualquer segmento.",
    bens=["Programa de cashback multiempresa", "Clientes acumulam e resgatam", "Pagamento dividido automaticamente"])
add("Clubefaz", "simples", 19, 0, sku="WM-CLUBEFAZ", loja="ClubeFaz", slug="clubefaz", area="Comércio e serviços",
    extra="+ 10% do valor de cada serviço prestado (split Mercado Pago)",
    promessa="Receba mais clientes como prestador de serviço, com pagamento seguro e dividido automaticamente.",
    bens=["Clube de profissionais prestadores", "Pedidos de serviço na sua região", "Recebimento por split"])
add("SpaceHour", "simples", 0, 0, sku="WM-SPACEHOUR", loja="SpaceHour", slug="spacehour", area="Comércio e serviços",
    extra="5% por reserva (split Mercado Pago)", nota="Sem mensalidade: 5% por reserva.",
    promessa="Alugue salas, quadras e espaços por hora, sem mensalidade: você só paga quando vende.",
    bens=["Reservas on-line com pagamento", "Agenda de cada espaço", "Sem mensalidade"])
add("Pague e Retire", "simples", 89, 0, sku="WM-PAGUERETIRE", loja="Pague e Retire para açougues", slug="pague-e-retire-para-acougues", area="Varejo / Alimentos",
    promessa="Acabe com a fila do caixa: o cliente aponta a câmera para o QR Code, paga pelo celular e retira pela senha.",
    bens=["Pedido no balcão ou on-line, com horário de retirada", "Fila ao vivo no tablet e painel de senhas na TV", "Instalação sem custo"])
# ---------- Carreira ----------
add("MeuEmprego", "planos", planos=[("Até 5 anúncios", 50), ("Até 20 anúncios", 300), ("Ilimitado", 900)], impl=0,
    sku="WM-MEUEMPREGO-P", loja="MeuEmprego · Assinatura para empresas", slug="meuemprego-assinatura-para-empresas", area="Carreira",
    promessa="Publique as suas vagas e receba candidatos da sua região.",
    bens=["Publicação e gestão de vagas", "Divulgação na região ou no município", "Contato direto com os candidatos"])
# ---------- Gestão ----------
add("Controle de estoque", "simples", 47, 0, sku="WM-ESTOQUE", loja="Controle de estoque", slug="controle-de-estoque", area="Gestão empresarial",
    promessa="Saiba o que tem, o que falta e quando repor, sem planilha.",
    bens=["Entradas, saídas e reposição", "Alertas de estoque mínimo", "Integrado ao financeiro e às vendas"])
add("Gerenciador de RH", "planos", planos=[("Até 10 funcionários", 197), ("Até 30 funcionários", 397), ("De 31 a 500 funcionários", 1090)], impl=0,
    sku="WM-RH-P", loja="Gerenciador de RH · Planos", slug="gerenciador-de-rh-planos", area="Gestão empresarial",
    nota="Acima de 500 funcionários: sob consulta.",
    promessa="Toda a jornada do funcionário em um só sistema, da admissão ao desligamento.",
    bens=["Cadastro, documentos, férias e escalas", "Avaliação de desempenho e indicadores", "Integrado ao ponto por reconhecimento facial"])
add("Ponto por Reconhecimento Facial", "planos",
    planos=[("1 a 50 funcionários", 297), ("51 a 100 funcionários", 497), ("101 a 150 funcionários", 697), ("151 a 200 funcionários", 897)], impl=990,
    sku="WM-PONTO-P", loja="Ponto por Reconhecimento Facial · Planos", slug="ponto-por-reconhecimento-facial-planos", area="Gestão empresarial",
    nota="Acima de 200 funcionários: R$ 897 + R$ 1,00 por funcionário excedente. Implantação por faixa: R$ 990 a R$ 2.490.",
    promessa="Registro de ponto pelo rosto, com prova de vida, em terminais da empresa e com modo sem internet.",
    bens=["Prova de vida: foto e vídeo não passam", "Modo manual com aprovação e modo sem internet", "Atestados, banco de horas e fechamento do mês"])
add("Precificação", "simples", 47, 0, sku="WM-PRECIFICADOR", loja="Precificação", slug="precificador-de-hotelaria", area="Gestão empresarial",
    promessa="Descubra o preço certo do seu produto ou serviço, com custos, impostos e ponto de equilíbrio.",
    bens=["Custos fixos e variáveis por segmento", "Impostos por tipo de empresa e região", "Preço à vista e a prazo"])
add("ContabilPro", "planos", planos=[("Até 20 clientes", 247), ("Até 50 clientes", 697), ("Até 100 clientes", 2099)], impl=790,
    sku="WM-CONTABILPRO-P", loja="ContabilPro · Planos", slug="contabilpro-planos", area="Gestão empresarial",
    nota="Acima de 100 clientes: + R$ 12 por cliente.",
    promessa="A rotina do seu escritório de contabilidade organizada: clientes, obrigações e documentos.",
    bens=["Obrigações e prazos por cliente", "Recebimento de documentos", "Planos por tamanho da carteira"])
add("App58", "simples", 147, 390, sku="WM-APP58", loja="App58", slug="app58", area="Gestão empresarial",
    extra="+ R$ 49 por solução de uso contínuo",
    promessa="Descreva o que você precisa e receba uma solução rápida, pronta para usar.",
    bens=["Soluções criadas a partir da descrição", "Protótipo para você aprovar", "Publicação e ajustes"])
add("SuperMundi", "simples", 197, 490, sku="WM-SUPERROB", loja="SuperMundi", slug="superrob", area="Gestão empresarial",
    promessa="Divide a tarefa em partes, executa em paralelo, testa e revisa antes de entregar.",
    bens=["Tarefas grandes em partes menores", "Execução em paralelo", "Testes e revisão antes da entrega"])
add("Gerenciador de Hotelaria", "planos", planos=[("Até 20 apartamentos", 397), ("Até 40 apartamentos", 697), ("Até 50 apartamentos", 997)], impl=1500,
    sku="WM-HOTELARIA-P", loja="Gerenciador de Hotelaria · Planos", slug="gerenciador-de-hotelaria-planos", area="Hotelaria",
    nota="Acima de 50 apartamentos: + R$ 25 por apartamento.",
    promessa="A operação do hotel ou da pousada em um só lugar, com precificação e ponto integrados.",
    bens=["Reservas e apartamentos", "Precificação da diária integrada", "Ponto e RH integrados"])
# ---------- Sob demanda ----------
add("ERP sob medida por segmento", "consulta", area="Gestão empresarial",
    promessa="ERP modular criado para o seu segmento, em semanas e não em anos.",
    bens=["Financeiro, vendas, estoque e RH em uma base só", "Modular: comece pelo que precisa", "Agentes de IA por dentro"])
add("UrbanFlow", "consulta", area="Mobilidade e automotivo", promessa="Estacionamento rotativo inteligente para prefeituras.",
    bens=["Vagas livres no aplicativo", "Pagamento pelo celular", "Câmeras de placa e alertas para a fiscalização"])
for n, a in [("Equivalia", "Educação"), ("Smartcar", "Mobilidade e automotivo"), ("EarlyCar", "Mobilidade e automotivo"),
             ("CobrançaHub", "Financeiro"), ("BoletoHub", "Financeiro"), ("Gerenciador de vendas (Manager)", "Automações e módulos integrados"),
             ("Gerenciador fiscal e contábil", "Automações e módulos integrados")]:
    add(n, "consulta", area=a, promessa="Solução sob medida para o seu negócio.", bens=["Personalizada para o seu caso", "Implantação com a equipe WMundi", "Fale com a equipe para receber a proposta"])


def fmt(v):
    return ("R$ %s" % format(v, ",.2f" if v != int(v) else ",.0f")).replace(",", "X").replace(".", ",").replace("X", ".")


def resumo(p):
    if p["tipo"] == "consulta":
        return "Sob consulta"
    if p["tipo"] == "planos":
        return "a partir de %s/mês" % fmt(min(x[1] for x in p["planos"]))
    if p["mensal"] == 0:
        return "Sem mensalidade"
    return "%s/mês" % fmt(p["mensal"])


def impl_txt(p):
    if p["tipo"] == "consulta":
        return ""
    if p["impl"]:
        return "implantação %s" % fmt(p["impl"]) + (" (só depois do teste)" if p["nome"] == "Completodonto" else "")
    return "sem taxa de implantação"


def js():
    out = {}
    for n, p in P.items():
        out[n] = dict(tipo=p["tipo"], resumo=resumo(p), impl=impl_txt(p), planos=p["planos"], nota=p["nota"], extra=p["extra"],
                      mensal=p["mensal"], promessa=p["promessa"], bens=p["bens"], area=p["area"],
                      url=(LOJA_URL + p["slug"] + "/") if p["slug"] and p["tipo"] != "consulta" else "")
    (SITE / "assets" / "catalogo.js").write_text("window.WM_CAT=" + json.dumps(out, ensure_ascii=False) + ";\n", encoding="utf-8")


if __name__ == "__main__":
    js()
    print("catalogo.js:", len(P), "produtos")
