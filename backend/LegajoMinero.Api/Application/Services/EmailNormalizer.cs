namespace LegajoMinero.Api.Application.Services;

internal static class EmailNormalizer
{
    public static string Normalize(string email) => email.Trim().ToLowerInvariant();
}
