# Parte 5 - Panel Web de RRHH, Deploy DonWeb y Cierre de Tesis (diseño)

## 1. Intención

Completar el sistema con el **Panel Web de Administración / RRHH** (HU-15, HU-16,
HU-17) para que un usuario con rol `ADMINISTRADOR` gestione el padrón, revise
legajos y documentos, administre el catálogo de tipos y los backups; dejar la
**configuración de despliegue** lista y validada localmente lo máximo posible sin
VPS (por decisión del usuario: el VPS se analiza y prueba más adelante); y sumar
la **prueba de rendimiento** RNF 03 (< 3 s con 500 trabajadores / 2.000 documentos).

El cierre de la tesis (secciones del `.docx`) queda fuera de este plan; el
`TFT_Entrega_2_Actualizado.docx` no está en el repo. Al finalizar el plan se le
preguntará al usuario si quiere capturas reales (PNG con Playwright) en
`docs/capturas/`.

## 2. Objetivos

- Panel RRHH en `/admin` con tres vistas: **Padrón** (métricas, búsqueda,
  filtros, tabla paginada, export CSV, imprimir/exportar PDF), **Detalle del
  legajo** (datos, semáforo, baja/reactivar, notificación manual, validar /
  observar con motivo, subir documento delegado, historial de verificaciones) y
  **Tipos de documento + Backups**.
- Login de un `ADMINISTRADOR` aterriza en `/admin`; un trabajador no puede
  entrar a `/admin` y un admin no ve el layout de trabajador por defecto.
- Backend: cerrar los dos huecos detectados: `GET /api/admin/tipos-documento`
  (incluye inactivos, con `Activo`) y filtro `PendientesRevision` en el padrón
  (+ búsqueda por especialidad).
- Deploy: `backend/Dockerfile`, `frontend/Dockerfile`, `deploy/nginx.conf`,
  `docker-compose.yml`, `.env.example`, con validación local equivalente
  (publish Release + build + API publicada + PWA compilada con proxy `/api`).
- Rendimiento: test xUnit en `LegajoMinero.Tests` que siembra 500 trabajadores
  con 2.000 documentos y mide los 3 endpoints con `Stopwatch`, asertando < 3000 ms.
- Tests frontend de las vistas y flujos nuevos con el patrón existente
  (Vitest + Testing Library + mocks de `fetch`).

## 3. No objetivos

- Desplegar en el VPS de DonWeb, comprar dominio, DNS o certificados SSL reales
  (se deja la configuración y el bloque 443 documentado).
- Editar el documento de tesis en Word ni las secciones de la Sección C.
- Offline en el panel RRHH: es una herramienta de escritorio; requiere conexión.
- Gestión de administradores por UI (crear admin, cambiar rol, resetear
  contraseña): los endpoints existen en el backend desde la Parte 3 pero la
  spec 2.1–2.3 no pide UI; decisión del usuario (14/12): fuera de alcance.
- Funcionalidades del backend que ya existen: padrón paginado + métricas,
  detalle con faltantes y últimas verificaciones, revisar documento, carga
  delegada, estado laboral, notificar, resetear contraseña, roles, crear admin,
  backups, export CSV.

## 4. Restricciones

- Stack y convenciones ya usadas: React 19 + Vite + TypeScript + Tailwind 4 +
  shadcn/ui; Context API + hooks custom; `apiFetch` / `apiFetchBlob`; backend
  .NET 10 con `ProblemDetails` y `AdminResult<T>`.
- `docker` no está instalado en la máquina de desarrollo → el `docker compose
  up` no se corre localmente; la validación local es 1A (ver enfoques).
- `PadronQuery.PageSize` se clampea a 100 (`PadronService`).
- `GET /api/tipos-documento` devuelve solo activos; no sirve para la pantalla
  de administración de tipos.
- CI ya existe (`.github/workflows/ci.yml`): backend build/test + frontend
  lint/build. No requiere cambios salvo que el test de rendimiento resulte
  demasiado lento (se medirá).
- `Program.cs` configura `ForwardedHeaders` (`X-Forwarded-For` + `X-Forwarded-Proto`)
  pero con los known proxies por defecto (solo loopback); nginx en Docker llega
  desde otra IP. Se resuelve con una opción de configuración
  `ReverseProxy:TrustAllProxies` (default `false`; el compose la pone en `true`,
  ya que el puerto de la API no se publica al host y solo nginx la alcanza):
  cuando es `true`, `Program.cs` limpia `KnownNetworks`/`KnownProxies`. nginx
  envía además `X-Real-IP` aunque .NET no lo lea.
- Backups en Docker: la imagen `aspnet:10.0` no trae `pg_dump`; el Dockerfile
  del backend instala `postgresql-client-16` desde el repo PGDG (Debian
  bookworm) y el compose setea `Backup__PgDumpPath=/usr/bin/pg_dump`. El
  fallback JSON de EF sigue existiendo si `pg_dump` no está.
- `prototipo.png` está en la raíz del repo; el panel admin no tiene prototipo
  visual propio: se usa el mismo estilo (azul petróleo `#0f2e5a`, cards blancas,
  badges de semáforo).

## 5. Alternativas consideradas

### 5.1 Validación del deploy (sin Docker local)

- **A. Config lista + validación local equivalente (ELEGIDA)**: se escriben los
  archivos de deploy y se valida lo equivalente sin Docker: `dotnet publish -c
  Release`, `npm run build`, levantar la API publicada y servir la PWA
  compilada con proxy `/api` (`vite preview` con proxy o similar) y smoke test.
  El `docker compose up` se hará cuando haya Docker o en el VPS.
- B. Instalar Docker Desktop ahora y correr el compose completo: descartado por
  el usuario (VPS se analiza más adelante; instalar Docker es pesado).
- C. Solo archivos sin validación: descartado, no da evidencia.

### 5.2 Export "Imprimir / Exportar Nómina PDF"

- **a. En el navegador (ELEGIDA)**: botón que trae **todos** los trabajadores
  que matchean los filtros actuales (recorriendo páginas de 100) y los renderiza
  en una sección `print:block` con encabezado (título, fecha/hora San Juan,
  filtros aplicados); luego `window.print()` y el navegador permite guardar PDF.
  Sin dependencias nuevas.
- b. Endpoint backend con librería PDF (QuestPDF): mismo archivo en cualquier
  navegador, pero más código, nueva dependencia y tests.

### 5.3 Prueba de rendimiento

- **a. Test xUnit de integración (ELEGIDA)**: en `LegajoMinero.Tests`, una
  clase `RendimientoTests` que usa `ApiFactory`, siembra 500 trabajadores y
  2.000 documentos directo por `AppDbContext` (reutilizando un único hash de
  contraseña para no hashear 500 veces), hace un warmup, y mide con `Stopwatch`
  `GET /api/admin/trabajadores?page=1&pageSize=25`, `GET /api/usuarios/mi-dashboard`
  y `GET /api/verificacion/qr/{token}`, asertando cada uno < 3000 ms. Corre en CI.
- b. Script `scripts/test-performance.ps1` contra una API levantada: descartado
  por requerir servidor y no correr en CI.

### 5.4 Panel admin: estructura

Una sola manera sensata: páginas nuevas bajo `src/pages/admin/`, layout propio
`AdminLayout` (nav superior/sidebar con Padrón, Tipos de documento, Backups +
sesión), hooks de datos por página con `apiFetch` directo (sin snapshot/offline).
No se reutiliza `AppLayout` (es mobile-first con BottomNav de trabajador).

## 6. Decisiones

### 6.1 Rutas, roles y guard

- `frontend/src/components/admin/AdminGuard.tsx`: sin sesión → `/login`; rol
  distinto de `ADMINISTRADOR` → `/dashboard`; ok → children. (Mismo criterio que
  `AuthGuard` para `isAuthenticated`.)
- Rutas nuevas en `App.tsx`, fuera de `AppLayout`:
  - `/admin` → `PanelRrhh`
  - `/admin/trabajadores/:id` → `LegajoDetalle`
  - `/admin/tipos` → `TiposDocumento`
  - `/admin/backups` → `Backups`
  todas envueltas en `<AdminGuard><AdminLayout /></AdminGuard>` (layout con
  `<Outlet />`), igual que las de trabajador.
- Redirección por rol: componente `RedireccionPorRol` que lee `useAuth()`: si
  `usuario?.rol === 'ADMINISTRADOR'` → `<Navigate to="/admin" replace />`, si
  no → children. Se usa en la ruta `/dashboard` (o el login navega a `/` y esa
  ruta decide). Decisión: el login sigue navegando a `/dashboard` y `/` y el
  wildcard pasan por `RedireccionPorRol` (admin → `/admin`, resto → `/dashboard`).
  No se toca `AuthContext`.
- `AdminLayout`: header azul con "Legajo Minero — Panel RRHH", nombre del
  usuario, link "Cerrar sesión" (`logout()` → `/login`) y nav con
  `NavLink` a Padrón / Tipos / Backups. Responsive: nav horizontal con
  `overflow-x-auto` en móvil.

### 6.2 Backend: huecos a cerrar

- `GET /api/admin/tipos-documento` (`[Authorize(Roles="ADMINISTRADOR")]`):
  devuelve **todos** los tipos (activos e inactivos) con nuevo DTO
  `TipoDocumentoAdminResponse(IdTipoDocumento, Nombre, Descripcion,
  Obligatorio, DiasAviso, Activo)`. Se agrega `ListarTodosAsync` a
  `TipoDocumentoService` (sin filtro `Activo`, orden por Nombre). No se toca
  `TipoDocumentoResponse` ni `GET /api/tipos-documento`.
- `PadronQuery`: agregar `bool? PendientesRevision`. En `PadronService` (tanto
  `Listar` como `ExportarCsv`): filtrar en memoria junto al filtro de semáforo:
  `x => x.Contadores.Pendientes > 0`. Y ampliar `Busqueda` a especialidad:
  `u.Especialidad != null && u.Especialidad.Contains(busqueda)` (además de
  nombre y DNI).
- Tests backend nuevos: `GET /api/admin/tipos-documento` (admin ve inactivos,
  trabajador recibe 403), filtro pendientes (un trabajador con doc PENDIENTE
  aparece y uno sin pendientes no), búsqueda por especialidad, CSV respeta el
  filtro. Archivo: extender `AdminTiposDocumentoFlowTests.cs` y
  `AdminPadronFlowTests.cs` (o el de padrón existente).

### 6.3 Panel RRHH — vista Padrón (`/admin`)

- Llama `GET /api/admin/trabajadores?page&pageSize=25&busqueda&estadoSemaforo&activo&pendientesRevision`.
- **Tarjetas** (de `PadronResponse.Metricas`): Total; Verde (Aptos); Amarillo
  (En atención); Rojo (No aptos) con `TotalInactivos` como texto secundario
  ("Incluye N inactivos").
- **Buscador** con debounce 300 ms (mismo patrón que `useOfflineSync`); texto →
  `busqueda`. Reset a página 1 al cambiar búsqueda/filtro.
- **Filtros rápidos**: Todos (`null`), Verde, Amarillo, Rojo (`estadoSemaforo`),
  Pendientes de revisión (`pendientesRevision=true`), Inactivos (`activo=false`).
- **Tabla** (`overflow-x-auto`): avatar de iniciales + nombre, DNI,
  especialidad, badge de semáforo, resumen documental `V / P / V` con los
  contadores (`Vigentes / Pendientes / Vencidos`), estado laboral (Activo/Baja),
  botón "Ver Legajo" → `/admin/trabajadores/{id}`. Paginación con
  Anterior/Siguiente y "Página X de Y (N trabajadores)".
- **Exportar CSV**: `apiFetchBlob('/api/admin/trabajadores/exportar-csv?...' con
  los filtros actuales)` → `URL.createObjectURL` + `<a download>` (nombre del
  `Content-Disposition`, fallback `nomina.csv`).
- **Imprimir / Exportar PDF**: trae todos los resultados filtrados (loop de
  páginas con `pageSize=100` hasta `TotalItems`; tope de seguridad 50 páginas =
  5.000 trabajadores) → estado `nominaImpresion` → sección oculta `print:block`
  con título, fecha San Juan y tabla (Nombre, DNI, Especialidad, Semáforo,
  Vigentes, Pendientes, Vencidos, Estado laboral) → `window.print()`; reglas
  `@media print` en `index.css` ocultan el resto. Mientras carga muestra
  "Preparando nómina…".

### 6.4 Panel RRHH — vista Detalle del legajo (`/admin/trabajadores/:id`)

- Carga `GET /api/admin/trabajadores/{id}` (`LegajoDetalleResponse`).
- **Encabezado**: nombre, DNI, email, teléfono, especialidad, estado laboral,
  semáforo + motivo (badge grande), botones:
  - "Dar de baja" / "Reactivar" → `PATCH /api/admin/trabajadores/{id}/estado-laboral`
    `{ activo: !activo }` (con `window.confirm`) → refetch.
  - "Enviar notificación" → `ModalNotificar` (textarea obligatoria, max 1000) →
    `POST /api/admin/trabajadores/{id}/notificar` `{ mensaje }` → feedback y
    cierre.
- **Grilla de documentos**: secciones:
  - Cargados (`Documentos`): tipo, vencimiento, badge vigencia + revisión,
    observación si hay; botones:
    - "Ver archivo" → reutiliza `VisorArchivo` (blob autenticado; el backend
      permite admin en `GET /api/documentos/{id}/archivo`).
    - "Validar" → `PATCH /api/admin/documentos/{id}/revisar` `{ estadoRevision:
      'VALIDADO' }` → refetch.
    - "Observar / Rechazar" → `ModalObservar` con motivo obligatorio (max 500) →
      PATCH `{ estadoRevision: 'OBSERVADO', observacionRrhh: motivo }` → refetch.
    - "Subir / Actualizar" → `ModalCargaDelegada` (modo actualizar).
  - Faltantes (`DocumentosFaltantes`): badge "Faltante" + botón "Subir por RRHH"
    → `ModalCargaDelegada` (modo faltante, tipo fijo).
- **ModalCargaDelegada**: tipo (select de todos los tipos activos + el actual;
  fijo en faltante), checkbox sin vencimiento, fecha con validación `>= hoy`
  (San Juan), archivo con validación de cliente (5 MB, JPG/PNG/PDF, reutiliza
  `validarArchivo`), descripción opcional y paso de confirmación (resumen, mismo
  patrón que `ModalCargaDocumento`); envía `POST
  /api/admin/trabajadores/{id}/documentos` multipart `CargarDocumentoRequest`
  (`idTipoDocumento`, `tieneVencimiento`, `fechaVencimiento`, `descripcion`,
  `archivo`); el backend lo deja `VALIDADO`. Éxito → refetch y cierre.
- **Historial de verificaciones**: tabla con `UltimasVerificaciones`: fecha/hora
  (`formatearFechaHora`), método (`QR`/`DNI`), IP, semáforo resultante (badge).
  Estado vacío "Sin verificaciones registradas".

### 6.5 Panel RRHH — Tipos de documento y Backups (`/admin/tipos`, `/admin/backups`)

- **Tipos**: tabla (nombre, descripción, obligatorio sí/no, días de aviso,
  activo badge) desde `GET /api/admin/tipos-documento`. Botón "Nuevo tipo" y
  "Editar" por fila → `ModalTipoDocumento` (nombre 3-100, descripción opcional,
  obligatorio checkbox, diasAviso número 0-365 y **switch "Activo"** al editar,
  como pide la spec 2.3) → `POST` o `PUT /{id}`; si al editar cambia "Activo",
  además `PATCH /{id}/activo` `{ activo }`. Toggle "Activar/Desactivar" también
  en la tabla (`PATCH /{id}/activo`) → refetch. (Revisar límites reales de
  `CrearTipoDocumentoRequest` / `ActualizarTipoDocumentoRequest` al implementar
  y espejarlos.)
- **Backups**: tabla desde `GET /api/admin/backups` (fecha, tamaño Mb, tipo,
  exitoso badge, nombre archivo) + botón "Ejecutar respaldo manual" →
  `POST /api/admin/backups/ejecutar` (deshabilitado mientras corre; mostrar
  error del backend si falla, p. ej. `pg_dump` no configurado) → refetch.

### 6.6 Hooks de datos

- `frontend/src/hooks/usePadron.ts`: `{ data, loading, error, filtros, setFiltros, refetch }`
  con debounce de búsqueda adentro o en la página; los filtros son estado de la
  página y el hook recibe el objeto ya armado.
- `useLegajoDetalle.ts`: `{ detalle, loading, error, refetch }`.
- `useTiposAdmin.ts`: `{ tipos, loading, error, refetch }`.
- `useBackups.ts`: `{ backups, loading, error, refetch }`.
- Todos online-only con `apiFetch` (401/refresh ya resuelto por `apiFetch`), sin
  snapshot. Los errores se muestran con `role="alert"`.

### 6.7 Deploy (1A)

- `backend/Dockerfile`: multi-stage `mcr.microsoft.com/dotnet/sdk:10.0` (publish
  Release) → `mcr.microsoft.com/dotnet/aspnet:10.0`; instala
  `postgresql-client-16` desde el repo PGDG (para `pg_dump` real); copia el
  publish, EXPOSE 8080, `ENTRYPOINT ["dotnet", "LegajoMinero.Api.dll"]`.
- `Program.cs`: opción `ReverseProxy:TrustAllProxies` (default `false`):
  cuando es `true` limpia `KnownNetworks`/`KnownProxies` de
  `ForwardedHeadersOptions` (el compose la activa porque la API no se publica
  al host). Test backend del flag si es barato; si no, verificación por
  inspección en la validación local.
- `frontend/Dockerfile`: multi-stage `node:22-alpine` (`npm ci` + `npm run
  build`) → `nginx:alpine` con `deploy/nginx.conf` y `dist/`.
- `deploy/nginx.conf`:
  - `client_max_body_size 6M;`
  - server 80 (y bloque 443 comentado/listo para certs montados en
    `/etc/nginx/certs/`): estáticos desde `/usr/share/nginx/html`, fallback SPA
    `try_files $uri $uri/ /index.html`, `location = /sw.js` y
    `location = /manifest.webmanifest` con `Cache-Control: no-cache`,
    assets con hash `immutable`, `location /api/ { proxy_pass http://api:8080; }`
    con `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto` y gzip.
- `docker-compose.yml`: `db` (`postgres:16-alpine`, volumen `pgdata`,
  healthcheck), `api` (build `./backend`, `depends_on db healthy`, env de
  conexión/JWT/Encryption/Seed/Storage (`Storage__DocumentsPath=/var/www/documentos`,
  `Storage__BackupsPath=/var/www/backups`), `Backup__PgDumpPath=/usr/bin/pg_dump`,
  `ReverseProxy__TrustAllProxies=true`, volúmenes persistentes), `web`
  (build `./frontend`, `ports 80:80` y `443:443` comentado, `depends_on api`).
  Variables sensibles desde `.env` (`.env.example` versionado, `.env` al
  `.gitignore`).
- **Validación local (1A)**: `dotnet publish backend/LegajoMinero.Api -c Release`
  OK; `npm run build` OK; correr la API publicada (puerto alternativo con
  `ASPNETCORE_URLS`) + `vite preview` con proxy `/api` (revisar si el proxy de
  `vite.config.ts` aplica a preview; si no, usar `server.proxy` con
  `preview.proxy` o un server estático simple) y smoke test con la herramienta
  Playwright del entorno (NO se agrega Playwright al repo); si no estuviera
  disponible, verificación manual con `vite preview`. `docker compose` no se
  corre en esta máquina (riesgo asumido, documentado en el README de deploy).

### 6.8 Prueba de rendimiento (3a)

- `backend/LegajoMinero.Tests/RendimientoTests.cs`:
  - Un solo `ApiFactory` para el test (DB aislada `legajo_tests_*`).
  - Seed directo: 500 `Usuario` TRABAJADOR (hash de contraseña calculado una vez
    y reutilizado), 6 tipos de documento base, 2.000 `Documento` (4 por
    trabajador, `VALIDADO`, fechas futuras mixtas), usando `AddRange` +
    `SaveChanges`.
  - Warmup de los 3 endpoints (JIT/EF), luego `Stopwatch` por endpoint:
    1. `GET /api/admin/trabajadores?page=1&pageSize=25` (cliente admin)
    2. `GET /api/usuarios/mi-dashboard` (cliente trabajador con documentos)
    3. `GET /api/verificacion/qr/{qrToken}` (cliente anónimo)
  - `Assert.True(ms < 3000, "...")` con el tiempo real en el mensaje.
  - Sin `[Trait]` especial: corre con `dotnet test` (se medirá el tiempo total
    de la suite; si excede lo razonable, se documenta).

### 6.9 Tests frontend

- `PanelRrhh.test.tsx`: métricas, filas de la tabla, búsqueda dispara fetch con
  `busqueda`, filtro por semáforo/activo/pendientes, paginación, export CSV
  (mock de `apiFetchBlob`/fetch → se llama la URL con filtros), imprimir (espía
  `window.print` y verifica la sección de impresión con la tabla filtrada).
- `LegajoDetalle.test.tsx`: carga y muestra datos + historial; validar →
  PATCH y refetch; observar exige motivo y envía `observacionRrhh`;
  baja/reactivar → PATCH estado laboral; notificar → POST; subir delegado →
  POST multipart y refetch.
- `TiposDocumento.test.tsx`: lista incluyendo inactivos, crear, editar, toggle.
- `Backups.test.tsx`: lista y disparo manual.
- `AdminGuard.test.tsx` + `RedireccionPorRol` (admin va a `/admin`, trabajador a
  `/dashboard`, sin sesión a `/login`).
- Patrón: `vi.fn()` para `fetch` con rutas por URL; sin librerías nuevas.

### 6.10 Estructura de archivos

```
frontend/src/
  components/admin/
    AdminGuard.tsx
    AdminLayout.tsx
    RedireccionPorRol.tsx
    MarcaSemaforo.tsx
    TarjetasPadron.tsx
    TablaPadron.tsx
    ModalNotificar.tsx
    ModalObservar.tsx
    ModalCargaDelegada.tsx
    ModalTipoDocumento.tsx
  hooks/
    usePadron.ts
    useLegajoDetalle.ts
    useTiposAdmin.ts
    useBackups.ts
  pages/admin/
    PanelRrhh.tsx
    LegajoDetalle.tsx
    TiposDocumento.tsx
    Backups.tsx
backend/
  Dockerfile
frontend/Dockerfile
deploy/nginx.conf
docker-compose.yml
.env.example
```

### 6.11 Definition of Done

- [ ] `/admin` (padrón), `/admin/trabajadores/:id`, `/admin/tipos`,
      `/admin/backups` funcionando contra el backend real.
- [ ] Login admin redirige a `/admin`; trabajador no accede a `/admin`.
- [ ] Backend: `GET /api/admin/tipos-documento`, filtro `PendientesRevision`,
      búsqueda por especialidad, con tests.
- [ ] `RendimientoTests` verde: los 3 endpoints < 3000 ms con 500/2.000.
- [ ] Tests frontend nuevos verdes + suite completa (backend y frontend) + build.
- [ ] Archivos de deploy escritos; validación local 1A ejecutada y documentada.
- [ ] README actualizado (estado Día 14-15, explicación de deploy local/VPS).
- [ ] Al terminar: preguntar al usuario por las capturas de tesis (punto 4).

## 7. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| `docker compose` no se prueba localmente (no hay Docker) | Archivos revisados contra la spec; validación equivalente publish/build/preview; documentar el paso pendiente en README |
| Test de rendimiento lento (500 hashes de contraseña) | Hash calculado una vez y reutilizado; seed con `AddRange`; medir en el mismo test |
| Filtros en memoria sobre padrón paginado (semáforo/pendientes) ya tienen ese comportamiento | Seguir el patrón existente; el test de filtro usa datos pequeños |
| Tablas anchas en móvil | `overflow-x-auto` en contenedores de tabla |
| `vite preview` sin proxy `/api` | Configurar `preview.proxy` en `vite.config.ts` o servir con el dev server para la validación |
| El panel admin necesita el rol en el usuario | `AuthResponse.Usuario.Rol` ya viaja y se guarda en localStorage; `useAuth().usuario.rol` |

## 8. Lo que queda al implementador

- Límites exactos de `CrearTipoDocumentoRequest` / `ActualizarTipoDocumentoRequest`
  y de `NotificarTrabajadorRequest` al construir los formularios (leer DTOs).
- Endpoint exacto del CSV (`/api/admin/trabajadores/exportar-csv`) y nombre de
  archivo desde `Content-Disposition`.
- Si `vite preview` no toma `server.proxy`, agregar `preview.proxy` en
  `vite.config.ts`.
- Detalles visuales menores (espaciados, badges) siguiendo el estilo existente.
- Preguntar por las capturas de tesis al finalizar.
