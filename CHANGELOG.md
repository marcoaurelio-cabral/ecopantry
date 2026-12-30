# Changelog

Formato basado en Keep a Changelog; versiones según SemVer.

## [1.1.0] - 2026-12-30
### Cambiado
- La web ya no es la maqueta de un móvil: ocupa toda la pantalla en el móvil y desde 900 px usa un menú lateral y rejillas.
### Accesibilidad (WCAG 2.2 AA)
- Título por pantalla, enlace «Saltar al contenido», listas y encabezados reales.
- El foco no se pierde al repintar y vuelve al botón al cerrar un panel.
- Errores junto al campo con sugerencia; instrucciones de formato fuera del placeholder; campos obligatorios marcados.
- Bordes de campo con contraste 3:1, objetivos de 24 px y sin scroll horizontal a 320 px.
- El aviso con «Deshacer» ya no desaparece a los 6 s; la actualización automática se puede desactivar en Hogar.
- Revocar el código de invitación pide confirmación.
### Añadido
- e2e/accesibilidad.py (prueba automática), ACCESIBILIDAD.md (los 55 criterios) y CLAUDE.md (normas del proyecto).

## [1.0.2] - 2026-12-14
### Corregido
- La web apuntaba a una URL de la API que no era la nuestra.

## [1.0.1] - 2026-12-10
### Corregido
- Formulario de añadir: el primer clic en «Guardar en la nevera» se perdía si el foco estaba en la cantidad, porque al salir del campo se repintaba el formulario.
- Formulario de añadir: tras un intento de guardar, al responder «Sí» a «¿El envase trae fecha?», la fecha y su tipo aparecían ya marcados en rojo antes de poder rellenarlos. Ahora solo se marcan los campos que había al pulsar Guardar.
- El aviso «Revisa los campos marcados» se oculta al cambiar esa respuesta, para no tapar las opciones que aparecen debajo.

## [1.0.0] - 2026-12-08
### Añadido
- Blueprint de Render (`render.yaml`): API en Docker y Postgres gestionado, con `JWT_SECRET` generado.
- Configuración de la URL de la API en producción para el despliegue de la web en Vercel.
- Guía de despliegue y variables de entorno en el README.
### Seguridad
- La API se niega a arrancar en producción sin `JWT_SECRET`.

## [0.2.0] - 2026-12-08
### Añadido
- App web conectada a la API: pantallas de cuenta y de unirse o crear un hogar, datos reales en todas las vistas y sincronización cada 15 s y al volver a la pestaña.
- Escaneo de código de barras con la cámara (si el navegador lo permite) o tecleando el número, con búsqueda en Open Food Facts.
- Lectura de tickets con OCR en el navegador (Tesseract.js) o pegando el texto, y alta de varios alimentos a la vez.
- Recetas sugeridas según lo que hay en la nevera, empezando por lo que caduca antes.
- Prueba de extremo a extremo con Playwright para dos usuarios.
### Cambiado
- Los miembros, colores y nombre del hogar salen de la base de datos en lugar de estar fijados en el prototipo.

## [0.1.0] - 2026-12-08
### Añadido
- API REST en Express con PostgreSQL: registro e inicio de sesión con JWT, hogares con código de invitación de 48 h (regenerar, revocar, salir), nevera compartida con alimentos propios o comunes, retirada como consumido o tirado con aviso automático al dueño, historial con deshacer solo para quien lo registró, avisos entre convivientes con respuesta rápida y preferencia de avisos de consumo.
- Validaciones de servidor alineadas con el formulario del prototipo (nombre, unidades, cantidades máximas y fechas).
- Dockerfile de la API y `docker-compose.yml` con Postgres para desarrollo local.
