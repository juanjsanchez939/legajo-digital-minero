using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LegajoMinero.Api.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "ADMINISTRADOR")]
public sealed class AdminDocumentosController : ControllerBase
{
    private readonly LegajoService _legajo;

    public AdminDocumentosController(LegajoService legajo)
    {
        _legajo = legajo;
    }

    [HttpPatch("documentos/{id:int}/revisar")]
    public async Task<IActionResult> RevisarDocumento(
        int id,
        [FromBody] RevisarDocumentoRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _legajo.RevisarDocumentoAsync(id, request, cancellationToken);
        return result.Data is not null
            ? Ok(result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }
}
