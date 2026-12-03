using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Domain.Services;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class UsuarioService
{
    private readonly AppDbContext _db;

    public UsuarioService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<DashboardResponse?> GetDashboardAsync(
        int idUsuario,
        CancellationToken cancellationToken = default)
    {
        var hoy = ZonaHoraria.Hoy();

        var usuario = await _db.Usuarios.FirstOrDefaultAsync(
            u => u.IdUsuario == idUsuario,
            cancellationToken);

        if (usuario is null)
        {
            return null;
        }

        var tipos = await _db.TiposDocumento
            .Where(t => t.Activo)
            .OrderBy(t => t.Nombre)
            .ToListAsync(cancellationToken);

        var documentos = await _db.Documentos
            .Include(d => d.TipoDocumento)
            .Where(d => d.IdUsuario == idUsuario)
            .ToListAsync(cancellationToken);

        var semaforo = SemaforoCalculator.CalcularSemaforoGeneral(
            hoy,
            usuario.Activo,
            tipos,
            documentos);

        var tiposIds = tipos.Select(t => t.IdTipoDocumento).ToHashSet();
        var activos = documentos
            .Where(d => tiposIds.Contains(d.IdTipoDocumento))
            .ToList();

        var mapeados = activos
            .Select(d => DocumentoService.Map(d, hoy))
            .ToList();

        var faltantes = tipos
            .Where(t => t.Obligatorio
                && activos.All(d => d.IdTipoDocumento != t.IdTipoDocumento))
            .Select(t => new TipoDocumentoResponse(
                t.IdTipoDocumento,
                t.Nombre,
                t.Descripcion,
                t.Obligatorio,
                t.DiasAviso))
            .ToList();

        return new DashboardResponse(
            semaforo.Semaforo,
            semaforo.Motivo,
            mapeados.Count(d => d.Estado == EstadoDocumento.VIGENTE.ToString()),
            mapeados.Count(d => d.Estado == EstadoDocumento.PROXIMO.ToString()),
            mapeados.Count(d => d.Estado == EstadoDocumento.VENCIDO.ToString()),
            mapeados.Count(d => d.EstadoRevision == EstadoRevision.PENDIENTE.ToString()),
            mapeados.Count(d => d.EstadoRevision == EstadoRevision.OBSERVADO.ToString()),
            faltantes.Count,
            mapeados,
            faltantes,
            DateTime.UtcNow);
    }
}
