using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;

namespace LegajoMinero.Tests;

public class DocumentoArchivoFlowTests
{
    private static async Task<DocumentoResponse> CargarAsync(HttpClient client, int idTipo)
    {
        var form = new MultipartFormDataContent();
        form.Add(new StringContent(idTipo.ToString()), "idTipoDocumento");
        form.Add(new StringContent("false"), "tieneVencimiento");
        var file = new ByteArrayContent("%PDF-1.7 contenido"u8.ToArray());
        file.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        form.Add(file, "archivo", "doc.pdf");
        var response = await client.PostAsync("/api/documentos/cargar", form);
        return (await response.Content.ReadFromJsonAsync<DocumentoResponse>())!;
    }

    [Fact]
    public async Task Dueno_DescargaElArchivo()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Certificado de Altura", obligatorio: false);
        using var client = await factory.CreateWorkerClientAsync();
        var doc = await CargarAsync(client, tipo.IdTipoDocumento);

        var response = await client.GetAsync($"/api/documentos/{doc.IdDocumento}/archivo");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("application/pdf", response.Content.Headers.ContentType!.MediaType);
        var bytes = await response.Content.ReadAsByteArrayAsync();
        Assert.StartsWith("%PDF", System.Text.Encoding.ASCII.GetString(bytes));
    }

    [Fact]
    public async Task OtroTrabajador_NoPuedeDescargar()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Certificado de Altura", obligatorio: false);
        using var dueno = await factory.CreateWorkerClientAsync();
        var doc = await CargarAsync(dueno, tipo.IdTipoDocumento);
        using var otro = await factory.CreateWorkerClientAsync();

        Assert.Equal(HttpStatusCode.Forbidden, (await otro.GetAsync($"/api/documentos/{doc.IdDocumento}/archivo")).StatusCode);
    }

    [Fact]
    public async Task Admin_PuedeDescargarCualquiera()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Certificado de Altura", obligatorio: false);
        using var dueno = await factory.CreateWorkerClientAsync();
        var doc = await CargarAsync(dueno, tipo.IdTipoDocumento);
        using var admin = await factory.CreateAdminClientAsync();

        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync($"/api/documentos/{doc.IdDocumento}/archivo")).StatusCode);
    }
}
