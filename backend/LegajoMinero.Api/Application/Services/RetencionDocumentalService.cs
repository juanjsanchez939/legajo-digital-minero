using System.IO.Compression;
using LegajoMinero.Api.Application.Interfaces;
using LegajoMinero.Api.Application.Options;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Domain.Services;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace LegajoMinero.Api.Application.Services;

public sealed record RetencionResultado(int DocumentosArchivados, string? NombreZip);

public sealed class RetencionDocumentalService
{
    private const int DiasRetencion = 730;

    private readonly AppDbContext _db;
    private readonly IAlmacenamientoService _almacenamiento;
    private readonly StorageOptions _storage;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<RetencionDocumentalService> _logger;

    public RetencionDocumentalService(
        AppDbContext db,
        IAlmacenamientoService almacenamiento,
        IOptions<StorageOptions> storage,
        TimeProvider timeProvider,
        ILogger<RetencionDocumentalService> logger)
    {
        _db = db;
        _almacenamiento = almacenamiento;
        _storage = storage.Value;
        _timeProvider = timeProvider;
        _logger = logger;
    }

    public async Task<RetencionResultado> AplicarAsync(
        CancellationToken cancellationToken = default)
    {
        var ahora = _timeProvider.GetUtcNow().UtcDateTime;
        var corteFecha = ahora.AddDays(-DiasRetencion);
        var corteDateOnly = DateOnly.FromDateTime(corteFecha);

        var usuarios = await _db.Usuarios
            .Where(u => u.Rol == RolUsuario.TRABAJADOR && !u.Activo)
            .Include(u => u.Documentos)
            .ToListAsync(cancellationToken);

        var candidatos = new List<Documento>();

        foreach (var usuario in usuarios)
        {
            var ultimaActividad = new[]
            {
                usuario.UltimoAcceso,
                usuario.FechaRegistro,
                usuario.Documentos.Count > 0
                    ? usuario.Documentos.Max(d => d.FechaActualizacion)
                    : (DateTime?)null
            }
            .Where(f => f.HasValue)
            .Select(f => f!.Value)
            .DefaultIfEmpty(DateTime.MinValue)
            .Max();

            if (ultimaActividad >= corteFecha)
            {
                continue;
            }

            foreach (var documento in usuario.Documentos)
            {
                if (documento.FechaVencimiento is null
                    || documento.FechaVencimiento >= corteDateOnly
                    || documento.RutaArchivo.StartsWith(
                        "ARCHIVADO_ZIP:", StringComparison.Ordinal))
                {
                    continue;
                }

                var rutaAbsoluta = _almacenamiento.RutaAbsoluta(documento.RutaArchivo);
                if (File.Exists(rutaAbsoluta))
                {
                    candidatos.Add(documento);
                }
            }
        }

        if (candidatos.Count == 0)
        {
            return new RetencionResultado(0, null);
        }

        var backupsDir = Path.GetFullPath(_storage.BackupsPath);
        var archivoDir = Path.Combine(backupsDir, "archivo_historico");
        Directory.CreateDirectory(archivoDir);

        var nombreZip = $"archivo_{_timeProvider.GetUtcNow().UtcDateTime:yyyyMMdd_HHmmss}_{Guid.NewGuid():N}.zip";
        var rutaZip = Path.Combine(archivoDir, nombreZip);
        var rutasOriginales = candidatos.ToDictionary(
            d => d.IdDocumento,
            d => d.RutaArchivo);

        using (var zip = ZipFile.Open(rutaZip, ZipArchiveMode.Create))
        {
            foreach (var documento in candidatos)
            {
                var rutaAbsoluta = _almacenamiento.RutaAbsoluta(rutasOriginales[documento.IdDocumento]);
                var entrada = $"{documento.IdDocumento}_{Path.GetFileName(rutaAbsoluta)}";
                zip.CreateEntryFromFile(rutaAbsoluta, entrada, CompressionLevel.Optimal);
            }
        }

        foreach (var documento in candidatos)
        {
            documento.RutaArchivo = $"ARCHIVADO_ZIP:{nombreZip}";
            documento.FechaActualizacion = _timeProvider.GetUtcNow().UtcDateTime;
        }

        await _db.SaveChangesAsync(cancellationToken);

        foreach (var documento in candidatos)
        {
            try
            {
                _almacenamiento.Eliminar(rutasOriginales[documento.IdDocumento]);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(
                    ex,
                    "No se pudo borrar el archivo original del documento {IdDocumento}.",
                    documento.IdDocumento);
            }
        }

        _logger.LogInformation(
            "Retención documental: {Cantidad} documentos archivados en {Zip}.",
            candidatos.Count,
            nombreZip);

        return new RetencionResultado(candidatos.Count, nombreZip);
    }
}
