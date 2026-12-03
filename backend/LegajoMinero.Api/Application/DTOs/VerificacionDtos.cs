namespace LegajoMinero.Api.Application.DTOs;

public sealed record QrResponse(Guid QrToken, string UrlVerificacion);

public sealed record DocumentoVerificacionResponse(
    string TipoNombre,
    string EstadoVigencia,
    string EstadoRevision,
    DateOnly? FechaVencimiento);

public sealed record VerificacionResponse(
    string NombreCompleto,
    string DniEnmascarado,
    string? Especialidad,
    string? FotoPerfilUrl,
    bool Activo,
    string SemaforoGeneral,
    string? Motivo,
    DateTime FechaHoraConsultaUtc,
    IReadOnlyList<DocumentoVerificacionResponse> Documentos);
