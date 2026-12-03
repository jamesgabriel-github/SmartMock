using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection;

/// <summary>"Y is called X" asks what Y is called.</summary>
public sealed class CalledRule(BasicModeRules rules, QuestionBuilder builder) : IDetectionRule
{
    private readonly Regex _pattern = Patterns.Build(
        $@"^(?<subject>.+?)\s+(?<verb>{Patterns.AnyOf(rules.Languages.En.Patterns.DefinitionVerbs)})\s+(?:also\s+)?(?<phrase>{Patterns.AnyOf(rules.Languages.En.Patterns.CalledPhrases)})\s+(?<article>(?:the|a|an)\s+)?(?<term>[^,]+)$");

    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var match = _pattern.Match(sentence.Text);
        if (!match.Success)
        {
            return false;
        }

        var english = rules.Languages.En;
        var term = builder.Bare(match.Groups["term"].Value);

        // "was named after the king" doesn't say what something is called.
        if (term.Length == 0
            || Words.Count(term) > english.Limits.CalledAnswerMaxWords
            || english.NotCalledAnswerStarts.Contains(Words.Split(term)[0]))
        {
            return false;
        }

        var prompt = QuestionBuilder.Fill(
            rules.Languages.En.Templates.Called,
            ("verb", match.Groups["verb"].Value),
            ("subject", QuestionBuilder.LowercaseArticle(match.Groups["subject"].Value)),
            ("calledPhrase", match.Groups["phrase"].Value));

        findings.Add(sentence, RuleNames.Called, rules.Scoring.Weights.Called, sentence.KindOf(term), prompt, term);
        findings.AddStrongTerm(sentence, term);
        findings.Define(sentence, match.Groups["article"].Success, term);
        return true;
    }
}
