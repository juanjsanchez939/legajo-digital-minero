using System.Net;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Enums;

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

    [Fact]
    public async Task Admin_FiltraPorSemaforoEnTodoElPadronAntesDePaginar()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
        for (var i = 1; i <= 25; i++)
            factory.SeedWorker($"10{i:000000}", $"A-rojo-{i:00}");           // sin docs → ROJO
        for (var i = 1; i <= 5; i++)
        {
            var w = factory.SeedWorker($"20{i:000000}", $"Z-verde-{i:00}");
            factory.SeedDocumento(w.IdUsuario, tipo.IdTipoDocumento,
                DateOnly.FromDateTime(DateTime.UtcNow.AddDays(40)));          // VERDE
        }

        using var admin = await factory.CreateAdminClientAsync();
        var padron = await admin.GetFromJsonAsync<PadronResponse>(
            "/api/admin/trabajadores?page=1&pageSize=10&estadoSemaforo=VERDE");

        Assert.NotNull(padron);
        Assert.Equal(5, padron!.TotalItems);
        Assert.Equal(5, padron.Items.Count);
        Assert.All(padron.Items, x => Assert.Equal("VERDE", x.Semaforo));
    }

    [Fact]
    public async Task Admin_FiltraPendientesDeRevision()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
        var pendiente = factory.SeedWorker("31111111", "Pendiente Uno");
        var validado = factory.SeedWorker("32222222", "Validado Dos");
        factory.SeedDocumento(pendiente.IdUsuario, tipo.IdTipoDocumento,
            DateOnly.FromDateTime(DateTime.UtcNow.AddDays(40)), EstadoRevision.PENDIENTE);
        factory.SeedDocumento(validado.IdUsuario, tipo.IdTipoDocumento,
            DateOnly.FromDateTime(DateTime.UtcNow.AddDays(40)), EstadoRevision.VALIDADO);

        using var admin = await factory.CreateAdminClientAsync();
        var padron = await admin.GetFromJsonAsync<PadronResponse>(
            "/api/admin/trabajadores?pendientesRevision=true");

        Assert.NotNull(padron);
        Assert.Equal(1, padron!.TotalItems);
        Assert.Equal("Pendiente Uno", padron.Items[0].NombreCompleto);
    }

    [Fact]
    public async Task Admin_BuscaPorEspecialidad()
    {
        using var factory = new ApiFactory();
        factory.SeedWorker("33333333", "Con Especialidad"); // SeedWorker setea Especialidad = "Operador"

        using var admin = await factory.CreateAdminClientAsync();
        var padron = await admin.GetFromJsonAsync<PadronResponse>(
            "/api/admin/trabajadores?busqueda=Operador");

        Assert.NotNull(padron);
        Assert.Equal(1, padron!.TotalItems);
        Assert.Equal("33333333", padron.Items[0].Dni);
    }

    [Fact]
    public async Task Admin_CsvRespetaFiltroPendientes()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
        var pendiente = factory.SeedWorker("34444444", "Pendiente Csv");
        var validado = factory.SeedWorker("35555555", "Validado Csv");
        factory.SeedDocumento(pendiente.IdUsuario, tipo.IdTipoDocumento,
            DateOnly.FromDateTime(DateTime.UtcNow.AddDays(40)), EstadoRevision.PENDIENTE);
        factory.SeedDocumento(validado.IdUsuario, tipo.IdTipoDocumento,
            DateOnly.FromDateTime(DateTime.UtcNow.AddDays(40)), EstadoRevision.VALIDADO);

        using var admin = await factory.CreateAdminClientAsync();
        var csv = await admin.GetStringAsync(
            "/api/admin/trabajadores/exportar-csv?pendientesRevision=true");

        Assert.Contains("34444444", csv);
        Assert.DoesNotContain("35555555", csv);
    }
}
