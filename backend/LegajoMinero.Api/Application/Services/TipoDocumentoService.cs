using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class TipoDocumentoService
{
    private readonly AppDbContext _db;

    public TipoDocumentoService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<TipoDocumentoResponse>> ListarAsync(
        CancellationToken cancellationToken = default)
    {
        return await _db.TiposDocumento
            .Where(t => t.Activo)
            .OrderBy(t => t.Nombre)
            .Select(t => new TipoDocumentoResponse(
                t.IdTipoDocumento,
                t.Nombre,
                t.Descripcion,
                t.Obligatorio,
                t.DiasAviso))
            .ToListAsync(cancellationToken);
    }
}
