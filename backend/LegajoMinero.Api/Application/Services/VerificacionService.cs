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

    public VerificacionService(AppDbContext db)
    {
        _db = db;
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
            u => u.Dni == dni.Trim(),
            MetodoVerificacion.DNI,
            ip,
            cancellationToken);

    private async Task<VerificacionResponse?> VerificarAsync(
        Expression<Func<Usuario, bool>> filtro,
        MetodoVerificacion metodo,
        string? ip,
        CancellationToken cancellationToken)
    {
        var hoy = ZonaHoraria.Hoy();

        var usuario = await _db.Usuarios
            .Include(u => u.Documentos)
                .ThenInclude(d => d.TipoDocumento)
            .FirstOrDefaultAsync(filtro, cancellationToken);

        if (usuario is null)
        {
            return null;
        }

        var tipos = await _db.TiposDocumento
            .Where(t => t.Activo)
            .ToListAsync(cancellationToken);

        var documentosDelUsuario = usuario.Documentos.ToList();
        var semaforo = SemaforoCalculator.CalcularSemaforoGeneral(
            hoy,
            usuario.Activo,
            tipos,
            documentosDelUsuario);

        var tiposIds = tipos.Select(t => t.IdTipoDocumento).ToHashSet();
        var documentos = documentosDelUsuario
            .Where(d => tiposIds.Contains(d.IdTipoDocumento))
            .Select(d => new DocumentoVerificacionResponse(
                d.TipoDocumento.Nombre,
                SemaforoCalculator.CalcularEstadoDocumento(
                    hoy,
                    d.TieneVencimiento,
                    d.FechaVencimiento,
                    d.TipoDocumento.DiasAviso).ToString(),
                d.EstadoRevision.ToString(),
                d.FechaVencimiento))
            .ToList();

        var fechaConsulta = DateTime.UtcNow;

        _db.Verificaciones.Add(new Verificacion
        {
            IdUsuario = usuario.IdUsuario,
            Metodo = metodo,
            IpVerificador = ip,
            EstadoVerificado = Enum.Parse<EstadoVerificado>(semaforo.Semaforo),
            FechaVerificacion = fechaConsulta
        });

        await _db.SaveChangesAsync(cancellationToken);

        return new VerificacionResponse(
            usuario.NombreCompleto,
            EnmascararDni(usuario.Dni),
            usuario.Especialidad,
            usuario.FotoPerfilUrl,
            usuario.Activo,
            semaforo.Semaforo,
            semaforo.Motivo,
            fechaConsulta,
            documentos);
    }

    internal static string EnmascararDni(string dni) =>
        dni.Length <= 3
            ? new string('*', dni.Length)
            : $"**.***.{dni[^3..]}";
}
