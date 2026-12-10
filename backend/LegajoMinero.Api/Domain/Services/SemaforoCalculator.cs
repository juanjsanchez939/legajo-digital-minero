using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;

namespace LegajoMinero.Api.Domain.Services;

public sealed record SemaforoResultado(EstadoVerificado Semaforo, string? Motivo);

public static class SemaforoCalculator
{
    public const EstadoVerificado Rojo = EstadoVerificado.ROJO;
    public const EstadoVerificado Amarillo = EstadoVerificado.AMARILLO;
    public const EstadoVerificado Verde = EstadoVerificado.VERDE;

    public const string MotivoInactivo = "TRABAJADOR INACTIVO / NO HABILITADO";
    public const string MotivoFaltantes = "FALTAN DOCUMENTOS OBLIGATORIOS";
    public const string MotivoVencidos = "HAY DOCUMENTOS VENCIDOS U OBSERVADOS";
    public const string MotivoProximos = "HAY DOCUMENTOS PRÓXIMOS A VENCER O PENDIENTES DE REVISIÓN";

    public static EstadoDocumento CalcularEstadoDocumento(
        DateOnly hoy,
        bool tieneVencimiento,
        DateOnly? fechaVencimiento,
        int diasAviso)
    {
        if (!tieneVencimiento || fechaVencimiento is null)
        {
            return EstadoDocumento.VIGENTE;
        }

        if (fechaVencimiento.Value < hoy)
        {
            return EstadoDocumento.VENCIDO;
        }

        return fechaVencimiento.Value.DayNumber - hoy.DayNumber <= diasAviso
            ? EstadoDocumento.PROXIMO
            : EstadoDocumento.VIGENTE;
    }

    public static SemaforoResultado CalcularSemaforoGeneral(
        DateOnly hoy,
        bool usuarioActivo,
        IReadOnlyCollection<TipoDocumento> tiposActivos,
        IReadOnlyCollection<Documento> documentos)
    {
        var tiposPorId = tiposActivos.ToDictionary(t => t.IdTipoDocumento);
        var docsActivos = documentos
            .Where(d => tiposPorId.ContainsKey(d.IdTipoDocumento))
            .ToList();

        if (!usuarioActivo)
        {
            return new SemaforoResultado(Rojo, MotivoInactivo);
        }

        var faltaObligatorio = tiposActivos.Any(t =>
            t.Obligatorio && docsActivos.All(d => d.IdTipoDocumento != t.IdTipoDocumento));

        if (faltaObligatorio)
        {
            return new SemaforoResultado(Rojo, MotivoFaltantes);
        }

        var evaluados = docsActivos
            .Select(d => new
            {
                Documento = d,
                Estado = CalcularEstadoDocumento(
                    hoy,
                    d.TieneVencimiento,
                    d.FechaVencimiento,
                    tiposPorId[d.IdTipoDocumento].DiasAviso)
            })
            .ToList();

        if (evaluados.Any(x =>
                x.Estado == EstadoDocumento.VENCIDO
                || x.Documento.EstadoRevision == EstadoRevision.OBSERVADO))
        {
            return new SemaforoResultado(Rojo, MotivoVencidos);
        }

        if (evaluados.Any(x =>
                x.Estado == EstadoDocumento.PROXIMO
                || x.Documento.EstadoRevision == EstadoRevision.PENDIENTE))
        {
            return new SemaforoResultado(Amarillo, MotivoProximos);
        }

        return new SemaforoResultado(Verde, null);
    }
}
