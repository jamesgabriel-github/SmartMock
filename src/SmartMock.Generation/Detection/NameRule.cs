using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;

namespace SmartMock.Generation.Detection;

/// <summary>Blanks a person, a title or another name.</summary>
public sealed class NameRule(BasicModeRules rules, QuestionBuilder builder) : IDetectionRule
{
    public bool Detect(SentenceContext sentence, Findings findings)
    {
        foreach (var name in sentence.Names)
        {
            findings.Pool.Add(name.Kind, name.Span.Text);

            // "Who …?" already asks about this one.
            if (name.IsWhoSubject)
            {
                continue;
            }

            var (rule, weight) = name.Kind switch
            {
                AnswerKind.Person => (RuleNames.Person, rules.Scoring.Weights.Person),
                AnswerKind.Title => (RuleNames.Title, rules.Scoring.Weights.Title),
                _ => (RuleNames.Name, rules.Scoring.Weights.Name),
            };

            findings.Add(sentence, rule, weight, name.Kind, builder.Blank(sentence.Text, name.Span), name.Span.Text);
        }

        return sentence.Names.Count > 0;
    }
}
