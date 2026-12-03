using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Domain.Services;

namespace LegajoMinero.Tests;

public class SemaforoCalculatorTests
{
    private static readonly DateOnly Hoy = new(2026, 12, 2);

    private static TipoDocumento Tipo(int id = 1, bool obligatorio = true, int diasAviso = 15) =>
        new() { IdTipoDocumento = id, Nombre = $"Tipo {id}", Obligatorio = obligatorio, DiasAviso = diasAviso, Activo = true };

    private static Documento Doc(TipoDocumento tipo, bool tieneVencimiento, DateOnly? vence,
        EstadoRevision revision = EstadoRevision.VALIDADO) =>
        new()
        {
            IdDocumento = tipo.IdTipoDocumento,
            IdTipoDocumento = tipo.IdTipoDocumento,
            TipoDocumento = tipo,
            TieneVencimiento = tieneVencimiento,
            FechaVencimiento = vence,
            EstadoRevision = revision
        };

    [Theory]
    [InlineData(false, null, EstadoDocumento.VIGENTE)]                 // sin vencimiento
    [InlineData(true, "2026-12-01", EstadoDocumento.VENCIDO)]          // ayer
    [InlineData(true, "2026-12-02", EstadoDocumento.PROXIMO)]          // hoy (borde)
    [InlineData(true, "2026-12-17", EstadoDocumento.PROXIMO)]          // hoy + diasAviso (borde)
    [InlineData(true, "2026-12-18", EstadoDocumento.VIGENTE)]          // hoy + diasAviso + 1
    public void CalcularEstadoDocumento_RespetaBordes(bool tiene, string? vence, EstadoDocumento esperado)
    {
        var fecha = vence is null ? (DateOnly?)null : DateOnly.Parse(vence);
        Assert.Equal(esperado, SemaforoCalculator.CalcularEstadoDocumento(Hoy, tiene, fecha, 15));
    }

    [Fact]
    public void Inactivo_EsRojo_AunqueTodoEsteVigente()
    {
        var tipo = Tipo();
        var resultado = SemaforoCalculator.CalcularSemaforoGeneral(Hoy, false, [tipo], [Doc(tipo, false, null)]);
        Assert.Equal(SemaforoCalculator.Rojo, resultado.Semaforo);
        Assert.Equal(SemaforoCalculator.MotivoInactivo, resultado.Motivo);
    }

    [Fact]
    public void FaltaObligatorio_EsRojo()
    {
        var tipo = Tipo();
        var resultado = SemaforoCalculator.CalcularSemaforoGeneral(Hoy, true, [tipo], []);
        Assert.Equal(SemaforoCalculator.Rojo, resultado.Semaforo);
        Assert.Equal(SemaforoCalculator.MotivoFaltantes, resultado.Motivo);
    }

    [Fact]
    public void Vencido_EsRojo()
    {
        var tipo = Tipo();
        var resultado = SemaforoCalculator.CalcularSemaforoGeneral(Hoy, true, [tipo], [Doc(tipo, true, Hoy.AddDays(-1))]);
        Assert.Equal(SemaforoCalculator.Rojo, resultado.Semaforo);
    }

    [Fact]
    public void Observado_EsRojo()
    {
        var tipo = Tipo();
        var resultado = SemaforoCalculator.CalcularSemaforoGeneral(
            Hoy, true, [tipo], [Doc(tipo, false, null, EstadoRevision.OBSERVADO)]);
        Assert.Equal(SemaforoCalculator.Rojo, resultado.Semaforo);
    }

    [Fact]
    public void Proximo_EsAmarillo()
    {
        var tipo = Tipo();
        var resultado = SemaforoCalculator.CalcularSemaforoGeneral(Hoy, true, [tipo], [Doc(tipo, true, Hoy.AddDays(5))]);
        Assert.Equal(SemaforoCalculator.Amarillo, resultado.Semaforo);
    }

    [Fact]
    public void Pendiente_EsAmarillo()
    {
        var tipo = Tipo();
        var resultado = SemaforoCalculator.CalcularSemaforoGeneral(
            Hoy, true, [tipo], [Doc(tipo, false, null, EstadoRevision.PENDIENTE)]);
        Assert.Equal(SemaforoCalculator.Amarillo, resultado.Semaforo);
    }

    [Fact]
    public void TodoVigenteYValidado_EsVerde()
    {
        var tipo = Tipo();
        var resultado = SemaforoCalculator.CalcularSemaforoGeneral(Hoy, true, [tipo], [Doc(tipo, true, Hoy.AddDays(60))]);
        Assert.Equal(SemaforoCalculator.Verde, resultado.Semaforo);
        Assert.Null(resultado.Motivo);
    }

    [Fact]
    public void DocumentoDeTipoInactivo_NoAfecta()
    {
        var activo = Tipo(1);
        var inactivo = Tipo(2);
        inactivo.Activo = false;
        var docVencidoDeTipoInactivo = Doc(inactivo, true, Hoy.AddDays(-30));
        var resultado = SemaforoCalculator.CalcularSemaforoGeneral(
            Hoy, true, [activo], [Doc(activo, false, null), docVencidoDeTipoInactivo]);
        Assert.Equal(SemaforoCalculator.Verde, resultado.Semaforo);
    }
}
