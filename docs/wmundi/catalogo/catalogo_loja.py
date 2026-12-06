"""CSV da loja WooCommerce com os preços aprovados.
Arquivo 1: produtos-loja-precos.csv  (importar COM 'Atualizar produtos existentes' marcado)
  - produtos de preço único: atualiza os existentes (pelo SKU) e cria os novos
  - produtos por plano/faixa: cria os novos 'variáveis' e coloca os antigos em rascunho
Preço sempre em reais na loja (moeda da loja). Recorrência: ver meta do plugin de assinaturas (conferir no painel)."""
import csv, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from catalogo import P, LOJA, fmt, resumo, impl_txt

IMG = "https://wmundi-novo.netlify.app/assets/produtos/%s.png"
SKU_ANTIGO = {"Completodonto": "WM-COMPLETODONTO", "EduMaster Pro": "WM-EDUMASTER", "MeuEmprego": "WM-MEUEMPREGO",
              "Gerenciador de RH": "WM-RH", "Ponto por Reconhecimento Facial": "WM-PONTO", "Gerenciador de Hotelaria": "WM-HOTELARIA"}
SKU_IMG = {"Pague e Retire": "WM-PAGUERETIRE"}
CATS = {"Saúde": "Saúde", "Marketing e vendas": "Marketing e vendas", "Educação": "Educação", "Comércio e serviços": "Comércio e serviços",
        "Varejo / Alimentos": "Comércio e serviços", "Carreira": "Carreira", "Gestão empresarial": "Gestão empresarial", "Hotelaria": "Hotelaria"}

COLS = ["Type", "SKU", "Name", "Published", "Is featured?", "Visibility in catalog", "Short description", "Description", "Tax status",
        "In stock?", "Regular price", "Categories", "Virtual", "Parent", "Attribute 1 name", "Attribute 1 value(s)", "Attribute 1 visible",
        "Attribute 1 global", "Images", "Meta: _wps_sfw_product", "Meta: wps_sfw_subscription_number", "Meta: wps_sfw_subscription_interval",
        "Meta: wps_sfw_subscription_initial_signup_price"]


def desc(p):
    h = "<p><b>%s</b></p><ul>%s</ul>" % (p["promessa"], "".join("<li>%s</li>" % b for b in p["bens"]))
    h += "<p><b>Valor:</b> %s · %s.</p>" % (resumo(p), impl_txt(p))
    if p["extra"]:
        h += "<p>%s.</p>" % p["extra"]
    if p["nota"]:
        h += "<p>%s</p>" % p["nota"]
    h += "<p>Preços em reais. Em outros países, o mesmo número na moeda local (dólar ou euro).</p>"
    h += "<p>Como começar: 1) veja a demonstração em wmundi.com; 2) escolha o plano; 3) pague e comece.</p>"
    return h


def linha(**k):
    r = {c: "" for c in COLS}; r.update(k); return r


rows = []
for n, p in P.items():
    if p["tipo"] == "consulta" or not p["sku"]:
        continue
    sku_img = SKU_IMG.get(n, p["sku"].replace("-P", ""))
    imagem = IMG % sku_img
    cat = CATS.get(p["area"], "Gestão empresarial")
    base = dict(Name=p["loja"], Published=1, **{"Is featured?": 0, "Visibility in catalog": "visible"}, **{"Short description": p["promessa"]},
                Description=desc(p), **{"Tax status": "taxable", "In stock?": 1}, Categories=cat, Virtual=1, Images=imagem)
    if p["tipo"] == "simples":
        rows.append(linha(Type="simple", SKU=p["sku"], **base, **{"Regular price": p["mensal"] if p["mensal"] else "",
                          "Meta: _wps_sfw_product": "yes" if p["mensal"] else "", "Meta: wps_sfw_subscription_number": 1 if p["mensal"] else "",
                          "Meta: wps_sfw_subscription_interval": "month" if p["mensal"] else "",
                          "Meta: wps_sfw_subscription_initial_signup_price": p["impl"] if p["mensal"] and p["impl"] else ""}))
    else:
        nomes = ", ".join(x[0] for x in p["planos"])
        rows.append(linha(Type="variable", SKU=p["sku"], **base, **{"Attribute 1 name": "Plano", "Attribute 1 value(s)": nomes,
                          "Attribute 1 visible": 1, "Attribute 1 global": 0}))
        for i, (pn, pv) in enumerate(p["planos"], 1):
            rows.append(linha(Type="variation", SKU="%s-%d" % (p["sku"], i), Name="%s - %s" % (p["loja"], pn), Published=1, **{"Tax status": "taxable", "In stock?": 1},
                              **{"Regular price": pv}, Parent=p["sku"], Virtual=1, **{"Attribute 1 name": "Plano", "Attribute 1 value(s)": pn, "Attribute 1 visible": 1, "Attribute 1 global": 0}))
        antigo = SKU_ANTIGO.get(n)
        if antigo:
            rows.append(linha(Type="simple", SKU=antigo, Name="(antigo) " + p["loja"], Published=0))

out = LOJA / "produtos-loja-precos.csv"
with open(out, "w", encoding="utf-8-sig", newline="") as f:
    w = csv.DictWriter(f, fieldnames=COLS); w.writeheader(); w.writerows(rows)
print(out, len(rows), "linhas")
