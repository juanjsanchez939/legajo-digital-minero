using Microsoft.AspNetCore.Http;

namespace LegajoMinero.Api.Application.Interfaces;

public sealed record ArchivoGuardado(
    string NombreOriginal,
    string RutaRelativa,
    string ContentType,
    long TamanoBytes);

public interface IAlmacenamientoService
{
    Task<ArchivoGuardado> GuardarAsync(
        int idUsuario,
        int idTipoDocumento,
        IFormFile archivo,
        CancellationToken ct = default);

    void Eliminar(string rutaRelativa);

    Task<Stream?> AbrirAsync(string rutaRelativa, CancellationToken ct = default);

    string RutaAbsoluta(string rutaRelativa);
}
