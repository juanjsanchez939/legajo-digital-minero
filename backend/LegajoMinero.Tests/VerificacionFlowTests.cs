using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Enums;

namespace LegajoMinero.Tests;

public class VerificacionFlowTests
{
    [Fact]
    public async Task PorQr_DevuelveDatosEnmascaradosYAudita()
    {
        using var factory = new ApiFactory();
        factory.SeedTipo("Examen Médico", obligatorio: true);
        var workerWithAuth = await factory.CreateWorkerWithAuthAsync();
        using var worker = workerWithAuth.Client;
        var auth = workerWithAuth.Auth;
        using var anon = factory.CreateClient();

        var response = await anon.GetAsync($"/api/verificacion/qr/{auth.Usuario.QrToken}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("rutaArchivo", json);
        Assert.DoesNotContain("archivo", json);
        var body = JsonSerializer.Deserialize<VerificacionResponse>(json,
            new JsonSerializerOptions(JsonSerializerDefaults.Web));
        Assert.EndsWith(auth.Usuario.Dni[^3..], body!.DniEnmascarado);
        Assert.NotEqual(auth.Usuario.Dni, body.DniEnmascarado);
        Assert.Equal("ROJO", body.SemaforoGeneral);

        var db = factory.GetDbContext();
        Assert.Contains(db.Verificaciones, v => v.Metodo == MetodoVerificacion.QR);
    }

    [Fact]
    public async Task PorDni_DevuelveMismoDtoYAudita()
    {
        using var factory = new ApiFactory();
        factory.SeedTipo("Examen Médico", obligatorio: true);
        var workerWithAuth = await factory.CreateWorkerWithAuthAsync();
        using var worker = workerWithAuth.Client;
        var auth = workerWithAuth.Auth;
        using var anon = factory.CreateClient();

        var body = await anon.GetFromJsonAsync<VerificacionResponse>($"/api/verificacion/dni/{auth.Usuario.Dni}");

        Assert.NotNull(body);
        Assert.Equal("ROJO", body!.SemaforoGeneral);
        Assert.EndsWith(auth.Usuario.Dni[^3..], body.DniEnmascarado);
        var db = factory.GetDbContext();
        Assert.Contains(db.Verificaciones, v => v.Metodo == MetodoVerificacion.DNI);
    }

    [Fact]
    public async Task QrInexistente_Devuelve404_SinAuditar()
    {
        using var factory = new ApiFactory();
        using var anon = factory.CreateClient();

        Assert.Equal(HttpStatusCode.NotFound,
            (await anon.GetAsync($"/api/verificacion/qr/{Guid.NewGuid()}")).StatusCode);
        Assert.False(factory.GetDbContext().Verificaciones.Any());
    }

    [Fact]
    public async Task RateLimit_31Request_Devuelve429()
    {
        using var factory = new ApiFactory();
        var workerWithAuth = await factory.CreateWorkerWithAuthAsync();
        using var worker = workerWithAuth.Client;
        var auth = workerWithAuth.Auth;
        using var anon = factory.CreateClient();

        HttpStatusCode last = HttpStatusCode.OK;
        for (var i = 0; i < 31; i++)
            last = (await anon.GetAsync($"/api/verificacion/qr/{auth.Usuario.QrToken}")).StatusCode;

        Assert.Equal(HttpStatusCode.TooManyRequests, last);
    }

    [Theory]
    [InlineData("%2012345678%20")]
    [InlineData("12.345.678")]
    [InlineData("12%20345%20678")]
    [InlineData("abc")]
    public async Task DniConFormatoInvalido_Devuelve400_SinAuditar(string dni)
    {
        using var factory = new ApiFactory();
        using var anon = factory.CreateClient();

        var response = await anon.GetAsync($"/api/verificacion/dni/{dni}");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.False(factory.GetDbContext().Verificaciones.Any());
    }

    [Fact]
    public async Task DniValidoInexistente_Devuelve404_SinAuditar()
    {
        using var factory = new ApiFactory();
        using var anon = factory.CreateClient();

        Assert.Equal(HttpStatusCode.NotFound,
            (await anon.GetAsync("/api/verificacion/dni/00000000")).StatusCode);
        Assert.False(factory.GetDbContext().Verificaciones.Any());
    }
}
