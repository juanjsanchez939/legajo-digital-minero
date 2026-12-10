using System.Net;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;

namespace LegajoMinero.Tests;

public class BackupFlowTests
{
    [Fact]
    public async Task Admin_EjecutaBackupConFallbackYLoLista()
    {
        using var factory = new ApiFactory();
        using var admin = await factory.CreateAdminClientAsync();

        var response = await admin.PostAsync("/api/admin/backups/ejecutar", null);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var backup = await response.Content.ReadFromJsonAsync<BackupResponse>();
        Assert.NotNull(backup);
        Assert.True(backup!.Exitoso);
        Assert.Equal("SNAPSHOT_JSON", backup.TipoBackup);
        Assert.True(File.Exists(Path.Combine(factory.BackupsPath, backup.NombreArchivo)));

        var lista = await admin.GetFromJsonAsync<List<BackupResponse>>("/api/admin/backups");
        Assert.Contains(lista!, b => b.IdBackup == backup.IdBackup);
    }

    [Fact]
    public async Task Admin_DescargaYVerificaBackup()
    {
        using var factory = new ApiFactory();
        using var admin = await factory.CreateAdminClientAsync();
        var ejecutar = await admin.PostAsync("/api/admin/backups/ejecutar", null);
        ejecutar.EnsureSuccessStatusCode();
        var backup = await ejecutar.Content.ReadFromJsonAsync<BackupResponse>();

        var descarga = await admin.GetAsync($"/api/admin/backups/{backup!.IdBackup}/descargar");
        Assert.Equal(HttpStatusCode.OK, descarga.StatusCode);
        Assert.True((await descarga.Content.ReadAsByteArrayAsync()).Length > 0);

        var verificar = await admin.PostAsync(
            $"/api/admin/backups/{backup.IdBackup}/verificar-restore",
            null);
        Assert.Equal(HttpStatusCode.OK, verificar.StatusCode);
    }

    [Fact]
    public async Task Trabajador_NoPuedeEjecutarBackup_403()
    {
        using var factory = new ApiFactory();
        using var worker = await factory.CreateWorkerClientAsync();

        var response = await worker.PostAsync("/api/admin/backups/ejecutar", null);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task BackupCorrupto_VerificacionDevuelve400()
    {
        using var factory = new ApiFactory();
        using var admin = await factory.CreateAdminClientAsync();
        var ejecutar = await admin.PostAsync("/api/admin/backups/ejecutar", null);
        ejecutar.EnsureSuccessStatusCode();
        var backup = await ejecutar.Content.ReadFromJsonAsync<BackupResponse>();

        var ruta = Path.Combine(factory.BackupsPath, backup!.NombreArchivo);
        await File.WriteAllTextAsync(ruta, "esto no es un backup valido");

        var verificar = await admin.PostAsync(
            $"/api/admin/backups/{backup.IdBackup}/verificar-restore",
            null);

        Assert.Equal(HttpStatusCode.BadRequest, verificar.StatusCode);
    }

    [Fact]
    public async Task BackupConRutaManipulada_NoSaleDeBackupsPath()
    {
        using var factory = new ApiFactory();
        using var admin = await factory.CreateAdminClientAsync();

        int idBackup;
        using (var db = factory.GetDbContext())
        {
            var backup = new LegajoMinero.Api.Domain.Entities.Backup
            {
                FechaBackup = DateTime.UtcNow,
                TamanoMb = 1,
                UbicacionUrl = "..\\evil.sql",
                TipoBackup = LegajoMinero.Api.Domain.Enums.TipoBackup.COMPLETO,
                Exitoso = true
            };
            db.Backups.Add(backup);
            db.SaveChanges();
            idBackup = backup.IdBackup;
        }

        var descarga = await admin.GetAsync($"/api/admin/backups/{idBackup}/descargar");
        var verificar = await admin.PostAsync(
            $"/api/admin/backups/{idBackup}/verificar-restore",
            null);

        Assert.Equal(HttpStatusCode.BadRequest, descarga.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, verificar.StatusCode);
    }

    [Fact]
    public async Task BackupInexistente_404()
    {
        using var factory = new ApiFactory();
        using var admin = await factory.CreateAdminClientAsync();

        var descarga = await admin.GetAsync("/api/admin/backups/999999/descargar");
        var verificar = await admin.PostAsync("/api/admin/backups/999999/verificar-restore", null);

        Assert.Equal(HttpStatusCode.NotFound, descarga.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, verificar.StatusCode);
    }
}
