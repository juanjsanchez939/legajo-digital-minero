using LegajoMinero.Api.Infrastructure.Storage;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;

namespace LegajoMinero.Tests;

public class AlmacenamientoServiceTests : IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), "legajo-storage-tests", Guid.NewGuid().ToString("N"));
    private readonly AlmacenamientoService _service;

    public AlmacenamientoServiceTests()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Storage:DocumentsPath"] = _root })
            .Build();
        _service = new AlmacenamientoService(config, NullLogger<AlmacenamientoService>.Instance);
    }

    private static IFormFile File(byte[] bytes, string name, string contentType) =>
        new FormFile(new MemoryStream(bytes), 0, bytes.Length, "archivo", name)
        {
            Headers = new HeaderDictionary(),
            ContentType = contentType
        };

    [Fact]
    public async Task Guardar_EscribeArchivoYDevuelveRutaRelativa()
    {
        var bytes = "%PDF-1.7 contenido"u8.ToArray();
        var guardado = await _service.GuardarAsync(7, 3, File(bytes, "cert.pdf", "application/pdf"));
        Assert.True(System.IO.File.Exists(_service.RutaAbsoluta(guardado.RutaRelativa)));
        Assert.Equal("application/pdf", guardado.ContentType);
        Assert.StartsWith("7_3_", guardado.RutaRelativa);
        Assert.Empty(Directory.GetFiles(_root, "*.tmp"));
    }

    [Fact]
    public async Task Guardar_Exactamente5MB_Pasa()
    {
        var bytes = new byte[5 * 1024 * 1024];
        "%PDF-"u8.ToArray().CopyTo(bytes, 0);

        var guardado = await _service.GuardarAsync(2, 2, File(bytes, "exacto.pdf", "application/pdf"));

        Assert.Equal(bytes.Length, guardado.TamanoBytes);
        Assert.True(System.IO.File.Exists(_service.RutaAbsoluta(guardado.RutaRelativa)));
        Assert.Empty(Directory.GetFiles(_root, "*.tmp"));
    }

    [Fact]
    public async Task Guardar_Excede5MB_Falla()
    {
        var grande = new byte[5 * 1024 * 1024 + 1];
        "%PDF-"u8.ToArray().CopyTo(grande, 0);
        await Assert.ThrowsAsync<ArchivoInvalidoException>(
            () => _service.GuardarAsync(1, 1, File(grande, "grande.pdf", "application/pdf")));
    }

    [Fact]
    public async Task Guardar_FirmaInvalida_Falla()
    {
        await Assert.ThrowsAsync<ArchivoInvalidoException>(
            () => _service.GuardarAsync(1, 1, File([0x4D, 0x5A], "malo.pdf", "application/pdf")));
    }

    [Fact]
    public async Task Eliminar_BorraArchivo()
    {
        var guardado = await _service.GuardarAsync(1, 1, File("%PDF-1.7"u8.ToArray(), "x.pdf", "application/pdf"));
        var ruta = _service.RutaAbsoluta(guardado.RutaRelativa);
        _service.Eliminar(guardado.RutaRelativa);
        Assert.False(System.IO.File.Exists(ruta));
    }

    public void Dispose()
    {
        if (Directory.Exists(_root)) Directory.Delete(_root, recursive: true);
    }
}
