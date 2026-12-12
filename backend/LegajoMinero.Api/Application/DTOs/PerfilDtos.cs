using System.ComponentModel.DataAnnotations;

namespace LegajoMinero.Api.Application.DTOs;

public sealed record PerfilUsuarioResponse(
    int IdUsuario,
    string NombreCompleto,
    string Dni,
    string Email,
    string Telefono,
    string? Especialidad,
    string? FotoPerfilUrl,
    bool RecibirAlertasEmail,
    string Rol,
    Guid QrToken,
    bool Activo);

public sealed class ActualizarPerfilRequest
{
    [Required(ErrorMessage = "El nombre completo es obligatorio.")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "El nombre debe tener entre 3 y 100 caracteres.")]
    public string NombreCompleto { get; set; } = string.Empty;

    [Required(ErrorMessage = "El teléfono es obligatorio.")]
    [RegularExpression(@"^[0-9+\-\s()]{6,20}$", ErrorMessage = "El teléfono no tiene un formato válido.")]
    public string Telefono { get; set; } = string.Empty;

    [StringLength(50)]
    public string? Especialidad { get; set; }

    public bool RecibirAlertasEmail { get; set; } = true;
}

public sealed class CambiarContrasenaRequest
{
    [Required(ErrorMessage = "La contraseña actual es obligatoria.")]
    public string ContrasenaActual { get; set; } = string.Empty;

    [Required(ErrorMessage = "La nueva contraseña es obligatoria.")]
    [MinLength(8, ErrorMessage = "La contraseña debe tener al menos 8 caracteres.")]
    public string NuevaContrasena { get; set; } = string.Empty;
}

public sealed record FotoPerfilResponse(string FotoPerfilUrl);
