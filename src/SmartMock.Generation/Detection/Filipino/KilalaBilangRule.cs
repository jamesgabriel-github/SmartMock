using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection.Filipino;

/// <summary>"Ang X, na kilala rin bilang Y, …" asks what is also known as Y.</summary>
internal sealed class KilalaBilangRule(BasicModeRules rules, QuestionBuilder builder) : IDetectionRule
{
    private readonly Regex _pattern = FilipinoTerm.Sentence(
        rules.Languages.Fil.Patterns.KilalaBilang, ("term", "[^,]+?"), ("alias", "[^,]+?"), ("rest", ".+"));

    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var match = _pattern.Match(sentence.Text);
        if (!match.Success)
        {
            return false;
        }

        var written = match.Groups["term"].Value;
        var term = builder.Bare(written);
        if (term.Length == 0 || Words.Count(term) > rules.Languages.Fil.Limits.CalledAnswerMaxWords)
        {
            return false;
        }

        var prompt = QuestionBuilder.Fill(builder.Templates.AlsoKnownAs, ("alias", match.Groups["alias"].Value));
        findings.Add(sentence, RuleNames.AlsoKnownAs, rules.Scoring.Weights.AlsoKnownAs, sentence.KindOf(term), prompt, term);
        findings.AddStrongTerm(sentence, term);
        findings.Define(sentence, hadArticle: true, FilipinoTerm.WithPlural(written, term));
        return true;
    }
}
