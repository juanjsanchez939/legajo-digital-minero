namespace LegajoMinero.Api.Application.DTOs;

public sealed record BackupResponse(
    int IdBackup,
    DateTime FechaBackup,
    decimal TamanoMb,
    string TipoBackup,
    bool Exitoso,
    string NombreArchivo);
