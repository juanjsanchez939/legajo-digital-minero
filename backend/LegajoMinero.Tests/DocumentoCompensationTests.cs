using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Application.Options;
using LegajoMinero.Api.Application.Services;
using LegajoMinero.Api.Infrastructure.Data;
using LegajoMinero.Api.Infrastructure.Security;
using LegajoMinero.Api.Infrastructure.Storage;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace LegajoMinero.Tests;

public class DocumentoCompensationTests
{
    private sealed class FailingDbContext : AppDbContext
    {
        public enum Fallo
        {
            DbUpdate,
            Cancelado
        }

        private readonly Fallo _fallo;

        public FailingDbContext(
            DbContextOptions<AppDbContext> options,
            AesEncryptionService encryption,
            Fallo fallo)
            : base(options, encryption)
        {
            _fallo = fallo;
        }

        public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default) =>
            _fallo == Fallo.Cancelado
                ? Task.FromException<int>(new OperationCanceledException(cancellationToken))
                : Task.FromException<int>(new DbUpdateException("fallo simulado"));
    }

    private static IFormFile Pdf() =>
        new FormFile(new MemoryStream("%PDF-1.7"u8.ToArray()), 0, 9, "archivo", "doc.pdf")
        {
            Headers = new HeaderDictionary(),
            ContentType = "application/pdf"
        };

    private static CargarDocumentoRequest Request(int idTipo) => new()
    {
        IdTipoDocumento = idTipo,
        TieneVencimiento = true,
        FechaVencimiento = "2027-01-01",
        Archivo = Pdf()
    };

    private static (DocumentoCargaService Service, FailingDbContext Db) Crear(
        ApiFactory factory,
        FailingDbContext.Fallo fallo)
    {
        var scope = factory.Services.CreateScope();
        var options = scope.ServiceProvider.GetRequiredService<DbContextOptions<AppDbContext>>();
        var encryption = scope.ServiceProvider.GetRequiredService<AesEncryptionService>();
        var storageOptions = Options.Create(new StorageOptions
        {
            DocumentsPath = factory.StoragePath
        });

        var storage = new AlmacenamientoService(
            storageOptions, NullLogger<AlmacenamientoService>.Instance);
        var db = new FailingDbContext(options, encryption, fallo);
        return (new DocumentoCargaService(
            db,
            storage,
            TimeProvider.System,
            NullLogger<DocumentoCargaService>.Instance), db);
    }

    private static bool HayArchivos(ApiFactory factory) =>
        Directory.Exists(factory.StoragePath) && Directory.GetFiles(factory.StoragePath).Length > 0;

    [Fact]
    public async Task Cargar_SiFallaLaBd_BorraElArchivo()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        var worker = await factory.CreateWorkerWithAuthAsync();
        using var client = worker.Client;
        var auth = worker.Auth;
        var (service, db) = Crear(factory, FailingDbContext.Fallo.DbUpdate);

        using (db)
        {
            var result = await service.CargarAsync(
                auth.Usuario.IdUsuario,
                auth.Usuario.IdUsuario,
                false,
                Request(tipo.IdTipoDocumento));

            Assert.Equal(409, result.StatusCode);
        }

        Assert.False(HayArchivos(factory));
    }

    [Fact]
    public async Task Cargar_SiSeCancela_BorraElArchivoYPropaga()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true);
        var worker = await factory.CreateWorkerWithAuthAsync();
        using var client = worker.Client;
        var auth = worker.Auth;
        var (service, db) = Crear(factory, FailingDbContext.Fallo.Cancelado);

        using (db)
        {
            await Assert.ThrowsAsync<OperationCanceledException>(() =>
                service.CargarAsync(
                    auth.Usuario.IdUsuario,
                    auth.Usuario.IdUsuario,
                    false,
                    Request(tipo.IdTipoDocumento)));
        }

        Assert.False(HayArchivos(factory));
    }
}
