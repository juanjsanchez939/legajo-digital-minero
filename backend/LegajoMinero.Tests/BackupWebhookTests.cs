using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;

namespace LegajoMinero.Tests;

public class BackupWebhookTests
{
    [Fact]
    public async Task BackupExitosoDisparaWebhook()
    {
        using var factory = new ApiFactory();
        factory.ExternalBackupWebhookUrl = "https://backup.test/hook";
        using var admin = await factory.CreateAdminClientAsync();

        var response = await admin.PostAsync("/api/admin/backups/ejecutar", null);
        response.EnsureSuccessStatusCode();
        var backup = await response.Content.ReadFromJsonAsync<BackupResponse>();

        Assert.NotNull(factory.BackupWebhookHandler.LastRequest);
        Assert.Contains(
            backup!.NombreArchivo,
            factory.BackupWebhookHandler.LastContent ?? string.Empty);
    }
}
