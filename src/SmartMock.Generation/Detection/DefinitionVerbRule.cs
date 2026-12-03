using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection;

/// <summary>"X refers to Y", "X means Y" and the like ask which term refers to Y.</summary>
public sealed class DefinitionVerbRule(BasicModeRules rules, QuestionBuilder builder) : IDetectionRule
{
    private readonly Regex _pattern = Patterns.Build(
        $@"^(?<article>(?:The|A|An)\s+)?(?<term>[^,]+?)\s+(?<phrase>{Patterns.AnyOf(rules.Languages.En.Patterns.DefinitionPhrases)})\s+(?<definition>.+)$");

    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var match = _pattern.Match(sentence.Text);
        if (!match.Success)
        {
            return false;
        }

        var term = builder.Bare(match.Groups["term"].Value);
        if (!DefinitionSubject.Fits(term, sentence, rules.Languages.En))
        {
            return false;
        }

        var prompt = QuestionBuilder.Fill(
            rules.Languages.En.Templates.DefinitionTermVerb,
            ("phrase", match.Groups["phrase"].Value),
            ("definition", match.Groups["definition"].Value));

        findings.Add(sentence, RuleNames.Definition, rules.Scoring.Weights.Definition, sentence.KindOf(term), prompt, term);
        findings.AddStrongTerm(sentence, term);
        findings.Define(sentence, match.Groups["article"].Success, term);
        return true;
    }
}
