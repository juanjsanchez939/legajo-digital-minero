using System.Net;
using System.Net.Http.Json;
using System.Text;
using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Enums;

namespace LegajoMinero.Tests;

public class AdminRolesFlowTests
{
    [Fact]
    public async Task Admin_CreaOtroAdminYPuedeLoguearse()
    {
        using var factory = new ApiFactory();
        using var admin = await factory.CreateAdminClientAsync();

        var response = await admin.PostAsJsonAsync("/api/admin/usuarios/crear-admin", new
        {
            nombreCompleto = "Nuevo Admin",
            dni = "88888888",
            email = "nuevo-admin@test.com",
            telefono = "2641111111",
            especialidad = "RRHH",
            contrasena = "NuevaClave123"
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var creado = await response.Content.ReadFromJsonAsync<AdminCreadoResponse>();
        Assert.Equal("ADMINISTRADOR", creado!.Rol);

        using var client = factory.CreateClient();
        var login = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest
        {
            Email = "nuevo-admin@test.com",
            Contrasena = "NuevaClave123"
        });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
    }

    [Fact]
    public async Task Admin_NoPuedeCambiarSuPropioRol()
    {
        using var factory = new ApiFactory();
        using var admin = await factory.CreateAdminClientAsync();

        int idAdmin;
        using (var db = factory.GetDbContext())
        {
            idAdmin = db.Usuarios.Single(u => u.Email == TestHelpers.AdminEmail).IdUsuario;
        }

        var response = await admin.PatchAsJsonAsync(
            $"/api/admin/trabajadores/{idAdmin}/rol",
            new { rol = "TRABAJADOR" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Admin_NoPuedeDarseDeBajaASiMismo()
    {
        using var factory = new ApiFactory();
        using var admin = await factory.CreateAdminClientAsync();

        int idAdmin;
        using (var db = factory.GetDbContext())
        {
            idAdmin = db.Usuarios.Single(u => u.Email == TestHelpers.AdminEmail).IdUsuario;
        }

        var response = await admin.PatchAsJsonAsync(
            $"/api/admin/trabajadores/{idAdmin}/estado-laboral",
            new { activo = false });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        using var db2 = factory.GetDbContext();
        Assert.True(db2.Usuarios.Single(u => u.IdUsuario == idAdmin).Activo);
    }

    [Fact]
    public async Task Admin_PromueveYRevocaRolEInvalidaSesiones()
    {
        using var factory = new ApiFactory();
        var worker = factory.SeedWorker("10101010");
        using var workerClient = factory.CreateClient();
        var login = await workerClient.PostAsJsonAsync("/api/auth/login", new LoginRequest
        {
            Email = worker.Email,
            Contrasena = "ClaveSegura123"
        });
        login.EnsureSuccessStatusCode();

        using var admin = await factory.CreateAdminClientAsync();
        var promover = await admin.PatchAsJsonAsync(
            $"/api/admin/trabajadores/{worker.IdUsuario}/rol",
            new { rol = "ADMINISTRADOR" });
        Assert.Equal(HttpStatusCode.NoContent, promover.StatusCode);

        using (var db = factory.GetDbContext())
        {
            var actualizado = db.Usuarios.Single(u => u.IdUsuario == worker.IdUsuario);
            Assert.Equal(RolUsuario.ADMINISTRADOR, actualizado.Rol);
            Assert.DoesNotContain(
                db.Sesiones.Where(s => s.IdUsuario == worker.IdUsuario),
                s => s.Activa);
        }

        var revocar = await admin.PatchAsJsonAsync(
            $"/api/admin/trabajadores/{worker.IdUsuario}/rol",
            new { rol = "TRABAJADOR" });
        Assert.Equal(HttpStatusCode.NoContent, revocar.StatusCode);

        using var db2 = factory.GetDbContext();
        Assert.Equal(
            RolUsuario.TRABAJADOR,
            db2.Usuarios.Single(u => u.IdUsuario == worker.IdUsuario).Rol);
    }

    [Fact]
    public async Task Admin_DaDeBajaEInvalidaSesiones()
    {
        using var factory = new ApiFactory();
        var worker = factory.SeedWorker("20202020");
        using var workerClient = factory.CreateClient();
        (await workerClient.PostAsJsonAsync("/api/auth/login", new LoginRequest
        {
            Email = worker.Email,
            Contrasena = "ClaveSegura123"
        })).EnsureSuccessStatusCode();

        using var admin = await factory.CreateAdminClientAsync();
        var baja = await admin.PatchAsJsonAsync(
            $"/api/admin/trabajadores/{worker.IdUsuario}/estado-laboral",
            new { activo = false });
        Assert.Equal(HttpStatusCode.NoContent, baja.StatusCode);

        using (var db = factory.GetDbContext())
        {
            Assert.False(db.Usuarios.Single(u => u.IdUsuario == worker.IdUsuario).Activo);
            Assert.DoesNotContain(
                db.Sesiones.Where(s => s.IdUsuario == worker.IdUsuario),
                s => s.Activa);
        }

        var login = await workerClient.PostAsJsonAsync("/api/auth/login", new LoginRequest
        {
            Email = worker.Email,
            Contrasena = "ClaveSegura123"
        });
        Assert.Equal(HttpStatusCode.Forbidden, login.StatusCode);

        var verificacion = await factory.CreateClient()
            .GetFromJsonAsync<VerificacionResponse>($"/api/verificacion/qr/{worker.QrToken}");
        Assert.Equal("ROJO", verificacion!.SemaforoGeneral);
    }

    [Fact]
    public async Task Admin_ReseteaContrasenaConClaveTemporal()
    {
        using var factory = new ApiFactory();
        var worker = factory.SeedWorker("30303030");
        using var client = factory.CreateClient();
        (await client.PostAsJsonAsync("/api/auth/login", new LoginRequest
        {
            Email = worker.Email,
            Contrasena = "ClaveSegura123"
        })).EnsureSuccessStatusCode();

        using var admin = await factory.CreateAdminClientAsync();
        var response = await admin.PostAsync(
            $"/api/admin/trabajadores/{worker.IdUsuario}/resetear-contrasena",
            null);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var reset = await response.Content.ReadFromJsonAsync<ResetPasswordResponse>();
        Assert.NotNull(reset);
        Assert.True(reset!.ContrasenaTemporal.Length >= 8);

        var viejo = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest
        {
            Email = worker.Email,
            Contrasena = "ClaveSegura123"
        });
        Assert.Equal(HttpStatusCode.Unauthorized, viejo.StatusCode);

        var nuevo = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest
        {
            Email = worker.Email,
            Contrasena = reset.ContrasenaTemporal
        });
        Assert.Equal(HttpStatusCode.OK, nuevo.StatusCode);
    }

    [Fact]
    public async Task Admin_ExportaCsvConColumnasSeparadas()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
        var worker = factory.SeedWorker("99999999", "Juan Pérez");
        factory.SeedDocumento(
            worker.IdUsuario,
            tipo.IdTipoDocumento,
            DateOnly.FromDateTime(DateTime.UtcNow.AddDays(10)),
            EstadoRevision.PENDIENTE);

        using var admin = await factory.CreateAdminClientAsync();
        var response = await admin.GetAsync("/api/admin/trabajadores/exportar-csv");
        response.EnsureSuccessStatusCode();

        var bytes = await response.Content.ReadAsByteArrayAsync();
        var texto = Encoding.UTF8.GetString(bytes[3..]);

        Assert.Contains("Vigentes,Próximos,Pendientes,Observados,Vencidos,Faltantes", texto);
        Assert.Contains("Juan Pérez", texto);
    }

    [Fact]
    public async Task Admin_ExportaCsvConFiltroInvalido_Devuelve400()
    {
        using var factory = new ApiFactory();
        using var admin = await factory.CreateAdminClientAsync();

        var response = await admin.GetAsync("/api/admin/trabajadores/exportar-csv?estadoSemaforo=INVALIDO");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Admin_ExportaCsvConBomYEscapaFormulas()
    {
        using var factory = new ApiFactory();
        factory.SeedWorker("40404040", "=1+1");
        using var admin = await factory.CreateAdminClientAsync();

        var response = await admin.GetAsync("/api/admin/trabajadores/exportar-csv");
        response.EnsureSuccessStatusCode();

        var bytes = await response.Content.ReadAsByteArrayAsync();
        Assert.Equal([0xEF, 0xBB, 0xBF], bytes[..3]);
        Assert.Contains("text/csv", response.Content.Headers.ContentType!.MediaType);

        var texto = Encoding.UTF8.GetString(bytes[3..]);
        Assert.Contains("'=1+1", texto);
        Assert.Contains("40404040", texto);
    }
}
