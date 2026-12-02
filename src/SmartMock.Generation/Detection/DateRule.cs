using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;

namespace SmartMock.Generation.Detection;

/// <summary>Blanks a date, or a year that isn't part of one.</summary>
public sealed class DateRule(BasicModeRules rules, TermExtractor terms) : IDetectionRule
{
    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var dates = terms.Dates(sentence.Text);
        var years = terms.Years(sentence.Text);

        foreach (var date in dates)
        {
            findings.AddBlank(sentence, RuleNames.Date, rules.Scoring.Weights.Date, AnswerKind.Date, date);
            findings.Pool.Add(AnswerKind.Date, date.Text);
        }

        foreach (var year in years)
        {
            if (!dates.Any(date => year.Index >= date.Index && year.End <= date.End))
            {
                findings.AddBlank(sentence, RuleNames.Year, rules.Scoring.Weights.Year, AnswerKind.Year, year);
            }

            // A year inside a date still makes a good wrong option for another year.
            findings.Pool.Add(AnswerKind.Year, year.Text);
        }

        return dates.Count > 0 || years.Count > 0;
    }
}
