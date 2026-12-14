using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LegajoMinero.Api.Controllers;

[ApiController]
[Route("api/admin/tipos-documento")]
[Authorize(Roles = "ADMINISTRADOR")]
public sealed class AdminTiposDocumentoController : ControllerBase
{
    private readonly TipoDocumentoService _tipos;

    public AdminTiposDocumentoController(TipoDocumentoService tipos)
    {
        _tipos = tipos;
    }

    [HttpGet]
    public async Task<IActionResult> Listar(CancellationToken cancellationToken)
    {
        return Ok(await _tipos.ListarTodosAsync(cancellationToken));
    }

    [HttpPost]
    public async Task<IActionResult> Crear(
        [FromBody] CrearTipoDocumentoRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _tipos.CrearAsync(request, cancellationToken);
        return result.Data is not null
            ? StatusCode(result.StatusCode, result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Actualizar(
        int id,
        [FromBody] ActualizarTipoDocumentoRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _tipos.ActualizarAsync(id, request, cancellationToken);
        return result.Data is not null
            ? Ok(result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpPatch("{id:int}/activo")]
    public async Task<IActionResult> CambiarActivo(
        int id,
        [FromBody] CambiarActivoTipoDocumentoRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _tipos.CambiarActivoAsync(id, request.Activo, cancellationToken);
        return result.StatusCode == StatusCodes.Status204NoContent
            ? NoContent()
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }
}
