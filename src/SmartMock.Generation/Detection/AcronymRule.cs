using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;

namespace SmartMock.Generation.Detection;

/// <summary>"Full Name (ABC)" asks what ABC stands for.</summary>
public sealed class AcronymRule(BasicModeRules rules, QuestionBuilder builder, TermExtractor terms) : IDetectionRule
{
    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var pairs = terms.Acronyms(sentence.Text);

        foreach (var pair in pairs)
        {
            var prompt = QuestionBuilder.Fill(builder.Templates.Acronym, ("acronym", pair.Short));
            findings.Add(sentence, RuleNames.Acronym, rules.Scoring.Weights.Acronym, AnswerKind.AcronymMeaning, prompt, pair.Long);
            findings.Pool.Add(AnswerKind.AcronymMeaning, pair.Long);
        }

        return pairs.Count > 0;
    }
}
