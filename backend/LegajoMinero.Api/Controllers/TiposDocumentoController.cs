using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LegajoMinero.Api.Controllers;

[ApiController]
[Route("api/tipos-documento")]
[Authorize]
public sealed class TiposDocumentoController : ControllerBase
{
    private readonly TipoDocumentoService _service;

    public TiposDocumentoController(TipoDocumentoService service)
    {
        _service = service;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<TipoDocumentoResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar(CancellationToken cancellationToken)
    {
        var tipos = await _service.ListarAsync(cancellationToken);
        return Ok(tipos);
    }
}
