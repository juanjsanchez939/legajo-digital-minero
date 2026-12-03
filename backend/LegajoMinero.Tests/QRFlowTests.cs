using System.Net.Http.Json;
using LegajoMinero.Api.Application.DTOs;

namespace LegajoMinero.Tests;

public class QRFlowTests
{
    [Fact]
    public async Task DevuelveTokenYUrlPublica()
    {
        using var factory = new ApiFactory();
        using var client = await factory.CreateWorkerClientAsync();

        var qr = await client.GetFromJsonAsync<QrResponse>("/api/qr/mi-codigo");

        Assert.NotNull(qr);
        Assert.NotEqual(Guid.Empty, qr!.QrToken);
        Assert.Equal($"http://localhost:5173/verificacion/{qr.QrToken}", qr.UrlVerificacion);
    }
}
