namespace SmartMock.Api.Sources;

/// <summary>A source SmartMock can't use. The code is one of docs/06 section 8's.</summary>
public sealed class SourceException(string code, Exception? inner = null) : Exception(code, inner)
{
    public string Code { get; } = code;
}
