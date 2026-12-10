using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;

namespace LegajoMinero.Tests;

public class AdminTiposDocumentoFlowTests
{
    private static MultipartFormDataContent Form(int idTipo, byte[] bytes, string nombre = "delegado.pdf")
    {
        var form = new MultipartFormDataContent();
        form.Add(new StringContent(idTipo.ToString()), "idTipoDocumento");
        form.Add(new StringContent("true"), "tieneVencimiento");
        form.Add(new StringContent("2027-01-01"), "fechaVencimiento");
        var file = new ByteArrayContent(bytes);
        file.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        form.Add(file, "archivo", nombre);
        return form;
    }

    [Fact]
    public async Task Admin_ActualizaDocumentoDelegadoExistente()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        var (workerClient, workerAuth) = await factory.CreateWorkerWithAuthAsync();
        using (workerClient)
        {
            var carga = await workerClient.PostAsync(
                "/api/documentos/cargar",
                Form(tipo.IdTipoDocumento, "%PDF-1.7"u8.ToArray(), "primero.pdf"));
            carga.EnsureSuccessStatusCode();
            var original = await carga.Content.ReadFromJsonAsync<DocumentoResponse>();

            using var admin = await factory.CreateAdminClientAsync();
            var response = await admin.PostAsync(
                $"/api/admin/trabajadores/{workerAuth.Usuario.IdUsuario}/documentos",
                Form(tipo.IdTipoDocumento, "%PDF-1.7"u8.ToArray(), "segundo.pdf"));

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var actualizado = await response.Content.ReadFromJsonAsync<DocumentoResponse>();
            Assert.Equal(original!.IdDocumento, actualizado!.IdDocumento);
            Assert.Equal("VALIDADO", actualizado.EstadoRevision);

            using var db = factory.GetDbContext();
            var documentos = db.Documentos
                .Where(d => d.IdUsuario == workerAuth.Usuario.IdUsuario
                    && d.IdTipoDocumento == tipo.IdTipoDocumento)
                .ToList();
            Assert.Single(documentos);
            Assert.Equal("segundo.pdf", documentos[0].NombreArchivo);
        }
    }

    [Fact]
    public async Task Admin_CargaDocumentoEnLegajoAjenYNaceValidado()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        var worker = factory.SeedWorker("70707070");
        using var admin = await factory.CreateAdminClientAsync();
        int idAdmin;
        using (var db = factory.GetDbContext())
        {
            idAdmin = db.Usuarios.Single(u => u.Email == TestHelpers.AdminEmail).IdUsuario;
        }

        var response = await admin.PostAsync(
            $"/api/admin/trabajadores/{worker.IdUsuario}/documentos",
            Form(tipo.IdTipoDocumento, "%PDF-1.7"u8.ToArray()));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var documento = await response.Content.ReadFromJsonAsync<DocumentoResponse>();
        Assert.Equal("VALIDADO", documento!.EstadoRevision);

        using var db2 = factory.GetDbContext();
        Assert.Equal(
            idAdmin,
            db2.Documentos.Single(d => d.IdDocumento == documento.IdDocumento).SubidoPorId);
    }

    [Fact]
    public async Task Trabajador_NoPuedeCargarEnLegajoAjeno()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        var otro = factory.SeedWorker("80808080");
        using var client = await factory.CreateWorkerClientAsync();

        var response = await client.PostAsync(
            $"/api/admin/trabajadores/{otro.IdUsuario}/documentos",
            Form(tipo.IdTipoDocumento, "%PDF-1.7"u8.ToArray()));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Admin_CreaActualizaYDesactivaTipoDocumento()
    {
        using var factory = new ApiFactory();
        using var admin = await factory.CreateAdminClientAsync();

        var crear = await admin.PostAsJsonAsync("/api/admin/tipos-documento", new
        {
            nombre = "Curso Nuevo",
            descripcion = "Curso de prueba",
            obligatorio = false,
            diasAviso = 10
        });

        Assert.Equal(HttpStatusCode.Created, crear.StatusCode);
        var creado = await crear.Content.ReadFromJsonAsync<TipoDocumentoResponse>();
        Assert.NotNull(creado);

        var actualizar = await admin.PutAsJsonAsync(
            $"/api/admin/tipos-documento/{creado!.IdTipoDocumento}",
            new
            {
                nombre = "Curso Actualizado",
                descripcion = "Curso actualizado",
                obligatorio = true,
                diasAviso = 7
            });

        Assert.Equal(HttpStatusCode.OK, actualizar.StatusCode);
        var actualizado = await actualizar.Content.ReadFromJsonAsync<TipoDocumentoResponse>();
        Assert.Equal("Curso Actualizado", actualizado!.Nombre);
        Assert.True(actualizado.Obligatorio);

        var desactivar = await admin.PatchAsJsonAsync(
            $"/api/admin/tipos-documento/{creado.IdTipoDocumento}/activo",
            new { activo = false });

        Assert.Equal(HttpStatusCode.NoContent, desactivar.StatusCode);
        var catalogo = await admin.GetFromJsonAsync<List<TipoDocumentoResponse>>("/api/tipos-documento");
        Assert.DoesNotContain(catalogo!, t => t.IdTipoDocumento == creado.IdTipoDocumento);
    }

    [Fact]
    public async Task Admin_ActualizaTipoInexistente_404()
    {
        using var factory = new ApiFactory();
        using var admin = await factory.CreateAdminClientAsync();

        var response = await admin.PutAsJsonAsync("/api/admin/tipos-documento/999999", new
        {
            nombre = "No existe",
            obligatorio = false,
            diasAviso = 5
        });

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
