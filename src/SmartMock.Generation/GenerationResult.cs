using System.Text.Json.Serialization;

namespace SmartMock.Generation;

/// <summary>GenerationResult in generation.schema.json. Serialize it with <see cref="GenerationJson.Options"/>.</summary>
public sealed record GenerationResult
{
    public required string Mode { get; init; }
    public required IReadOnlyList<GeneratedQuestion> Questions { get; init; }
    public required IReadOnlyList<SkippedSentence> Skipped { get; init; }
    public required GenerationStats Stats { get; init; }

    /// <summary>
    /// Every sentence of the text, in order. The schema doesn't allow it in the result,
    /// so whoever stores the result adds it beside it (docs/06 section 5.3).
    /// </summary>
    [JsonIgnore]
    public IReadOnlyList<string> Sentences { get; init; } = [];
}

public sealed record GeneratedQuestion
{
    public required QuestionFormat Format { get; init; }
    public required string Language { get; init; }
    public required string Prompt { get; init; }
    public required string Answer { get; init; }

    /// <summary>Alternates for identification grading, the answer included.</summary>
    public required IReadOnlyList<string> AcceptedAnswers { get; init; }

    /// <summary>Wrong options only: exactly 3, or none.</summary>
    public required IReadOnlyList<string> Options { get; init; }

    public required bool CanBeMultipleChoice { get; init; }

    /// <summary>Enumeration only.</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public IReadOnlyList<string>? Items { get; init; }

    public required QuestionSource Source { get; init; }
    public required string Rule { get; init; }
    public required decimal Score { get; init; }
    public IReadOnlyList<string> Notes { get; init; } = [];
    public string Origin { get; init; } = GenerationModes.Basic;
    public string? Explanation { get; init; }
    public string? Difficulty { get; init; }
}

public sealed record QuestionSource
{
    public required int SentenceIndex { get; init; }

    /// <summary>The sentence as written in the text.</summary>
    public required string Sentence { get; init; }

    /// <summary>The sentence after fixes, such as "It" replaced by the topic, if any.</summary>
    public string? Rewritten { get; init; }
}

public sealed record SkippedSentence
{
    public required int SentenceIndex { get; init; }
    public required string Sentence { get; init; }
    public required SkipReason Reason { get; init; }
}

public sealed record GenerationStats
{
    public required int Sentences { get; init; }
    public required int Candidates { get; init; }
    public required double Milliseconds { get; init; }
}

public enum QuestionFormat
{
    Objective,
    Enumeration,
    TrueFalse,
}

public enum SkipReason
{
    TooShort,
    TooLong,
    IsQuestion,
    PointsBack,
    LowScore,
    NoFact,
    DuplicateAnswer,
    OverLimit,
}
