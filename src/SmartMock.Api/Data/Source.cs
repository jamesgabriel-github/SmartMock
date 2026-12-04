namespace SmartMock.Api.Data;

/// <summary>Which tab made a source.</summary>
public enum SourcePurpose
{
    Generate,
    Import,
}

/// <summary>Where the text came from. For an import, how the text got into the box.</summary>
public enum SourceKind
{
    Text,
    Url,
    File,
    /// <summary>Imports only: photos or a scanned PDF, read in the browser.</summary>
    Photos,
}

public enum SourceState
{
    Queued,
    Extracting,
    Generating,
    Done,
    Failed,
}

/// <summary>The sources table (docs/06 section 3): one generation run or one import. Read a user's sources
/// through <see cref="Ownership"/>.</summary>
public class Source
{
    public const string PastedTextLabel = "Pasted text";
    public const string TypedTextLabel = "Typed or pasted text";
    public const int FileNameMaxLength = 200;

    public long Id { get; set; }

    public long BankId { get; set; }

    public Bank Bank { get; set; } = null!;

    public Guid UserId { get; set; }

    public AppUser User { get; set; } = null!;

    public SourcePurpose Purpose { get; set; }

    public SourceKind Kind { get; set; }

    /// <summary>"Pasted text", the page's host name or the file name. For an import also "Typed or pasted text",
    /// or what the tab calls its photos or scan.</summary>
    public string Label { get; set; } = "";

    public string? Url { get; set; }

    public string? FileName { get; set; }

    /// <summary>The cleaned text the generator read. For pasted text it holds what was pasted until the job
    /// cleans it. For an import, the text in the box as it was sent.</summary>
    public string? ExtractedText { get; set; }

    public bool TextTruncated { get; set; }

    /// <summary>SHA-256 of the text, in hex. Logs use this and the id, never the text.</summary>
    public string? TextHash { get; set; }

    public SourceState Status { get; set; }

    public string? ErrorCode { get; set; }

    /// <summary>JSON: the GenerationResult, with its sentences beside it, or an import's ImportResult.</summary>
    public string? Result { get; set; }

    public DateTimeOffset? DraftsSavedAt { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset? FinishedAt { get; set; }
}
