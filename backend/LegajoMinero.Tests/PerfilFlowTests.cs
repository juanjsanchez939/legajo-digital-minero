using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;

namespace LegajoMinero.Tests;

public class PerfilFlowTests
{
    private static MultipartFormDataContent FotoForm(byte[] bytes, string nombre, string mime)
    {
        var form = new MultipartFormDataContent();
        var file = new ByteArrayContent(bytes);
        file.Headers.ContentType = new MediaTypeHeaderValue(mime);
        form.Add(file, "archivo", nombre);
        return form;
    }

    private static byte[] JpgBytes() =>
        [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00];

    [Fact]
    public async Task GetMiPerfil_DevuelveDatosDelTrabajador()
    {
        using var factory = new ApiFactory();
        using var client = await factory.CreateWorkerClientAsync();

        var response = await client.GetAsync("/api/usuarios/mi-perfil");
        var body = await response.Content.ReadAsStringAsync();

        Assert.True(response.StatusCode == HttpStatusCode.OK, body);

        var perfil = await response.Content.ReadFromJsonAsync<PerfilUsuarioResponse>();
        Assert.NotNull(perfil);
        Assert.Equal("Trabajador Test", perfil!.NombreCompleto);
        Assert.False(string.IsNullOrWhiteSpace(perfil.Dni));
        Assert.Equal("2641234567", perfil.Telefono);
        Assert.True(perfil.RecibirAlertasEmail);
        Assert.Equal("TRABAJADOR", perfil.Rol);
        Assert.NotEqual(Guid.Empty, perfil.QrToken);
        Assert.True(perfil.Activo);
    }

    [Fact]
    public async Task PutMiPerfil_ActualizaCamposPermitidos()
    {
        using var factory = new ApiFactory();
        using var client = await factory.CreateWorkerClientAsync();
        var original = await (await client.GetAsync("/api/usuarios/mi-perfil"))
            .Content.ReadFromJsonAsync<PerfilUsuarioResponse>();

        var response = await client.PutAsJsonAsync("/api/usuarios/mi-perfil", new ActualizarPerfilRequest
        {
            NombreCompleto = "Juan Carlos Pérez",
            Telefono = "264 999888",
            Especialidad = "Chofer",
            RecibirAlertasEmail = false
        });
        var body = await response.Content.ReadAsStringAsync();

        Assert.True(response.StatusCode == HttpStatusCode.OK, body);

        var actualizado = await response.Content.ReadFromJsonAsync<PerfilUsuarioResponse>();
        Assert.Equal("Juan Carlos Pérez", actualizado!.NombreCompleto);
        Assert.Equal("264 999888", actualizado.Telefono);
        Assert.Equal("Chofer", actualizado.Especialidad);
        Assert.False(actualizado.RecibirAlertasEmail);

        // DNI y email no cambian aunque no se envíen
        Assert.Equal(original!.Dni, actualizado.Dni);
        Assert.Equal(original.Email, actualizado.Email);
    }

    [Fact]
    public async Task PutMiPerfil_TelefonoInvalido_Devuelve400()
    {
        using var factory = new ApiFactory();
        using var client = await factory.CreateWorkerClientAsync();

        var response = await client.PutAsJsonAsync("/api/usuarios/mi-perfil", new ActualizarPerfilRequest
        {
            NombreCompleto = "Juan Pérez",
            Telefono = "abc",
            RecibirAlertasEmail = true
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task CambiarContrasena_ConActualCorrecta_PermiteLoginConNueva()
    {
        using var factory = new ApiFactory();
        using var client = await factory.CreateWorkerClientAsync();
        var auth = factory.LastWorkerAuth;

        var response = await client.PostAsJsonAsync("/api/usuarios/cambiar-contrasena", new CambiarContrasenaRequest
        {
            ContrasenaActual = "ClaveSegura123",
            NuevaContrasena = "NuevaClave456"
        });

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);

        using var anon = factory.CreateClient();
        var loginNuevo = await anon.PostAsJsonAsync("/api/auth/login", new LoginRequest
        {
            Email = auth!.Usuario.Email,
            Contrasena = "NuevaClave456"
        });
        Assert.Equal(HttpStatusCode.OK, loginNuevo.StatusCode);

        var loginViejo = await anon.PostAsJsonAsync("/api/auth/login", new LoginRequest
        {
            Email = auth.Usuario.Email,
            Contrasena = "ClaveSegura123"
        });
        Assert.Equal(HttpStatusCode.Unauthorized, loginViejo.StatusCode);
    }

    [Fact]
    public async Task CambiarContrasena_ActualIncorrecta_Devuelve401()
    {
        using var factory = new ApiFactory();
        using var client = await factory.CreateWorkerClientAsync();
        var auth = factory.LastWorkerAuth;

        var response = await client.PostAsJsonAsync("/api/usuarios/cambiar-contrasena", new CambiarContrasenaRequest
        {
            ContrasenaActual = "ClaveEquivocada1",
            NuevaContrasena = "NuevaClave456"
        });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);

        using var anon = factory.CreateClient();
        var loginOriginal = await anon.PostAsJsonAsync("/api/auth/login", new LoginRequest
        {
            Email = auth!.Usuario.Email,
            Contrasena = "ClaveSegura123"
        });
        Assert.Equal(HttpStatusCode.OK, loginOriginal.StatusCode);
    }

    [Fact]
    public async Task CambiarContrasena_RevocaRefreshTokensAnteriores()
    {
        using var factory = new ApiFactory();
        using var client = await factory.CreateWorkerClientAsync();
        var auth = factory.LastWorkerAuth;

        var response = await client.PostAsJsonAsync("/api/usuarios/cambiar-contrasena", new CambiarContrasenaRequest
        {
            ContrasenaActual = "ClaveSegura123",
            NuevaContrasena = "NuevaClave456"
        });
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);

        using var anon = factory.CreateClient();
        var refresh = await anon.PostAsJsonAsync("/api/auth/refresh", new RefreshRequest
        {
            RefreshToken = auth!.RefreshToken
        });

        Assert.Equal(HttpStatusCode.Unauthorized, refresh.StatusCode);
    }

    [Fact]
    public async Task FotoPerfil_SubirYDescargar()
    {
        using var factory = new ApiFactory();
        using var client = await factory.CreateWorkerClientAsync();

        var subida = await client.PostAsync(
            "/api/usuarios/mi-perfil/foto",
            FotoForm(JpgBytes(), "foto.jpg", "image/jpeg"));
        var body = await subida.Content.ReadAsStringAsync();

        Assert.True(subida.StatusCode == HttpStatusCode.OK, body);

        var foto = await subida.Content.ReadFromJsonAsync<FotoPerfilResponse>();
        Assert.False(string.IsNullOrWhiteSpace(foto!.FotoPerfilUrl));

        var descarga = await client.GetAsync("/api/usuarios/mi-perfil/foto");
        Assert.Equal(HttpStatusCode.OK, descarga.StatusCode);
        Assert.Equal("image/jpeg", descarga.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task FotoPerfil_SinFoto_Devuelve404()
    {
        using var factory = new ApiFactory();
        using var client = await factory.CreateWorkerClientAsync();

        var descarga = await client.GetAsync("/api/usuarios/mi-perfil/foto");

        Assert.Equal(HttpStatusCode.NotFound, descarga.StatusCode);
    }

    [Fact]
    public async Task FotoPerfil_ArchivoNoImagen_Devuelve400()
    {
        using var factory = new ApiFactory();
        using var client = await factory.CreateWorkerClientAsync();

        var response = await client.PostAsync(
            "/api/usuarios/mi-perfil/foto",
            FotoForm("%PDF-1.7"u8.ToArray(), "foto.pdf", "application/pdf"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
