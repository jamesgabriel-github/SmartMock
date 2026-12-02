namespace SmartMock.Api.Data;

/// <summary>The attempt_answers table (docs/06 section 3): one question of a test, copied when the test starts.
/// Grading and results read this copy, never the live question.</summary>
public class AttemptAnswer
{
    public long Id { get; set; }

    public long AttemptId { get; set; }

    public Attempt Attempt { get; set; } = null!;

    /// <summary>1, 2, 3 and so on, in the order shown.</summary>
    public int Position { get; set; }

    /// <summary>For reference only.</summary>
    public long? QuestionId { get; set; }

    public Question? Question { get; set; }

    public RunAs RunAs { get; set; }

    // The copy of the question.

    public string Prompt { get; set; } = "";

    public string Answer { get; set; } = "";

    public List<string> Items { get; set; } = [];

    public List<string> AcceptedAnswers { get; set; } = [];

    public string? Explanation { get; set; }

    public string? SourceExcerpt { get; set; }

    public string? Language { get; set; }

    /// <summary>Multiple choice only: the 4 options in the order shown.</summary>
    public List<string> Choices { get; set; } = [];

    // What the student answered.

    /// <summary>Identification, and true or false (True or False).</summary>
    public string? ResponseText { get; set; }

    /// <summary>Multiple choice: the index in <see cref="Choices"/>.</summary>
    public short? ResponseChoice { get; set; }

    public List<string>? ResponseItems { get; set; }

    // The grade.

    /// <summary>Practice: when it was checked.</summary>
    public DateTimeOffset? CheckedAt { get; set; }

    /// <summary>0 to 1.</summary>
    public decimal? Score { get; set; }

    /// <summary>Enumeration: items right.</summary>
    public int? Hit { get; set; }

    /// <summary>Enumeration: items expected.</summary>
    public int? Total { get; set; }

    public MatchedBy? MatchedBy { get; set; }
}
