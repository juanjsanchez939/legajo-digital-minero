using LegajoMinero.Api.Application.Options;
using Microsoft.Extensions.Options;

namespace LegajoMinero.Api.Infrastructure.BackupTools;

public sealed class BackupDirectory
{
    private readonly StorageOptions _storage;

    public BackupDirectory(IOptions<StorageOptions> storage)
    {
        _storage = storage.Value;
    }

    public string Root
    {
        get
        {
            var directorio = Path.GetFullPath(_storage.BackupsPath);
            Directory.CreateDirectory(directorio);
            return directorio;
        }
    }

    public string Historico
    {
        get
        {
            var directorio = Path.Combine(Root, "archivo_historico");
            Directory.CreateDirectory(directorio);
            return directorio;
        }
    }
}
