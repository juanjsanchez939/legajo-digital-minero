using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Domain.Services;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class AuditoriaService
{
    private readonly AppDbContext _db;

    public AuditoriaService(AppDbContext db)
    {
        _db = db;
    }

    public async Task RegistrarAccesoRrhhAsync(
        int idUsuarioObjetivo,
        int idAdmin,
        int? idDocumento,
        string? ip,
        CancellationToken cancellationToken = default)
    {
        var hoy = ZonaHoraria.Hoy();

        var usuario = await _db.Usuarios
            .Include(u => u.Documentos)
                .ThenInclude(d => d.TipoDocumento)
            .FirstOrDefaultAsync(u => u.IdUsuario == idUsuarioObjetivo, cancellationToken);

        if (usuario is null)
        {
            return;
        }

        var tipos = await _db.TiposDocumento
            .Where(t => t.Activo)
            .ToListAsync(cancellationToken);

        var semaforo = SemaforoCalculator.CalcularSemaforoGeneral(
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
            EstadoVerificado = Enum.Parse<EstadoVerificado>(semaforo.Semaforo),
            FechaVerificacion = DateTime.UtcNow
        });

        await _db.SaveChangesAsync(cancellationToken);
    }
}
