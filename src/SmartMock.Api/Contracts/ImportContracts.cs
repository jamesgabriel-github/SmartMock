using System.Text.Json.Nodes;

namespace SmartMock.Api.Contracts;

/// <summary>The body of POST /api/banks/{id}/imports: the text in the box, and how it got there.</summary>
public sealed class ImportInput
{
    public string? Text { get; set; }

    /// <summary>typed, file or photos.</summary>
    public string? From { get; set; }

    /// <summary>The file name, "{n} photos" or "{file name} (scanned)". Ignored for typed text.</summary>
    public string? Label { get; set; }
}

public sealed record FileTextResponse(string Text, bool Truncated, string FileName);

/// <param name="Result">The ImportResult of docs/07 section 5.</param>
public sealed record ImportCreatedResponse(long SourceId, JsonNode Result);
