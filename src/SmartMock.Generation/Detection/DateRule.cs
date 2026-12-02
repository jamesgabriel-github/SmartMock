using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;

namespace SmartMock.Generation.Detection;

/// <summary>Blanks a date, or a year that isn't part of one.</summary>
public sealed class DateRule(BasicModeRules rules, QuestionBuilder builder, TermExtractor terms) : IDetectionRule
{
    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var dates = terms.Dates(sentence.Text);
        var years = terms.Years(sentence.Text);

        foreach (var date in dates)
        {
            findings.Add(
                sentence, RuleNames.Date, rules.Scoring.Weights.Date, AnswerKind.Date,
                builder.Blank(sentence.Text, date), date.Text);
            findings.Pool.Add(AnswerKind.Date, date.Text);
        }

        foreach (var year in years)
        {
            if (!dates.Any(date => year.Index >= date.Index && year.End <= date.End))
            {
                findings.Add(
                    sentence, RuleNames.Year, rules.Scoring.Weights.Year, AnswerKind.Year,
                    builder.Blank(sentence.Text, year), year.Text);
            }

            // A year inside a date still makes a good wrong option for another year.
            findings.Pool.Add(AnswerKind.Year, year.Text);
        }

        return dates.Count > 0 || years.Count > 0;
    }
}
