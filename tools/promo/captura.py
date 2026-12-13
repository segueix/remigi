from playwright.sync_api import sync_playwright
import subprocess, time, re, os, json, atexit
from pathlib import Path

server = subprocess.Popen(
    [
        "../../node_modules/.bin/vite",
        "--host",
        "127.0.0.1",
        "--port",
        "5189",
        "--strictPort",
    ],
    cwd="apps/web",
)
atexit.register(server.terminate)
pw = sync_playwright().start()
browser = pw.chromium.launch(
    executable_path=os.getenv("CHROME"), args=["--no-sandbox", "--disable-gpu"]
)
p = browser.new_page(
    viewport=dict(width=390, height=740),
    device_scale_factor=2,
    has_touch=True,
    is_mobile=True,
)
p.on("pageerror", lambda e: print(e))
p.set_default_timeout(25000)
p.clock.install(time="2026-06-15T12:00:00Z")
seen = re.search(
    r"const TOTS = (\[.*?\]);", Path("apps/web/e2e/remicrack.spec.ts").read_text(), re.S
)[1]
p.add_init_script(
    f"localStorage.setItem('remigi:remicrack:vistos',JSON.stringify({seen}));localStorage.setItem('remigi:remicrack:rendiment','complet')"
)
time.sleep(1)
p.goto("http://127.0.0.1:5189/remicrack/")


def level():
    return p.get_by_role("button", name=re.compile("^Juga el nivell "))


def btn(name):
    return p.get_by_role("button", name=name, exact=True)


level().first.wait_for()
import base64, copy

dest = Path("out")
dest.mkdir(exist_ok=True)
cache = dest / "scenes.json"
scenes = (
    json.loads(cache.read_text())
    if cache.exists()
    else p.evaluate(Path("tools/promo/escenes.js").read_text())
)
cache.write_text(json.dumps(scenes))
j = copy.deepcopy(scenes["rack"])
j["save"]["rack"]["opened"] = True
j["save"]["grid"][j["b"]["row"]][j["b"]["col"]]["special"] = "comodi"
scenes["joker"] = j
cdp = p.context.new_cdp_session(p)


def shot(name):
    data = cdp.send(
        "Page.captureScreenshot", dict(format="jpeg", quality=93, optimizeForSpeed=True)
    )["data"]
    (dest / f"{name}.jpg").write_bytes(base64.b64decode(data))


def mid(el):
    b = el.bounding_box()
    return [round(b["x"] + b["width"] / 2), round(b["y"] + b["height"] / 2)]


def cell(pt):
    return p.locator(
        '.remicrack-cel[data-fila="%d"][data-col="%d"]' % (pt["row"], pt["col"])
    )


def film(key):
    s = scenes[key]
    p.goto("http://127.0.0.1:5189/remicrack/manifest.webmanifest")
    p.evaluate(
        """async g=>{const d=await import('/src/remicrack/desat.ts');localStorage.setItem(d.DAYS_KEY,JSON.stringify({start:'2026-06-15',base:Math.max(g.level,5),perDay:5}));d.saveProgress({level:g.level,step:g.level-1,best:0,recent:[],fails:0});d.saveGame(g)}""",
        s["save"],
    )
    p.goto("http://127.0.0.1:5189/remicrack/")
    level().first.dispatch_event("click")
    btn("Continua").dispatch_event("click")
    cell(s["b"]).wait_for()
    p.wait_for_timeout(650)
    a = mid(
        cell(s["a"])
        if "a" in s
        else p.get_by_role("button", name=re.compile("^Fitxa del faristol")).nth(
            s["slot"]
        )
    )
    b = mid(cell(s["b"]))
    print(key, a, b, flush=True)
    (dest / f"{key}.json").write_text(json.dumps([a, b]))
    shot(key + "a")
    p.touchscreen.tap(*a)
    p.wait_for_timeout(300)
    shot(key + "b")
    p.touchscreen.tap(*b)
    start = time.time()
    duration = {
        "win": 10,
        "start": 6,
        "rack": 3.3,
        "joker": 3.3,
        "trio": 3.5,
        "escala": 3,
    }.get(key, 2.4)
    record(key, duration)
    print("elapsed", time.time() - start, flush=True)


def record(key, duration):
    start = time.monotonic()
    times = []
    while time.monotonic() - start < duration:
        shot(key + str(len(times)))
        times.append(round(time.monotonic() - start, 3))
        time.sleep(max(0, len(times) / 24 - times[-1]))
    (dest / f"{key}-times.json").write_text(json.dumps(times))


if not os.getenv("ONLY"):
    p.goto("http://127.0.0.1:5189/remicrack/")
    level().first.wait_for()
    p.add_style_tag(content=".rc-portada-salta{visibility:hidden!important}")
    record("map", 3.2)
    (dest / "map.json").write_text(json.dumps([mid(level().first)]))
    level().first.dispatch_event("click")
    btn("Juga").wait_for()
    record("go", 1.45)
    (dest / "go.json").write_text(json.dumps([mid(btn("Juga"))]))
for key in os.getenv(
    "ONLY", "joker win start rack trio escala gel cadena teranyina"
).split():
    film(key)
browser.close()
server.terminate()
