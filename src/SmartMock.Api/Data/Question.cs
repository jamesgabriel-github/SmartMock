namespace SmartMock.Api.Data;

/// <summary>The questions table (docs/06 section 3). Read a user's questions through <see cref="Ownership"/>.</summary>
public class Question
{
    public const int PromptMaxLength = 1000;
    public const int MaxWrongOptions = 3;

    public long Id { get; set; }

    public long BankId { get; set; }

    public Bank Bank { get; set; } = null!;

    /// <summary>The generation run it came from. Null for a hand-written question.</summary>
    public long? SourceId { get; set; }

    public Source? Source { get; set; }

    public QuestionFormat Format { get; set; }

    /// <summary>For true or false, the statement. Blanks are _____.</summary>
    public string Prompt { get; set; } = "";

    /// <summary>Objective: the correct answer. True or false: True or False. Enumeration: the items joined
    /// with "; ", for display only.</summary>
    public string Answer { get; set; } = "";

    /// <summary>Enumeration only: at least 2.</summary>
    public List<string> Items { get; set; } = [];

    /// <summary>Objective only: 0 to 3. It runs as multiple choice only with exactly 3.</summary>
    public List<string> WrongOptions { get; set; } = [];

    /// <summary>Objective only: alternates, not including the answer itself.</summary>
    public List<string> AcceptedAnswers { get; set; } = [];

    public string? Explanation { get; set; }

    /// <summary>The answer changed after the explanation was written.</summary>
    public bool CheckExplanation { get; set; }

    public QuestionStatus Status { get; set; }

    public QuestionOrigin Origin { get; set; }

    // Filled by the generator.

    public string? Rule { get; set; }

    public decimal? Score { get; set; }

    /// <summary>en or fil.</summary>
    public string? Language { get; set; }

    public string? SourceExcerpt { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }
}
