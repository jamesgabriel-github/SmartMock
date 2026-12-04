using SmartMock.Generation.Rules;

namespace SmartMock.Api.TestTaking;

/// <summary>Borrowed words are spelled more than one way in Filipino (normalisasyon and normalization), so the
/// answers to Filipino questions are also compared with a few spellings swapped (docs/06 section 4.2). The pairs
/// are grading.spellingSwaps in the rules file.</summary>
public sealed class SpellingSwaps(BasicModeRules rules)
{
    private readonly IReadOnlyList<IReadOnlyList<string>> _pairs = rules.Grading.SpellingSwaps;

    /// <param name="text">An answer already normalized, so it's in lowercase.</param>
    public string Apply(string text)
    {
        // In the order given: "tion" becomes "syon" before "y" becomes "i".
        foreach (var pair in _pairs) text = text.Replace(pair[0], pair[1], StringComparison.Ordinal);
        return text;
    }
}
