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

    public PadronService(AppDbContext db)
    {
        _db = db;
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
            todos.Count(x => x.Semaforo == EstadoVerificado.VERDE),
            todos.Count(x => x.Semaforo == EstadoVerificado.AMARILLO),
            todos.Count(x => x.Semaforo == EstadoVerificado.ROJO),
            todos.Count(x => !x.Usuario.Activo));

        return new PadronResponse(items, page, pageSize, filtrados.Count, metricas);
    }

    public async Task<CsvFileResponse> ExportarCsvAsync(
        PadronQuery query,
        CancellationToken cancellationToken = default)
    {
        var (_, filtrados) = await CalcularPadronAsync(query, cancellationToken);

        var sb = new StringBuilder();
        sb.AppendLine("DNI,Nombre Completo,Especialidad,Telefono,Email,Estado Laboral,Semaforo General,Vigentes,Próximos,Pendientes,Observados,Vencidos,Faltantes");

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
            $"padron_{DateTime.UtcNow:yyyyMMdd_HHmmss}.csv");
    }

    private async Task<(List<TrabajadorCalculado> Todos, List<TrabajadorCalculado> Filtrados)>
        CalcularPadronAsync(PadronQuery query, CancellationToken cancellationToken)
    {
        var hoy = ZonaHoraria.Hoy();
        var tipos = await _db.TiposDocumento
            .AsNoTracking()
            .Where(t => t.Activo)
            .OrderBy(t => t.Nombre)
            .ToListAsync(cancellationToken);

        var trabajadores = await _db.Usuarios
            .AsNoTracking()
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

        if (query.EstadoSemaforo is { } estadoSemaforo)
        {
            filtrados = filtrados.Where(x => x.Semaforo == estadoSemaforo);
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
