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

    public AdminController(AdminService admin)
    {
        _admin = admin;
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
}
