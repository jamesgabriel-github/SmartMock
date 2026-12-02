using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;

namespace SmartMock.Generation.Text;

/// <summary>
/// Keeps, fixes or skips a sentence, so a question only comes from one that makes sense on its own.
/// Words that point back to an earlier sentence are repaired by <see cref="ReferenceRepairer"/>.
/// </summary>
public sealed class SentenceFilter(FilterRules limits, EnglishRules rules)
{
    private readonly Regex _negation =
        Patterns.Build($@"(?<![\p{{L}}\-])(?i:{Patterns.AnyOf(rules.Negations)})(?![\p{{L}}\-])");

    private readonly Regex _refersBack =
        Patterns.Build($@"(?<!\p{{L}})(?i:{Patterns.AnyOf(rules.RefersBackWords)})\s+\p{{Ll}}");

    public bool IsQuestion(string sentence) => sentence.TrimEnd('"', '\'', ')', ']', ' ').EndsWith('?');

    /// <summary>Many answers could fit "…do not have a cell wall".</summary>
    public bool IsNegative(string sentence) => _negation.IsMatch(sentence);

    /// <summary>Whether "this", "these" or "those" with a noun is still there.</summary>
    public bool StillPointsBack(string sentence) => _refersBack.IsMatch(sentence);

    /// <summary>"However, animal cells…" becomes "Animal cells…".</summary>
    public LinkingWordResult DropLinkingWords(string sentence)
    {
        var notes = new List<string>();

        while (FindLinkingWord(sentence) is { } word)
        {
            var rest = sentence[(word.Length + 1)..].TrimStart();
            if (rest.Length == 0)
            {
                break;
            }

            sentence = char.ToUpperInvariant(rest[0]) + rest[1..];
            notes.Add($"dropped '{word},'");
        }

        return new LinkingWordResult(sentence, notes);
    }

    /// <summary>Why the sentence is the wrong length for a question, or null if it isn't.</summary>
    public SkipReason? CheckLength(string sentence)
    {
        var words = Words.Count(sentence);

        if (words < limits.MinWords)
        {
            return SkipReason.TooShort;
        }

        return words > limits.MaxWords ? SkipReason.TooLong : null;
    }

    // Only a linking word set off by a comma is dropped.
    private string? FindLinkingWord(string sentence) =>
        rules.LinkingWords.FirstOrDefault(word =>
            sentence.Length > word.Length
            && sentence[word.Length] == ','
            && sentence.StartsWith(word, StringComparison.OrdinalIgnoreCase));
}

public sealed record LinkingWordResult(string Sentence, IReadOnlyList<string> Notes);
