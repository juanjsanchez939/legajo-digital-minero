using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;

namespace LegajoMinero.Tests;

public class DocumentoCargaFlowTests
{
    private static MultipartFormDataContent Form(int idTipo, string fecha, byte[] bytes, string nombre, string mime)
    {
        var form = new MultipartFormDataContent();
        form.Add(new StringContent(idTipo.ToString()), "idTipoDocumento");
        form.Add(new StringContent("true"), "tieneVencimiento");
        form.Add(new StringContent(fecha), "fechaVencimiento");
        var file = new ByteArrayContent(bytes);
        file.Headers.ContentType = new MediaTypeHeaderValue(mime);
        form.Add(file, "archivo", nombre);
        return form;
    }

    [Fact]
    public async Task CargaValida_Devuelve201YPendiente()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();

        var response = await client.PostAsync("/api/documentos/cargar",
            Form(tipo.IdTipoDocumento, "2027-01-01", "%PDF-1.7"u8.ToArray(), "medico.pdf", "application/pdf"));

        var body = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == HttpStatusCode.Created, body);
        var doc = await response.Content.ReadFromJsonAsync<DocumentoResponse>();
        Assert.Equal("PENDIENTE", doc!.EstadoRevision);
        Assert.Equal(tipo.IdTipoDocumento, doc.IdTipoDocumento);
        Assert.Single(Directory.GetFiles(factory.StoragePath));
    }

    [Fact]
    public async Task FechaPasada_Devuelve400()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();

        var response = await client.PostAsync("/api/documentos/cargar",
            Form(tipo.IdTipoDocumento, "2020-01-01", "%PDF-1.7"u8.ToArray(), "medico.pdf", "application/pdf"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task FirmaInvalida_Devuelve400()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();

        var response = await client.PostAsync("/api/documentos/cargar",
            Form(tipo.IdTipoDocumento, "2027-01-01", [0x4D, 0x5A], "medico.pdf", "application/pdf"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Duplicado_Devuelve409()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();
        await client.PostAsync("/api/documentos/cargar",
            Form(tipo.IdTipoDocumento, "2027-01-01", "%PDF-1.7"u8.ToArray(), "medico.pdf", "application/pdf"));

        var response = await client.PostAsync("/api/documentos/cargar",
            Form(tipo.IdTipoDocumento, "2027-02-01", "%PDF-1.7"u8.ToArray(), "medico2.pdf", "application/pdf"));

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task AdminCarga_QuedaValidado()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateAdminClientAsync();

        var response = await client.PostAsync("/api/documentos/cargar",
            Form(tipo.IdTipoDocumento, "2027-01-01", "%PDF-1.7"u8.ToArray(), "medico.pdf", "application/pdf"));

        var doc = await response.Content.ReadFromJsonAsync<DocumentoResponse>();
        Assert.Equal("VALIDADO", doc!.EstadoRevision);
    }
}
