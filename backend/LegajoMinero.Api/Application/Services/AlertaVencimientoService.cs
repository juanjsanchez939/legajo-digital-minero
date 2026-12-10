using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Domain.Services;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed record AlertaJobResultado(
    int DocumentosActualizados,
    int AlertasCreadas,
    int EmailsEnviados);

public sealed class AlertaVencimientoService
{
    private static readonly int[] Umbrales = [15, 7, 3, 0];

    private readonly AppDbContext _db;
    private readonly NotificacionService _notificacion;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<AlertaVencimientoService> _logger;

    public AlertaVencimientoService(
        AppDbContext db,
        NotificacionService notificacion,
        TimeProvider timeProvider,
        ILogger<AlertaVencimientoService> logger)
    {
        _db = db;
        _notificacion = notificacion;
        _timeProvider = timeProvider;
        _logger = logger;
    }

    public async Task<AlertaJobResultado> EjecutarAsync(
        CancellationToken cancellationToken = default)
    {
        var hoy = ZonaHoraria.Hoy(_timeProvider);
        var actualizados = 0;
        var creadas = 0;
        var emails = 0;

        await using var transaction = await _db.Database.BeginTransactionAsync(cancellationToken);
        await _db.Database.ExecuteSqlRawAsync(
            "SELECT pg_advisory_xact_lock(20261210)",
            cancellationToken);

        var documentos = await _db.Documentos
            .Include(d => d.Usuario)
            .Include(d => d.TipoDocumento)
            .Where(d => d.Usuario.Activo && d.TieneVencimiento && d.FechaVencimiento != null)
            .ToListAsync(cancellationToken);

        foreach (var documento in documentos)
        {
            var estado = SemaforoCalculator.CalcularEstadoDocumento(
                hoy,
                documento.TieneVencimiento,
                documento.FechaVencimiento,
                documento.TipoDocumento.DiasAviso);

            if (documento.Estado != estado)
            {
                documento.Estado = estado;
                actualizados++;
            }

            var dias = documento.FechaVencimiento!.Value.DayNumber - hoy.DayNumber;
            if (dias > Umbrales[0])
            {
                continue;
            }

            var umbral = Umbrales.Where(t => dias <= t).Min();

            var yaExiste = await _db.Alertas.AnyAsync(
                a => a.IdDocumento == documento.IdDocumento
                    && a.DiasAnticipacion == umbral
                    && a.Origen == OrigenAlerta.AUTOMATICA
                    && a.FechaEnvio >= documento.FechaActualizacion,
                cancellationToken);

            if (yaExiste)
            {
                continue;
            }

            var mensaje = dias <= 0
                ? $"Tu documento {documento.TipoDocumento.Nombre} está vencido o vence hoy."
                : $"Tu documento {documento.TipoDocumento.Nombre} vence en {dias} día(s) ({documento.FechaVencimiento:yyyy-MM-dd}).";

            await _notificacion.CrearAsync(
                documento.IdUsuario,
                documento.IdDocumento,
                OrigenAlerta.AUTOMATICA,
                TipoAlerta.PUSH,
                umbral,
                mensaje,
                cancellationToken);

            creadas++;
            if (documento.Usuario.RecibirAlertasEmail)
            {
                emails++;
            }
        }

        await _db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        _logger.LogInformation(
            "Job de vencimientos: {Actualizados} documentos actualizados, {Creadas} alertas, {Emails} emails.",
            actualizados,
            creadas,
            emails);

        return new AlertaJobResultado(actualizados, creadas, emails);
    }
}
