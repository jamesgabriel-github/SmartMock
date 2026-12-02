using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;

namespace SmartMock.Generation.Detection;

/// <summary>A person's name that opens a sentence, followed by a verb, becomes "Who …?".</summary>
public sealed class WhoRule(BasicModeRules rules, QuestionBuilder builder) : IDetectionRule
{
    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var subject = sentence.Names.FirstOrDefault(name => name.IsWhoSubject);
        if (subject is null)
        {
            return false;
        }

        var rest = sentence.Text[subject.Span.End..].TrimStart();
        var prompt = QuestionBuilder.Fill(builder.Templates.Who, ("rest", rest));
        findings.Add(sentence, RuleNames.Who, rules.Scoring.Weights.Who, AnswerKind.Person, prompt, subject.Span.Text);
        return true;
    }
}
