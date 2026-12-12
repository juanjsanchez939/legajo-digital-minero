using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Interfaces;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Infrastructure.Data;
using LegajoMinero.Api.Infrastructure.Storage;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed record PerfilResult<T>(T? Data, int StatusCode, string? Title = null, string? Error = null)
{
    public static PerfilResult<T> Ok(T data, int statusCode = 200) =>
        new(data, statusCode, null, null);

    public static PerfilResult<T> Fail(int statusCode, string error, string? title = null) =>
        new(default, statusCode, title, error);
}

public sealed class PerfilService
{
    private static readonly string[] ExtensionesFoto = [".jpg", ".jpeg", ".png"];

    private readonly AppDbContext _db;
    private readonly IPasswordHasher<Usuario> _hasher;
    private readonly IAlmacenamientoService _almacenamiento;
    private readonly SesionService _sesiones;

    public PerfilService(
        AppDbContext db,
        IPasswordHasher<Usuario> hasher,
        IAlmacenamientoService almacenamiento,
        SesionService sesiones)
    {
        _db = db;
        _hasher = hasher;
        _almacenamiento = almacenamiento;
        _sesiones = sesiones;
    }

    public async Task<PerfilResult<PerfilUsuarioResponse>> ObtenerAsync(
        int idUsuario,
        CancellationToken ct = default)
    {
        var usuario = await _db.Usuarios
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.IdUsuario == idUsuario, ct);

        return usuario is null
            ? PerfilResult<PerfilUsuarioResponse>.Fail(404, "Usuario no encontrado.")
            : PerfilResult<PerfilUsuarioResponse>.Ok(Map(usuario));
    }

    public async Task<PerfilResult<PerfilUsuarioResponse>> ActualizarAsync(
        int idUsuario,
        ActualizarPerfilRequest request,
        CancellationToken ct = default)
    {
        var usuario = await _db.Usuarios.FirstOrDefaultAsync(u => u.IdUsuario == idUsuario, ct);
        if (usuario is null)
        {
            return PerfilResult<PerfilUsuarioResponse>.Fail(404, "Usuario no encontrado.");
        }

        usuario.NombreCompleto = request.NombreCompleto.Trim();
        usuario.Telefono = request.Telefono.Trim();
        usuario.Especialidad = string.IsNullOrWhiteSpace(request.Especialidad)
            ? null
            : request.Especialidad.Trim();
        usuario.RecibirAlertasEmail = request.RecibirAlertasEmail;

        await _db.SaveChangesAsync(ct);
        return PerfilResult<PerfilUsuarioResponse>.Ok(Map(usuario));
    }

    public async Task<PerfilResult<bool>> CambiarContrasenaAsync(
        int idUsuario,
        CambiarContrasenaRequest request,
        CancellationToken ct = default)
    {
        var usuario = await _db.Usuarios.FirstOrDefaultAsync(u => u.IdUsuario == idUsuario, ct);
        if (usuario is null)
        {
            return PerfilResult<bool>.Fail(404, "Usuario no encontrado.");
        }

        var verificacion = _hasher.VerifyHashedPassword(
            usuario,
            usuario.ContrasenaHash,
            request.ContrasenaActual);

        if (verificacion == PasswordVerificationResult.Failed)
        {
            return PerfilResult<bool>.Fail(401, "La contraseña actual es incorrecta.", "No autorizado");
        }

        usuario.ContrasenaHash = _hasher.HashPassword(usuario, request.NuevaContrasena);
        // Un cambio de contraseña revoca las sesiones activas (refresh tokens)
        await _sesiones.InvalidarAsync(idUsuario, ct);
        await _db.SaveChangesAsync(ct);
        return PerfilResult<bool>.Ok(true, 204);
    }

    public async Task<PerfilResult<FotoPerfilResponse>> SubirFotoAsync(
        int idUsuario,
        Microsoft.AspNetCore.Http.IFormFile archivo,
        CancellationToken ct = default)
    {
        var usuario = await _db.Usuarios.FirstOrDefaultAsync(u => u.IdUsuario == idUsuario, ct);
        if (usuario is null)
        {
            return PerfilResult<FotoPerfilResponse>.Fail(404, "Usuario no encontrado.");
        }

        var extension = Path.GetExtension(archivo.FileName).ToLowerInvariant();
        if (!ExtensionesFoto.Contains(extension))
        {
            return PerfilResult<FotoPerfilResponse>.Fail(
                400,
                "La foto de perfil debe ser JPG o PNG.",
                "Archivo inválido");
        }

        try
        {
            var guardado = await _almacenamiento.GuardarAsync(idUsuario, 0, archivo, ct);
            var fotoAnterior = usuario.FotoPerfilUrl;
            usuario.FotoPerfilUrl = guardado.RutaRelativa;
            await _db.SaveChangesAsync(ct);

            if (!string.IsNullOrWhiteSpace(fotoAnterior))
            {
                _almacenamiento.Eliminar(fotoAnterior);
            }

            return PerfilResult<FotoPerfilResponse>.Ok(new FotoPerfilResponse(guardado.RutaRelativa));
        }
        catch (ArchivoInvalidoException ex)
        {
            return PerfilResult<FotoPerfilResponse>.Fail(400, ex.Message, "Archivo inválido");
        }
    }

    public async Task<(Stream Stream, string ContentType)?> AbrirFotoAsync(
        int idUsuario,
        CancellationToken ct = default)
    {
        var usuario = await _db.Usuarios
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.IdUsuario == idUsuario, ct);

        if (usuario is null || string.IsNullOrWhiteSpace(usuario.FotoPerfilUrl))
        {
            return null;
        }

        var stream = await _almacenamiento.AbrirAsync(usuario.FotoPerfilUrl, ct);
        if (stream is null)
        {
            return null;
        }

        var contentType = Path.GetExtension(usuario.FotoPerfilUrl).ToLowerInvariant() == ".png"
            ? "image/png"
            : "image/jpeg";

        return (stream, contentType);
    }

    private static PerfilUsuarioResponse Map(Usuario usuario) => new(
        usuario.IdUsuario,
        usuario.NombreCompleto,
        usuario.Dni,
        usuario.Email,
        usuario.Telefono,
        usuario.Especialidad,
        usuario.FotoPerfilUrl,
        usuario.RecibirAlertasEmail,
        usuario.Rol.ToString(),
        usuario.QrToken,
        usuario.Activo);
}
