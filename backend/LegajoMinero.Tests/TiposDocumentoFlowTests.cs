using System.Net;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;

namespace LegajoMinero.Tests;

public class TiposDocumentoFlowTests
{
    [Fact]
    public async Task SinToken_Devuelve401()
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/tipos-documento")).StatusCode);
    }

    [Fact]
    public async Task Autenticado_DevuelveSoloActivos()
    {
        using var factory = new ApiFactory();
        factory.SeedTipo("Examen Médico", obligatorio: true);
        factory.SeedTipo("Tipo Viejo", activo: false);
        using var client = await factory.CreateWorkerClientAsync();

        var tipos = await client.GetFromJsonAsync<List<TipoDocumentoResponse>>("/api/tipos-documento");

        Assert.NotNull(tipos);
        Assert.Single(tipos!);
        Assert.Equal("Examen Médico", tipos![0].Nombre);
        Assert.True(tipos[0].Obligatorio);
    }
}
