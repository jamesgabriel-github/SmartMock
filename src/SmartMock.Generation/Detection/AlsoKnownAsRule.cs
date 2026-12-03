using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection;

/// <summary>"X, also known as Y, …" asks what is also known as Y.</summary>
public sealed class AlsoKnownAsRule(BasicModeRules rules, QuestionBuilder builder) : IDetectionRule
{
    private readonly Regex _pattern = Patterns.Build(
        $@"^(?<article>(?:The|A|An)\s+)?(?<term>[^,]+),\s+(?:{Patterns.AnyOf(rules.Languages.En.Patterns.AlsoKnownAs)})\s+(?<alias>[^,]+),\s+.+$");

    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var match = _pattern.Match(sentence.Text);
        if (!match.Success)
        {
            return false;
        }

        var term = builder.Bare(match.Groups["term"].Value);
        if (term.Length == 0 || Words.Count(term) > rules.Languages.En.Limits.CalledAnswerMaxWords)
        {
            return false;
        }

        var prompt = QuestionBuilder.Fill(builder.Templates.AlsoKnownAs, ("alias", match.Groups["alias"].Value));
        findings.Add(sentence, RuleNames.AlsoKnownAs, rules.Scoring.Weights.AlsoKnownAs, sentence.KindOf(term), prompt, term);
        findings.AddStrongTerm(sentence, term);
        findings.Define(sentence, match.Groups["article"].Success, term);
        return true;
    }
}
