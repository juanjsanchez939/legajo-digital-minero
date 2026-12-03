using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Services;
using LegajoMinero.Api.Infrastructure.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LegajoMinero.Api.Controllers;

[ApiController]
[Route("api/documentos")]
[Authorize]
public sealed class DocumentosController : ControllerBase
{
    private readonly DocumentoService _service;

    public DocumentosController(DocumentoService service)
    {
        _service = service;
    }

    private int? CurrentUserId => User.GetUserId();

    private bool EsAdmin => User.IsInRole("ADMINISTRADOR");

    [HttpPost("cargar")]
    [RequestSizeLimit(5_500_000)]
    [ProducesResponseType(typeof(DocumentoResponse), StatusCodes.Status201Created)]
    public async Task<IActionResult> Cargar(
        [FromForm] CargarDocumentoRequest request,
        CancellationToken cancellationToken)
    {
        var idUsuario = CurrentUserId;
        if (idUsuario is null)
        {
            return Unauthorized();
        }

        var result = await _service.CargarAsync(
            idUsuario.Value,
            idUsuario.Value,
            EsAdmin,
            request,
            cancellationToken);

        return result.Data is not null
            ? StatusCode(result.StatusCode, result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }
}
