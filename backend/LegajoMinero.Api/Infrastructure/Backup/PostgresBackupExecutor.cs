using System.Diagnostics;
using System.Text.Json;
using LegajoMinero.Api.Application.Options;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Npgsql;

namespace LegajoMinero.Api.Infrastructure.BackupTools;

public sealed record BackupExecution(
    bool Exitoso,
    string? RutaAbsoluta,
    string? NombreArchivo,
    long TamanoBytes,
    string? Error,
    TipoBackup Tipo);

public sealed class PostgresBackupExecutor
{
    private readonly AppDbContext _db;
    private readonly IConfiguration _configuration;
    private readonly BackupOptions _options;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<PostgresBackupExecutor> _logger;

    public PostgresBackupExecutor(
        AppDbContext db,
        IConfiguration configuration,
        IOptions<BackupOptions> options,
        TimeProvider timeProvider,
        ILogger<PostgresBackupExecutor> logger)
    {
        _db = db;
        _configuration = configuration;
        _options = options.Value;
        _timeProvider = timeProvider;
        _logger = logger;
    }

    public async Task<BackupExecution> EjecutarAsync(
        string directorio,
        string nombreBase,
        CancellationToken cancellationToken = default)
    {
        Directory.CreateDirectory(directorio);

        var sqlPath = Path.Combine(directorio, $"{nombreBase}.sql");
        var pgDump = _options.PgDumpPath;
        if (string.IsNullOrWhiteSpace(pgDump))
        {
            pgDump = "pg_dump";
        }

        try
        {
            var (ok, error) = await EjecutarPgDumpAsync(
                pgDump, sqlPath, cancellationToken);

            if (ok && File.Exists(sqlPath) && new FileInfo(sqlPath).Length > 0)
            {
                var validacion = await ValidarAsync(sqlPath);
                if (validacion.Ok)
                {
                    return new BackupExecution(
                        true,
                        sqlPath,
                        Path.GetFileName(sqlPath),
                        new FileInfo(sqlPath).Length,
                        null,
                        TipoBackup.COMPLETO);
                }

                _logger.LogWarning(
                    "El dump de pg_dump no pasó la validación: {Error}",
                    validacion.Error);
                TryDelete(sqlPath);
            }

            _logger.LogWarning("pg_dump no produjo un backup utilizable: {Error}", error);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "No se pudo ejecutar pg_dump; se usa el fallback EF.");
        }

        TryDelete(sqlPath);
        return await EjecutarFallbackAsync(directorio, nombreBase, cancellationToken);
    }

    public static async Task<(bool Ok, string? Error)> ValidarAsync(string ruta)
    {
        if (!File.Exists(ruta))
        {
            return (false, "El archivo no existe.");
        }

        if (Path.GetExtension(ruta).Equals(".json", StringComparison.OrdinalIgnoreCase))
        {
            try
            {
                await using var stream = File.OpenRead(ruta);
                using var document = await JsonDocument.ParseAsync(stream);
                return (true, null);
            }
            catch (JsonException)
            {
                return (false, "El snapshot JSON no es válido.");
            }
        }

        var header = await LeerEncabezadoAsync(ruta);
        return header.Contains("PostgreSQL database dump", StringComparison.Ordinal)
            ? (true, null)
            : (false, "El archivo no tiene un encabezado de pg_dump válido.");
    }

    private async Task<BackupExecution> EjecutarFallbackAsync(
        string directorio,
        string nombreBase,
        CancellationToken cancellationToken)
    {
        var jsonPath = Path.Combine(directorio, $"{nombreBase}.json");

        try
        {
            var snapshot = new
            {
                generadoEn = _timeProvider.GetUtcNow().UtcDateTime,
                usuarios = await _db.Usuarios.AsNoTracking()
                    .Select(u => new
                    {
                        u.IdUsuario,
                        u.NombreCompleto,
                        u.Dni,
                        u.Email,
                        u.Telefono,
                        u.Especialidad,
                        u.Rol,
                        u.Activo,
                        u.FechaRegistro,
                        u.UltimoAcceso
                    })
                    .ToListAsync(cancellationToken),
                tiposDocumento = await _db.TiposDocumento.AsNoTracking().ToListAsync(cancellationToken),
                documentos = await _db.Documentos.AsNoTracking()
                    .Select(d => new
                    {
                        d.IdDocumento,
                        d.IdUsuario,
                        d.IdTipoDocumento,
                        d.SubidoPorId,
                        d.NombreArchivo,
                        d.RutaArchivo,
                        d.Descripcion,
                        d.FechaVencimiento,
                        d.TieneVencimiento,
                        d.FechaCarga,
                        d.FechaActualizacion,
                        d.Estado,
                        d.EstadoRevision,
                        d.ObservacionRrhh
                    })
                    .ToListAsync(cancellationToken),
                alertas = await _db.Alertas.AsNoTracking()
                    .Select(a => new
                    {
                        a.IdAlerta,
                        a.IdUsuario,
                        a.IdDocumento,
                        a.TipoAlerta,
                        a.Origen,
                        a.DiasAnticipacion,
                        a.Mensaje,
                        a.FechaEnvio,
                        a.FechaLeida,
                        a.Enviada
                    })
                    .ToListAsync(cancellationToken),
                verificaciones = await _db.Verificaciones.AsNoTracking().ToListAsync(cancellationToken),
                sesiones = await _db.Sesiones.AsNoTracking().ToListAsync(cancellationToken),
                backups = await _db.Backups.AsNoTracking().ToListAsync(cancellationToken)
            };

            var json = JsonSerializer.Serialize(snapshot, new JsonSerializerOptions
            {
                WriteIndented = true
            });

            await File.WriteAllTextAsync(jsonPath, json, cancellationToken);
            var validacion = await ValidarAsync(jsonPath);
            if (!validacion.Ok)
            {
                TryDelete(jsonPath);
                return new BackupExecution(false, null, null, 0, validacion.Error, TipoBackup.SNAPSHOT_JSON);
            }

            return new BackupExecution(
                true,
                jsonPath,
                Path.GetFileName(jsonPath),
                new FileInfo(jsonPath).Length,
                null,
                TipoBackup.SNAPSHOT_JSON);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Falló el fallback de backup por EF.");
            TryDelete(jsonPath);
            return new BackupExecution(false, null, null, 0, ex.Message, TipoBackup.SNAPSHOT_JSON);
        }
    }

    private async Task<(bool Ok, string? Error)> EjecutarPgDumpAsync(
        string pgDump,
        string rutaDestino,
        CancellationToken cancellationToken)
    {
        var connectionString = _configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return (false, "Falta la cadena de conexión.");
        }

        var builder = new NpgsqlConnectionStringBuilder(connectionString);

        var startInfo = new ProcessStartInfo
        {
            FileName = pgDump,
            RedirectStandardError = true,
            RedirectStandardOutput = true,
            UseShellExecute = false,
            CreateNoWindow = true
        };

        startInfo.ArgumentList.Add("--host");
        startInfo.ArgumentList.Add(builder.Host ?? "localhost");
        startInfo.ArgumentList.Add("--port");
        startInfo.ArgumentList.Add(builder.Port.ToString());
        startInfo.ArgumentList.Add("--username");
        startInfo.ArgumentList.Add(builder.Username ?? "postgres");
        startInfo.ArgumentList.Add("--dbname");
        startInfo.ArgumentList.Add(builder.Database ?? "legajo_minero");
        startInfo.ArgumentList.Add("--file");
        startInfo.ArgumentList.Add(rutaDestino);
        startInfo.ArgumentList.Add("--no-owner");
        startInfo.ArgumentList.Add("--no-privileges");

        if (!string.IsNullOrEmpty(builder.Password))
        {
            startInfo.Environment["PGPASSWORD"] = builder.Password;
        }

        using var process = new Process { StartInfo = startInfo };
        process.Start();
        var stderr = process.StandardError.ReadToEndAsync(cancellationToken);

        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(120));

        try
        {
            await process.WaitForExitAsync(timeout.Token);
        }
        catch (OperationCanceledException)
        {
            if (!process.HasExited)
            {
                process.Kill(entireProcessTree: true);
            }

            return (false, "pg_dump excedió el tiempo máximo.");
        }

        var error = await stderr;
        return process.ExitCode == 0
            ? (true, null)
            : (false, string.IsNullOrWhiteSpace(error) ? $"pg_dump salió con código {process.ExitCode}." : error);
    }

    private static async Task<string> LeerEncabezadoAsync(string ruta)
    {
        await using var stream = File.OpenRead(ruta);
        using var reader = new StreamReader(stream);
        var buffer = new char[1024];
        var read = await reader.ReadBlockAsync(buffer, 0, buffer.Length);
        return new string(buffer, 0, read);
    }

    private static void TryDelete(string ruta)
    {
        try
        {
            if (File.Exists(ruta))
            {
                File.Delete(ruta);
            }
        }
        catch
        {
            // Limpieza best-effort.
        }
    }
}
