using SmartMock.Api.Contracts;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;
using SmartMock.Api.Questions;

namespace SmartMock.Api.TestTaking;

/// <summary>Why an answer can't be checked.</summary>
/// <param name="Field">The field that's wrong (a 400), or null when the test is in the wrong state (a 409).</param>
public sealed record CheckRefusal(string Code, string? Field = null);

/// <summary>Checking and submitting a test that's still running. It changes only the objects it's given, so a
/// guest's test in memory uses it too. The caller makes sure two calls can't work on one test at once.</summary>
public static class TestMarking
{
    /// <summary>Practice: grades one answer. Returns the graded answer, or why not.</summary>
    /// <param name="attempt">An unfinished test with its answers loaded.</param>
    public static (AttemptAnswer? Answer, CheckRefusal? Refusal) Check(
        Attempt attempt, AnswerInput input, DateTimeOffset now, TimeSpan grace, SpellingSwaps swaps)
    {
        if (attempt.Mode != TestMode.Practice) return Refused(ErrorCodes.NotPractice);

        var answer = attempt.Answers.SingleOrDefault(a => a.Position == input.Position);
        if (answer is null) return Refused(ErrorCodes.PositionInvalid, "position");
        if (answer.CheckedAt is not null) return Refused(ErrorCodes.AlreadyChecked);
        if (PastDeadline(attempt, now, grace)) return Refused(ErrorCodes.TimeUp);
        if (!Record(answer, input)) return Refused(ErrorCodes.AnswerEmpty, "answer");

        answer.CheckedAt = now;
        Grader.Grade(answer, swaps);
        return (answer, null);
    }

    /// <summary>Grades what's left and finishes the test. A submit is always accepted: answers already checked
    /// keep their grade, and missing ones score 0.</summary>
    public static void Submit(
        Attempt attempt, SubmitInput input, DateTimeOffset now, TimeSpan grace, SpellingSwaps swaps)
    {
        var given = (input.Answers ?? [])
            .OfType<AnswerInput>()
            .Where(a => a.Position is not null)
            .GroupBy(a => a.Position!.Value)
            .ToDictionary(group => group.Key, group => group.First());

        foreach (var answer in attempt.Answers.Where(a => a.CheckedAt is null))
        {
            if (given.TryGetValue(answer.Position, out var response)) Record(answer, response);
            Grader.Grade(answer, swaps);
        }

        (attempt.Score, attempt.Percent) = Grader.Totals(attempt.Answers);
        // Exam marks nothing until now, so it has no run.
        attempt.BestRun = attempt.Mode == TestMode.Practice ? AnswerRuns.Latest(attempt.Answers).Best : null;
        attempt.FinishedAt = now;
        attempt.TimedOut = attempt.DeadlineAt is not null && (input.TimedOut || PastDeadline(attempt, now, grace));
    }

    private static bool PastDeadline(Attempt attempt, DateTimeOffset now, TimeSpan grace) =>
        attempt.DeadlineAt is { } deadline && now > deadline + grace;

    /// <summary>Writes the response on the answer. False, with nothing written, when there's no answer for the
    /// way this question runs.</summary>
    private static bool Record(AttemptAnswer answer, AnswerInput input)
    {
        switch (answer.RunAs)
        {
            case RunAs.MultipleChoice:
                if (input.Choice is not { } choice || choice < 0 || choice >= answer.Choices.Count) return false;
                answer.ResponseChoice = (short)choice;
                return true;

            case RunAs.TrueFalse:
                var picked = InputText.Clean(input.Text);
                if (picked is not (QuestionValidator.True or QuestionValidator.False)) return false;
                answer.ResponseText = picked;
                return true;

            case RunAs.Identification:
                var text = InputText.Clean(input.Text);
                if (text.Length == 0) return false;
                answer.ResponseText = text;
                return true;

            case RunAs.Enumeration:
                // One for each expected item, blanks kept so the boxes fill the same way again. Extras are ignored.
                var items = (input.Items ?? []).Take(answer.Items.Count).Select(InputText.Clean).ToList();
                if (items.All(item => item.Length == 0)) return false;
                answer.ResponseItems = items;
                return true;

            default:
                return false;
        }
    }

    private static (AttemptAnswer?, CheckRefusal) Refused(string code, string? field = null) =>
        (null, new CheckRefusal(code, field));
}
