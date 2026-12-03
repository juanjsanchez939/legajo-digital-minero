using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace LegajoMinero.Api.Controllers;

[ApiController]
[Route("api/verificacion")]
[AllowAnonymous]
[EnableRateLimiting("verificacion")]
public sealed class VerificacionController : ControllerBase
{
    private readonly VerificacionService _service;

    public VerificacionController(VerificacionService service)
    {
        _service = service;
    }

    private string? ClientIp => HttpContext.Connection.RemoteIpAddress?.ToString();

    [HttpGet("qr/{qrToken:guid}")]
    [ProducesResponseType(typeof(VerificacionResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> PorQr(Guid qrToken, CancellationToken cancellationToken)
    {
        var resultado = await _service.VerificarPorQrAsync(qrToken, ClientIp, cancellationToken);
        return resultado is null ? NotFound() : Ok(resultado);
    }

    [HttpGet("dni/{dni}")]
    [ProducesResponseType(typeof(VerificacionResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> PorDni(string dni, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(dni)
            || dni.Length is < 7 or > 8
            || !dni.All(char.IsDigit))
        {
            return BadRequest();
        }

        var resultado = await _service.VerificarPorDniAsync(dni, ClientIp, cancellationToken);
        return resultado is null ? NotFound() : Ok(resultado);
    }
}
