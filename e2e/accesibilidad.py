# Prueba automática de accesibilidad (WCAG 2.2 AA) de EcoPantry.
# Recorre todas las pantallas en móvil (320 y 390 px) y en escritorio (1280 px), pasa axe-core con las reglas
# de WCAG 2.0/2.1/2.2 A y AA y comprueba a mano lo que axe no mira: reflow sin scroll horizontal a 320 px,
# espaciado de texto (1.4.12), tamaño mínimo de los objetivos (2.5.8), foco visible (2.4.7) y título por pantalla (2.4.2).
# Uso (con la API y la web arrancadas, ver README):
#   pip install playwright && playwright install chromium
#   python e2e/accesibilidad.py            # falla (código 1) si hay cualquier incumplimiento
#   ECOPANTRY_SHOTS=capturas python e2e/accesibilidad.py   # además guarda capturas de cada pantalla
# axe-core se descarga de jsDelivr la primera vez; con AXE_JS=/ruta/axe.min.js se usa una copia local.
import json, os, sys, time, urllib.request, datetime
from playwright.sync_api import sync_playwright

WEB = os.environ.get("ECOPANTRY_WEB", "http://localhost:8080/")
API = os.environ.get("ECOPANTRY_API_URL", "http://localhost:3000").rstrip("/") + "/api"
SHOTS = os.environ.get("ECOPANTRY_SHOTS")
AXE_URL = "https://cdn.jsdelivr.net/npm/axe-core@4.10.2/axe.min.js"
TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]

def axe_source():
    p = os.environ.get("AXE_JS")
    if p: return open(p, encoding="utf-8").read()
    return urllib.request.urlopen(AXE_URL).read().decode()

def call(path, method="GET", body=None, tok=None):
    r = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None,
        headers={"content-type": "application/json", **({"authorization": "Bearer " + tok} if tok else {})})
    return json.load(urllib.request.urlopen(r))

def datos():
    """Crea dos cuentas nuevas con un hogar y alimentos variados (todos los estados de caducidad)."""
    s = str(int(time.time() * 1000))
    d = lambda n: (datetime.date.today() + datetime.timedelta(days=n)).isoformat()
    a = call("/auth/register", "POST", {"name": "Ana", "email": f"a11y-ana-{s}@test.es", "password": "prueba1234"})["token"]
    b = call("/auth/register", "POST", {"name": "Luis", "email": f"a11y-luis-{s}@test.es", "password": "prueba1234"})["token"]
    h = call("/households", "POST", {"name": "Piso de prueba"}, a)
    code = h.get("invite_code") or call("/me", tok=a)["household"]["invite_code"]
    call("/households/join", "POST", {"code": code}, b)
    add = lambda t, n, q, u, days, dt, c=False: call("/items", "POST", {"name": n, "qty": q, "unit": u, "date": d(days), "dtype": dt, "common": c}, t)
    add(a, "Espinacas", 150, "g", 0, "estimada"); eggs = add(b, "Huevos", 6, "ud", 1, "caducidad")
    add(a, "Tomates", 4, "ud", 4, "estimada"); add(a, "Leche semidesnatada", 1, "l", 9, "caducidad", True)
    add(b, "Galletas", 1, "paquete", -3, "preferente"); add(b, "Yogur natural", 2, "ud", -1, "caducidad")
    call(f"/items/{eggs['id']}/notify", "POST", {"text": "Voy a usar 2 de tus huevos."}, a)
    call(f"/items/{eggs['id']}/retire", "POST", {"action": "consumido", "qty": 1}, a)
    return a, eggs["id"]

problems = []
def fail(where, msg): problems.append(f"[{where}] {msg}")

CHECKS_JS = r"""
() => {
  const out = [];
  const vis = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[hidden],[aria-hidden="true"],[inert]'); };
  // 1.4.10: sin scroll horizontal
  if (document.documentElement.scrollWidth > innerWidth + 1) {
    const w = [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.row-actions')).slice(-1)[0];
    out.push(`1.4.10 scroll horizontal: ${document.documentElement.scrollWidth}px > ${innerWidth}px` + (w ? ` (se sale: ${w.outerHTML.slice(0, 80)})` : ''));
  }
  // 2.5.8: objetivos de al menos 24x24 (o con espacio: aquí exigimos 24 en ambos lados, más estricto)
  for (const el of document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [tabindex="0"]')) {
    if (!vis(el)) continue;
    if (el.matches('.seg input, .file-btn input')) continue;              // el objetivo real es la etiqueta que lo envuelve
    const r = el.getBoundingClientRect();
    if (el.matches('p a, li a') ) continue;                               // enlaces dentro de texto: excepción "en línea"
    if (r.width < 24 || r.height < 24) out.push(`2.5.8 objetivo pequeño ${Math.round(r.width)}x${Math.round(r.height)}: ${el.outerHTML.slice(0, 90)}`);
  }
  // 2.4.2: título
  if (!document.title || document.title.trim().length < 3) out.push('2.4.2 sin título');
  // 1.3.1: un solo h1 visible
  const h1 = [...document.querySelectorAll('h1')].filter(vis); if (h1.length !== 1) out.push(`1.3.1 hay ${h1.length} h1 visibles`);
  return out;
}
"""
SPACING_CSS = "* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p { margin-bottom: 2em !important; }"

def check(page, where, axe):
    page.wait_for_timeout(250)
    page.evaluate(axe)
    res = page.evaluate("async (tags) => (await axe.run(document, {runOnly: {type: 'tag', values: tags}, resultTypes: ['violations']})).violations.map(v => ({id: v.id, help: v.help, nodes: v.nodes.slice(0,3).map(n => n.target.join(' ') + ' → ' + (n.failureSummary||'').split('\\n').slice(1,2).join(''))}))", TAGS)
    for v in res: fail(where, f"axe {v['id']}: {v['help']} · " + " | ".join(v["nodes"]))
    for m in page.evaluate(CHECKS_JS): fail(where, m)
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True); page.screenshot(path=os.path.join(SHOTS, where.replace(" ", "_").replace("/", "-") + ".png"), full_page=True)

def focus_visible(page, where):
    """2.4.7 y 2.4.11: al tabular, el elemento enfocado tiene contorno visible y no queda tapado."""
    page.keyboard.press("Tab")
    for _ in range(6):
        info = page.evaluate("""() => { const e = document.activeElement; if (!e || e === document.body) return null;
          const s = getComputedStyle(e), r = e.getBoundingClientRect();
          const top = document.elementFromPoint(Math.min(innerWidth-1, Math.max(0, r.left + r.width/2)), Math.min(innerHeight-1, Math.max(0, r.top + Math.min(r.height/2, 10))));
          const covered = r.bottom > 0 && r.top < innerHeight && top && !(e === top || e.contains(top) || top.contains(e) || e.closest('label')?.contains(top));
          const ring = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) || s.boxShadow !== 'none' || !!e.closest(':focus-within')?.matches('.search,.stepper');
          return {tag: e.outerHTML.slice(0, 80), ring, covered}; }""")
        if info:
            if not info["ring"]: fail(where, f"2.4.7 foco sin indicador: {info['tag']}")
            if info["covered"]: fail(where, f"2.4.11 foco tapado: {info['tag']}")
        page.keyboard.press("Tab")

def recorrido(page, label, axe, item_id):
    tab = lambda t: page.locator(f'[data-tab="{t}"]:visible').first.click()
    page.goto(WEB); page.wait_for_selector("h1.title", timeout=60000); page.wait_for_selector(".summary"); page.wait_for_selector("#splash", state="detached")
    check(page, f"{label} inicio", axe); focus_visible(page, f"{label} inicio")
    tab("nevera"); check(page, f"{label} nevera", axe)
    page.locator(f'[data-open="{item_id}"]').first.click(); check(page, f"{label} detalle", axe)
    page.locator("#open-retire").click(); check(page, f"{label} detalle-retirar", axe)
    tab("anadir"); check(page, f"{label} anadir", axe)
    page.get_by_role("button", name="Añadir a mano").click()
    page.get_by_role("button", name="Guardar en la nevera").click(); check(page, f"{label} manual-errores", axe)
    page.locator('label:has(input[name="hasDate"][value="si"])').click(); check(page, f"{label} manual-fecha", axe)
    tab("anadir"); page.get_by_role("button", name="Escanear código").click(); check(page, f"{label} codigo", axe)
    tab("anadir"); page.get_by_role("button", name="Escanear ticket").click()
    page.locator("details summary").click(); page.fill("#tk-text", "ESPINACAS 1,20\nCOSA RARA 2,00"); page.get_by_role("button", name="Revisar líneas").click()
    check(page, f"{label} ticket", axe)
    tab("avisos"); check(page, f"{label} avisos", axe)
    page.locator('[data-av="hogar"]').click(); check(page, f"{label} avisos-hogar", axe)
    tab("recetas"); check(page, f"{label} recetas", axe)
    page.locator(".home-chip:visible").first.click(); check(page, f"{label} hogar", axe)
    tab("inicio"); page.locator('[data-goto="historial"]').click(); check(page, f"{label} historial", axe)
    # 1.4.12: con espaciado de texto ampliado no se corta nada ni aparece scroll horizontal
    tab("nevera"); page.add_style_tag(content=SPACING_CSS); page.wait_for_timeout(200)
    clipped = page.evaluate("""() => [...document.querySelectorAll('.item-name,.btn,.chip,.tab,.status,h1,h2')].filter(e => e.getClientRects().length && e.scrollHeight > e.clientHeight + 2 && getComputedStyle(e).overflowY === 'hidden' && getComputedStyle(e).textOverflow !== 'ellipsis').map(e => e.outerHTML.slice(0,70))""")
    for c in clipped: fail(f"{label} espaciado", f"1.4.12 texto cortado: {c}")
    if page.evaluate("document.documentElement.scrollWidth > innerWidth + 1"): fail(f"{label} espaciado", "1.4.12 scroll horizontal con espaciado ampliado")

def login_screen(page, label, axe):
    page.goto(WEB); page.wait_for_selector("#auth-form", timeout=60000); page.wait_for_selector("#splash", state="detached"); check(page, f"{label} login", axe)
    page.get_by_role("button", name="Crear una cuenta nueva").click(); check(page, f"{label} registro", axe)

with sync_playwright() as pw:
    axe = axe_source()
    token, item_id = datos()
    b = pw.chromium.launch()
    for label, vp in [("320", {"width": 320, "height": 640}), ("390", {"width": 390, "height": 844}), ("1280", {"width": 1280, "height": 800})]:
        c = b.new_context(viewport=vp)
        p = c.new_page(); p.on("pageerror", lambda e: fail("js", str(e)))
        login_screen(p, label, axe)
        p.evaluate("t => localStorage.setItem('ecopantry-token', t)", token)
        recorrido(p, label, axe, item_id)
        c.close()
    # 1.3.4: en horizontal también funciona
    c = b.new_context(viewport={"width": 844, "height": 390}); p = c.new_page()
    p.goto(WEB); p.evaluate("t => localStorage.setItem('ecopantry-token', t)", token); p.reload(); p.wait_for_selector(".summary", timeout=60000)
    check(p, "horizontal inicio", axe); c.close()
    # 1.4.4: zoom del navegador al 200 % sobre 1280 px equivale a una ventana de 640 px con el doble de densidad
    c = b.new_context(viewport={"width": 640, "height": 400}, device_scale_factor=2); p = c.new_page()
    p.goto(WEB); p.evaluate("t => localStorage.setItem('ecopantry-token', t)", token); p.reload(); p.wait_for_selector(".summary", timeout=60000)
    check(p, "zoom200 inicio", axe); c.close()
    b.close()

if problems:
    print(f"{len(problems)} incumplimientos de accesibilidad:")
    for x in problems: print(" -", x)
    sys.exit(1)
print("Accesibilidad: sin incumplimientos detectados en 320, 390 y 1280 px, horizontal y zoom al 200 %.")
print("Recuerda: lo automático no basta. Revisa también a mano con teclado y lector de pantalla (ver ACCESIBILIDAD.md).")
