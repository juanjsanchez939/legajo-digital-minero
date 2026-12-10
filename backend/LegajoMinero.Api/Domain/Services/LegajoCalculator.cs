using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Enums;

namespace LegajoMinero.Api.Domain.Services;

public sealed record ContadoresLegajo(
    int Vigentes,
    int Proximos,
    int Vencidos,
    int Pendientes,
    int Observados,
    int Faltantes);

public sealed record DocumentoEnLegajo(
    Documento Documento,
    EstadoDocumento Estado);

public sealed record LegajoEstado(
    EstadoVerificado Semaforo,
    string? Motivo,
    ContadoresLegajo Contadores,
    IReadOnlyList<TipoDocumento> DocumentosFaltantes,
    IReadOnlyList<DocumentoEnLegajo> Documentos);

public static class LegajoCalculator
{
    public static LegajoEstado Calcular(
        DateOnly hoy,
        bool usuarioActivo,
        IReadOnlyCollection<TipoDocumento> tiposActivos,
        IReadOnlyCollection<Documento> documentos)
    {
        var tiposPorId = tiposActivos.ToDictionary(t => t.IdTipoDocumento);
        var documentosActivos = documentos
            .Where(d => tiposPorId.ContainsKey(d.IdTipoDocumento))
            .ToList();

        var semaforo = SemaforoCalculator.CalcularSemaforoGeneral(
            hoy,
            usuarioActivo,
            tiposActivos,
            documentosActivos);

        var documentosConEstado = documentosActivos
            .Select(d => new DocumentoEnLegajo(
                d,
                SemaforoCalculator.CalcularEstadoDocumento(
                    hoy,
                    d.TieneVencimiento,
                    d.FechaVencimiento,
                    tiposPorId[d.IdTipoDocumento].DiasAviso)))
            .ToList();

        var faltantes = tiposActivos
            .Where(t => t.Obligatorio
                && documentosActivos.All(d => d.IdTipoDocumento != t.IdTipoDocumento))
            .ToList();

        var contadores = new ContadoresLegajo(
            documentosConEstado.Count(d => d.Estado == EstadoDocumento.VIGENTE),
            documentosConEstado.Count(d => d.Estado == EstadoDocumento.PROXIMO),
            documentosConEstado.Count(d => d.Estado == EstadoDocumento.VENCIDO),
            documentosActivos.Count(d => d.EstadoRevision == EstadoRevision.PENDIENTE),
            documentosActivos.Count(d => d.EstadoRevision == EstadoRevision.OBSERVADO),
            faltantes.Count);

        return new LegajoEstado(
            Enum.Parse<EstadoVerificado>(semaforo.Semaforo),
            semaforo.Motivo,
            contadores,
            faltantes,
            documentosConEstado);
    }
}
