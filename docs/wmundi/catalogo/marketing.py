"""Sistema de marketing: cartões 1080x1080 por produto (PNG), modelo de banner semanal e textos para Hotmart e Mercado Livre.
Saída: docs/wmundi/marketing/  (cartoes/*.png, banner-semanal-modelo.png, HOTMART-MERCADOLIVRE.md)
Rodar: python3 marketing.py"""
import pathlib, sys, textwrap
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from catalogo import P, SITE, AQUI, resumo, impl_txt

SAIDA = AQUI.parent / "marketing"; (SAIDA / "cartoes").mkdir(parents=True, exist_ok=True)
B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"; R = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
def f(t, s): return ImageFont.truetype(t, s)
def slug(s): return "".join(c if c.isalnum() else "-" for c in s.lower()).strip("-")
def quebra(d, txt, fonte, larg):
    linhas, atual = [], ""
    for w in txt.split():
        t = (atual + " " + w).strip()
        if d.textlength(t, font=fonte) <= larg: atual = t
        else: linhas.append(atual); atual = w
    return linhas + ([atual] if atual else [])

def cartao(nome, p, icone, promo=False):
    im = Image.new("RGB", (1080, 1080), "#0b1b3f"); d = ImageDraw.Draw(im)
    d.rounded_rectangle((40, 40, 1040, 1040), 48, outline="#2f5bff", width=6)
    if icone and icone.exists():
        ic = Image.open(icone).convert("RGBA").resize((200, 200)); im.paste(ic, (90, 90), ic)
    d.text((320, 120), p["area"].upper(), font=f(B, 30), fill="#ffd166")
    y = 170
    for l in quebra(d, nome.replace("®", ""), f(B, 64), 640): d.text((320, y), l, font=f(B, 64), fill="#fff"); y += 74
    y = max(y, 340) + 40
    for l in quebra(d, p["promessa"], f(R, 44), 900): d.text((90, y), l, font=f(R, 44), fill="#dbe3f5"); y += 58
    y += 20
    for b in p["bens"][:3]:
        d.text((90, y), "✓", font=f(B, 40), fill="#13b58f")
        for l in quebra(d, b, f(R, 36), 840): d.text((150, y), l, font=f(R, 36), fill="#fff"); y += 48
        y += 6
    d.rounded_rectangle((90, 880, 990, 990), 28, fill="#ffd166")
    d.text((120, 898), resumo(p) if p["tipo"] != "consulta" else "Sob medida", font=f(B, 44), fill="#0b1b3f")
    d.text((120, 950), "wmundi.com  ·  demonstração grátis e simulada", font=f(R, 28), fill="#0b1b3f")
    if promo: d.ellipse((820, 70, 1000, 250), fill="#ff5a4e"); d.text((860, 120), "-10%", font=f(B, 56), fill="#fff"); d.text((866, 188), "na semana", font=f(R, 22), fill="#fff")
    im.save(SAIDA / "cartoes" / (slug(nome) + ".png"), optimize=True)

n = 0
for nome, p in P.items():
    if p["tipo"] == "consulta": continue
    ic = next(iter((SITE / "assets" / "produtos").glob((p["sku"] or "x").replace("-P", "") + ".png")), None)
    cartao(nome, p, ic); n += 1
# banner semanal (modelo editável pelo calendário)
im = Image.new("RGB", (1920, 480), "#ffd166"); d = ImageDraw.Draw(im)
d.text((80, 90), "TEMA DA SEMANA: 10% de desconto", font=f(B, 80), fill="#0b1b3f"); d.text((80, 220), "em 6 soluções WMundi — veja em wmundi.com", font=f(R, 52), fill="#0b1b3f")
d.text((80, 340), "Troca toda segunda-feira · calendário em PROMOCOES-CALENDARIO.md", font=f(R, 34), fill="#0b1b3f"); im.save(SAIDA / "banner-semanal-modelo.png")

# textos Hotmart / Mercado Livre
md = ["# Textos prontos para Hotmart e Mercado Livre", "",
      "Regras: produto digital (assinatura). Mercado Livre não divide o pagamento entre sócios: use só para venda direta da WMundi. Hotmart cobra comissão própria e permite afiliados. Preços em reais; conferir tarifas de cada plataforma antes de publicar. Texto legal e contrato seguem os da loja.", ""]
for nome, p in P.items():
    if p["tipo"] == "consulta": continue
    tit = ("%s: %s" % (nome.replace("®", ""), p["promessa"].split(":")[0].split(".")[0]))[:60]
    md += ["## %s" % nome, "**Título (até 60):** %s" % tit, "", "**Preço:** %s · %s" % (resumo(p), impl_txt(p)), "", "**Descrição:** %s" % p["promessa"], ""] + ["- %s" % b for b in p["bens"]] + ["", "**Link da loja:** https://wmundi.com/produto/%s/" % p["slug"], "**Imagem:** cartoes/%s.png" % slug(nome), ""]
(SAIDA / "HOTMART-MERCADOLIVRE.md").write_text("\n".join(md), encoding="utf-8")
print(n, "cartões")
