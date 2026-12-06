"""Planilha para o Robson decidir os preços: sugestão x decisão. Valores marcados 'já definido' vêm do que ele aprovou antes; o resto é SUGESTÃO."""
import pathlib
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation

SAIDA = pathlib.Path(__file__).parent / "loja" / "TABELA-DE-PRECOS-WMUNDI-para-preencher.xlsx"

# (produto, área, mensalidade R$, implantação R$, venda, observação)
L = [
    ("Completodonto (plano Basic)", "Saúde", 197, 0, "Automática", "Já definido: Basic 197, Intermedium 397, Plenum 597. 30 dias grátis"),
    ("AlignSystem®", "Saúde", 297, 990, "Automática", "Sugestão"),
    ("MedicinaOnline", "Saúde", 297, 990, "Automática", "Sugestão"),
    ("WMundiFit", "Saúde", 147, 490, "Automática", "Sugestão"),
    ("REVAH", "Marketing e vendas", 247, 0, "Automática", "Já definido (loja atual)"),
    ("Mundi Business", "Marketing e vendas", 247, 490, "Automática", "Sugestão"),
    ("Venda de Empresas", "Marketing e vendas", 297, 690, "Automática", "Sugestão"),
    ("Agentes de IA (pacote básico)", "Marketing e vendas", 197, 490, "Automática", "Sugestão. Agente personalizado = consulta"),
    ("MossadArchitect", "Marketing e vendas", 297, 0, "Automática", "Sugestão"),
    ("WhatSpeak (Premium)", "Educação", 10, 0, "Automática", "Já definido: US$ 10 por mês"),
    ("AllCollege", "Educação", 29.90, 0, "Automática", "Já definido: R$ 29,90"),
    ("EduMaster Pro", "Educação", 97, 290, "Automática", "Sugestão"),
    ("Studio BeautyBarber", "Comércio e serviços", 147, 490, "Automática", "Sugestão"),
    ("Lavacar Smartwash", "Comércio e serviços", 197, 690, "Automática", "Sugestão"),
    ("SoloBar (bares, restaurantes, pizzarias)", "Comércio e serviços", 197, 690, "Automática", "Sugestão"),
    ("Cashbacksmart", "Comércio e serviços", 197, 590, "Automática", "Sugestão"),
    ("ClubeFaz", "Comércio e serviços", 147, 0, "Automática", "Sugestão"),
    ("SpaceHour", "Comércio e serviços", 0, 0, "Automática", "Já definido: sem mensalidade, 5% por reserva"),
    ("MeuEmprego (assinatura para empresas)", "Carreira", 297, 0, "Automática", "Sugestão"),
    ("Controle de estoque", "Gestão empresarial", 147, 390, "Automática", "Sugestão"),
    ("Gerenciador de RH", "Gestão empresarial", 197, 590, "Automática", "Sugestão"),
    ("Ponto por Reconhecimento Facial", "Gestão empresarial", 297, 0, "Automática", "Já definido: R$ 297 + R$ 1 por funcionário acima de 200"),
    ("Precificação", "Gestão empresarial", 197, 0, "Automática", "Já definido: R$ 197"),
    ("ContabilPro", "Gestão empresarial", 247, 790, "Automática", "Sugestão"),
    ("App58 (soluções rápidas a partir da descrição)", "Gestão empresarial", 147, 390, "Automática", "Sugestão"),
    ("SuperRob", "Gestão empresarial", 197, 490, "Automática", "Sugestão"),
    ("Gerenciador de Hotelaria", "Hotelaria", 397, 1500, "Automática", "Sugestão"),
    ("ERP sob medida por segmento", "Gestão empresarial", None, None, "Consulta", "Sob demanda: projeto personalizado"),
    ("UrbanFlow (prefeituras)", "Mobilidade", None, None, "Consulta", "Sob demanda: contrato com a prefeitura (50% da arrecadação)"),
    ("Aplicativo sob encomenda iOS e Android", "Aplicativos", None, None, "Consulta", "Sob demanda"),
    ("Adesão ao Programa de Parceiros (Brasil)", "Parcerias", None, 5000, "Automática", "Já definido: R$ 5.000. Exterior: US$ 5.000, EUR 5.000, US$ 5.000"),
]

wb = Workbook()
ws = wb.active
ws.title = "Preços"
ws.append(["Produto", "Área", "Venda", "SUGESTÃO mensalidade (R$)", "SUGESTÃO implantação (R$)",
           "SEU VALOR mensalidade (R$)", "SEU VALOR implantação (R$)", "Observação"])
for p, a, m, i, v, o in L:
    ws.append([p, a, v, m, i, None, None, o])
ws.append([])
ws.append(["Como preencher: se concordar com a sugestão, deixe os campos 'SEU VALOR' em branco. Se quiser outro valor, escreva o número. Nas linhas 'Consulta', o cliente fala com a equipe."])
ws.append(["Moeda local: mensalidade e implantação mantêm o mesmo número na moeda do parceiro (250 reais, 250 dólares, 250 euros)."])

azul = PatternFill("solid", fgColor="0B1B3F"); amar = PatternFill("solid", fgColor="FFF2CC"); verde = PatternFill("solid", fgColor="E2F0D9")
fino = Side(style="thin", color="BBBBBB")
for c in ws[1]:
    c.font = Font(bold=True, color="FFFFFF"); c.fill = azul
    c.alignment = Alignment(wrap_text=True, vertical="center")
for r in range(2, 2 + len(L)):
    for col in range(1, 9):
        c = ws.cell(r, col); c.border = Border(top=fino, bottom=fino, left=fino, right=fino)
        c.alignment = Alignment(wrap_text=True, vertical="center")
    for col in (6, 7):
        ws.cell(r, col).fill = amar
    for col in (4, 5):
        ws.cell(r, col).fill = verde
        ws.cell(r, col).number_format = '#,##0.00'
    ws.cell(r, 6).number_format = '#,##0.00'; ws.cell(r, 7).number_format = '#,##0.00'
for col, w in zip("ABCDEFGH", (44, 22, 12, 18, 18, 18, 18, 56)):
    ws.column_dimensions[col].width = w
ws.row_dimensions[1].height = 34
ws.freeze_panes = "B2"
wb.save(SAIDA)
print(SAIDA, len(L))
