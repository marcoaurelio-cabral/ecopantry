# EcoPantry

App para compartir la nevera de un piso o una familia: quién ha comprado qué, qué caduca antes y qué se ha consumido o tirado. Proyecto de Interacción Persona-Ordenador (UFV, 3.º de Ingeniería Informática).

## Qué hay en el repositorio

`backend/` es la API REST (Node 22, Express y PostgreSQL), empaquetada con Docker. Gestiona cuentas, hogares con código de invitación, la nevera, el historial con deshacer y los avisos entre convivientes.

## Arrancarlo en local

Con Docker instalado, desde la raíz:

```bash
docker compose up --build
```

Eso levanta Postgres y la API en `http://localhost:3000` (comprobación: `http://localhost:3000/api/health`). El esquema de la base de datos se crea solo al arrancar.

Sin Docker, con un Postgres propio: copia `backend/.env.example` a `backend/.env`, ajusta `DATABASE_URL` y, dentro de `backend/`, ejecuta `npm ci` y después `node --env-file=.env src/server.js`.
