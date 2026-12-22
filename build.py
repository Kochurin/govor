"""Собирает site/ в один файл govor.html, который открывается двойным щелчком"""
import base64, pathlib, re
S = pathlib.Path(__file__).parent / "site"; rd = lambda n: (S / n).read_text(encoding="utf-8")
uri = lambda n, m: f"data:{m};base64," + base64.b64encode((S / n).read_bytes()).decode()
def mod(n):
    s = rd(n); names = re.findall(r"^export (?:const|function) (\w+)", s, re.M)
    s = re.sub(r"^import \* as (\w+) from '\./(\w+)\.js';", r"const \1 = __\2;", s, flags=re.M)
    s = re.sub(r"^import (\{.*?\}) from '\./(\w+)\.js';", r"const \1 = __\2;", s, flags=re.M)
    return f"const __{n[:-3]} = (() => {{\n{re.sub(r'^export ', '', s, flags=re.M)}\nreturn {{ {', '.join(names)} }};\n}})();"
js = "\n".join(mod(n) for n in ("data.js", "land.js", "model.js", "app.js"))
h = rd("index.html")
for a, b in (('<link rel="stylesheet" href="style.css">', "<style>" + rd("style.css").replace("fonts/GolosText.ttf", uri("fonts/GolosText.ttf", "font/ttf")) + "</style>"),
             ('href="icon.svg"', f'href="{uri("icon.svg", "image/svg+xml")}"'), ('src="vpn-logo.png"', f'src="{uri("vpn-logo.png", "image/png")}"'),
             ('<script type="module" src="app.js"></script>', f"<script>{js}</script>")):
    assert a in h, a; h = h.replace(a, b)
(S.parent / "govor.html").write_text(h, encoding="utf-8"); print(len(h) // 1024, "КБ")
