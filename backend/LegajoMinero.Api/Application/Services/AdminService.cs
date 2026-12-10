using System.Text;
using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Domain.Services;
using LegajoMinero.Api.Infrastructure.Data;
using LegajoMinero.Api.Infrastructure.Security;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class AdminService
{
    private readonly AppDbContext _db;
    private readonly AuditoriaService _auditoria;
    private readonly IPasswordHasher<Usuario> _hasher;
    private readonly NotificacionService _notificacion;
    private readonly DocumentoService _documento;

    public AdminService(
        AppDbContext db,
        AuditoriaService auditoria,
        IPasswordHasher<Usuario> hasher,
        NotificacionService notificacion,
        DocumentoService documento)
    {
        _db = db;
        _auditoria = auditoria;
        _hasher = hasher;
        _notificacion = notificacion;
        _documento = documento;
    }

    public async Task<PadronResponse> ListarTrabajadoresAsync(
        PadronQuery query,
        CancellationToken cancellationToken = default)
    {
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 100);

        var (todos, filtrados) = await CalcularPadronAsync(query, cancellationToken);

        var items = filtrados
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(Map)
            .ToList();

        var metricas = new PadronMetricasResponse(
            todos.Count,
            todos.Count(x => x.Semaforo == SemaforoCalculator.Verde),
            todos.Count(x => x.Semaforo == SemaforoCalculator.Amarillo),
            todos.Count(x => x.Semaforo == SemaforoCalculator.Rojo),
            todos.Count(x => !x.Usuario.Activo));

        return new PadronResponse(items, page, pageSize, filtrados.Count, metricas);
    }

    public async Task<AdminResult<AdminCreadoResponse>> CrearAdminAsync(
        CrearAdminRequest request,
        CancellationToken cancellationToken = default)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var dni = request.Dni.Trim();

        if (await _db.Usuarios.AnyAsync(
                u => u.Email == email || u.Dni == dni,
                cancellationToken))
        {
            return AdminResult<AdminCreadoResponse>.Fail(
                409,
                "Ya existe una cuenta con ese DNI o correo electrónico.",
                "Datos duplicados");
        }

        var admin = new Usuario
        {
            NombreCompleto = request.NombreCompleto.Trim(),
            Dni = dni,
            Email = email,
            Telefono = request.Telefono.Trim(),
            Especialidad = string.IsNullOrWhiteSpace(request.Especialidad)
                ? null
                : request.Especialidad.Trim(),
            Rol = RolUsuario.ADMINISTRADOR,
            QrToken = Guid.NewGuid(),
            FechaRegistro = DateTime.UtcNow,
            ConsentimientoDatosFecha = DateTime.UtcNow,
            Activo = true
        };

        admin.ContrasenaHash = _hasher.HashPassword(admin, request.Contrasena);
        _db.Usuarios.Add(admin);

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            return AdminResult<AdminCreadoResponse>.Fail(
                409,
                "Ya existe una cuenta con ese DNI o correo electrónico.",
                "Datos duplicados");
        }

        return AdminResult<AdminCreadoResponse>.Ok(
            new AdminCreadoResponse(admin.IdUsuario, admin.Email, admin.Rol.ToString()),
            201);
    }

    public async Task<OperationResult> CambiarRolAsync(
        int idUsuario,
        int idAdmin,
        string rol,
        CancellationToken cancellationToken = default)
    {
        var nuevoRol = rol.Trim().ToUpperInvariant() switch
        {
            "ADMINISTRADOR" => RolUsuario.ADMINISTRADOR,
            "TRABAJADOR" => RolUsuario.TRABAJADOR,
            _ => (RolUsuario?)null
        };

        if (nuevoRol is null)
        {
            return new OperationResult(400, "Rol inválido", "El rol debe ser ADMINISTRADOR o TRABAJADOR.");
        }

        if (idUsuario == idAdmin)
        {
            return new OperationResult(
                400,
                "Operación no permitida",
                "No podés cambiar tu propio rol.");
        }

        var usuario = await _db.Usuarios.FirstOrDefaultAsync(
            u => u.IdUsuario == idUsuario,
            cancellationToken);

        if (usuario is null)
        {
            return new OperationResult(404, "Usuario no encontrado", "El usuario no existe.");
        }

        if (usuario.Rol == nuevoRol.Value)
        {
            return new OperationResult(204);
        }

        usuario.Rol = nuevoRol.Value;
        await InvalidarSesionesAsync(idUsuario, cancellationToken);
        await _db.SaveChangesAsync(cancellationToken);

        return new OperationResult(204);
    }

    public async Task<OperationResult> CambiarEstadoLaboralAsync(
        int idUsuario,
        int idAdmin,
        bool activo,
        CancellationToken cancellationToken = default)
    {
        if (idUsuario == idAdmin && !activo)
        {
            return new OperationResult(
                400,
                "Operación no permitida",
                "No podés darte de baja a vos mismo.");
        }

        var usuario = await _db.Usuarios.FirstOrDefaultAsync(
            u => u.IdUsuario == idUsuario,
            cancellationToken);

        if (usuario is null)
        {
            return new OperationResult(404, "Usuario no encontrado", "El usuario no existe.");
        }

        if (usuario.Activo == activo)
        {
            return new OperationResult(204);
        }

        usuario.Activo = activo;

        if (!activo)
        {
            await InvalidarSesionesAsync(idUsuario, cancellationToken);
        }

        await _db.SaveChangesAsync(cancellationToken);
        return new OperationResult(204);
    }

    public async Task<AdminResult<ResetPasswordResponse>> ResetearContrasenaAsync(
        int idUsuario,
        int idAdmin,
        CancellationToken cancellationToken = default)
    {
        if (idUsuario == idAdmin)
        {
            return AdminResult<ResetPasswordResponse>.Fail(
                400,
                "No podés resetear tu propia contraseña desde el panel.",
                "Operación no permitida");
        }

        var usuario = await _db.Usuarios.FirstOrDefaultAsync(
            u => u.IdUsuario == idUsuario,
            cancellationToken);

        if (usuario is null)
        {
            return AdminResult<ResetPasswordResponse>.Fail(
                404,
                "El usuario no existe.",
                "Usuario no encontrado");
        }

        var temporal = TemporaryPasswordGenerator.Generate();
        usuario.ContrasenaHash = _hasher.HashPassword(usuario, temporal);
        usuario.IntentosFallidos = 0;
        usuario.BloqueadoHasta = null;
        usuario.TokenRecuperacionHash = null;
        usuario.TokenRecuperacionExpira = null;

        await InvalidarSesionesAsync(idUsuario, cancellationToken);
        await _db.SaveChangesAsync(cancellationToken);

        return AdminResult<ResetPasswordResponse>.Ok(
            new ResetPasswordResponse(usuario.IdUsuario, usuario.Email, temporal));
    }

    public async Task<CsvFileResponse> ExportarCsvAsync(
        PadronQuery query,
        CancellationToken cancellationToken = default)
    {
        var (_, filtrados) = await CalcularPadronAsync(query, cancellationToken);

        var sb = new StringBuilder();
        sb.AppendLine("DNI,Nombre Completo,Especialidad,Telefono,Email,Estado Laboral,Semaforo General,Vigentes,Pendientes,Vencidos/Faltantes");

        foreach (var item in filtrados)
        {
            sb.Append(Csv(item.Usuario.Dni)).Append(',')
              .Append(Csv(item.Usuario.NombreCompleto)).Append(',')
              .Append(Csv(item.Usuario.Especialidad)).Append(',')
              .Append(Csv(item.Usuario.Telefono)).Append(',')
              .Append(Csv(item.Usuario.Email)).Append(',')
              .Append(item.Usuario.Activo ? "ACTIVO" : "INACTIVO").Append(',')
              .Append(item.Semaforo).Append(',')
              .Append(item.Contadores.Vigentes).Append(',')
              .Append(item.Contadores.Proximos + item.Contadores.Pendientes).Append(',')
              .Append(item.Contadores.Vencidos + item.Contadores.Faltantes)
              .AppendLine();
        }

        var encoding = new UTF8Encoding(encoderShouldEmitUTF8Identifier: true);
        var contenido = encoding.GetPreamble()
            .Concat(encoding.GetBytes(sb.ToString()))
            .ToArray();

        return new CsvFileResponse(
            contenido,
            $"padron_{DateTime.UtcNow:yyyyMMdd_HHmmss}.csv");
    }

    public async Task<AdminResult<DocumentoResponse>> RevisarDocumentoAsync(
        int idDocumento,
        RevisarDocumentoRequest request,
        CancellationToken cancellationToken = default)
    {
        var estado = request.EstadoRevision.Trim().ToUpperInvariant() switch
        {
            "VALIDADO" => EstadoRevision.VALIDADO,
            "OBSERVADO" => EstadoRevision.OBSERVADO,
            _ => (EstadoRevision?)null
        };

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
            DocumentoService.Map(documento, ZonaHoraria.Hoy()));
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
            return await _documento.ReemplazarAsync(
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

        return await _documento.CargarAsync(
            idUsuario,
            idAdmin,
            subidoPorEsAdmin: true,
            request,
            cancellationToken);
    }

    private async Task<(List<TrabajadorCalculado> Todos, List<TrabajadorCalculado> Filtrados)>
        CalcularPadronAsync(PadronQuery query, CancellationToken cancellationToken)
    {
        var hoy = ZonaHoraria.Hoy();
        var tipos = await _db.TiposDocumento
            .Where(t => t.Activo)
            .OrderBy(t => t.Nombre)
            .ToListAsync(cancellationToken);

        var trabajadores = await _db.Usuarios
            .Where(u => u.Rol == RolUsuario.TRABAJADOR)
            .Include(u => u.Documentos)
                .ThenInclude(d => d.TipoDocumento)
            .OrderBy(u => u.NombreCompleto)
            .ThenBy(u => u.IdUsuario)
            .ToListAsync(cancellationToken);

        var calculados = trabajadores
            .Select(u => Calcular(u, tipos, hoy))
            .ToList();

        var filtrados = calculados.AsEnumerable();

        if (query.Activo is { } activo)
        {
            filtrados = filtrados.Where(x => x.Usuario.Activo == activo);
        }

        if (!string.IsNullOrWhiteSpace(query.EstadoSemaforo))
        {
            var estado = query.EstadoSemaforo.Trim().ToUpperInvariant();
            filtrados = filtrados.Where(x => x.Semaforo == estado);
        }

        if (!string.IsNullOrWhiteSpace(query.Busqueda))
        {
            var busqueda = query.Busqueda.Trim();
            filtrados = filtrados.Where(x =>
                x.Usuario.NombreCompleto.Contains(busqueda, StringComparison.OrdinalIgnoreCase)
                || x.Usuario.Dni.Contains(busqueda, StringComparison.OrdinalIgnoreCase));
        }

        return (calculados, filtrados.ToList());
    }

    private async Task InvalidarSesionesAsync(int idUsuario, CancellationToken cancellationToken)
    {
        var sesiones = await _db.Sesiones
            .Where(s => s.IdUsuario == idUsuario && s.Activa)
            .ToListAsync(cancellationToken);

        foreach (var sesion in sesiones)
        {
            sesion.Activa = false;
            sesion.FechaCierre = DateTime.UtcNow;
        }
    }

    private static string Csv(string? valor)
    {
        var texto = valor ?? string.Empty;

        if (texto.Length > 0 && "=+-@".Contains(texto[0]))
        {
            texto = "'" + texto;
        }

        if (texto.Contains('"') || texto.Contains(',')
            || texto.Contains('\n') || texto.Contains('\r'))
        {
            texto = "\"" + texto.Replace("\"", "\"\"") + "\"";
        }

        return texto;
    }


    public async Task<AdminResult<LegajoDetalleResponse>> ObtenerLegajoAsync(
        int idUsuario,
        int idAdmin,
        string? ip,
        CancellationToken cancellationToken = default)
    {
        var hoy = ZonaHoraria.Hoy();

        var usuario = await _db.Usuarios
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
            .Where(t => t.Activo)
            .OrderBy(t => t.Nombre)
            .ToListAsync(cancellationToken);

        var calculado = Calcular(usuario, tipos, hoy);
        var tiposIds = tipos.Select(t => t.IdTipoDocumento).ToHashSet();
        var activos = usuario.Documentos
            .Where(d => tiposIds.Contains(d.IdTipoDocumento))
            .OrderBy(d => d.TipoDocumento.Nombre)
            .ToList();

        var documentos = usuario.Documentos
            .OrderBy(d => d.TipoDocumento.Nombre)
            .Select(d => DocumentoService.Map(d, hoy))
            .ToList();

        var faltantes = tipos
            .Where(t => t.Obligatorio && activos.All(d => d.IdTipoDocumento != t.IdTipoDocumento))
            .Select(t => new TipoDocumentoResponse(
                t.IdTipoDocumento,
                t.Nombre,
                t.Descripcion,
                t.Obligatorio,
                t.DiasAviso))
            .ToList();

        var verificaciones = await _db.Verificaciones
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
            calculado.Semaforo,
            calculado.Motivo,
            calculado.Contadores,
            documentos,
            faltantes,
            resumenes));
    }

    private static TrabajadorCalculado Calcular(
        Usuario usuario,
        IReadOnlyCollection<TipoDocumento> tipos,
        DateOnly hoy)
    {
        var tiposPorId = tipos.ToDictionary(t => t.IdTipoDocumento);
        var documentos = usuario.Documentos
            .Where(d => tiposPorId.ContainsKey(d.IdTipoDocumento))
            .ToList();

        var semaforo = SemaforoCalculator.CalcularSemaforoGeneral(
            hoy,
            usuario.Activo,
            tipos,
            documentos);

        var faltantes = tipos.Count(t =>
            t.Obligatorio && documentos.All(d => d.IdTipoDocumento != t.IdTipoDocumento));

        var estados = documentos.ToDictionary(
            d => d.IdDocumento,
            d => SemaforoCalculator.CalcularEstadoDocumento(
                hoy,
                d.TieneVencimiento,
                d.FechaVencimiento,
                tiposPorId[d.IdTipoDocumento].DiasAviso));

        var contadores = new ContadoresDocumentosResponse(
            estados.Values.Count(e => e == EstadoDocumento.VIGENTE),
            estados.Values.Count(e => e == EstadoDocumento.PROXIMO),
            estados.Values.Count(e => e == EstadoDocumento.VENCIDO),
            documentos.Count(d => d.EstadoRevision == EstadoRevision.PENDIENTE),
            documentos.Count(d => d.EstadoRevision == EstadoRevision.OBSERVADO),
            faltantes);

        return new TrabajadorCalculado(usuario, semaforo.Semaforo, semaforo.Motivo, contadores);
    }

    private static TrabajadorPadronResponse Map(TrabajadorCalculado calculado) =>
        new(
            calculado.Usuario.IdUsuario,
            calculado.Usuario.NombreCompleto,
            calculado.Usuario.Dni,
            calculado.Usuario.Especialidad,
            calculado.Usuario.Email,
            calculado.Usuario.Telefono,
            calculado.Usuario.Activo,
            calculado.Usuario.Rol.ToString(),
            calculado.Semaforo,
            calculado.Motivo,
            calculado.Contadores,
            calculado.Usuario.UltimoAcceso);

    private sealed record TrabajadorCalculado(
        Usuario Usuario,
        string Semaforo,
        string? Motivo,
        ContadoresDocumentosResponse Contadores);
}
