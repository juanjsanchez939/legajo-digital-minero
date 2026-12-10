using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Interfaces;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Infrastructure.Data;
using LegajoMinero.Api.Infrastructure.Security;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class PasswordResetService
{
    private readonly AppDbContext _db;
    private readonly IPasswordHasher<Usuario> _hasher;
    private readonly IEmailService _email;
    private readonly IConfiguration _configuration;
    private readonly SesionService _sesiones;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<PasswordResetService> _logger;

    public PasswordResetService(
        AppDbContext db,
        IPasswordHasher<Usuario> hasher,
        IEmailService email,
        IConfiguration configuration,
        SesionService sesiones,
        TimeProvider timeProvider,
        ILogger<PasswordResetService> logger)
    {
        _db = db;
        _hasher = hasher;
        _email = email;
        _configuration = configuration;
        _sesiones = sesiones;
        _timeProvider = timeProvider;
        _logger = logger;
    }

    public async Task RequestPasswordResetAsync(
        ForgotPasswordRequest request,
        CancellationToken cancellationToken = default)
    {
        var email = EmailNormalizer.Normalize(request.Email);
        var usuario = await _db.Usuarios
            .FirstOrDefaultAsync(u => u.Email == email && u.Activo, cancellationToken);

        if (usuario is null)
        {
            // No revelar si el correo existe.
            return;
        }

        var token = RefreshTokenGenerator.Generate();
        usuario.TokenRecuperacionHash = RefreshTokenGenerator.Hash(token);
        usuario.TokenRecuperacionExpira = _timeProvider.GetUtcNow().UtcDateTime.AddHours(1);
        await _db.SaveChangesAsync(cancellationToken);

        var baseUrl = (_configuration["Frontend:BaseUrl"] ?? "http://localhost:5173").TrimEnd('/');
        var link = $"{baseUrl}/restablecer?token={Uri.EscapeDataString(token)}";
        await _email.SendPasswordResetAsync(usuario.Email, link, cancellationToken);

        _logger.LogInformation("Solicitud de recuperación para {Email}", usuario.Email);
    }

    public async Task<OperationResult> ResetPasswordAsync(
        ResetPasswordRequest request,
        CancellationToken cancellationToken = default)
    {
        var hash = RefreshTokenGenerator.Hash(request.Token);
        var usuario = await _db.Usuarios
            .FirstOrDefaultAsync(u => u.TokenRecuperacionHash == hash, cancellationToken);

        if (usuario is null
            || usuario.TokenRecuperacionExpira is null
            || usuario.TokenRecuperacionExpira <= _timeProvider.GetUtcNow().UtcDateTime)
        {
            return new OperationResult(
                400,
                "Token inválido",
                "El enlace de recuperación es inválido o expiró.");
        }

        usuario.ContrasenaHash = _hasher.HashPassword(usuario, request.NuevaContrasena);
        usuario.TokenRecuperacionHash = null;
        usuario.TokenRecuperacionExpira = null;
        usuario.IntentosFallidos = 0;
        usuario.BloqueadoHasta = null;

        await _sesiones.InvalidarAsync(usuario.IdUsuario, cancellationToken);
        await _db.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Contraseña restablecida para {Email}", usuario.Email);

        return new OperationResult(204);
    }
}
