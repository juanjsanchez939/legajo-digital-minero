using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;
using LegajoMinero.Api.Domain.Services;

namespace LegajoMinero.Tests;

public class LegajoCalculatorTests
{
    private static readonly DateOnly Hoy = new(2026, 12, 10);

    private static TipoDocumento Tipo(
        int id,
        bool obligatorio = true,
        int diasAviso = 15) =>
        new()
        {
            IdTipoDocumento = id,
            Nombre = $"Tipo {id}",
            Obligatorio = obligatorio,
            DiasAviso = diasAviso,
            Activo = true
        };

    private static Documento Documento(
        int id,
        int idTipo,
        DateOnly? vencimiento,
        EstadoRevision revision = EstadoRevision.VALIDADO) =>
        new()
        {
            IdDocumento = id,
            IdUsuario = 1,
            IdTipoDocumento = idTipo,
            SubidoPorId = 1,
            NombreArchivo = "archivo.pdf",
            RutaArchivo = "archivo.pdf",
            TieneVencimiento = vencimiento is not null,
            FechaVencimiento = vencimiento,
            EstadoRevision = revision
        };

    [Fact]
    public void CalculaVerdeConObligatorioVigente()
    {
        var tipos = new[] { Tipo(1) };
        var documentos = new[] { Documento(10, 1, Hoy.AddDays(30)) };

        var estado = LegajoCalculator.Calcular(Hoy, true, tipos, documentos);

        Assert.Equal(EstadoVerificado.VERDE, estado.Semaforo);
        Assert.Equal(1, estado.Contadores.Vigentes);
        Assert.Equal(0, estado.Contadores.Faltantes);
    }

    [Fact]
    public void CalculaRojoSiFaltaUnObligatorio()
    {
        var tipos = new[] { Tipo(1), Tipo(2, obligatorio: false) };

        var estado = LegajoCalculator.Calcular(Hoy, true, tipos, []);

        Assert.Equal(EstadoVerificado.ROJO, estado.Semaforo);
        Assert.Equal(1, estado.Contadores.Faltantes);
        Assert.Single(estado.DocumentosFaltantes);
        Assert.Equal(1, estado.DocumentosFaltantes[0].IdTipoDocumento);
    }

    [Fact]
    public void CalculaRojoSiElTrabajadorEstaInactivo()
    {
        var tipos = new[] { Tipo(1) };
        var documentos = new[] { Documento(10, 1, Hoy.AddDays(30)) };

        var estado = LegajoCalculator.Calcular(Hoy, false, tipos, documentos);

        Assert.Equal(EstadoVerificado.ROJO, estado.Semaforo);
        Assert.Equal(SemaforoCalculator.MotivoInactivo, estado.Motivo);
    }

    [Fact]
    public void CalculaRojoSiHayUnDocumentoObservado()
    {
        var tipos = new[] { Tipo(1) };
        var documentos = new[]
        {
            Documento(10, 1, Hoy.AddDays(30), EstadoRevision.OBSERVADO)
        };

        var estado = LegajoCalculator.Calcular(Hoy, true, tipos, documentos);

        Assert.Equal(EstadoVerificado.ROJO, estado.Semaforo);
        Assert.Equal(1, estado.Contadores.Observados);
    }

    [Fact]
    public void CalculaAmarilloSiElDocumentoEstaProximo()
    {
        var tipos = new[] { Tipo(1, diasAviso: 15) };
        var documentos = new[] { Documento(10, 1, Hoy.AddDays(10)) };

        var estado = LegajoCalculator.Calcular(Hoy, true, tipos, documentos);

        Assert.Equal(EstadoVerificado.AMARILLO, estado.Semaforo);
        Assert.Equal(1, estado.Contadores.Proximos);
    }

    [Fact]
    public void CalculaContadoresPorVencimientoYRevision()
    {
        var tipos = new[] { Tipo(1), Tipo(2) };
        var documentos = new[]
        {
            Documento(10, 1, Hoy.AddDays(30)),
            Documento(11, 2, Hoy.AddDays(5)),
            Documento(12, 1, Hoy.AddDays(-1)),
            Documento(13, 2, Hoy.AddDays(30), EstadoRevision.PENDIENTE),
            Documento(14, 1, Hoy.AddDays(30), EstadoRevision.OBSERVADO)
        };

        var estado = LegajoCalculator.Calcular(Hoy, true, tipos, documentos);

        Assert.Equal(3, estado.Contadores.Vigentes);
        Assert.Equal(1, estado.Contadores.Proximos);
        Assert.Equal(1, estado.Contadores.Vencidos);
        Assert.Equal(1, estado.Contadores.Pendientes);
        Assert.Equal(1, estado.Contadores.Observados);
        Assert.Equal(0, estado.Contadores.Faltantes);
    }

    [Fact]
    public void IgnoraDocumentosDeTiposInactivos()
    {
        var tipos = Array.Empty<TipoDocumento>();
        var documentos = new[] { Documento(10, 99, Hoy.AddDays(-100)) };

        var estado = LegajoCalculator.Calcular(Hoy, true, tipos, documentos);

        Assert.Equal(EstadoVerificado.VERDE, estado.Semaforo);
        Assert.Equal(0, estado.Contadores.Vencidos);
        Assert.Empty(estado.Documentos);
    }

    [Fact]
    public void DevuelveLosDocumentosActivosConSuEstado()
    {
        var tipos = new[] { Tipo(1) };
        var documentos = new[] { Documento(10, 1, Hoy.AddDays(-1)) };

        var estado = LegajoCalculator.Calcular(Hoy, true, tipos, documentos);

        var documento = Assert.Single(estado.Documentos);
        Assert.Equal(10, documento.Documento.IdDocumento);
        Assert.Equal(EstadoDocumento.VENCIDO, documento.Estado);
    }
}
