import re, sys
from playwright.sync_api import sync_playwright, expect
import os
URL=os.environ.get("ECOPANTRY_WEB","http://localhost:8080/")
errs=[]
def ctx(b,name):
    c=b.new_context(viewport={"width":420,"height":900}); p=c.new_page()
    p.on("pageerror",lambda e:errs.append(f"{name}: {e}"))
    p.on("console",lambda m: m.type=="error" and errs.append(f"{name} console: {m.text}"))
    p.goto(URL); return p
def register(p,name,email):
    p.get_by_role("button",name="Crear una cuenta nueva").click()
    p.fill("#a-name",name); p.fill("#a-email",email); p.fill("#a-pass","contraseña1")
    p.get_by_role("button",name="Crear cuenta").click()
    expect(p.get_by_role("heading",name=f"Hola, {name}")).to_be_visible()
with sync_playwright() as pw:
    b=pw.chromium.launch()
    ana=ctx(b,"ana"); luis=ctx(b,"luis")
    # auth error
    ana.wait_for_selector("#auth-form"); ana.fill("#a-email","x@x.es"); ana.fill("#a-pass","malamala1"); ana.get_by_role("button",name="Entrar").click()
    expect(ana.locator("#auth-err .msg-error")).to_be_visible(); print("login error:",ana.locator("#auth-err").inner_text())
    register(ana,"Ana","ana@test.es")
    ana.fill("#h-name","Piso Lavapiés"); ana.get_by_role("button",name="Crear hogar").click()
    code=ana.locator("#invite").inner_text(); print("code",code)
    expect(ana.locator(".home-chip")).to_contain_text("Piso Lavapiés · 1")
    register(luis,"Luis","luis@test.es")
    luis.fill("#j-code",code.lower()); luis.get_by_role("button",name="Unirme").click()
    expect(luis.locator(".home-chip")).to_contain_text("Piso Lavapiés · 2")
    # Luis añade huevos (validación primero)
    luis.locator('[data-tab="anadir"]').click(); luis.get_by_role("button",name="Añadir a mano").click()
    luis.get_by_role("button",name="Guardar en la nevera").click()
    expect(luis.locator(".msg-error").first).to_be_visible()
    luis.fill("#f-name","Huevos"); luis.locator("#f-name").dispatch_event("change")
    luis.fill("#f-qty","6")
    luis.locator('input[name="hasDate"][value="no"]').check(force=True)
    luis.get_by_role("button",name="Guardar en la nevera").click()
    expect(luis.locator("#toast-text")).to_contain_text("Añadido: Huevos")
    # Ana: ticket pegado (batch) + ve los huevos de Luis
    ana.locator('[data-tab="anadir"]').click(); ana.get_by_role("button",name="Escanear ticket").click()
    ana.locator("details summary").click(); ana.fill("#tk-text","MERCADONA\nESPINACAS FRESCAS 1,20\nTOMATES RAMA 2,10\nBOLSA 0,15\nTOTAL 3,45")
    ana.get_by_role("button",name="Revisar líneas").click()
    print("ticket lines:",ana.locator(".ticket-line .raw").all_inner_texts())
    ana.get_by_role("button",name="Guardar los marcados").click()
    expect(ana.locator("#toast-text")).to_contain_text("2 alimentos añadidos")
    names=ana.locator(".item-name").all_inner_texts(); print("ana nevera:",names)
    assert any("Huevos" in n for n in names)
    # Ana usa 2 huevos de Luis
    ana.locator(".item", has_text="Huevos").filter(has_text="Luis").first.click()
    ana.get_by_role("button",name="Retirar").click()
    ana.click('[data-step="-1"]'); ana.click('[data-step="-1"]'); ana.click('[data-step="-1"]'); ana.click('[data-step="-1"]')
    ana.get_by_role("button",name="Confirmar").click()
    expect(ana.locator("#toast-text")).to_contain_text("avisado Luis")
    # Ana avisa a Luis
    ana.get_by_role("button",name="Avisar a Luis").click(); ana.get_by_role("button",name="Enviar aviso").click()
    expect(ana.locator("#toast-text")).to_contain_text("Aviso enviado a Luis")
    expect(ana.locator(".thread .delivery")).to_have_text("Enviado")
    # Luis recibe (recarga = otro dispositivo)
    luis.reload(); expect(luis.locator('[data-tab="avisos"]')).to_have_class(re.compile("has-dot"))
    luis.locator('[data-tab="avisos"]').click(); luis.get_by_role("button",name=re.compile("Del hogar")).click()
    print("luis avisos:",luis.locator(".note-item p").all_inner_texts())
    luis.locator(".note-item").filter(has_text="Ana:").get_by_role("button",name="Sin problema").click()
    expect(luis.locator("#toast-text")).to_contain_text("Respuesta enviada")
    # Historial: Luis no puede deshacer lo de Ana; Ana sí
    luis.locator('[data-tab="inicio"]').click(); luis.get_by_role("button",name="Historial").click()
    assert luis.locator("[data-undo-h]").count()==0
    ana.reload(); ana.get_by_role("button",name="Historial").click()
    ana.locator("[data-undo-h]").first.click(); expect(ana.locator("#toast-text")).to_contain_text("devuelto")
    ana.locator('[data-tab="nevera"]').click(); print("tras deshacer:",ana.locator(".item-meta").all_inner_texts())
    # Detalle: respuesta de Luis visible
    ana.locator(".item", has_text="Huevos").filter(has_text="Luis").first.click()
    print("hilo:",ana.locator(".thread").inner_text().replace("\n"," | "))
    # Recetas
    ana.locator('[data-tab="recetas"]').click(); print("recetas:",ana.locator(".recipe h2").all_inner_texts())
    ana.screenshot(path="recetas.png")
    # Salir/revocar
    ana.locator(".home-chip").click(); ana.locator("#revoke").click(); ana.locator("#revoke-yes").click(); expect(ana.get_by_role("button",name="Generar código")).to_be_visible()
    ana.screenshot(path="hogar.png")
    b.close()
print("ERRORES:",errs or "ninguno")
