namespace SmartMock.Generation.Import;

/// <summary>What the parser found in a test paper (docs/07 section 5). Serialize it with
/// <see cref="GenerationJson.Options"/>.</summary>
public sealed record ImportResult
{
    public string Mode { get; init; } = "import";
    public required IReadOnlyList<PaperQuestion> Questions { get; init; }
    public required IReadOnlyList<PaperSkip> Skipped { get; init; }
    public required ImportStats Stats { get; init; }
}

public sealed record PaperQuestion
{
    /// <summary>The number it has in the paper.</summary>
    public required int Number { get; init; }

    /// <summary>The part's header, or empty without one.</summary>
    public required string Part { get; init; }

    public required QuestionFormat Format { get; init; }
    public required string Prompt { get; init; }

    /// <summary>Empty when the paper gave none. For enumeration, the items joined with "; ".</summary>
    public required string Answer { get; init; }

    public required IReadOnlyList<string> AcceptedAnswers { get; init; }

    /// <summary>Up to 3, in the paper's order.</summary>
    public required IReadOnlyList<string> WrongOptions { get; init; }

    /// <summary>The wrong choices beyond 3.</summary>
    public required IReadOnlyList<string> DroppedOptions { get; init; }

    public required IReadOnlyList<string> Items { get; init; }

    /// <summary>en or fil.</summary>
    public required string Language { get; init; }

    /// <summary>One of <see cref="AnswerSources"/>, or null without an answer.</summary>
    public required string? AnswerFrom { get; init; }

    /// <summary><see cref="ImportFlags"/>.</summary>
    public required IReadOnlyList<string> Flags { get; init; }

    /// <summary>The item's lines as they were.</summary>
    public required string Excerpt { get; init; }
}

public sealed record PaperSkip
{
    public required int Number { get; init; }
    public required string Part { get; init; }

    /// <summary>One of <see cref="SkipReasons"/>.</summary>
    public required string Reason { get; init; }

    public required string Excerpt { get; init; }
}

public sealed record ImportStats
{
    /// <summary>The questions in the result.</summary>
    public required int Found { get; init; }

    public required int WithAnswers { get; init; }
    public required bool KeyFound { get; init; }
    public required int KeyEntries { get; init; }

    /// <summary>The numbers of the key's entries that matched no item.</summary>
    public required IReadOnlyList<int> KeyUnmatched { get; init; }

    /// <summary>Numbers the paper seems to skip, most likely misread. Empty in results stored before there
    /// was such a list.</summary>
    public IReadOnlyList<int> MissingNumbers { get; init; } = [];

    /// <summary>The numbers of the questions that another set of choices starts under, where a question's number
    /// was most likely misread and no passed-over number says so. Empty in older results too.</summary>
    public IReadOnlyList<int> LooseChoicesAfter { get; init; } = [];

    /// <summary>The parts with a header.</summary>
    public required int Parts { get; init; }

    /// <summary>There were more questions than an import takes, and the rest were cut.</summary>
    public required bool Truncated { get; init; }
}

/// <summary>docs/07 section 3.5.</summary>
public static class ImportFlags
{
    public const string NoAnswer = "noAnswer";
    public const string AnswerNotInChoices = "answerNotInChoices";
    public const string KeyConflict = "keyConflict";
    public const string ExtraWrongOptions = "extraWrongOptions";
    public const string RefersToChoices = "refersToChoices";
    public const string MentionsPicture = "mentionsPicture";
    public const string FromPhoto = "fromPhoto";
}

/// <summary>docs/07 section 3.6.</summary>
public static class SkipReasons
{
    public const string Matching = "matching";
    public const string Essay = "essay";
    public const string TooLong = "tooLong";
    public const string NoPrompt = "noPrompt";
    public const string EnumerationTooFew = "enumerationTooFew";
}

public static class AnswerSources
{
    public const string Key = "key";
    public const string Inline = "inline";
    public const string Marked = "marked";
}
