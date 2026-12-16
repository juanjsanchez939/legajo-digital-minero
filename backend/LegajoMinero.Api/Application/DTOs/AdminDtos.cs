using System.ComponentModel.DataAnnotations;
using LegajoMinero.Api.Domain.Enums;

namespace LegajoMinero.Api.Application.DTOs;

public sealed class PadronQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 25;
    public EstadoVerificado? EstadoSemaforo { get; set; }
    public string? Busqueda { get; set; }
    public bool? Activo { get; set; }
    public bool? PendientesRevision { get; set; }
}

public sealed record TipoDocumentoAdminResponse(
    int IdTipoDocumento,
    string Nombre,
    string? Descripcion,
    bool Obligatorio,
    int DiasAviso,
    bool Activo);

public sealed record ContadoresDocumentosResponse(
    int Vigentes,
    int Proximos,
    int Vencidos,
    int Pendientes,
    int Observados,
    int Faltantes);

public sealed record TrabajadorPadronResponse(
    int IdUsuario,
    string NombreCompleto,
    string Dni,
    string? Especialidad,
    string Email,
    string Telefono,
    bool Activo,
    string Rol,
    string Semaforo,
    string? Motivo,
    ContadoresDocumentosResponse Contadores,
    DateTime? UltimoAcceso);

public sealed record PadronMetricasResponse(
    int Total,
    int TotalVerde,
    int TotalAmarillo,
    int TotalRojo,
    int TotalInactivos);

public sealed record PadronResponse(
    IReadOnlyList<TrabajadorPadronResponse> Items,
    int Page,
    int PageSize,
    int TotalItems,
    PadronMetricasResponse Metricas);

public sealed record VerificacionResumenResponse(
    int IdVerificacion,
    string Metodo,
    string EstadoVerificado,
    DateTime FechaVerificacion,
    int? IdDocumento,
    string? DocumentoNombre,
    string? VerificadorNombre,
    string? IpVerificador);

public sealed record LegajoDetalleResponse(
    int IdUsuario,
    string NombreCompleto,
    string Dni,
    string Email,
    string Telefono,
    string? Especialidad,
    bool Activo,
    string Rol,
    DateTime FechaRegistro,
    DateTime? UltimoAcceso,
    string Semaforo,
    string? Motivo,
    ContadoresDocumentosResponse Contadores,
    IReadOnlyList<DocumentoResponse> Documentos,
    IReadOnlyList<TipoDocumentoResponse> DocumentosFaltantes,
    IReadOnlyList<VerificacionResumenResponse> UltimasVerificaciones);

public sealed class CrearAdminRequest
{
    [Required]
    [StringLength(100)]
    public string NombreCompleto { get; set; } = string.Empty;

    [Required]
    [StringLength(20)]
    public string Dni { get; set; } = string.Empty;

    [Required]
    [EmailAddress]
    [StringLength(100)]
    public string Email { get; set; } = string.Empty;

    [Required]
    [StringLength(30)]
    public string Telefono { get; set; } = string.Empty;

    [StringLength(50)]
    public string? Especialidad { get; set; }

    [Required]
    [MinLength(8)]
    public string Contrasena { get; set; } = string.Empty;
}

public sealed record AdminCreadoResponse(int IdUsuario, string Email, string Rol);

public sealed class CrearTrabajadorRequest
{
    [Required]
    [StringLength(100, MinimumLength = 3)]
    public string NombreCompleto { get; set; } = string.Empty;

    [Required]
    [RegularExpression(@"^\d{7,8}$", ErrorMessage = "El DNI debe tener 7 u 8 dígitos.")]
    public string Dni { get; set; } = string.Empty;

    [Required]
    [EmailAddress]
    [StringLength(100)]
    public string Email { get; set; } = string.Empty;

    [Required]
    [StringLength(30, MinimumLength = 6)]
    public string Telefono { get; set; } = string.Empty;

    [StringLength(50)]
    public string? Especialidad { get; set; }

    [MinLength(8, ErrorMessage = "La contraseña debe tener al menos 8 caracteres.")]
    public string? Contrasena { get; set; }
}

public sealed record TrabajadorCreadoResponse(
    int IdUsuario,
    string NombreCompleto,
    string Dni,
    string Email,
    string Rol,
    string ContrasenaInicial);

public sealed class CambiarRolRequest
{
    [Required]
    public RolUsuario? Rol { get; set; }
}

public sealed class CambiarEstadoLaboralRequest
{
    public bool Activo { get; set; }
}

public sealed record ResetPasswordResponse(
    int IdUsuario,
    string Email,
    string ContrasenaTemporal);

public sealed record CsvFileResponse(byte[] Contenido, string NombreArchivo);

public sealed record AdminResult<T>(
    T? Data,
    int StatusCode,
    string? Title = null,
    string? Error = null)
{
    public static AdminResult<T> Ok(T data, int statusCode = 200) => new(data, statusCode);

    public static AdminResult<T> Fail(int statusCode, string error, string? title = null) =>
        new(default, statusCode, title, error);
}
