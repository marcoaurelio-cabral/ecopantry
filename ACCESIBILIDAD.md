# Accesibilidad de EcoPantry: WCAG 2.2 nivel AA

EcoPantry tiene que cumplir **siempre** el nivel AA de WCAG 2.2, es decir, los 55 criterios de nivel A y AA. Esta lista dice cómo se cumple cada uno en la app web. Cualquier cambio en `frontend/` tiene que mantenerla verdadera: si un cambio afecta a un criterio, se actualiza aquí en el mismo commit.

Estado: revisión de la versión 1.1.0 (30/12/2026). Referencia: https://www.w3.org/TR/WCAG22/ y las páginas «Understanding» de cada criterio.

## Cómo se comprueba

La prueba automática `e2e/accesibilidad.py` recorre todas las pantallas a 320, 390 y 1280 px, en horizontal y con zoom al 200 %. Pasa axe-core con las reglas de WCAG 2.0, 2.1 y 2.2 A y AA y además comprueba el reflow sin scroll horizontal, el espaciado de texto, el tamaño de los objetivos, el foco visible y no tapado, un único `h1` por pantalla y el título de cada pantalla. Tiene que terminar sin incumplimientos antes de publicar.

Lo automático detecta solo una parte. Antes de cada versión hay que hacer también la revisión a mano: recorrer la app solo con teclado (Tab, Mayús+Tab, Enter, Espacio, flechas y Esc) y con un lector de pantalla (NVDA en Windows, VoiceOver en Mac o iPhone, TalkBack en Android).

## Principio 1. Perceptible

**1.1.1 Contenido no textual (A).** Cumple. Los emojis de los alimentos, los iconos y el logotipo son decorativos y están ocultos con `aria-hidden` o `alt=""`, porque el nombre del alimento o de la sección siempre está escrito al lado. Los botones de solo símbolo tienen nombre accesible: «−» y «+» se llaman «Quitar uno» y «Añadir uno», y la × del aviso se llama «Cerrar el aviso». Los iconos de estado de caducidad van siempre con su texto. No hay gráficos ni CAPTCHA.

**1.2.1 Solo audio y solo vídeo, grabado (A).** No aplica: la app no tiene audio ni vídeo grabado. El visor de la cámara al escanear un código es imagen en directo de la propia cámara, no contenido multimedia.

**1.2.2 Subtítulos, grabado (A).** No aplica: no hay vídeos con sonido.

**1.2.3 Audiodescripción o alternativa multimedia, grabado (A).** No aplica: no hay vídeos grabados.

**1.2.4 Subtítulos, en directo (AA).** No aplica: no hay emisiones en directo con audio.

**1.2.5 Audiodescripción, grabado (AA).** No aplica: no hay vídeos grabados.

**1.3.1 Información y relaciones (A).** Cumple. Hay un único `h1` por pantalla y `h2` para las secciones, también en los paneles de retirar y avisar. Las listas de alimentos, avisos, recetas, ingredientes, historial, miembros y líneas del ticket son `ul` y `li`. Los datos del alimento son una lista de definición (`dl`). Cada campo tiene su `label`. Los grupos de opciones van en `fieldset` con `legend`. Hay regiones `header`, `nav` y `main`. Los campos obligatorios llevan `required` y cada formulario avisa de que todos los campos son obligatorios.

**1.3.2 Secuencia significativa (A).** Cumple. El orden del código es el de lectura: cabecera, navegación y contenido. En escritorio la rejilla de Inicio pone el resumen antes que la lista, igual que en el código. El CSS no reordena nada.

**1.3.3 Características sensoriales (A).** Cumple. Ninguna instrucción depende de la forma, el color o la posición: se nombra el botón («Guardar en la nevera», «Retirar»).

**1.3.4 Orientación (AA).** Cumple. No se bloquea la orientación y la prueba automática revisa la app en horizontal (844 × 390).

**1.3.5 Identificar el propósito de las entradas (AA).** Cumple. Los campos con datos del usuario declaran `autocomplete`: `name`, `email`, `current-password` y `new-password`. El resto (alimento, cantidad, código del hogar) no son datos personales.

**1.4.1 Uso del color (A).** Cumple. Cada estado de caducidad lleva icono y texto («Caducado», «Hoy», «Revisar»…). La pestaña actual se marca también con fondo en el icono y texto en negrita, no solo en verde. Los avisos sin leer y el alimento recién añadido llevan la etiqueta «Nuevo». Los errores van con icono y texto. Los enlaces van subrayados.

**1.4.2 Control del audio (A).** No aplica: la app no reproduce sonido.

**1.4.3 Contraste mínimo (AA).** Cumple. Texto normal con 4,5:1 o más y texto grande con 3:1 o más, comprobado por axe en todas las pantallas. Por ejemplo, el texto secundario `#56635A` sobre blanco roto tiene 6,2:1 y el texto blanco sobre el verde `#3E5D45`, 7,2:1.

**1.4.4 Cambio de tamaño del texto (AA).** Cumple. Con el zoom del navegador al 200 % no se pierde nada (la prueba lo simula con una ventana de 640 px a doble densidad). No hay alturas fijas que corten texto.

**1.4.5 Imágenes de texto (AA).** Cumple. Todo el texto es texto real; la única imagen con letras es el logotipo, que es excepción.

**1.4.10 Reajuste del contenido (AA).** Cumple. A 320 px de ancho todo cabe en una columna sin scroll horizontal: la cantidad y la unidad se apilan, las opciones pasan a una por fila y la etiqueta de estado baja debajo del nombre. Lo comprueba la prueba automática en todas las pantallas.

**1.4.11 Contraste de componentes no textuales (AA).** Cumple. El borde de los campos, buscadores, selectores de cantidad y opciones es `#857A64`, con 4,2:1 sobre el fondo del campo y 3,8:1 sobre el de la página. El indicador de foco es un contorno de 3 px `#344A69`. La opción elegida lleva borde verde de 2 px y círculo relleno.

**1.4.12 Espaciado del texto (AA).** Cumple. Con interlineado 1,5, párrafos a 2 em, letras a 0,12 em y palabras a 0,16 em no se corta ningún texto ni aparece scroll horizontal (lo comprueba la prueba automática).

**1.4.13 Contenido con hover o foco (AA).** Cumple. No hay tooltips ni menús que aparezcan al pasar el ratón o al enfocar. Se quitó el único `title` que había (el del Deshacer desactivado) y ahora el motivo está escrito: «Solo Luis puede deshacerlo».

## Principio 2. Operable

**2.1.1 Teclado (A).** Cumple. Todo son elementos nativos (`button`, `input`, `select`, `textarea`, `details`). Deslizar una fila es solo un atajo táctil: lo mismo se hace pulsando la fila y luego «Retirar».

**2.1.2 Sin trampas para el foco (A).** Cumple. No hay ventanas modales. Los paneles de retirar, avisar, revocar y salir del hogar están en la página y se cierran con «Cancelar», que devuelve el foco al botón que los abrió.

**2.1.4 Atajos de un solo carácter (A).** No aplica: no hay atajos de teclado de una tecla. Esc solo cierra el aviso inferior.

**2.2.1 Tiempo ajustable (A).** Cumple. El aviso inferior con «Deshacer» ya no desaparece a los 6 segundos: se queda hasta que se cierra con su botón o con Esc, o hasta que llega otro aviso. Los avisos sin acción se ocultan solos, pero solo informan. La sesión dura 30 días y no hay redirecciones temporizadas.

**2.2.2 Poner en pausa, detener, ocultar (A).** Cumple. La nevera se actualiza sola cada 15 segundos para ver los cambios de los demás, y en Hogar hay una casilla «Actualizar la nevera automáticamente» para desactivarlo. Al actualizar no se pierde el foco. La animación de entrada dura 1,3 s. El indicador de carga solo aparece mientras se espera al servidor y no se puede usar la app; es la excepción de carga del criterio, y con «reducir movimiento» se ralentiza.

**2.3.1 Umbral de tres destellos (A).** Cumple. Nada destella.

**2.4.1 Evitar bloques (A).** Cumple. El primer Tab muestra «Saltar al contenido», y además hay regiones `header`, `nav` y `main` y encabezados.

**2.4.2 Titulado de páginas (A).** Cumple. El título cambia con cada pantalla: «La nevera · EcoPantry», «Huevos · EcoPantry», «Añadir a mano · EcoPantry», etc.

**2.4.3 Orden del foco (A).** Cumple. Al cambiar de sección el foco va al contenido. Al repintar (filtrar, elegir opción, actualización automática) el foco vuelve al mismo control. Al abrir un panel el foco entra en él y al cancelarlo vuelve al botón que lo abrió. Al enviar un formulario con errores el foco va al primer campo con error. No hay `tabindex` positivos.

**2.4.4 Propósito de los enlaces (A).** Cumple. Cada botón dice qué hace: «Ver toda la nevera», «Todas las recetas», «Avisar a Luis», «Seguir con el borrador», «Revocar código».

**2.4.5 Múltiples vías (AA).** Cumple. Se llega a cada sección por la navegación, desde Inicio (resumen, lo urgente, recetas e historial) y, para los alimentos, también con el buscador de la nevera y desde Avisos y Recetas.

**2.4.6 Encabezados y etiquetas (AA).** Cumple. Encabezados y etiquetas describen el contenido: «¿Qué alimento es?», «Fecha del envase», «Quién vive aquí», «Invitar a alguien».

**2.4.7 Foco visible (AA).** Cumple. Contorno de 3 px en todos los controles; en el buscador y el selector de cantidad, alrededor del grupo. La prueba automática lo revisa tabulando.

**2.4.11 Foco no oculto (AA).** Cumple. La cabecera fija y la barra inferior se compensan con `scroll-padding`, y el aviso inferior suma su altura mientras está visible, así que el elemento con foco nunca queda tapado.

**2.5.1 Gestos del puntero (A).** Cumple. El único gesto de trayectoria (deslizar la fila) tiene alternativa con un toque: abrir el alimento y pulsar «Retirar».

**2.5.2 Cancelación del puntero (A).** Cumple. Las acciones se ejecutan al soltar (evento `click`). Deslizar solo muestra los botones, no ejecuta nada.

**2.5.3 Etiqueta en el nombre (A).** Cumple. Los nombres accesibles empiezan por el texto visible. Las filas de alimentos ya no tienen un `aria-label` distinto de lo que se ve: el nombre es el propio texto, y el estado largo se añade al final para el lector de pantalla. Lo mismo en el botón del hogar y en la pestaña de avisos.

**2.5.4 Activación mediante movimiento (A).** No aplica: nada se activa moviendo o agitando el dispositivo.

**2.5.7 Movimientos de arrastre (AA).** Cumple. Deslizar la fila tiene la alternativa de un toque descrita en 2.5.1. Con ratón no se arrastra nada.

**2.5.8 Tamaño del objetivo (AA).** Cumple. Todos los controles miden al menos 24 × 24 px; casi todos, 44 px o más de alto. Las casillas pasaron de 20 a 24 px. Lo comprueba la prueba automática.

## Principio 3. Comprensible

**3.1.1 Idioma de la página (A).** Cumple. `<html lang="es">`.

**3.1.2 Idioma de las partes (AA).** No aplica: todo el texto de la interfaz está en español. Si algún día se muestra texto en otro idioma (por ejemplo, nombres de productos de Open Food Facts en inglés), hay que marcarlo con `lang`.

**3.2.1 Al recibir el foco (A).** Cumple. Enfocar nunca cambia de pantalla ni envía nada.

**3.2.2 Al recibir entradas (A).** Cumple. Elegir una opción o escribir solo muestra u oculta campos del mismo formulario y actualiza la lista filtrada; nunca cambia de pantalla ni envía datos sin pulsar un botón.

**3.2.3 Navegación coherente (AA).** Cumple. La navegación es la misma y en el mismo orden en todas las pantallas: abajo en el móvil y en el lateral en escritorio.

**3.2.4 Identificación coherente (AA).** Cumple. La misma función se llama igual en toda la app: «Deshacer», «Cancelar», «Retirar», «Avisar a…», la flecha de volver.

**3.2.6 Ayuda coherente (A).** No aplica: la app no tiene mecanismos de ayuda (contacto, chat ni preguntas frecuentes). Si se añaden, tienen que ir en el mismo sitio en todas las pantallas.

**3.3.1 Identificación de errores (A).** Cumple. Cada error aparece en texto junto al campo que falla, con `aria-invalid` y `aria-describedby`, y el foco va a ese campo. Esto vale para el formulario de alimento, el de entrar, el código de invitación, el nombre del hogar, la cantidad al retirar y el mensaje de aviso.

**3.3.2 Etiquetas o instrucciones (A).** Cumple. Todos los campos tienen etiqueta visible. Las instrucciones están escritas antes de rellenar, no en el placeholder: «Mínimo 8 caracteres», «Entre 8 y 14 cifras», «Entre 1 y 5», «Máximo 280 caracteres», «Una línea por producto». Se indica que todos los campos son obligatorios.

**3.3.3 Sugerencias ante errores (AA).** Cumple. Los mensajes dicen cómo corregirlo: «En ud usa un número entero», «Revisa el año: es más de 3 años desde hoy», «Pide un código nuevo a quien creó el hogar si ha caducado».

**3.3.4 Prevención de errores (AA).** Cumple. Retirar un alimento pide confirmar y se puede deshacer, desde el aviso o desde el Historial. Añadir se puede deshacer. Salir del hogar y revocar el código piden confirmación. Guardar un alimento con la fecha ya pasada pide marcar una casilla.

**3.3.7 Entrada redundante (A).** Cumple. No se pide dos veces el mismo dato: el formulario guarda un borrador, el código escaneado rellena el nombre y el ticket propone los nombres.

**3.3.8 Autenticación accesible (AA).** Cumple. Se entra con correo y contraseña, se puede pegar en los dos campos y funcionan los gestores de contraseñas (`autocomplete`). No hay pruebas cognitivas ni CAPTCHA.

## Principio 4. Robusto

**4.1.2 Nombre, función, valor (A).** Cumple. Solo controles nativos. Los filtros y los atajos usan `aria-pressed`, la sección actual `aria-current="page"` y los campos con error `aria-invalid`. Los estados se actualizan en el código, no solo en el aspecto.

**4.1.3 Mensajes de estado (AA).** Cumple. El aviso inferior es `role="status"`. Al buscar o filtrar se anuncia el número de alimentos («2 alimentos») en una región `aria-live` aparte. Los mensajes del escáner y del ticket también son `role="status"`, y el error al entrar es `role="alert"`.

## Recuento

De los 55 criterios A y AA, 45 se cumplen y 10 no aplican porque la app no tiene ese tipo de contenido: 1.2.1, 1.2.2, 1.2.3, 1.2.4, 1.2.5, 1.4.2, 2.1.4, 2.5.4, 3.1.2 y 3.2.6. No queda ninguno pendiente. El criterio 4.1.1 ya no existe en WCAG 2.2, pero el HTML sigue siendo válido (ids únicos, etiquetas bien cerradas).
