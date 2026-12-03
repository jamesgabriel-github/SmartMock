using SmartMock.Api.Data;
using SmartMock.Api.TestTaking;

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

/// <summary>One answer: a choice for multiple choice, a text for identification and true or false, or items for
/// enumeration. The body of POST /api/attempts/{id}/check.</summary>
public sealed class AnswerInput
{
    public int? Position { get; set; }

    /// <summary>0 to 3, the index in the choices.</summary>
    public int? Choice { get; set; }

    public string? Text { get; set; }

    public List<string?>? Items { get; set; }
}

/// <summary>The body of POST /api/attempts/{id}/submit.</summary>
public sealed class SubmitInput
{
    public List<AnswerInput?>? Answers { get; set; }

    /// <summary>The timer ran out on the student's screen.</summary>
    public bool TimedOut { get; set; }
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
    GivenAnswerResponse Response)
{
    /// <summary>A graded answer.</summary>
    /// <param name="run">The "in a row" counter right after this answer was checked.</param>
    public static CheckResponse From(AttemptAnswer answer, Run run) => new(
        answer.Position,
        answer.Score ?? 0,
        answer.Hit,
        answer.Total,
        answer.MatchedBy is { } matched ? EnumText.Of(matched) : null,
        answer.Answer,
        answer.RunAs == Data.RunAs.Enumeration ? answer.Items : null,
        answer.Explanation,
        answer.SourceExcerpt,
        run.Current,
        run.Best,
        new GivenAnswerResponse(answer.ResponseChoice, answer.ResponseText, answer.ResponseItems));
}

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
    /// <param name="run">The "in a row" counter right after this answer was checked; null if it wasn't.</param>
    public static TestItemResponse From(AttemptAnswer answer, Run? run) => new(
        answer.Position,
        EnumText.Of(answer.RunAs),
        answer.Prompt,
        answer.RunAs == Data.RunAs.MultipleChoice ? answer.Choices : null,
        answer.RunAs == Data.RunAs.Enumeration ? answer.Items.Count : null,
        answer.Language,
        run is { } after ? CheckResponse.From(answer, after) : null);
}

/// <param name="AttemptId">Null for a guest's test, which isn't saved.</param>
/// <param name="ShareCode">The code a test from a shared bank came through, so Leave can go back to its preview
/// (Gab, 2026-12-03).</param>
public sealed record TestResponse(
    long? AttemptId,
    long? BankId,
    string? ShareCode,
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
    /// <param name="bankId">The bank to go back to: null if it's gone or isn't the user's own.</param>
    public static TestResponse From(Attempt attempt, long? bankId, DateTimeOffset now)
    {
        var runs = AnswerRuns.Walk(attempt.Answers).ToDictionary(step => step.Answer.Position, step => step.Run);

        return new(
            attempt.Id,
            bankId,
            attempt.ShareCode,
            attempt.BankName,
            attempt.Hue,
            EnumText.Of(attempt.Style),
            EnumText.Of(attempt.Mode),
            EnumText.Of(attempt.Delivery),
            attempt.StartedAt.UtcDateTime,
            attempt.DeadlineAt?.UtcDateTime,
            attempt.DeadlineAt is { } deadline ? (int)Math.Max(0, Math.Ceiling((deadline - now).TotalSeconds)) : null,
            attempt.Answers
                .OrderBy(a => a.Position)
                .Select(a => TestItemResponse.From(a, runs.TryGetValue(a.Position, out var run) ? run : null))
                .ToList(),
            AnswerRuns.Latest(attempt.Answers).Current);
    }
}

/// <summary>One finished test in the history (docs/06 section 5.4).</summary>
public sealed record AttemptRowResponse(
    long Id,
    string BankName,
    int Hue,
    string Mode,
    int QuestionCount,
    int Percent,
    bool Passed,
    DateTime FinishedAt);

/// <summary>One page of the history, newest first.</summary>
/// <param name="NextBefore">What to send as before for the next page; null on the last one.</param>
public sealed record AttemptListResponse(IReadOnlyList<AttemptRowResponse> Items, long? NextBefore);

/// <summary>How the questions that ran one way went: the sum of their scores, out of how many.</summary>
public sealed record TypeScoreResponse(string RunAs, decimal Got, int Of);

/// <summary>One question on the results page. The response is a text (the picked option, for multiple choice)
/// or, for enumeration, a list of items; both are null when it was left blank.</summary>
public sealed record ResultItemResponse(
    int Position,
    string RunAs,
    string Prompt,
    string? YourAnswer,
    IReadOnlyList<string>? YourItems,
    string CorrectAnswer,
    IReadOnlyList<string>? CorrectItems,
    decimal Score,
    int? Hit,
    int? Total,
    string? MatchedBy,
    string? Explanation,
    string? SourceExcerpt)
{
    public static ResultItemResponse From(AttemptAnswer answer)
    {
        var enumeration = answer.RunAs == Data.RunAs.Enumeration;
        var yours = answer.RunAs == Data.RunAs.MultipleChoice
            ? answer.ResponseChoice is { } choice ? answer.Choices[choice] : null
            : answer.ResponseText;

        return new(
            answer.Position,
            EnumText.Of(answer.RunAs),
            answer.Prompt,
            yours,
            enumeration ? answer.ResponseItems : null,
            answer.Answer,
            enumeration ? answer.Items : null,
            answer.Score ?? 0,
            answer.Hit,
            answer.Total,
            answer.MatchedBy is { } matched ? EnumText.Of(matched) : null,
            answer.Explanation,
            answer.SourceExcerpt);
    }
}

/// <summary>A finished test (docs/06 section 5.4), also what a submit returns. Everything about the questions
/// comes from the test's own copy.</summary>
public sealed record ResultResponse(
    long? Id,
    long? BankId,
    bool BankExists,
    string? ShareCode,
    string BankName,
    int Hue,
    string Style,
    string Mode,
    string Delivery,
    DateTime StartedAt,
    DateTime FinishedAt,
    int DurationSeconds,
    bool TimedOut,
    int QuestionCount,
    decimal Score,
    int Percent,
    int PassMark,
    string Verdict,
    int FullyCorrect,
    int? BestRun,
    bool IsNewBest,
    IReadOnlyList<TypeScoreResponse> ByType,
    IReadOnlyList<ResultItemResponse> Items)
{
    /// <summary>The order of the breakdown.</summary>
    private static readonly RunAs[] Types =
        [Data.RunAs.MultipleChoice, Data.RunAs.Identification, Data.RunAs.Enumeration, Data.RunAs.TrueFalse];

    /// <param name="attempt">A finished test with its answers loaded.</param>
    /// <param name="id">Null for a guest's test, which isn't saved.</param>
    /// <param name="bankId">The bank to go back to: null if it's gone or isn't the user's own.</param>
    public static ResultResponse From(Attempt attempt, long? id, long? bankId, bool isNewBest, int passMark)
    {
        var finished = attempt.FinishedAt
            ?? throw new InvalidOperationException("An unfinished test has no result.");
        var answers = attempt.Answers.OrderBy(a => a.Position).ToList();
        var percent = attempt.Percent ?? 0;

        return new(
            id,
            bankId,
            bankId is not null,
            attempt.ShareCode,
            attempt.BankName,
            attempt.Hue,
            EnumText.Of(attempt.Style),
            EnumText.Of(attempt.Mode),
            EnumText.Of(attempt.Delivery),
            attempt.StartedAt.UtcDateTime,
            finished.UtcDateTime,
            Duration(attempt, finished),
            attempt.TimedOut,
            attempt.QuestionCount,
            attempt.Score ?? 0,
            percent,
            passMark,
            EnumText.Of(Grader.VerdictFor(percent, passMark)),
            answers.Count(a => a.Score == 1),
            attempt.BestRun,
            isNewBest,
            Types
                .Select(type => (Type: type, Answers: answers.Where(a => a.RunAs == type).ToList()))
                .Where(group => group.Answers.Count > 0)
                .Select(group => new TypeScoreResponse(
                    EnumText.Of(group.Type), group.Answers.Sum(a => a.Score ?? 0), group.Answers.Count))
                .ToList(),
            answers.Select(ResultItemResponse.From).ToList());
    }

    /// <summary>Whole seconds from start to finish, never more than the timer: a timed test left closed is only
    /// sent when its page is opened again (Gab, 2026-12-03).</summary>
    private static int Duration(Attempt attempt, DateTimeOffset finished)
    {
        var seconds = (int)Math.Max(0, (finished - attempt.StartedAt).TotalSeconds);
        return attempt.TimerMinutes is { } minutes ? Math.Min(seconds, minutes * 60) : seconds;
    }
}
