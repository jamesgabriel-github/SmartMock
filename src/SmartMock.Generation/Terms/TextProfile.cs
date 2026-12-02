using System.Text.RegularExpressions;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Terms;

/// <summary>What can only be known from the whole text: how often a word is used and which words are names.</summary>
public sealed partial class TextProfile
{
    private readonly IReadOnlyList<string> _sentences;
    private readonly Dictionary<string, int> _uses = new(StringComparer.Ordinal);
    private readonly Dictionary<string, bool> _proper = new(StringComparer.Ordinal);

    public TextProfile(IReadOnlyList<string> sentences)
    {
        _sentences = sentences;
        Acronyms = [];

        foreach (var sentence in sentences)
        {
            foreach (var word in WordsOf(sentence))
            {
                var key = word.ToLowerInvariant();
                _uses[key] = _uses.GetValueOrDefault(key) + 1;
            }
        }
    }

    public IReadOnlyList<AcronymPair> Acronyms { get; init; }

    /// <summary>How many times the word is used in the text, in any letter case.</summary>
    public int Uses(string word) => _uses.GetValueOrDefault(word.ToLowerInvariant());

    /// <summary>The words of a sentence, without punctuation. Hyphenated words stay whole.</summary>
    public static IEnumerable<string> WordsOf(string sentence) =>
        NotAWord().Split(sentence).Select(word => word.Trim('-')).Where(word => word.Length > 0);

    /// <summary>
    /// A capitalised term is a real name only if it's capitalised somewhere other than the start of
    /// a sentence (so "Photosynthesis" at the start is an ordinary term), or it's like SQL or MySQL.
    /// </summary>
    public bool IsProper(string term)
    {
        if (_proper.TryGetValue(term, out var known))
        {
            return known;
        }

        var proper = LooksLikeAcronym(term)
            || (term.Length > 0 && char.IsUpper(term[0]) && IsWrittenMidSentence(term));

        return _proper[term] = proper;
    }

    public static bool LooksLikeAcronym(string term) => AcronymShape().IsMatch(term);

    private bool IsWrittenMidSentence(string term) =>
        _sentences.Any(sentence =>
            Words.IndexOfWhole(sentence, term, Math.Min(Words.FirstLetter(sentence) + 1, sentence.Length), StringComparison.Ordinal) >= 0);

    [GeneratedRegex(@"[^\p{L}-]+")]
    private static partial Regex NotAWord();

    [GeneratedRegex(@"^\p{Lu}{2,}|\p{Ll}\p{Lu}")]
    private static partial Regex AcronymShape();
}

/// <summary>"Structured Query Language (SQL)": the short and the long form.</summary>
public sealed record AcronymPair(string Short, string Long);
