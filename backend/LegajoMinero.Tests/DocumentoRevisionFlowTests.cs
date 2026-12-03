using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Enums;

namespace LegajoMinero.Tests;

public class DocumentoRevisionFlowTests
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

    private static async Task MarcarObservadoAsync(ApiFactory factory, int idDocumento)
    {
        var db = factory.GetDbContext();
        var doc = db.Documentos.Single(d => d.IdDocumento == idDocumento);
        doc.EstadoRevision = EstadoRevision.OBSERVADO;
        doc.ObservacionRrhh = "Falta firma del profesional";
        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task PutSoloFecha_PreservaObservadoYObservacion()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();
        var doc = await CargarAsync(client, tipo.IdTipoDocumento, "2027-01-01");
        await MarcarObservadoAsync(factory, doc.IdDocumento);

        var form = new MultipartFormDataContent();
        form.Add(new StringContent("true"), "tieneVencimiento");
        form.Add(new StringContent("2027-06-01"), "fechaVencimiento");
        var response = await client.PutAsync($"/api/documentos/{doc.IdDocumento}", form);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var actualizado = await response.Content.ReadFromJsonAsync<DocumentoResponse>();
        Assert.Equal("OBSERVADO", actualizado!.EstadoRevision);
        Assert.Equal("Falta firma del profesional", actualizado.ObservacionRrhh);
    }

    [Fact]
    public async Task PutSoloDescripcion_PreservaObservado()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();
        var doc = await CargarAsync(client, tipo.IdTipoDocumento, "2027-01-01");
        await MarcarObservadoAsync(factory, doc.IdDocumento);

        var form = new MultipartFormDataContent();
        form.Add(new StringContent("Descripción actualizada"), "descripcion");
        var response = await client.PutAsync($"/api/documentos/{doc.IdDocumento}", form);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var actualizado = await response.Content.ReadFromJsonAsync<DocumentoResponse>();
        Assert.Equal("OBSERVADO", actualizado!.EstadoRevision);
    }

    [Fact]
    public async Task PutConArchivoNuevo_ReiniciaARevisionPendiente()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();
        var doc = await CargarAsync(client, tipo.IdTipoDocumento, "2027-01-01");
        await MarcarObservadoAsync(factory, doc.IdDocumento);

        var form = new MultipartFormDataContent();
        form.Add(new StringContent("true"), "tieneVencimiento");
        form.Add(new StringContent("2027-06-01"), "fechaVencimiento");
        var file = new ByteArrayContent("%PDF-1.7 nuevo"u8.ToArray());
        file.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        form.Add(file, "archivo", "nuevo.pdf");
        var response = await client.PutAsync($"/api/documentos/{doc.IdDocumento}", form);

        var actualizado = await response.Content.ReadFromJsonAsync<DocumentoResponse>();
        Assert.Equal("PENDIENTE", actualizado!.EstadoRevision);
        Assert.Null(actualizado.ObservacionRrhh);
    }
}
