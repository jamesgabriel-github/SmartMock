using SmartMock.Api.Data;
using SmartMock.Generation;

namespace SmartMock.Api.TestTaking;

/// <summary>What the results page says about a percent.</summary>
public enum Verdict
{
    Excellent,
    Passed,
    Almost,
    KeepReviewing,
}

/// <summary>Grading (docs/06 section 4.2), the same for signed-in users and guests. It reads only the test's own
/// copy of a question, never the live one.</summary>
public static class Grader
{
    /// <summary>How many letters an answer needs before one typo is forgiven.</summary>
    private const int TypoMinLetters = 6;

    /// <summary>Marks the answer from the response written on it. No response scores 0.</summary>
    public static void Grade(AttemptAnswer answer, SpellingSwaps swaps)
    {
        // Only a question basic mode marked as Filipino. English and hand-written ones aren't swapped.
        var spelling = answer.Language == LanguageCodes.Filipino ? swaps : null;
        answer.MatchedBy = null;
        answer.Hit = null;
        answer.Total = null;

        switch (answer.RunAs)
        {
            case RunAs.MultipleChoice:
                var right = answer.ResponseChoice is { } choice
                    && choice >= 0 && choice < answer.Choices.Count
                    && answer.Choices[choice] == answer.Answer;
                answer.Score = right ? 1 : 0;
                break;

            case RunAs.TrueFalse:
                answer.Score = answer.ResponseText == answer.Answer ? 1 : 0;
                break;

            case RunAs.Identification:
                answer.MatchedBy = Match(answer.ResponseText, answer.Answer, answer.AcceptedAnswers, spelling);
                answer.Score = answer.MatchedBy is null ? 0 : 1;
                break;

            case RunAs.Enumeration:
                answer.Total = answer.Items.Count;
                answer.Hit = CountHits(answer.ResponseItems ?? [], answer.Items, spelling);
                answer.Score = answer.Items.Count == 0
                    ? 0
                    : Math.Round((decimal)answer.Hit.Value / answer.Items.Count, 2, MidpointRounding.AwayFromZero);
                break;

            default:
                throw new InvalidOperationException($"No grading for {answer.RunAs}.");
        }
    }

    /// <summary>How a typed answer matches, or null when it's wrong.</summary>
    /// <param name="swaps">For a Filipino question, the spellings that count as the same; otherwise null.</param>
    public static MatchedBy? Match(
        string? given, string answer, IReadOnlyList<string> alternates, SpellingSwaps? swaps = null)
    {
        var typed = AnswerNormalizer.Normalize(given);
        if (typed.Length == 0) return null;

        var expected = AnswerNormalizer.Normalize(answer);
        var others = alternates.Select(AnswerNormalizer.Normalize).ToList();

        // Answers equal as typed stay equal after the swaps, so this covers both.
        string Swapped(string text) => swaps?.Apply(text) ?? text;
        var swapped = Swapped(typed);
        if (swapped == Swapped(expected)) return MatchedBy.Exact;
        if (others.Any(other => swapped == Swapped(other))) return MatchedBy.Alternate;

        // A typo is looked for as typed too, since a swap can turn one wrong letter into two. Each comparison
        // counts the letters of the saved answer as it compares it.
        return others.Prepend(expected)
            .Any(saved => OneTypoApart(typed, saved) || OneTypoApart(swapped, Swapped(saved)))
            ? MatchedBy.Typo
            : null;
    }

    /// <summary>The test's score and rounded percent, halves up.</summary>
    public static (decimal Score, int Percent) Totals(IReadOnlyCollection<AttemptAnswer> answers)
    {
        var score = answers.Sum(a => a.Score ?? 0);
        var percent = answers.Count == 0
            ? 0
            : (int)Math.Round(score * 100 / answers.Count, MidpointRounding.AwayFromZero);
        return (score, percent);
    }

    /// <param name="passMark">Tests:PassMark, the percent that passes.</param>
    public static Verdict VerdictFor(int percent, int passMark) =>
        percent >= 90 ? Verdict.Excellent
        : percent >= passMark ? Verdict.Passed
        : percent >= 50 ? Verdict.Almost
        : Verdict.KeepReviewing;

    /// <summary>One wrong, missing or extra character in an answer of 6 or more letters. That character has to
    /// be a letter or a space: a digit or a symbol is never a typo, so 1898 isn't 1899 (Gab, 2026-12-02).</summary>
    private static bool OneTypoApart(string typed, string saved)
    {
        if (Math.Abs(typed.Length - saved.Length) > 1 || saved.Count(char.IsLetter) < TypoMinLetters) return false;

        var same = typed.AsSpan().CommonPrefixLength(saved);
        if (typed.Length == saved.Length)
        {
            return same < saved.Length
                && Forgivable(typed[same]) && Forgivable(saved[same])
                && typed.AsSpan(same + 1).SequenceEqual(saved.AsSpan(same + 1));
        }

        var (longer, shorter) = typed.Length > saved.Length ? (typed, saved) : (saved, typed);
        return Forgivable(longer[same]) && longer.AsSpan(same + 1).SequenceEqual(shorter.AsSpan(same));
    }

    private static bool Forgivable(char character) => char.IsLetter(character) || character == ' ';

    /// <summary>The most expected items the response items can cover, in any order, with each used once. A
    /// typo can make a response fit two items, so an earlier pick is moved when that frees an item.</summary>
    private static int CountHits(IReadOnlyList<string> given, IReadOnlyList<string> expected, SpellingSwaps? swaps)
    {
        var fits = given
            .Select(response => Enumerable.Range(0, expected.Count)
                .Where(index => Match(response, expected[index], [], swaps) is not null)
                .ToList())
            .ToList();
        var takenBy = new int?[expected.Count];

        bool Place(int response, HashSet<int> tried)
        {
            foreach (var item in fits[response])
            {
                if (!tried.Add(item)) continue;
                if (takenBy[item] is { } other && !Place(other, tried)) continue;

                takenBy[item] = response;
                return true;
            }

            return false;
        }

        return Enumerable.Range(0, given.Count).Count(response => Place(response, []));
    }
}
