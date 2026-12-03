using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection;

internal sealed partial class EnglishReader : LanguageReader
{
    private readonly EnglishRules _english;

    public EnglishReader(BasicModeRules rules)
        : this(rules, new TermExtractor(rules.Languages.En), new QuestionBuilder(rules.Languages.En))
    {
    }

    private EnglishReader(BasicModeRules rules, TermExtractor terms, QuestionBuilder builder)
        : base(
            LanguageCodes.English,
            new SentenceFilter(rules.Filters, rules.Languages.En),
            new ReferenceRepairer(rules.Languages.En, rules.Scoring.Penalties),
            terms,
            builder,
            [
                new AcronymRule(rules, builder, terms),

                // A sentence defines something in one way only.
                new FirstMatchingRule(
                    new AlsoKnownAsRule(rules, builder),
                    new CalledRule(rules, builder),
                    new DefinitionVerbRule(rules, builder),
                    new DefinitionRule(rules, builder)),

                new EnumerationRule(rules, builder),
                new YearQuestionRule(rules, builder),
                new DateRule(rules, terms),
                new NumberRule(rules, terms),
                new WhoRule(rules, builder),
                new NameRule(rules),
                new KeyTermRule(rules, terms),
            ]) =>
        _english = rules.Languages.En;

    protected override NameMention Mention(string sentence, Span name, TextProfile profile)
    {
        // "Random Access Memory (RAM)" is shaped like a person's name, but the acronym says otherwise.
        var kind = Terms.IsTitle(sentence, name) ? AnswerKind.Title
            : Terms.IsPerson(name.Text) && !profile.Acronyms.Any(pair => pair.Long == name.Text) ? AnswerKind.Person
            : AnswerKind.Name;
        var opens = name.Index == Words.FirstLetter(sentence);
        var isWho = kind == AnswerKind.Person && opens && IsFollowedByVerb(sentence, name);
        return new NameMention(name, kind, isWho, opens);
    }

    // Without a dictionary, a lowercase word after the name stands for a verb. "and" means more people follow.
    private bool IsFollowedByVerb(string sentence, Span name)
    {
        var match = LowercaseWord().Match(sentence, name.End);
        return match.Success && !_english.Conjunctions.Contains(match.Groups["word"].Value);
    }

    [GeneratedRegex(@"\G\s+(?<word>\p{Ll}+)")]
    private static partial Regex LowercaseWord();
}
