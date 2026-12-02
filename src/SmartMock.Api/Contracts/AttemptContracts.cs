using SmartMock.Api.Data;

namespace SmartMock.Api.Contracts;

/// <summary>The settings of a test (docs/06 section 5.4). A test from a shared bank sends only these.</summary>
public class TestSettingsInput
{
    /// <summary>multipleChoice or identification.</summary>
    public string? Style { get; set; }

    /// <summary>practice or exam.</summary>
    public string? Mode { get; set; }

    public int? Count { get; set; }

    public bool Shuffle { get; set; }

    /// <summary>Null for no timer.</summary>
    public int? TimerMinutes { get; set; }

    /// <summary>text or voice.</summary>
    public string? Delivery { get; set; }
}

/// <summary>The body of POST /api/attempts.</summary>
public sealed class AttemptInput : TestSettingsInput
{
    public long? BankId { get; set; }
}

/// <summary>What the student answered: a choice, a text or a list of items.</summary>
public sealed record GivenAnswerResponse(int? Choice, string? Text, IReadOnlyList<string>? Items);

/// <summary>The grade of one answer, with the answer itself. Sent only after the answer is checked.</summary>
public sealed record CheckResponse(
    int Position,
    decimal Score,
    int? Hit,
    int? Total,
    string? MatchedBy,
    string CorrectAnswer,
    IReadOnlyList<string>? CorrectItems,
    string? Explanation,
    string? SourceExcerpt,
    int InARow,
    int BestRun,
    GivenAnswerResponse Response);

/// <summary>One question while the test is running. It never holds the answer, apart from the choices of a
/// multiple-choice question.</summary>
public sealed record TestItemResponse(
    int Position,
    string RunAs,
    string Prompt,
    IReadOnlyList<string>? Choices,
    int? ItemCount,
    string? Language,
    CheckResponse? Check)
{
    public static TestItemResponse From(AttemptAnswer answer) => new(
        answer.Position,
        EnumText.Of(answer.RunAs),
        answer.Prompt,
        answer.RunAs == Data.RunAs.MultipleChoice ? answer.Choices : null,
        answer.RunAs == Data.RunAs.Enumeration ? answer.Items.Count : null,
        answer.Language,
        // Checking arrives with the test screen.
        Check: null);
}

public sealed record TestResponse(
    long AttemptId,
    string BankName,
    int Hue,
    string Style,
    string Mode,
    string Delivery,
    DateTime StartedAt,
    DateTime? DeadlineAt,
    int? SecondsLeft,
    IReadOnlyList<TestItemResponse> Items,
    int InARow)
{
    /// <summary>The attempt with its answers loaded. The seconds left are counted by the server's clock, so a
    /// device with a wrong clock still gets the right countdown.</summary>
    public static TestResponse From(Attempt attempt, DateTimeOffset now) => new(
        attempt.Id,
        attempt.BankName,
        attempt.Hue,
        EnumText.Of(attempt.Style),
        EnumText.Of(attempt.Mode),
        EnumText.Of(attempt.Delivery),
        attempt.StartedAt.UtcDateTime,
        attempt.DeadlineAt?.UtcDateTime,
        attempt.DeadlineAt is { } deadline ? (int)Math.Max(0, Math.Ceiling((deadline - now).TotalSeconds)) : null,
        attempt.Answers.OrderBy(a => a.Position).Select(TestItemResponse.From).ToList(),
        // The "in a row" counter arrives in Milestone 9.
        InARow: 0);
}
