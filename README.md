# Legajo Digital Minero — "Legajo en el bolsillo"

Billetera digital de acreditación minera para trabajadores de San Juan, Argentina.
Centraliza certificados, controla vencimientos y permite verificar la aptitud con
un código QR dinámico, incluso sin señal en alta montaña.

> **Estado:** Día 15 de 15 — Parte 5 completada: Panel Web de RRHH en `/admin`
> (padrón con métricas, filtros, export CSV y nómina imprimible; detalle del
> legajo con validar/observar, baja/reactivar, notificación y carga delegada;
> tipos de documento y backups), configuración de despliegue lista
> (`backend/Dockerfile`, `frontend/Dockerfile`, `deploy/nginx.conf`,
> `docker-compose.yml`, `.env.example`; validada localmente con publish + build +
> `vite preview`, pendiente `docker compose` en el VPS) y prueba de rendimiento
> RNF 03 (500 trabajadores / 2.000 documentos, 3 endpoints < 3 s).
> Backend: 153 tests; Frontend: 218 tests (52 suites).
> Modernización UI completada en `main`: identidad **Cordillera Industrial** (Basalto `#14181F`, Piedra Clara `#F5F4F0`, Cobre `#D97706`, `Space Grotesk` / `IBM Plex`), Etapas 1–5 integradas, escáner QR con cámara/imagen en `/garita`, acceso separado (`/login` exclusivo móvil y `/admin/login`), alta de trabajadores exclusiva por RRHH y página `/restablecer`.
> Producción desplegada en VPS DonWeb con HTTPS (Let's Encrypt): `https://149.34.225.181/`.
> La documentación funcional está en [`PLAN_MAESTRO.md`](./PLAN_MAESTRO.md) y
> [`specs/`](./specs/).

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | React 19 + Vite + TypeScript + Tailwind CSS (PWA) |
| Backend | ASP.NET Core 10 Web API + EF Core 10 |
| Base de datos | PostgreSQL 16 |
| Almacenamiento | Disco del VPS (`/var/www/documentos/`) |
| Infraestructura | DonWeb VPS + Nginx + Docker Compose |

## Estructura

```
.
├─ backend/
│  ├─ LegajoMinero.sln
│  ├─ LegajoMinero.Api/        # Domain / Application / Infrastructure / Controllers
│  └─ LegajoMinero.Tests/      # xUnit
├─ frontend/                   # PWA React + Vite
├─ deploy/                     # Docker, Nginx y compose (Parte 5)
├─ docs/                       # Diagramas y capturas
├─ scripts/                    # Utilidades de desarrollo (PostgreSQL local)
├─ specs/                      # Especificación de las 5 partes
├─ PLAN_MAESTRO.md             # Plan maestro y decisiones
└─ prototipo.png               # Referencia visual del dashboard
```

## Requisitos

- .NET SDK 10 (`dotnet --version`)
- Node.js 22+ y npm
- PostgreSQL 16 (servicio de Windows en 5433; fallback portable en `scripts/`)

## Puesta en marcha

### 1. Base de datos

En esta máquina se usa el servicio de Windows **`postgresql-x64-16`** en el
puerto **5433**, con la base `legajo_minero`, usuario `postgres` y contraseña
`postgres` (solo desarrollo). El servicio arranca automáticamente.

Si el servicio no existe, `scripts/setup-local-db.ps1` crea un PostgreSQL
portable en el mismo puerto. Los scripts `start-local-db.ps1` y
`stop-local-db.ps1` manejan únicamente ese cluster portable; no tocan el
servicio de Windows.

La API aplica las migraciones y ejecuta el seeder al arrancar
(`Database:AutoMigrate=true`).

### 2. Backend

Copiá `backend/LegajoMinero.Api/appsettings.Development.example.json` a
`appsettings.Development.json` y ajustá las claves locales. El archivo real está
ignorado por Git.

```powershell
cd backend
dotnet run --project LegajoMinero.Api
```

- API: <http://localhost:5235>
- Health: <http://localhost:5235/health>
- OpenAPI: <http://localhost:5235/openapi/v1.json>
- Scalar UI: <http://localhost:5235/scalar/v1>

### Endpoints de autenticación

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/auth/registrar` | Alta de trabajador; fuerza rol `TRABAJADOR` y exige consentimiento |
| `POST` | `/api/auth/login` | Login con bloqueo de 15 minutos tras 5 intentos fallidos |
| `POST` | `/api/auth/refresh` | Rotación del refresh token y nuevo access token |
| `POST` | `/api/auth/logout` | Invalida la sesión (refresh token) |
| `POST` | `/api/auth/solicitar-recuperacion` | Envía el enlace de recuperación (1 hora) |
| `POST` | `/api/auth/restablecer-contrasena` | Cambia la contraseña y cierra sesiones |

El administrador sembrado en desarrollo es `rrhh@legajominero.com.ar` con la
contraseña definida en `Seed:AdminPassword` (por defecto `LegajoMinero2026!`).
En desarrollo el correo de recuperación se escribe en el log de la API.

### Endpoints de documentos, dashboard y verificación

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/tipos-documento` | Catálogo de tipos de documento activos |
| `POST` | `/api/documentos/cargar` | Carga multipart (JPG/PNG/PDF ≤ 5 MB) |
| `PUT` | `/api/documentos/{id}` | Reemplaza archivo y/o fecha de vencimiento |
| `DELETE` | `/api/documentos/{id}` | Borra documentos no obligatorios |
| `GET` | `/api/documentos/{id}/archivo` | Descarga autenticada (dueño o RRHH) |
| `GET` | `/api/usuarios/mi-dashboard` | Semáforo, contadores y faltantes |
| `GET` | `/api/qr/mi-codigo` | Token QR y URL pública de verificación |
| `GET` | `/api/verificacion/qr/{qrToken}` | Verificación pública (30 req/min por IP) |
| `GET` | `/api/verificacion/dni/{dni}` | Verificación pública por DNI (30 req/min por IP) |

Los archivos se guardan bajo `Storage:DocumentsPath` (en desarrollo
`./storage/documentos`) y nunca se sirven como estáticos públicos.

### Endpoints del panel RRHH (`ADMINISTRADOR`)

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/admin/trabajadores` | Padrón paginado con filtros, semáforo y métricas |
| `POST` | `/api/admin/trabajadores` | Alta de trabajador exclusiva por RRHH (genera clave inicial) |
| `GET` | `/api/admin/trabajadores/{id}` | Legajo completo; registra auditoría `PANEL_RRHH` |
| `POST` | `/api/admin/usuarios/crear-admin` | Alta de administrador |
| `PATCH` | `/api/admin/trabajadores/{id}/rol` | Promueve o revoca el rol de administrador |
| `PATCH` | `/api/admin/trabajadores/{id}/estado-laboral` | Activa o da de baja e invalida sesiones |
| `POST` | `/api/admin/trabajadores/{id}/resetear-contrasena` | Clave temporal presencial |
| `GET` | `/api/admin/trabajadores/exportar-csv` | Padrón filtrado en CSV UTF-8 con BOM |
| `PATCH` | `/api/admin/documentos/{id}/revisar` | `VALIDADO` u `OBSERVADO` con motivo y alerta |
| `POST` | `/api/admin/trabajadores/{id}/notificar` | Notificación manual in-app y email |
| `POST` | `/api/admin/trabajadores/{id}/documentos` | Carga delegada; nace `VALIDADO` |
| `POST/PUT/PATCH` | `/api/admin/tipos-documento` | ABM del catálogo |
| `GET/POST` | `/api/admin/backups` | Lista y ejecuta backups |
| `GET` | `/api/admin/backups/{id}/descargar` | Descarga la copia fuera del VPS |
| `POST` | `/api/admin/backups/{id}/verificar-restore` | Valida el archivo sin restaurar |
| `GET` | `/api/admin/backups/archivo-historico` | Lista los ZIP de retención documental |
| `GET` | `/api/admin/backups/archivo-historico/{nombre}` | Descarga un ZIP histórico |

### Alertas del trabajador

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/alertas/mis-alertas` | Alertas in-app y cantidad sin leer |
| `PATCH` | `/api/alertas/{id}/leer` | Marca una alerta como leída |
| `PATCH` | `/api/alertas/leer-todas` | Marca todas como leídas |

El job de vencimientos corre al iniciar y cada 24 h (`Alertas:IntervaloHoras`);
se desactiva con `Alertas:BackgroundEnabled=false`. Los backups se guardan en
`Storage:BackupsPath`, usan `pg_dump` si está disponible (`Backup:PgDumpPath` o
`PATH`) y caen a un snapshot JSON por EF Core (se registra como
`SNAPSHOT_JSON`). La retención archiva en ZIP los documentos de trabajadores
inactivos con más de 730 días, sin tocar activos, y los ZIP quedan disponibles
en el panel para copiarlos fuera del VPS.

### 3. Frontend

```powershell
cd frontend
npm install
npm run dev
```

La PWA queda en <http://localhost:5173> y el proxy `/api` apunta al backend.
- **Empleados:** ingresan por `/login` (acceso exclusivo móvil `< 1024 px`; en PC muestra pantalla con QR escaneable, envío por WhatsApp y copia de enlace para abrir e instalar la PWA en el celular). El alta es gestionada por RRHH y la recuperación de clave se completa en `/restablecer?token=...`.
- **RRHH (`ADMINISTRADOR`):** ingresan por `/admin/login` (p. ej. `rrhh@legajominero.com.ar`, creado por el seeder) y aterrizan en el **Panel de RRHH** (`/admin`).
- **Garita pública:** `/garita` permite verificación por DNI y escáner QR con cámara en vivo o desde imagen, además de la vista directa `/verificacion/:qrToken`.

### 5. Despliegue (DonWeb VPS)

Los archivos están listos en la raíz (`docker-compose.yml`, `.env.example`) y en
`deploy/` (`nginx.conf`, `README.md`). Resumen:

```bash
cp .env.example .env    # completar secretos
docker compose up -d --build
```

`docker compose` todavía no se ejecutó en la máquina de desarrollo (sin Docker):
se validó localmente con `dotnet publish -c Release`, `npm run build`, la API
publicada y `vite preview` con proxy `/api`. Ver [`deploy/README.md`](./deploy/README.md)
para SSL, volúmenes y variables.

### 4. Pruebas

Los tests de integración crean una base PostgreSQL aislada por factory
(`legajo_tests_*`) y la eliminan al terminar. El CI levanta `postgres:16` en el
puerto 5433.

```powershell
cd backend
dotnet test              # 153 tests (incluye RendimientoTests: 500 trabajadores / 2000 documentos)
```

```powershell
cd frontend
npm run test -- --run   # 218 tests (Vitest + React Testing Library)
npm run lint            # ESLint
npm run build           # tsc -b + vite build + service worker
```

## Flujo de trabajo Git

- `main` recibe cambios únicamente por pull request.
- Cada día se trabaja en una rama `feat/day-N-...` o `fix/...`.
- El PR corre el CI completo (build, tests y lint) y se mergea recién con la
  revisión del responsable.
- No se commitean secretos: `appsettings.Development.json` está ignorado.

## Alcance acordado

- **Una empresa por instalación**: el DER de la tesis tiene 7 entidades y no
  incluye la entidad `empresa`.
- Alertas "push" implementadas como avisos in-app + correo electrónico, sin
  Web Push/FCM externo.
- Backups con `pg_dump` real y copia descargable fuera del VPS.

## Roadmap

| Día | Entregable |
|---|---|
| 1 | Repo, PostgreSQL, API base, PWA shell, CI |
| 2 | 7 entidades, AES-256, migración y seeder |
| 3–4 | Autenticación, perfil y sesiones |
| 5–7 | Documentos, semáforo, QR y garita |
| 8–10 | Panel RRHH, alertas y backups |
| 11–13 | PWA del trabajador y modo offline |
| 14–15 | Panel RRHH completo, despliegue y smoke test |

## Documentación

- [Plan maestro](./PLAN_MAESTRO.md)
- [Parte 1 — Base de datos y auth](./specs/PARTE_1_BASE_DATOS_Y_AUTH.md)
- [Parte 2 — Documentos, semáforo y garita](./specs/PARTE_2_DOCUMENTOS_SEMAFORO_Y_GARITA.md)
- [Parte 3 — RRHH y alertas](./specs/PARTE_3_MODULO_RRHH_Y_ALERTAS.md)
- [Parte 4 — PWA del trabajador y offline](./specs/PARTE_4_FRONTEND_PWA_TRABAJADOR_Y_OFFLINE.md)
- [Parte 5 — Panel RRHH, despliegue y cierre](./specs/PARTE_5_PANEL_RRHH_DEPLOY_DONWEB_Y_CIERRE.md)
- `TFT_Entrega_1.docx` y `TFT_Entrega_2_Actualizado.docx`: documento de tesis
  (no versionados, se conservan localmente).
