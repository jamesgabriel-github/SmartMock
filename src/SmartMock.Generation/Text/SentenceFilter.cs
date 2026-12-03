using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;

namespace SmartMock.Generation.Text;

/// <summary>
/// Keeps, fixes or skips a sentence, so a question only comes from one that makes sense on its own.
/// Words that point back to an earlier sentence are repaired by <see cref="ReferenceRepairer"/>.
/// </summary>
public sealed class SentenceFilter
{
    private readonly FilterRules _limits;
    private readonly LanguageRules _rules;
    private readonly Regex _negation;
    private readonly Regex _refersBack;

    /// <summary>For English sentences, where the word that points back comes first: "this method".</summary>
    public SentenceFilter(FilterRules limits, EnglishRules rules)
        : this(limits, rules, $@"(?<!\p{{L}})(?i:{Patterns.AnyOf(rules.RefersBackWords)})\s+\p{{Ll}}")
    {
    }

    /// <summary>For Filipino ones, where it follows the noun and its linker: "prosesong ito", "bansa na iyon".</summary>
    public SentenceFilter(FilterRules limits, FilipinoRules rules)
        : this(limits, rules, $@"(?:\p{{L}}ng|(?<!\p{{L}})(?i:na))\s+(?i:{Patterns.AnyOf(rules.Demonstratives)})(?!\p{{L}})")
    {
    }

    private SentenceFilter(FilterRules limits, LanguageRules rules, string refersBack)
    {
        _limits = limits;
        _rules = rules;
        _negation = Patterns.Build($@"(?<![\p{{L}}\-])(?i:{Patterns.AnyOf(rules.Negations)})(?![\p{{L}}\-])");
        _refersBack = Patterns.Build(refersBack);
    }

    public bool IsQuestion(string sentence) => sentence.TrimEnd('"', '\'', ')', ']', ' ').EndsWith('?');

    /// <summary>Many answers could fit "…do not have a cell wall".</summary>
    public bool IsNegative(string sentence) => _negation.IsMatch(sentence);

    /// <summary>Whether a word such as "this" with a noun is still there.</summary>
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

        if (words < _limits.MinWords)
        {
            return SkipReason.TooShort;
        }

        return words > _limits.MaxWords ? SkipReason.TooLong : null;
    }

    // Only a linking word set off by a comma is dropped.
    private string? FindLinkingWord(string sentence) =>
        _rules.LinkingWords.FirstOrDefault(word =>
            sentence.Length > word.Length
            && sentence[word.Length] == ','
            && sentence.StartsWith(word, StringComparison.OrdinalIgnoreCase));
}

public sealed record LinkingWordResult(string Sentence, IReadOnlyList<string> Notes);
