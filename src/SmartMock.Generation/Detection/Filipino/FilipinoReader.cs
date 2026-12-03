using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection.Filipino;

/// <summary>
/// Reads a Filipino or Taglish sentence. "Si", "ni" and "kay" say which names are people's, so unlike
/// English there's no guessing from the shape of a name: "Noli Me Tangere" isn't a person.
/// </summary>
internal sealed partial class FilipinoReader : LanguageReader
{
    private readonly Regex _personMarker;
    private readonly SinoRule _sino;

    public FilipinoReader(BasicModeRules rules)
        : this(
            rules,
            new TermExtractor(rules.Languages.Fil, rules.Languages.En),
            new QuestionBuilder(rules.Languages.Fil))
    {
    }

    private FilipinoReader(BasicModeRules rules, TermExtractor terms, QuestionBuilder builder)
        : this(rules, terms, builder, new SinoRule(rules, builder))
    {
    }

    private FilipinoReader(BasicModeRules rules, TermExtractor terms, QuestionBuilder builder, SinoRule sino)
        : base(
            LanguageCodes.Filipino,
            new SentenceFilter(rules.Filters, rules.Languages.Fil),
            new ReferenceRepairer(rules.Languages.Fil, rules.Scoring.Penalties),
            terms,
            builder,
            [
                new AcronymRule(rules, builder, terms),

                // A sentence defines something in one way only.
                new FirstMatchingRule(
                    new KilalaBilangRule(rules, builder),
                    new TinatawagNaRule(rules, builder),
                    new AngTawagSaRule(rules, builder),
                    new IbigSabihinRule(rules, builder),
                    new FilipinoDefinitionRule(rules, builder)),

                new EnumerationRule(rules, rules.Languages.Fil, builder),
                new KailanRule(rules, builder, terms),
                new DateRule(rules, terms),
                new NumberRule(rules, terms),
                sino,
                new NameRule(rules),
                new KeyTermRule(rules, terms),
            ])
    {
        _personMarker = Patterns.Build(
            $@"(?<!\p{{L}})(?i:{Patterns.AnyOf(rules.Languages.Fil.PersonMarkers)})\s+[""'(]?$");
        _sino = sino;
    }

    protected override NameMention Mention(string sentence, Span name, TextProfile profile)
    {
        var before = sentence[..name.Index];
        var kind = Terms.IsTitle(sentence, name) ? AnswerKind.Title
            : _personMarker.IsMatch(before) ? AnswerKind.Person
            : AnswerKind.Name;
        var opens = OpeningSi().IsMatch(before);
        var isWho = kind == AnswerKind.Person && opens && _sino.RestAfter(sentence, name.Text) is not null;
        return new NameMention(name, kind, isWho, opens);
    }

    // "Si" and nothing else before the name. "Sina" names more than one person.
    [GeneratedRegex(@"^[""'(]?Si\s+$")]
    private static partial Regex OpeningSi();
}
