using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class QRService
{
    private readonly AppDbContext _db;
    private readonly IConfiguration _configuration;

    public QRService(AppDbContext db, IConfiguration configuration)
    {
        _db = db;
        _configuration = configuration;
    }

    public async Task<QrResponse?> GetMiCodigoAsync(
        int idUsuario,
        CancellationToken cancellationToken = default)
    {
        var usuario = await _db.Usuarios.FirstOrDefaultAsync(
            u => u.IdUsuario == idUsuario,
            cancellationToken);

        if (usuario is null)
        {
            return null;
        }

        var baseUrl = (_configuration["Frontend:BaseUrl"] ?? "http://localhost:5173").TrimEnd('/');

        return new QrResponse(
            usuario.QrToken,
            $"{baseUrl}/verificacion/{usuario.QrToken}");
    }
}
