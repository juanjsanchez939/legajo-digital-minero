using System.Globalization;
using LegajoMinero.Api.Application.Options;
using LegajoMinero.Api.Domain.Entities;
using Microsoft.Extensions.Options;

namespace LegajoMinero.Api.Application.Services;

public sealed class BackupWebhookService
{
    private readonly BackupOptions _options;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<BackupWebhookService> _logger;

    public BackupWebhookService(
        IOptions<BackupOptions> options,
        IHttpClientFactory httpClientFactory,
        ILogger<BackupWebhookService> logger)
    {
        _options = options.Value;
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    public async Task EnviarAsync(
        Backup backup,
        string rutaAbsoluta,
        CancellationToken cancellationToken = default)
    {
        var url = _options.ExternalBackupWebhookUrl;
        if (string.IsNullOrWhiteSpace(url))
        {
            return;
        }

        try
        {
            using var client = _httpClientFactory.CreateClient("backup");
            client.Timeout = TimeSpan.FromSeconds(30);

            using var form = new MultipartFormDataContent();
            await using var stream = File.OpenRead(rutaAbsoluta);
            form.Add(new StreamContent(stream), "archivo", Path.GetFileName(rutaAbsoluta));
            form.Add(new StringContent(backup.UbicacionUrl), "nombre");
            form.Add(new StringContent(
                backup.TamanoMb.ToString(CultureInfo.InvariantCulture)), "tamanoMb");
            form.Add(new StringContent(backup.FechaBackup.ToString("O")), "fecha");

            using var response = await client.PostAsync(url, form, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning(
                    "El webhook de backups respondió {StatusCode}.",
                    (int)response.StatusCode);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "No se pudo enviar el backup al webhook externo.");
        }
    }
}
