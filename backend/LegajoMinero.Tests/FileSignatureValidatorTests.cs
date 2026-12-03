using LegajoMinero.Api.Infrastructure.Storage;

namespace LegajoMinero.Tests;

public class FileSignatureValidatorTests
{
    private static readonly byte[] Pdf = "%PDF-1.7"u8.ToArray();
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00];
    private static readonly byte[] Jpg = [0xFF, 0xD8, 0xFF, 0xE0, 0x00];
    private static readonly byte[] Exe = [0x4D, 0x5A, 0x90, 0x00];
    private static readonly byte[] Zip = [0x50, 0x4B, 0x03, 0x04];

    [Fact] public void PdfValido_Pasa() => Assert.Null(FileSignatureValidator.Validar("a.pdf", "application/pdf", Pdf));
    [Fact] public void PngValido_Pasa() => Assert.Null(FileSignatureValidator.Validar("a.png", "image/png", Png));
    [Fact] public void JpgValido_Pasa() => Assert.Null(FileSignatureValidator.Validar("a.jpg", "image/jpeg", Jpg));
    [Fact] public void ExeRenombradoPdf_Falla() => Assert.NotNull(FileSignatureValidator.Validar("a.pdf", "application/pdf", Exe));
    [Fact] public void ZipRenombradoPdf_Falla() => Assert.NotNull(FileSignatureValidator.Validar("a.pdf", "application/pdf", Zip));
    [Fact] public void MimeIncoherente_Falla() => Assert.NotNull(FileSignatureValidator.Validar("a.pdf", "image/png", Pdf));
    [Fact] public void ExtensionNoPermitida_Falla() => Assert.NotNull(FileSignatureValidator.Validar("a.exe", "application/octet-stream", Exe));
}
