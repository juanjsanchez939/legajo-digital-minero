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
    private readonly PerfilService _perfil;

    public UsuariosController(UsuarioService service, PerfilService perfil)
    {
        _service = service;
        _perfil = perfil;
    }

    private int? CurrentUserId => User.GetUserId();

    [HttpGet("mi-dashboard")]
    [ProducesResponseType(typeof(DashboardResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> MiDashboard(CancellationToken cancellationToken)
    {
        var idUsuario = CurrentUserId;
        if (idUsuario is null)
        {
            return Unauthorized();
        }

        var dashboard = await _service.GetDashboardAsync(idUsuario.Value, cancellationToken);
        return dashboard is null ? NotFound() : Ok(dashboard);
    }

    [HttpGet("mi-perfil")]
    [ProducesResponseType(typeof(PerfilUsuarioResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> MiPerfil(CancellationToken cancellationToken)
    {
        var idUsuario = CurrentUserId;
        if (idUsuario is null)
        {
            return Unauthorized();
        }

        var result = await _perfil.ObtenerAsync(idUsuario.Value, cancellationToken);
        return result.Data is not null
            ? Ok(result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpPut("mi-perfil")]
    [ProducesResponseType(typeof(PerfilUsuarioResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> ActualizarMiPerfil(
        [FromBody] ActualizarPerfilRequest request,
        CancellationToken cancellationToken)
    {
        var idUsuario = CurrentUserId;
        if (idUsuario is null)
        {
            return Unauthorized();
        }

        var result = await _perfil.ActualizarAsync(idUsuario.Value, request, cancellationToken);
        return result.Data is not null
            ? Ok(result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpPost("cambiar-contrasena")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> CambiarContrasena(
        [FromBody] CambiarContrasenaRequest request,
        CancellationToken cancellationToken)
    {
        var idUsuario = CurrentUserId;
        if (idUsuario is null)
        {
            return Unauthorized();
        }

        var result = await _perfil.CambiarContrasenaAsync(idUsuario.Value, request, cancellationToken);
        return result.Data
            ? NoContent()
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpPost("mi-perfil/foto")]
    [RequestSizeLimit(5_500_000)]
    [ProducesResponseType(typeof(FotoPerfilResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> SubirFotoPerfil(
        [FromForm] IFormFile archivo,
        CancellationToken cancellationToken)
    {
        var idUsuario = CurrentUserId;
        if (idUsuario is null)
        {
            return Unauthorized();
        }

        var result = await _perfil.SubirFotoAsync(idUsuario.Value, archivo, cancellationToken);
        return result.Data is not null
            ? Ok(result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpGet("mi-perfil/foto")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> DescargarFotoPerfil(CancellationToken cancellationToken)
    {
        var idUsuario = CurrentUserId;
        if (idUsuario is null)
        {
            return Unauthorized();
        }

        var foto = await _perfil.AbrirFotoAsync(idUsuario.Value, cancellationToken);
        return foto is null ? NotFound() : File(foto.Value.Stream, foto.Value.ContentType);
    }
}
