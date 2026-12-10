using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Domain.Services;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class LegajoService
{
    private readonly AppDbContext _db;
    private readonly AuditoriaService _auditoria;
    private readonly NotificacionService _notificacion;
    private readonly DocumentoCargaService _carga;
    private readonly TimeProvider _timeProvider;

    public LegajoService(
        AppDbContext db,
        AuditoriaService auditoria,
        NotificacionService notificacion,
        DocumentoCargaService carga,
        TimeProvider timeProvider)
    {
        _db = db;
        _auditoria = auditoria;
        _notificacion = notificacion;
        _carga = carga;
        _timeProvider = timeProvider;
    }

    public async Task<AdminResult<LegajoDetalleResponse>> ObtenerLegajoAsync(
        int idUsuario,
        int idAdmin,
        string? ip,
        CancellationToken cancellationToken = default)
    {
        var hoy = ZonaHoraria.Hoy(_timeProvider);

        var usuario = await _db.Usuarios
            .AsNoTracking()
            .Include(u => u.Documentos)
                .ThenInclude(d => d.TipoDocumento)
            .FirstOrDefaultAsync(u => u.IdUsuario == idUsuario, cancellationToken);

        if (usuario is null)
        {
            return AdminResult<LegajoDetalleResponse>.Fail(
                404,
                "El trabajador no existe.",
                "Trabajador no encontrado");
        }

        var tipos = await _db.TiposDocumento
            .AsNoTracking()
            .Where(t => t.Activo)
            .OrderBy(t => t.Nombre)
            .ToListAsync(cancellationToken);

        var estado = LegajoCalculator.Calcular(
            hoy,
            usuario.Activo,
            tipos,
            usuario.Documentos.ToList());

        var contadores = new ContadoresDocumentosResponse(
            estado.Contadores.Vigentes,
            estado.Contadores.Proximos,
            estado.Contadores.Vencidos,
            estado.Contadores.Pendientes,
            estado.Contadores.Observados,
            estado.Contadores.Faltantes);

        var documentos = usuario.Documentos
            .OrderBy(d => d.TipoDocumento.Nombre)
            .Select(d => DocumentoMapper.Map(d, hoy))
            .ToList();

        var faltantes = estado.DocumentosFaltantes
            .Select(t => new TipoDocumentoResponse(
                t.IdTipoDocumento,
                t.Nombre,
                t.Descripcion,
                t.Obligatorio,
                t.DiasAviso))
            .ToList();

        var verificaciones = await _db.Verificaciones
            .AsNoTracking()
            .Where(v => v.IdUsuario == idUsuario)
            .Include(v => v.Documento)
            .Include(v => v.VerificadorUsuario)
            .OrderByDescending(v => v.FechaVerificacion)
            .Take(20)
            .ToListAsync(cancellationToken);

        var resumenes = verificaciones
            .Select(v => new VerificacionResumenResponse(
                v.IdVerificacion,
                v.Metodo.ToString(),
                v.EstadoVerificado.ToString(),
                v.FechaVerificacion,
                v.IdDocumento,
                v.Documento?.NombreArchivo,
                v.VerificadorUsuario?.NombreCompleto,
                v.IpVerificador))
            .ToList();

        await _auditoria.RegistrarAccesoRrhhAsync(
            idUsuario,
            idAdmin,
            null,
            ip,
            cancellationToken);

        return AdminResult<LegajoDetalleResponse>.Ok(new LegajoDetalleResponse(
            usuario.IdUsuario,
            usuario.NombreCompleto,
            usuario.Dni,
            usuario.Email,
            usuario.Telefono,
            usuario.Especialidad,
            usuario.Activo,
            usuario.Rol.ToString(),
            usuario.FechaRegistro,
            usuario.UltimoAcceso,
            estado.Semaforo.ToString(),
            estado.Motivo,
            contadores,
            documentos,
            faltantes,
            resumenes));
    }

    public async Task<AdminResult<DocumentoResponse>> RevisarDocumentoAsync(
        int idDocumento,
        RevisarDocumentoRequest request,
        CancellationToken cancellationToken = default)
    {
        var estado = request.EstadoRevision;

        if (estado is null)
        {
            return AdminResult<DocumentoResponse>.Fail(
                400,
                "El estado de revisión debe ser VALIDADO u OBSERVADO.",
                "Estado inválido");
        }

        var observacion = string.IsNullOrWhiteSpace(request.ObservacionRrhh)
            ? null
            : request.ObservacionRrhh.Trim();

        if (estado == EstadoRevision.OBSERVADO && observacion is null)
        {
            return AdminResult<DocumentoResponse>.Fail(
                400,
                "La observación es obligatoria cuando el documento se marca como OBSERVADO.",
                "Observación requerida");
        }

        var documento = await _db.Documentos
            .Include(d => d.TipoDocumento)
            .FirstOrDefaultAsync(d => d.IdDocumento == idDocumento, cancellationToken);

        if (documento is null)
        {
            return AdminResult<DocumentoResponse>.Fail(
                404,
                "El documento no existe.",
                "Documento no encontrado");
        }

        await using var transaction = await _db.Database.BeginTransactionAsync(cancellationToken);

        documento.EstadoRevision = estado.Value;
        documento.ObservacionRrhh = estado == EstadoRevision.OBSERVADO ? observacion : null;
        await _db.SaveChangesAsync(cancellationToken);

        var mensaje = estado == EstadoRevision.VALIDADO
            ? $"Tu documento {documento.TipoDocumento.Nombre} fue validado."
            : $"Tu documento {documento.TipoDocumento.Nombre} fue observado: {observacion}";

        await _notificacion.CrearAsync(
            documento.IdUsuario,
            documento.IdDocumento,
            OrigenAlerta.MANUAL_RRHH,
            TipoAlerta.DASHBOARD,
            null,
            mensaje,
            cancellationToken);

        await transaction.CommitAsync(cancellationToken);

        return AdminResult<DocumentoResponse>.Ok(
            DocumentoMapper.Map(documento, ZonaHoraria.Hoy()));
    }

    public async Task<OperationResult> NotificarTrabajadorAsync(
        int idUsuario,
        NotificarTrabajadorRequest request,
        CancellationToken cancellationToken = default)
    {
        var mensaje = request.Mensaje.Trim();
        if (mensaje.Length == 0)
        {
            return new OperationResult(400, "Mensaje inválido", "El mensaje no puede estar vacío.");
        }

        var usuario = await _db.Usuarios.FirstOrDefaultAsync(
            u => u.IdUsuario == idUsuario,
            cancellationToken);

        if (usuario is null)
        {
            return new OperationResult(404, "Usuario no encontrado", "El usuario no existe.");
        }

        if (request.IdDocumento is { } idDocumento)
        {
            var pertenece = await _db.Documentos.AnyAsync(
                d => d.IdDocumento == idDocumento && d.IdUsuario == idUsuario,
                cancellationToken);

            if (!pertenece)
            {
                return new OperationResult(
                    404,
                    "Documento no encontrado",
                    "El documento no pertenece a este trabajador.");
            }
        }

        await _notificacion.CrearAsync(
            idUsuario,
            request.IdDocumento,
            OrigenAlerta.MANUAL_RRHH,
            TipoAlerta.DASHBOARD,
            null,
            mensaje,
            cancellationToken);

        return new OperationResult(201);
    }

    public async Task<DocumentoResult> CargarDocumentoDelegadoAsync(
        int idUsuario,
        int idAdmin,
        CargarDocumentoRequest request,
        CancellationToken cancellationToken = default)
    {
        var existe = await _db.Usuarios.AnyAsync(
            u => u.IdUsuario == idUsuario && u.Rol == RolUsuario.TRABAJADOR,
            cancellationToken);

        if (!existe)
        {
            return DocumentoResult.Fail(
                404,
                "El trabajador no existe.",
                "Trabajador no encontrado");
        }

        var documentoExistente = await _db.Documentos.FirstOrDefaultAsync(
            d => d.IdUsuario == idUsuario && d.IdTipoDocumento == request.IdTipoDocumento,
            cancellationToken);

        if (documentoExistente is not null)
        {
            return await _carga.ReemplazarAsync(
                idUsuario,
                documentoExistente.IdDocumento,
                idAdmin,
                actorEsAdmin: true,
                new ReemplazarDocumentoRequest
                {
                    Archivo = request.Archivo,
                    TieneVencimiento = request.TieneVencimiento,
                    FechaVencimiento = request.FechaVencimiento,
                    Descripcion = request.Descripcion
                },
                cancellationToken);
        }

        return await _carga.CargarAsync(
            idUsuario,
            idAdmin,
            subidoPorEsAdmin: true,
            request,
            cancellationToken);
    }
}
