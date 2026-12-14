using System.Diagnostics;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Infrastructure.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

namespace LegajoMinero.Tests;

public class RendimientoTests
{
    [Fact]
    public async Task EndpointsCriticos_RespondenBajoTresSegundos_Con500TrabajadoresY2000Documentos()
    {
        using var factory = new ApiFactory();
        var tipos = Enumerable.Range(1, 4)
            .Select(i => factory.SeedTipo($"Tipo {i}", obligatorio: true, diasAviso: 15).IdTipoDocumento)
            .ToArray();

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<Usuario>>();
            // Un solo hash reutilizado: hashear 500 veces haría lento el seed
            var hash = hasher.HashPassword(new Usuario(), "ClaveSegura123");

            var usuarios = new List<Usuario>(500);
            for (var i = 0; i < 500; i++)
            {
                usuarios.Add(new Usuario
                {
                    NombreCompleto = $"Perf {i:000}",
                    Dni = (10000000 + i).ToString(),
                    Email = $"perf-{i}@test.com",
                    Telefono = "2641234567",
                    Especialidad = "Operador",
                    Rol = RolUsuario.TRABAJADOR,
                    QrToken = Guid.NewGuid(),
                    FechaRegistro = DateTime.UtcNow,
                    ConsentimientoDatosFecha = DateTime.UtcNow,
                    Activo = true,
                    RecibirAlertasEmail = true,
                    ContrasenaHash = hash
                });
            }
            db.Usuarios.AddRange(usuarios);
            await db.SaveChangesAsync();

            var documentos = new List<Documento>(2000);
            foreach (var usuario in usuarios)
            {
                for (var j = 0; j < 4; j++)
                {
                    documentos.Add(new Documento
                    {
                        IdUsuario = usuario.IdUsuario,
                        IdTipoDocumento = tipos[(usuario.IdUsuario + j) % tipos.Length],
                        SubidoPorId = usuario.IdUsuario,
                        NombreArchivo = "perf.pdf",
                        RutaArchivo = $"perf/{Guid.NewGuid():N}.pdf",
                        TieneVencimiento = true,
                        FechaVencimiento = DateOnly.FromDateTime(
                            DateTime.UtcNow.AddDays(60 + (usuario.IdUsuario % 300))),
                        FechaCarga = DateTime.UtcNow,
                        FechaActualizacion = DateTime.UtcNow,
                        Estado = EstadoDocumento.VIGENTE,
                        EstadoRevision = EstadoRevision.VALIDADO
                    });
                }
            }
            db.Documentos.AddRange(documentos);
            await db.SaveChangesAsync();
        }

        using var admin = await factory.CreateAdminClientAsync();
        var (workerClient, workerAuth) = await factory.CreateWorkerWithAuthAsync();
        using (workerClient)
        {
            using var anon = factory.CreateClient();
            var urlAdmin = "/api/admin/trabajadores?page=1&pageSize=25";
            var urlDashboard = "/api/usuarios/mi-dashboard";
            var urlQr = $"/api/verificacion/qr/{workerAuth.Usuario.QrToken}";

            // Warmup (JIT/EF) — sin medir
            await MedirAsync(admin, urlAdmin);
            await MedirAsync(workerClient, urlDashboard);
            await MedirAsync(anon, urlQr);

            var msAdmin = await MedirAsync(admin, urlAdmin);
            var msDashboard = await MedirAsync(workerClient, urlDashboard);
            var msQr = await MedirAsync(anon, urlQr);

            Assert.True(msAdmin < 3000, $"{urlAdmin} tardó {msAdmin} ms");
            Assert.True(msDashboard < 3000, $"{urlDashboard} tardó {msDashboard} ms");
            Assert.True(msQr < 3000, $"{urlQr} tardó {msQr} ms");
        }
    }

    private static async Task<long> MedirAsync(HttpClient client, string url)
    {
        var sw = Stopwatch.StartNew();
        var response = await client.GetAsync(url);
        sw.Stop();
        Assert.True(response.IsSuccessStatusCode, $"{url} respondió {(int)response.StatusCode}");
        return sw.ElapsedMilliseconds;
    }
}
