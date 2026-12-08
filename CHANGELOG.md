# Changelog

Formato basado en Keep a Changelog; versiones según SemVer.

## [0.1.0] - 2026-12-08
### Añadido
- API REST en Express con PostgreSQL: registro e inicio de sesión con JWT, hogares con código de invitación de 48 h (regenerar, revocar, salir), nevera compartida con alimentos propios o comunes, retirada como consumido o tirado con aviso automático al dueño, historial con deshacer solo para quien lo registró, avisos entre convivientes con respuesta rápida y preferencia de avisos de consumo.
- Validaciones de servidor alineadas con el formulario del prototipo (nombre, unidades, cantidades máximas y fechas).
- Dockerfile de la API y `docker-compose.yml` con Postgres para desarrollo local.
