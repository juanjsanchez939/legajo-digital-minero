using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Http;

namespace LegajoMinero.Api.Application.DTOs;

public sealed record TipoDocumentoResponse(
    int IdTipoDocumento,
    string Nombre,
    string? Descripcion,
    bool Obligatorio,
    int DiasAviso);

public sealed class CargarDocumentoRequest
{
    [Required(ErrorMessage = "El tipo de documento es obligatorio.")]
    public int IdTipoDocumento { get; set; }

    public bool TieneVencimiento { get; set; } = true;

    public string? FechaVencimiento { get; set; }

    [StringLength(500)]
    public string? Descripcion { get; set; }

    [Required(ErrorMessage = "El archivo es obligatorio.")]
    public IFormFile Archivo { get; set; } = null!;
}

public sealed class ReemplazarDocumentoRequest
{
    public IFormFile? Archivo { get; set; }

    public bool? TieneVencimiento { get; set; }

    public string? FechaVencimiento { get; set; }

    [StringLength(500)]
    public string? Descripcion { get; set; }
}

public sealed record DocumentoResponse(
    int IdDocumento,
    int IdTipoDocumento,
    string TipoNombre,
    bool Obligatorio,
    string? Descripcion,
    bool TieneVencimiento,
    DateOnly? FechaVencimiento,
    string Estado,
    string EstadoRevision,
    string? ObservacionRrhh,
    string NombreArchivo,
    DateTime FechaActualizacion);

public sealed record DocumentoResult(
    DocumentoResponse? Data,
    int StatusCode,
    string? Title = null,
    string? Error = null)
{
    public static DocumentoResult Ok(DocumentoResponse data, int statusCode = 200) =>
        new(data, statusCode, null, null);

    public static DocumentoResult Fail(int statusCode, string error, string? title = null) =>
        new(null, statusCode, title, error);
}

public sealed record ArchivoDescarga(
    Stream Stream,
    string ContentType,
    string NombreArchivo);

public sealed record ArchivoResult(
    ArchivoDescarga? Data,
    int StatusCode,
    string? Title = null,
    string? Error = null);

public sealed record DashboardResponse(
    string Semaforo,
    string? Motivo,
    int Vigentes,
    int Proximos,
    int Vencidos,
    int Pendientes,
    int Observados,
    int Faltantes,
    IReadOnlyList<DocumentoResponse> Documentos,
    IReadOnlyList<TipoDocumentoResponse> DocumentosFaltantes,
    DateTime FechaSincronizacionUtc);

public sealed class CrearTipoDocumentoRequest
{
    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(100)]
    public string Nombre { get; set; } = string.Empty;

    [StringLength(255)]
    public string? Descripcion { get; set; }

    public bool Obligatorio { get; set; } = true;

    [Range(0, 365)]
    public int DiasAviso { get; set; } = 15;
}

public sealed class ActualizarTipoDocumentoRequest
{
    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(100)]
    public string Nombre { get; set; } = string.Empty;

    [StringLength(255)]
    public string? Descripcion { get; set; }

    public bool Obligatorio { get; set; } = true;

    [Range(0, 365)]
    public int DiasAviso { get; set; } = 15;
}

public sealed class CambiarActivoTipoDocumentoRequest
{
    public bool Activo { get; set; }
}
