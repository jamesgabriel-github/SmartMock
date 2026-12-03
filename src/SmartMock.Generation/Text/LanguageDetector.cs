using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;

namespace SmartMock.Generation.Text;

/// <summary>
/// Which language's rules a sentence gets, from its marker words. A Taglish sentence such as
/// "Ang database ay isang organized collection ng data" is Filipino: its grammar words decide.
/// </summary>
public sealed class LanguageDetector(BasicModeRules rules)
{
    private readonly HashSet<string> _english = new(rules.Languages.En.Markers, StringComparer.Ordinal);
    private readonly HashSet<string> _filipino = new(rules.Languages.Fil.Markers, StringComparer.Ordinal);

    /// <summary>
    /// <see cref="LanguageCodes.Filipino"/> when the sentence has a Filipino marker and at least as many of
    /// them as English ones. Otherwise <see cref="LanguageCodes.English"/>, also when it has neither.
    /// </summary>
    public string Detect(string sentence)
    {
        var words = TextProfile.WordsOf(sentence).ToList();
        var filipino = Count(words, _filipino);

        return filipino > 0 && filipino >= Count(words, _english) ? LanguageCodes.Filipino : LanguageCodes.English;
    }

    // A capital counts only on the first word: "Na" in the middle of a sentence is sodium.
    private static int Count(List<string> words, HashSet<string> markers) =>
        words.Where((word, index) => markers.Contains(index == 0 ? Words.LowercaseFirst(word) : word)).Count();
}
