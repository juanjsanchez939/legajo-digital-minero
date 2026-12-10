namespace LegajoMinero.Api.Application.DTOs;

public sealed class PadronQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 25;
    public string? EstadoSemaforo { get; set; }
    public string? Busqueda { get; set; }
    public bool? Activo { get; set; }
}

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
