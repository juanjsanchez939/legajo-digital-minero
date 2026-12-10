using System.Globalization;

namespace LegajoMinero.Api.Application.Services;

public static class DocumentoFecha
{
    public static (bool Ok, DateOnly? Fecha, string? Error) Parsear(
        DateOnly hoy,
        bool tieneVencimiento,
        string? fechaRaw)
    {
        if (!tieneVencimiento)
        {
            return (true, null, null);
        }

        if (string.IsNullOrWhiteSpace(fechaRaw)
            || !DateOnly.TryParseExact(
                fechaRaw.Trim(),
                "yyyy-MM-dd",
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out var fecha))
        {
            return (false, null, "La fecha de vencimiento es obligatoria (formato AAAA-MM-DD).");
        }

        if (fecha < hoy)
        {
            return (false, null, "La fecha de vencimiento debe ser hoy o posterior.");
        }

        return (true, fecha, null);
    }
}
