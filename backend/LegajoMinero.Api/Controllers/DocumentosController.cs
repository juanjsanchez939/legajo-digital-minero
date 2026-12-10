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
    private readonly DocumentoCargaService _carga;
    private readonly DocumentoArchivoService _archivo;

    public DocumentosController(
        DocumentoService service,
        DocumentoCargaService carga,
        DocumentoArchivoService archivo)
    {
        _service = service;
        _carga = carga;
        _archivo = archivo;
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

        var result = await _carga.CargarAsync(
            idUsuario.Value,
            idUsuario.Value,
            EsAdmin,
            request,
            cancellationToken);

        return result.Data is not null
            ? StatusCode(result.StatusCode, result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpPut("{id:int}")]
    [RequestSizeLimit(5_500_000)]
    [ProducesResponseType(typeof(DocumentoResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> Reemplazar(
        int id,
        [FromForm] ReemplazarDocumentoRequest request,
        CancellationToken cancellationToken)
    {
        var idUsuario = CurrentUserId;
        if (idUsuario is null)
        {
            return Unauthorized();
        }

        var result = await _carga.ReemplazarAsync(
            idUsuario.Value,
            id,
            idUsuario.Value,
            EsAdmin,
            request,
            cancellationToken);

        return result.Data is not null
            ? Ok(result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Eliminar(int id, CancellationToken cancellationToken)
    {
        var idUsuario = CurrentUserId;
        if (idUsuario is null)
        {
            return Unauthorized();
        }

        var result = await _service.EliminarAsync(idUsuario.Value, id, cancellationToken);

        return result.StatusCode == StatusCodes.Status204NoContent
            ? NoContent()
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpGet("{id:int}/archivo")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> Descargar(int id, CancellationToken cancellationToken)
    {
        var idUsuario = CurrentUserId;
        if (idUsuario is null)
        {
            return Unauthorized();
        }

        var result = await _archivo.AbrirArchivoAsync(
            idUsuario.Value,
            EsAdmin,
            idUsuario.Value,
            id,
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            cancellationToken);

        if (result.Data is null)
        {
            return Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
        }

        return File(result.Data.Stream, result.Data.ContentType, result.Data.NombreArchivo);
    }
}
