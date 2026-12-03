using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Services;
using LegajoMinero.Api.Infrastructure.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LegajoMinero.Api.Controllers;

[ApiController]
[Route("api/usuarios")]
[Authorize]
public sealed class UsuariosController : ControllerBase
{
    private readonly UsuarioService _service;

    public UsuariosController(UsuarioService service)
    {
        _service = service;
    }

    [HttpGet("mi-dashboard")]
    [ProducesResponseType(typeof(DashboardResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> MiDashboard(CancellationToken cancellationToken)
    {
        var idUsuario = User.GetUserId();
        if (idUsuario is null)
        {
            return Unauthorized();
        }

        var dashboard = await _service.GetDashboardAsync(idUsuario.Value, cancellationToken);
        return dashboard is null ? NotFound() : Ok(dashboard);
    }
}
