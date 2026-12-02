namespace SmartMock.Api.Data;

public enum SourceKind
{
    Text,
    Url,
    File,
}

public enum SourceState
{
    Queued,
    Extracting,
    Generating,
    Done,
    Failed,
}

/// <summary>The sources table (docs/06 section 3): one generation run. Read a user's sources through
/// <see cref="Ownership"/>.</summary>
public class Source
{
    public const string PastedTextLabel = "Pasted text";
    public const int FileNameMaxLength = 200;

    public long Id { get; set; }

    public long BankId { get; set; }

    public Bank Bank { get; set; } = null!;

    public Guid UserId { get; set; }

    public AppUser User { get; set; } = null!;

    public SourceKind Kind { get; set; }

    /// <summary>"Pasted text", the page's host name or the file name.</summary>
    public string Label { get; set; } = "";

    public string? Url { get; set; }

    public string? FileName { get; set; }

    /// <summary>The cleaned text the generator read. For pasted text it holds what was pasted until the job
    /// cleans it.</summary>
    public string? ExtractedText { get; set; }

    public bool TextTruncated { get; set; }

    /// <summary>SHA-256 of the text, in hex. Logs use this and the id, never the text.</summary>
    public string? TextHash { get; set; }

    public SourceState Status { get; set; }

    public string? ErrorCode { get; set; }

    /// <summary>JSON: the GenerationResult, with its sentences beside it.</summary>
    public string? Result { get; set; }

    public DateTimeOffset? DraftsSavedAt { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset? FinishedAt { get; set; }
}
