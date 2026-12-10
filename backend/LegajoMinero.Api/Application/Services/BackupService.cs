using System.Globalization;
using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Options;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Infrastructure.BackupTools;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace LegajoMinero.Api.Application.Services;

public sealed class BackupService
{
    private readonly AppDbContext _db;
    private readonly PostgresBackupExecutor _executor;
    private readonly StorageOptions _storage;
    private readonly BackupOptions _backup;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<BackupService> _logger;

    public BackupService(
        AppDbContext db,
        PostgresBackupExecutor executor,
        IOptions<StorageOptions> storage,
        IOptions<BackupOptions> backup,
        IHttpClientFactory httpClientFactory,
        ILogger<BackupService> logger)
    {
        _db = db;
        _executor = executor;
        _storage = storage.Value;
        _backup = backup.Value;
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    public async Task<AdminResult<BackupResponse>> EjecutarAsync(
        CancellationToken cancellationToken = default)
    {
        var directorio = ObtenerDirectorio();
        var nombreBase = $"legajo_minero_{DateTime.UtcNow:yyyyMMdd_HHmmss}";

        var ejecucion = await _executor.EjecutarAsync(
            directorio,
            nombreBase,
            cancellationToken);

        var backup = new Backup
        {
            FechaBackup = DateTime.UtcNow,
            TamanoMb = Math.Round(
                (decimal)ejecucion.TamanoBytes / (1024m * 1024m),
                2),
            UbicacionUrl = ejecucion.NombreArchivo ?? $"{nombreBase}.json",
            TipoBackup = ejecucion.Tipo,
            Exitoso = ejecucion.Exitoso
        };

        _db.Backups.Add(backup);
        await _db.SaveChangesAsync(cancellationToken);

        if (!ejecucion.Exitoso)
        {
            _logger.LogError("Falló el backup: {Error}", ejecucion.Error);
            return AdminResult<BackupResponse>.Fail(
                500,
                ejecucion.Error ?? "No se pudo generar el backup.",
                "Backup fallido");
        }

        if (!string.IsNullOrWhiteSpace(ejecucion.RutaAbsoluta))
        {
            await EnviarWebhookAsync(backup, ejecucion.RutaAbsoluta, cancellationToken);
        }

        return AdminResult<BackupResponse>.Ok(Map(backup));
    }

    public async Task<IReadOnlyList<BackupResponse>> ListarAsync(
        CancellationToken cancellationToken = default)
    {
        var backups = await _db.Backups
            .AsNoTracking()
            .OrderByDescending(b => b.FechaBackup)
            .ToListAsync(cancellationToken);

        return backups.Select(Map).ToList();
    }

    public async Task<AdminResult<ArchivoDescarga>> DescargarAsync(
        int idBackup,
        CancellationToken cancellationToken = default)
    {
        var backup = await _db.Backups.FirstOrDefaultAsync(
            b => b.IdBackup == idBackup,
            cancellationToken);

        if (backup is null)
        {
            return AdminResult<ArchivoDescarga>.Fail(
                404,
                "El backup no existe.",
                "Backup no encontrado");
        }

        var nombre = Path.GetFileName(backup.UbicacionUrl);
        if (!string.Equals(nombre, backup.UbicacionUrl, StringComparison.Ordinal))
        {
            return AdminResult<ArchivoDescarga>.Fail(
                400,
                "La ubicación del backup no es válida.",
                "Backup inválido");
        }

        var directorio = Path.GetFullPath(ObtenerDirectorio());
        var raiz = directorio + Path.DirectorySeparatorChar;
        var ruta = Path.GetFullPath(Path.Combine(directorio, nombre));
        if (!ruta.StartsWith(raiz, StringComparison.OrdinalIgnoreCase))
        {
            return AdminResult<ArchivoDescarga>.Fail(
                400,
                "La ubicación del backup no es válida.",
                "Backup inválido");
        }

        if (!File.Exists(ruta))
        {
            return AdminResult<ArchivoDescarga>.Fail(
                404,
                "El archivo del backup no está disponible.",
                "Archivo no encontrado");
        }

        var stream = new FileStream(
            ruta,
            FileMode.Open,
            FileAccess.Read,
            FileShare.Read,
            4096,
            useAsync: true);

        return AdminResult<ArchivoDescarga>.Ok(new ArchivoDescarga(
            stream,
            "application/octet-stream",
            nombre));
    }

    public async Task<OperationResult> VerificarRestoreAsync(
        int idBackup,
        CancellationToken cancellationToken = default)
    {
        var backup = await _db.Backups.FirstOrDefaultAsync(
            b => b.IdBackup == idBackup,
            cancellationToken);

        if (backup is null)
        {
            return new OperationResult(
                404,
                "Backup no encontrado",
                "El backup no existe.");
        }

        var nombre = Path.GetFileName(backup.UbicacionUrl);
        if (!string.Equals(nombre, backup.UbicacionUrl, StringComparison.Ordinal))
        {
            return new OperationResult(
                400,
                "Backup inválido",
                "La ubicación del backup no es válida.");
        }

        var directorio = Path.GetFullPath(ObtenerDirectorio());
        var raiz = directorio + Path.DirectorySeparatorChar;
        var ruta = Path.GetFullPath(Path.Combine(directorio, nombre));
        if (!ruta.StartsWith(raiz, StringComparison.OrdinalIgnoreCase))
        {
            return new OperationResult(
                400,
                "Backup inválido",
                "La ubicación del backup no es válida.");
        }

        var validacion = await PostgresBackupExecutor.ValidarAsync(ruta);

        return validacion.Ok
            ? new OperationResult(200)
            : new OperationResult(400, "Backup inválido", validacion.Error);
    }

    public IReadOnlyList<string> ListarArchivosHistoricos()
    {
        var directorio = Path.Combine(ObtenerDirectorio(), "archivo_historico");
        if (!Directory.Exists(directorio))
        {
            return [];
        }

        return Directory.GetFiles(directorio, "*.zip")
            .Select(Path.GetFileName)
            .OfType<string>()
            .OrderDescending()
            .ToList();
    }

    public AdminResult<ArchivoDescarga> DescargarArchivoHistorico(string nombre)
    {
        var limpio = Path.GetFileName(nombre);
        if (!string.Equals(limpio, nombre, StringComparison.Ordinal)
            || !limpio.EndsWith(".zip", StringComparison.OrdinalIgnoreCase))
        {
            return AdminResult<ArchivoDescarga>.Fail(
                400,
                "El nombre del archivo no es válido.",
                "Archivo inválido");
        }

        var directorio = Path.Combine(ObtenerDirectorio(), "archivo_historico");
        var ruta = Path.GetFullPath(Path.Combine(directorio, limpio));
        var raiz = Path.GetFullPath(directorio) + Path.DirectorySeparatorChar;
        if (!ruta.StartsWith(raiz, StringComparison.OrdinalIgnoreCase)
            || !File.Exists(ruta))
        {
            return AdminResult<ArchivoDescarga>.Fail(
                404,
                "El archivo histórico no está disponible.",
                "Archivo no encontrado");
        }

        var stream = new FileStream(
            ruta,
            FileMode.Open,
            FileAccess.Read,
            FileShare.Read,
            4096,
            useAsync: true);

        return AdminResult<ArchivoDescarga>.Ok(new ArchivoDescarga(
            stream,
            "application/zip",
            limpio));
    }

    private async Task EnviarWebhookAsync(
        Backup backup,
        string rutaAbsoluta,
        CancellationToken cancellationToken)
    {
        var url = _backup.ExternalBackupWebhookUrl;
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

    private string ObtenerDirectorio()
    {
        var configurado = _storage.BackupsPath;
        var directorio = Path.GetFullPath(configurado);
        Directory.CreateDirectory(directorio);
        return directorio;
    }

    private static BackupResponse Map(Backup backup) =>
        new(
            backup.IdBackup,
            backup.FechaBackup,
            backup.TamanoMb,
            backup.TipoBackup.ToString(),
            backup.Exitoso,
            Path.GetFileName(backup.UbicacionUrl));
}
