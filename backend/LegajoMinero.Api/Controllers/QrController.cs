using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Services;
using LegajoMinero.Api.Infrastructure.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LegajoMinero.Api.Controllers;

[ApiController]
[Route("api/qr")]
[Authorize]
public sealed class QrController : ControllerBase
{
    private readonly QRService _service;

    public QrController(QRService service)
    {
        _service = service;
    }

    [HttpGet("mi-codigo")]
    [ProducesResponseType(typeof(QrResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> MiCodigo(CancellationToken cancellationToken)
    {
        var idUsuario = User.GetUserId();
        if (idUsuario is null)
        {
            return Unauthorized();
        }

        var qr = await _service.GetMiCodigoAsync(idUsuario.Value, cancellationToken);
        return qr is null ? NotFound() : Ok(qr);
    }
}
