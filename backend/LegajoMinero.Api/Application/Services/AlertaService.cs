using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class AlertaService
{
    private readonly AppDbContext _db;
    private readonly TimeProvider _timeProvider;

    public AlertaService(AppDbContext db, TimeProvider timeProvider)
    {
        _db = db;
        _timeProvider = timeProvider;
    }

    public async Task<MisAlertasResponse> ListarAsync(
        int idUsuario,
        CancellationToken cancellationToken = default)
    {
        var alertas = await _db.Alertas
            .AsNoTracking()
            .Where(a => a.IdUsuario == idUsuario && a.TipoAlerta != TipoAlerta.EMAIL)
            .Include(a => a.Documento)
            .OrderByDescending(a => a.FechaEnvio)
            .Select(a => new AlertaResponse(
                a.IdAlerta,
                a.TipoAlerta.ToString(),
                a.Mensaje,
                a.FechaEnvio,
                a.FechaLeida,
                a.IdDocumento,
                a.Documento != null ? a.Documento.NombreArchivo : null))
            .ToListAsync(cancellationToken);

        return new MisAlertasResponse(
            alertas.Count(a => a.FechaLeida is null),
            alertas);
    }

    public async Task<OperationResult> MarcarLeidaAsync(
        int idUsuario,
        int idAlerta,
        CancellationToken cancellationToken = default)
    {
        var alerta = await _db.Alertas.FirstOrDefaultAsync(
            a => a.IdAlerta == idAlerta && a.IdUsuario == idUsuario,
            cancellationToken);

        if (alerta is null)
        {
            return new OperationResult(404, "Alerta no encontrada", "La alerta no existe.");
        }

        if (alerta.FechaLeida is null)
        {
            alerta.FechaLeida = _timeProvider.GetUtcNow().UtcDateTime;
            await _db.SaveChangesAsync(cancellationToken);
        }

        return new OperationResult(204);
    }

    public async Task<OperationResult> MarcarTodasLeidasAsync(
        int idUsuario,
        CancellationToken cancellationToken = default)
    {
        var pendientes = await _db.Alertas
            .Where(a => a.IdUsuario == idUsuario
                && a.TipoAlerta != TipoAlerta.EMAIL
                && a.FechaLeida == null)
            .ToListAsync(cancellationToken);

        foreach (var alerta in pendientes)
        {
            alerta.FechaLeida = _timeProvider.GetUtcNow().UtcDateTime;
        }

        await _db.SaveChangesAsync(cancellationToken);
        return new OperationResult(204);
    }
}
