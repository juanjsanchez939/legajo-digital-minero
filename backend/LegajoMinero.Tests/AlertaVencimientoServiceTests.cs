using LegajoMinero.Api.Application.Services;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Domain.Services;
using Microsoft.Extensions.DependencyInjection;

namespace LegajoMinero.Tests;

public class AlertaVencimientoServiceTests
{
    private static async Task<AlertaJobResultado> EjecutarAsync(ApiFactory factory)
    {
        using var scope = factory.Services.CreateScope();
        var job = scope.ServiceProvider.GetRequiredService<AlertaVencimientoService>();
        return await job.EjecutarAsync(default);
    }

    [Fact]
    public async Task GeneraAlertaEnUmbral15()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
        var worker = factory.SeedWorker("12121212");
        factory.SeedDocumento(
            worker.IdUsuario,
            tipo.IdTipoDocumento,
            ZonaHoraria.Hoy().AddDays(15));

        var resultado = await EjecutarAsync(factory);

        Assert.Equal(1, resultado.AlertasCreadas);
        using var db = factory.GetDbContext();
        Assert.Contains(db.Alertas, a =>
            a.IdUsuario == worker.IdUsuario
            && a.TipoAlerta == TipoAlerta.PUSH
            && a.DiasAnticipacion == 15
            && a.Origen == OrigenAlerta.AUTOMATICA);
        Assert.Contains(db.Alertas, a =>
            a.IdUsuario == worker.IdUsuario
            && a.TipoAlerta == TipoAlerta.EMAIL
            && a.DiasAnticipacion == 15);
        Assert.Single(factory.EmailService.Alertas);
    }

    [Fact]
    public async Task NoDuplicaAlReejecutar()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
        var worker = factory.SeedWorker("13131313");
        factory.SeedDocumento(
            worker.IdUsuario,
            tipo.IdTipoDocumento,
            ZonaHoraria.Hoy().AddDays(15));

        await EjecutarAsync(factory);
        await EjecutarAsync(factory);

        using var db = factory.GetDbContext();
        Assert.Single(db.Alertas.Where(a =>
            a.IdUsuario == worker.IdUsuario && a.TipoAlerta == TipoAlerta.PUSH));
        Assert.Single(db.Alertas.Where(a =>
            a.IdUsuario == worker.IdUsuario && a.TipoAlerta == TipoAlerta.EMAIL));
        Assert.Single(factory.EmailService.Alertas);
    }

    [Fact]
    public async Task NoDuplicaConEjecucionesConcurrentes()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
        var worker = factory.SeedWorker("18181818");
        factory.SeedDocumento(
            worker.IdUsuario,
            tipo.IdTipoDocumento,
            ZonaHoraria.Hoy().AddDays(15));

        await Task.WhenAll(EjecutarAsync(factory), EjecutarAsync(factory));

        using var db = factory.GetDbContext();
        Assert.Single(db.Alertas.Where(a =>
            a.IdUsuario == worker.IdUsuario && a.TipoAlerta == TipoAlerta.PUSH));
        Assert.Single(db.Alertas.Where(a =>
            a.IdUsuario == worker.IdUsuario && a.TipoAlerta == TipoAlerta.EMAIL));
    }

    [Fact]
    public async Task CatchUpGeneraSoloElUmbralMasUrgente()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
        var worker = factory.SeedWorker("14141414");
        factory.SeedDocumento(
            worker.IdUsuario,
            tipo.IdTipoDocumento,
            ZonaHoraria.Hoy().AddDays(6));

        await EjecutarAsync(factory);

        using var db = factory.GetDbContext();
        var alerta = db.Alertas.Single(a =>
            a.IdUsuario == worker.IdUsuario && a.TipoAlerta == TipoAlerta.PUSH);
        Assert.Equal(7, alerta.DiasAnticipacion);
        Assert.DoesNotContain(db.Alertas, a =>
            a.IdUsuario == worker.IdUsuario && a.DiasAnticipacion == 15);
    }

    [Fact]
    public async Task ActualizaEstadoDelDocumento()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
        var worker = factory.SeedWorker("15151515");
        var documento = factory.SeedDocumento(
            worker.IdUsuario,
            tipo.IdTipoDocumento,
            ZonaHoraria.Hoy().AddDays(10));

        await EjecutarAsync(factory);

        using var db = factory.GetDbContext();
        Assert.Equal(
            EstadoDocumento.PROXIMO,
            db.Documentos.Single(d => d.IdDocumento == documento.IdDocumento).Estado);
    }

    [Fact]
    public async Task NoGeneraParaUsuarioInactivo()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
        var worker = factory.SeedWorker("16161616", activo: false);
        factory.SeedDocumento(
            worker.IdUsuario,
            tipo.IdTipoDocumento,
            ZonaHoraria.Hoy().AddDays(15));

        var resultado = await EjecutarAsync(factory);

        Assert.Equal(0, resultado.AlertasCreadas);
        using var db = factory.GetDbContext();
        Assert.DoesNotContain(db.Alertas, a => a.IdUsuario == worker.IdUsuario);
    }

    [Fact]
    public async Task RespetaOptOutDeEmail()
    {
        using var factory = new ApiFactory();
        var tipo = factory.SeedTipo("Examen Médico", obligatorio: true, diasAviso: 15);
        var worker = factory.SeedWorker("17171717", recibirAlertasEmail: false);
        factory.SeedDocumento(
            worker.IdUsuario,
            tipo.IdTipoDocumento,
            ZonaHoraria.Hoy().AddDays(15));

        await EjecutarAsync(factory);

        using var db = factory.GetDbContext();
        Assert.Contains(db.Alertas, a =>
            a.IdUsuario == worker.IdUsuario && a.TipoAlerta == TipoAlerta.PUSH);
        Assert.DoesNotContain(db.Alertas, a =>
            a.IdUsuario == worker.IdUsuario && a.TipoAlerta == TipoAlerta.EMAIL);
        Assert.Empty(factory.EmailService.Alertas);
    }
}
