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
    private readonly SesionService _sesiones;
    private readonly TimeProvider _timeProvider;

    public AdminUsuarioService(
        AppDbContext db,
        IPasswordHasher<Usuario> hasher,
        SesionService sesiones,
        TimeProvider timeProvider)
    {
        _db = db;
        _hasher = hasher;
        _sesiones = sesiones;
        _timeProvider = timeProvider;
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
            FechaRegistro = _timeProvider.GetUtcNow().UtcDateTime,
            ConsentimientoDatosFecha = _timeProvider.GetUtcNow().UtcDateTime,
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

    public async Task<AdminResult<TrabajadorCreadoResponse>> CrearTrabajadorAsync(
        CrearTrabajadorRequest request,
        CancellationToken cancellationToken = default)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var dni = request.Dni.Trim();

        if (await _db.Usuarios.AnyAsync(
                u => u.Email == email || u.Dni == dni,
                cancellationToken))
        {
            return AdminResult<TrabajadorCreadoResponse>.Fail(
                409,
                "Ya existe una cuenta con ese DNI o correo electrónico.",
                "Datos duplicados");
        }

        var contrasenaInicial = string.IsNullOrWhiteSpace(request.Contrasena)
            ? TemporaryPasswordGenerator.Generate()
            : request.Contrasena;

        var now = _timeProvider.GetUtcNow().UtcDateTime;
        var trabajador = new Usuario
        {
            NombreCompleto = request.NombreCompleto.Trim(),
            Dni = dni,
            Email = email,
            Telefono = request.Telefono.Trim(),
            Especialidad = string.IsNullOrWhiteSpace(request.Especialidad)
                ? null
                : request.Especialidad.Trim(),
            Rol = RolUsuario.TRABAJADOR,
            QrToken = Guid.NewGuid(),
            FechaRegistro = now,
            ConsentimientoDatosFecha = now,
            Activo = true
        };

        trabajador.ContrasenaHash = _hasher.HashPassword(trabajador, contrasenaInicial);
        _db.Usuarios.Add(trabajador);

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            return AdminResult<TrabajadorCreadoResponse>.Fail(
                409,
                "Ya existe una cuenta con ese DNI o correo electrónico.",
                "Datos duplicados");
        }

        return AdminResult<TrabajadorCreadoResponse>.Ok(
            new TrabajadorCreadoResponse(
                trabajador.IdUsuario,
                trabajador.NombreCompleto,
                trabajador.Dni,
                trabajador.Email,
                trabajador.Rol.ToString(),
                contrasenaInicial),
            201);
    }

    public async Task<OperationResult> CambiarRolAsync(
        int idUsuario,
        int idAdmin,
        RolUsuario? rol,
        CancellationToken cancellationToken = default)
    {
        if (rol is null)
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

        if (usuario.Rol == rol.Value)
        {
            return new OperationResult(204);
        }

        usuario.Rol = rol.Value;
        await _sesiones.InvalidarAsync(idUsuario, cancellationToken);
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
            await _sesiones.InvalidarAsync(idUsuario, cancellationToken);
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

        await _sesiones.InvalidarAsync(idUsuario, cancellationToken);
        await _db.SaveChangesAsync(cancellationToken);

        return AdminResult<ResetPasswordResponse>.Ok(
            new ResetPasswordResponse(usuario.IdUsuario, usuario.Email, temporal));
    }
}
