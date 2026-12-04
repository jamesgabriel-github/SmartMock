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

/// <summary>SourceStatus in docs/06 sections 5.3 and 5.3a. The text, the sentences and the result are only
/// there once the source is done, and an import has no sentences.</summary>
public sealed record SourceStatusResponse(
    long Id,
    string Purpose,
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
        JsonNode? result = null, sentences = null;
        if (done && source.Purpose == SourcePurpose.Import) result = StoredImport.Read(source.Result!);
        else if (done) (result, sentences) = StoredResult.Split(source.Result!);

        return new SourceStatusResponse(
            source.Id,
            EnumText.Of(source.Purpose),
            EnumText.Of(source.Kind),
            source.Label,
            EnumText.Of(source.Status),
            source.ErrorCode,
            source.TextTruncated,
            done ? source.ExtractedText : null,
            sentences,
            result,
            source.DraftsSavedAt?.UtcDateTime);
    }
}
