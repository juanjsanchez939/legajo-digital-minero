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
    private readonly AuditoriaService _auditoria;
    private readonly ILogger<DocumentoService> _logger;

    public DocumentoService(
        AppDbContext db,
        IAlmacenamientoService almacenamiento,
        AuditoriaService auditoria,
        ILogger<DocumentoService> logger)
    {
        _db = db;
        _almacenamiento = almacenamiento;
        _auditoria = auditoria;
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
        catch (OperationCanceledException)
        {
            _almacenamiento.Eliminar(archivo.RutaRelativa);
            throw;
        }
        catch (Exception ex)
        {
            _almacenamiento.Eliminar(archivo.RutaRelativa);
            _logger.LogError(ex, "No se pudo guardar el documento del usuario {IdUsuario}", idUsuario);
            return DocumentoResult.Fail(
                500,
                "No se pudo guardar el documento.",
                "Error de almacenamiento");
        }

        documento.TipoDocumento = tipo;
        _logger.LogInformation(
            "Documento cargado: usuario {IdUsuario}, tipo {IdTipoDocumento}",
            idUsuario,
            tipo.IdTipoDocumento);

        return DocumentoResult.Ok(Map(documento, hoy), 201);
    }

    public async Task<DocumentoResult> ReemplazarAsync(
        int idUsuario,
        int idDocumento,
        int idActor,
        bool actorEsAdmin,
        ReemplazarDocumentoRequest request,
        CancellationToken cancellationToken = default)
    {
        var hoy = ZonaHoraria.Hoy();

        var documento = await _db.Documentos
            .Include(d => d.TipoDocumento)
            .FirstOrDefaultAsync(
                d => d.IdDocumento == idDocumento && d.IdUsuario == idUsuario,
                cancellationToken);

        if (documento is null)
        {
            return DocumentoResult.Fail(404, "El documento no existe.", "Documento no encontrado");
        }

        var rutaVieja = documento.RutaArchivo;
        ArchivoGuardado? archivoNuevo = null;

        if (request.Archivo is not null)
        {
            try
            {
                archivoNuevo = await _almacenamiento.GuardarAsync(
                    idUsuario,
                    documento.IdTipoDocumento,
                    request.Archivo,
                    cancellationToken);
            }
            catch (ArchivoInvalidoException ex)
            {
                return DocumentoResult.Fail(400, ex.Message, "Archivo inválido");
            }

            documento.NombreArchivo = archivoNuevo.NombreOriginal;
            documento.RutaArchivo = archivoNuevo.RutaRelativa;
        }

        if (request.TieneVencimiento.HasValue || request.FechaVencimiento is not null)
        {
            var tieneVencimiento = request.TieneVencimiento ?? documento.TieneVencimiento;

            if (tieneVencimiento && request.FechaVencimiento is null && documento.FechaVencimiento is not null)
            {
                documento.TieneVencimiento = true;
            }
            else
            {
                var (fechaOk, fecha, errorFecha) = ParsearFecha(
                    hoy,
                    tieneVencimiento,
                    request.FechaVencimiento);

                if (!fechaOk)
                {
                    EliminarSiExiste(archivoNuevo);
                    return DocumentoResult.Fail(400, errorFecha!, "Fecha inválida");
                }

                documento.TieneVencimiento = tieneVencimiento;
                documento.FechaVencimiento = fecha;
            }
        }

        if (documento.TieneVencimiento && documento.FechaVencimiento is null)
        {
            EliminarSiExiste(archivoNuevo);
            return DocumentoResult.Fail(400, "La fecha de vencimiento es obligatoria.", "Fecha inválida");
        }

        if (!string.IsNullOrWhiteSpace(request.Descripcion))
        {
            documento.Descripcion = request.Descripcion.Trim();
        }

        var archivoNuevoGuardado = archivoNuevo is not null;

        if (archivoNuevoGuardado)
        {
            documento.SubidoPorId = idActor;
            documento.EstadoRevision = actorEsAdmin
                ? EstadoRevision.VALIDADO
                : EstadoRevision.PENDIENTE;
            documento.ObservacionRrhh = null;
        }

        documento.FechaActualizacion = DateTime.UtcNow;
        documento.Estado = SemaforoCalculator.CalcularEstadoDocumento(
            hoy,
            documento.TieneVencimiento,
            documento.FechaVencimiento,
            documento.TipoDocumento.DiasAviso);

        if (archivoNuevoGuardado)
        {
            await _db.Alertas
                .Where(a => a.IdDocumento == idDocumento)
                .ExecuteDeleteAsync(cancellationToken);
        }

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (OperationCanceledException)
        {
            EliminarSiExiste(archivoNuevo);
            throw;
        }
        catch (Exception ex)
        {
            EliminarSiExiste(archivoNuevo);
            _logger.LogError(ex, "No se pudo actualizar el documento {IdDocumento}", idDocumento);
            return DocumentoResult.Fail(
                500,
                "No se pudo actualizar el documento.",
                "Error de actualización");
        }

        if (archivoNuevo is not null && !string.Equals(rutaVieja, archivoNuevo.RutaRelativa))
        {
            _almacenamiento.Eliminar(rutaVieja);
        }

        return DocumentoResult.Ok(Map(documento, hoy));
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

    private void EliminarSiExiste(ArchivoGuardado? archivo)    {
        if (archivo is not null)
        {
            _almacenamiento.Eliminar(archivo.RutaRelativa);
        }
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
