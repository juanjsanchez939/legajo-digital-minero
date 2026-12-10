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
