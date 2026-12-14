# Parte 5 — Panel RRHH, Deploy y Rendimiento — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir el Panel Web de RRHH (`/admin`) sobre el backend admin existente, cerrar dos huecos del backend, dejar la configuración de deploy lista y validada localmente (sin VPS) y agregar la prueba de rendimiento RNF 03.

**Architecture:** Páginas y componentes nuevos bajo `frontend/src/pages/admin/` y `frontend/src/components/admin/` con hooks de datos online-only (`apiFetch`), guard por rol y redirección por rol en el router. Backend: filtrar el padrón antes de paginar (hoy filtra solo la página), endpoint `GET /api/admin/tipos-documento` con inactivos, opción `ReverseProxy:TrustAllProxies`. Deploy: Dockerfiles multi-stage + `deploy/nginx.conf` + `docker-compose.yml`, validado localmente con publish + build + `vite preview`.

**Tech Stack:** React 19, Vite, TypeScript, Tailwind 4, shadcn/ui, Vitest + Testing Library; ASP.NET Core 10, EF Core, PostgreSQL 16, xUnit; Docker/nginx (archivos, sin ejecutar Docker local).

**Spec:** `docs/superpowers/specs/2026-12-14-parte-5-panel-rrhh-deploy-cierre-design.md` (autoridad: `specs/PARTE_5_PANEL_RRHH_DEPLOY_DONWEB_Y_CIERRE.md`)

## Global Constraints

- Rama de trabajo: `feat/parte-5-panel-rrhh`. Al cerrar cada día/sesión: suites verdes → commit → push rama → `git checkout main; git merge --ff-only feat/parte-5-panel-rrhh; git push origin main; git checkout feat/parte-5-panel-rrhh`.
- Frontend: **sin dependencias npm nuevas**. UI en español, hora `America/Argentina/San_Juan`, color primario `#0f2e5a`.
- Validaciones cliente: archivo ≤ 5 MB, solo JPG/PNG/PDF (`validarArchivo` de `@/hooks/useDocumentos`); fecha de vencimiento ≥ hoy (`obtenerHoyEnSanJuan` de `@/lib/semaforo`).
- Backend: tests requieren PostgreSQL en `localhost:5433` (`powershell -ExecutionPolicy Bypass -File scripts/start-local-db.ps1`). `ProblemDetails` (`detail`/`errors`) ya lo parsea `apiFetch`.
- Paginación del padrón: `PadronQuery.Page` ≥ 1, `PageSize` clamp 1..100 (`PadronService`).
- `GET /api/tipos-documento` (trabajador) sigue devolviendo solo activos; **no modificarlo**.
- Deploy (decisión 1A): archivos listos, sin `docker compose up` local (Docker no instalado); validación local = `dotnet publish -c Release` + `npm run build` + API publicada + `vite preview` + smoke con Playwright del entorno (no agregar Playwright al repo).
- Al finalizar el plan: preguntar al usuario por las capturas de tesis (punto 4 del brainstorming) — no hacerlas salvo confirmación.

## Review Focus

1. **Filtro por semáforo/pendientes con padrón de más de una página** → debe filtrar todo el padrón y paginar el resultado filtrado (hoy `ListarTrabajadoresAsync` filtra en memoria después de `Skip/Take`). Test en Task 1.
2. **Token vencido sin refresh en el panel admin** → el hook muestra `Sesión expirada` y `loading:false`, nunca spinner eterno. Test en Task 5.
3. **Panel admin sin red** → mensaje claro `Sin conexión a internet`, sin datos viejos ni spinner. Test en Task 5.
4. **Búsqueda por especialidad o con acentos/espacios** → el backend encuentra por especialidad y el query string se codifica bien. Tests en Task 1 y Task 4.
5. **Tipos inactivos** → el admin los lista con badge Inactivo y puede reactivarlos; `GET /api/tipos-documento` del trabajador sigue ocultándolos. Tests en Task 2 y Task 9.

---

### Task 1: Backend — padrón: filtros antes de paginar + pendientes + búsqueda por especialidad

**Files:**
- Modify: `backend/LegajoMinero.Api/Application/DTOs/AdminDtos.cs` (`PadronQuery`)
- Modify: `backend/LegajoMinero.Api/Application/Services/PadronService.cs` (`ListarTrabajadoresAsync`, `ExportarCsvAsync`)
- Test: `backend/LegajoMinero.Tests/AdminPadronFlowTests.cs`

**Interfaces:**
- Consumes: `PadronQuery`, `PadronResponse`, `TrabajadorPadronResponse`, `CalcularYMappear`/`Calcular` (privados existentes), `SeedTipo`, `SeedWorker`, `SeedDocumento`, `CreateAdminClientAsync`.
- Produces: `PadronQuery.PendientesRevision` (`bool?`); `ListarTrabajadoresAsync(PadronQuery, CancellationToken)` con filtros sobre todo el padrón y `TotalItems` = cantidad filtrada; `ExportarCsvAsync(PadronQuery, CancellationToken)` con los mismos filtros; búsqueda por `NombreCompleto`, `Dni` o `Especialidad`.

- [ ] **Step 1: Agregar tests que fallan en `AdminPadronFlowTests.cs`**

```csharp
[Fact]
public async Task Admin_FiltraPorSemaforoEnTodoElPadronAntesDePaginar()
{
    using var factory = new ApiFactory();
    var tipo = factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
    for (var i = 1; i <= 25; i++)
        factory.SeedWorker($"10{i:000000}", $"A-rojo-{i:00}");           // sin docs → ROJO
    for (var i = 1; i <= 5; i++)
    {
        var w = factory.SeedWorker($"20{i:000000}", $"Z-verde-{i:00}");
        factory.SeedDocumento(w.IdUsuario, tipo.IdTipoDocumento,
            DateOnly.FromDateTime(DateTime.UtcNow.AddDays(40)));          // VERDE
    }

    using var admin = await factory.CreateAdminClientAsync();
    var padron = await admin.GetFromJsonAsync<PadronResponse>(
        "/api/admin/trabajadores?page=1&pageSize=10&estadoSemaforo=VERDE");

    Assert.NotNull(padron);
    Assert.Equal(5, padron!.TotalItems);
    Assert.Equal(5, padron.Items.Count);
    Assert.All(padron.Items, x => Assert.Equal("VERDE", x.Semaforo));
}

[Fact]
public async Task Admin_FiltraPendientesDeRevision()
{
    using var factory = new ApiFactory();
    var tipo = factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
    var pendiente = factory.SeedWorker("31111111", "Pendiente Uno");
    var validado = factory.SeedWorker("32222222", "Validado Dos");
    factory.SeedDocumento(pendiente.IdUsuario, tipo.IdTipoDocumento,
        DateOnly.FromDateTime(DateTime.UtcNow.AddDays(40)), EstadoRevision.PENDIENTE);
    factory.SeedDocumento(validado.IdUsuario, tipo.IdTipoDocumento,
        DateOnly.FromDateTime(DateTime.UtcNow.AddDays(40)), EstadoRevision.VALIDADO);

    using var admin = await factory.CreateAdminClientAsync();
    var padron = await admin.GetFromJsonAsync<PadronResponse>(
        "/api/admin/trabajadores?pendientesRevision=true");

    Assert.NotNull(padron);
    Assert.Equal(1, padron!.TotalItems);
    Assert.Equal("Pendiente Uno", padron.Items[0].NombreCompleto);
}

[Fact]
public async Task Admin_BuscaPorEspecialidad()
{
    using var factory = new ApiFactory();
    factory.SeedWorker("33333333", "Con Especialidad"); // SeedWorker setea Especialidad = "Operador"

    using var admin = await factory.CreateAdminClientAsync();
    var padron = await admin.GetFromJsonAsync<PadronResponse>(
        "/api/admin/trabajadores?busqueda=Operador");

    Assert.NotNull(padron);
    Assert.Equal(1, padron!.TotalItems);
    Assert.Equal("33333333", padron.Items[0].Dni);
}

[Fact]
public async Task Admin_CsvRespetaFiltroPendientes()
{
    using var factory = new ApiFactory();
    var tipo = factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
    var pendiente = factory.SeedWorker("34444444", "Pendiente Csv");
    var validado = factory.SeedWorker("35555555", "Validado Csv");
    factory.SeedDocumento(pendiente.IdUsuario, tipo.IdTipoDocumento,
        DateOnly.FromDateTime(DateTime.UtcNow.AddDays(40)), EstadoRevision.PENDIENTE);
    factory.SeedDocumento(validado.IdUsuario, tipo.IdTipoDocumento,
        DateOnly.FromDateTime(DateTime.UtcNow.AddDays(40)), EstadoRevision.VALIDADO);

    using var admin = await factory.CreateAdminClientAsync();
    var csv = await admin.GetStringAsync(
        "/api/admin/trabajadores/exportar-csv?pendientesRevision=true");

    Assert.Contains("34444444", csv);
    Assert.DoesNotContain("35555555", csv);
}
```

(Usar `using LegajoMinero.Api.Domain.Enums;` si falta para `EstadoRevision`.)

- [ ] **Step 2: Correr los tests para verificar que fallan**

Run: `cd backend; dotnet test LegajoMinero.Tests --filter "FullyQualifiedName~AdminPadronFlowTests"`
Expected: los 4 tests nuevos fallan (el de paginar devuelve 0 items VERDE; el de pendientes/CSV compila por `PendientesRevision`? Si no compila por la propiedad nueva, agregar primero `public bool? PendientesRevision { get; set; }` a `PadronQuery` y volver a correr para ver el fallo de comportamiento).

- [ ] **Step 3: Implementar**

En `PadronQuery` agregar:
```csharp
public bool? PendientesRevision { get; set; }
```
En `ListarTrabajadoresAsync` (`PadronService`):
- En la búsqueda, sumar `|| (u.Especialidad != null && u.Especialidad.Contains(busqueda))`.
- Quitar `Skip/Take` de la consulta EF: traer todos los usuarios de `queryBase` con `OrderBy(NombreCompleto).ThenBy(IdUsuario).Include(Documentos).ThenInclude(TipoDocumento)`.
- Mapear con `CalcularYMappear`, aplicar en memoria `EstadoSemaforo` y `PendientesRevision == true → Contadores.Pendientes > 0`.
- `var totalItems = filtrados.Count;` y devolver `filtrados.Skip((page - 1) * pageSize).Take(pageSize).ToList()`.

En `ExportarCsvAsync`:
- Misma búsqueda ampliada a `Especialidad`.
- Después de `EstadoSemaforo`, aplicar `if (query.PendientesRevision == true) calculados = calculados.Where(x => x.Contadores.Pendientes > 0).ToList();`

- [ ] **Step 4: Correr los tests para verificar que pasan**

Run: `cd backend; dotnet test LegajoMinero.Tests --filter "FullyQualifiedName~AdminPadronFlowTests"`
Expected: PASS todos (los nuevos + los existentes del archivo).

- [ ] **Step 5: Commit**

```bash
git add backend/LegajoMinero.Api/Application/DTOs/AdminDtos.cs backend/LegajoMinero.Api/Application/Services/PadronService.cs backend/LegajoMinero.Tests/AdminPadronFlowTests.cs
git commit -m "fix(backend): filtros de padrón (semaforo, pendientes, especialidad) sobre todo el padrón antes de paginar"
```

---

### Task 2: Backend — `GET /api/admin/tipos-documento` (todos, con `Activo`)

**Files:**
- Modify: `backend/LegajoMinero.Api/Application/DTOs/AdminDtos.cs`
- Modify: `backend/LegajoMinero.Api/Application/Services/TipoDocumentoService.cs`
- Modify: `backend/LegajoMinero.Api/Controllers/AdminTiposDocumentoController.cs`
- Test: `backend/LegajoMinero.Tests/AdminTiposDocumentoFlowTests.cs`

**Interfaces:**
- Consumes: `TipoDocumentoService`, `SeedTipo("...", activo: false)`, `CreateAdminClientAsync`, `CreateWorkerClientAsync`.
- Produces: `TipoDocumentoAdminResponse(int IdTipoDocumento, string Nombre, string? Descripcion, bool Obligatorio, int DiasAviso, bool Activo)`; `TipoDocumentoService.ListarTodosAsync(CancellationToken)`; `GET /api/admin/tipos-documento` → `200 IReadOnlyList<TipoDocumentoAdminResponse>` (403 para no admin).

- [ ] **Step 1: Tests que fallan en `AdminTiposDocumentoFlowTests.cs`**

```csharp
[Fact]
public async Task Admin_ListaTiposIncluyendoInactivos()
{
    using var factory = new ApiFactory();
    factory.SeedTipo("Examen Médico", obligatorio: true, activo: true);
    factory.SeedTipo("Tipo Viejo", obligatorio: false, activo: false);

    using var admin = await factory.CreateAdminClientAsync();
    var tipos = await admin.GetFromJsonAsync<List<TipoDocumentoAdminResponse>>("/api/admin/tipos-documento");

    Assert.NotNull(tipos);
    Assert.Equal(2, tipos!.Count);
    Assert.Contains(tipos, t => t.Nombre == "Tipo Viejo" && !t.Activo);
    Assert.Contains(tipos, t => t.Nombre == "Examen Médico" && t.Activo);
}

[Fact]
public async Task Trabajador_NoPuedeListarTiposAdmin()
{
    using var factory = new ApiFactory();
    using var worker = await factory.CreateWorkerClientAsync();

    var response = await worker.GetAsync("/api/admin/tipos-documento");

    Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
}
```

- [ ] **Step 2: Verificar que fallan** (`/api/admin/tipos-documento` no existe → 405/404 y el tipo no compila).

Run: `cd backend; dotnet test LegajoMinero.Tests --filter "FullyQualifiedName~AdminTiposDocumentoFlowTests"`

- [ ] **Step 3: Implementar**
- DTO en `AdminDtos.cs` (record posicional con esos 6 campos).
- `TipoDocumentoService.ListarTodosAsync`: `_db.TiposDocumento.AsNoTracking().OrderBy(t => t.Nombre).Select(...)` → `List<TipoDocumentoAdminResponse>`.
- En `AdminTiposDocumentoController`: `[HttpGet] public async Task<IActionResult> Listar(CancellationToken cancellationToken)` → `Ok(await _tipos.ListarTodosAsync(cancellationToken))`.

- [ ] **Step 4: Verificar que pasan** + suite backend completa.

- [ ] **Step 5: Commit**

```bash
git add backend/
git commit -m "feat(backend): GET /api/admin/tipos-documento con todos los tipos (incluye inactivos y Activo)"
```

---

### Task 3: Backend — test de rendimiento (500 trabajadores / 2.000 documentos, < 3 s)

**Files:**
- Create: `backend/LegajoMinero.Tests/RendimientoTests.cs`

**Interfaces:**
- Consumes: `ApiFactory`, `SeedTipo`, `CreateAdminClientAsync`, `CreateWorkerWithAuthAsync`, `AppDbContext`, `IPasswordHasher<Usuario>` (patrón de `TestHelpers.SeedWorker`/`SeedDocumento`).
- Produces: `RendimientoTests.EndpointsCriticos_RespondenBajoTresSegundos_Con500TrabajadoresY2000Documentos` (clase con un `[Fact]`).

- [ ] **Step 1: Escribir el test**

Estructura:
1. `using var factory = new ApiFactory();`
2. Crear 4 tipos obligatorios con `factory.SeedTipo($"Tipo {i}", obligatorio: true, diasAviso: 15)`.
3. En un scope (`factory.Services.CreateScope()`), con `AppDbContext` e `IPasswordHasher<Usuario>`:
   - `var hash = hasher.HashPassword(new Usuario(), "ClaveSegura123");` (una sola vez).
   - 500 `Usuario` con `Rol = RolUsuario.TRABAJADOR`, `Dni = (10000000 + i).ToString()`, `Email = $"perf-{i}@test.com"`, `QrToken = Guid.NewGuid()`, `NombreCompleto = $"Perf {i:000}"`, `Telefono = "2641234567"`, `Especialidad = "Operador"`, `Activo = true`, `RecibirAlertasEmail = true`, `FechaRegistro = DateTime.UtcNow`, `ConsentimientoDatosFecha = DateTime.UtcNow`, `ContrasenaHash = hash`. `db.Usuarios.AddRange` + `SaveChangesAsync`.
   - 2.000 `Documento` (4 por usuario: `IdTipoDocumento` ciclando los 4 tipos, `SubidoPorId = usuario.IdUsuario`, `NombreArchivo = "perf.pdf"`, `RutaArchivo = $"perf/{Guid.NewGuid():N}.pdf"`, `TieneVencimiento = true`, `FechaVencimiento = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(60 + i % 300))`, `FechaCarga = FechaActualizacion = DateTime.UtcNow`, `Estado = EstadoDocumento.VIGENTE`, `EstadoRevision = EstadoRevision.VALIDADO`). `AddRange` + `SaveChangesAsync`.
4. Clientes: `using var admin = await factory.CreateAdminClientAsync();`, `var (workerClient, workerAuth) = await factory.CreateWorkerWithAuthAsync(); using (workerClient) { ... }`, `using var anon = factory.CreateClient();`.
5. Helper local `MedirAsync(HttpClient client, string url)` con `Stopwatch`: hace `GetAsync`, aserta `IsSuccessStatusCode`, devuelve milisegundos.
6. Warmup (una llamada a cada endpoint, sin medir) y luego medir:
   - admin → `/api/admin/trabajadores?page=1&pageSize=25`
   - worker → `/api/usuarios/mi-dashboard`
   - anon → `/api/verificacion/qr/{workerAuth.Usuario.QrToken}`
7. `Assert.True(ms < 3000, $"<url> tardó {ms} ms");` para cada uno.

- [ ] **Step 2: Correrlo**

Run: `cd backend; dotnet test LegajoMinero.Tests --filter "FullyQualifiedName~RendimientoTests"`
Expected: PASS. Anotar en el ledger el tiempo de cada endpoint y el total del test.

- [ ] **Step 3: Ajustar si falla por datos/seed (no por lentitud):** el seed debe ir directo por `DbContext` (no por API); el hash se calcula una vez.

- [ ] **Step 4: Commit**

```bash
git add backend/LegajoMinero.Tests/RendimientoTests.cs
git commit -m "test(backend): rendimiento RNF 03 - 500 trabajadores y 2000 documentos, los 3 endpoints criticos bajo 3s"
```

---

### Task 4: Frontend — tipos admin y helpers (`padronQueryString`, `descargarBlob`)

**Files:**
- Modify: `frontend/src/types/index.ts`
- Create: `frontend/src/lib/adminQueries.ts`
- Create: `frontend/src/lib/descargas.ts`
- Test: `frontend/src/lib/adminQueries.test.ts`, `frontend/src/lib/descargas.test.ts`

**Interfaces:**
- Produces (types): `ContadoresDocumentos { vigentes; proximos; vencidos; pendientes; observados; faltantes }`, `TrabajadorPadron { idUsuario; nombreCompleto; dni; especialidad?; email; telefono; activo; rol; semaforo: EstadoVerificado; motivo?; contadores: ContadoresDocumentos; ultimoAcceso? }`, `PadronMetricas { total; totalVerde; totalAmarillo; totalRojo; totalInactivos }`, `PadronResponse { items: TrabajadorPadron[]; page; pageSize; totalItems; metricas: PadronMetricas }`, `VerificacionResumen { idVerificacion; metodo; estadoVerificado: EstadoVerificado; fechaVerificacion; idDocumento?; documentoNombre?; verificadorNombre?; ipVerificador? }`, `LegajoDetalle { idUsuario; nombreCompleto; dni; email; telefono; especialidad?; activo; rol; fechaRegistro; ultimoAcceso?; semaforo: EstadoVerificado; motivo?; contadores: ContadoresDocumentos; documentos: Documento[]; documentosFaltantes: TipoDocumento[]; ultimasVerificaciones: VerificacionResumen[] }`, `TipoDocumentoAdmin extends TipoDocumento { activo: boolean }`, `Backup { idBackup; fechaBackup; tamanoMb; tipoBackup; exitoso; nombreArchivo }`.
- Produces: `padronQueryString(params: PadronParams): string` y `descargarBlob(blob: Blob, nombreArchivo: string): void`.

```ts
// frontend/src/lib/adminQueries.ts
export interface PadronParams {
  page?: number;
  pageSize?: number;
  busqueda?: string;
  estadoSemaforo?: EstadoVerificado;
  activo?: boolean;
  pendientesRevision?: boolean;
}
export function padronQueryString(params: PadronParams): string
```
Reglas: `URLSearchParams`; ignora `undefined` y `busqueda` vacía; `activo=false` y `pendientesRevision=false` se incluyen si están definidos; sin `?` inicial.

```ts
// frontend/src/lib/descargas.ts
export function descargarBlob(blob: Blob, nombreArchivo: string): void
```
Crea `URL.createObjectURL(blob)`, un `<a download=nombreArchivo href=url>`, `.click()`, `URL.revokeObjectURL(url)`.

- [ ] **Step 1: Tests que fallan**

`adminQueries.test.ts`:
```ts
it('construye query con page, pageSize, busqueda codificada y filtros', () => {
  const qs = padronQueryString({
    page: 2, pageSize: 25, busqueda: 'Juan Pérez',
    estadoSemaforo: 'VERDE', activo: false, pendientesRevision: true,
  });
  expect(qs).toBe('page=2&pageSize=25&busqueda=Juan+P%C3%A9rez&estadoSemaforo=VERDE&activo=false&pendientesRevision=true');
});
it('omite undefined y busqueda vacía', () => {
  expect(padronQueryString({ page: 1, pageSize: 25, busqueda: '  ' , estadoSemaforo: undefined }))
    .toBe('page=1&pageSize=25');
});
```
`descargas.test.ts`: stub de `URL.createObjectURL`/`revokeObjectURL` y `HTMLAnchorElement.prototype.click` con `vi.fn()`; llama `descargarBlob(new Blob(['x']), 'nomina.csv')`; aserta createObjectURL llamado con el blob, revoke llamado y click llamado una vez.

- [ ] **Step 2: Verificar que fallan** (módulos no existen).

Run: `cd frontend; npm run test -- --run src/lib/adminQueries.test.ts src/lib/descargas.test.ts`

- [ ] **Step 3: Implementar** tipos + helpers.

- [ ] **Step 4: Verificar que pasan** + `npm run build` (tsc tipa).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/types/index.ts frontend/src/lib/adminQueries.ts frontend/src/lib/adminQueries.test.ts frontend/src/lib/descargas.ts frontend/src/lib/descargas.test.ts
git commit -m "feat(frontend): tipos admin, padronQueryString y descargarBlob con tests"
```

---

### Task 5: Frontend — hooks admin (`usePadron`, `useLegajoDetalle`, `useTiposAdmin`, `useBackups`)

**Files:**
- Create: `frontend/src/hooks/usePadron.ts`, `useLegajoDetalle.ts`, `useTiposAdmin.ts`, `useBackups.ts`
- Test: `frontend/src/hooks/usePadron.test.ts`, `useLegajoDetalle.test.ts`, `useTiposAdmin.test.ts`, `useBackups.test.ts`

**Interfaces:**
- Consumes: `apiFetch` de `@/lib/apiClient`, `padronQueryString`, tipos de Task 4.
- Produces:
  - `usePadron(params: PadronParams): { data: PadronResponse | null; loading: boolean; error: string | null; refetch: () => Promise<void> }` — GET `/api/admin/trabajadores?${padronQueryString(params)}`; re-fetch cuando cambia el query string serializado.
  - `useLegajoDetalle(id: number | undefined): { detalle: LegajoDetalle | null; loading: boolean; error: string | null; refetch: () => Promise<void> }` — si `id` es `undefined` o `NaN`: `error = 'Trabajador inválido'`, `loading = false`, sin fetch. GET `/api/admin/trabajadores/${id}`.
  - `useTiposAdmin(): { tipos: TipoDocumentoAdmin[]; loading: boolean; error: string | null; refetch: () => Promise<void> }` — GET `/api/admin/tipos-documento`.
  - `useBackups(): { backups: Backup[]; loading: boolean; error: string | null; refetch: () => Promise<void> }` — GET `/api/admin/backups`.
  - Todos: `loading` inicia `true`, siempre pasa a `false` en `finally`; error = `e instanceof Error ? e.message : '<mensaje por defecto>'`.

- [ ] **Step 1: Tests que fallan**
  - `usePadron.test.ts`: (a) llama la URL con query (`?page=1&pageSize=25&estadoSemaforo=VERDE`) y expone `data.metricas.total`; (b) al cambiar `params` (rerender con otro `page`) vuelve a pedir `page=2`; (c) 401 sin `refreshToken` en localStorage → `error === 'Sesión expirada'`, `loading === false`; (d) fetch rechaza `TypeError('fetch failed')` → `error === 'Sin conexión a internet'`, `loading === false`; (e) 500 ProblemDetails `{ detail: 'Error interno' }` → `error === 'Error interno'`.
  - `useLegajoDetalle.test.ts`: carga `/api/admin/trabajadores/7`; `id` undefined → error `Trabajador inválido` sin llamar a fetch.
  - `useTiposAdmin.test.ts`: carga `/api/admin/tipos-documento` y expone el array.
  - `useBackups.test.ts`: carga `/api/admin/backups` y expone el array.
  - Patrón: `globalThis.fetch = vi.fn()` por URL; `renderHook` directo (sin providers).

- [ ] **Step 2: Verificar que fallan** (`npm run test -- --run src/hooks/usePadron.test.ts src/hooks/useLegajoDetalle.test.ts src/hooks/useTiposAdmin.test.ts src/hooks/useBackups.test.ts`).

- [ ] **Step 3: Implementar** los 4 hooks (mismo patrón que `useAlertas`/`useDocumentos`: `useCallback` para `refetch`, `useEffect`, cleanup con flag `cancelado`).

- [ ] **Step 4: Verificar que pasan** + `npm run build`.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/hooks/usePadron.ts frontend/src/hooks/usePadron.test.ts frontend/src/hooks/useLegajoDetalle.ts frontend/src/hooks/useLegajoDetalle.test.ts frontend/src/hooks/useTiposAdmin.ts frontend/src/hooks/useTiposAdmin.test.ts frontend/src/hooks/useBackups.ts frontend/src/hooks/useBackups.test.ts
git commit -m "feat(frontend): hooks admin usePadron, useLegajoDetalle, useTiposAdmin y useBackups"
```

---

### Task 6: Frontend — `AdminGuard`, `RedireccionPorRol`, `AdminLayout`, `MarcaSemaforo`

**Files:**
- Create: `frontend/src/components/admin/AdminGuard.tsx`, `RedireccionPorRol.tsx`, `AdminLayout.tsx`, `MarcaSemaforo.tsx`
- Test: `frontend/src/components/admin/AdminGuard.test.tsx`, `RedireccionPorRol.test.tsx`, `AdminLayout.test.tsx`

**Interfaces:**
- Consumes: `useAuth()` (`isAuthenticated`, `usuario`, `logout`), `react-router-dom` (`Navigate`, `NavLink`, `Outlet`, `useNavigate`).
- Produces:
  - `AdminGuard({ children }: { children: ReactNode })` — `!isAuthenticated` → `<Navigate to="/login" replace />`; `usuario?.rol !== 'ADMINISTRADOR'` → `<Navigate to="/dashboard" replace />`; si no, `children`.
  - `RedireccionPorRol({ children }: { children: ReactNode })` — `usuario?.rol === 'ADMINISTRADOR'` → `<Navigate to="/admin" replace />`; si no, `children`.
  - `AdminLayout()` — header azul `#0f2e5a` con texto `Legajo Minero — Panel RRHH`, nombre del usuario, botón `Cerrar sesión` (`logout()` y `navigate('/login', { replace: true })`), nav con `NavLink`: `Padrón` → `/admin` (`end`), `Tipos de documento` → `/admin/tipos`, `Backups` → `/admin/backups`; `<main><Outlet /></main>`.
  - `MarcaSemaforo({ semaforo }: { semaforo: EstadoVerificado })` — `<span data-testid="marca-semaforo">` con etiqueta `Verde` / `Amarillo` / `Rojo` y clases `bg-green-100 text-green-700` / `bg-amber-100 text-amber-700` / `bg-red-100 text-red-700`.

- [ ] **Step 1: Tests que fallan**
  - `AdminGuard.test.tsx` (MemoryRouter con `/admin` → guard + `<div>contenido admin</div>`, `/login` → `página de login`, `/dashboard` → `página dashboard`; `AuthProvider`; localStorage `accessToken` + `usuario` con rol): admin → `contenido admin`; trabajador → `página dashboard`; sin token → `página de login`.
  - `RedireccionPorRol.test.tsx`: admin en `/` con hijo `inicio trabajador` → muestra `panel admin` (ruta `/admin` mock); trabajador → `inicio trabajador`.
  - `AdminLayout.test.tsx`: con sesión, renderiza los 3 links de nav (`Padrón`, `Tipos de documento`, `Backups`); click en `Cerrar sesión` (con `refreshToken` en localStorage y fetch mock 204 para `/api/auth/logout`) → llama `/api/auth/logout`, limpia tokens y navega a login.

- [ ] **Step 2: Verificar que fallan** (`npm run test -- --run src/components/admin`).

- [ ] **Step 3: Implementar** los 4 componentes.

- [ ] **Step 4: Verificar que pasan** + `npm run build`.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/admin/
git commit -m "feat(frontend): AdminGuard, RedireccionPorRol, AdminLayout y MarcaSemaforo"
```

---

### Task 7: Frontend — página Padrón (`PanelRrhh`) con métricas, filtros, tabla, CSV e impresión

**Files:**
- Create: `frontend/src/components/admin/TarjetasPadron.tsx`, `TablaPadron.tsx`
- Create: `frontend/src/pages/admin/PanelRrhh.tsx`
- Modify: `frontend/src/index.css` (reglas `@media print` si hacen falta)
- Test: `frontend/src/pages/admin/PanelRrhh.test.tsx`

**Interfaces:**
- Consumes: `usePadron`, `padronQueryString`, `descargarBlob`, `apiFetchBlob`/`apiFetch`, `MarcaSemaforo`, tipos de Task 4.
- Produces:
  - `TarjetasPadron({ metricas: PadronMetricas })` — 4 cards con `data-testid`: `tarjeta-total`, `tarjeta-verde` (Aptos), `tarjeta-amarillo` (En atención), `tarjeta-rojo` (No aptos; si `totalInactivos > 0` incluye texto `({n} inactivos)`).
  - `TablaPadron({ items }: { items: TrabajadorPadron[] })` — tabla con columnas Nombre (avatar iniciales + nombre), DNI, Especialidad, Semáforo (`MarcaSemaforo`), Documentos (`{vigentes} / {pendientes} / {vencidos}`), Estado (`Activo`/`Baja`), y link `Ver legajo` → `/admin/trabajadores/{idUsuario}`; filas `data-testid="fila-padron"`.
  - `PanelRrhh()` (default export) — estado: `filtroRapido: 'todos' | 'verde' | 'amarillo' | 'rojo' | 'pendientes' | 'inactivos'`, `busquedaInput`, `busqueda` (debounce 300 ms), `page`; `params` para `usePadron` con `pageSize: 25`; card header `Panel de RRHH` + subtítulo `Padrón de trabajadores`; buscador label `Buscar` (placeholder `DNI, nombre o especialidad`); chips `Todos`, `Verde`, `Amarillo`, `Rojo`, `Pendientes de revisión`, `Inactivos`; botones `Exportar nómina CSV` e `Imprimir / Exportar PDF`; paginación `Anterior`/`Siguiente` + texto `Página {page} de {totalPaginas} ({totalItems} trabajadores)`; cualquier cambio de filtro/búsqueda vuelve a página 1.
  - CSV: `apiFetchBlob('/api/admin/trabajadores/exportar-csv?' + padronQueryString({ busqueda, estadoSemaforo, activo, pendientesRevision }))` → `descargarBlob(blob, 'nomina.csv')`.
  - PDF: `imprimirNomina()` recorre páginas (`pageSize: 100`, tope 50) con los filtros actuales hasta `totalItems`, guarda `nominaImpresion: TrabajadorPadron[]`, y un `useEffect` sobre `nominaImpresion` llama `window.print()`. Sección `data-testid="nomina-impresion"` con clase `hidden print:block`: título `Nómina de trabajadores`, fecha/hora San Juan (`formatearFechaHora(new Date().toISOString())`) y tabla (Nombre, DNI, Especialidad, Semáforo, Vigentes, Pendientes, Vencidos, Estado laboral). El contenido de pantalla va en un contenedor `print:hidden`. Mientras prepara: texto `Preparando nómina…`.

- [ ] **Step 1: Tests que fallan en `PanelRrhh.test.tsx`** (mock de `fetch` por URL; `MemoryRouter`)
  1. `muestra tarjetas y filas del padrón`: métricas `{ total: 10, totalVerde: 6, totalAmarillo: 2, totalRojo: 2, totalInactivos: 1 }` y 2 items → `tarjeta-total` contiene `10`, `tarjeta-rojo` contiene `1 inactivo`; `fila-padron` con nombre/DNI/especialidad; link `Ver legajo` con href `/admin/trabajadores/1`.
  2. `la búsqueda con debounce envía busqueda`: escribir `Smith` en `Buscar` → waitFor fetch con `busqueda=Smith` (timeout 2000 ms) y `page=1`.
  3. `filtros rápidos envían los parámetros`: click `Verde` → URL con `estadoSemaforo=VERDE`; click `Pendientes de revisión` → `pendientesRevision=true` y sin `estadoSemaforo`; click `Inactivos` → `activo=false`; click `Todos` → sin filtros.
  4. `paginación`: respuesta page 1 con `totalItems: 60` → texto `Página 1 de 3 (60 trabajadores)`, `Anterior` disabled; click `Siguiente` → fetch con `page=2`.
  5. `exportar CSV`: stub `URL.createObjectURL`/`revokeObjectURL` y `HTMLAnchorElement.prototype.click`; click `Exportar nómina CSV` → fetch a `/api/admin/trabajadores/exportar-csv?...` con los filtros activos (p. ej. `estadoSemaforo=VERDE`), click del anchor llamado y `download` = `nomina.csv`.
  6. `imprimir PDF`: `window.print = vi.fn()`; mock: `page=1&pageSize=100` → 100 items `totalItems: 120`, `page=2&pageSize=100` → 20 items; click `Imprimir / Exportar PDF` → `window.print` llamado; `nomina-impresion` contiene ítems de ambas páginas y no los que no matchean el filtro.

- [ ] **Step 2: Verificar que fallan** (`npm run test -- --run src/pages/admin/PanelRrhh.test.tsx`).

- [ ] **Step 3: Implementar** `TarjetasPadron.tsx`, `TablaPadron.tsx`, `PanelRrhh.tsx` y lo necesario en `index.css`.

- [ ] **Step 4: Verificar que pasan** + `npm run build`.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/admin/TarjetasPadron.tsx frontend/src/components/admin/TablaPadron.tsx frontend/src/pages/admin/PanelRrhh.tsx frontend/src/pages/admin/PanelRrhh.test.tsx frontend/src/index.css
git commit -m "feat(frontend): panel RRHH - padrón con métricas, filtros, paginación, export CSV y nómina imprimible"
```

---

### Task 8: Frontend — Detalle del legajo (`LegajoDetalle`) + modales

**Files:**
- Create: `frontend/src/pages/admin/LegajoDetalle.tsx`
- Create: `frontend/src/components/admin/ModalNotificar.tsx`, `ModalObservar.tsx`, `ModalCargaDelegada.tsx`
- Test: `frontend/src/pages/admin/LegajoDetalle.test.tsx`

**Interfaces:**
- Consumes: `useLegajoDetalle`, `apiFetch`, `VisorArchivo` (`@/components/documentos/VisorArchivo`), `MarcaSemaforo`, `validarArchivo` (`@/hooks/useDocumentos`), `obtenerHoyEnSanJuan` (`@/lib/semaforo`), `formatearFecha`/`formatearFechaHora` (`@/lib/utils`), `useParams`, `useNavigate`.
- Produces:
  - `ModalNotificar({ onCerrar, onEnviar }: { onCerrar: () => void; onEnviar: (mensaje: string) => Promise<boolean> })` — textarea label `Mensaje` (max 1000), vacío → `Escribí un mensaje.`, botón `Enviar notificación`, título `Enviar notificación`.
  - `ModalObservar({ onCerrar, onConfirmar }: { onCerrar: () => void; onConfirmar: (motivo: string) => Promise<boolean> })` — textarea label `Motivo de la observación` (max 500), vacío → `El motivo es obligatorio.`, botón `Confirmar observación`, título `Observar documento`.
  - `ModalCargaDelegada({ tipo, documentoActual, onCerrar, onSubir }: { tipo: { idTipoDocumento: number; nombre: string }; documentoActual?: Documento; onCerrar: () => void; onSubir: (datos: { idTipoDocumento: number; archivo: File; tieneVencimiento: boolean; fechaVencimiento?: string; descripcion?: string }) => Promise<boolean> })` — título `Subir documento por RRHH` + nombre del tipo; campos: checkbox `Documento sin fecha de vencimiento`, `Fecha de vencimiento` (min=hoy, obligatoria si no sin vencimiento, error `La fecha de vencimiento no puede ser anterior a hoy.`), `Archivo` (accept `.jpg,.jpeg,.png,.pdf`, obligatorio, `validarArchivo`), `Descripción (opcional)`; botón `Revisar y confirmar` → resumen (tipo, archivo, vencimiento con `formatearFecha`) → botón `Confirmar carga`.
  - `LegajoDetalle()` (default export): `id = Number(useParams().id)`; estados loading/error; encabezado (`data-testid="detalle-trabajador"`) con nombre, DNI, email, teléfono, especialidad, `Activo`/`Baja`, `MarcaSemaforo` + motivo; botón `Dar de baja` / `Reactivar` → `window.confirm('¿Cambiar el estado laboral del trabajador?')` → `PATCH /api/admin/trabajadores/{id}/estado-laboral` body `{ activo: !detalle.activo }` → `refetch()`; botón `Enviar notificación` → `ModalNotificar` → `POST /api/admin/trabajadores/{id}/notificar` `{ mensaje }` → cierre + texto `Notificación enviada` (`role="status"`).
  - Sección `data-testid="documentos-cargados"` (filas `data-testid="documento-admin"`): tipo, vencimiento, badge de vigencia (`Vigente`/`Próximo`/`Vencido`) y revisión (`En revisión`/`Observado`), observación si hay; botones `Ver archivo` (abre `VisorArchivo`), `Validar` → `PATCH /api/admin/documentos/{idDocumento}/revisar` `{ estadoRevision: 'VALIDADO' }` → refetch; `Observar` → `ModalObservar` → PATCH `{ estadoRevision: 'OBSERVADO', observacionRrhh: motivo }` → refetch; `Subir / Actualizar` → `ModalCargaDelegada` con `tipo` = { idTipoDocumento, nombre: tipoNombre } y `documentoActual`.
  - Sección `data-testid="documentos-faltantes"` (filas `data-testid="faltante-admin"`): nombre + texto `Faltante` + botón `Subir por RRHH` → `ModalCargaDelegada` con `tipo` del faltante.
  - Subida delegada: `FormData` (`idTipoDocumento`, `tieneVencimiento` `'true'`/`'false'`, `fechaVencimiento` si aplica, `descripcion` si aplica, `archivo`) → `POST /api/admin/trabajadores/{id}/documentos` → refetch → `true`.
  - Historial `data-testid="historial-verificaciones"`: tabla con `formatearFechaHora(fechaVerificacion)`, `metodo`, `ipVerificador ?? '—'`, `MarcaSemaforo` de `estadoVerificado`; vacío → `Sin verificaciones registradas`.

- [ ] **Step 1: Tests que fallan en `LegajoDetalle.test.tsx`** (mock `fetch` con estado mutable como en `useAlertas.test.ts`; render en `MemoryRouter initialEntries=['/admin/trabajadores/7']` + `Route path="/admin/trabajadores/:id"`)
  1. `muestra datos, semáforo, documentos, faltantes e historial` (fixture con 1 doc `PENDIENTE`, 1 faltante, 1 verificación `QR`).
  2. `validar documento envía PATCH VALIDADO y refresca` (fetch registra llamadas; tras el PATCH el mock devuelve el doc `VALIDADO`).
  3. `observar exige motivo`: click `Observar` → confirmar vacío → error `El motivo es obligatorio.` sin PATCH; con motivo → PATCH con `{ estadoRevision: 'OBSERVADO', observacionRrhh: '...' }`.
  4. `dar de baja pide confirmación y envía PATCH estado-laboral`: `window.confirm = vi.fn(() => true)` → PATCH `{ activo: false }`; con `false` no hay PATCH.
  5. `notificar envía POST con el mensaje`: abrir modal, escribir, enviar → POST `/notificar` con `{ mensaje }`.
  6. `subir documento delegado envía multipart`: click `Subir por RRHH` en el faltante → fecha futura + pdf → `Revisar y confirmar` → `Confirmar carga` → POST `/api/admin/trabajadores/7/documentos` con `FormData` (`idTipoDocumento`, `archivo`).

- [ ] **Step 2: Verificar que fallan** (`npm run test -- --run src/pages/admin/LegajoDetalle.test.tsx`).

- [ ] **Step 3: Implementar** página y 3 modales.

- [ ] **Step 4: Verificar que pasan** + `npm run build`.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/admin/LegajoDetalle.tsx frontend/src/pages/admin/LegajoDetalle.test.tsx frontend/src/components/admin/ModalNotificar.tsx frontend/src/components/admin/ModalObservar.tsx frontend/src/components/admin/ModalCargaDelegada.tsx
git commit -m "feat(frontend): detalle de legajo RRHH con validar/observar, baja/reactivar, notificación, carga delegada e historial"
```

---

### Task 9: Frontend — Tipos de documento (`/admin/tipos`)

**Files:**
- Create: `frontend/src/pages/admin/TiposDocumento.tsx`
- Create: `frontend/src/components/admin/ModalTipoDocumento.tsx`
- Test: `frontend/src/pages/admin/TiposDocumento.test.tsx`

**Interfaces:**
- Consumes: `useTiposAdmin`, `apiFetch`, tipos de Task 4.
- Produces:
  - `ModalTipoDocumento({ tipo, onCerrar, onGuardar }: { tipo?: TipoDocumentoAdmin; onCerrar: () => void; onGuardar: (datos: { nombre: string; descripcion?: string; obligatorio: boolean; diasAviso: number; activo: boolean }) => Promise<boolean> })` — título `Nuevo tipo de documento` | `Editar tipo de documento`; labels `Nombre`, `Descripción (opcional)`, checkbox `Obligatorio`, `Días de aviso` (number 0..365), checkbox `Activo` solo al editar; validación: nombre requerido (3..100) → `El nombre es obligatorio.`; botón `Guardar`.
  - `TiposDocumento()` (default export): tabla `data-testid="tabla-tipos"` (filas `data-testid="fila-tipo"`): nombre, descripción (o `—`), `Sí`/`No` obligatorio, días de aviso, badge `Activo`/`Inactivo`, botones `Editar` y `Desactivar`/`Activar`. Botón `Nuevo tipo`. Guardar: crear → `POST /api/admin/tipos-documento` body `{ nombre, descripcion: descripcion || null, obligatorio, diasAviso }`; editar → `PUT /api/admin/tipos-documento/{id}` mismo body, y si `activo` cambió → `PATCH /api/admin/tipos-documento/{id}/activo` `{ activo }`; refetch y cerrar. Toggle fila → `PATCH .../activo` `{ activo: !tipo.activo }` → refetch.

- [ ] **Step 1: Tests que fallan en `TiposDocumento.test.tsx`** (mock `fetch` por URL con estado mutable)
  1. `lista tipos incluyendo inactivos` (tipo `Tipo Viejo` con badge `Inactivo`).
  2. `crear tipo envía POST y refresca` (abrir `Nuevo tipo`, completar, `Guardar` → POST con el body esperado).
  3. `editar tipo con cambio de activo envía PUT y PATCH`.
  4. `toggle desactivar envía PATCH activo false`.

- [ ] **Step 2: Verificar que fallan.**

- [ ] **Step 3: Implementar.**

- [ ] **Step 4: Verificar que pasan** + `npm run build`.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/admin/TiposDocumento.tsx frontend/src/pages/admin/TiposDocumento.test.tsx frontend/src/components/admin/ModalTipoDocumento.tsx
git commit -m "feat(frontend): gestión de tipos de documento en el panel RRHH (incluye inactivos y toggle activo)"
```

---

### Task 10: Frontend — Backups (`/admin/backups`)

**Files:**
- Create: `frontend/src/pages/admin/Backups.tsx`
- Test: `frontend/src/pages/admin/Backups.test.tsx`

**Interfaces:**
- Consumes: `useBackups`, `apiFetch`, `formatearFechaHora`.
- Produces: `Backups()` (default export) — tabla `data-testid="tabla-backups"` (fecha `formatearFechaHora(fechaBackup)`, tamaño `{tamanoMb} MB`, tipo, resultado `Exitoso`/`Fallido`, archivo); vacío → `No hay respaldos registrados`; botón `Ejecutar respaldo manual` (deshabilitado y texto `Ejecutando…` mientras corre) → `POST /api/admin/backups/ejecutar` → `refetch()`; error → `role="alert"`.

- [ ] **Step 1: Tests que fallan en `Backups.test.tsx`**
  1. `lista los respaldos` (fecha formateada, resultado).
  2. `ejecutar respaldo manual envía POST y refresca` (lista cambia tras el POST).
  3. `si el backend falla muestra el mensaje` (ProblemDetails `detail` visible).

- [ ] **Step 2: Verificar que fallan.**

- [ ] **Step 3: Implementar.**

- [ ] **Step 4: Verificar que pasan** + `npm run build`.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/admin/Backups.tsx frontend/src/pages/admin/Backups.test.tsx
git commit -m "feat(frontend): pestaña de backups en el panel RRHH con ejecución manual"
```

---

### Task 11: Frontend — rutas `/admin`, login por rol e integración

**Files:**
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/pages/Login.tsx` (`navigate('/dashboard', ...)` → `navigate('/', ...)`)
- Modify: `frontend/src/pages/Login.test.tsx` (agregar ruta `/` que redirige a `/dashboard` en el router del test)
- Create: `frontend/src/test/integration/admin-flow.test.tsx`

**Interfaces:**
- Consumes: `AdminGuard`, `AdminLayout`, `RedireccionPorRol` (Task 6), páginas admin (Tasks 7–10).
- Produces: rutas
  - layout route `<Route element={<AdminGuard><AdminLayout /></AdminGuard>}>` con hijas `/admin` → `PanelRrhh`, `/admin/trabajadores/:id` → `LegajoDetalle`, `/admin/tipos` → `TiposDocumento`, `/admin/backups` → `Backups`.
  - `/` y `*` → `<RedireccionPorRol><Navigate to="/dashboard" replace /></RedireccionPorRol>`.

- [ ] **Step 1: Test de integración que falla** (`admin-flow.test.tsx`: renderiza `App` con `MemoryRouter`, `AuthProvider`, `OfflineProvider`; mock `fetch` por URL)
  1. `login como admin lleva al panel de RRHH`: `POST /api/auth/login` → `AuthResponse` con `usuario.rol = 'ADMINISTRADOR'`; `GET /api/admin/trabajadores` → padrón con 1 item; en `/login`, completar y enviar → aparece `Panel de RRHH` y la fila del trabajador; el nav muestra `Backups`.
  2. `admin en /dashboard es redirigido a /admin`: localStorage con `accessToken` + `usuario` ADMINISTRADOR; entrar en `/dashboard` → contenido admin.
  3. `trabajador en /admin es redirigido a /dashboard`: localStorage con trabajador; mock de `mi-dashboard`, `tipos-documento`, `mis-alertas`, `mi-perfil` → entrar en `/admin` → `Mi estado de aptitud`.
  4. `sin sesión en /admin redirige a /login`: entrar en `/admin` → `Ingresá a tu legajo digital`.

- [ ] **Step 2: Verificar que fallan** (`npm run test -- --run src/test/integration/admin-flow.test.tsx`).

- [ ] **Step 3: Implementar** rutas en `App.tsx` + cambio de navegación en `Login.tsx` + ajuste de `Login.test.tsx`.

- [ ] **Step 4: Verificar que pasan** + suite frontend completa + `npm run build`.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/App.tsx frontend/src/pages/Login.tsx frontend/src/pages/Login.test.tsx frontend/src/test/integration/admin-flow.test.tsx
git commit -m "feat(frontend): rutas /admin con guard por rol, redirección por rol post-login e integración"
```

---

### Task 12: Deploy — Dockerfiles, nginx, compose, `TrustAllProxies`, `vite preview` + validación local

**Files:**
- Create: `backend/Dockerfile`, `frontend/Dockerfile`, `deploy/nginx.conf`, `docker-compose.yml`, `.env.example`, `.dockerignore`
- Modify: `backend/LegajoMinero.Api/Program.cs` (flag `ReverseProxy:TrustAllProxies`), `frontend/vite.config.ts` (`preview.proxy`), `deploy/README.md` (`.env` ya está en `.gitignore`, verificar)

**Interfaces:**
- Consumes: `ForwardedHeadersOptions` existente en `Program.cs` (líneas ~130); config `Storage:DocumentsPath`, `Backup:PgDumpPath`, `Seed:AdminPassword`, `Jwt:Key`, `Security:EncryptionKey`, `Database:AutoMigrate`.
- Produces: build de `api` (contexto `./backend`) y `web` (contexto `.`, dockerfile `frontend/Dockerfile`); redespliegue documentado en `deploy/README.md`.

- [ ] **Step 1: `backend/Dockerfile`** (multi-stage; `postgresql-client-16` para `pg_dump`):
```dockerfile
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY LegajoMinero.Api/LegajoMinero.Api.csproj LegajoMinero.Api/
RUN dotnet restore LegajoMinero.Api/LegajoMinero.Api.csproj
COPY LegajoMinero.Api/ LegajoMinero.Api/
RUN dotnet publish LegajoMinero.Api/LegajoMinero.Api.csproj -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl ca-certificates gnupg \
 && install -d /usr/share/postgresql-common/pgdg \
 && curl -fsSL https://www.postgresql.org/media/keys/ACCC4CF8.asc -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc \
 && echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt bookworm-pgdg main" > /etc/apt/sources.list.d/pgdg.list \
 && apt-get update && apt-get install -y --no-install-recommends postgresql-client-16 \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /app/publish .
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "LegajoMinero.Api.dll"]
```
(Verificar el nombre exacto del `.csproj` en `backend/LegajoMinero.Api/` antes de escribir.)

- [ ] **Step 2: `frontend/Dockerfile`** (contexto = raíz del repo):
```dockerfile
FROM node:22-alpine AS build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build

FROM nginx:alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
```

- [ ] **Step 3: `deploy/nginx.conf`** — server 80 con `client_max_body_size 6M;`, gzip, `root /usr/share/nginx/html`, `location = /sw.js` y `location = /manifest.webmanifest` con `add_header Cache-Control "no-cache";`, `location /assets/` con `Cache-Control "public, max-age=31536000, immutable"`, `location /api/ { proxy_pass http://api:8080; proxy_http_version 1.1; proxy_set_header Host $host; proxy_set_header X-Real-IP $remote_addr; proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for; proxy_set_header X-Forwarded-Proto $scheme; }`, `location / { try_files $uri $uri/ /index.html; }`. Incluir comentado el bloque `server { listen 443 ssl; ... }` con rutas `/etc/nginx/certs/fullchain.pem` y `privkey.pem`.

- [ ] **Step 4: `docker-compose.yml`** — servicios `db` (`postgres:16-alpine`, `POSTGRES_DB: legajo_minero`, password `${POSTGRES_PASSWORD}`, volumen `pgdata`, healthcheck `pg_isready -U postgres`), `api` (build `./backend`, `depends_on db: condition: service_healthy`, env: `ASPNETCORE_ENVIRONMENT=Production`, `ConnectionStrings__DefaultConnection=Host=db;Port=5432;Database=legajo_minero;Username=postgres;Password=${POSTGRES_PASSWORD}`, `Database__AutoMigrate=true`, `Jwt__Key=${JWT_KEY}`, `Security__EncryptionKey=${ENCRYPTION_KEY}`, `Seed__AdminPassword=${ADMIN_PASSWORD}`, `Frontend__BaseUrl=${FRONTEND_BASE_URL:-http://localhost}`, `Storage__DocumentsPath=/var/www/documentos`, `Storage__BackupsPath=/var/www/backups`, `Backup__PgDumpPath=/usr/bin/pg_dump`, `ReverseProxy__TrustAllProxies=true`; volúmenes `documentos:/var/www/documentos` y `backups:/var/www/backups`; `restart: unless-stopped`), `web` (build `context: .`, `dockerfile: frontend/Dockerfile`, `ports: ["80:80"]`, `depends_on: [api]`, `restart: unless-stopped`); `volumes: pgdata, documentos, backups`.
- `.env.example` con `POSTGRES_PASSWORD=`, `JWT_KEY=` (≥32 chars), `ENCRYPTION_KEY=` (AES-256 base64), `ADMIN_PASSWORD=` (≥8), `FRONTEND_BASE_URL=http://localhost`. `.gitignore` += `.env`. `.dockerignore` raíz: `.git`, `.superpowers`, `node_modules`, `frontend/node_modules`, `frontend/dist`, `backend/**/bin`, `backend/**/obj`, `*.md` no (no excluir README).
- `Program.cs`: dentro de `Configure<ForwardedHeadersOptions>` agregar:
```csharp
if (builder.Configuration.GetValue<bool>("ReverseProxy:TrustAllProxies"))
{
    options.KnownNetworks.Clear();
    options.KnownProxies.Clear();
}
```
- `vite.config.ts`: agregar `preview: { port: 4173, proxy: { '/api': { target: 'http://localhost:5235', changeOrigin: true } } }` (mismo target que `server.proxy`).
- `deploy/README.md`: instrucciones `cp .env.example .env`, `docker compose up -d --build`, variables, SSL con certs montados, y nota de que `docker compose` no se validó localmente (sin Docker) y se valida en el VPS.

- [ ] **Step 5: Validación local (1A)**
  1. `dotnet publish backend/LegajoMinero.Api -c Release -o "$env:TEMP\legajo-publish"` → sin errores.
  2. `cd frontend; npm run build` → sin errores.
  3. Levantar la API publicada: `ASPNETCORE_ENVIRONMENT=Development`, `ASPNETCORE_URLS=http://localhost:5235` (o primero liberar 5235) desde `$env:TEMP\legajo-publish` → `GET http://localhost:5235/health` 200.
  4. `cd frontend; npm run preview` (4173) → `GET http://localhost:4173` 200 y `GET http://localhost:4173/api/health` 200 (proxy).
  5. Smoke Playwright del entorno contra `http://localhost:4173`: login admin → `/admin` muestra padrón; navegar Tipos y Backups; verificar en Network que `/sw.js` y `/manifest.webmanifest` responden 200. Si el login admin falla por credenciales del seeder, registrar en el ledger y usar el flujo con un admin creado por API.
  Expected: todo OK; documentar resultados en el ledger.

- [ ] **Step 6: Commit**

```bash
git add backend/Dockerfile frontend/Dockerfile deploy/nginx.conf docker-compose.yml .env.example .dockerignore .gitignore backend/LegajoMinero.Api/Program.cs frontend/vite.config.ts deploy/README.md
git commit -m "chore(deploy): Dockerfiles, nginx, docker-compose, .env.example, TrustAllProxies y preview proxy; validación local 1A"
```

---

### Task 13: Documentación y verificación final

**Files:**
- Modify: `README.md`, `frontend/README.md`

**Interfaces:**
- Consumes: todo lo anterior.

- [ ] **Step 1: README raíz** — estado a Día 14–15 (Parte 5 completa: panel RRHH, deploy config, rendimiento), sección de deploy con `docker-compose.yml`/`.env.example`/`deploy/README.md`, y comandos de test actualizados (backend 146+ tests, frontend 122+ tests).
- [ ] **Step 2: `frontend/README.md`** — agregar sección del panel admin (`/admin`, `/admin/trabajadores/:id`, `/admin/tipos`, `/admin/backups`), hooks admin y `AdminGuard`/`RedireccionPorRol`.
- [ ] **Step 3: Verificación final**
  - Backend: `cd backend; dotnet test LegajoMinero.Tests` → todo verde.
  - Frontend: `cd frontend; npm run test -- --run` → todo verde; `npm run lint`; `npm run build`.
- [ ] **Step 4: Commit**

```bash
git add README.md frontend/README.md
git commit -m "docs: README con Parte 5 (panel RRHH, deploy, rendimiento) y estado final"
```

- [ ] **Step 5: Cierre** — push de la rama, `git checkout main; git merge --ff-only feat/parte-5-panel-rrhh; git push origin main; git checkout feat/parte-5-panel-rrhh`. Actualizar ledger. **Preguntar al usuario por las capturas de tesis (punto 4 del brainstorming).**

---

## Self-review checklist

- [ ] Cada requisito de la spec 2.1–2.3, 3.1–3.5 tiene tarea: padrón (Task 7), detalle (Task 8), tipos+backups (Tasks 9–10), Dockerfiles/nginx/compose (Task 12), CI existente, rendimiento (Task 3).
- [ ] Los 5 Review Focus tienen test en su tarea.
- [ ] Interfaces de tasks posteriores coinciden con las de tasks anteriores (nombres de hooks, props, tipos).
- [ ] Sin dependencias npm nuevas; sin cambios a `GET /api/tipos-documento`; sin UI de administradores.
