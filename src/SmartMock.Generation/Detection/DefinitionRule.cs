using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection;

/// <summary>"X is a, an or the Y" asks which term Y is, or what Y is when it reads better.</summary>
public sealed class DefinitionRule(BasicModeRules rules, QuestionBuilder builder) : IDetectionRule
{
    private readonly Regex _pattern = Patterns.Build(
        $@"^(?<article>(?:The|A|An)\s+)?(?<term>[^,]+?)\s+(?<verb>{Patterns.AnyOf(rules.Languages.En.Patterns.DefinitionVerbs)})\s+(?<definition>(?:{Patterns.AnyOf(rules.Languages.En.Articles)})\s+.+)$");

    // "the cell wall, the membrane, and the nucleus" is a list, not a definition.
    private readonly Regex _list = Patterns.Build(
        $@",\s*(?:{Patterns.AnyOf(rules.Languages.En.Conjunctions)})\s");

    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var match = _pattern.Match(sentence.Text);
        if (!match.Success)
        {
            return false;
        }

        var term = builder.Bare(match.Groups["term"].Value);
        var definition = match.Groups["definition"].Value;
        if (!DefinitionSubject.Fits(term, sentence, rules.Languages.En) || _list.IsMatch(definition))
        {
            return false;
        }

        // "A primary key is…" is an ordinary term. "Photosynthesis is…" and "The Katipunan was…" read as "What is…?".
        var hadArticle = match.Groups["article"].Success;
        var template = hadArticle && char.IsLower(term[0])
            ? rules.Languages.En.Templates.DefinitionTerm
            : rules.Languages.En.Templates.DefinitionName;
        var prompt = QuestionBuilder.Fill(template, ("verb", match.Groups["verb"].Value), ("definition", definition));

        findings.Add(sentence, RuleNames.Definition, rules.Scoring.Weights.Definition, sentence.KindOf(term), prompt, term);
        findings.AddStrongTerm(sentence, term);
        findings.Define(sentence, hadArticle, term);
        return true;
    }
}
