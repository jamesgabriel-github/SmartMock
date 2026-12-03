using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection;

/// <summary>
/// One language's way of reading a sentence: how it's filtered and repaired, what's found in it, how
/// questions are worded, and the detection rules, in the order that settles ties between equal scores.
/// </summary>
internal abstract class LanguageReader(
    string language,
    SentenceFilter filter,
    ReferenceRepairer repairer,
    TermExtractor terms,
    QuestionBuilder builder,
    IReadOnlyList<IDetectionRule> rules)
{
    /// <summary>One of <see cref="LanguageCodes"/>.</summary>
    public string Language => language;

    public SentenceFilter Filter => filter;
    public ReferenceRepairer Repairer => repairer;
    public TermExtractor Terms => terms;
    public QuestionBuilder Builder => builder;
    public IReadOnlyList<IDetectionRule> Rules => rules;

    /// <summary>The names in a sentence, each with what sort of name it is.</summary>
    public IReadOnlyList<NameMention> Mentions(string sentence, TextProfile profile) =>
        [.. terms.Names(sentence, profile).Select(name => Mention(sentence, name, profile))];

    protected abstract NameMention Mention(string sentence, Span name, TextProfile profile);
}
