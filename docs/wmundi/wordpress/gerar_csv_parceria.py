"""CSV da loja: adesão do Programa de Parceiros WMundi (WooCommerce > Produtos > Importar).
Brasil: produto simples, virtual, R$ 5.000,00 (cobrado na moeda da loja, BRL).
Exterior: a loja tem uma só moeda (BRL); por isso os três ficam como RASCUNHO, do tipo externo, para receber o link de pagamento do Stripe na moeda certa (US$ 5.000, EUR 5.000, US$ 5.000)."""
import csv, pathlib

aqui = pathlib.Path(__file__).parent
SAIDA = aqui / "loja" / "produtos-parceria-wmundi.csv"
IMG = "https://wmundi-novo.netlify.app/assets/produtos/WM-AGENTES.png"

COMUM = (
    "<ul><li>Divisão automática dos pagamentos (split)</li>"
    "<li>Portfólio de soluções prontas e simulações para apresentar ao cliente</li>"
    "<li>Painel do parceiro com acompanhamento</li>"
    "<li>Mensalidades e implantação dos sistemas e aplicativos no mesmo valor numérico, na moeda local do parceiro</li></ul>"
)
BR = ("<p><b>Brasil:</b> 65% WMundi e 35% parceiro, de pessoa jurídica para pessoa jurídica, com recebimento por split.</p>" + COMUM +
      "<p>Ao comprar, você declara ter lido e aceitado o contrato de parceria (Parte A).</p>")
EX = ("<p><b>Exterior:</b> 50% / 50%, revenda ou aluguel em white label, sem uso da marca WMundi por terceiros. "
      "A relação com o cliente final é de responsabilidade do parceiro.</p>" + COMUM +
      "<p>Ao comprar, você declara ter lido e aceitado o contrato de parceria (Parte B).</p>")

cols = ["Type", "SKU", "Name", "Published", "Is featured?", "Visibility in catalog", "Short description", "Description",
        "Tax status", "In stock?", "Regular price", "Categories", "Virtual", "Product URL", "Button text", "Images"]
L = [
    dict(Type="simple", SKU="WM-PARCEIRO-BR", Name="Adesão ao Programa de Parceiros WMundi (Brasil)", Published=1,
         **{"Is featured?": 1, "Visibility in catalog": "visible"},
         **{"Short description": "Seja parceiro WMundi no Brasil: 65% / 35%, com split e contrato claro entre empresas.",
            "Description": BR, "Tax status": "taxable", "In stock?": 1, "Regular price": "5000", "Categories": "Parcerias",
            "Virtual": 1, "Product URL": "", "Button text": "", "Images": IMG}),
]
for sku, nome, moeda in [("WM-PARCEIRO-US", "Partner Program Membership WMundi (United States) US$ 5,000", "US$"),
                         ("WM-PARCEIRO-EU", "Partner Program Membership WMundi (Europe) EUR 5,000", "EUR"),
                         ("WM-PARCEIRO-SA", "Partner Program Membership WMundi (South America) US$ 5,000", "US$")]:
    L.append(dict(Type="external", SKU=sku, Name=nome, Published=0, **{"Is featured?": 0, "Visibility in catalog": "visible"},
                  **{"Short description": "WMundi partner program: 50/50, white label. Membership " + moeda + " 5,000.",
                     "Description": EX, "Tax status": "none", "In stock?": 1, "Regular price": "", "Categories": "Parcerias",
                     "Virtual": 0, "Product URL": "https://wmundi.com/seja-parceiro/", "Button text": "Become a partner", "Images": IMG}))
with open(SAIDA, "w", encoding="utf-8-sig", newline="") as f:
    w = csv.DictWriter(f, fieldnames=cols)
    w.writeheader()
    w.writerows(L)
print(SAIDA, len(L))
