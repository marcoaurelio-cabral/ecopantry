# EcoPantry

App para compartir la nevera de un piso o una familia: quién ha comprado qué, qué caduca antes y qué se ha consumido o tirado. Proyecto de Interacción Persona-Ordenador (UFV, 3.º de Ingeniería Informática).

## Qué hay en el repositorio

`backend/` es la API REST (Node 22, Express y PostgreSQL), empaquetada con Docker. Gestiona cuentas, hogares con código de invitación, la nevera, el historial con deshacer y los avisos entre convivientes.

`frontend/` es la app web (HTML, CSS y JavaScript sin dependencias ni compilación) que consume la API. Es el prototipo de la iteración 2 conectado a datos reales.

`e2e/test.py` es una prueba de extremo a extremo con Playwright: dos usuarios crean y comparten un hogar, añaden alimentos, se avisan, retiran y deshacen.

## Arrancarlo en local

Con Docker instalado, desde la raíz:

```bash
docker compose up --build
```

Eso levanta Postgres y la API en `http://localhost:3000` (comprobación: `http://localhost:3000/api/health`). El esquema de la base de datos se crea solo al arrancar.

Sin Docker, con un Postgres propio: copia `backend/.env.example` a `backend/.env`, ajusta `DATABASE_URL` y, dentro de `backend/`, ejecuta `npm ci` y después `node --env-file=.env src/server.js`.

Para la app web basta un servidor estático en `frontend/`, por ejemplo `npx serve frontend -l 8080` o `python -m http.server 8080 -d frontend`, y abrir `http://localhost:8080`. En local, `config.js` apunta solo a `http://localhost:3000`.

Prueba de extremo a extremo (con la API y la web arrancadas y la base de datos vacía): `pip install playwright && playwright install chromium && python e2e/test.py`.
