using System.Net.Http.Headers;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;

namespace LegajoMinero.Tests;

public class DashboardFlowTests
{
    private static async Task CargarAsync(HttpClient client, int idTipo, string? fecha, bool tiene)
    {
        var form = new MultipartFormDataContent();
        form.Add(new StringContent(idTipo.ToString()), "idTipoDocumento");
        form.Add(new StringContent(tiene ? "true" : "false"), "tieneVencimiento");
        if (fecha is not null) form.Add(new StringContent(fecha), "fechaVencimiento");
        var file = new ByteArrayContent("%PDF-1.7"u8.ToArray());
        file.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        form.Add(file, "archivo", "doc.pdf");
        var r = await client.PostAsync("/api/documentos/cargar", form);
        Assert.True(r.IsSuccessStatusCode, await r.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task SinDocumentos_FaltanObligatoriosYRojo()
    {
        using var factory = new ApiFactory();
        factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();

        var dash = await client.GetFromJsonAsync<DashboardResponse>("/api/usuarios/mi-dashboard");

        Assert.Equal("ROJO", dash!.Semaforo);
        Assert.Equal(1, dash.Faltantes);
        Assert.Single(dash.DocumentosFaltantes);
    }

    [Fact]
    public async Task TodoVigenteValidado_EsVerde()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var admin = await factory.CreateAdminClientAsync();
        await CargarAsync(admin, tipo.IdTipoDocumento, "2028-01-01", true);

        var dash = await admin.GetFromJsonAsync<DashboardResponse>("/api/usuarios/mi-dashboard");

        Assert.Equal("VERDE", dash!.Semaforo);
        Assert.Equal(1, dash.Vigentes);
    }

    [Fact]
    public async Task ProximoAVencer_EsAmarillo()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var admin = await factory.CreateAdminClientAsync();
        var hoy = LegajoMinero.Api.Domain.Services.ZonaHoraria.Hoy();
        await CargarAsync(admin, tipo.IdTipoDocumento, hoy.AddDays(3).ToString("yyyy-MM-dd"), true);

        var dash = await admin.GetFromJsonAsync<DashboardResponse>("/api/usuarios/mi-dashboard");

        Assert.Equal("AMARILLO", dash!.Semaforo);
        Assert.Equal(1, dash.Proximos);
    }

    [Fact]
    public async Task Inactivo_EsRojo()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var admin = await factory.CreateAdminClientAsync();
        await CargarAsync(admin, tipo.IdTipoDocumento, "2028-01-01", true);
        // Desactivar el propio admin vía DbContext
        var db = factory.GetDbContext();
        var usuario = db.Usuarios.Single(u => u.Email == "admin-test@legajo.test");
        usuario.Activo = false;
        await db.SaveChangesAsync();

        var dash = await admin.GetFromJsonAsync<DashboardResponse>("/api/usuarios/mi-dashboard");

        Assert.Equal("ROJO", dash!.Semaforo);
    }
}
