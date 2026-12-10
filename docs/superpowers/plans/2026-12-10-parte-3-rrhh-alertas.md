# Parte 3 — RRHH, alertas, backups y retención — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Completar el backend de la Parte 3: panel RRHH, alertas del trabajador, job diario de vencimientos, backups y retención documental.

**Architecture:** Controladores finos + servicios por responsabilidad, siguiendo el patrón de `AuthService`/`DocumentoService`. La lógica de negocio (semáforo, alertas, retención) vive en servicios testeables; los controladores solo traducen HTTP. El job diario se ejecuta en un `BackgroundService` que crea un scope por corrida y se puede desactivar por configuración en tests.

**Tech Stack:** .NET 10, ASP.NET Core, EF Core 10, Npgsql/PostgreSQL 16, xUnit, `pg_dump`.

**Spec:** `docs/superpowers/specs/2026-12-10-parte-3-rrhh-alertas-design.md` y `specs/PARTE_3_MODULO_RRHH_Y_ALERTAS.md`.

## Global Constraints

- Rama: `feat/parte-3-rrhh-alertas`, creada desde `feat/parte-2-documentos-semaforo-garita`.
- Todos los endpoints `/api/admin/*` exigen `[Authorize(Roles = "ADMINISTRADOR")]`.
- Zona horaria de negocio: `ZonaHoraria.Hoy()` (San Juan).
- Umbrales de alerta: **15, 7, 3 y 0** días.
- Límite de archivo: **5 MB**, formatos JPG/PNG/PDF (ya implementado).
- Retención: solo `activo == false`, última actividad >730 días y vencimiento >730 días.
- Nunca borrar un archivo sin respaldo; archivar en ZIP.
- Tests de integración usan PostgreSQL real en `localhost:5433` y `ApiFactory`.
- TDD: el test debe fallar antes de implementar.

## Review Focus

- Ejecutar el job dos veces o reiniciar el servidor no debe duplicar alertas.
- Descargar un backup con nombre manipulado (`..\`) no debe salir de `BackupsPath`.
- Un nombre de trabajador que empieza con `=`, `+`, `-` o `@` no debe ejecutarse como fórmula al abrir el CSV en Excel.
- El job de retención nunca debe archivar documentos de un trabajador activo.
- Si `pg_dump` no existe o falla, el backup debe completarse con el fallback EF y quedar verificable.

---

### Task 1: Padrón RRHH paginado con semáforo y métricas

**Files:**
- Create: `backend/LegajoMinero.Api/Application/DTOs/AdminDtos.cs`
- Create: `backend/LegajoMinero.Api/Application/Services/AdminService.cs`
- Create: `backend/LegajoMinero.Api/Controllers/AdminController.cs`
- Create: `backend/LegajoMinero.Tests/AdminPadronFlowTests.cs`
- Modify: `backend/LegajoMinero.Api/Program.cs`
- Modify: `backend/LegajoMinero.Tests/TestHelpers.cs`

**Interfaces:**
- Produces: `AdminService.ListarTrabajadoresAsync(PadronQuery query, CancellationToken ct) -> Task<PadronResponse>`
- Produces DTOs: `PadronQuery`, `PadronResponse`, `TrabajadorPadronResponse`, `PadronMetricasResponse`, `ContadoresDocumentosResponse`.
- Consumes: `SemaforoCalculator.CalcularSemaforoGeneral`, `SemaforoCalculator.CalcularEstadoDocumento`, `AppDbContext`.

- [ ] **Step 1: Write the failing tests**

```csharp
// AdminPadronFlowTests.cs
[Fact]
public async Task Trabajador_NoPuedeAccederAlPadron()
{
    using var factory = new ApiFactory();
    using var client = await factory.CreateWorkerClientAsync();
    var response = await client.GetAsync("/api/admin/trabajadores");
    Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
}

[Fact]
public async Task Admin_ListaPadronConMetricasYSemaforo()
{
    using var factory = new ApiFactory();
    var tipo = factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
    var (workerClient, workerAuth) = await factory.CreateWorkerWithAuthAsync();
    using (workerClient)
    {
        factory.SeedDocumento(workerAuth.Usuario.IdUsuario, tipo.IdTipoDocumento,
            DateOnly.FromDateTime(DateTime.UtcNow.AddDays(40)));
        using var admin = await factory.CreateAdminClientAsync();
        var padron = await admin.GetFromJsonAsync<PadronResponse>("/api/admin/trabajadores");

        Assert.Single(padron!.Items);
        Assert.Equal("VERDE", padron.Items[0].Semaforo);
        Assert.Equal(1, padron.Metricas.TotalVerde);
    }
}

[Fact]
public async Task Admin_FiltraPorSemaforoBusquedaYPagina()
{
    // 3 trabajadores con DNI conocidos; uno inactivo y sin documentos => ROJO.
    // GET ?page=1&pageSize=2&estadoSemaforo=ROJO&busqueda=<dni>
    // Assert Single, TotalItems == 1 y Semaforo == "ROJO".
}
```

Assertions for the third test: `PadronResponse.Items.Count == 1`, `TotalItems == 1`, `Metricas.TotalInactivos == 1`, `PageSize == 2`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `dotnet test backend/LegajoMinero.sln --filter FullyQualifiedName~AdminPadronFlowTests`
Expected: FAIL (404 en la ruta o tipos inexistentes).

- [ ] **Step 3: Implement DTOs and service**

Create `AdminDtos.cs` with:

```csharp
public sealed class PadronQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 25;
    public string? EstadoSemaforo { get; set; }
    public string? Busqueda { get; set; }
    public bool? Activo { get; set; }
}

public sealed record ContadoresDocumentosResponse(
    int Vigentes, int Proximos, int Vencidos, int Pendientes, int Observados, int Faltantes);

public sealed record TrabajadorPadronResponse(
    int IdUsuario, string NombreCompleto, string Dni, string? Especialidad,
    string Email, string Telefono, bool Activo, string Rol, string Semaforo,
    string? Motivo, ContadoresDocumentosResponse Contadores, DateTime? UltimoAcceso);

public sealed record PadronMetricasResponse(
    int Total, int TotalVerde, int TotalAmarillo, int TotalRojo, int TotalInactivos);

public sealed record PadronResponse(
    IReadOnlyList<TrabajadorPadronResponse> Items, int Page, int PageSize,
    int TotalItems, PadronMetricasResponse Metricas);

public sealed record AdminResult<T>(T? Data, int StatusCode, string? Title = null, string? Error = null)
{
    public static AdminResult<T> Ok(T data, int statusCode = 200) => new(data, statusCode);
    public static AdminResult<T> Fail(int statusCode, string error, string? title = null) =>
        new(default, statusCode, title, error);
}
```

`AdminService.ListarTrabajadoresAsync`:
1. Normalize `Page >= 1`; `PageSize` clamp 1–100.
2. Load active `TiposDocumento` and all `Rol == TRABAJADOR` users with `Documentos.ThenInclude(TipoDocumento)`.
3. For each worker compute semáforo, counters and faltantes with `SemaforoCalculator` (same logic as `UsuarioService.GetDashboardAsync`).
4. Build global metrics over all workers (including inactive).
5. Filter by `Activo`, `Busqueda` (name or DNI, case-insensitive) and `EstadoSemaforo` (uppercase); order by `NombreCompleto`, then `IdUsuario`; apply pagination.
6. Return `PadronResponse`.

Add `TestHelpers.SeedDocumento(int idUsuario, int idTipoDocumento, DateOnly? fechaVencimiento, EstadoRevision estadoRevision = EstadoRevision.VALIDADO)` that inserts a `Documento` with `SubidoPorId = idUsuario`, `TieneVencimiento = fechaVencimiento is not null`, `Estado = VIGENTE`. Also `SeedWorker(string dni, bool activo = true)` returning `Usuario` with hashed password using the admin helper pattern; reuse for later tasks.

- [ ] **Step 4: Implement controller and DI**

`AdminController`:

```csharp
[ApiController]
[Route("api/admin")]
[Authorize(Roles = "ADMINISTRADOR")]
public sealed class AdminController : ControllerBase
{
    [HttpGet("trabajadores")]
    public async Task<IActionResult> Listar([FromQuery] PadronQuery query, CancellationToken ct)
    {
        if (query.EstadoSemaforo is not null &&
            !new[] { "VERDE", "AMARILLO", "ROJO" }.Contains(query.EstadoSemaforo.ToUpperInvariant()))
            return BadRequest("estadoSemaforo inválido.");
        return Ok(await _admin.ListarTrabajadoresAsync(query, ct));
    }
}
```

Register `builder.Services.AddScoped<AdminService>();` in `Program.cs`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `dotnet test backend/LegajoMinero.sln --filter FullyQualifiedName~AdminPadronFlowTests`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/LegajoMinero.Api/Application/DTOs/AdminDtos.cs backend/LegajoMinero.Api/Application/Services/AdminService.cs backend/LegajoMinero.Api/Controllers/AdminController.cs backend/LegajoMinero.Tests/AdminPadronFlowTests.cs backend/LegajoMinero.Tests/TestHelpers.cs backend/LegajoMinero.Api/Program.cs
git commit -m "feat: padron RRHH con filtros, metricas y semaforo"
```

---

### Task 2: Legajo completo y auditoría de acceso RRHH

**Files:**
- Create: `backend/LegajoMinero.Api/Application/Services/AuditoriaService.cs`
- Create: `backend/LegajoMinero.Tests/AdminLegajoFlowTests.cs`
- Modify: `backend/LegajoMinero.Api/Application/DTOs/AdminDtos.cs`
- Modify: `backend/LegajoMinero.Api/Application/Services/AdminService.cs`
- Modify: `backend/LegajoMinero.Api/Controllers/AdminController.cs`
- Modify: `backend/LegajoMinero.Api/Application/Services/DocumentoService.cs`
- Modify: `backend/LegajoMinero.Api/Controllers/DocumentosController.cs`
- Modify: `backend/LegajoMinero.Api/Program.cs`
- Modify: `backend/LegajoMinero.Tests/DocumentoCompensationTests.cs`

**Interfaces:**
- Produces: `AdminService.ObtenerLegajoAsync(int idUsuario, int idAdmin, string? ip, CancellationToken ct) -> Task<AdminResult<LegajoDetalleResponse>>`
- Produces: `AuditoriaService.RegistrarAccesoRrhhAsync(int idUsuarioObjetivo, int idAdmin, int? idDocumento, string? ip, CancellationToken ct) -> Task`
- Changes: `DocumentoService.AbrirArchivoAsync(int idUsuario, bool esAdmin, int idActor, int idDocumento, string? ip, CancellationToken ct)`.
- Produces DTOs: `LegajoDetalleResponse`, `VerificacionResumenResponse`.

- [ ] **Step 1: Write the failing tests**

```csharp
[Fact]
public async Task Admin_AbreLegajoYRegistraAuditoria()
{
    using var factory = new ApiFactory();
    var (workerClient, workerAuth) = await factory.CreateWorkerWithAuthAsync();
    using (workerClient)
    {
        using var admin = await factory.CreateAdminClientAsync();
        var response = await admin.GetAsync($"/api/admin/trabajadores/{workerAuth.Usuario.IdUsuario}");
        response.EnsureSuccessStatusCode();

        using var db = factory.GetDbContext();
        var auditoria = db.Verificaciones.Single(v => v.Metodo == MetodoVerificacion.PANEL_RRHH);
        Assert.Null(auditoria.IdDocumento);
        Assert.NotNull(auditoria.VerificadorUsuarioId);
    }
}

[Fact]
public async Task Admin_DescargaDocumentoAjenoYRegistraAuditoria()
{
    // worker sube PDF; admin GET /api/documentos/{id}/archivo
    // Assert 200 y Verificacion PANEL_RRHH con IdDocumento == id.
}

[Fact]
public async Task Trabajador_NoPuedeVerLegajoAjeno()
{
    // GET /api/admin/trabajadores/{id} => 403.
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `dotnet test backend/LegajoMinero.sln --filter FullyQualifiedName~AdminLegajoFlowTests`
Expected: FAIL.

- [ ] **Step 3: Implement AuditoriaService**

```csharp
public sealed class AuditoriaService
{
    public async Task RegistrarAccesoRrhhAsync(
        int idUsuarioObjetivo, int idAdmin, int? idDocumento, string? ip,
        CancellationToken ct = default)
    {
        // Carga usuario + documentos + tipos activos, calcula semáforo,
        // inserta Verificacion { Metodo = PANEL_RRHH, VerificadorUsuarioId = idAdmin,
        // IdDocumento = idDocumento, IpVerificador = ip, FechaVerificacion = UtcNow }
        // y guarda. Si falla, propaga la excepción.
    }
}
```

- [ ] **Step 4: Implement detail and download audit**

`ObtenerLegajoAsync` returns all docs mapped with `DocumentoService.Map`, faltantes obligatorios, counters and last 20 `Verificaciones` (include `Documento` and `VerificadorUsuario`) ordered desc. Then calls `AuditoriaService.RegistrarAccesoRrhhAsync(idUsuario, idAdmin, null, ip)`.

`DocumentoService.AbrirArchivoAsync`: when `esAdmin && documento.IdUsuario != idUsuario`, call the audit service with `idDocumento` before returning the stream. Keep returning 403/404 as today.

`DocumentosController.Descargar` passes `CurrentUserId`, `HttpContext.Connection.RemoteIpAddress?.ToString()`.

Update `DocumentoCompensationTests.Crear` to construct `new AuditoriaService(db)` and pass it to the new `DocumentoService` constructor.

- [ ] **Step 5: Run tests to verify they pass**

Run: `dotnet test backend/LegajoMinero.sln --filter FullyQualifiedName~AdminLegajoFlowTests`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/LegajoMinero.Api/Application/DTOs/AdminDtos.cs backend/LegajoMinero.Api/Application/Services/AdminService.cs backend/LegajoMinero.Api/Application/Services/AuditoriaService.cs backend/LegajoMinero.Api/Application/Services/DocumentoService.cs backend/LegajoMinero.Api/Controllers/AdminController.cs backend/LegajoMinero.Api/Controllers/DocumentosController.cs backend/LegajoMinero.Api/Program.cs backend/LegajoMinero.Tests/AdminLegajoFlowTests.cs backend/LegajoMinero.Tests/DocumentoCompensationTests.cs
git commit -m "feat: legajo RRHH con auditoria de acceso"
```

---

### Task 3: Roles, estado laboral, reset asistido y CSV

**Files:**
- Create: `backend/LegajoMinero.Api/Infrastructure/Security/TemporaryPasswordGenerator.cs`
- Create: `backend/LegajoMinero.Tests/AdminRolesFlowTests.cs`
- Modify: `backend/LegajoMinero.Api/Application/DTOs/AdminDtos.cs`
- Modify: `backend/LegajoMinero.Api/Application/Services/AdminService.cs`
- Modify: `backend/LegajoMinero.Api/Controllers/AdminController.cs`

**Interfaces:**
- Produces: `AdminService.CrearAdminAsync(CrearAdminRequest req, CancellationToken ct) -> Task<AdminResult<AdminCreadoResponse>>`
- Produces: `AdminService.CambiarRolAsync(int idUsuario, int idAdmin, string rol, CancellationToken ct) -> Task<OperationResult>`
- Produces: `AdminService.CambiarEstadoLaboralAsync(int idUsuario, int idAdmin, bool activo, CancellationToken ct) -> Task<OperationResult>`
- Produces: `AdminService.ResetearContrasenaAsync(int idUsuario, int idAdmin, CancellationToken ct) -> Task<AdminResult<ResetPasswordResponse>>`
- Produces: `AdminService.ExportarCsvAsync(PadronQuery query, CancellationToken ct) -> Task<CsvFileResponse>`
- Produces: `TemporaryPasswordGenerator.Generate(int length = 12) -> string`.

- [ ] **Step 1: Write the failing tests**

```csharp
[Fact]
public async Task Admin_CreaOtroAdminYPuedeLoguearse()
{
    // POST /api/admin/usuarios/crear-admin => 201, rol ADMINISTRADOR.
    // login con la clave creada => 200.
}

[Fact]
public async Task Admin_NoPuedeCambiarSuPropioRol()
{
    // PATCH /api/admin/trabajadores/{idPropio}/rol { rol: "TRABAJADOR" } => 400.
}

[Fact]
public async Task Admin_CambiaRolEInvalidaSesiones()
{
    // promueve worker => 204; sesiones activas del worker quedan !Activa.
}

[Fact]
public async Task Admin_DaDeBajaEInvalidaSesiones()
{
    // PATCH estado-laboral { activo: false } => 204;
    // login del worker => 403; GET verificacion/qr/{token} => ROJO.
}

[Fact]
public async Task Admin_ReseteaContrasenaConClaveTemporal()
{
    // POST resetear-contrasena => 200 con contrasenaTemporal;
    // login viejo => 401; login nuevo => 200.
}

[Fact]
public async Task Admin_ExportaCsvConBomYEscapaFormulas()
{
    // nombre "=1+1"; GET exportar-csv;
    // bytes[0..3] == EF BB BF; texto contiene "'=1+1"; Content-Type text/csv.
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `dotnet test backend/LegajoMinero.sln --filter FullyQualifiedName~AdminRolesFlowTests`
Expected: FAIL.

- [ ] **Step 3: Implement service methods**

DTOs:

```csharp
public sealed class CrearAdminRequest { /* NombreCompleto, Dni, Email, Telefono, Especialidad?, Contrasena (min 8) con DataAnnotations */ }
public sealed record AdminCreadoResponse(int IdUsuario, string Email, string Rol);
public sealed class CambiarRolRequest { [Required] public string Rol { get; set; } = ""; }
public sealed class CambiarEstadoLaboralRequest { public bool Activo { get; set; } }
public sealed record ResetPasswordResponse(int IdUsuario, string Email, string ContrasenaTemporal);
public sealed record CsvFileResponse(byte[] Contenido, string NombreArchivo);
```

Rules:
- `CrearAdminAsync`: normalize email/DNI; duplicate → 409; hash with `IPasswordHasher<Usuario>`; `Rol = ADMINISTRADOR`; return 201.
- `CambiarRolAsync`: parse `Enum.TryParse<RolUsuario>`; 400 if invalid; 404 if missing; 400 if `idUsuario == idAdmin`; no-op 204 if same role; invalidate active sessions; save.
- `CambiarEstadoLaboralAsync`: 404 if missing; no-op 204; on `false` invalidate sessions; save.
- `ResetearContrasenaAsync`: 404; 400 if target is the authenticated admin; generate temporary, hash, clear lock/attempts, invalidate sessions, save, return plain temporary once.
- `ExportarCsvAsync`: reuse the padrón calculation without pagination; columns `DNI,Nombre Completo,Especialidad,Telefono,Email,Estado Laboral,Semaforo General,Vigentes,Pendientes,Vencidos/Faltantes`; escape quotes and prefix `'` to values starting with `= + - @`; UTF-8 with BOM; file `padron_YYYYMMDD_HHmmss.csv`.

`TemporaryPasswordGenerator`: `RandomNumberGenerator.GetInt32` over an alphabet without `0O1Il`, length 12.

- [ ] **Step 4: Add controller routes**

`POST usuarios/crear-admin`, `PATCH trabajadores/{id:int}/rol`, `PATCH trabajadores/{id:int}/estado-laboral`, `POST trabajadores/{id:int}/resetear-contrasena`, `GET trabajadores/exportar-csv` (route before `{id:int}`).

CSV response: `File(result.Contenido, "text/csv; charset=utf-8", result.NombreArchivo)`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `dotnet test backend/LegajoMinero.sln --filter FullyQualifiedName~AdminRolesFlowTests`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/LegajoMinero.Api/Infrastructure/Security/TemporaryPasswordGenerator.cs backend/LegajoMinero.Api/Application/DTOs/AdminDtos.cs backend/LegajoMinero.Api/Application/Services/AdminService.cs backend/LegajoMinero.Api/Controllers/AdminController.cs backend/LegajoMinero.Tests/AdminRolesFlowTests.cs
git commit -m "feat: roles, baja laboral, reset asistido y exportacion CSV"
```

---

### Task 4: Revisión documental, notificación manual y email de alertas

**Files:**
- Create: `backend/LegajoMinero.Api/Application/Services/NotificacionService.cs`
- Create: `backend/LegajoMinero.Api/Infrastructure/Email/SmtpEmailService.cs`
- Create: `backend/LegajoMinero.Tests/AdminDocumentosFlowTests.cs`
- Modify: `backend/LegajoMinero.Api/Application/Interfaces/IEmailService.cs`
- Modify: `backend/LegajoMinero.Api/Infrastructure/Email/LogEmailService.cs`
- Modify: `backend/LegajoMinero.Api/Application/DTOs/AlertaDtos.cs` (create)
- Modify: `backend/LegajoMinero.Api/Application/DTOs/AdminDtos.cs`
- Modify: `backend/LegajoMinero.Api/Application/Services/AdminService.cs`
- Modify: `backend/LegajoMinero.Api/Controllers/AdminController.cs`
- Modify: `backend/LegajoMinero.Api/Program.cs`
- Modify: `backend/LegajoMinero.Api/appsettings.json`
- Modify: `backend/LegajoMinero.Tests/ApiFactory.cs`

**Interfaces:**
- Produces: `IEmailService.SendAlertaAsync(string email, string asunto, string mensaje, CancellationToken ct = default) -> Task`
- Produces: `NotificacionService.CrearAsync(int idUsuario, int? idDocumento, OrigenAlerta origen, TipoAlerta tipoInApp, int? diasAnticipacion, string mensaje, CancellationToken ct = default) -> Task<Alerta>`
- Produces: `AdminService.RevisarDocumentoAsync(int idDocumento, int idAdmin, RevisarDocumentoRequest req, CancellationToken ct) -> Task<AdminResult<DocumentoResponse>>`
- Produces: `AdminService.NotificarTrabajadorAsync(int idUsuario, NotificarTrabajadorRequest req, CancellationToken ct) -> Task<OperationResult>`
- Consumes: `AppDbContext`, `IEmailService`.

- [ ] **Step 1: Write the failing tests**

```csharp
[Fact]
public async Task Admin_ValidaDocumentoYGeneraAlertaYEmail()
{
    // worker sube PDF pendiente; admin PATCH revisar { VALIDADO } => 200.
    // Assert doc.EstadoRevision == VALIDADO; alerta MANUAL_RRHH; factory.EmailService.Alertas.Count == 1.
}

[Fact]
public async Task Admin_ObservaDocumentoExigeMotivo()
{
    // sin observacion => 400; con "Falta firma" => 200, doc OBSERVADO,
    // dashboard del worker => ROJO, alerta contiene "Falta firma".
}

[Fact]
public async Task Admin_NotificaManualmente()
{
    // POST notificar => 201; alerta DASHBOARD MANUAL_RRHH; email enviado.
}

[Fact]
public async Task Notificacion_RespetaOptOutDeEmail()
{
    // usuario.RecibirAlertasEmail = false; notificar => alerta in-app pero Alertas.Count == 0.
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `dotnet test backend/LegajoMinero.sln --filter FullyQualifiedName~AdminDocumentosFlowTests`
Expected: FAIL.

- [ ] **Step 3: Implement email and notification service**

- Extend `IEmailService` with `SendAlertaAsync`. `LogEmailService` logs `"Alerta para {Email}: {Asunto} - {Mensaje}"`.
- `SmtpEmailService` uses `System.Net.Mail.SmtpClient` with `Email:SmtpHost`, `Email:SmtpPort` (default 587), `Email:SmtpUser`, `Email:SmtpPassword`, `Email:From`, `Email:EnableSsl` (default true).
- In `Program.cs`: if `Email:Provider == "Smtp"` register `SmtpEmailService`, else `LogEmailService`.
- `NotificacionService.CrearAsync`: load user; create `Alerta` with `tipoInApp`, origin, message, `DiasAnticipacion`, `FechaEnvio = UtcNow`; save. If `usuario.RecibirAlertasEmail && !string.IsNullOrWhiteSpace(usuario.Email)`, create a second row `TipoAlerta.EMAIL`, then `await _email.SendAlertaAsync(...)`. Return the in-app row.
- `ApiFactory.TestEmailService`: add `public List<(string Email, string Asunto, string Mensaje)> Alertas { get; } = [];` and implement `SendAlertaAsync`.
- Add `appsettings.json` keys under `Email` (Provider `Log`, SmtpPort 587, EnableSsl true; secrets empty).

- [ ] **Step 4: Implement review and manual notification**

DTOs in `AlertaDtos.cs`:

```csharp
public sealed class RevisarDocumentoRequest
{
    [Required] public string EstadoRevision { get; set; } = "";
    [StringLength(500)] public string? ObservacionRrhh { get; set; }
}
public sealed class NotificarTrabajadorRequest
{
    [Required, StringLength(1000)] public string Mensaje { get; set; } = "";
    public int? IdDocumento { get; set; }
}
```

`RevisarDocumentoAsync`: parse `VALIDADO|OBSERVADO`; `OBSERVADO` sin motivo → 400; load document + user + type; 404; set `EstadoRevision`, `ObservacionRrhh = obs ?? null`; save; call `NotificacionService` with `MANUAL_RRHH`, `DASHBOARD`, message `"Tu documento {tipo} fue validado."` o `"Tu documento {tipo} fue observado: {motivo}"`; return mapped document.

`NotificarTrabajadorAsync`: load target; 404; if `IdDocumento` set verify it belongs to target; call `NotificacionService` with `MANUAL_RRHH`, `DASHBOARD`, `request.Mensaje`; return 201/204. Use `OperationResult(201)`.

Routes: `PATCH documentos/{id:int}/revisar`, `POST trabajadores/{id:int}/notificar`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `dotnet test backend/LegajoMinero.sln --filter FullyQualifiedName~AdminDocumentosFlowTests`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/LegajoMinero.Api/Application/Interfaces/IEmailService.cs backend/LegajoMinero.Api/Infrastructure/Email/LogEmailService.cs backend/LegajoMinero.Api/Infrastructure/Email/SmtpEmailService.cs backend/LegajoMinero.Api/Application/Services/NotificacionService.cs backend/LegajoMinero.Api/Application/DTOs/AlertaDtos.cs backend/LegajoMinero.Api/Application/DTOs/AdminDtos.cs backend/LegajoMinero.Api/Application/Services/AdminService.cs backend/LegajoMinero.Api/Controllers/AdminController.cs backend/LegajoMinero.Api/Program.cs backend/LegajoMinero.Api/appsettings.json backend/LegajoMinero.Tests/ApiFactory.cs backend/LegajoMinero.Tests/AdminDocumentosFlowTests.cs
git commit -m "feat: revision documental, notificaciones y email"
```

---

### Task 5: Carga delegada y ABM del catálogo

**Files:**
- Create: `backend/LegajoMinero.Tests/AdminTiposDocumentoFlowTests.cs`
- Modify: `backend/LegajoMinero.Api/Application/Services/AdminService.cs`
- Modify: `backend/LegajoMinero.Api/Application/Services/TipoDocumentoService.cs`
- Modify: `backend/LegajoMinero.Api/Application/DTOs/DocumentoDtos.cs`
- Modify: `backend/LegajoMinero.Api/Controllers/AdminController.cs`

**Interfaces:**
- Produces: `AdminService.CargarDocumentoDelegadoAsync(int idUsuario, int idAdmin, CargarDocumentoRequest request, CancellationToken ct) -> Task<DocumentoResult>`
- Produces: `TipoDocumentoService.CrearAsync(CrearTipoDocumentoRequest)`, `ActualizarAsync(int id, ActualizarTipoDocumentoRequest)`, `CambiarActivoAsync(int id, bool activo)`.
- Produces DTOs: `CrearTipoDocumentoRequest`, `ActualizarTipoDocumentoRequest`.

- [ ] **Step 1: Write the failing tests**

```csharp
[Fact]
public async Task Admin_CargaDocumentoEnLegajoAjenYNaceValidado()
{
    // POST /api/admin/trabajadores/{id}/documentos multipart => 201;
    // EstadoRevision == VALIDADO; SubidoPorId == admin.
}

[Fact]
public async Task Trabajador_NoPuedeCargarEnLegajoAjeno()
{
    // POST /api/admin/trabajadores/{otro}/documentos => 403.
}

[Fact]
public async Task Admin_CreaActualizaYDesactivaTipoDocumento()
{
    // POST /api/admin/tipos-documento => 201; PUT => 200 con nombre nuevo;
    // PATCH activo {false} => 204; GET /api/tipos-documento ya no lo lista.
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `dotnet test backend/LegajoMinero.sln --filter FullyQualifiedName~AdminTiposDocumentoFlowTests`
Expected: FAIL.

- [ ] **Step 3: Implement**

- `CargarDocumentoDelegadoAsync`: verify target exists and is TRABAJADOR (404/400); call `DocumentoService.CargarAsync(idUsuario, idAdmin, subidoPorEsAdmin: true, request, ct)`.
- Add `CargarDocumentoRequest` binding to admin route with `[FromForm]` and `[RequestSizeLimit(5_500_000)]`.
- `TipoDocumentoService` methods validate name non-empty; `Actualizar` 404; `CambiarActivo` 404; return `AdminResult<TipoDocumentoResponse>` / `OperationResult`.
- Routes: `POST trabajadores/{id:int}/documentos`, `POST tipos-documento`, `PUT tipos-documento/{id:int}`, `PATCH tipos-documento/{id:int}/activo`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `dotnet test backend/LegajoMinero.sln --filter FullyQualifiedName~AdminTiposDocumentoFlowTests`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/LegajoMinero.Api/Application/Services/AdminService.cs backend/LegajoMinero.Api/Application/Services/TipoDocumentoService.cs backend/LegajoMinero.Api/Application/DTOs/DocumentoDtos.cs backend/LegajoMinero.Api/Controllers/AdminController.cs backend/LegajoMinero.Tests/AdminTiposDocumentoFlowTests.cs
git commit -m "feat: carga delegada y ABM de tipos de documento"
```

---

### Task 6: Alertas del trabajador

**Files:**
- Create: `backend/LegajoMinero.Api/Application/Services/AlertaService.cs`
- Create: `backend/LegajoMinero.Api/Controllers/AlertasController.cs`
- Create: `backend/LegajoMinero.Tests/AlertaFlowTests.cs`
- Modify: `backend/LegajoMinero.Api/Application/DTOs/AlertaDtos.cs`
- Modify: `backend/LegajoMinero.Api/Program.cs`

**Interfaces:**
- Produces: `AlertaService.ListarAsync(int idUsuario, CancellationToken ct) -> Task<MisAlertasResponse>`
- Produces: `AlertaService.MarcarLeidaAsync(int idUsuario, int idAlerta, CancellationToken ct) -> Task<OperationResult>`
- Produces: `AlertaService.MarcarTodasLeidasAsync(int idUsuario, CancellationToken ct) -> Task<OperationResult>`
- Produces DTOs: `AlertaResponse`, `MisAlertasResponse`.

- [ ] **Step 1: Write the failing tests**

```csharp
[Fact]
public async Task Trabajador_VeSoloSusAlertasInAppYSinLeer()
{
    // Seed: 2 PUSH (1 leída) + 1 EMAIL para el worker; 1 PUSH de otro.
    // GET /api/alertas/mis-alertas => 2 items, SinLeer == 1, sin EMAIL.
}

[Fact]
public async Task MarcarLeidaActualizaFecha()
[Fact]
public async Task MarcarTodasDejaSinLeerEnCero()
[Fact]
public async Task NoPuedeMarcarAlertaAjena_404()
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `dotnet test backend/LegajoMinero.sln --filter FullyQualifiedName~AlertaFlowTests`
Expected: FAIL.

- [ ] **Step 3: Implement**

`AlertaResponse(int IdAlerta, string Tipo, string Mensaje, DateTime FechaEnvio, DateTime? FechaLeida, int? IdDocumento, string? DocumentoNombre)`.
`MisAlertasResponse(int SinLeer, IReadOnlyList<AlertaResponse> Alertas)`.

List filters `IdUsuario`, `TipoAlerta != EMAIL`, includes `Documento`, orders desc, projects. `SinLeer` over the same filtered set. Mark single: only own alert; 404 if not; set `FechaLeida = UtcNow`; 204. Mark all: update own unread; 204.

`AlertasController` `[Authorize]`, `GET mis-alertas`, `PATCH {id:int}/leer`, `PATCH leer-todas`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `dotnet test backend/LegajoMinero.sln --filter FullyQualifiedName~AlertaFlowTests`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/LegajoMinero.Api/Application/Services/AlertaService.cs backend/LegajoMinero.Api/Controllers/AlertasController.cs backend/LegajoMinero.Api/Application/DTOs/AlertaDtos.cs backend/LegajoMinero.Api/Program.cs backend/LegajoMinero.Tests/AlertaFlowTests.cs
git commit -m "feat: centro de alertas del trabajador"
```

---

### Task 7: Job diario de vencimientos idempotente

**Files:**
- Create: `backend/LegajoMinero.Api/Application/Services/AlertaVencimientoService.cs`
- Create: `backend/LegajoMinero.Api/Infrastructure/Background/AlertaVencimientoBackgroundService.cs`
- Create: `backend/LegajoMinero.Tests/AlertaVencimientoServiceTests.cs`
- Modify: `backend/LegajoMinero.Api/Program.cs`
- Modify: `backend/LegajoMinero.Tests/ApiFactory.cs`
- Modify: `backend/LegajoMinero.Api/appsettings.json`

**Interfaces:**
- Produces: `AlertaVencimientoService.EjecutarAsync(CancellationToken ct) -> Task<AlertaJobResultado>`
- Produces: `AlertaJobResultado(int DocumentosActualizados, int AlertasCreadas, int EmailsEnviados)`.
- Consumes: `NotificacionService.CrearAsync`, `SemaforoCalculator.CalcularEstadoDocumento`.

- [ ] **Step 1: Write the failing tests**

```csharp
[Fact]
public async Task GeneraAlertaEnUmbral15()
{
    // doc vence hoy+15, usuario activo, tipo diasAviso 15.
    // EjecutarAsync => 1 alerta PUSH dias 15 + 1 EMAIL; email capturado.
}

[Fact]
public async Task NoDuplicaAlReejecutar()
{
    // Ejecutar dos veces => sigue 1 PUSH y 1 EMAIL.
}

[Fact]
public async Task CatchUpGeneraSoloElUmbralMasUrgente()
{
    // doc vence hoy+6 => crea dias_anticipacion == 7; no crea 15.
}

[Fact]
public async Task ActualizaEstadoDelDocumento()
{
    // doc vence hoy+10, Estado VIGENTE, diasAviso 15 => queda PROXIMO.
}

[Fact]
public async Task NoGeneraParaUsuarioInactivo()
[Fact]
public async Task RespetaOptOutDeEmail()
```

To call the service: `using var scope = factory.Services.CreateScope(); var job = scope.ServiceProvider.GetRequiredService<AlertaVencimientoService>(); await job.EjecutarAsync(default);`

- [ ] **Step 2: Run tests to verify they fail**

Run: `dotnet test backend/LegajoMinero.sln --filter FullyQualifiedName~AlertaVencimientoServiceTests`
Expected: FAIL.

- [ ] **Step 3: Implement the job**

Algorithm:
1. `hoy = ZonaHoraria.Hoy()`.
2. Load active types; load documents of `Usuario.Activo` with `TieneVencimiento && FechaVencimiento != null`, including user and type.
3. For each document: compute `nuevoEstado = CalcularEstadoDocumento(hoy, ...)`; if different update `Estado` (do **not** touch `FechaActualizacion`); count updated.
4. `dias = fecha.DayNumber - hoy.DayNumber`. If `dias > 15` skip.
5. `umbral = new[] { 15, 7, 3, 0 }.Where(t => dias <= t).Min()`.
6. If no `Alerta` exists with same `IdDocumento`, `DiasAnticipacion == umbral`, `Origen == AUTOMATICA` and `FechaEnvio >= documento.FechaActualizacion`, call `NotificacionService.CrearAsync(..., PUSH, umbral, mensaje, ct)`.
7. `SaveChangesAsync` once at the end (the notification service saves; either batching or per-doc is fine, but tests assert counts).
8. Message: `"Tu documento {tipo} vence en {dias} día(s) ({fecha:yyyy-MM-dd})."` For `dias <= 0`: `"Tu documento {tipo} está vencido o vence hoy."`.

Background service: on start, if `Alertas:BackgroundEnabled != false`, run once; then loop `Task.Delay(TimeSpan.FromHours(config.GetValue("Alertas:IntervaloHoras", 24)))`; catch and log exceptions. Register `AddHostedService<AlertaVencimientoBackgroundService>()`.

`ApiFactory`: `builder.UseSetting("Alertas:BackgroundEnabled", "false")` so tests are deterministic.

- [ ] **Step 4: Run tests to verify they pass**

Run: `dotnet test backend/LegajoMinero.sln --filter FullyQualifiedName~AlertaVencimientoServiceTests`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/LegajoMinero.Api/Application/Services/AlertaVencimientoService.cs backend/LegajoMinero.Api/Infrastructure/Background/AlertaVencimientoBackgroundService.cs backend/LegajoMinero.Api/Program.cs backend/LegajoMinero.Api/appsettings.json backend/LegajoMinero.Tests/ApiFactory.cs backend/LegajoMinero.Tests/AlertaVencimientoServiceTests.cs
git commit -m "feat: job diario de alertas de vencimiento idempotente"
```

---

### Task 8: Backups con pg_dump, fallback EF y endpoints

**Files:**
- Create: `backend/LegajoMinero.Api/Application/DTOs/BackupDtos.cs`
- Create: `backend/LegajoMinero.Api/Infrastructure/Backup/PostgresBackupExecutor.cs`
- Create: `backend/LegajoMinero.Api/Application/Services/BackupService.cs`
- Create: `backend/LegajoMinero.Tests/BackupFlowTests.cs`
- Modify: `backend/LegajoMinero.Api/Controllers/AdminController.cs`
- Modify: `backend/LegajoMinero.Api/Program.cs`
- Modify: `backend/LegajoMinero.Tests/ApiFactory.cs`
- Modify: `backend/LegajoMinero.Api/appsettings.json`

**Interfaces:**
- Produces: `PostgresBackupExecutor.EjecutarAsync(string rutaDestino, CancellationToken ct) -> Task<BackupExecution>`
- Produces: `BackupExecution(bool Exitoso, long TamanoBytes, string? Error)`.
- Produces: `BackupService.EjecutarAsync(CancellationToken ct) -> Task<AdminResult<BackupResponse>>`
- Produces: `BackupService.ListarAsync(CancellationToken ct) -> Task<IReadOnlyList<BackupResponse>>`
- Produces: `BackupService.DescargarAsync(int idBackup, CancellationToken ct) -> Task<AdminResult<ArchivoDescarga>>`
- Produces: `BackupService.VerificarRestoreAsync(int idBackup, CancellationToken ct) -> Task<OperationResult>`.
- Produces DTO: `BackupResponse(int IdBackup, DateTime FechaBackup, decimal TamanoMb, string TipoBackup, bool Exitoso, string NombreArchivo)`.

- [ ] **Step 1: Write the failing tests**

```csharp
[Fact]
public async Task Admin_EjecutaBackupConFallbackYLoLista()
{
    // ApiFactory fuerza Backup:PgDumpPath inválido.
    // POST /api/admin/backups/ejecutar => 200, exitoso true, archivo en factory.BackupsPath.
    // GET /api/admin/backups => contiene el backup.
}

[Fact]
public async Task Admin_DescargaYVerificaBackup()
[Fact]
public async Task Trabajador_NoPuedeEjecutarBackup_403()
[Fact]
public async Task BackupCorrupto_VerificacionDevuelve400()
[Fact]
public async Task BackupInexistente_404()
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `dotnet test backend/LegajoMinero.sln --filter FullyQualifiedName~BackupFlowTests`
Expected: FAIL.

- [ ] **Step 3: Implement executor**

- Resolve directory from `Storage:BackupsPath` (default `./storage/backups`), create it.
- File name: `legajo_minero_yyyyMMdd_HHmmss.<sql|json>`.
- `pg_dump`: resolve `Backup:PgDumpPath` else `pg_dump`; use `NpgsqlConnectionStringBuilder` from `ConnectionStrings:DefaultConnection`; `ProcessStartInfo` with `ArgumentList` (`--host`, `--port`, `--username`, `--dbname`, `--file`, `--no-owner`, `--no-privileges`), `PGPASSWORD` env, 120 s timeout; success if exit 0 and file length > 0.
- Fallback: serialize a JSON object with arrays for `usuarios`, `tipos_documento`, `documentos`, `verificaciones`, `alertas`, `sesiones`, `backups`; then deserialize it to validate. Delete partial files on failure.
- `.sql` verification: contains `"PostgreSQL database dump"` and length > 0; `.json`: parses as JSON.

- [ ] **Step 4: Implement service and routes**

- `EjecutarAsync`: executor; record `Backup { FechaBackup = UtcNow, TamanoMb, UbicacionUrl = nombreArchivo, TipoBackup = COMPLETO, Exitoso }`; if !exitoso return 500 with problem; if exitoso return 200.
- `ListarAsync`: order desc, map file name.
- `DescargarAsync`: 404 if record missing or file missing; resolve `Path.Combine(backupsDir, Path.GetFileName(record.UbicacionUrl))`; reject if `Path.GetFileName` differs (path traversal guard); return `FileStream` content type `application/octet-stream`.
- `VerificarRestoreAsync`: 404/400; validate as above.
- Routes: `GET /api/admin/backups`, `POST /api/admin/backups/ejecutar`, `GET /api/admin/backups/{id:int}/descargar`, `POST /api/admin/backups/{id:int}/verificar-restore`.
- `ApiFactory`: add `public string BackupsPath { get; } = Path.Combine(Path.GetTempPath(), "legajo-tests-backups", Guid.NewGuid().ToString("N"));`, `UseSetting("Storage:BackupsPath", BackupsPath)`, `UseSetting("Backup:PgDumpPath", "pg_dump-inexistente")`, and delete the directory in `Dispose`.
- `appsettings.json`: add `Backup` section (`PgDumpPath` empty, `ExternalBackupWebhookUrl` empty).

- [ ] **Step 5: Run tests to verify they pass**

Run: `dotnet test backend/LegajoMinero.sln --filter FullyQualifiedName~BackupFlowTests`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/LegajoMinero.Api/Application/DTOs/BackupDtos.cs backend/LegajoMinero.Api/Infrastructure/Backup/PostgresBackupExecutor.cs backend/LegajoMinero.Api/Application/Services/BackupService.cs backend/LegajoMinero.Api/Controllers/AdminController.cs backend/LegajoMinero.Api/Program.cs backend/LegajoMinero.Api/appsettings.json backend/LegajoMinero.Tests/ApiFactory.cs backend/LegajoMinero.Tests/BackupFlowTests.cs
git commit -m "feat: backups con pg_dump, fallback EF y verificacion"
```

---

### Task 9: Retención documental y webhook externo

**Files:**
- Create: `backend/LegajoMinero.Api/Application/Services/RetencionDocumentalService.cs`
- Create: `backend/LegajoMinero.Tests/RetencionDocumentalTests.cs`
- Create: `backend/LegajoMinero.Tests/BackupWebhookTests.cs`
- Modify: `backend/LegajoMinero.Api/Application/Services/BackupService.cs`
- Modify: `backend/LegajoMinero.Api/Infrastructure/Background/AlertaVencimientoBackgroundService.cs`
- Modify: `backend/LegajoMinero.Api/Program.cs`
- Modify: `backend/LegajoMinero.Tests/ApiFactory.cs`

**Interfaces:**
- Produces: `RetencionDocumentalService.AplicarAsync(CancellationToken ct) -> Task<RetencionResultado>`
- Produces: `RetencionResultado(int DocumentosArchivados, string? NombreZip)`.
- Consumes: `IAlmacenamientoService.RutaAbsoluta`, `IAlmacenamientoService.Eliminar`.

- [ ] **Step 1: Write the failing tests**

```csharp
[Fact]
public async Task ArchivaDocumentosDeInactivoAntiguo()
{
    // usuario Activo=false, UltimoAcceso=UtcNow-800d; doc vencido hace 800d con archivo real.
    // AplicarAsync => 1; archivo original borrado; RutaArchivo empieza "ARCHIVADO_ZIP:";
    // existe un .zip en backups/archivo_historico con una entrada.
}

[Fact]
public async Task NoArchivaTrabajadorActivo()
[Fact]
public async Task NoArchivaInactivoReciente()
[Fact]
public async Task NoArchivaDocumentoNoVencidoHace2Anios()

[Fact]
public async Task BackupExitosoDisparaWebhook()
{
    // ApiFactory.ExternalBackupWebhookUrl = "https://backup.test/hook";
    // ejecutar backup; Assert BackupWebhookHandler.LastRequest no nulo y contiene el nombre del archivo.
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `dotnet test backend/LegajoMinero.sln --filter "FullyQualifiedName~RetencionDocumentalTests|FullyQualifiedName~BackupWebhookTests"`
Expected: FAIL.

- [ ] **Step 3: Implement retention**

- Cutoff: `DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-730))` and `DateTime.UtcNow.AddDays(-730)`.
- Candidates: `Rol == TRABAJADOR`, `!Activo`, and last activity — max of `UltimoAcceso`, `FechaRegistro` and the newest `Documento.FechaActualizacion` — older than `cutoffUtc`; documents with `FechaVencimiento < cutoffDate` and `RutaArchivo` not starting `ARCHIVADO_ZIP:`.
- For each candidate verify file exists; if not, skip.
- Create `backupsDir/archivo_historico/archivo_yyyyMMdd_HHmmss_<8hex>.zip`; add entries named `{idDocumento}_{Path.GetFileName(ruta)}`; write zip first.
- After the zip is closed: update `RutaArchivo = $"ARCHIVADO_ZIP:{zipName}"`, `FechaActualizacion = UtcNow` and **save the DB before deleting** the original. Then call `IAlmacenamientoService.Eliminar`; a delete failure is logged but doesn't lose data.
- If no files, return `(0, null)`.

- [ ] **Step 4: Wire retention and webhook**

- `AlertaVencimientoBackgroundService` resolves `RetencionDocumentalService` after the alert job and calls `AplicarAsync`; log result.
- `BackupService`: after a successful local backup, if `Backup:ExternalBackupWebhookUrl` is non-empty, `POST` multipart (`archivo`, `nombre`, `tamanoMb`, `fecha`) with `IHttpClientFactory.CreateClient("backup")`, timeout 30 s. Catch/log failures; never mark backup failed for webhook errors.
- `Program.cs`: `builder.Services.AddHttpClient("backup");` and register `RetencionDocumentalService`.
- `ApiFactory`: add `RecordingHttpMessageHandler BackupWebhookHandler`, register named client, property `ExternalBackupWebhookUrl` applied via `UseSetting`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `dotnet test backend/LegajoMinero.sln --filter "FullyQualifiedName~RetencionDocumentalTests|FullyQualifiedName~BackupWebhookTests"`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/LegajoMinero.Api/Application/Services/RetencionDocumentalService.cs backend/LegajoMinero.Api/Application/Services/BackupService.cs backend/LegajoMinero.Api/Infrastructure/Background/AlertaVencimientoBackgroundService.cs backend/LegajoMinero.Api/Program.cs backend/LegajoMinero.Tests/ApiFactory.cs backend/LegajoMinero.Tests/RetencionDocumentalTests.cs backend/LegajoMinero.Tests/BackupWebhookTests.cs
git commit -m "feat: retencion documental en ZIP y webhook de backups"
```

---

### Task 10: Índices, migración, documentación y verificación final

**Files:**
- Modify: `backend/LegajoMinero.Api/Infrastructure/Data/Configurations/AlertaConfiguration.cs`
- Modify: `backend/LegajoMinero.Api/Infrastructure/Data/Configurations/UsuarioConfiguration.cs`
- Create: `backend/LegajoMinero.Api/Infrastructure/Data/Migrations/<timestamp>_Parte3Indices.cs` (generada)
- Modify: `README.md`
- Modify: `backend/LegajoMinero.Api/appsettings.Development.example.json`

- [ ] **Step 1: Add indexes**

- `AlertaConfiguration`: `builder.HasIndex(x => new { x.IdDocumento, x.DiasAnticipacion, x.Origen, x.FechaEnvio });`
- `UsuarioConfiguration`: `builder.HasIndex(x => x.NombreCompleto);`

- [ ] **Step 2: Generate migration**

Run:

```bash
dotnet tool install --global dotnet-ef --version 10.*
cd backend
dotnet ef migrations add Parte3Indices --project LegajoMinero.Api --startup-project LegajoMinero.Api
```

Expected: migration created with the two `CreateIndex` calls.

- [ ] **Step 3: Update docs**

- README status: `Día 8 de 15 — Parte 3 completada` y tabla de endpoints de admin/alertas/backups.
- `appsettings.Development.example.json`: secciones `Email` y `Backup` con placeholders vacíos.
- Mencionar `Alertas:BackgroundEnabled` y `Alertas:IntervaloHoras`.

- [ ] **Step 4: Run the full verification**

Run:

```bash
dotnet build backend/LegajoMinero.sln -v minimal
dotnet test backend/LegajoMinero.sln --no-build
cd frontend && npm ci && npm run lint && npm run build
```

Expected: build 0 errores; **todos** los tests pasan; frontend build OK.

- [ ] **Step 5: Commit**

```bash
git add backend/LegajoMinero.Api/Infrastructure/Data/Configurations backend/LegajoMinero.Api/Infrastructure/Data/Migrations README.md backend/LegajoMinero.Api/appsettings.Development.example.json
git commit -m "chore: indices, migracion y documentacion de Parte 3"
```

---

## Self-review checklist

- [ ] Cada endpoint de la spec tiene tarea: padrón, detalle, roles, baja, reset, CSV, revisar, notificar, carga delegada, catálogo, alertas, job, backups, retención.
- [ ] Los cinco Review Focus tienen test en su tarea.
- [ ] Nombres de DTOs y firmas coinciden entre tareas (`AdminResult<T>`, `NotificacionService.CrearAsync`, etc.).
- [ ] No hay pasos "TBD" ni código duplicado innecesario.
