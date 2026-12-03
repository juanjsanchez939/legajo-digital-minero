namespace LegajoMinero.Api.Infrastructure.Storage;

public sealed class ArchivoInvalidoException : Exception
{
    public ArchivoInvalidoException(string message) : base(message)
    {
    }
}
