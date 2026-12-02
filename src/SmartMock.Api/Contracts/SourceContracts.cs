using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using SmartMock.Api.Data;
using SmartMock.Api.Sources;

namespace SmartMock.Api.Contracts;

/// <summary>The JSON body that starts a generation run from pasted text or a web page.</summary>
public sealed class SourceInput
{
    /// <summary>text or url.</summary>
    public string? Kind { get; set; }

    public string? Text { get; set; }

    public string? Url { get; set; }
}

public sealed record SourceStartedResponse(long SourceId);

/// <summary>The body of POST /api/sources/{id}/drafts: positions in result.questions.</summary>
public sealed class SaveDraftsRequest
{
    public List<int>? Indexes { get; set; }
}

public sealed record DraftsSavedResponse(int Created);

/// <summary>SourceStatus in docs/06 section 5.3. The text, the sentences and the result are only there once
/// the job is done.</summary>
public sealed record SourceStatusResponse(
    long Id,
    string Kind,
    string Label,
    string Status,
    string? ErrorCode,
    bool TextTruncated,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Text,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] JsonNode? Sentences,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] JsonNode? Result,
    DateTime? DraftsSavedAt)
{
    public static SourceStatusResponse From(Source source)
    {
        var done = source.Status == SourceState.Done;
        var stored = done ? StoredResult.Split(source.Result!) : default;

        return new SourceStatusResponse(
            source.Id,
            EnumText.Of(source.Kind),
            source.Label,
            EnumText.Of(source.Status),
            source.ErrorCode,
            source.TextTruncated,
            done ? source.ExtractedText : null,
            stored.Sentences,
            stored.Result,
            source.DraftsSavedAt?.UtcDateTime);
    }
}
