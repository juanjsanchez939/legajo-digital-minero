using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Entities;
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
            .AsNoTracking()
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

    public async Task<IReadOnlyList<TipoDocumentoAdminResponse>> ListarTodosAsync(
        CancellationToken cancellationToken = default)
    {
        return await _db.TiposDocumento
            .AsNoTracking()
            .OrderBy(t => t.Nombre)
            .Select(t => new TipoDocumentoAdminResponse(
                t.IdTipoDocumento,
                t.Nombre,
                t.Descripcion,
                t.Obligatorio,
                t.DiasAviso,
                t.Activo))
            .ToListAsync(cancellationToken);
    }

    public async Task<AdminResult<TipoDocumentoResponse>> CrearAsync(
        CrearTipoDocumentoRequest request,
        CancellationToken cancellationToken = default)
    {
        var nombre = request.Nombre.Trim();
        if (nombre.Length == 0)
        {
            return AdminResult<TipoDocumentoResponse>.Fail(
                400,
                "El nombre no puede estar vacío.",
                "Nombre inválido");
        }

        var tipo = new TipoDocumento
        {
            Nombre = nombre,
            Descripcion = string.IsNullOrWhiteSpace(request.Descripcion)
                ? null
                : request.Descripcion.Trim(),
            Obligatorio = request.Obligatorio,
            DiasAviso = request.DiasAviso,
            Activo = true
        };

        _db.TiposDocumento.Add(tipo);
        await _db.SaveChangesAsync(cancellationToken);

        return AdminResult<TipoDocumentoResponse>.Ok(Map(tipo), 201);
    }

    public async Task<AdminResult<TipoDocumentoResponse>> ActualizarAsync(
        int id,
        ActualizarTipoDocumentoRequest request,
        CancellationToken cancellationToken = default)
    {
        var tipo = await _db.TiposDocumento.FirstOrDefaultAsync(
            t => t.IdTipoDocumento == id,
            cancellationToken);

        if (tipo is null)
        {
            return AdminResult<TipoDocumentoResponse>.Fail(
                404,
                "El tipo de documento no existe.",
                "Tipo de documento no encontrado");
        }

        var nombre = request.Nombre.Trim();
        if (nombre.Length == 0)
        {
            return AdminResult<TipoDocumentoResponse>.Fail(
                400,
                "El nombre no puede estar vacío.",
                "Nombre inválido");
        }

        tipo.Nombre = nombre;
        tipo.Descripcion = string.IsNullOrWhiteSpace(request.Descripcion)
            ? null
            : request.Descripcion.Trim();
        tipo.Obligatorio = request.Obligatorio;
        tipo.DiasAviso = request.DiasAviso;

        await _db.SaveChangesAsync(cancellationToken);
        return AdminResult<TipoDocumentoResponse>.Ok(Map(tipo));
    }

    public async Task<OperationResult> CambiarActivoAsync(
        int id,
        bool activo,
        CancellationToken cancellationToken = default)
    {
        var tipo = await _db.TiposDocumento.FirstOrDefaultAsync(
            t => t.IdTipoDocumento == id,
            cancellationToken);

        if (tipo is null)
        {
            return new OperationResult(
                404,
                "Tipo de documento no encontrado",
                "El tipo de documento no existe.");
        }

        tipo.Activo = activo;
        await _db.SaveChangesAsync(cancellationToken);
        return new OperationResult(204);
    }

    private static TipoDocumentoResponse Map(TipoDocumento tipo) =>
        new(
            tipo.IdTipoDocumento,
            tipo.Nombre,
            tipo.Descripcion,
            tipo.Obligatorio,
            tipo.DiasAviso);
}
