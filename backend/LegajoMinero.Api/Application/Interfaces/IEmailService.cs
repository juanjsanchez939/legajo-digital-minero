namespace LegajoMinero.Api.Application.Interfaces;

public interface IEmailService
{
    Task SendPasswordResetAsync(
        string email,
        string link,
        CancellationToken cancellationToken = default);

    Task SendAlertaAsync(
        string email,
        string asunto,
        string mensaje,
        CancellationToken cancellationToken = default);
}
