# Despliegue — DonWeb Cloud Server (VPS)

Configuración lista para producción. **Todavía no se desplegó en el VPS ni se
corrió `docker compose` en la máquina de desarrollo** (no hay Docker instalado):
la validación local fue `dotnet publish -c Release` + `npm run build` + API
publicada + `vite preview` con el proxy `/api`.

## Archivos

| Archivo | Rol |
|---|---|
| `backend/Dockerfile` | Multi-stage `.NET 10` (`sdk:10.0` → `aspnet:10.0`, Ubuntu 24.04) con `postgresql-client-16` de los repos de Ubuntu para `pg_dump` real |
| `frontend/Dockerfile` | Multi-stage `node:22-alpine` (`npm ci && npm run build`) → `nginx:alpine` |
| `deploy/nginx.conf` | Estáticos, fallback SPA, headers de caché (`sw.js`/`manifest` no-cache, assets immutable), proxy `/api/` con `client_max_body_size 6M` y headers de IP real |
| `docker-compose.yml` | `db` (`postgres:16-alpine` + healthcheck), `api` (volúmenes persistentes), `web` (puerto 80) |
| `.env.example` | Variables: `POSTGRES_PASSWORD`, `JWT_KEY`, `ENCRYPTION_KEY`, `ADMIN_PASSWORD`, `FRONTEND_BASE_URL` |

## Puesta en marcha (VPS)

```bash
cp .env.example .env
# editar .env con valores propios y fuertes
docker compose up -d --build
docker compose logs -f api
```

- La API aplica migraciones al arrancar (`Database__AutoMigrate=true`).
- El seeder crea el administrador `rrhh@legajominero.com.ar` con `ADMIN_PASSWORD`
  si todavía no existe.
- Volúmenes: `pgdata` (base), `documentos` (`/var/www/documentos`), `backups`
  (`/var/www/backups`). Respaldarlos en el esquema de backups del VPS.
- `Backup__PgDumpPath=/usr/bin/pg_dump` (instalado en la imagen). Si faltara,
  el servicio de backups cae al fallback JSON de EF.

## HTTPS

> **Importante:** En producción con dispositivos móviles, **HTTPS es obligatorio** para habilitar la instalación de la PWA (`ServiceWorker`) y el acceso a la cámara del escáner QR en `/garita`.

1. Obtener certificados (por ejemplo con certbot en modo standalone antes de
   levantar el compose, o copiando los `.pem` de Let's Encrypt) en
   `deploy/certs/fullchain.pem` y `deploy/certs/privkey.pem`.
2. Descomentar el bloque `server { listen 443 ssl; ... }` en `deploy/nginx.conf`.
3. En `docker-compose.yml`: descomentar `"443:443"` y el volumen
   `./deploy/certs:/etc/nginx/certs:ro`, y reconstruir `web`
   (`docker compose up -d --build web`).

## Smoke test post-despliegue

- `GET /health` responde `200 OK` a través de Nginx.
- Acceso separado operativo: `/admin/login` (RRHH) y `/login` (empleados).
- Alta de un trabajador desde `/admin` y validación de su QR desde `/garita` (cámara/imagen y búsqueda por DNI).
- Instalación de la PWA en celular y verificación del modo offline con recálculo local del semáforo.

## Nota sobre proxies

`Program.cs` confía en `X-Forwarded-For`/`X-Forwarded-Proto` del proxy porque el
compose activa `ReverseProxy__TrustAllProxies=true` (el puerto de la API no se
publica al host: solo nginx la alcanza).
