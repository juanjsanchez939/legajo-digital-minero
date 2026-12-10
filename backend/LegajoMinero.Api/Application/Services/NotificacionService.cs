using LegajoMinero.Api.Application.Interfaces;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class NotificacionService
{
    private readonly AppDbContext _db;
    private readonly IEmailService _email;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<NotificacionService> _logger;

    public NotificacionService(
        AppDbContext db,
        IEmailService email,
        TimeProvider timeProvider,
        ILogger<NotificacionService> logger)
    {
        _db = db;
        _email = email;
        _timeProvider = timeProvider;
        _logger = logger;
    }

    public async Task<Alerta> CrearAsync(
        int idUsuario,
        int? idDocumento,
        OrigenAlerta origen,
        TipoAlerta tipoInApp,
        int? diasAnticipacion,
        string mensaje,
        CancellationToken cancellationToken = default)
    {
        var usuario = await _db.Usuarios.FirstAsync(
            u => u.IdUsuario == idUsuario,
            cancellationToken);

        var alerta = new Alerta
        {
            IdUsuario = idUsuario,
            IdDocumento = idDocumento,
            TipoAlerta = tipoInApp,
            Origen = origen,
            DiasAnticipacion = diasAnticipacion,
            Mensaje = mensaje,
            FechaEnvio = _timeProvider.GetUtcNow().UtcDateTime,
            Enviada = true
        };

        _db.Alertas.Add(alerta);

        if (usuario.RecibirAlertasEmail && !string.IsNullOrWhiteSpace(usuario.Email))
        {
            _db.Alertas.Add(new Alerta
            {
                IdUsuario = idUsuario,
                IdDocumento = idDocumento,
                TipoAlerta = TipoAlerta.EMAIL,
                Origen = origen,
                DiasAnticipacion = diasAnticipacion,
                Mensaje = mensaje,
                FechaEnvio = _timeProvider.GetUtcNow().UtcDateTime,
                Enviada = true
            });

            await _db.SaveChangesAsync(cancellationToken);

            try
            {
                await _email.SendAlertaAsync(
                    usuario.Email,
                    "Aviso de Legajo Minero",
                    mensaje,
                    cancellationToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex,
                    "No se pudo enviar la alerta por email a {Email}",
                    usuario.Email);
            }

            return alerta;
        }

        await _db.SaveChangesAsync(cancellationToken);
        return alerta;
    }
}
