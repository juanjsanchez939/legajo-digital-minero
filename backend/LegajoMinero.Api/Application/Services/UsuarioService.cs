using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Services;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class UsuarioService
{
    private readonly AppDbContext _db;
    private readonly TimeProvider _timeProvider;

    public UsuarioService(AppDbContext db, TimeProvider timeProvider)
    {
        _db = db;
        _timeProvider = timeProvider;
    }

    public async Task<DashboardResponse?> GetDashboardAsync(
        int idUsuario,
        CancellationToken cancellationToken = default)
    {
        var hoy = ZonaHoraria.Hoy(_timeProvider);

        var usuario = await _db.Usuarios
            .AsNoTracking()
            .FirstOrDefaultAsync(
                u => u.IdUsuario == idUsuario,
                cancellationToken);

        if (usuario is null)
        {
            return null;
        }

        var tipos = await _db.TiposDocumento
            .AsNoTracking()
            .Where(t => t.Activo)
            .OrderBy(t => t.Nombre)
            .ToListAsync(cancellationToken);

        var documentos = await _db.Documentos
            .AsNoTracking()
            .Include(d => d.TipoDocumento)
            .Where(d => d.IdUsuario == idUsuario)
            .ToListAsync(cancellationToken);

        var estado = LegajoCalculator.Calcular(
            hoy,
            usuario.Activo,
            tipos,
            documentos);

        var mapeados = estado.Documentos
            .Select(d => DocumentoMapper.Map(d.Documento, hoy))
            .ToList();

        var faltantes = estado.DocumentosFaltantes
            .Select(t => new TipoDocumentoResponse(
                t.IdTipoDocumento,
                t.Nombre,
                t.Descripcion,
                t.Obligatorio,
                t.DiasAviso))
            .ToList();

        return new DashboardResponse(
            estado.Semaforo.ToString(),
            estado.Motivo,
            estado.Contadores.Vigentes,
            estado.Contadores.Proximos,
            estado.Contadores.Vencidos,
            estado.Contadores.Pendientes,
            estado.Contadores.Observados,
            estado.Contadores.Faltantes,
            mapeados,
            faltantes,
            _timeProvider.GetUtcNow().UtcDateTime);
    }
}
