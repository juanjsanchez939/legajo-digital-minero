namespace LegajoMinero.Api.Infrastructure.Storage;

public static class FileSignatureValidator
{
    public const long TamanoMaximoBytes = 5 * 1024 * 1024;

    public static readonly IReadOnlyDictionary<string, string> ExtensionesPermitidas =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".png"] = "image/png",
            [".pdf"] = "application/pdf"
        };

    private static readonly byte[] FirmaJpeg = [0xFF, 0xD8, 0xFF];
    private static readonly byte[] FirmaPng = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    private static readonly byte[] FirmaPdf = [0x25, 0x50, 0x44, 0x46];

    public static string? Validar(string nombreArchivo, string? contentType, ReadOnlySpan<byte> cabecera)
    {
        var extension = Path.GetExtension(nombreArchivo);
        if (string.IsNullOrWhiteSpace(extension)
            || !ExtensionesPermitidas.TryGetValue(extension, out var mimeEsperado))
        {
            return "El formato del archivo no está permitido. Usá JPG, PNG o PDF.";
        }

        var mimeRecibido = contentType?.Split(';')[0].Trim();
        if (!string.IsNullOrWhiteSpace(mimeRecibido)
            && !string.Equals(mimeRecibido, mimeEsperado, StringComparison.OrdinalIgnoreCase))
        {
            return "El tipo de contenido del archivo no coincide con su extensión.";
        }

        if (!FirmaCoincide(extension, cabecera))
        {
            return "El contenido del archivo no coincide con el formato declarado.";
        }

        return null;
    }

    public static bool FirmaCoincide(string extension, ReadOnlySpan<byte> cabecera) =>
        extension.ToLowerInvariant() switch
        {
            ".jpg" or ".jpeg" => EmpiezaCon(cabecera, FirmaJpeg),
            ".png" => EmpiezaCon(cabecera, FirmaPng),
            ".pdf" => EmpiezaCon(cabecera, FirmaPdf),
            _ => false
        };

    private static bool EmpiezaCon(ReadOnlySpan<byte> data, ReadOnlySpan<byte> firma) =>
        data.Length >= firma.Length && data[..firma.Length].SequenceEqual(firma);
}
