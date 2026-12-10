using LegajoMinero.Api.Application.Interfaces;
using LegajoMinero.Api.Application.Options;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Options;
using MimeKit;

namespace LegajoMinero.Api.Infrastructure.Email;

public sealed class SmtpEmailService : IEmailService
{
    private readonly EmailOptions _options;
    private readonly ILogger<SmtpEmailService> _logger;

    public SmtpEmailService(IOptions<EmailOptions> options, ILogger<SmtpEmailService> logger)
    {
        _options = options.Value;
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
        var host = _options.SmtpHost;
        if (string.IsNullOrWhiteSpace(host))
        {
            _logger.LogWarning("Email:SmtpHost no está configurado; se omite el envío a {Email}.", email);
            return;
        }

        var from = string.IsNullOrWhiteSpace(_options.From)
            ? "no-reply@legajominero.com.ar"
            : _options.From;
        var port = _options.SmtpPort;
        var enableSsl = _options.EnableSsl;
        var user = _options.SmtpUser;
        var password = _options.SmtpPassword;

        var message = new MimeMessage();
        message.From.Add(MailboxAddress.Parse(from));
        message.To.Add(MailboxAddress.Parse(email));
        message.Subject = asunto;
        message.Body = new TextPart("plain") { Text = mensaje };

        using var client = new SmtpClient();
        var socketOptions = enableSsl ? SecureSocketOptions.StartTls : SecureSocketOptions.None;
        await client.ConnectAsync(host, port, socketOptions, cancellationToken);

        if (!string.IsNullOrWhiteSpace(user))
        {
            await client.AuthenticateAsync(user, password, cancellationToken);
        }

        await client.SendAsync(new MailKit.SendRequest(message), cancellationToken);
        await client.DisconnectAsync(true, cancellationToken);
    }
}
