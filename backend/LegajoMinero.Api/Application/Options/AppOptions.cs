namespace LegajoMinero.Api.Application.Options;

public sealed class StorageOptions
{
    public string DocumentsPath { get; set; } = "./storage/documentos";
    public string BackupsPath { get; set; } = "./storage/backups";
}

public sealed class EmailOptions
{
    public string Provider { get; set; } = "Log";
    public string SmtpHost { get; set; } = string.Empty;
    public int SmtpPort { get; set; } = 587;
    public string SmtpUser { get; set; } = string.Empty;
    public string SmtpPassword { get; set; } = string.Empty;
    public string From { get; set; } = string.Empty;
    public bool EnableSsl { get; set; } = true;
}

public sealed class BackupOptions
{
    public string PgDumpPath { get; set; } = string.Empty;
    public string ExternalBackupWebhookUrl { get; set; } = string.Empty;
}

public sealed class AlertOptions
{
    public bool BackgroundEnabled { get; set; } = true;
    public int IntervaloHoras { get; set; } = 24;
}
