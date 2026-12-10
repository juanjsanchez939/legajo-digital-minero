using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Services;
using LegajoMinero.Api.Infrastructure.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LegajoMinero.Api.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "ADMINISTRADOR")]
public sealed class AdminController : ControllerBase
{
    private static readonly string[] EstadosSemaforo = ["VERDE", "AMARILLO", "ROJO"];

    private readonly AdminService _admin;
    private readonly TipoDocumentoService _tipos;
    private readonly BackupService _backups;

    public AdminController(
        AdminService admin,
        TipoDocumentoService tipos,
        BackupService backups)
    {
        _admin = admin;
        _tipos = tipos;
        _backups = backups;
    }

    [HttpGet("trabajadores")]
    public async Task<IActionResult> Listar(
        [FromQuery] PadronQuery query,
        CancellationToken cancellationToken)
    {
        if (!string.IsNullOrWhiteSpace(query.EstadoSemaforo)
            && !EstadosSemaforo.Contains(query.EstadoSemaforo.Trim().ToUpperInvariant()))
        {
            return BadRequest("estadoSemaforo inválido.");
        }

        var padron = await _admin.ListarTrabajadoresAsync(query, cancellationToken);
        return Ok(padron);
    }

    [HttpGet("trabajadores/exportar-csv")]
    public async Task<IActionResult> ExportarCsv(
        [FromQuery] PadronQuery query,
        CancellationToken cancellationToken)
    {
        var archivo = await _admin.ExportarCsvAsync(query, cancellationToken);
        return File(archivo.Contenido, "text/csv; charset=utf-8", archivo.NombreArchivo);
    }

    [HttpPost("usuarios/crear-admin")]
    public async Task<IActionResult> CrearAdmin(
        [FromBody] CrearAdminRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _admin.CrearAdminAsync(request, cancellationToken);
        return result.Data is not null
            ? StatusCode(result.StatusCode, result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpPatch("trabajadores/{id:int}/rol")]
    public async Task<IActionResult> CambiarRol(
        int id,
        [FromBody] CambiarRolRequest request,
        CancellationToken cancellationToken)
    {
        var idAdmin = User.GetUserId();
        if (idAdmin is null)
        {
            return Unauthorized();
        }

        var result = await _admin.CambiarRolAsync(id, idAdmin.Value, request.Rol, cancellationToken);
        return result.StatusCode == StatusCodes.Status204NoContent
            ? NoContent()
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpPatch("trabajadores/{id:int}/estado-laboral")]
    public async Task<IActionResult> CambiarEstadoLaboral(
        int id,
        [FromBody] CambiarEstadoLaboralRequest request,
        CancellationToken cancellationToken)
    {
        var idAdmin = User.GetUserId();
        if (idAdmin is null)
        {
            return Unauthorized();
        }

        var result = await _admin.CambiarEstadoLaboralAsync(
            id, idAdmin.Value, request.Activo, cancellationToken);
        return result.StatusCode == StatusCodes.Status204NoContent
            ? NoContent()
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpPost("trabajadores/{id:int}/resetear-contrasena")]
    public async Task<IActionResult> ResetearContrasena(int id, CancellationToken cancellationToken)
    {
        var idAdmin = User.GetUserId();
        if (idAdmin is null)
        {
            return Unauthorized();
        }

        var result = await _admin.ResetearContrasenaAsync(id, idAdmin.Value, cancellationToken);
        return result.Data is not null
            ? Ok(result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpPatch("documentos/{id:int}/revisar")]
    public async Task<IActionResult> RevisarDocumento(
        int id,
        [FromBody] RevisarDocumentoRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _admin.RevisarDocumentoAsync(id, request, cancellationToken);
        return result.Data is not null
            ? Ok(result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpPost("trabajadores/{id:int}/notificar")]
    public async Task<IActionResult> Notificar(
        int id,
        [FromBody] NotificarTrabajadorRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _admin.NotificarTrabajadorAsync(id, request, cancellationToken);
        return result.StatusCode == StatusCodes.Status201Created
            ? StatusCode(StatusCodes.Status201Created)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpPost("trabajadores/{id:int}/documentos")]
    [RequestSizeLimit(5_500_000)]
    public async Task<IActionResult> CargarDocumentoDelegado(
        int id,
        [FromForm] CargarDocumentoRequest request,
        CancellationToken cancellationToken)
    {
        var idAdmin = User.GetUserId();
        if (idAdmin is null)
        {
            return Unauthorized();
        }

        var result = await _admin.CargarDocumentoDelegadoAsync(
            id, idAdmin.Value, request, cancellationToken);

        return result.Data is not null
            ? StatusCode(result.StatusCode, result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpPost("tipos-documento")]
    public async Task<IActionResult> CrearTipoDocumento(
        [FromBody] CrearTipoDocumentoRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _tipos.CrearAsync(request, cancellationToken);
        return result.Data is not null
            ? StatusCode(result.StatusCode, result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpPut("tipos-documento/{id:int}")]
    public async Task<IActionResult> ActualizarTipoDocumento(
        int id,
        [FromBody] ActualizarTipoDocumentoRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _tipos.ActualizarAsync(id, request, cancellationToken);
        return result.Data is not null
            ? Ok(result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpPatch("tipos-documento/{id:int}/activo")]
    public async Task<IActionResult> CambiarActivoTipoDocumento(
        int id,
        [FromBody] CambiarActivoTipoDocumentoRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _tipos.CambiarActivoAsync(id, request.Activo, cancellationToken);
        return result.StatusCode == StatusCodes.Status204NoContent
            ? NoContent()
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpGet("trabajadores/{id:int}")]
    public async Task<IActionResult> Detalle(int id, CancellationToken cancellationToken)
    {
        var idAdmin = User.GetUserId();
        if (idAdmin is null)
        {
            return Unauthorized();
        }

        var result = await _admin.ObtenerLegajoAsync(
            id,
            idAdmin.Value,
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            cancellationToken);

        return result.Data is not null
            ? Ok(result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpGet("backups")]
    public async Task<IActionResult> ListarBackups(CancellationToken cancellationToken)
    {
        return Ok(await _backups.ListarAsync(cancellationToken));
    }

    [HttpGet("backups/archivo-historico")]
    public IActionResult ListarArchivosHistoricos()
    {
        return Ok(_backups.ListarArchivosHistoricos());
    }

    [HttpGet("backups/archivo-historico/{nombre}")]
    public IActionResult DescargarArchivoHistorico(string nombre)
    {
        var result = _backups.DescargarArchivoHistorico(nombre);
        if (result.Data is null)
        {
            return Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
        }

        return File(result.Data.Stream, result.Data.ContentType, result.Data.NombreArchivo);
    }

    [HttpPost("backups/ejecutar")]
    public async Task<IActionResult> EjecutarBackup(CancellationToken cancellationToken)
    {
        var result = await _backups.EjecutarAsync(cancellationToken);
        return result.Data is not null
            ? Ok(result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpGet("backups/{id:int}/descargar")]
    public async Task<IActionResult> DescargarBackup(int id, CancellationToken cancellationToken)
    {
        var result = await _backups.DescargarAsync(id, cancellationToken);
        if (result.Data is null)
        {
            return Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
        }

        return File(result.Data.Stream, result.Data.ContentType, result.Data.NombreArchivo);
    }

    [HttpPost("backups/{id:int}/verificar-restore")]
    public async Task<IActionResult> VerificarRestoreBackup(int id, CancellationToken cancellationToken)
    {
        var result = await _backups.VerificarRestoreAsync(id, cancellationToken);
        return result.StatusCode == StatusCodes.Status200OK
            ? Ok(new { valido = true })
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }
}
