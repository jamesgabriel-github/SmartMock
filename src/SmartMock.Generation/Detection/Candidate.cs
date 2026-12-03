using SmartMock.Generation.Terms;

namespace SmartMock.Generation.Detection;

/// <summary>A question one rule could make from one sentence, before selection.</summary>
public sealed record Candidate
{
    public required int SentenceIndex { get; init; }

    /// <summary>The language of the sentence's rules, one of <see cref="LanguageCodes"/>.</summary>
    public string Language { get; init; } = LanguageCodes.English;

    /// <summary>One of <see cref="RuleNames"/>.</summary>
    public required string Rule { get; init; }

    public required AnswerKind Kind { get; init; }
    public required string Prompt { get; init; }

    /// <summary>For an enumeration, the items joined with "; ".</summary>
    public required string Answer { get; init; }

    /// <summary>Enumeration only.</summary>
    public IReadOnlyList<string>? Items { get; init; }

    /// <summary>The rule's weight times the sentence's penalties, to 2 decimals.</summary>
    public required decimal Score { get; init; }

    /// <summary>Fill-in-the-blank only: what was blanked, which a true-or-false statement fills again.</summary>
    public Blanked? Blank { get; init; }

    /// <summary>The answer and its other spellings. Filled in by <c>AnswerCompleter</c>, like the options.</summary>
    public IReadOnlyList<string> AcceptedAnswers { get; init; } = [];

    /// <summary>Wrong options: as many as multiple choice needs, or none.</summary>
    public IReadOnlyList<string> Options { get; init; } = [];

    public bool CanBeMultipleChoice => Options.Count > 0;
}

/// <summary>Where the blank starts in the prompt, and the sentence's own words that were there.</summary>
public sealed record Blanked(int At, string Written);

public static class RuleNames
{
    public const string Definition = "definition";
    public const string Called = "called";
    public const string AlsoKnownAs = "alsoKnownAs";
    public const string Acronym = "acronym";
    public const string Who = "who";
    public const string YearQuestion = "yearQuestion";
    public const string Enumeration = "enumeration";
    public const string ListItem = "listItem";
    public const string Date = "date";
    public const string Year = "year";
    public const string Number = "number";
    public const string Name = "name";
    public const string Person = "person";
    public const string Title = "title";
    public const string KeyTerm = "keyTerm";
    public const string TrueFalse = "trueFalse";
}
