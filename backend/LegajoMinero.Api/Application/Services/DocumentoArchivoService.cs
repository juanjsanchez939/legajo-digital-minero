using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Interfaces;
using LegajoMinero.Api.Infrastructure.Data;
using LegajoMinero.Api.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class DocumentoArchivoService
{
    private readonly AppDbContext _db;
    private readonly IAlmacenamientoService _almacenamiento;
    private readonly AuditoriaService _auditoria;

    public DocumentoArchivoService(
        AppDbContext db,
        IAlmacenamientoService almacenamiento,
        AuditoriaService auditoria)
    {
        _db = db;
        _almacenamiento = almacenamiento;
        _auditoria = auditoria;
    }

    public async Task<ArchivoResult> AbrirArchivoAsync(
        int idUsuario,
        bool esAdmin,
        int idActor,
        int idDocumento,
        string? ip,
        CancellationToken cancellationToken = default)
    {
        var documento = await _db.Documentos.FirstOrDefaultAsync(
            d => d.IdDocumento == idDocumento,
            cancellationToken);

        if (documento is null)
        {
            return new ArchivoResult(
                null,
                404,
                "Documento no encontrado",
                "El documento no existe.");
        }

        if (!esAdmin && documento.IdUsuario != idUsuario)
        {
            return new ArchivoResult(
                null,
                403,
                "Acceso denegado",
                "No tenés permiso para ver este archivo.");
        }

        if (esAdmin && documento.IdUsuario != idUsuario)
        {
            await _auditoria.RegistrarAccesoRrhhAsync(
                documento.IdUsuario,
                idActor,
                idDocumento,
                ip,
                cancellationToken);
        }

        var stream = await _almacenamiento.AbrirAsync(documento.RutaArchivo, cancellationToken);
        if (stream is null)
        {
            return new ArchivoResult(
                null,
                404,
                "Archivo no disponible",
                "El archivo no está disponible en el almacenamiento.");
        }

        var extension = Path.GetExtension(documento.RutaArchivo);
        var contentType = FileSignatureValidator.ExtensionesPermitidas.TryGetValue(
            extension,
            out var mime)
            ? mime
            : "application/octet-stream";

        return new ArchivoResult(
            new ArchivoDescarga(stream, contentType, documento.NombreArchivo),
            200);
    }
}
