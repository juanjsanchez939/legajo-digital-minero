using LegajoMinero.Api.Application.DTOs;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Domain.Services;

namespace LegajoMinero.Api.Application.Services;

public static class DocumentoMapper
{
    public static DocumentoResponse Map(Documento documento, DateOnly hoy)
    {
        var estado = SemaforoCalculator.CalcularEstadoDocumento(
            hoy,
            documento.TieneVencimiento,
            documento.FechaVencimiento,
            documento.TipoDocumento.DiasAviso);

        return new DocumentoResponse(
            documento.IdDocumento,
            documento.IdTipoDocumento,
            documento.TipoDocumento.Nombre,
            documento.TipoDocumento.Obligatorio,
            documento.Descripcion,
            documento.TieneVencimiento,
            documento.FechaVencimiento,
            estado.ToString(),
            documento.EstadoRevision.ToString(),
            documento.ObservacionRrhh,
            documento.NombreArchivo,
            documento.FechaActualizacion);
    }
}
