# EcoPantry

App para compartir la nevera de un piso o una familia: quién ha comprado qué, qué caduca antes y qué se ha consumido o tirado. Proyecto de Interacción Persona-Ordenador (UFV, 3.º de Ingeniería Informática).

## Qué hay en el repositorio

`backend/` es la API REST (Node 22, Express y PostgreSQL), empaquetada con Docker. Gestiona cuentas, hogares con código de invitación, la nevera, el historial con deshacer y los avisos entre convivientes.

`frontend/` es la app web (HTML, CSS y JavaScript sin dependencias ni compilación) que consume la API. Es adaptativa: en el móvil ocupa toda la pantalla con la navegación abajo y en escritorio usa un menú lateral y rejillas. Cumple WCAG 2.2 nivel AA; `ACCESIBILIDAD.md` explica cómo se cumple cada criterio y `CLAUDE.md` recoge las normas para que siga siendo así.

`e2e/test.py` es una prueba de extremo a extremo con Playwright: dos usuarios crean y comparten un hogar, añaden alimentos, se avisan, retiran y deshacen.

`e2e/accesibilidad.py` es la prueba automática de accesibilidad: recorre todas las pantallas a 320, 390 y 1280 px, en horizontal y con zoom al 200 %, con axe-core y comprobaciones propias de WCAG 2.2 AA.

## Arrancarlo en local

Con Docker instalado, desde la raíz:

```bash
docker compose up --build
```

Eso levanta Postgres y la API en `http://localhost:3000` (comprobación: `http://localhost:3000/api/health`). El esquema de la base de datos se crea solo al arrancar.

Sin Docker, con un Postgres propio: copia `backend/.env.example` a `backend/.env`, ajusta `DATABASE_URL` y, dentro de `backend/`, ejecuta `npm ci` y después `node --env-file=.env src/server.js`.

Para la app web basta un servidor estático en `frontend/`, por ejemplo `npx serve frontend -l 8080` o `python -m http.server 8080 -d frontend`, y abrir `http://localhost:8080`. En local, `config.js` apunta solo a `http://localhost:3000`.

Prueba de extremo a extremo (con la API y la web arrancadas y la base de datos vacía): `pip install playwright && playwright install chromium && python e2e/test.py`.

Prueba de accesibilidad (con la API y la web arrancadas; crea sus propias cuentas de prueba): `python e2e/accesibilidad.py`. Tiene que terminar sin incumplimientos antes de publicar una versión.

## Despliegue

La API y la base de datos van en Render y la web en Vercel, ambas conectadas a este repositorio, así que cada push a `main` despliega solo.

Render: en el panel, New → Blueprint, elige este repositorio y Render lee `render.yaml`. Crea el servicio `ecopantry-api` (Docker, plan gratuito) y la base de datos `ecopantry-db`, y genera `JWT_SECRET` automáticamente. Te pedirá `CORS_ORIGIN`: pon la URL de Vercel (por ejemplo `https://ecopantry.vercel.app`); puedes dejarla en `*` hasta tenerla y cambiarla después.

Vercel: Add New → Project, importa este repositorio, pon Root Directory `frontend`, Framework Preset "Other", sin comando de build. Si Render ha dado a la API una URL distinta de `https://ecopantry-api.onrender.com`, cámbiala en `frontend/config.js` y haz push.

Hay que tener en cuenta dos límites del plan gratuito de Render: el servicio se duerme tras unos minutos sin uso y la primera petición puede tardar hasta un minuto (la app muestra un aviso mientras tanto), y la base de datos gratuita caduca pasado un tiempo, así que sirve para la entrega y las pruebas con usuarios, no para dejarla en producción indefinidamente.

## Variables de entorno de la API

`DATABASE_URL` es la cadena de conexión a Postgres. `JWT_SECRET` firma las sesiones; en producción es obligatoria y la API no arranca sin ella. `CORS_ORIGIN` es la lista de orígenes permitidos separados por comas (o `*`). `DATABASE_SSL=true` solo hace falta si se usa una conexión externa que exija SSL. `PORT` es el puerto (3000 por defecto; Render pone el suyo).

## Flujo de trabajo (Git Flow)

`main` contiene solo versiones publicadas y cada una lleva su etiqueta (`v0.1.0`, `v0.2.0`, `v1.0.0`). `develop` es la rama de integración. Las funcionalidades se hacen en `feature/<nombre>` desde `develop` y vuelven con `git merge --no-ff`. Para publicar se abre `release/x.y.z` desde `develop`, se sube la versión y el CHANGELOG, se fusiona en `main` con su etiqueta anotada y se devuelve a `develop`. Los errores urgentes en producción van en `hotfix/x.y.z` desde `main`.
