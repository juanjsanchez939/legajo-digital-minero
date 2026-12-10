using System.Security.Cryptography;

namespace LegajoMinero.Api.Infrastructure.Security;

public static class TemporaryPasswordGenerator
{
    private const string Alphabet =
        "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

    public static string Generate(int length = 12)
    {
        var buffer = new char[Math.Max(8, length)];

        for (var i = 0; i < buffer.Length; i++)
        {
            buffer[i] = Alphabet[RandomNumberGenerator.GetInt32(Alphabet.Length)];
        }

        return new string(buffer);
    }
}
