"""Calendário de promoções semanais (10% em 6 produtos por semana), dez/2026 a dez/2027.
Gera: site-novo/assets/promocoes.js (banner + etiqueta nos cartões, escolhe a semana pela data do visitante)
      wordpress/snippet-wmundi-promocao.php (aplica os 10% na loja automaticamente, pela mesma tabela)
      PROMOCOES-CALENDARIO.md (para conferência)"""
import datetime as dt, json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from catalogo import P, SITE, AQUI

DATAS = {  # (mês, dia): tema
    (1, 1): "Ano Novo", (2, 2): "Dia 02/02", (3, 3): "Dia 03/03", (4, 4): "Dia 04/04", (5, 5): "Dia 05/05", (6, 6): "Dia 06/06",
    (7, 7): "Dia 07/07", (8, 8): "Dia 08/08", (9, 9): "Dia 09/09", (10, 10): "Dia 10/10", (11, 11): "Dia 11/11", (12, 12): "Dia 12/12",
    (3, 8): "Semana da Mulher", (3, 15): "Semana do Consumidor", (4, 21): "Semana do Empreendedor", (5, 1): "Semana do Trabalhador",
    (6, 12): "Semana dos Namorados", (8, 11): "Semana do Estudante", (8, 15): "Semana dos Pais", (9, 15): "Semana do Cliente",
    (10, 15): "Semana dos Professores", (10, 25): "Semana do Dentista", (11, 15): "Semana da República", (11, 26): "Semana da Black Friday",
    (12, 20): "Semana do Natal", (12, 28): "Virada do ano", (5, 8): "Semana das Mães", (7, 20): "Semana dos Amigos",
}
ELEG = [n for n, p in P.items() if p["tipo"] != "consulta" and p["sku"]]
ELEG.sort()


def tema(ini):
    fim = ini + dt.timedelta(days=6)
    d = ini
    achados = []
    while d <= fim:
        t = DATAS.get((d.month, d.day))
        if t:
            achados.append(t)
        d += dt.timedelta(days=1)
    return achados[0] if achados else "Ofertas da semana"


def semanas():
    d = dt.date(2026, 12, 7)  # segunda-feira
    out, i = [], 0
    while d <= dt.date(2027, 12, 31):
        itens = [ELEG[(i * 6 + k) % len(ELEG)] for k in range(6)]
        out.append(dict(inicio=d.isoformat(), fim=(d + dt.timedelta(days=6)).isoformat(), tema=tema(d), itens=itens))
        d += dt.timedelta(days=7); i += 1
    return out


S = semanas()
js = ("(function(){var S=__S__;var h=new Date();var t=h.getFullYear()+'-'+String(h.getMonth()+1).padStart(2,'0')+'-'+String(h.getDate()).padStart(2,'0');"
      "var w=S.filter(function(x){return t>=x.inicio&&t<=x.fim})[0];if(!w)return;var it={};w.itens.forEach(function(n){it[n]=w.tema});"
      "window.WM_PROMO={inicio:w.inicio,fim:w.fim,tema:w.tema,itens:it,lista:w.itens};"
      "document.addEventListener('DOMContentLoaded',function(){var g=document.querySelector('.busca')||document.querySelector('.pgrid');if(!g)return;"
      "var b=document.createElement('div');b.className='promo-banner';var f=w.fim.split('-').reverse().slice(0,2).join('/');"
      "b.innerHTML='<b>'+w.tema+': 10% de desconto</b> em '+w.itens.length+' soluções até '+f+'. Veja as etiquetas amarelas nos cartões.';g.parentNode.insertBefore(b,g)})})();").replace("__S__", json.dumps(S, ensure_ascii=False))
(SITE / "assets" / "promocoes.js").write_text(js, encoding="utf-8")

# loja: tabela semana -> SKUs (variáveis: SKU pai e variações)
sku_de = {n: P[n]["sku"] for n in ELEG}
tab = [dict(i=w["inicio"], f=w["fim"], t=w["tema"], s=[sku_de[n] for n in w["itens"]]) for w in S]
php = """<?php
/* WMundi — desconto semanal de 10% automático (WooCommerce). Colar no Code Snippets (executar em todo lugar) e ativar.
   Gerado por docs/wmundi/catalogo/promocoes.py — mesma tabela do banner do site. Não mexe no preço cadastrado; só calcula na hora. */
function wm_promo_semana() {
  static $w = null; if ($w !== null) return $w;
  $tab = json_decode('__T__', true);
  $hoje = current_time('Y-m-d'); $w = array();
  foreach ($tab as $x) { if ($hoje >= $x['i'] && $hoje <= $x['f']) { $w = $x; break; } }
  return $w;
}
function wm_promo_aplica($preco, $produto) {
  if ($preco === '' || !is_numeric($preco)) return $preco;
  $w = wm_promo_semana(); if (!$w) return $preco;
  $sku = $produto->get_sku();
  if ($produto->is_type('variation')) { $pai = wc_get_product($produto->get_parent_id()); $sku = $pai ? $pai->get_sku() : $sku; }
  return in_array($sku, $w['s'], true) ? round($preco * 0.9, 2) : $preco;
}
add_filter('woocommerce_product_get_price', 'wm_promo_aplica', 20, 2);
add_filter('woocommerce_product_variation_get_price', 'wm_promo_aplica', 20, 2);
add_filter('woocommerce_variation_prices_price', 'wm_promo_aplica', 20, 2);
""".replace("__T__", json.dumps(tab, ensure_ascii=False).replace("'", "\\'"))
(AQUI.parent / "wordpress" / "snippet-wmundi-promocao.php").write_text(php, encoding="utf-8")

md = ["# Calendário de promoções semanais (10%)", "", "Segunda a domingo. 6 soluções por semana, rotação sem repetir dentro da semana.", "", "| Semana | Tema | Soluções |", "|---|---|---|"]
for w in S:
    md.append("| %s a %s | %s | %s |" % (w["inicio"], w["fim"], w["tema"], ", ".join(w["itens"])))
(AQUI.parent / "PROMOCOES-CALENDARIO.md").write_text("\n".join(md) + "\n", encoding="utf-8")
print(len(S), "semanas;", len(ELEG), "soluções elegíveis")
