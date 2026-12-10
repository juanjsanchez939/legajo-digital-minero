using System.Net;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;

namespace LegajoMinero.Tests;

public class AdminPadronFlowTests
{
    [Fact]
    public async Task Trabajador_NoPuedeAccederAlPadron()
    {
        using var factory = new ApiFactory();
        using var client = await factory.CreateWorkerClientAsync();

        var response = await client.GetAsync("/api/admin/trabajadores");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Admin_ListaPadronConMetricasYSemaforo()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
        var (workerClient, workerAuth) = await factory.CreateWorkerWithAuthAsync();
        using (workerClient)
        {
            factory.SeedDocumento(
                workerAuth.Usuario.IdUsuario,
                tipo.IdTipoDocumento,
                DateOnly.FromDateTime(DateTime.UtcNow.AddDays(40)));

            using var admin = await factory.CreateAdminClientAsync();
            var padron = await admin.GetFromJsonAsync<PadronResponse>("/api/admin/trabajadores");

            Assert.NotNull(padron);
            Assert.Single(padron.Items);
            Assert.Equal("VERDE", padron.Items[0].Semaforo);
            Assert.Equal(1, padron.Metricas.TotalVerde);
            Assert.Equal(1, padron.Metricas.Total);
        }
    }

    [Fact]
    public async Task Admin_FiltraPorSemaforoBusquedaYPagina()
    {
        using var factory = new ApiFactory();
        factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
        factory.SeedWorker("11111111", "Activo Uno");
        factory.SeedWorker("22222222", "Activo Dos");
        factory.SeedWorker("33333333", "Inactivo Tres", activo: false);

        using var admin = await factory.CreateAdminClientAsync();
        var padron = await admin.GetFromJsonAsync<PadronResponse>(
            "/api/admin/trabajadores?page=1&pageSize=2&estadoSemaforo=ROJO&busqueda=33333333");

        Assert.NotNull(padron);
        Assert.Single(padron.Items);
        Assert.Equal(1, padron.TotalItems);
        Assert.Equal(2, padron.PageSize);
        Assert.Equal("ROJO", padron.Items[0].Semaforo);
        Assert.Equal(1, padron.Metricas.TotalInactivos);
        Assert.Equal(3, padron.Metricas.TotalRojo);
    }

    [Fact]
    public async Task Admin_PaginaResultados()
    {
        using var factory = new ApiFactory();
        factory.SeedWorker("44444444", "Alfa");
        factory.SeedWorker("55555555", "Beta");
        factory.SeedWorker("66666666", "Gamma");

        using var admin = await factory.CreateAdminClientAsync();
        var padron = await admin.GetFromJsonAsync<PadronResponse>(
            "/api/admin/trabajadores?page=2&pageSize=2");

        Assert.NotNull(padron);
        Assert.Single(padron.Items);
        Assert.Equal(3, padron.TotalItems);
        Assert.Equal(2, padron.Page);
    }
}
