using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Interfaces;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using System.Net;

namespace LegajoMinero.Tests;

public sealed class RecordingHttpMessageHandler : HttpMessageHandler
{
    public HttpRequestMessage? LastRequest { get; private set; }
    public string? LastContent { get; private set; }

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken)
    {
        LastRequest = request;
        if (request.Content is not null)
        {
            LastContent = await request.Content.ReadAsStringAsync(cancellationToken);
        }

        return new HttpResponseMessage(HttpStatusCode.OK);
    }
}

public sealed class TestEmailService : IEmailService
{
    public string? LastEmail { get; private set; }
    public string? LastLink { get; private set; }

    public List<(string Email, string Asunto, string Mensaje)> Alertas { get; } = [];

    public Task SendPasswordResetAsync(
        string email,
        string link,
        CancellationToken cancellationToken = default)
    {
        LastEmail = email;
        LastLink = link;
        return Task.CompletedTask;
    }

    public Task SendAlertaAsync(
        string email,
        string asunto,
        string mensaje,
        CancellationToken cancellationToken = default)
    {
        Alertas.Add((email, asunto, mensaje));
        return Task.CompletedTask;
    }
}

public class ApiFactory : WebApplicationFactory<Program>
{
    private readonly string _databaseName = $"legajo_tests_{Guid.NewGuid():N}";

    private readonly string _storagePath =
        Path.Combine(Path.GetTempPath(), "legajo-tests-storage", Guid.NewGuid().ToString("N"));

    public string StoragePath => _storagePath;

    private readonly string _backupsPath =
        Path.Combine(Path.GetTempPath(), "legajo-tests-backups", Guid.NewGuid().ToString("N"));

    public string BackupsPath => _backupsPath;

    public AuthResponse? LastWorkerAuth { get; internal set; }

    public TestEmailService EmailService { get; } = new();

    public RecordingHttpMessageHandler BackupWebhookHandler { get; } = new();

    public string? ExternalBackupWebhookUrl { get; set; }

    private string ConnectionString =>
        $"Host=localhost;Port=5433;Database={_databaseName};Username=postgres;Password=postgres";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        // Los tests usan una base PostgreSQL real y aislada por factory.
        builder.UseSetting("Database:AutoMigrate", "false");
        builder.UseSetting("ConnectionStrings:DefaultConnection", ConnectionString);
        builder.UseSetting("Jwt:Key", "test-key-legajo-minero-32-caracteres-minimo-123456");
        builder.UseSetting("Jwt:Issuer", "LegajoMinero.Tests");
        builder.UseSetting("Jwt:Audience", "LegajoMinero.Tests");
        builder.UseSetting(
            "Security:EncryptionKey",
            "kwcgSWJPzLsBJYTQWFFb2deh+sQ0BMHxc3gzNBRZM2Q=");
        builder.UseSetting("Storage:DocumentsPath", _storagePath);
        builder.UseSetting("Storage:BackupsPath", _backupsPath);
        builder.UseSetting("Backup:PgDumpPath", "pg_dump-inexistente");
        if (ExternalBackupWebhookUrl is not null)
        {
            builder.UseSetting("Backup:ExternalBackupWebhookUrl", ExternalBackupWebhookUrl);
        }

        builder.UseSetting("Alertas:BackgroundEnabled", "false");

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<IEmailService>();
            services.AddSingleton<IEmailService>(EmailService);
            services.AddHttpClient("backup")
                .ConfigurePrimaryHttpMessageHandler(() => BackupWebhookHandler);
        });
    }

    protected override IHost CreateHost(IHostBuilder builder)
    {
        var host = base.CreateHost(builder);

        using var scope = host.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.Database.EnsureCreated();

        return host;
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            try
            {
                using var scope = Services.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                db.Database.EnsureDeleted();
            }
            catch
            {
                // Si la base ya no existe, no hay nada que limpiar.
            }

            try
            {
                if (Directory.Exists(_storagePath))
                {
                    Directory.Delete(_storagePath, recursive: true);
                }

                if (Directory.Exists(_backupsPath))
                {
                    Directory.Delete(_backupsPath, recursive: true);
                }
            }
            catch
            {
                // Limpieza best-effort de archivos de test.
            }
        }

        base.Dispose(disposing);
    }
}
