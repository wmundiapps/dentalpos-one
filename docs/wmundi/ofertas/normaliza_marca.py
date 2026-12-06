"""Normaliza o ® da marca no site novo: um único ® depois de cada 'WMundi' em texto visível.
Uso: python3 normaliza_marca.py   (roda em docs/wmundi/site-novo, arquivos .html e assets/*.js)"""
import pathlib, re

RAIZ = pathlib.Path(__file__).resolve().parent.parent / "site-novo"
SUP = re.compile(r"WMundi(?:\s*<sup[^>]*>®</sup>|®)+")
PLANO = re.compile(r"WMundi®+")
SPLIT = re.compile(r"(<script.*?</script>|<style.*?</style>|<[^>]+>)", re.S)


def colapsa(s):
    s = SUP.sub("WMundi<sup>®</sup>", s)
    s = PLANO.sub("WMundi®", s)
    return s


def adiciona(s):
    p = SPLIT.split(s)
    for i, t in enumerate(p):
        if not t or t.startswith("<"):
            continue
        ant = p[i - 1] if i > 0 else ""
        simples = ant.startswith("<title") or ant.startswith("<option") or ant.startswith("<textarea")

        def troca(m):
            fim = m.end()
            if fim >= len(t) and i + 1 < len(p) and p[i + 1].startswith("<sup"):
                return m.group(0)
            return "WMundi" + ("®" if simples else "<sup>®</sup>")

        p[i] = re.sub(r"WMundi(?![®\w.\-/@])", troca, t)
    return "".join(p)


def so_texto_simples(s):
    """Em <title>, <option>, JSON-LD e atributos não pode haver <sup>: usa o ® simples."""
    def simples(m):
        return m.group(1) + m.group(2).replace('<sup>®</sup>', '®').replace('<sup class="reg">®</sup>', '®') + m.group(3)
    for tag in ("title", "option"):
        s = re.sub(r"(<%s[^>]*>)(.*?)(</%s>)" % (tag, tag), simples, s, flags=re.S)
    s = re.sub(r'(<script type="application/ld\+json">)(.*?)(</script>)', simples, s, flags=re.S)
    s = re.sub(r'(\b(?:content|alt|aria-label|data-nome|data-produto|placeholder)=")([^"]*)(")', simples, s)
    return s


total = 0
for f in list(RAIZ.rglob("*.html")):
    s = f.read_text(encoding="utf-8")
    n = so_texto_simples(adiciona(colapsa(s)))
    if n != s:
        f.write_text(n, encoding="utf-8"); total += 1
for f in RAIZ.glob("assets/*.js"):
    s = f.read_text(encoding="utf-8")
    n = PLANO.sub("WMundi®", SUP.sub("WMundi<sup>®</sup>", s))
    if n != s:
        f.write_text(n, encoding="utf-8"); total += 1
print("arquivos alterados:", total)
