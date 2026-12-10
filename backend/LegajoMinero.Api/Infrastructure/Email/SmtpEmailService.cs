using System.Net;
using System.Net.Mail;
using LegajoMinero.Api.Application.Interfaces;

namespace LegajoMinero.Api.Infrastructure.Email;

public sealed class SmtpEmailService : IEmailService
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<SmtpEmailService> _logger;

    public SmtpEmailService(IConfiguration configuration, ILogger<SmtpEmailService> logger)
    {
        _configuration = configuration;
        _logger = logger;
    }

    public Task SendPasswordResetAsync(
        string email,
        string link,
        CancellationToken cancellationToken = default) =>
        EnviarAsync(
            email,
            "Recuperación de contraseña - Legajo Minero",
            $"Ingresá al siguiente enlace para restablecer tu contraseña: {link}",
            cancellationToken);

    public Task SendAlertaAsync(
        string email,
        string asunto,
        string mensaje,
        CancellationToken cancellationToken = default) =>
        EnviarAsync(email, asunto, mensaje, cancellationToken);

    private async Task EnviarAsync(
        string email,
        string asunto,
        string mensaje,
        CancellationToken cancellationToken)
    {
        var host = _configuration["Email:SmtpHost"];
        if (string.IsNullOrWhiteSpace(host))
        {
            _logger.LogWarning("Email:SmtpHost no está configurado; se omite el envío a {Email}.", email);
            return;
        }

        var from = _configuration["Email:From"] ?? "no-reply@legajominero.com.ar";
        var port = _configuration.GetValue("Email:SmtpPort", 587);
        var enableSsl = _configuration.GetValue("Email:EnableSsl", true);
        var user = _configuration["Email:SmtpUser"];
        var password = _configuration["Email:SmtpPassword"];

        using var message = new MailMessage(from, email, asunto, mensaje);
        using var client = new SmtpClient(host, port)
        {
            EnableSsl = enableSsl
        };

        if (!string.IsNullOrWhiteSpace(user))
        {
            client.Credentials = new NetworkCredential(user, password);
        }

        await client.SendMailAsync(message, cancellationToken);
    }
}
