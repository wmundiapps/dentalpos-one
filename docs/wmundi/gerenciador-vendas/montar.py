import base64, pathlib, sys
a = pathlib.Path(__file__).parent
sys.path.insert(0, str(a.parent / "ofertas"))
from marca import logo_com_r, reg_html
logo = "data:image/png;base64," + base64.b64encode(logo_com_r().read_bytes()).decode()
(a / "dist").mkdir(exist_ok=True)
(a / "dist" / "index.html").write_text(reg_html((a / "src" / "index.html").read_text()).replace("__LOGO__", logo))
print("ok")
