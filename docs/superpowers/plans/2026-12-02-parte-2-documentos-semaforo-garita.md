# Parte 2 — Documentos, Semáforo y Garita: Plan de Implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar en el backend la gestión documental (carga/reemplazo/borrado/descarga), el motor del semáforo de aptitud y la verificación pública por QR y DNI, con tests TDD.

**Architecture:** Capas existentes (`Controllers → Application/Services → Infrastructure`). La lógica de aptitud vive en `Domain/Services/SemaforoCalculator` (pura y reutilizable); el almacenamiento físico en `Infrastructure/Storage/AlmacenamientoService`; cada responsabilidad en un servicio separado para respetar los 10 servicios de la tesis.

**Tech Stack:** .NET 10, ASP.NET Core, EF Core 10, PostgreSQL 16, xUnit, `WebApplicationFactory`.

**Spec:** `docs/superpowers/specs/2026-12-02-parte-2-documentos-semaforo-garita-design.md`

## Global Constraints

- .NET 10 / EF Core 10 / PostgreSQL 16 en puerto 5433; **no** crear migraciones nuevas.
- Tamaño máximo de archivo: `5 * 1024 * 1024` bytes; extensiones `.jpg/.jpeg/.png/.pdf`.
- Magic bytes: JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`, PDF `25 50 44 46`.
- "Hoy" siempre en `America/Argentina/San_Juan` (UTC-3), con fallback `Argentina Standard Time`.
- Rate limiting: `/api/verificacion/*` = 30 req/min por IP; general = 120 req/min.
- Mensajes de error en español; respuestas de error con `ProblemDetails`.
- `idUsuario` del JWT: claim `ClaimTypes.NameIdentifier`; rol en `ClaimTypes.Role`.
- Tests de integración con `ApiFactory` (PostgreSQL aislado) y storage temporal por factory.
- Cada tarea termina con `dotnet test` verde y un commit propio.
- Los tests que usan DTOs incluyen `using LegajoMinero.Api.Application.DTOs;` y `using System.Net.Http.Json;`.

## Review Focus

1. Archivo con extensión válida y contenido distinto (`.pdf` que en realidad es ZIP/EXE) → debe rechazarse por magic bytes.
2. Archivo de exactamente 5 MB → se acepta; 1 byte más → se rechaza.
3. Vencimiento exactamente hoy o exactamente a `diasAviso` días → no debe marcarse `VENCIDO` ni `PROXIMO` de más.
4. Usuario inactivo con todos los documentos vigentes y validados → `ROJO`, nunca `VERDE`.
5. QR inexistente o DNI con espacios/formato raro → `404`/`400` sin auditar ni filtrar datos.

---

### Task 1: Zona horaria y motor del semáforo

**Files:**
- Create: `backend/LegajoMinero.Api/Domain/Services/ZonaHoraria.cs`
- Create: `backend/LegajoMinero.Api/Domain/Services/SemaforoCalculator.cs`
- Test: `backend/LegajoMinero.Tests/SemaforoCalculatorTests.cs`

**Interfaces:**
- Produces:
  - `static class ZonaHoraria { static TimeZoneInfo SanJuan { get; } static DateOnly Hoy(); }`
  - `record SemaforoResultado(string Semaforo, string? Motivo)`
  - `static class SemaforoCalculator` con constantes `Rojo="ROJO"`, `Amarillo="AMARILLO"`, `Verde="VERDE"`, `MotivoInactivo`, `MotivoFaltantes`, `MotivoVencidos`, `MotivoProximos`, y métodos:
    - `static EstadoDocumento CalcularEstadoDocumento(DateOnly hoy, bool tieneVencimiento, DateOnly? fechaVencimiento, int diasAviso)`
    - `static SemaforoResultado CalcularSemaforoGeneral(DateOnly hoy, bool usuarioActivo, IReadOnlyCollection<TipoDocumento> tiposActivos, IReadOnlyCollection<Documento> documentos)`

- [ ] **Step 1: Escribir los tests que fallan**

```csharp
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Domain.Services;

namespace LegajoMinero.Tests;

public class SemaforoCalculatorTests
{
    private static readonly DateOnly Hoy = new(2026, 12, 2);

    private static TipoDocumento Tipo(int id = 1, bool obligatorio = true, int diasAviso = 15) =>
        new() { IdTipoDocumento = id, Nombre = $"Tipo {id}", Obligatorio = obligatorio, DiasAviso = diasAviso, Activo = true };

    private static Documento Doc(TipoDocumento tipo, bool tieneVencimiento, DateOnly? vence,
        EstadoRevision revision = EstadoRevision.VALIDADO) =>
        new()
        {
            IdDocumento = tipo.IdTipoDocumento,
            IdTipoDocumento = tipo.IdTipoDocumento,
            TipoDocumento = tipo,
            TieneVencimiento = tieneVencimiento,
            FechaVencimiento = vence,
            EstadoRevision = revision
        };

    [Theory]
    [InlineData(false, null, EstadoDocumento.VIGENTE)]                 // sin vencimiento
    [InlineData(true, "2026-12-01", EstadoDocumento.VENCIDO)]          // ayer
    [InlineData(true, "2026-12-02", EstadoDocumento.PROXIMO)]          // hoy (borde)
    [InlineData(true, "2026-12-17", EstadoDocumento.PROXIMO)]          // hoy + diasAviso (borde)
    [InlineData(true, "2026-12-18", EstadoDocumento.VIGENTE)]          // hoy + diasAviso + 1
    public void CalcularEstadoDocumento_RespetaBordes(bool tiene, string? vence, EstadoDocumento esperado)
    {
        var fecha = vence is null ? (DateOnly?)null : DateOnly.Parse(vence);
        Assert.Equal(esperado, SemaforoCalculator.CalcularEstadoDocumento(Hoy, tiene, fecha, 15));
    }

    [Fact]
    public void Inactivo_EsRojo_AunqueTodoEsteVigente()
    {
        var tipo = Tipo();
        var resultado = SemaforoCalculator.CalcularSemaforoGeneral(Hoy, false, [tipo], [Doc(tipo, false, null)]);
        Assert.Equal(SemaforoCalculator.Rojo, resultado.Semaforo);
        Assert.Equal(SemaforoCalculator.MotivoInactivo, resultado.Motivo);
    }

    [Fact]
    public void FaltaObligatorio_EsRojo()
    {
        var tipo = Tipo();
        var resultado = SemaforoCalculator.CalcularSemaforoGeneral(Hoy, true, [tipo], []);
        Assert.Equal(SemaforoCalculator.Rojo, resultado.Semaforo);
        Assert.Equal(SemaforoCalculator.MotivoFaltantes, resultado.Motivo);
    }

    [Fact]
    public void Vencido_EsRojo()
    {
        var tipo = Tipo();
        var resultado = SemaforoCalculator.CalcularSemaforoGeneral(Hoy, true, [tipo], [Doc(tipo, true, Hoy.AddDays(-1))]);
        Assert.Equal(SemaforoCalculator.Rojo, resultado.Semaforo);
    }

    [Fact]
    public void Observado_EsRojo()
    {
        var tipo = Tipo();
        var resultado = SemaforoCalculator.CalcularSemaforoGeneral(
            Hoy, true, [tipo], [Doc(tipo, false, null, EstadoRevision.OBSERVADO)]);
        Assert.Equal(SemaforoCalculator.Rojo, resultado.Semaforo);
    }

    [Fact]
    public void Proximo_EsAmarillo()
    {
        var tipo = Tipo();
        var resultado = SemaforoCalculator.CalcularSemaforoGeneral(Hoy, true, [tipo], [Doc(tipo, true, Hoy.AddDays(5))]);
        Assert.Equal(SemaforoCalculator.Amarillo, resultado.Semaforo);
    }

    [Fact]
    public void Pendiente_EsAmarillo()
    {
        var tipo = Tipo();
        var resultado = SemaforoCalculator.CalcularSemaforoGeneral(
            Hoy, true, [tipo], [Doc(tipo, false, null, EstadoRevision.PENDIENTE)]);
        Assert.Equal(SemaforoCalculator.Amarillo, resultado.Semaforo);
    }

    [Fact]
    public void TodoVigenteYValidado_EsVerde()
    {
        var tipo = Tipo();
        var resultado = SemaforoCalculator.CalcularSemaforoGeneral(Hoy, true, [tipo], [Doc(tipo, true, Hoy.AddDays(60))]);
        Assert.Equal(SemaforoCalculator.Verde, resultado.Semaforo);
        Assert.Null(resultado.Motivo);
    }

    [Fact]
    public void DocumentoDeTipoInactivo_NoAfecta()
    {
        var activo = Tipo(1);
        var inactivo = Tipo(2);
        inactivo.Activo = false;
        var docVencidoDeTipoInactivo = Doc(inactivo, true, Hoy.AddDays(-30));
        var resultado = SemaforoCalculator.CalcularSemaforoGeneral(
            Hoy, true, [activo], [Doc(activo, false, null), docVencidoDeTipoInactivo]);
        Assert.Equal(SemaforoCalculator.Verde, resultado.Semaforo);
    }
}
```

- [ ] **Step 2: Correr los tests y verificar que fallan**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~SemaforoCalculatorTests"`
Expected: FAIL (tipos `ZonaHoraria`/`SemaforoCalculator` no existen).

- [ ] **Step 3: Implementar**

`ZonaHoraria`: resolver `TimeZoneInfo` intentando `"America/Argentina/San_Juan"` y, ante `TimeZoneNotFoundException`, `"Argentina Standard Time"`. `Hoy()` = `DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, SanJuan))`.

`SemaforoCalculator`:
- `CalcularEstadoDocumento`: si `!tieneVencimiento` → `VIGENTE`; si `fecha < hoy` → `VENCIDO`; si `fecha.DayNumber - hoy.DayNumber <= diasAviso` → `PROXIMO`; si no → `VIGENTE`.
- `CalcularSemaforoGeneral`: filtrar documentos a `tiposActivos`; calcular faltantes obligatorios; evaluar en orden: inactivo, faltantes, vencido/observado, proximo/pendiente, verde.
- Constantes de motivo exactas:
  - `MotivoInactivo = "TRABAJADOR INACTIVO / NO HABILITADO"`
  - `MotivoFaltantes = "FALTAN DOCUMENTOS OBLIGATORIOS"`
  - `MotivoVencidos = "HAY DOCUMENTOS VENCIDOS U OBSERVADOS"`
  - `MotivoProximos = "HAY DOCUMENTOS PRÓXIMOS A VENCER O PENDIENTES DE REVISIÓN"`

- [ ] **Step 4: Correr los tests y verificar que pasan**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~SemaforoCalculatorTests"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/LegajoMinero.Api/Domain/Services backend/LegajoMinero.Tests/SemaforoCalculatorTests.cs
git commit -m "feat: motor de semaforo y zona horaria San Juan"
```

---

### Task 2: Validación de firma de archivos y almacenamiento en disco

**Files:**
- Create: `backend/LegajoMinero.Api/Infrastructure/Storage/FileSignatureValidator.cs`
- Create: `backend/LegajoMinero.Api/Application/Interfaces/IAlmacenamientoService.cs`
- Create: `backend/LegajoMinero.Api/Infrastructure/Storage/AlmacenamientoService.cs`
- Create: `backend/LegajoMinero.Api/Infrastructure/Storage/ArchivoInvalidoException.cs`
- Modify: `backend/LegajoMinero.Api/Program.cs` (registrar `IAlmacenamientoService`)
- Test: `backend/LegajoMinero.Tests/FileSignatureValidatorTests.cs`
- Test: `backend/LegajoMinero.Tests/AlmacenamientoServiceTests.cs`

**Interfaces:**
- Produces:
  - `static class FileSignatureValidator` con `const long TamanoMaximoBytes = 5 * 1024 * 1024`, `IReadOnlyDictionary<string,string> ExtensionesPermitidas`, `static string? Validar(string nombreArchivo, string? contentType, ReadOnlySpan<byte> cabecera)` (null = válido) y `static bool FirmaCoincide(string extension, ReadOnlySpan<byte> cabecera)`.
  - `record ArchivoGuardado(string NombreOriginal, string RutaRelativa, string ContentType, long TamanoBytes)`
  - `interface IAlmacenamientoService { Task<ArchivoGuardado> GuardarAsync(int idUsuario, int idTipoDocumento, IFormFile archivo, CancellationToken ct = default); void Eliminar(string rutaRelativa); Task<Stream?> AbrirAsync(string rutaRelativa, CancellationToken ct = default); string RutaAbsoluta(string rutaRelativa); }`
  - `class ArchivoInvalidoException : Exception`

- [ ] **Step 1: Tests unitarios que fallan**

```csharp
using LegajoMinero.Api.Infrastructure.Storage;

namespace LegajoMinero.Tests;

public class FileSignatureValidatorTests
{
    private static readonly byte[] Pdf = "%PDF-1.7"u8.ToArray();
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00];
    private static readonly byte[] Jpg = [0xFF, 0xD8, 0xFF, 0xE0, 0x00];
    private static readonly byte[] Exe = [0x4D, 0x5A, 0x90, 0x00];

    [Fact] public void PdfValido_Pasa() => Assert.Null(FileSignatureValidator.Validar("a.pdf", "application/pdf", Pdf));
    [Fact] public void PngValido_Pasa() => Assert.Null(FileSignatureValidator.Validar("a.png", "image/png", Png));
    [Fact] public void JpgValido_Pasa() => Assert.Null(FileSignatureValidator.Validar("a.jpg", "image/jpeg", Jpg));
    [Fact] public void ExeRenombradoPdf_Falla() => Assert.NotNull(FileSignatureValidator.Validar("a.pdf", "application/pdf", Exe));
    [Fact] public void MimeIncoherente_Falla() => Assert.NotNull(FileSignatureValidator.Validar("a.pdf", "image/png", Pdf));
    [Fact] public void ExtensionNoPermitida_Falla() => Assert.NotNull(FileSignatureValidator.Validar("a.exe", "application/octet-stream", Exe));
}
```

```csharp
using LegajoMinero.Api.Infrastructure.Storage;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;

namespace LegajoMinero.Tests;

public class AlmacenamientoServiceTests : IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), "legajo-storage-tests", Guid.NewGuid().ToString("N"));
    private readonly AlmacenamientoService _service;

    public AlmacenamientoServiceTests()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Storage:DocumentsPath"] = _root })
            .Build();
        _service = new AlmacenamientoService(config, NullLogger<AlmacenamientoService>.Instance);
    }

    private static IFormFile File(byte[] bytes, string name, string contentType) =>
        new FormFile(new MemoryStream(bytes), 0, bytes.Length, "archivo", name) { Headers = new HeaderDictionary(), ContentType = contentType };

    [Fact]
    public async Task Guardar_EscribeArchivoYDevuelveRutaRelativa()
    {
        var bytes = "%PDF-1.7 contenido"u8.ToArray();
        var guardado = await _service.GuardarAsync(7, 3, File(bytes, "cert.pdf", "application/pdf"));
        Assert.True(System.IO.File.Exists(_service.RutaAbsoluta(guardado.RutaRelativa)));
        Assert.Equal("application/pdf", guardado.ContentType);
        Assert.StartsWith("7_3_", guardado.RutaRelativa);
    }

    [Fact]
    public async Task Guardar_Excede5MB_Falla()
    {
        var grande = new byte[5 * 1024 * 1024 + 1];
        "%PDF-"u8.ToArray().CopyTo(grande, 0);
        await Assert.ThrowsAsync<ArchivoInvalidoException>(
            () => _service.GuardarAsync(1, 1, File(grande, "grande.pdf", "application/pdf")));
    }

    [Fact]
    public async Task Guardar_FirmaInvalida_Falla()
    {
        await Assert.ThrowsAsync<ArchivoInvalidoException>(
            () => _service.GuardarAsync(1, 1, File([0x4D, 0x5A], "malo.pdf", "application/pdf")));
    }

    [Fact]
    public async Task Eliminar_BorraArchivo()
    {
        var guardado = await _service.GuardarAsync(1, 1, File("%PDF-1.7"u8.ToArray(), "x.pdf", "application/pdf"));
        var ruta = _service.RutaAbsoluta(guardado.RutaRelativa);
        _service.Eliminar(guardado.RutaRelativa);
        Assert.False(System.IO.File.Exists(ruta));
    }

    public void Dispose()
    {
        if (Directory.Exists(_root)) Directory.Delete(_root, recursive: true);
    }
}
```

- [ ] **Step 2: Correr y verificar que fallan**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~FileSignatureValidatorTests|FullyQualifiedName~AlmacenamientoServiceTests"`
Expected: FAIL (tipos no existen).

- [ ] **Step 3: Implementar**

- `FileSignatureValidator.Validar`: ext permitida, `contentType` sin parámetros comparado sin mayúsculas, y `FirmaCoincide`.
- `AlmacenamientoService`: raíz `Storage:DocumentsPath` (default `./storage/documentos`); leer bytes a memoria; validar tamaño (no vacío, `<= 5 MB`) y firma; nombre `$"{idUsuario}_{idTipoDocumento}_{Guid.NewGuid():N}{ext}"`; crear carpeta; escribir; devolver `ArchivoGuardado`.
- `Eliminar`/`AbrirAsync`/`RutaAbsoluta`: usar solo `Path.GetFileName(rutaRelativa)` para evitar path traversal.
- Registrar en `Program.cs`: `builder.Services.AddSingleton<IAlmacenamientoService, AlmacenamientoService>();`

- [ ] **Step 4: Correr y verificar que pasan**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~FileSignatureValidatorTests|FullyQualifiedName~AlmacenamientoServiceTests"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/LegajoMinero.Api/Infrastructure/Storage backend/LegajoMinero.Api/Application/Interfaces/IAlmacenamientoService.cs backend/LegajoMinero.Api/Program.cs backend/LegajoMinero.Tests/FileSignatureValidatorTests.cs backend/LegajoMinero.Tests/AlmacenamientoServiceTests.cs
git commit -m "feat: almacenamiento seguro de archivos con validacion de firma"
```

---

### Task 3: Harness de tests, DTOs base y catálogo de tipos de documento

**Files:**
- Create: `backend/LegajoMinero.Tests/TestHelpers.cs`
- Modify: `backend/LegajoMinero.Tests/ApiFactory.cs`
- Create: `backend/LegajoMinero.Api/Application/DTOs/DocumentoDtos.cs`
- Create: `backend/LegajoMinero.Api/Application/Services/TipoDocumentoService.cs`
- Create: `backend/LegajoMinero.Api/Controllers/TiposDocumentoController.cs`
- Modify: `backend/LegajoMinero.Api/Program.cs` (registrar `TipoDocumentoService`)
- Test: `backend/LegajoMinero.Tests/TiposDocumentoFlowTests.cs`

**Interfaces:**
- Produces:
  - `record TipoDocumentoResponse(int IdTipoDocumento, string Nombre, string? Descripcion, bool Obligatorio, int DiasAviso)`
  - `TipoDocumentoService.ListarAsync(CancellationToken)` → `Task<IReadOnlyList<TipoDocumentoResponse>>`
  - Helpers de test:
    - `Task<AuthResponse> RegistrarAsync(this HttpClient client, string? email = null, string? dni = null)`
    - `Task<HttpClient> CreateWorkerClientAsync(this ApiFactory factory)` (guarda `factory.LastWorkerAuth`)
    - `Task<(HttpClient Client, AuthResponse Auth)> CreateWorkerWithAuthAsync(this ApiFactory factory)`
    - `Task<HttpClient> CreateAdminClientAsync(this ApiFactory factory)` (admin email `admin-test@legajo.test`, password `AdminTest123!`)
    - `TipoDocumento SeedTipo(this ApiFactory factory, string nombre, bool obligatorio = false, int diasAviso = 15, bool activo = true)`
    - `AppDbContext GetDbContext(this ApiFactory factory)`

- [ ] **Step 1: Test que falla**

```csharp
using System.Net;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;

namespace LegajoMinero.Tests;

public class TiposDocumentoFlowTests
{
    [Fact]
    public async Task SinToken_Devuelve401()
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/tipos-documento")).StatusCode);
    }

    [Fact]
    public async Task Autenticado_DevuelveSoloActivos()
    {
        using var factory = new ApiFactory();
        factory.SeedTipo("Examen Médico", obligatorio: true);
        factory.SeedTipo("Tipo Viejo", activo: false);
        using var client = await factory.CreateWorkerClientAsync();

        var tipos = await client.GetFromJsonAsync<List<TipoDocumentoResponse>>("/api/tipos-documento");

        Assert.NotNull(tipos);
        Assert.Single(tipos!);
        Assert.Equal("Examen Médico", tipos![0].Nombre);
        Assert.True(tipos[0].Obligatorio);
    }
}
```

- [ ] **Step 2: Correr y verificar que fallan**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~TiposDocumentoFlowTests"`
Expected: FAIL (endpoint no existe).

- [ ] **Step 3: Implementar**

- `ApiFactory`: crear `_storagePath` temporal; en `ConfigureWebHost` `builder.UseSetting("Storage:DocumentsPath", _storagePath)`; borrar carpeta en `Dispose`. Exponer `StoragePath`.
- `TestHelpers`: registro vía `/api/auth/registrar`, set de `Authorization: Bearer`; `CreateAdminClientAsync` inserta admin directo con `IPasswordHasher<Usuario>` (`AdminTest123!`) y luego hace login; `SeedTipo` inserta en `db.TiposDocumento`; `CreateWorkerWithAuthAsync` devuelve `(HttpClient, AuthResponse)` y guarda `LastWorkerAuth`; `GetDbContext` abre un scope y devuelve el `AppDbContext`.
- `TipoDocumentoService.ListarAsync`: `Where(t => t.Activo)` ordenado por nombre, mapear a `TipoDocumentoResponse`.
- `TiposDocumentoController`: `[ApiController] [Route("api/tipos-documento")] [Authorize]`, `GET` → `Ok(await _service.ListarAsync(ct))`.
- Registrar `TipoDocumentoService` en `Program.cs`.

- [ ] **Step 4: Correr y verificar que pasan**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~TiposDocumentoFlowTests"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/LegajoMinero.Tests/ApiFactory.cs backend/LegajoMinero.Tests/TestHelpers.cs backend/LegajoMinero.Tests/TiposDocumentoFlowTests.cs backend/LegajoMinero.Api/Application/DTOs/DocumentoDtos.cs backend/LegajoMinero.Api/Application/Services/TipoDocumentoService.cs backend/LegajoMinero.Api/Controllers/TiposDocumentoController.cs backend/LegajoMinero.Api/Program.cs
git commit -m "feat: catalogo de tipos de documento y harness de tests"
```

---

### Task 4: Carga de documentos del trabajador

**Files:**
- Modify: `backend/LegajoMinero.Api/Application/DTOs/DocumentoDtos.cs`
- Create: `backend/LegajoMinero.Api/Application/Services/DocumentoService.cs`
- Create: `backend/LegajoMinero.Api/Controllers/DocumentosController.cs`
- Create: `backend/LegajoMinero.Api/Infrastructure/Security/ClaimsPrincipalExtensions.cs`
- Modify: `backend/LegajoMinero.Api/Program.cs`
- Test: `backend/LegajoMinero.Tests/DocumentoCargaFlowTests.cs`

**Interfaces:**
- Consumes: `IAlmacenamientoService`, `SemaforoCalculator`, `ZonaHoraria`, `TipoDocumentoResponse`.
- Produces:
  - `class CargarDocumentoRequest { int IdTipoDocumento; bool TieneVencimiento = true; string? FechaVencimiento; string? Descripcion; IFormFile Archivo; }`
  - `record DocumentoResponse(int IdDocumento, int IdTipoDocumento, string TipoNombre, bool Obligatorio, string? Descripcion, bool TieneVencimiento, DateOnly? FechaVencimiento, string Estado, string EstadoRevision, string? ObservacionRrhh, string NombreArchivo, DateTime FechaActualizacion)`
  - `record DocumentoResult(DocumentoResponse? Data, int StatusCode, string? Title = null, string? Error = null)` con `Ok`/`Fail`.
  - `DocumentoService.CargarAsync(int idUsuario, int idSubidoPor, bool subidoPorEsAdmin, CargarDocumentoRequest request, CancellationToken ct)` → `Task<DocumentoResult>`
  - `ClaimsPrincipalExtensions.GetUserId(this ClaimsPrincipal)` → `int?`

- [ ] **Step 1: Tests que fallan**

```csharp
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using LegajoMinero.Api.Domain.Enums;

namespace LegajoMinero.Tests;

public class DocumentoCargaFlowTests
{
    private static MultipartFormDataContent Form(int idTipo, string fecha, byte[] bytes, string nombre, string mime)
    {
        var form = new MultipartFormDataContent();
        form.Add(new StringContent(idTipo.ToString()), "idTipoDocumento");
        form.Add(new StringContent("true"), "tieneVencimiento");
        form.Add(new StringContent(fecha), "fechaVencimiento");
        var file = new ByteArrayContent(bytes);
        file.Headers.ContentType = new MediaTypeHeaderValue(mime);
        form.Add(file, "archivo", nombre);
        return form;
    }

    [Fact]
    public async Task CargaValida_Devuelve201YPendiente()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();

        var response = await client.PostAsync("/api/documentos/cargar",
            Form(tipo.IdTipoDocumento, "2027-01-01", "%PDF-1.7"u8.ToArray(), "medico.pdf", "application/pdf"));

        var body = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == HttpStatusCode.Created, body);
        var doc = await response.Content.ReadFromJsonAsync<DocumentoResponse>();
        Assert.Equal("PENDIENTE", doc!.EstadoRevision);
        Assert.Equal(tipo.IdTipoDocumento, doc.IdTipoDocumento);
        Assert.Single(Directory.GetFiles(factory.StoragePath));
    }

    [Fact]
    public async Task FechaPasada_Devuelve400()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();

        var response = await client.PostAsync("/api/documentos/cargar",
            Form(tipo.IdTipoDocumento, "2020-01-01", "%PDF-1.7"u8.ToArray(), "medico.pdf", "application/pdf"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task FirmaInvalida_Devuelve400()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();

        var response = await client.PostAsync("/api/documentos/cargar",
            Form(tipo.IdTipoDocumento, "2027-01-01", [0x4D, 0x5A], "medico.pdf", "application/pdf"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Duplicado_Devuelve409()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();
        await client.PostAsync("/api/documentos/cargar",
            Form(tipo.IdTipoDocumento, "2027-01-01", "%PDF-1.7"u8.ToArray(), "medico.pdf", "application/pdf"));

        var response = await client.PostAsync("/api/documentos/cargar",
            Form(tipo.IdTipoDocumento, "2027-02-01", "%PDF-1.7"u8.ToArray(), "medico2.pdf", "application/pdf"));

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task AdminCarga_QuedaValidado()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateAdminClientAsync();

        var response = await client.PostAsync("/api/documentos/cargar",
            Form(tipo.IdTipoDocumento, "2027-01-01", "%PDF-1.7"u8.ToArray(), "medico.pdf", "application/pdf"));

        var doc = await response.Content.ReadFromJsonAsync<DocumentoResponse>();
        Assert.Equal("VALIDADO", doc!.EstadoRevision);
    }
}
```

- [ ] **Step 2: Correr y verificar que fallan**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~DocumentoCargaFlowTests"`
Expected: FAIL.

- [ ] **Step 3: Implementar**

- `ClaimsPrincipalExtensions.GetUserId`: parsear `ClaimTypes.NameIdentifier`.
- `DocumentoService.CargarAsync`: validar tipo activo (400), duplicado (409), fecha (`DateOnly` `yyyy-MM-dd`, `>= ZonaHoraria.Hoy()` cuando `TieneVencimiento`); guardar archivo; crear `Documento` con `EstadoRevision = admin ? VALIDADO : PENDIENTE`, `SubidoPorId = idSubidoPor`, `Estado` calculado; si `SaveChanges` falla, borrar archivo y devolver 409.
- `DocumentosController`:
  - `[ApiController] [Route("api/documentos")] [Authorize]`
  - `[HttpPost("cargar")] [RequestSizeLimit(5_500_000)]` con `[FromForm] CargarDocumentoRequest`, `CurrentUserId`, `EsAdmin`.
- Registrar `DocumentoService` en `Program.cs`.
- `Program.cs`: `builder.Services.Configure<FormOptions>(o => o.MultipartBodyLengthLimit = 5_500_000);`

- [ ] **Step 4: Correr y verificar que pasan**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~DocumentoCargaFlowTests"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/LegajoMinero.Api/Application/DTOs/DocumentoDtos.cs backend/LegajoMinero.Api/Application/Services/DocumentoService.cs backend/LegajoMinero.Api/Controllers/DocumentosController.cs backend/LegajoMinero.Api/Infrastructure/Security/ClaimsPrincipalExtensions.cs backend/LegajoMinero.Api/Program.cs backend/LegajoMinero.Tests/DocumentoCargaFlowTests.cs
git commit -m "feat: carga de documentos con validacion y revision pendiente"
```

---

### Task 5: Reemplazo y eliminación de documentos

**Files:**
- Modify: `backend/LegajoMinero.Api/Application/DTOs/DocumentoDtos.cs`
- Modify: `backend/LegajoMinero.Api/Application/Services/DocumentoService.cs`
- Modify: `backend/LegajoMinero.Api/Controllers/DocumentosController.cs`
- Test: `backend/LegajoMinero.Tests/DocumentoGestionFlowTests.cs`

**Interfaces:**
- Consumes: `DocumentoService.CargarAsync` y `DocumentoResult`.
- Produces:
  - `class ReemplazarDocumentoRequest { IFormFile? Archivo; bool? TieneVencimiento; string? FechaVencimiento; string? Descripcion; }`
  - `DocumentoService.ReemplazarAsync(int idUsuario, int idDocumento, int idActor, bool actorEsAdmin, ReemplazarDocumentoRequest request, CancellationToken ct)` → `Task<DocumentoResult>`
  - `DocumentoService.EliminarAsync(int idUsuario, int idDocumento, CancellationToken ct)` → `Task<OperationResult>`

- [ ] **Step 1: Tests que fallan**

```csharp
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace LegajoMinero.Tests;

public class DocumentoGestionFlowTests
{
    private static async Task<DocumentoResponse> CargarAsync(HttpClient client, int idTipo, string fecha)
    {
        var form = new MultipartFormDataContent();
        form.Add(new StringContent(idTipo.ToString()), "idTipoDocumento");
        form.Add(new StringContent("true"), "tieneVencimiento");
        form.Add(new StringContent(fecha), "fechaVencimiento");
        var file = new ByteArrayContent("%PDF-1.7"u8.ToArray());
        file.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        form.Add(file, "archivo", "doc.pdf");
        var response = await client.PostAsync("/api/documentos/cargar", form);
        return (await response.Content.ReadFromJsonAsync<DocumentoResponse>())!;
    }

    [Fact]
    public async Task Reemplazo_BorraArchivoViejoYMantieneFila()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();
        var original = await CargarAsync(client, tipo.IdTipoDocumento, "2027-01-01");
        var archivoViejo = Directory.GetFiles(factory.StoragePath).Single();

        var form = new MultipartFormDataContent();
        form.Add(new StringContent("true"), "tieneVencimiento");
        form.Add(new StringContent("2027-06-01"), "fechaVencimiento");
        var file = new ByteArrayContent("%PDF-1.7 nuevo"u8.ToArray());
        file.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        form.Add(file, "archivo", "nuevo.pdf");
        var response = await client.PutAsync($"/api/documentos/{original.IdDocumento}", form);

        var actualizado = await response.Content.ReadFromJsonAsync<DocumentoResponse>();
        Assert.Equal(original.IdDocumento, actualizado!.IdDocumento);
        Assert.Equal("PENDIENTE", actualizado.EstadoRevision);
        Assert.False(File.Exists(archivoViejo));
        Assert.Single(Directory.GetFiles(factory.StoragePath));
    }

    [Fact]
    public async Task EliminarObligatorio_Devuelve403()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();
        var doc = await CargarAsync(client, tipo.IdTipoDocumento, "2027-01-01");

        Assert.Equal(HttpStatusCode.Forbidden, (await client.DeleteAsync($"/api/documentos/{doc.IdDocumento}")).StatusCode);
    }

    [Fact]
    public async Task EliminarOpcional_BorraFilaYArchivo()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Certificado de Altura", obligatorio: false);
        using var client = await factory.CreateWorkerClientAsync();
        var doc = await CargarAsync(client, tipo.IdTipoDocumento, "2027-01-01");

        var response = await client.DeleteAsync($"/api/documentos/{doc.IdDocumento}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(Directory.GetFiles(factory.StoragePath));
    }

    [Fact]
    public async Task EliminarAjeno_Devuelve404()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Certificado de Altura", obligatorio: false);
        using var dueno = await factory.CreateWorkerClientAsync();
        var doc = await CargarAsync(dueno, tipo.IdTipoDocumento, "2027-01-01");
        using var otro = await factory.CreateWorkerClientAsync();

        Assert.Equal(HttpStatusCode.NotFound, (await otro.DeleteAsync($"/api/documentos/{doc.IdDocumento}")).StatusCode);
    }
}
```

- [ ] **Step 2: Correr y verificar que fallan**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~DocumentoGestionFlowTests"`
Expected: FAIL.

- [ ] **Step 3: Implementar**

- `ReemplazarAsync`: buscar por `IdDocumento` + `IdUsuario` (404); si hay archivo nuevo, guardarlo, actualizar `Estado`, `NombreArchivo`, `RutaArchivo`, `FechaActualizacion`; validar/actualizar fecha; setear `EstadoRevision = actorEsAdmin ? VALIDADO : PENDIENTE` y `ObservacionRrhh = null`; borrar alertas del documento (`ExecuteDeleteAsync`); `SaveChanges`; borrar archivo viejo tras éxito; compensar borrando el nuevo si falla la BD.
- `EliminarAsync`: buscar por dueño (404); si `TipoDocumento.Obligatorio` → 403; remover fila; guardar; borrar archivo.
- Controller: `PUT /{id}` `[RequestSizeLimit(5_500_000)]`, `DELETE /{id}`, mapeando `DocumentoResult` y `OperationResult` a `Problem`.

- [ ] **Step 4: Correr y verificar que pasan**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~DocumentoGestionFlowTests"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/LegajoMinero.Api/Application/DTOs/DocumentoDtos.cs backend/LegajoMinero.Api/Application/Services/DocumentoService.cs backend/LegajoMinero.Api/Controllers/DocumentosController.cs backend/LegajoMinero.Tests/DocumentoGestionFlowTests.cs
git commit -m "feat: reemplazo y eliminacion segura de documentos"
```

---

### Task 6: Descarga autenticada del archivo

**Files:**
- Modify: `backend/LegajoMinero.Api/Application/Services/DocumentoService.cs`
- Modify: `backend/LegajoMinero.Api/Controllers/DocumentosController.cs`
- Test: `backend/LegajoMinero.Tests/DocumentoArchivoFlowTests.cs`

**Interfaces:**
- Produces:
  - `record ArchivoDescarga(Stream Stream, string ContentType, string NombreArchivo)`
  - `record ArchivoResult(ArchivoDescarga? Data, int StatusCode, string? Title = null, string? Error = null)`
  - `DocumentoService.AbrirArchivoAsync(int idUsuario, bool esAdmin, int idDocumento, CancellationToken ct)` → `Task<ArchivoResult>`

- [ ] **Step 1: Tests que fallan**

```csharp
using System.Net;
using System.Net.Http.Headers;

namespace LegajoMinero.Tests;

public class DocumentoArchivoFlowTests
{
    private static async Task<DocumentoResponse> CargarAsync(HttpClient client, int idTipo)
    {
        var form = new MultipartFormDataContent();
        form.Add(new StringContent(idTipo.ToString()), "idTipoDocumento");
        form.Add(new StringContent("false"), "tieneVencimiento");
        var file = new ByteArrayContent("%PDF-1.7 contenido"u8.ToArray());
        file.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        form.Add(file, "archivo", "doc.pdf");
        var response = await client.PostAsync("/api/documentos/cargar", form);
        return (await response.Content.ReadFromJsonAsync<DocumentoResponse>())!;
    }

    [Fact]
    public async Task Dueno_DescargaElArchivo()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Certificado de Altura", obligatorio: false);
        using var client = await factory.CreateWorkerClientAsync();
        var doc = await CargarAsync(client, tipo.IdTipoDocumento);

        var response = await client.GetAsync($"/api/documentos/{doc.IdDocumento}/archivo");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("application/pdf", response.Content.Headers.ContentType!.MediaType);
        var bytes = await response.Content.ReadAsByteArrayAsync();
        Assert.StartsWith("%PDF", System.Text.Encoding.ASCII.GetString(bytes));
    }

    [Fact]
    public async Task OtroTrabajador_NoPuedeDescargar()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Certificado de Altura", obligatorio: false);
        using var dueno = await factory.CreateWorkerClientAsync();
        var doc = await CargarAsync(dueno, tipo.IdTipoDocumento);
        using var otro = await factory.CreateWorkerClientAsync();

        Assert.Equal(HttpStatusCode.Forbidden, (await otro.GetAsync($"/api/documentos/{doc.IdDocumento}/archivo")).StatusCode);
    }

    [Fact]
    public async Task Admin_PuedeDescargarCualquiera()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Certificado de Altura", obligatorio: false);
        using var dueno = await factory.CreateWorkerClientAsync();
        var doc = await CargarAsync(dueno, tipo.IdTipoDocumento);
        using var admin = await factory.CreateAdminClientAsync();

        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync($"/api/documentos/{doc.IdDocumento}/archivo")).StatusCode);
    }
}
```

- [ ] **Step 2: Correr y verificar que fallan**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~DocumentoArchivoFlowTests"`
Expected: FAIL.

- [ ] **Step 3: Implementar**

- `AbrirArchivoAsync`: buscar documento (404); si no es dueño ni admin → 403; abrir stream (404 si no existe en disco); resolver MIME por extensión (`application/octet-stream` fallback); devolver `ArchivoResult`.
- Controller: `GET /{id}/archivo` → `File(stream, contentType, nombreArchivo)` cuando `Data != null`, si no `Problem`.

- [ ] **Step 4: Correr y verificar que pasan**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~DocumentoArchivoFlowTests"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/LegajoMinero.Api/Application/Services/DocumentoService.cs backend/LegajoMinero.Api/Controllers/DocumentosController.cs backend/LegajoMinero.Tests/DocumentoArchivoFlowTests.cs
git commit -m "feat: descarga autenticada de archivos"
```

---

### Task 7: Dashboard del trabajador con semáforo

**Files:**
- Modify: `backend/LegajoMinero.Api/Application/DTOs/DocumentoDtos.cs`
- Create: `backend/LegajoMinero.Api/Application/Services/UsuarioService.cs`
- Create: `backend/LegajoMinero.Api/Controllers/UsuariosController.cs`
- Modify: `backend/LegajoMinero.Api/Program.cs`
- Test: `backend/LegajoMinero.Tests/DashboardFlowTests.cs`

**Interfaces:**
- Consumes: `SemaforoCalculator`, `ZonaHoraria`, `TipoDocumentoResponse`, `DocumentoResponse`.
- Produces:
  - `record DashboardResponse(string Semaforo, string? Motivo, int Vigentes, int Proximos, int Vencidos, int Pendientes, int Observados, int Faltantes, IReadOnlyList<DocumentoResponse> Documentos, IReadOnlyList<TipoDocumentoResponse> Faltantes, DateTime FechaSincronizacionUtc)`
  - `UsuarioService.GetDashboardAsync(int idUsuario, CancellationToken ct)` → `Task<DashboardResponse?>`
  - `GET /api/usuarios/mi-dashboard`

- [ ] **Step 1: Tests que fallan**

```csharp
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace LegajoMinero.Tests;

public class DashboardFlowTests
{
    private static async Task CargarAsync(HttpClient client, int idTipo, string? fecha, bool tiene)
    {
        var form = new MultipartFormDataContent();
        form.Add(new StringContent(idTipo.ToString()), "idTipoDocumento");
        form.Add(new StringContent(tiene ? "true" : "false"), "tieneVencimiento");
        if (fecha is not null) form.Add(new StringContent(fecha), "fechaVencimiento");
        var file = new ByteArrayContent("%PDF-1.7"u8.ToArray());
        file.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        form.Add(file, "archivo", "doc.pdf");
        var r = await client.PostAsync("/api/documentos/cargar", form);
        Assert.True(r.IsSuccessStatusCode, await r.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task SinDocumentos_FaltanObligatoriosYRojo()
    {
        using var factory = new ApiFactory();
        factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();

        var dash = await client.GetFromJsonAsync<DashboardResponse>("/api/usuarios/mi-dashboard");

        Assert.Equal("ROJO", dash!.Semaforo);
        Assert.Equal(1, dash.Faltantes);
        Assert.Single(dash.Faltantes);
    }

    [Fact]
    public async Task TodoVigenteValidado_EsVerde()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var admin = await factory.CreateAdminClientAsync();
        await CargarAsync(admin, tipo.IdTipoDocumento, "2028-01-01", true);

        var dash = await admin.GetFromJsonAsync<DashboardResponse>("/api/usuarios/mi-dashboard");

        Assert.Equal("VERDE", dash!.Semaforo);
        Assert.Equal(1, dash.Vigentes);
    }

    [Fact]
    public async Task ProximoAVencer_EsAmarillo()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var admin = await factory.CreateAdminClientAsync();
        var hoy = LegajoMinero.Api.Domain.Services.ZonaHoraria.Hoy();
        await CargarAsync(admin, tipo.IdTipoDocumento, hoy.AddDays(3).ToString("yyyy-MM-dd"), true);

        var dash = await admin.GetFromJsonAsync<DashboardResponse>("/api/usuarios/mi-dashboard");

        Assert.Equal("AMARILLO", dash!.Semaforo);
        Assert.Equal(1, dash.Proximos);
    }

    [Fact]
    public async Task Inactivo_EsRojo()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var admin = await factory.CreateAdminClientAsync();
        await CargarAsync(admin, tipo.IdTipoDocumento, "2028-01-01", true);
        // Desactivar el propio admin vía DbContext
        var db = factory.GetDbContext();
        var usuario = db.Usuarios.Single(u => u.Email == "admin-test@legajo.test");
        usuario.Activo = false;
        await db.SaveChangesAsync();

        var dash = await admin.GetFromJsonAsync<DashboardResponse>("/api/usuarios/mi-dashboard");

        Assert.Equal("ROJO", dash!.Semaforo);
    }
}
```

- [ ] **Step 2: Correr y verificar que fallan**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~DashboardFlowTests"`
Expected: FAIL.

- [ ] **Step 3: Implementar**

- `UsuarioService.GetDashboardAsync`: cargar usuario (null → null), tipos activos, documentos con `TipoDocumento`; calcular semáforo con `SemaforoCalculator`; contar sobre documentos de tipos activos; mapear faltantes obligatorios; `FechaSincronizacionUtc = DateTime.UtcNow`.
- `UsuariosController`: `[Authorize]`, `GET /api/usuarios/mi-dashboard` → 404 si null.
- `TestHelpers.GetDbContext()`: helper que abre un scope y devuelve `AppDbContext` (el test lo usa para desactivar).
- Registrar `UsuarioService` en `Program.cs`.

- [ ] **Step 4: Correr y verificar que pasan**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~DashboardFlowTests"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/LegajoMinero.Api/Application/DTOs/DocumentoDtos.cs backend/LegajoMinero.Api/Application/Services/UsuarioService.cs backend/LegajoMinero.Api/Controllers/UsuariosController.cs backend/LegajoMinero.Api/Program.cs backend/LegajoMinero.Tests/DashboardFlowTests.cs backend/LegajoMinero.Tests/TestHelpers.cs
git commit -m "feat: dashboard del trabajador con semaforo de aptitud"
```

---

### Task 8: Código QR propio

**Files:**
- Create: `backend/LegajoMinero.Api/Application/DTOs/VerificacionDtos.cs`
- Create: `backend/LegajoMinero.Api/Application/Services/QRService.cs`
- Create: `backend/LegajoMinero.Api/Controllers/QrController.cs`
- Modify: `backend/LegajoMinero.Api/Program.cs`
- Test: `backend/LegajoMinero.Tests/QRFlowTests.cs`

**Interfaces:**
- Produces:
  - `record QrResponse(Guid QrToken, string UrlVerificacion)`
  - `QRService.GetMiCodigoAsync(int idUsuario, CancellationToken ct)` → `Task<QrResponse?>`
  - `GET /api/qr/mi-codigo`

- [ ] **Step 1: Test que falla**

```csharp
using System.Net.Http.Json;

namespace LegajoMinero.Tests;

public class QRFlowTests
{
    [Fact]
    public async Task DevuelveTokenYUrlPublica()
    {
        using var factory = new ApiFactory();
        using var client = await factory.CreateWorkerClientAsync();

        var qr = await client.GetFromJsonAsync<QrResponse>("/api/qr/mi-codigo");

        Assert.NotNull(qr);
        Assert.NotEqual(Guid.Empty, qr!.QrToken);
        Assert.Equal($"http://localhost:5173/verificacion/{qr.QrToken}", qr.UrlVerificacion);
    }
}
```

- [ ] **Step 2: Correr y verificar que falla**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~QRFlowTests"`
Expected: FAIL.

- [ ] **Step 3: Implementar**

- `QRService`: cargar usuario (null → null); `baseUrl = (config["Frontend:BaseUrl"] ?? "http://localhost:5173").TrimEnd('/')`; devolver `QrResponse(usuario.QrToken, $"{baseUrl}/verificacion/{usuario.QrToken}")`.
- `QrController`: `[Authorize]`, `GET /api/qr/mi-codigo`.
- Registrar `QRService` en `Program.cs`.

- [ ] **Step 4: Correr y verificar que pasa**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~QRFlowTests"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/LegajoMinero.Api/Application/DTOs/VerificacionDtos.cs backend/LegajoMinero.Api/Application/Services/QRService.cs backend/LegajoMinero.Api/Controllers/QrController.cs backend/LegajoMinero.Api/Program.cs backend/LegajoMinero.Tests/QRFlowTests.cs
git commit -m "feat: generacion del codigo QR del trabajador"
```

---

### Task 9: Verificación pública por QR y DNI con auditoría

**Files:**
- Modify: `backend/LegajoMinero.Api/Application/DTOs/VerificacionDtos.cs`
- Create: `backend/LegajoMinero.Api/Application/Services/VerificacionService.cs`
- Create: `backend/LegajoMinero.Api/Controllers/VerificacionController.cs`
- Modify: `backend/LegajoMinero.Api/Program.cs` (registrar servicio y política `verificacion`)
- Test: `backend/LegajoMinero.Tests/VerificacionFlowTests.cs`

**Interfaces:**
- Consumes: `SemaforoCalculator`, `ZonaHoraria`, `TipoDocumento`/`Documento`.
- Produces:
  - `record DocumentoVerificacionResponse(string TipoNombre, string EstadoVigencia, string EstadoRevision, DateOnly? FechaVencimiento)`
  - `record VerificacionResponse(string NombreCompleto, string DniEnmascarado, string? Especialidad, string? FotoPerfilUrl, bool Activo, string SemaforoGeneral, string? Motivo, DateTime FechaHoraConsultaUtc, IReadOnlyList<DocumentoVerificacionResponse> Documentos)`
  - `VerificacionService.VerificarPorQrAsync(Guid qrToken, string? ip, CancellationToken ct)` → `Task<VerificacionResponse?>`
  - `VerificacionService.VerificarPorDniAsync(string dni, string? ip, CancellationToken ct)` → `Task<VerificacionResponse?>`

- [ ] **Step 1: Tests que fallan**

```csharp
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Enums;

namespace LegajoMinero.Tests;

public class VerificacionFlowTests
{
    [Fact]
    public async Task PorQr_DevuelveDatosEnmascaradosYAudita()
    {
        using var factory = new ApiFactory();
        factory.SeedTipo("Examen Médico", obligatorio: true);
        var workerWithAuth = await factory.CreateWorkerWithAuthAsync();
        using var worker = workerWithAuth.Client;
        var auth = workerWithAuth.Auth;
        using var anon = factory.CreateClient();

        var response = await anon.GetAsync($"/api/verificacion/qr/{auth.Usuario.QrToken}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("rutaArchivo", json);
        Assert.DoesNotContain("archivo", json);
        var body = JsonSerializer.Deserialize<VerificacionResponse>(json,
            new JsonSerializerOptions(JsonSerializerDefaults.Web));
        Assert.EndsWith(auth.Usuario.Dni[^3..], body!.DniEnmascarado);
        Assert.NotEqual(auth.Usuario.Dni, body.DniEnmascarado);
        Assert.Equal("ROJO", body.SemaforoGeneral);

        var db = factory.GetDbContext();
        Assert.Contains(db.Verificaciones, v => v.Metodo == MetodoVerificacion.QR);
    }

    [Fact]
    public async Task PorDni_DevuelveMismoDtoYAudita()
    {
        using var factory = new ApiFactory();
        factory.SeedTipo("Examen Médico", obligatorio: true);
        var workerWithAuth = await factory.CreateWorkerWithAuthAsync();
        using var worker = workerWithAuth.Client;
        var auth = workerWithAuth.Auth;
        using var anon = factory.CreateClient();

        var body = await anon.GetFromJsonAsync<VerificacionResponse>($"/api/verificacion/dni/{auth.Usuario.Dni}");

        Assert.NotNull(body);
        Assert.Equal("ROJO", body!.SemaforoGeneral);
        Assert.EndsWith(auth.Usuario.Dni[^3..], body.DniEnmascarado);
        var db = factory.GetDbContext();
        Assert.Contains(db.Verificaciones, v => v.Metodo == MetodoVerificacion.DNI);
    }

    [Fact]
    public async Task QrInexistente_Devuelve404_SinAuditar()
    {
        using var factory = new ApiFactory();
        using var anon = factory.CreateClient();

        Assert.Equal(HttpStatusCode.NotFound,
            (await anon.GetAsync($"/api/verificacion/qr/{Guid.NewGuid()}")).StatusCode);
        Assert.False(factory.GetDbContext().Verificaciones.Any());
    }

    [Fact]
    public async Task RateLimit_31Request_Devuelve429()
    {
        using var factory = new ApiFactory();
        var workerWithAuth = await factory.CreateWorkerWithAuthAsync();
        using var worker = workerWithAuth.Client;
        var auth = workerWithAuth.Auth;
        using var anon = factory.CreateClient();

        HttpStatusCode last = HttpStatusCode.OK;
        for (var i = 0; i < 31; i++)
            last = (await anon.GetAsync($"/api/verificacion/qr/{auth.Usuario.QrToken}")).StatusCode;

        Assert.Equal(HttpStatusCode.TooManyRequests, last);
    }
}
```

- [ ] **Step 2: Correr y verificar que fallan**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~VerificacionFlowTests"`
Expected: FAIL.

- [ ] **Step 3: Implementar**

- `VerificacionService`: cargar usuario con `Include(Documentos).ThenInclude(TipoDocumento)`; tipos activos; `SemaforoCalculator.CalcularSemaforoGeneral`; armar `VerificacionResponse` con `DniEnmascarado = "**.***." + dni[^3..]` (si `dni.Length <= 3`, enmascarar todo); `Documentos` solo de tipos activos con estado calculado; insertar `Verificacion { Metodo, IpVerificador, EstadoVerificado = Enum.Parse<EstadoVerificado>(semaforo), FechaVerificacion = UtcNow }`; guardar; devolver.
- `VerificacionController`: `[AllowAnonymous] [EnableRateLimiting("verificacion")]`, rutas `qr/{qrToken:guid}` y `dni/{dni}`; 404 si null; 400 si DNI vacío.
- `Program.cs`: `AddPolicy("verificacion", ... PermitLimit = 30, Window = 1 min ...)`; registrar `VerificacionService`.
- El DTO **no** debe incluir rutas ni links de archivos.

- [ ] **Step 4: Correr y verificar que pasan**

Run: `dotnet test backend/LegajoMinero.Tests --filter "FullyQualifiedName~VerificacionFlowTests"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/LegajoMinero.Api/Application/DTOs/VerificacionDtos.cs backend/LegajoMinero.Api/Application/Services/VerificacionService.cs backend/LegajoMinero.Api/Controllers/VerificacionController.cs backend/LegajoMinero.Api/Program.cs backend/LegajoMinero.Tests/TestHelpers.cs backend/LegajoMinero.Tests/VerificacionFlowTests.cs
git commit -m "feat: verificacion publica por QR y DNI con auditoria y rate limit"
```

---

### Task 10: Cierre de Parte 2 (suite completa y documentación)

**Files:**
- Modify: `README.md` (estado y tabla de endpoints de documentos/verificación)
- Modify: `PLAN_MAESTRO.md` (marcar Parte 2 si corresponde)
- Test: toda la suite

- [ ] **Step 1: Correr la suite completa**

Run: `dotnet test backend/LegajoMinero.sln`
Expected: PASS (todos los tests, incluidos los de Días 1-3).

- [ ] **Step 2: Correr build del backend**

Run: `dotnet build backend/LegajoMinero.sln -warnaserror`
Expected: BUILD SUCCEEDED sin warnings.

- [ ] **Step 3: Actualizar README**

- Estado: "Parte 2 completada — gestión documental, semáforo y verificación en garita".
- Agregar tabla de endpoints nuevos (`/api/tipos-documento`, `/api/documentos/*`, `/api/usuarios/mi-dashboard`, `/api/qr/mi-codigo`, `/api/verificacion/*`).
- Nota de storage (`Storage:DocumentsPath`).

- [ ] **Step 4: Commit**

```bash
git add README.md PLAN_MAESTRO.md
git commit -m "docs: cierre de Parte 2 y endpoints documentados"
```

---

## Autorevisión del plan

- **Cobertura del spec:** storage/validación (T2), tipos (T3), carga (T4), reemplazo/borrado (T5), descarga (T6), semáforo/dashboard (T1/T7), QR (T8), verificación/auditoría/rate limit (T9), cierre (T10). ✔
- **Bordes del Review Focus:** tamaño 5 MB y magic bytes (T2), bordes de fecha (T1), inactivo (T1/T7), QR/DNI inexistente (T9). ✔
- **Consistencia de tipos:** `DocumentoResponse`, `DocumentoResult`, `ArchivoResult`, `DashboardResponse`, `VerificacionResponse` definidos antes de usarse. ✔
- **Proporción:** el plan fija firmas, valores y aserciones; no transcribe cuerpos completos salvo los tests. ✔
