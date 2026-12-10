using System.Net.Http.Headers;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Infrastructure.Data;
using LegajoMinero.Api.Infrastructure.Security;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace LegajoMinero.Tests;

public static class TestHelpers
{
    private sealed class ScopedDbContext : AppDbContext
    {
        private readonly IServiceScope _scope;

        public ScopedDbContext(
            DbContextOptions<AppDbContext> options,
            AesEncryptionService encryption,
            IServiceScope scope)
            : base(options, encryption)
        {
            _scope = scope;
        }

        public override void Dispose()
        {
            base.Dispose();
            _scope.Dispose();
        }

        public override async ValueTask DisposeAsync()
        {
            await base.DisposeAsync();
            _scope.Dispose();
        }
    }
    public const string AdminEmail = "admin-test@legajo.test";
    public const string AdminPassword = "AdminTest123!";

    public static async Task<AuthResponse> RegistrarAsync(
        this HttpClient client,
        string? email = null,
        string? dni = null)
    {
        var request = new RegisterRequest
        {
            NombreCompleto = "Trabajador Test",
            Dni = dni ?? Random.Shared.Next(10_000_000, 99_999_999).ToString(),
            Email = email ?? $"worker-{Guid.NewGuid():N}@test.com",
            Telefono = "2641234567",
            Especialidad = "Operador",
            Contrasena = "ClaveSegura123",
            AceptaConsentimientoDatos = true
        };

        var response = await client.PostAsJsonAsync("/api/auth/registrar", request);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<AuthResponse>())!;
    }

    public static async Task<HttpClient> CreateWorkerClientAsync(this ApiFactory factory)
    {
        var (client, auth) = await factory.CreateWorkerWithAuthAsync();
        factory.LastWorkerAuth = auth;
        return client;
    }

    public static async Task<(HttpClient Client, AuthResponse Auth)> CreateWorkerWithAuthAsync(
        this ApiFactory factory)
    {
        var client = factory.CreateClient();
        var auth = await client.RegistrarAsync();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        factory.LastWorkerAuth = auth;
        return (client, auth);
    }

    public static async Task<HttpClient> CreateAdminClientAsync(this ApiFactory factory)
    {
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<Usuario>>();

            if (!db.Usuarios.Any(u => u.Email == AdminEmail))
            {
                var admin = new Usuario
                {
                    NombreCompleto = "Admin Test",
                    Dni = "00000099",
                    Email = AdminEmail,
                    Telefono = "2640000000",
                    Especialidad = "RRHH",
                    Rol = RolUsuario.ADMINISTRADOR,
                    QrToken = Guid.NewGuid(),
                    FechaRegistro = DateTime.UtcNow,
                    ConsentimientoDatosFecha = DateTime.UtcNow,
                    Activo = true
                };

                admin.ContrasenaHash = hasher.HashPassword(admin, AdminPassword);
                db.Usuarios.Add(admin);
                db.SaveChanges();
            }
        }

        var client = factory.CreateClient();
        var login = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest
        {
            Email = AdminEmail,
            Contrasena = AdminPassword
        });
        login.EnsureSuccessStatusCode();

        var auth = (await login.Content.ReadFromJsonAsync<AuthResponse>())!;
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return client;
    }

    public static TipoDocumento SeedTipo(
        this ApiFactory factory,
        string nombre,
        bool obligatorio = false,
        int diasAviso = 15,
        bool activo = true)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var tipo = new TipoDocumento
        {
            Nombre = nombre,
            Obligatorio = obligatorio,
            DiasAviso = diasAviso,
            Activo = activo
        };

        db.TiposDocumento.Add(tipo);
        db.SaveChanges();
        return tipo;
    }

    public static MultipartFormDataContent DocumentoForm(
        int idTipoDocumento,
        string fechaVencimiento,
        byte[] bytes,
        string nombreArchivo,
        string mime)
    {
        var form = new MultipartFormDataContent();
        form.Add(new StringContent(idTipoDocumento.ToString()), "idTipoDocumento");
        form.Add(new StringContent("true"), "tieneVencimiento");
        form.Add(new StringContent(fechaVencimiento), "fechaVencimiento");
        var file = new ByteArrayContent(bytes);
        file.Headers.ContentType = new MediaTypeHeaderValue(mime);
        form.Add(file, "archivo", nombreArchivo);
        return form;
    }

    public static Usuario SeedWorker(
        this ApiFactory factory,
        string dni,
        string? nombre = null,
        bool activo = true,
        bool recibirAlertasEmail = true,
        string? email = null)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<Usuario>>();

        var usuario = new Usuario
        {
            NombreCompleto = nombre ?? $"Trabajador {dni}",
            Dni = dni,
            Email = email ?? $"worker-{dni}@test.com",
            Telefono = "2641234567",
            Especialidad = "Operador",
            Rol = RolUsuario.TRABAJADOR,
            QrToken = Guid.NewGuid(),
            FechaRegistro = DateTime.UtcNow,
            ConsentimientoDatosFecha = DateTime.UtcNow,
            Activo = activo,
            RecibirAlertasEmail = recibirAlertasEmail
        };

        usuario.ContrasenaHash = hasher.HashPassword(usuario, "ClaveSegura123");
        db.Usuarios.Add(usuario);
        db.SaveChanges();
        return usuario;
    }

    public static Documento SeedDocumento(
        this ApiFactory factory,
        int idUsuario,
        int idTipoDocumento,
        DateOnly? fechaVencimiento,
        EstadoRevision estadoRevision = EstadoRevision.VALIDADO)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var documento = new Documento
        {
            IdUsuario = idUsuario,
            IdTipoDocumento = idTipoDocumento,
            SubidoPorId = idUsuario,
            NombreArchivo = "test.pdf",
            RutaArchivo = $"tests/{Guid.NewGuid():N}.pdf",
            TieneVencimiento = fechaVencimiento is not null,
            FechaVencimiento = fechaVencimiento,
            FechaCarga = DateTime.UtcNow,
            FechaActualizacion = DateTime.UtcNow,
            Estado = EstadoDocumento.VIGENTE,
            EstadoRevision = estadoRevision
        };

        db.Documentos.Add(documento);
        db.SaveChanges();
        return documento;
    }

    public static AppDbContext GetDbContext(this ApiFactory factory)
    {
        var scope = factory.Services.CreateScope();
        var options = scope.ServiceProvider.GetRequiredService<DbContextOptions<AppDbContext>>();
        var encryption = scope.ServiceProvider.GetRequiredService<AesEncryptionService>();
        return new ScopedDbContext(options, encryption, scope);
    }
}
