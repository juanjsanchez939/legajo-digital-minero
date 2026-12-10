using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Interfaces;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Infrastructure.Data;
using LegajoMinero.Api.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class DocumentoService
{
    private readonly AppDbContext _db;
    private readonly IAlmacenamientoService _almacenamiento;
    private readonly ILogger<DocumentoService> _logger;

    public DocumentoService(
        AppDbContext db,
        IAlmacenamientoService almacenamiento,
        ILogger<DocumentoService> logger)
    {
        _db = db;
        _almacenamiento = almacenamiento;
        _logger = logger;
    }

    public async Task<OperationResult> EliminarAsync(
        int idUsuario,
        int idDocumento,
        CancellationToken cancellationToken = default)
    {
        var documento = await _db.Documentos
            .Include(d => d.TipoDocumento)
            .FirstOrDefaultAsync(
                d => d.IdDocumento == idDocumento && d.IdUsuario == idUsuario,
                cancellationToken);

        if (documento is null)
        {
            return new OperationResult(404, "Documento no encontrado", "El documento no existe.");
        }

        if (documento.TipoDocumento.Obligatorio)
        {
            return new OperationResult(
                403,
                "Documento obligatorio",
                "No se puede eliminar un documento obligatorio. Podés reemplazarlo.");
        }

        var ruta = documento.RutaArchivo;
        _db.Documentos.Remove(documento);
        await _db.SaveChangesAsync(cancellationToken);
        _almacenamiento.Eliminar(ruta);

        return new OperationResult(204);
    }
}
