using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;

namespace SmartMock.Generation.Detection;

/// <summary>Blanks a number that isn't a year or part of a date.</summary>
public sealed class NumberRule(BasicModeRules rules, TermExtractor terms) : IDetectionRule
{
    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var numbers = terms.Numbers(sentence.Text);

        foreach (var number in numbers)
        {
            findings.AddBlank(sentence, RuleNames.Number, rules.Scoring.Weights.Number, AnswerKind.Number, number);
            findings.Pool.Add(AnswerKind.Number, number.Text);
        }

        return numbers.Count > 0;
    }
}
