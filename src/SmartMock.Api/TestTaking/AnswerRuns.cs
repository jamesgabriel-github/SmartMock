using SmartMock.Api.Data;

namespace SmartMock.Api.TestTaking;

/// <summary>How many questions in a row were fully right, at one point in a Practice test.</summary>
/// <param name="Current">The run that's going: 0 right after anything less than a full score.</param>
/// <param name="Best">The longest run up to that point.</param>
public readonly record struct Run(int Current, int Best);

/// <summary>The "in a row" counter and best_run (docs/06 section 4.2). Both follow the order the answers were
/// checked in, not the order of the questions, and answers never checked don't count.</summary>
public static class AnswerRuns
{
    /// <summary>Each checked answer, in the order checked, with the run as it stood right after it.</summary>
    public static IEnumerable<(AttemptAnswer Answer, Run Run)> Walk(IEnumerable<AttemptAnswer> answers)
    {
        var run = new Run(0, 0);
        var inOrder = answers
            .Where(a => a.CheckedAt is not null)
            .OrderBy(a => a.CheckedAt)
            .ThenBy(a => a.Position);
        foreach (var answer in inOrder)
        {
            // A partly right enumeration ends the run too.
            var current = answer.Score == 1 ? run.Current + 1 : 0;
            run = new Run(current, Math.Max(run.Best, current));
            yield return (answer, run);
        }
    }

    /// <summary>The run after the latest check; nothing checked is a run of 0.</summary>
    public static Run Latest(IEnumerable<AttemptAnswer> answers) =>
        Walk(answers).Select(step => step.Run).LastOrDefault();
}
