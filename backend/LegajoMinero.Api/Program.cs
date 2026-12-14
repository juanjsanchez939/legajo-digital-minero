using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using LegajoMinero.Api.Application.Interfaces;
using LegajoMinero.Api.Application.Options;
using LegajoMinero.Api.Application.Services;
using LegajoMinero.Api.Domain.Entities;
using LegajoMinero.Api.Infrastructure.Data;
using LegajoMinero.Api.Infrastructure.Email;
using LegajoMinero.Api.Infrastructure.Background;
using LegajoMinero.Api.Infrastructure.BackupTools;
using LegajoMinero.Api.Infrastructure.Security;
using LegajoMinero.Api.Infrastructure.Storage;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOptions<StorageOptions>()
    .Bind(builder.Configuration.GetSection("Storage"))
    .Validate(o => !string.IsNullOrWhiteSpace(o.DocumentsPath), "Storage:DocumentsPath es obligatorio.")
    .Validate(o => !string.IsNullOrWhiteSpace(o.BackupsPath), "Storage:BackupsPath es obligatorio.")
    .ValidateOnStart();
builder.Services.Configure<EmailOptions>(builder.Configuration.GetSection("Email"));
builder.Services.Configure<BackupOptions>(builder.Configuration.GetSection("Backup"));
builder.Services.AddOptions<AlertOptions>()
    .Bind(builder.Configuration.GetSection("Alertas"))
    .Validate(o => o.IntervaloHoras > 0, "Alertas:IntervaloHoras debe ser mayor a cero.")
    .ValidateOnStart();

builder.Services.AddSingleton(TimeProvider.System);

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });
builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.AddHealthChecks();
builder.Services.Configure<FormOptions>(options =>
    options.MultipartBodyLengthLimit = 5_500_000);

builder.Services.AddSingleton<AesEncryptionService>();
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));
builder.Services.AddScoped<IPasswordHasher<Usuario>, PasswordHasher<Usuario>>();

var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException("Falta la configuración Jwt:Key.");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew = TimeSpan.Zero
        };
    });
builder.Services.AddAuthorization();

builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<SesionService>();
builder.Services.AddScoped<PasswordResetService>();
builder.Services.AddScoped<NotificacionService>();
builder.Services.AddScoped<TipoDocumentoService>();
builder.Services.AddScoped<DocumentoService>();
builder.Services.AddScoped<DocumentoCargaService>();
builder.Services.AddScoped<DocumentoArchivoService>();
builder.Services.AddScoped<UsuarioService>();
builder.Services.AddScoped<PerfilService>();
builder.Services.AddScoped<QRService>();
builder.Services.AddScoped<VerificacionService>();
builder.Services.AddScoped<AuditoriaService>();
builder.Services.AddScoped<PadronService>();
builder.Services.AddScoped<AdminUsuarioService>();
builder.Services.AddScoped<LegajoService>();
builder.Services.AddScoped<AlertaService>();
builder.Services.AddScoped<AlertaVencimientoService>();
builder.Services.AddScoped<PostgresBackupExecutor>();
builder.Services.AddScoped<BackupDirectory>();
builder.Services.AddScoped<BackupWebhookService>();
builder.Services.AddScoped<ArchivoHistoricoService>();
builder.Services.AddScoped<BackupService>();
builder.Services.AddScoped<RetencionDocumentalService>();
builder.Services.AddHttpClient("backup");
builder.Services.AddHostedService<AlertaVencimientoBackgroundService>();
builder.Services.AddSingleton<JwtTokenService>();
if (string.Equals(
        builder.Configuration["Email:Provider"],
        "Smtp",
        StringComparison.OrdinalIgnoreCase))
{
    builder.Services.AddScoped<IEmailService, SmtpEmailService>();
}
else
{
    builder.Services.AddScoped<IEmailService, LogEmailService>();
}
builder.Services.AddSingleton<IAlmacenamientoService, AlmacenamientoService>();

var allowedOrigins = builder.Configuration
    .GetSection("Cors:AllowedOrigins")
    .Get<string[]>() ?? ["http://localhost:5173"];

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod());
});

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;

    // Detrás de nginx en Docker la API no se publica al host: se confía en el proxy
    if (builder.Configuration.GetValue<bool>("ReverseProxy:TrustAllProxies"))
    {
        options.KnownIPNetworks.Clear();
        options.KnownProxies.Clear();
    }
});

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 120,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));

    options.AddPolicy("auth", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));

    options.AddPolicy("verificacion", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 30,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});

var app = builder.Build();

// Migra y siembra al arrancar. Los tests lo desactivan con Database:AutoMigrate=false.
if (app.Configuration.GetValue("Database:AutoMigrate", true))
{
    await DbInitializer.InitializeAsync(app.Services);
}

// Debe ir antes del rate limiter para que la partición use la IP real del cliente.
app.UseForwardedHeaders();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference();
}
else
{
    app.UseExceptionHandler();
}

app.UseHttpsRedirection();
app.UseCors("Frontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHealthChecks("/health");
app.MapGet("/", () => Results.Ok(new
{
    name = "LegajoMinero.Api",
    status = "ok",
    utc = TimeProvider.System.GetUtcNow().UtcDateTime
}));

app.Run();

// Expuesto para WebApplicationFactory en los tests de integración.
public partial class Program { }
