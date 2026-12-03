using SmartMock.Generation.Detection;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Answers;

/// <summary>
/// The wrong options for a question: other things of the same sort from the text, then made-up years,
/// dates and numbers. A question gets as many as it needs or none, never a silly one to fill the gap.
/// </summary>
public sealed class DistractorPicker(BasicModeRules rules, WordForms forms, MadeUpValues madeUp)
{
    /// <param name="accepted">Every way of writing the answer, so that none of them is offered as wrong.</param>
    public IReadOnlyList<string> Pick(Candidate candidate, IReadOnlyList<string> accepted, TermPool pool)
    {
        // An enumeration is never multiple choice.
        if (candidate.Kind == AnswerKind.List)
        {
            return [];
        }

        var needed = rules.Distractors.Needed;
        var chosen = new List<string>(needed);

        foreach (var option in FromText(candidate, pool).Concat(madeUp.For(candidate)))
        {
            if (Fits(option, candidate, accepted, chosen))
            {
                chosen.Add(option);
                if (chosen.Count == needed)
                {
                    return chosen;
                }
            }
        }

        return [];
    }

    // Terms from defining and list rules first, then those about as long as the answer, then as found.
    private IEnumerable<string> FromText(Candidate candidate, TermPool pool)
    {
        var strong = pool.Strong(candidate.Kind).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var length = Words.Count(candidate.Answer);

        return pool.Strong(candidate.Kind)
            .Concat(pool.All(candidate.Kind))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Where(option => SameSort(candidate, option))
            .OrderBy(option => strong.Contains(option) ? 0 : 1)
            .ThenBy(option => Math.Abs(Words.Count(option) - length));
    }

    // A number needs the same unit, and a date the same form.
    private bool SameSort(Candidate candidate, string option) => candidate.Kind switch
    {
        AnswerKind.Number => NumberAnswer.Read(option)?.Unit == NumberAnswer.Read(candidate.Answer)?.Unit,
        AnswerKind.Date => SameForm(DateAnswer.Read(option), DateAnswer.Read(candidate.Answer)),
        _ => true,
    };

    // A full date doesn't go with "June 1898", nor "Hunyo 12, 1898" with "June 12, 1898" or the "ika-" form.
    private bool SameForm(DateAnswer? first, DateAnswer? second) =>
        first?.Day is null == second?.Day is null
        && first?.Ordinal == second?.Ordinal
        && IsFilipinoMonth(first?.Month) == IsFilipinoMonth(second?.Month);

    private bool IsFilipinoMonth(string? month) => rules.Languages.Fil.Months.Contains(month ?? "");

    private bool Fits(string option, Candidate candidate, IReadOnlyList<string> accepted, List<string> chosen)
    {
        var kind = candidate.Kind;

        // Not the answer, however it's written, and not already shown in the question.
        if (accepted.Any(answer => Same(kind, option, answer)) || Holds(candidate.Prompt, option))
        {
            return false;
        }

        // "cell wall" is no option for "wall", nor beside it.
        return !Overlap(kind, option, candidate.Answer)
            && !chosen.Any(other => Same(kind, option, other) || Overlap(kind, option, other));
    }

    private bool Same(AnswerKind kind, string first, string second) => kind switch
    {
        AnswerKind.Term => forms.SameNoun(first, second),
        AnswerKind.Number when NumberAnswer.Read(first) is { } one && NumberAnswer.Read(second) is { } other =>
            one.Value == other.Value && one.Unit == other.Unit,
        _ => WordForms.Fold(first) == WordForms.Fold(second),
    };

    // Years, dates and numbers differ by value: "1,500" doesn't give away "500".
    private static bool Overlap(AnswerKind kind, string first, string second) =>
        kind is not (AnswerKind.Year or AnswerKind.Date or AnswerKind.Number)
        && (Holds(first, second) || Holds(second, first));

    // As whole words: "SQL" isn't in "MySQL".
    private static bool Holds(string text, string words) =>
        Words.IndexOfWhole(WordForms.Fold(text), WordForms.Fold(words)) >= 0;
}
