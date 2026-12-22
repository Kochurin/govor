"""Живая проверка страницы: три человека, телефон и компьютер. python tests/look.py"""
import functools, http.server, pathlib, threading
from playwright.sync_api import sync_playwright
B = pathlib.Path(__file__).resolve().parent.parent; O = B / "tests" / "out"; O.mkdir(exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(B / "site"))); threading.Thread(target=srv.serve_forever, daemon=True).start()
WORDS = {"nsk": ["мультифора", "вехотка или вихотка", "виктория", "толчёнка", "верхонки", "догоняшки"], "spb": ["шаверма", "поребрик", "парадная", "бадлон", "греча", "пышка", "булка", "пятнашки"], "plain": []}
PLAIN = ["файлик", "догонялки", "шаурма", "бордюр", "подъезд", "мочалка", "вешалка", "водолазка", "гречка", "баклажаны", "полторашка", "клубника", "пюре", "обед или перекус", "рабочие перчатки", "пончик", "батон", "свёкла", "манты", "закоулки", "поднос", "бутерброд", "не знаю такое", "не встречал"]
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    for who, size in (("nsk", (375, 812)), ("spb", (1280, 900)), ("plain", (375, 812))):
        pg = b.new_page(viewport={"width": size[0], "height": size[1]}, device_scale_factor=2 if size[0] < 500 else 1); err = []
        pg.on("pageerror", lambda e: err.append(str(e))); pg.on("console", lambda m: err.append(m.text) if m.type == "error" else None)
        pg.goto(f"http://127.0.0.1:{srv.server_port}/"); pg.wait_for_timeout(500)
        if who == "nsk": pg.screenshot(path=O / "start.png")
        pg.click("text=Начать")
        for k in range(15):
            t = pg.locator(".opts").first.locator("button").all_inner_texts(); w = next((x for x in WORDS[who] + PLAIN if x in t), t[0])
            if k == 4: pg.wait_for_timeout(750); pg.screenshot(path=O / f"{who}-q.png")
            pg.get_by_role("button", name=w, exact=True).click()
        pg.wait_for_timeout(800); pg.screenshot(path=O / f"{who}-res.png", full_page=True)
        print(who, "|", pg.inner_text("h1"), "|", pg.locator("#card p").first.inner_text(), "|", (pg.locator(".clues").text_content() or "").replace("\n", " "), "| ширина лишняя", pg.evaluate("document.documentElement.scrollWidth-innerWidth"), "| ошибки", err)
        if who == "nsk":
            with pg.expect_download() as d: pg.click("text=Поделиться картой")
            d.value.save_as(O / "card.png"); pg.select_option("select", "OMS"); pg.click("text=Сохранить"); print("  проверка промаха:", pg.locator(".ask h2").inner_text())
    b.close()
