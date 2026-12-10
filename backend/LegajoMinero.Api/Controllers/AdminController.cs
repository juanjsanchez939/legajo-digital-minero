using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Services;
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
}
