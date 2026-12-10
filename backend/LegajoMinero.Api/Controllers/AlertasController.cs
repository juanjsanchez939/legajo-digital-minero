using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Services;
using LegajoMinero.Api.Infrastructure.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LegajoMinero.Api.Controllers;

[ApiController]
[Route("api/alertas")]
[Authorize]
public sealed class AlertasController : ControllerBase
{
    private readonly AlertaService _service;

    public AlertasController(AlertaService service)
    {
        _service = service;
    }

    [HttpGet("mis-alertas")]
    public async Task<IActionResult> Listar(CancellationToken cancellationToken)
    {
        var idUsuario = User.GetUserId();
        if (idUsuario is null)
        {
            return Unauthorized();
        }

        return Ok(await _service.ListarAsync(idUsuario.Value, cancellationToken));
    }

    [HttpPatch("{id:int}/leer")]
    public async Task<IActionResult> MarcarLeida(int id, CancellationToken cancellationToken)
    {
        var idUsuario = User.GetUserId();
        if (idUsuario is null)
        {
            return Unauthorized();
        }

        var result = await _service.MarcarLeidaAsync(idUsuario.Value, id, cancellationToken);
        return result.StatusCode == StatusCodes.Status204NoContent
            ? NoContent()
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpPatch("leer-todas")]
    public async Task<IActionResult> MarcarTodas(CancellationToken cancellationToken)
    {
        var idUsuario = User.GetUserId();
        if (idUsuario is null)
        {
            return Unauthorized();
        }

        var result = await _service.MarcarTodasLeidasAsync(idUsuario.Value, cancellationToken);
        return result.StatusCode == StatusCodes.Status204NoContent
            ? NoContent()
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }
}
