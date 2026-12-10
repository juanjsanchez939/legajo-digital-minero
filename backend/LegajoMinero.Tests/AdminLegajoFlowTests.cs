using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Enums;

namespace LegajoMinero.Tests;

public class AdminLegajoFlowTests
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
    public async Task Admin_AbreLegajoYRegistraAuditoria()
    {
        using var factory = new ApiFactory();
        var (workerClient, workerAuth) = await factory.CreateWorkerWithAuthAsync();
        using (workerClient)
        {
            using var admin = await factory.CreateAdminClientAsync();

            var response = await admin.GetAsync(
                $"/api/admin/trabajadores/{workerAuth.Usuario.IdUsuario}");
            response.EnsureSuccessStatusCode();
            var legajo = await response.Content.ReadFromJsonAsync<LegajoDetalleResponse>();

            Assert.NotNull(legajo);
            Assert.Equal(workerAuth.Usuario.Dni, legajo.Dni);

            using var db = factory.GetDbContext();
            var auditoria = db.Verificaciones.Single(v => v.Metodo == MetodoVerificacion.PANEL_RRHH);
            Assert.Null(auditoria.IdDocumento);
            Assert.NotNull(auditoria.VerificadorUsuarioId);
        }
    }

    [Fact]
    public async Task Admin_DescargaDocumentoAjenoYRegistraAuditoria()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        var (workerClient, workerAuth) = await factory.CreateWorkerWithAuthAsync();
        using (workerClient)
        {
            var carga = await workerClient.PostAsync(
                "/api/documentos/cargar",
                Form(tipo.IdTipoDocumento, "2027-01-01", "%PDF-1.7"u8.ToArray(), "medico.pdf", "application/pdf"));
            carga.EnsureSuccessStatusCode();
            var documento = await carga.Content.ReadFromJsonAsync<DocumentoResponse>();

            using var admin = await factory.CreateAdminClientAsync();
            var descarga = await admin.GetAsync($"/api/documentos/{documento!.IdDocumento}/archivo");

            Assert.Equal(HttpStatusCode.OK, descarga.StatusCode);
            using var db = factory.GetDbContext();
            var auditoria = db.Verificaciones.Single(v =>
                v.Metodo == MetodoVerificacion.PANEL_RRHH
                && v.IdDocumento == documento.IdDocumento);
            Assert.Equal(workerAuth.Usuario.IdUsuario, auditoria.IdUsuario);
            Assert.NotNull(auditoria.VerificadorUsuarioId);
        }
    }

    [Fact]
    public async Task Admin_VeDocumentosDeTiposDesactivados()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        var worker = factory.SeedWorker("92929292");
        factory.SeedDocumento(
            worker.IdUsuario,
            tipo.IdTipoDocumento,
            DateOnly.FromDateTime(DateTime.UtcNow.AddDays(30)));

        using var admin = await factory.CreateAdminClientAsync();
        var desactivar = await admin.PatchAsJsonAsync(
            $"/api/admin/tipos-documento/{tipo.IdTipoDocumento}/activo",
            new { activo = false });
        Assert.Equal(HttpStatusCode.NoContent, desactivar.StatusCode);

        var legajo = await admin.GetFromJsonAsync<LegajoDetalleResponse>(
            $"/api/admin/trabajadores/{worker.IdUsuario}");

        Assert.NotNull(legajo);
        Assert.Single(legajo.Documentos);
        Assert.Equal("Examen Médico", legajo.Documentos[0].TipoNombre);
    }

    [Fact]
    public async Task Trabajador_NoPuedeVerLegajoAjeno()
    {
        using var factory = new ApiFactory();
        var otro = factory.SeedWorker("77777777");
        using var client = await factory.CreateWorkerClientAsync();

        var response = await client.GetAsync($"/api/admin/trabajadores/{otro.IdUsuario}");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Admin_LegajoInexistente_Devuelve404()
    {
        using var factory = new ApiFactory();
        using var admin = await factory.CreateAdminClientAsync();

        var response = await admin.GetAsync("/api/admin/trabajadores/999999");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Trabajador_DescargaPropiaNoRegistraAuditoriaRrhh()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        using var client = await factory.CreateWorkerClientAsync();

        var carga = await client.PostAsync(
            "/api/documentos/cargar",
            Form(tipo.IdTipoDocumento, "2027-01-01", "%PDF-1.7"u8.ToArray(), "medico.pdf", "application/pdf"));
        carga.EnsureSuccessStatusCode();
        var documento = await carga.Content.ReadFromJsonAsync<DocumentoResponse>();

        var descarga = await client.GetAsync($"/api/documentos/{documento!.IdDocumento}/archivo");
        Assert.Equal(HttpStatusCode.OK, descarga.StatusCode);

        using var db = factory.GetDbContext();
        Assert.DoesNotContain(
            db.Verificaciones,
            v => v.Metodo == MetodoVerificacion.PANEL_RRHH);
    }
}
