using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Domain.Services;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class AuditoriaService
{
    private readonly AppDbContext _db;
    private readonly TimeProvider _timeProvider;

    public AuditoriaService(AppDbContext db, TimeProvider timeProvider)
    {
        _db = db;
        _timeProvider = timeProvider;
    }

    public async Task RegistrarAccesoRrhhAsync(
        int idUsuarioObjetivo,
        int idAdmin,
        int? idDocumento,
        string? ip,
        CancellationToken cancellationToken = default)
    {
        var hoy = ZonaHoraria.Hoy(_timeProvider);

        var usuario = await _db.Usuarios
            .AsNoTracking()
            .Include(u => u.Documentos)
                .ThenInclude(d => d.TipoDocumento)
            .FirstOrDefaultAsync(u => u.IdUsuario == idUsuarioObjetivo, cancellationToken);

        if (usuario is null)
        {
            return;
        }

        var tipos = await _db.TiposDocumento
            .AsNoTracking()
            .Where(t => t.Activo)
            .ToListAsync(cancellationToken);

        var estado = LegajoCalculator.Calcular(
            hoy,
            usuario.Activo,
            tipos,
            usuario.Documentos.ToList());

        _db.Verificaciones.Add(new Verificacion
        {
            IdUsuario = idUsuarioObjetivo,
            VerificadorUsuarioId = idAdmin,
            IdDocumento = idDocumento,
            Metodo = MetodoVerificacion.PANEL_RRHH,
            IpVerificador = ip,
            EstadoVerificado = estado.Semaforo,
            FechaVerificacion = _timeProvider.GetUtcNow().UtcDateTime
        });

        await _db.SaveChangesAsync(cancellationToken);
    }
}
