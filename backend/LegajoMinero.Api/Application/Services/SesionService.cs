using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Infrastructure.Data;
using LegajoMinero.Api.Infrastructure.Security;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class SesionService
{
    private readonly AppDbContext _db;
    private readonly IConfiguration _configuration;
    private readonly TimeProvider _timeProvider;

    public SesionService(AppDbContext db, IConfiguration configuration, TimeProvider timeProvider)
    {
        _db = db;
        _configuration = configuration;
        _timeProvider = timeProvider;
    }

    public async Task<(Sesion Sesion, string RefreshToken)> CrearAsync(
        Usuario usuario,
        string? ip,
        string? device,
        CancellationToken cancellationToken = default)
    {
        var refreshToken = RefreshTokenGenerator.Generate();
        var days = _configuration.GetValue("Jwt:RefreshTokenDays", 7);
        var now = _timeProvider.GetUtcNow().UtcDateTime;

        var sesion = new Sesion
        {
            IdUsuario = usuario.IdUsuario,
            RefreshTokenHash = RefreshTokenGenerator.Hash(refreshToken),
            IpAcceso = ip,
            Dispositivo = device,
            FechaInicio = now,
            FechaExpiracion = now.AddDays(days),
            Activa = true
        };

        _db.Sesiones.Add(sesion);
        await _db.SaveChangesAsync(cancellationToken);

        return (sesion, refreshToken);
    }

    public async Task InvalidarAsync(
        int idUsuario,
        CancellationToken cancellationToken = default)
    {
        var sesiones = await _db.Sesiones
            .Where(s => s.IdUsuario == idUsuario && s.Activa)
            .ToListAsync(cancellationToken);

        var now = _timeProvider.GetUtcNow().UtcDateTime;
        foreach (var sesion in sesiones)
        {
            sesion.Activa = false;
            sesion.FechaCierre = now;
        }
    }
}
