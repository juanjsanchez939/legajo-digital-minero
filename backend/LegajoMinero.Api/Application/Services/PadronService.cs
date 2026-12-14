using System.Text;
using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Domain.Services;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class PadronService
{
    private readonly AppDbContext _db;
    private readonly TimeProvider _timeProvider;

    public PadronService(AppDbContext db, TimeProvider timeProvider)
    {
        _db = db;
        _timeProvider = timeProvider;
    }

    public async Task<PadronResponse> ListarTrabajadoresAsync(
        PadronQuery query,
        CancellationToken cancellationToken = default)
    {
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 100);

        var queryBase = _db.Usuarios
            .AsNoTracking()
            .Where(u => u.Rol == RolUsuario.TRABAJADOR);

        if (query.Activo is { } activo)
        {
            queryBase = queryBase.Where(u => u.Activo == activo);
        }

        if (!string.IsNullOrWhiteSpace(query.Busqueda))
        {
            var busqueda = query.Busqueda.Trim();
            queryBase = queryBase.Where(u =>
                u.NombreCompleto.Contains(busqueda) ||
                u.Dni.Contains(busqueda) ||
                (u.Especialidad != null && u.Especialidad.Contains(busqueda)));
        }

        var usuarios = await queryBase
            .OrderBy(u => u.NombreCompleto)
            .ThenBy(u => u.IdUsuario)
            .Include(u => u.Documentos)
                .ThenInclude(d => d.TipoDocumento)
            .ToListAsync(cancellationToken);

        var tipos = await _db.TiposDocumento
            .AsNoTracking()
            .Where(t => t.Activo)
            .ToListAsync(cancellationToken);

        var hoy = ZonaHoraria.Hoy(_timeProvider);
        var filtrados = usuarios
            .Select(u => CalcularYMappear(u, tipos, hoy))
            .ToList();

        if (query.EstadoSemaforo is { } estadoSemaforo)
        {
            filtrados = filtrados.Where(x => x.Semaforo == estadoSemaforo.ToString()).ToList();
        }

        if (query.PendientesRevision == true)
        {
            filtrados = filtrados.Where(x => x.Contadores.Pendientes > 0).ToList();
        }

        var totalItems = filtrados.Count;
        var items = filtrados
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToList();

        var metricas = await CalcularMetricasAsync(cancellationToken);

        return new PadronResponse(items, page, pageSize, totalItems, metricas);
    }

    public async Task<CsvFileResponse> ExportarCsvAsync(
        PadronQuery query,
        CancellationToken cancellationToken = default)
    {
        var queryBase = _db.Usuarios
            .AsNoTracking()
            .Where(u => u.Rol == RolUsuario.TRABAJADOR);

        if (query.Activo is { } activo)
        {
            queryBase = queryBase.Where(u => u.Activo == activo);
        }

        if (!string.IsNullOrWhiteSpace(query.Busqueda))
        {
            var busqueda = query.Busqueda.Trim();
            queryBase = queryBase.Where(u =>
                u.NombreCompleto.Contains(busqueda) ||
                u.Dni.Contains(busqueda) ||
                (u.Especialidad != null && u.Especialidad.Contains(busqueda)));
        }

        var usuarios = await queryBase
            .OrderBy(u => u.NombreCompleto)
            .ThenBy(u => u.IdUsuario)
            .Include(u => u.Documentos)
                .ThenInclude(d => d.TipoDocumento)
            .ToListAsync(cancellationToken);

        var tipos = await _db.TiposDocumento
            .AsNoTracking()
            .Where(t => t.Activo)
            .ToListAsync(cancellationToken);

        var hoy = ZonaHoraria.Hoy(_timeProvider);
        var calculados = usuarios
            .Select(u => Calcular(u, tipos, hoy))
            .ToList();

        if (query.EstadoSemaforo is { } estadoSemaforo)
        {
            calculados = calculados.Where(x => x.Semaforo == estadoSemaforo).ToList();
        }

        if (query.PendientesRevision == true)
        {
            calculados = calculados.Where(x => x.Contadores.Pendientes > 0).ToList();
        }

        var sb = new StringBuilder();
        sb.AppendLine("DNI,Nombre Completo,Especialidad,Telefono,Email,Estado Laboral,Semaforo General,Vigentes,Próximos,Pendientes,Observados,Vencidos,Faltantes");

        foreach (var item in calculados)
        {
            sb.Append(Csv(item.Usuario.Dni)).Append(',')
              .Append(Csv(item.Usuario.NombreCompleto)).Append(',')
              .Append(Csv(item.Usuario.Especialidad)).Append(',')
              .Append(Csv(item.Usuario.Telefono)).Append(',')
              .Append(Csv(item.Usuario.Email)).Append(',')
              .Append(item.Usuario.Activo ? "ACTIVO" : "INACTIVO").Append(',')
              .Append(item.Semaforo).Append(',')
              .Append(item.Contadores.Vigentes).Append(',')
              .Append(item.Contadores.Proximos).Append(',')
              .Append(item.Contadores.Pendientes).Append(',')
              .Append(item.Contadores.Observados).Append(',')
              .Append(item.Contadores.Vencidos).Append(',')
              .Append(item.Contadores.Faltantes)
              .AppendLine();
        }

        var encoding = new UTF8Encoding(encoderShouldEmitUTF8Identifier: true);
        var contenido = encoding.GetPreamble()
            .Concat(encoding.GetBytes(sb.ToString()))
            .ToArray();

        return new CsvFileResponse(
            contenido,
            $"padron_{_timeProvider.GetUtcNow().UtcDateTime:yyyyMMdd_HHmmss}.csv");
    }

    private async Task<PadronMetricasResponse> CalcularMetricasAsync(
        CancellationToken cancellationToken)
    {
        var total = await _db.Usuarios
            .AsNoTracking()
            .CountAsync(u => u.Rol == RolUsuario.TRABAJADOR, cancellationToken);

        var totalInactivos = await _db.Usuarios
            .AsNoTracking()
            .CountAsync(u => u.Rol == RolUsuario.TRABAJADOR && !u.Activo, cancellationToken);

        var tipos = await _db.TiposDocumento
            .AsNoTracking()
            .Where(t => t.Activo)
            .ToListAsync(cancellationToken);

        var usuarios = await _db.Usuarios
            .AsNoTracking()
            .Where(u => u.Rol == RolUsuario.TRABAJADOR)
            .Include(u => u.Documentos)
            .ToListAsync(cancellationToken);

        var hoy = ZonaHoraria.Hoy(_timeProvider);
        var semaforos = usuarios
            .Select(u => LegajoCalculator.Calcular(hoy, u.Activo, tipos, u.Documentos.ToList()).Semaforo)
            .ToList();

        return new PadronMetricasResponse(
            total,
            semaforos.Count(s => s == EstadoVerificado.VERDE),
            semaforos.Count(s => s == EstadoVerificado.AMARILLO),
            semaforos.Count(s => s == EstadoVerificado.ROJO),
            totalInactivos);
    }

    private static TrabajadorCalculado Calcular(
        Usuario usuario,
        IReadOnlyCollection<TipoDocumento> tipos,
        DateOnly hoy)
    {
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

        return new TrabajadorCalculado(
            usuario,
            estado.Semaforo,
            estado.Motivo,
            contadores,
            estado.DocumentosFaltantes);
    }

    private static TrabajadorPadronResponse CalcularYMappear(
        Usuario usuario,
        IReadOnlyCollection<TipoDocumento> tipos,
        DateOnly hoy)
    {
        var calculado = Calcular(usuario, tipos, hoy);
        return Map(calculado);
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
            calculado.Semaforo.ToString(),
            calculado.Motivo,
            calculado.Contadores,
            calculado.Usuario.UltimoAcceso);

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

    private sealed record TrabajadorCalculado(
        Usuario Usuario,
        EstadoVerificado Semaforo,
        string? Motivo,
        ContadoresDocumentosResponse Contadores,
        IReadOnlyList<TipoDocumento> DocumentosFaltantes);
}
