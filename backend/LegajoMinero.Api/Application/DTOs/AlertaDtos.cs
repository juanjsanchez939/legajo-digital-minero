using System.ComponentModel.DataAnnotations;
using LegajoMinero.Api.Domain.Enums;

namespace LegajoMinero.Api.Application.DTOs;

public sealed class RevisarDocumentoRequest
{
    [Required(ErrorMessage = "El estado de revisión es obligatorio.")]
    public EstadoRevision? EstadoRevision { get; set; }

    [StringLength(500)]
    public string? ObservacionRrhh { get; set; }
}

public sealed class NotificarTrabajadorRequest
{
    [Required(ErrorMessage = "El mensaje es obligatorio.")]
    [StringLength(1000)]
    public string Mensaje { get; set; } = string.Empty;

    public int? IdDocumento { get; set; }
}

public sealed record AlertaResponse(
    int IdAlerta,
    string Tipo,
    string Mensaje,
    DateTime FechaEnvio,
    DateTime? FechaLeida,
    int? IdDocumento,
    string? DocumentoNombre);

public sealed record MisAlertasResponse(
    int SinLeer,
    IReadOnlyList<AlertaResponse> Alertas);
