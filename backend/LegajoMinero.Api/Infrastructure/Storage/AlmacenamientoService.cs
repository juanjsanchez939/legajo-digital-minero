using LegajoMinero.Api.Application.Interfaces;
using LegajoMinero.Api.Application.Options;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;

namespace LegajoMinero.Api.Infrastructure.Storage;

public sealed class AlmacenamientoService : IAlmacenamientoService
{
    private readonly string _root;
    private readonly ILogger<AlmacenamientoService> _logger;

    public AlmacenamientoService(
        IOptions<StorageOptions> options,
        ILogger<AlmacenamientoService> logger)
    {
        _logger = logger;
        _root = ResolverRaiz(options.Value.DocumentsPath);
    }

    public async Task<ArchivoGuardado> GuardarAsync(
        int idUsuario,
        int idTipoDocumento,
        IFormFile archivo,
        CancellationToken ct = default)
    {
        if (archivo is null || archivo.Length <= 0)
        {
            throw new ArchivoInvalidoException("El archivo está vacío.");
        }

        if (archivo.Length > FileSignatureValidator.TamanoMaximoBytes)
        {
            throw new ArchivoInvalidoException("El archivo supera el límite de 5 MB.");
        }

        using var buffer = new MemoryStream();
        await archivo.CopyToAsync(buffer, ct);
        var bytes = buffer.ToArray();

        var error = FileSignatureValidator.Validar(archivo.FileName, archivo.ContentType, bytes);
        if (error is not null)
        {
            throw new ArchivoInvalidoException(error);
        }

        var extension = Path.GetExtension(archivo.FileName).ToLowerInvariant();
        var mime = FileSignatureValidator.ExtensionesPermitidas[extension];
        var nombreRelativo = $"{idUsuario}_{idTipoDocumento}_{Guid.NewGuid():N}{extension}";
        var rutaAbsoluta = RutaAbsoluta(nombreRelativo);

        Directory.CreateDirectory(_root);
        var rutaTemporal = rutaAbsoluta + ".tmp";

        try
        {
            await using (var destino = new FileStream(
                rutaTemporal,
                FileMode.CreateNew,
                FileAccess.Write,
                FileShare.None,
                4096,
                useAsync: true))
            {
                await destino.WriteAsync(bytes, ct);
            }

            File.Move(rutaTemporal, rutaAbsoluta);
        }
        catch
        {
            TryDelete(rutaTemporal);
            throw;
        }

        return new ArchivoGuardado(archivo.FileName, nombreRelativo, mime, bytes.Length);
    }

    public void Eliminar(string rutaRelativa)
    {
        if (string.IsNullOrWhiteSpace(rutaRelativa))
        {
            return;
        }

        try
        {
            var ruta = RutaAbsoluta(rutaRelativa);
            if (File.Exists(ruta))
            {
                File.Delete(ruta);
            }
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            _logger.LogWarning(ex, "No se pudo eliminar el archivo {Ruta}", rutaRelativa);
        }
    }

    private void TryDelete(string ruta)
    {
        try
        {
            if (File.Exists(ruta))
            {
                File.Delete(ruta);
            }
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            _logger.LogWarning(ex, "No se pudo limpiar el archivo {Ruta}", ruta);
        }
    }

    public Task<Stream?> AbrirAsync(string rutaRelativa, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(rutaRelativa))
        {
            return Task.FromResult<Stream?>(null);
        }

        var ruta = RutaAbsoluta(rutaRelativa);
        if (!File.Exists(ruta))
        {
            return Task.FromResult<Stream?>(null);
        }

        Stream stream = new FileStream(
            ruta,
            FileMode.Open,
            FileAccess.Read,
            FileShare.Read,
            4096,
            useAsync: true);

        return Task.FromResult<Stream?>(stream);
    }

    public string RutaAbsoluta(string rutaRelativa) =>
        Path.Combine(_root, Path.GetFileName(rutaRelativa));

    private static string ResolverRaiz(string? configurada)
    {
        var ruta = string.IsNullOrWhiteSpace(configurada)
            ? "./storage/documentos"
            : configurada;

        return Path.GetFullPath(ruta);
    }
}
