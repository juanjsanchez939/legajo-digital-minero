using System.Net;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;

namespace LegajoMinero.Tests;

public class AlertaFlowTests
{
    [Fact]
    public async Task Trabajador_VeSoloSusAlertasInAppYSinLeer()
    {
        using var factory = new ApiFactory();
        var otro = factory.SeedWorker("90909090");
        var (client, auth) = await factory.CreateWorkerWithAuthAsync();
        using (client)
        {
            var id = auth.Usuario.IdUsuario;
            using (var db = factory.GetDbContext())
            {
                db.Alertas.AddRange(
                    new Alerta
                    {
                        IdUsuario = id,
                        TipoAlerta = TipoAlerta.PUSH,
                        Mensaje = "Primera",
                        FechaEnvio = DateTime.UtcNow.AddMinutes(-2)
                    },
                    new Alerta
                    {
                        IdUsuario = id,
                        TipoAlerta = TipoAlerta.PUSH,
                        Mensaje = "Segunda",
                        FechaEnvio = DateTime.UtcNow.AddMinutes(-1),
                        FechaLeida = DateTime.UtcNow
                    },
                    new Alerta
                    {
                        IdUsuario = id,
                        TipoAlerta = TipoAlerta.EMAIL,
                        Mensaje = "Email",
                        FechaEnvio = DateTime.UtcNow
                    },
                    new Alerta
                    {
                        IdUsuario = otro.IdUsuario,
                        TipoAlerta = TipoAlerta.PUSH,
                        Mensaje = "Ajena",
                        FechaEnvio = DateTime.UtcNow
                    });
                db.SaveChanges();
            }

            var mis = await client.GetFromJsonAsync<MisAlertasResponse>("/api/alertas/mis-alertas");

            Assert.NotNull(mis);
            Assert.Equal(2, mis.Alertas.Count);
            Assert.Equal(1, mis.SinLeer);
            Assert.DoesNotContain(mis.Alertas, a => a.Tipo == "EMAIL");
        }
    }

    [Fact]
    public async Task MarcarLeidaActualizaFecha()
    {
        using var factory = new ApiFactory();
        var (client, auth) = await factory.CreateWorkerWithAuthAsync();
        using (client)
        {
            int idAlerta;
            using (var db = factory.GetDbContext())
            {
                var alerta = new Alerta
                {
                    IdUsuario = auth.Usuario.IdUsuario,
                    TipoAlerta = TipoAlerta.PUSH,
                    Mensaje = "Leer",
                    FechaEnvio = DateTime.UtcNow
                };
                db.Alertas.Add(alerta);
                db.SaveChanges();
                idAlerta = alerta.IdAlerta;
            }

            var response = await client.PatchAsync($"/api/alertas/{idAlerta}/leer", null);
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);

            using var db2 = factory.GetDbContext();
            Assert.NotNull(db2.Alertas.Single(a => a.IdAlerta == idAlerta).FechaLeida);
        }
    }

    [Fact]
    public async Task MarcarTodasDejaSinLeerEnCero()
    {
        using var factory = new ApiFactory();
        var (client, auth) = await factory.CreateWorkerWithAuthAsync();
        using (client)
        {
            using (var db = factory.GetDbContext())
            {
                db.Alertas.AddRange(
                    new Alerta
                    {
                        IdUsuario = auth.Usuario.IdUsuario,
                        TipoAlerta = TipoAlerta.PUSH,
                        Mensaje = "Uno",
                        FechaEnvio = DateTime.UtcNow
                    },
                    new Alerta
                    {
                        IdUsuario = auth.Usuario.IdUsuario,
                        TipoAlerta = TipoAlerta.DASHBOARD,
                        Mensaje = "Dos",
                        FechaEnvio = DateTime.UtcNow
                    });
                db.SaveChanges();
            }

            var response = await client.PatchAsync("/api/alertas/leer-todas", null);
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);

            var mis = await client.GetFromJsonAsync<MisAlertasResponse>("/api/alertas/mis-alertas");
            Assert.Equal(0, mis!.SinLeer);
        }
    }

    [Fact]
    public async Task NoPuedeMarcarAlertaAjena_404()
    {
        using var factory = new ApiFactory();
        var otro = factory.SeedWorker("91919191");
        int idAlerta;
        using (var db = factory.GetDbContext())
        {
            var alerta = new Alerta
            {
                IdUsuario = otro.IdUsuario,
                TipoAlerta = TipoAlerta.PUSH,
                Mensaje = "Ajena",
                FechaEnvio = DateTime.UtcNow
            };
            db.Alertas.Add(alerta);
            db.SaveChanges();
            idAlerta = alerta.IdAlerta;
        }

        using var client = await factory.CreateWorkerClientAsync();
        var response = await client.PatchAsync($"/api/alertas/{idAlerta}/leer", null);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
