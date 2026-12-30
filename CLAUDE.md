# Normas del proyecto EcoPantry

Estas normas valen para cualquier cambio en este repositorio, lo haga una persona o un agente.

## Accesibilidad: WCAG 2.2 AA, siempre

La app web tiene que cumplir en todo momento los 55 criterios de nivel A y AA de WCAG 2.2. No es una mejora opcional: un cambio que rompa uno de ellos no se publica.

`ACCESIBILIDAD.md` dice cómo se cumple cada criterio. Antes de tocar `frontend/`, léelo. Si tu cambio afecta a un criterio (una pantalla nueva, un campo, un aviso, un gesto, un color…), actualiza su apartado en el mismo commit. «No aplica» solo vale si la app de verdad no tiene ese tipo de contenido; si añades vídeo, ayuda, atajos de teclado o texto en otro idioma, esos criterios pasan a aplicar.

Reglas prácticas que se han ido aplicando y hay que mantener:

1. Solo controles nativos (`button`, `input`, `select`, `textarea`, `details`). Nada de `div` clicables.
2. Un `h1` por pantalla, `h2` para secciones; listas con `ul`/`li`; cada campo con `label` visible, `required` si es obligatorio y las instrucciones de formato en un texto asociado con `aria-describedby`, nunca solo en el placeholder.
3. Errores en texto junto al campo, con `aria-invalid`, sugerencia de cómo corregirlo y el foco en ese campo.
4. El nombre accesible empieza por el texto visible: no pongas `aria-label` que cambie lo que se ve.
5. El color nunca va solo: estados con icono y texto, la sección actual con fondo y negrita, lo nuevo con la etiqueta «Nuevo».
6. Contraste: texto 4,5:1 (3:1 si es grande) y bordes, iconos con significado y foco 3:1. Para el borde de los campos usa `--field-border`.
7. Objetivos de al menos 24 × 24 px (mejor 44 px de alto). Todo lo que se haga deslizando tiene alternativa con un toque.
8. Nada con límite de tiempo: un aviso con acción (Deshacer) no desaparece solo. Lo que se actualiza solo se puede desactivar.
9. Al repintar no se pierde el foco; al abrir un panel el foco entra y al cerrarlo vuelve al botón que lo abrió.
10. Cada pantalla tiene su título (`pageTitle()` en `app.js`) y los mensajes que no mueven el foco se anuncian con `announce()` o el aviso inferior (`role="status"`).
11. Nada de scroll horizontal a 320 px y sin alturas fijas que corten texto.

## Diseño: web adaptativa

Es una web, no la maqueta de un móvil. En pantallas estrechas ocupa toda la pantalla con la navegación abajo; desde 900 px la navegación pasa a un menú lateral y las listas se muestran en rejilla. No vuelvas a meter marcos de teléfono, barras de estado falsas ni anchos fijos.

## Antes de dar un cambio por bueno

1. Arranca la API y la web (ver README).
2. `python e2e/accesibilidad.py` tiene que terminar sin incumplimientos. Con `ECOPANTRY_SHOTS=capturas` guarda capturas de cada pantalla para revisarlas.
3. `python e2e/test.py` (con la base de datos vacía) tiene que pasar.
4. Revisión a mano: recorrer lo que hayas cambiado solo con teclado y con un lector de pantalla.

## Flujo de trabajo

Git Flow como dice el README: `feature/<nombre>` desde `develop`, `release/x.y.z` para publicar, etiqueta anotada en `main`. No hagas push ni cambies la configuración de Git de nadie sin que te lo pidan.
