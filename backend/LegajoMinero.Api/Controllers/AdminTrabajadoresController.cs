using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Services;
using LegajoMinero.Api.Infrastructure.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LegajoMinero.Api.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "ADMINISTRADOR")]
public sealed class AdminTrabajadoresController : ControllerBase
{
    private readonly PadronService _padron;
    private readonly AdminUsuarioService _usuarios;
    private readonly LegajoService _legajo;

    public AdminTrabajadoresController(
        PadronService padron,
        AdminUsuarioService usuarios,
        LegajoService legajo)
    {
        _padron = padron;
        _usuarios = usuarios;
        _legajo = legajo;
    }

    [HttpGet("trabajadores")]
    public async Task<IActionResult> Listar(
        [FromQuery] PadronQuery query,
        CancellationToken cancellationToken)
    {
        return Ok(await _padron.ListarTrabajadoresAsync(query, cancellationToken));
    }

    [HttpPost("trabajadores")]
    public async Task<IActionResult> CrearTrabajador(
        [FromBody] CrearTrabajadorRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _usuarios.CrearTrabajadorAsync(request, cancellationToken);
        return result.Data is not null
            ? StatusCode(result.StatusCode, result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpGet("trabajadores/exportar-csv")]
    public async Task<IActionResult> ExportarCsv(
        [FromQuery] PadronQuery query,
        CancellationToken cancellationToken)
    {
        var archivo = await _padron.ExportarCsvAsync(query, cancellationToken);
        return File(archivo.Contenido, "text/csv; charset=utf-8", archivo.NombreArchivo);
    }

    [HttpPost("usuarios/crear-admin")]
    public async Task<IActionResult> CrearAdmin(
        [FromBody] CrearAdminRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _usuarios.CrearAdminAsync(request, cancellationToken);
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

        var result = await _usuarios.CambiarRolAsync(
            id, idAdmin.Value, request.Rol, cancellationToken);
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

        var result = await _usuarios.CambiarEstadoLaboralAsync(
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

        var result = await _usuarios.ResetearContrasenaAsync(id, idAdmin.Value, cancellationToken);
        return result.Data is not null
            ? Ok(result.Data)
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

        var result = await _legajo.ObtenerLegajoAsync(
            id,
            idAdmin.Value,
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            cancellationToken);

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
        var result = await _legajo.NotificarTrabajadorAsync(id, request, cancellationToken);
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

        var result = await _legajo.CargarDocumentoDelegadoAsync(
            id, idAdmin.Value, request, cancellationToken);

        return result.Data is not null
            ? StatusCode(result.StatusCode, result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }
}
