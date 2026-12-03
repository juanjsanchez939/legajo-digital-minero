namespace LegajoMinero.Api.Application.DTOs;

public sealed record TipoDocumentoResponse(
    int IdTipoDocumento,
    string Nombre,
    string? Descripcion,
    bool Obligatorio,
    int DiasAviso);
