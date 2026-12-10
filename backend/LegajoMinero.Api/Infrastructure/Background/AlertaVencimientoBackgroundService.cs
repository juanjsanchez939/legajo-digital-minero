using LegajoMinero.Api.Application.Services;

namespace LegajoMinero.Api.Infrastructure.Background;

public sealed class AlertaVencimientoBackgroundService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<AlertaVencimientoBackgroundService> _logger;

    public AlertaVencimientoBackgroundService(
        IServiceScopeFactory scopeFactory,
        IConfiguration configuration,
        ILogger<AlertaVencimientoBackgroundService> logger)
    {
        _scopeFactory = scopeFactory;
        _configuration = configuration;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_configuration.GetValue("Alertas:BackgroundEnabled", true))
        {
            _logger.LogInformation("Job de alertas deshabilitado por configuración.");
            return;
        }

        var horas = Math.Max(1, _configuration.GetValue("Alertas:IntervaloHoras", 24));
        var intervalo = TimeSpan.FromHours(horas);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var job = scope.ServiceProvider.GetRequiredService<AlertaVencimientoService>();
                var resultado = await job.EjecutarAsync(stoppingToken);

                _logger.LogInformation(
                    "Job de alertas completado: {Alertas} alertas, {Documentos} documentos actualizados.",
                    resultado.AlertasCreadas,
                    resultado.DocumentosActualizados);

                var retencion = scope.ServiceProvider.GetRequiredService<RetencionDocumentalService>();
                var archivados = await retencion.AplicarAsync(stoppingToken);
                if (archivados.DocumentosArchivados > 0)
                {
                    _logger.LogInformation(
                        "Retención documental: {Cantidad} documentos archivados.",
                        archivados.DocumentosArchivados);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Falló el job de alertas de vencimiento.");
            }

            try
            {
                await Task.Delay(intervalo, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }
}
