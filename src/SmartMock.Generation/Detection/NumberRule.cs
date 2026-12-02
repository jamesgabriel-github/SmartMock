using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;

namespace SmartMock.Generation.Detection;

/// <summary>Blanks a number that isn't a year or part of a date.</summary>
public sealed class NumberRule(BasicModeRules rules, QuestionBuilder builder, TermExtractor terms) : IDetectionRule
{
    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var numbers = terms.Numbers(sentence.Text);

        foreach (var number in numbers)
        {
            findings.Add(
                sentence, RuleNames.Number, rules.Scoring.Weights.Number, AnswerKind.Number,
                builder.Blank(sentence.Text, number), number.Text);
            findings.Pool.Add(AnswerKind.Number, number.Text);
        }

        return numbers.Count > 0;
    }
}
