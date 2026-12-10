using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Interfaces;
using LegajoMinero.Api.Application.Services;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Infrastructure.Data;
using LegajoMinero.Api.Infrastructure.Security;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace LegajoMinero.Tests;

public class AdminDocumentosFlowTests
{
    private sealed class FailOnSecondSaveDbContext : AppDbContext
    {
        private int _saves;

        public FailOnSecondSaveDbContext(
            DbContextOptions<AppDbContext> options,
            AesEncryptionService encryption)
            : base(options, encryption)
        {
        }

        public override async Task<int> SaveChangesAsync(
            CancellationToken cancellationToken = default)
        {
            _saves++;
            if (_saves == 2)
            {
                throw new InvalidOperationException("fallo simulado");
            }

            return await base.SaveChangesAsync(cancellationToken);
        }
    }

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
    public async Task Admin_ValidaDocumentoYGeneraAlertaYEmail()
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
            var revisar = await admin.PatchAsJsonAsync(
                $"/api/admin/documentos/{documento!.IdDocumento}/revisar",
                new { estadoRevision = "VALIDADO" });

            Assert.Equal(HttpStatusCode.OK, revisar.StatusCode);
            var revisado = await revisar.Content.ReadFromJsonAsync<DocumentoResponse>();
            Assert.Equal("VALIDADO", revisado!.EstadoRevision);

            using var db = factory.GetDbContext();
            Assert.Contains(db.Alertas, a =>
                a.IdUsuario == workerAuth.Usuario.IdUsuario
                && a.IdDocumento == documento.IdDocumento
                && a.Origen == OrigenAlerta.MANUAL_RRHH);
            Assert.Single(factory.EmailService.Alertas);
        }
    }

    [Fact]
    public async Task Admin_ObservaDocumentoExigeMotivoYPoneSemaforoRojo()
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
            var sinMotivo = await admin.PatchAsJsonAsync(
                $"/api/admin/documentos/{documento!.IdDocumento}/revisar",
                new { estadoRevision = "OBSERVADO" });
            Assert.Equal(HttpStatusCode.BadRequest, sinMotivo.StatusCode);

            var observado = await admin.PatchAsJsonAsync(
                $"/api/admin/documentos/{documento.IdDocumento}/revisar",
                new { estadoRevision = "OBSERVADO", observacionRrhh = "Falta firma del médico" });
            Assert.Equal(HttpStatusCode.OK, observado.StatusCode);

            var dashboard = await workerClient.GetFromJsonAsync<DashboardResponse>("/api/usuarios/mi-dashboard");
            Assert.Equal("ROJO", dashboard!.Semaforo);

            using var db = factory.GetDbContext();
            var alerta = db.Alertas.Single(a =>
                a.IdUsuario == workerAuth.Usuario.IdUsuario
                && a.IdDocumento == documento.IdDocumento
                && a.Origen == OrigenAlerta.MANUAL_RRHH
                && a.TipoAlerta == TipoAlerta.DASHBOARD);
            Assert.Contains("Falta firma del médico", alerta.Mensaje);
        }
    }

    [Fact]
    public async Task Admin_NotificaManualmente()
    {
        using var factory = new ApiFactory();
        var worker = factory.SeedWorker("50505050");
        using var admin = await factory.CreateAdminClientAsync();

        var response = await admin.PostAsJsonAsync(
            $"/api/admin/trabajadores/{worker.IdUsuario}/notificar",
            new { mensaje = "Acercate a RRHH antes del jueves." });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        using var db = factory.GetDbContext();
        Assert.Contains(db.Alertas, a =>
            a.IdUsuario == worker.IdUsuario
            && a.Origen == OrigenAlerta.MANUAL_RRHH
            && a.TipoAlerta == TipoAlerta.DASHBOARD);
        Assert.Single(factory.EmailService.Alertas);
    }

    [Fact]
    public async Task Notificacion_RespetaOptOutDeEmail()
    {
        using var factory = new ApiFactory();
        var worker = factory.SeedWorker("60606060", recibirAlertasEmail: false);
        using var admin = await factory.CreateAdminClientAsync();

        var response = await admin.PostAsJsonAsync(
            $"/api/admin/trabajadores/{worker.IdUsuario}/notificar",
            new { mensaje = "Aviso sin correo." });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        using var db = factory.GetDbContext();
        Assert.Contains(db.Alertas, a => a.IdUsuario == worker.IdUsuario);
        Assert.Empty(factory.EmailService.Alertas);
    }

    [Fact]
    public async Task Admin_RevisaDocumentoInexistente_404()
    {
        using var factory = new ApiFactory();
        using var admin = await factory.CreateAdminClientAsync();

        var response = await admin.PatchAsJsonAsync(
            "/api/admin/documentos/999999/revisar",
            new { estadoRevision = "VALIDADO" });

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Revision_RevierteDocumentoSiFallaLaNotificacion()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        var worker = factory.SeedWorker("93939393");
        var documento = factory.SeedDocumento(
            worker.IdUsuario,
            tipo.IdTipoDocumento,
            DateOnly.FromDateTime(DateTime.UtcNow.AddDays(30)),
            EstadoRevision.PENDIENTE);

        using var scope = factory.Services.CreateScope();
        var options = scope.ServiceProvider.GetRequiredService<DbContextOptions<AppDbContext>>();
        var encryption = scope.ServiceProvider.GetRequiredService<AesEncryptionService>();
        var storage = scope.ServiceProvider.GetRequiredService<IAlmacenamientoService>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<Usuario>>();

        await using (var db = new FailOnSecondSaveDbContext(options, encryption))
        {
            var auditoria = new AuditoriaService(db);
            var notificacion = new NotificacionService(
                db, factory.EmailService, NullLogger<NotificacionService>.Instance);
            var documentoService = new DocumentoService(
                db, storage, auditoria, NullLogger<DocumentoService>.Instance);
            var admin = new AdminService(db, auditoria, hasher, notificacion, documentoService);

            await Assert.ThrowsAsync<InvalidOperationException>(() =>
                admin.RevisarDocumentoAsync(documento.IdDocumento, new RevisarDocumentoRequest
                {
                    EstadoRevision = "VALIDADO"
                }));
        }

        using var verify = factory.GetDbContext();
        var actual = verify.Documentos.Single(d => d.IdDocumento == documento.IdDocumento);
        Assert.Equal(EstadoRevision.PENDIENTE, actual.EstadoRevision);
        Assert.DoesNotContain(verify.Alertas, a => a.IdDocumento == documento.IdDocumento);
    }
}
