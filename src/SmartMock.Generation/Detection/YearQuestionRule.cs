using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection;

/// <summary>"X was … in YEAR", with no comma in X, asks in what year.</summary>
public sealed class YearQuestionRule(BasicModeRules rules, QuestionBuilder builder) : IDetectionRule
{
    private readonly Regex _pattern = Patterns.Build(
        $@"^(?<subject>[^,]+?)\s+(?<verb>was|were)\s+(?<rest>[^,]+?)\s+(?:{Patterns.AnyOf(rules.Languages.En.Patterns.YearPrepositions)})\s+(?<year>1\d{{3}}|20\d{{2}})$");

    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var match = _pattern.Match(sentence.Text);
        if (!match.Success)
        {
            return false;
        }

        var prompt = QuestionBuilder.Fill(
            builder.Templates.YearQuestion,
            ("verb", match.Groups["verb"].Value),
            ("subject", QuestionBuilder.LowercaseArticle(match.Groups["subject"].Value)),
            ("rest", match.Groups["rest"].Value));

        findings.Add(
            sentence, RuleNames.YearQuestion, rules.Scoring.Weights.YearQuestion, AnswerKind.Year,
            prompt, match.Groups["year"].Value);
        return true;
    }
}
