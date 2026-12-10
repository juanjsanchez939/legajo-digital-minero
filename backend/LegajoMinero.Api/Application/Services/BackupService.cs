using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Infrastructure.BackupTools;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LegajoMinero.Api.Application.Services;

public sealed class BackupService
{
    private readonly AppDbContext _db;
    private readonly PostgresBackupExecutor _executor;
    private readonly BackupDirectory _directory;
    private readonly BackupWebhookService _webhook;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<BackupService> _logger;

    public BackupService(
        AppDbContext db,
        PostgresBackupExecutor executor,
        BackupDirectory directory,
        BackupWebhookService webhook,
        TimeProvider timeProvider,
        ILogger<BackupService> logger)
    {
        _db = db;
        _executor = executor;
        _directory = directory;
        _webhook = webhook;
        _timeProvider = timeProvider;
        _logger = logger;
    }

    public async Task<AdminResult<BackupResponse>> EjecutarAsync(
        CancellationToken cancellationToken = default)
    {
        var directorio = _directory.Root;
        var nombreBase = $"legajo_minero_{_timeProvider.GetUtcNow().UtcDateTime:yyyyMMdd_HHmmss}";

        var ejecucion = await _executor.EjecutarAsync(
            directorio,
            nombreBase,
            cancellationToken);

        var backup = new Backup
        {
            FechaBackup = _timeProvider.GetUtcNow().UtcDateTime,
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
            await _webhook.EnviarAsync(backup, ejecucion.RutaAbsoluta, cancellationToken);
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

        var directorio = _directory.Root;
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

        var directorio = _directory.Root;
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

    private static BackupResponse Map(Backup backup) =>
        new(
            backup.IdBackup,
            backup.FechaBackup,
            backup.TamanoMb,
            backup.TipoBackup.ToString(),
            backup.Exitoso,
            Path.GetFileName(backup.UbicacionUrl));
}
