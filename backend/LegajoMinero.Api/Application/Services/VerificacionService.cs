using System.Linq.Expressions;
using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Domain.Services;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class VerificacionService
{
    private readonly AppDbContext _db;
    private readonly TimeProvider _timeProvider;

    public VerificacionService(AppDbContext db, TimeProvider timeProvider)
    {
        _db = db;
        _timeProvider = timeProvider;
    }

    public Task<VerificacionResponse?> VerificarPorQrAsync(
        Guid qrToken,
        string? ip,
        CancellationToken cancellationToken = default) =>
        VerificarAsync(
            u => u.QrToken == qrToken,
            MetodoVerificacion.QR,
            ip,
            cancellationToken);

    public Task<VerificacionResponse?> VerificarPorDniAsync(
        string dni,
        string? ip,
        CancellationToken cancellationToken = default) =>
        VerificarAsync(
            u => u.Dni == dni,
            MetodoVerificacion.DNI,
            ip,
            cancellationToken);

    private async Task<VerificacionResponse?> VerificarAsync(
        Expression<Func<Usuario, bool>> filtro,
        MetodoVerificacion metodo,
        string? ip,
        CancellationToken cancellationToken)
    {
        var hoy = ZonaHoraria.Hoy(_timeProvider);

        var usuario = await _db.Usuarios
            .AsNoTracking()
            .Include(u => u.Documentos)
                .ThenInclude(d => d.TipoDocumento)
            .FirstOrDefaultAsync(filtro, cancellationToken);

        if (usuario is null)
        {
            return null;
        }

        var tipos = await _db.TiposDocumento
            .AsNoTracking()
            .Where(t => t.Activo)
            .ToListAsync(cancellationToken);

        var documentosDelUsuario = usuario.Documentos.ToList();
        var estado = LegajoCalculator.Calcular(
            hoy,
            usuario.Activo,
            tipos,
            documentosDelUsuario);

        var documentos = estado.Documentos
            .Select(d => new DocumentoVerificacionResponse(
                d.Documento.TipoDocumento.Nombre,
                d.Estado.ToString(),
                d.Documento.EstadoRevision.ToString(),
                d.Documento.FechaVencimiento))
            .ToList();

        var fechaConsulta = _timeProvider.GetUtcNow().UtcDateTime;

        _db.Verificaciones.Add(new Verificacion
        {
            IdUsuario = usuario.IdUsuario,
            Metodo = metodo,
            IpVerificador = ip,
            EstadoVerificado = estado.Semaforo,
            FechaVerificacion = fechaConsulta
        });

        await _db.SaveChangesAsync(cancellationToken);

        return new VerificacionResponse(
            usuario.NombreCompleto,
            EnmascararDni(usuario.Dni),
            usuario.Especialidad,
            usuario.FotoPerfilUrl,
            usuario.Activo,
            estado.Semaforo.ToString(),
            estado.Motivo,
            fechaConsulta,
            documentos);
    }

    internal static string EnmascararDni(string dni) =>
        dni.Length <= 3
            ? new string('*', dni.Length)
            : $"**.***.{dni[^3..]}";
}
