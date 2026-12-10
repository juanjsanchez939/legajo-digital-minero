using LegajoMinero.Api.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LegajoMinero.Api.Controllers;

[ApiController]
[Route("api/admin/backups")]
[Authorize(Roles = "ADMINISTRADOR")]
public sealed class AdminBackupsController : ControllerBase
{
    private readonly BackupService _backups;
    private readonly ArchivoHistoricoService _historicos;

    public AdminBackupsController(
        BackupService backups,
        ArchivoHistoricoService historicos)
    {
        _backups = backups;
        _historicos = historicos;
    }

    [HttpGet]
    public async Task<IActionResult> Listar(CancellationToken cancellationToken)
    {
        return Ok(await _backups.ListarAsync(cancellationToken));
    }

    [HttpGet("archivo-historico")]
    public IActionResult ListarArchivosHistoricos()
    {
        return Ok(_historicos.Listar());
    }

    [HttpGet("archivo-historico/{nombre}")]
    public IActionResult DescargarArchivoHistorico(string nombre)
    {
        var result = _historicos.Descargar(nombre);
        if (result.Data is null)
        {
            return Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
        }

        return File(result.Data.Stream, result.Data.ContentType, result.Data.NombreArchivo);
    }

    [HttpPost("ejecutar")]
    public async Task<IActionResult> Ejecutar(CancellationToken cancellationToken)
    {
        var result = await _backups.EjecutarAsync(cancellationToken);
        return result.Data is not null
            ? Ok(result.Data)
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }

    [HttpGet("{id:int}/descargar")]
    public async Task<IActionResult> Descargar(int id, CancellationToken cancellationToken)
    {
        var result = await _backups.DescargarAsync(id, cancellationToken);
        if (result.Data is null)
        {
            return Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
        }

        return File(result.Data.Stream, result.Data.ContentType, result.Data.NombreArchivo);
    }

    [HttpPost("{id:int}/verificar-restore")]
    public async Task<IActionResult> VerificarRestore(int id, CancellationToken cancellationToken)
    {
        var result = await _backups.VerificarRestoreAsync(id, cancellationToken);
        return result.StatusCode == StatusCodes.Status200OK
            ? Ok(new { valido = true })
            : Problem(statusCode: result.StatusCode, title: result.Title, detail: result.Error);
    }
}
