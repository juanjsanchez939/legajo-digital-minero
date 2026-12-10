using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Domain.Services;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class AdminService
{
    private readonly AppDbContext _db;

    public AdminService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PadronResponse> ListarTrabajadoresAsync(
        PadronQuery query,
        CancellationToken cancellationToken = default)
    {
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 100);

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

        var filtradosList = filtrados.ToList();
        var items = filtradosList
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(Map)
            .ToList();

        var metricas = new PadronMetricasResponse(
            calculados.Count,
            calculados.Count(x => x.Semaforo == SemaforoCalculator.Verde),
            calculados.Count(x => x.Semaforo == SemaforoCalculator.Amarillo),
            calculados.Count(x => x.Semaforo == SemaforoCalculator.Rojo),
            calculados.Count(x => !x.Usuario.Activo));

        return new PadronResponse(items, page, pageSize, filtradosList.Count, metricas);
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
