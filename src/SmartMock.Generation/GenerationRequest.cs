namespace SmartMock.Generation;

/// <summary>GenerationRequest in generation.schema.json.</summary>
public sealed record GenerationRequest
{
    public required string Text { get; init; }
    public string Mode { get; init; } = GenerationModes.Basic;

    /// <summary>One of <see cref="LanguageCodes"/>. "en" or "fil" reads every sentence in that language.</summary>
    public string Language { get; init; } = LanguageCodes.Auto;

    /// <summary>The most questions to return. Without it, the rules file's default.</summary>
    public int? Count { get; init; }

    /// <summary>The formats to make. Without it, all of them.</summary>
    public IReadOnlyList<QuestionFormat>? Formats { get; init; }

    public long? SourceId { get; init; }
}

public static class GenerationModes
{
    public const string Basic = "basic";
}

/// <summary>The languages of notes and questions in generation.schema.json.</summary>
public static class LanguageCodes
{
    /// <summary>For a request only: pick the language sentence by sentence.</summary>
    public const string Auto = "auto";

    public const string English = "en";
    public const string Filipino = "fil";
}
