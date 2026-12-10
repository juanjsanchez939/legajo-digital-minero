using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Infrastructure.Data;
using LegajoMinero.Api.Infrastructure.Security;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class AdminUsuarioService
{
    private readonly AppDbContext _db;
    private readonly IPasswordHasher<Usuario> _hasher;

    public AdminUsuarioService(AppDbContext db, IPasswordHasher<Usuario> hasher)
    {
        _db = db;
        _hasher = hasher;
    }

    public async Task<AdminResult<AdminCreadoResponse>> CrearAdminAsync(
        CrearAdminRequest request,
        CancellationToken cancellationToken = default)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var dni = request.Dni.Trim();

        if (await _db.Usuarios.AnyAsync(
                u => u.Email == email || u.Dni == dni,
                cancellationToken))
        {
            return AdminResult<AdminCreadoResponse>.Fail(
                409,
                "Ya existe una cuenta con ese DNI o correo electrónico.",
                "Datos duplicados");
        }

        var admin = new Usuario
        {
            NombreCompleto = request.NombreCompleto.Trim(),
            Dni = dni,
            Email = email,
            Telefono = request.Telefono.Trim(),
            Especialidad = string.IsNullOrWhiteSpace(request.Especialidad)
                ? null
                : request.Especialidad.Trim(),
            Rol = RolUsuario.ADMINISTRADOR,
            QrToken = Guid.NewGuid(),
            FechaRegistro = DateTime.UtcNow,
            ConsentimientoDatosFecha = DateTime.UtcNow,
            Activo = true
        };

        admin.ContrasenaHash = _hasher.HashPassword(admin, request.Contrasena);
        _db.Usuarios.Add(admin);

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            return AdminResult<AdminCreadoResponse>.Fail(
                409,
                "Ya existe una cuenta con ese DNI o correo electrónico.",
                "Datos duplicados");
        }

        return AdminResult<AdminCreadoResponse>.Ok(
            new AdminCreadoResponse(admin.IdUsuario, admin.Email, admin.Rol.ToString()),
            201);
    }

    public async Task<OperationResult> CambiarRolAsync(
        int idUsuario,
        int idAdmin,
        string rol,
        CancellationToken cancellationToken = default)
    {
        var nuevoRol = rol.Trim().ToUpperInvariant() switch
        {
            "ADMINISTRADOR" => RolUsuario.ADMINISTRADOR,
            "TRABAJADOR" => RolUsuario.TRABAJADOR,
            _ => (RolUsuario?)null
        };

        if (nuevoRol is null)
        {
            return new OperationResult(400, "Rol inválido", "El rol debe ser ADMINISTRADOR o TRABAJADOR.");
        }

        if (idUsuario == idAdmin)
        {
            return new OperationResult(
                400,
                "Operación no permitida",
                "No podés cambiar tu propio rol.");
        }

        var usuario = await _db.Usuarios.FirstOrDefaultAsync(
            u => u.IdUsuario == idUsuario,
            cancellationToken);

        if (usuario is null)
        {
            return new OperationResult(404, "Usuario no encontrado", "El usuario no existe.");
        }

        if (usuario.Rol == nuevoRol.Value)
        {
            return new OperationResult(204);
        }

        usuario.Rol = nuevoRol.Value;
        await InvalidarSesionesAsync(idUsuario, cancellationToken);
        await _db.SaveChangesAsync(cancellationToken);

        return new OperationResult(204);
    }

    public async Task<OperationResult> CambiarEstadoLaboralAsync(
        int idUsuario,
        int idAdmin,
        bool activo,
        CancellationToken cancellationToken = default)
    {
        if (idUsuario == idAdmin && !activo)
        {
            return new OperationResult(
                400,
                "Operación no permitida",
                "No podés darte de baja a vos mismo.");
        }

        var usuario = await _db.Usuarios.FirstOrDefaultAsync(
            u => u.IdUsuario == idUsuario,
            cancellationToken);

        if (usuario is null)
        {
            return new OperationResult(404, "Usuario no encontrado", "El usuario no existe.");
        }

        if (usuario.Activo == activo)
        {
            return new OperationResult(204);
        }

        usuario.Activo = activo;

        if (!activo)
        {
            await InvalidarSesionesAsync(idUsuario, cancellationToken);
        }

        await _db.SaveChangesAsync(cancellationToken);
        return new OperationResult(204);
    }

    public async Task<AdminResult<ResetPasswordResponse>> ResetearContrasenaAsync(
        int idUsuario,
        int idAdmin,
        CancellationToken cancellationToken = default)
    {
        if (idUsuario == idAdmin)
        {
            return AdminResult<ResetPasswordResponse>.Fail(
                400,
                "No podés resetear tu propia contraseña desde el panel.",
                "Operación no permitida");
        }

        var usuario = await _db.Usuarios.FirstOrDefaultAsync(
            u => u.IdUsuario == idUsuario,
            cancellationToken);

        if (usuario is null)
        {
            return AdminResult<ResetPasswordResponse>.Fail(
                404,
                "El usuario no existe.",
                "Usuario no encontrado");
        }

        var temporal = TemporaryPasswordGenerator.Generate();
        usuario.ContrasenaHash = _hasher.HashPassword(usuario, temporal);
        usuario.IntentosFallidos = 0;
        usuario.BloqueadoHasta = null;
        usuario.TokenRecuperacionHash = null;
        usuario.TokenRecuperacionExpira = null;

        await InvalidarSesionesAsync(idUsuario, cancellationToken);
        await _db.SaveChangesAsync(cancellationToken);

        return AdminResult<ResetPasswordResponse>.Ok(
            new ResetPasswordResponse(usuario.IdUsuario, usuario.Email, temporal));
    }

    private async Task InvalidarSesionesAsync(int idUsuario, CancellationToken cancellationToken)
    {
        var sesiones = await _db.Sesiones
            .Where(s => s.IdUsuario == idUsuario && s.Activa)
            .ToListAsync(cancellationToken);

        foreach (var sesion in sesiones)
        {
            sesion.Activa = false;
            sesion.FechaCierre = DateTime.UtcNow;
        }
    }
}
