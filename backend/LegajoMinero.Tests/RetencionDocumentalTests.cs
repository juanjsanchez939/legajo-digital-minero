using System.IO.Compression;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.Services;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Domain.Services;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.Extensions.DependencyInjection;

namespace LegajoMinero.Tests;

public class RetencionDocumentalTests
{
    private static Documento SeedDocumentoViejo(
        ApiFactory factory,
        int idUsuario,
        int idTipoDocumento,
        DateOnly fechaVencimiento,
        string nombreArchivo)
    {
        using var db = factory.GetDbContext();
        var documento = new Documento
        {
            IdUsuario = idUsuario,
            IdTipoDocumento = idTipoDocumento,
            SubidoPorId = idUsuario,
            NombreArchivo = nombreArchivo,
            RutaArchivo = nombreArchivo,
            TieneVencimiento = true,
            FechaVencimiento = fechaVencimiento,
            FechaCarga = DateTime.UtcNow.AddDays(-800),
            FechaActualizacion = DateTime.UtcNow.AddDays(-800),
            Estado = EstadoDocumento.VENCIDO,
            EstadoRevision = EstadoRevision.VALIDADO
        };
        db.Documentos.Add(documento);
        db.SaveChanges();

        Directory.CreateDirectory(factory.StoragePath);
        File.WriteAllText(Path.Combine(factory.StoragePath, nombreArchivo), "contenido histórico");

        return documento;
    }

    private static async Task<RetencionResultado> AplicarAsync(ApiFactory factory)
    {
        using var scope = factory.Services.CreateScope();
        var service = scope.ServiceProvider.GetRequiredService<RetencionDocumentalService>();
        return await service.AplicarAsync(default);
    }

    [Fact]
    public async Task ArchivaDocumentosDeInactivoAntiguo()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        var worker = factory.SeedWorker("23232323", activo: false);
        var documento = SeedDocumentoViejo(
            factory,
            worker.IdUsuario,
            tipo.IdTipoDocumento,
            ZonaHoraria.Hoy().AddDays(-800),
            "viejo.pdf");

        using (var db = factory.GetDbContext())
        {
            var usuario = db.Usuarios.Single(u => u.IdUsuario == worker.IdUsuario);
            usuario.UltimoAcceso = DateTime.UtcNow.AddDays(-800);
            usuario.FechaRegistro = DateTime.UtcNow.AddDays(-800);
            db.SaveChanges();
        }

        var resultado = await AplicarAsync(factory);

        Assert.Equal(1, resultado.DocumentosArchivados);
        Assert.False(File.Exists(Path.Combine(factory.StoragePath, "viejo.pdf")));

        using var db2 = factory.GetDbContext();
        var actualizado = db2.Documentos.Single(d => d.IdDocumento == documento.IdDocumento);
        Assert.StartsWith("ARCHIVADO_ZIP:", actualizado.RutaArchivo);

        var zip = Directory.GetFiles(
            Path.Combine(factory.BackupsPath, "archivo_historico"),
            "*.zip").Single();
        using var archive = ZipFile.OpenRead(zip);
        Assert.Contains(archive.Entries, e => e.Name.Contains("viejo"));
    }

    [Fact]
    public async Task NoArchivaTrabajadorActivo()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        var worker = factory.SeedWorker("24242424", activo: true);
        SeedDocumentoViejo(
            factory,
            worker.IdUsuario,
            tipo.IdTipoDocumento,
            ZonaHoraria.Hoy().AddDays(-800),
            "activo.pdf");

        using (var db = factory.GetDbContext())
        {
            var usuario = db.Usuarios.Single(u => u.IdUsuario == worker.IdUsuario);
            usuario.UltimoAcceso = DateTime.UtcNow.AddDays(-800);
            usuario.FechaRegistro = DateTime.UtcNow.AddDays(-800);
            db.SaveChanges();
        }

        var resultado = await AplicarAsync(factory);

        Assert.Equal(0, resultado.DocumentosArchivados);
        Assert.True(File.Exists(Path.Combine(factory.StoragePath, "activo.pdf")));
    }

    [Fact]
    public async Task NoArchivaInactivoReciente()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        var worker = factory.SeedWorker("25252525", activo: false);
        SeedDocumentoViejo(
            factory,
            worker.IdUsuario,
            tipo.IdTipoDocumento,
            ZonaHoraria.Hoy().AddDays(-800),
            "reciente.pdf");

        using (var db = factory.GetDbContext())
        {
            var usuario = db.Usuarios.Single(u => u.IdUsuario == worker.IdUsuario);
            usuario.UltimoAcceso = DateTime.UtcNow.AddDays(-100);
            usuario.FechaRegistro = DateTime.UtcNow.AddDays(-100);
            db.SaveChanges();
        }

        var resultado = await AplicarAsync(factory);

        Assert.Equal(0, resultado.DocumentosArchivados);
        Assert.True(File.Exists(Path.Combine(factory.StoragePath, "reciente.pdf")));
    }

    [Fact]
    public async Task NoArchivaDocumentoNoVencidoHace2Anios()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        var worker = factory.SeedWorker("26262626", activo: false);
        SeedDocumentoViejo(
            factory,
            worker.IdUsuario,
            tipo.IdTipoDocumento,
            ZonaHoraria.Hoy().AddDays(-100),
            "novencido.pdf");

        using (var db = factory.GetDbContext())
        {
            var usuario = db.Usuarios.Single(u => u.IdUsuario == worker.IdUsuario);
            usuario.UltimoAcceso = DateTime.UtcNow.AddDays(-800);
            usuario.FechaRegistro = DateTime.UtcNow.AddDays(-800);
            db.SaveChanges();
        }

        var resultado = await AplicarAsync(factory);

        Assert.Equal(0, resultado.DocumentosArchivados);
        Assert.True(File.Exists(Path.Combine(factory.StoragePath, "novencido.pdf")));
    }

    [Fact]
    public async Task Admin_ListaYDescargaArchivoHistorico()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        var worker = factory.SeedWorker("27272727", activo: false);
        SeedDocumentoViejo(
            factory,
            worker.IdUsuario,
            tipo.IdTipoDocumento,
            ZonaHoraria.Hoy().AddDays(-800),
            "historico.pdf");

        using (var db = factory.GetDbContext())
        {
            var usuario = db.Usuarios.Single(u => u.IdUsuario == worker.IdUsuario);
            usuario.UltimoAcceso = DateTime.UtcNow.AddDays(-800);
            usuario.FechaRegistro = DateTime.UtcNow.AddDays(-800);
            db.SaveChanges();
        }

        var resultado = await AplicarAsync(factory);
        Assert.NotNull(resultado.NombreZip);

        using var admin = await factory.CreateAdminClientAsync();
        var listado = await admin.GetFromJsonAsync<List<string>>(
            "/api/admin/backups/archivo-historico");
        Assert.Contains(resultado.NombreZip, listado!);

        var descarga = await admin.GetAsync(
            $"/api/admin/backups/archivo-historico/{resultado.NombreZip}");
        Assert.Equal(System.Net.HttpStatusCode.OK, descarga.StatusCode);
        Assert.True((await descarga.Content.ReadAsByteArrayAsync()).Length > 0);
    }
}
