using SmartMock.Generation.Answers;
using SmartMock.Generation.Detection;
using SmartMock.Generation.Rules;

namespace SmartMock.Generation.Selection;

/// <summary>
/// Picks the best questions: from the highest score down, so many per sentence and each answer once.
/// Every sentence left without one is listed with the reason.
/// </summary>
public sealed class QuestionRanker(ScoringRules rules)
{
    /// <param name="candidates">With their accepted answers and wrong options, in the order found.</param>
    /// <param name="count">The most questions to pick.</param>
    public Ranking Rank(IReadOnlyList<AnalyzedSentence> sentences, IReadOnlyList<Candidate> candidates, int count)
    {
        var good = candidates.Where(candidate => candidate.Score >= rules.MinScore).ToList();
        var picked = new List<Candidate>();
        var perSentence = new Dictionary<int, int>();
        var answers = new HashSet<string>(StringComparer.Ordinal);

        // The sort keeps equal scores as found: the earlier sentence first, then the rule that ran first.
        foreach (var candidate in good.OrderByDescending(candidate => candidate.Score))
        {
            if (picked.Count == count)
            {
                break;
            }

            var taken = perSentence.GetValueOrDefault(candidate.SentenceIndex);
            if (taken == rules.MaxPerSentence || IsUsed(candidate, answers))
            {
                continue;
            }

            picked.Add(candidate);
            perSentence[candidate.SentenceIndex] = taken + 1;
            answers.UnionWith(Spellings(candidate));
        }

        var all = candidates.ToLookup(candidate => candidate.SentenceIndex);
        var usable = good.ToLookup(candidate => candidate.SentenceIndex);

        return new Ranking(
            [.. picked.OrderBy(candidate => candidate.SentenceIndex)],
            [
                .. sentences
                    .Where(sentence => !perSentence.ContainsKey(sentence.Index))
                    .Select(sentence => new SkippedSentence
                    {
                        SentenceIndex = sentence.Index,
                        Sentence = sentence.Original,
                        Reason = sentence.SkipReason ?? Reason(all[sentence.Index], usable[sentence.Index], answers),
                    }),
            ]);
    }

    private static SkipReason Reason(
        IEnumerable<Candidate> all, IEnumerable<Candidate> usable, HashSet<string> answers)
    {
        if (!all.Any())
        {
            return SkipReason.NoFact;
        }

        if (!usable.Any())
        {
            return SkipReason.LowScore;
        }

        // With a good answer still unused, only the question limit can have left the sentence out.
        return usable.All(candidate => IsUsed(candidate, answers)) ? SkipReason.DuplicateAnswer : SkipReason.OverLimit;
    }

    private static bool IsUsed(Candidate candidate, HashSet<string> answers) => Spellings(candidate).Any(answers.Contains);

    // Two answers are the same if they share a spelling: "SQL" and "Structured Query Language", or
    // "cell" and "cells". A list is the same only as a list of the same items.
    private static IEnumerable<string> Spellings(Candidate candidate) =>
        candidate.Items is { } items
            ? [string.Join(';', items.Select(WordForms.Fold).Order(StringComparer.Ordinal))]
            : candidate.AcceptedAnswers.Select(WordForms.Fold);
}

/// <summary>The questions picked and the sentences without one, both in the order of the text.</summary>
public sealed record Ranking(IReadOnlyList<Candidate> Picked, IReadOnlyList<SkippedSentence> Skipped);
