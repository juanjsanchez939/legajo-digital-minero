using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;

namespace LegajoMinero.Tests;

public class DocumentoGestionFlowTests
{
    private static async Task<DocumentoResponse> CargarAsync(HttpClient client, int idTipo, string fecha)
    {
        var form = new MultipartFormDataContent();
        form.Add(new StringContent(idTipo.ToString()), "idTipoDocumento");
        form.Add(new StringContent("true"), "tieneVencimiento");
        form.Add(new StringContent(fecha), "fechaVencimiento");
        var file = new ByteArrayContent("%PDF-1.7"u8.ToArray());
        file.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        form.Add(file, "archivo", "doc.pdf");
        var response = await client.PostAsync("/api/documentos/cargar", form);
        return (await response.Content.ReadFromJsonAsync<DocumentoResponse>())!;
    }

    [Fact]
    public async Task Reemplazo_BorraArchivoViejoYMantieneFila()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();
        var original = await CargarAsync(client, tipo.IdTipoDocumento, "2027-01-01");
        var archivoViejo = Directory.GetFiles(factory.StoragePath).Single();

        var form = new MultipartFormDataContent();
        form.Add(new StringContent("true"), "tieneVencimiento");
        form.Add(new StringContent("2027-06-01"), "fechaVencimiento");
        var file = new ByteArrayContent("%PDF-1.7 nuevo"u8.ToArray());
        file.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        form.Add(file, "archivo", "nuevo.pdf");
        var response = await client.PutAsync($"/api/documentos/{original.IdDocumento}", form);

        var actualizado = await response.Content.ReadFromJsonAsync<DocumentoResponse>();
        Assert.Equal(original.IdDocumento, actualizado!.IdDocumento);
        Assert.Equal("PENDIENTE", actualizado.EstadoRevision);
        Assert.False(File.Exists(archivoViejo));
        Assert.Single(Directory.GetFiles(factory.StoragePath));
    }

    [Fact]
    public async Task EliminarObligatorio_Devuelve403()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();
        var doc = await CargarAsync(client, tipo.IdTipoDocumento, "2027-01-01");

        Assert.Equal(HttpStatusCode.Forbidden, (await client.DeleteAsync($"/api/documentos/{doc.IdDocumento}")).StatusCode);
    }

    [Fact]
    public async Task EliminarOpcional_BorraFilaYArchivo()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Certificado de Altura", obligatorio: false);
        using var client = await factory.CreateWorkerClientAsync();
        var doc = await CargarAsync(client, tipo.IdTipoDocumento, "2027-01-01");

        var response = await client.DeleteAsync($"/api/documentos/{doc.IdDocumento}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(Directory.GetFiles(factory.StoragePath));
    }

    [Fact]
    public async Task EliminarAjeno_Devuelve404()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Certificado de Altura", obligatorio: false);
        using var dueno = await factory.CreateWorkerClientAsync();
        var doc = await CargarAsync(dueno, tipo.IdTipoDocumento, "2027-01-01");
        using var otro = await factory.CreateWorkerClientAsync();

        Assert.Equal(HttpStatusCode.NotFound, (await otro.DeleteAsync($"/api/documentos/{doc.IdDocumento}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await dueno.DeleteAsync($"/api/documentos/{doc.IdDocumento}")).StatusCode);
    }
}
