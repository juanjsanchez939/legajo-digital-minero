using System.Globalization;
using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Interfaces;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Domain.Services;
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

    public async Task<DocumentoResult> CargarAsync(
        int idUsuario,
        int idSubidoPor,
        bool subidoPorEsAdmin,
        CargarDocumentoRequest request,
        CancellationToken cancellationToken = default)
    {
        var hoy = ZonaHoraria.Hoy();

        var tipo = await _db.TiposDocumento.FirstOrDefaultAsync(
            t => t.IdTipoDocumento == request.IdTipoDocumento && t.Activo,
            cancellationToken);

        if (tipo is null)
        {
            return DocumentoResult.Fail(
                400,
                "El tipo de documento no existe o está inactivo.",
                "Tipo de documento inválido");
        }

        var yaExiste = await _db.Documentos.AnyAsync(
            d => d.IdUsuario == idUsuario && d.IdTipoDocumento == tipo.IdTipoDocumento,
            cancellationToken);

        if (yaExiste)
        {
            return DocumentoResult.Fail(
                409,
                "Ya tenés un documento de este tipo. Usá la actualización para reemplazarlo.",
                "Documento duplicado");
        }

        var (fechaOk, fecha, errorFecha) = ParsearFecha(
            hoy,
            request.TieneVencimiento,
            request.FechaVencimiento);

        if (!fechaOk)
        {
            return DocumentoResult.Fail(400, errorFecha!, "Fecha inválida");
        }

        ArchivoGuardado archivo;
        try
        {
            archivo = await _almacenamiento.GuardarAsync(
                idUsuario,
                tipo.IdTipoDocumento,
                request.Archivo,
                cancellationToken);
        }
        catch (ArchivoInvalidoException ex)
        {
            return DocumentoResult.Fail(400, ex.Message, "Archivo inválido");
        }

        var documento = new Documento
        {
            IdUsuario = idUsuario,
            IdTipoDocumento = tipo.IdTipoDocumento,
            SubidoPorId = idSubidoPor,
            NombreArchivo = archivo.NombreOriginal,
            RutaArchivo = archivo.RutaRelativa,
            Descripcion = string.IsNullOrWhiteSpace(request.Descripcion)
                ? null
                : request.Descripcion.Trim(),
            TieneVencimiento = request.TieneVencimiento,
            FechaVencimiento = fecha,
            FechaCarga = DateTime.UtcNow,
            FechaActualizacion = DateTime.UtcNow,
            Estado = SemaforoCalculator.CalcularEstadoDocumento(
                hoy,
                request.TieneVencimiento,
                fecha,
                tipo.DiasAviso),
            EstadoRevision = subidoPorEsAdmin
                ? EstadoRevision.VALIDADO
                : EstadoRevision.PENDIENTE
        };

        _db.Documentos.Add(documento);

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            _almacenamiento.Eliminar(archivo.RutaRelativa);
            return DocumentoResult.Fail(
                409,
                "Ya existe un documento de este tipo para el trabajador.",
                "Documento duplicado");
        }

        documento.TipoDocumento = tipo;
        _logger.LogInformation(
            "Documento cargado: usuario {IdUsuario}, tipo {IdTipoDocumento}",
            idUsuario,
            tipo.IdTipoDocumento);

        return DocumentoResult.Ok(Map(documento, hoy), 201);
    }

    internal static DocumentoResponse Map(Documento documento, DateOnly hoy)
    {
        var estado = SemaforoCalculator.CalcularEstadoDocumento(
            hoy,
            documento.TieneVencimiento,
            documento.FechaVencimiento,
            documento.TipoDocumento.DiasAviso);

        return new DocumentoResponse(
            documento.IdDocumento,
            documento.IdTipoDocumento,
            documento.TipoDocumento.Nombre,
            documento.TipoDocumento.Obligatorio,
            documento.Descripcion,
            documento.TieneVencimiento,
            documento.FechaVencimiento,
            estado.ToString(),
            documento.EstadoRevision.ToString(),
            documento.ObservacionRrhh,
            documento.NombreArchivo,
            documento.FechaActualizacion);
    }

    private static (bool Ok, DateOnly? Fecha, string? Error) ParsearFecha(
        DateOnly hoy,
        bool tieneVencimiento,
        string? fechaRaw)
    {
        if (!tieneVencimiento)
        {
            return (true, null, null);
        }

        if (string.IsNullOrWhiteSpace(fechaRaw)
            || !DateOnly.TryParseExact(
                fechaRaw.Trim(),
                "yyyy-MM-dd",
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out var fecha))
        {
            return (false, null, "La fecha de vencimiento es obligatoria (formato AAAA-MM-DD).");
        }

        if (fecha < hoy)
        {
            return (false, null, "La fecha de vencimiento debe ser hoy o posterior.");
        }

        return (true, fecha, null);
    }
}
