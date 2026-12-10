using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Infrastructure.BackupTools;

namespace LegajoMinero.Api.Application.Services;

public sealed class ArchivoHistoricoService
{
    private readonly BackupDirectory _directory;

    public ArchivoHistoricoService(BackupDirectory directory)
    {
        _directory = directory;
    }

    public IReadOnlyList<string> Listar()
    {
        return Directory.GetFiles(_directory.Historico, "*.zip")
            .Select(Path.GetFileName)
            .OfType<string>()
            .OrderDescending()
            .ToList();
    }

    public AdminResult<ArchivoDescarga> Descargar(string nombre)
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

        var directorio = _directory.Historico;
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
}
