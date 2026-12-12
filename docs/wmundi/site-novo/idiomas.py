"""Gera as páginas condensadas /en/, /fr/, /it/, /es/ (conteúdo comercial, preços na moeda local com o mesmo número).
Rodar dentro de docs/wmundi/site-novo:  python3 idiomas.py"""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "catalogo"))
from catalogo import P

AQUI = pathlib.Path(__file__).resolve().parent
L = {
 "en": dict(lang="en-US", cur="US$", nome="English (US)", t="WMundi® — Digital solutions, ERPs and AI agents", h1="Digital solutions built, tested and validated",
   sub="Dozens of ready-to-use systems, custom ERPs and AI agents for clinics, stores, restaurants, schools and more. Built in Maringá, Brazil.",
   cta="See a free simulated demo", prod="Solutions", prodsub="Monthly prices below; the same number applies in your local currency (USD in the US).",
   month="/month", from_="from", custom="Custom project · quote without commitment", setup="no setup fee", partner="Become a partner",
   partp="Resell WMundi® solutions under your own brand (white label). 50/50 revenue share. You are solely responsible for your end clients; no use of the WMundi brand abroad. Entry fee: US$ 5,000.",
   contact="Talk to us", about="About", aboutp="WMundi® is the trade name of Tecno Implante Indústria e Comércio de Materiais Médicos e Odontológicos Ltda. (CNPJ 11.223.140/0001-45), Maringá, Paraná, Brazil.",
   demo="All demos use fictitious data. Nothing is real, sent or saved.", back="Português", legal="Prices exclude local taxes. Final terms are in the proposal and contract."),
 "fr": dict(lang="fr", cur="€", nome="Français", t="WMundi® — Solutions numériques, ERP et agents IA", h1="Des solutions numériques conçues, testées et validées",
   sub="Des dizaines de systèmes prêts à l'emploi, des ERP sur mesure et des agents d'IA pour cliniques, commerces, restaurants, écoles et plus. Conçus à Maringá, au Brésil.",
   cta="Voir une démo simulée gratuite", prod="Solutions", prodsub="Prix mensuels ci-dessous ; le même chiffre s'applique dans votre devise locale (euro en Europe).",
   month="/mois", from_="à partir de", custom="Projet sur mesure · devis sans engagement", setup="sans frais de mise en place", partner="Devenir partenaire",
   partp="Revendez les solutions WMundi® sous votre propre marque (marque blanche). Partage 50/50. Vous êtes seul responsable de vos clients finaux ; aucune utilisation de la marque WMundi à l'étranger. Droit d'entrée : 5 000 €.",
   contact="Parlez-nous", about="À propos", aboutp="WMundi® est la marque commerciale de Tecno Implante Indústria e Comércio de Materiais Médicos e Odontológicos Ltda. (CNPJ 11.223.140/0001-45), Maringá, Paraná, Brésil.",
   demo="Toutes les démos utilisent des données fictives. Rien n'est réel, envoyé ou enregistré.", back="Português", legal="Prix hors taxes locales. Les conditions finales figurent dans la proposition et le contrat."),
 "it": dict(lang="it", cur="€", nome="Italiano", t="WMundi® — Soluzioni digitali, ERP e agenti IA", h1="Soluzioni digitali create, testate e validate",
   sub="Decine di sistemi pronti all'uso, ERP su misura e agenti IA per cliniche, negozi, ristoranti, scuole e altro. Sviluppati a Maringá, in Brasile.",
   cta="Guarda una demo simulata gratuita", prod="Soluzioni", prodsub="Prezzi mensili qui sotto; lo stesso numero vale nella tua valuta locale (euro in Europa).",
   month="/mese", from_="da", custom="Progetto su misura · preventivo senza impegno", setup="senza costi di attivazione", partner="Diventa partner",
   partp="Rivendi le soluzioni WMundi® con il tuo marchio (white label). Ripartizione 50/50. Sei l'unico responsabile verso i tuoi clienti finali; nessun uso del marchio WMundi all'estero. Quota di ingresso: 5.000 €.",
   contact="Parla con noi", about="Chi siamo", aboutp="WMundi® è il marchio commerciale di Tecno Implante Indústria e Comércio de Materiais Médicos e Odontológicos Ltda. (CNPJ 11.223.140/0001-45), Maringá, Paraná, Brasile.",
   demo="Tutte le demo usano dati fittizi. Nulla è reale, inviato o salvato.", back="Português", legal="Prezzi al netto delle imposte locali. Le condizioni finali sono nella proposta e nel contratto."),
 "es": dict(lang="es", cur="US$", nome="Español", t="WMundi® — Soluciones digitales, ERP y agentes de IA", h1="Soluciones digitales creadas, probadas y validadas",
   sub="Decenas de sistemas listos para usar, ERP a medida y agentes de IA para clínicas, comercios, restaurantes, escuelas y más. Desarrollados en Maringá, Brasil.",
   cta="Ver una demostración simulada gratis", prod="Soluciones", prodsub="Precios mensuales abajo; el mismo número se aplica en su moneda local (dólar en Sudamérica).",
   month="/mes", from_="desde", custom="Proyecto a medida · presupuesto sin compromiso", setup="sin costo de implantación", partner="Sea socio",
   partp="Revenda las soluciones WMundi® con su propia marca (marca blanca). Reparto 50/50. Usted es el único responsable ante sus clientes finales; sin uso de la marca WMundi en el exterior. Cuota de entrada: US$ 5.000.",
   contact="Hable con nosotros", about="Quiénes somos", aboutp="WMundi® es la marca comercial de Tecno Implante Indústria e Comércio de Materiais Médicos e Odontológicos Ltda. (CNPJ 11.223.140/0001-45), Maringá, Paraná, Brasil.",
   demo="Todas las demostraciones usan datos ficticios. Nada es real, enviado ni guardado.", back="Português", legal="Precios sin impuestos locales. Las condiciones finales constan en la propuesta y el contrato."),
}
NOMES = {"en": {}, "fr": {}, "it": {}, "es": {}}


def linhas(d):
    out = []
    for n, p in sorted(P.items()):
        if p["tipo"] == "consulta":
            txt = d["custom"]
        elif p["tipo"] == "planos":
            txt = "%s %s %s%s" % (d["from_"], d["cur"], min(x[1] for x in p["planos"]), d["month"])
        else:
            txt = "%s %s%s · %s" % (d["cur"], p["mensal"], d["month"], d["setup"]) if p["impl"] == 0 else "%s %s%s" % (d["cur"], p["mensal"], d["month"])
        out.append("<li><b>%s</b> — %s</li>" % (n, txt))
    return "\n".join(out)


for k, d in L.items():
    outras = " · ".join('<a href="/%s/" hreflang="%s">%s</a>' % (c, c, v["nome"]) for c, v in L.items() if c != k)
    html = f"""<!doctype html>
<html lang="{d['lang']}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{d['t']}</title><meta name="description" content="{d['sub']}">
<link rel="alternate" hreflang="pt-BR" href="https://wmundi.com/"><link rel="canonical" href="https://wmundi.com/{k}/">
<style>:root{{--ink:#0b1b3f;--blue:#2f5bff}}body{{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0e1a38;line-height:1.55}}
header,section,footer{{padding:28px clamp(16px,6vw,72px)}}header{{background:var(--ink);color:#fff}}header a{{color:#ffd166}}h1{{font-size:clamp(1.8rem,5vw,3rem);margin:.4em 0}}
.btn{{display:inline-block;background:var(--blue);color:#fff;text-decoration:none;padding:12px 20px;border-radius:12px;font-weight:700}}ul{{columns:2 320px;padding-left:18px}}li{{margin:0 0 6px}}
.box{{background:#f5f7fc;border-radius:16px;padding:18px}}footer{{background:#0b1b3f;color:#c3cdee;font-size:.9rem}}small{{color:#667}}</style><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&display=swap"><link rel="stylesheet" href="/assets/futuro.css"></head>
<body><header><div>{outras} · <a href="/">{d['back']}</a></div><h1>{d['h1']}</h1><p>{d['sub']}</p><a class="btn" href="/#portfolio-lista">{d['cta']}</a></header>
<section><h2>{d['prod']}</h2><p>{d['prodsub']}</p><ul>{linhas(d)}</ul><p><small>{d['demo']} {d['legal']}</small></p></section>
<section><div class="box"><h2>{d['partner']}</h2><p>{d['partp']}</p><a class="btn" href="/parceiros/">{d['partner']}</a></div></section>
<section><h2>{d['contact']}</h2><p><a class="btn" href="#atendimento" data-atendimento="1">{d['contact']}</a> <a href="mailto:info@wmundi.com">info@wmundi.com</a> · +55 44 99946-6451</p></section>
<footer><b>{d['about']}</b><br>{d['aboutp']}<br>Av. XV de Novembro, 255, Sobreloja · Maringá-PR</footer>
<script src="/assets/catalogo.js" defer></script><script src="/assets/atendimento.js" defer></script><script src="/assets/futuro.js" defer></script></body></html>"""
    (AQUI / k).mkdir(exist_ok=True)
    (AQUI / k / "index.html").write_text(html, encoding="utf-8")
    print(k, len(html))
