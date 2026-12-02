using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection;

/// <summary>Blanks a key term. The more the text uses it, the higher it scores.</summary>
public sealed class KeyTermRule(BasicModeRules rules, TermExtractor terms) : IDetectionRule
{
    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var found = terms.KeyTerms(sentence.Text, sentence.Profile);
        var weights = rules.Scoring.Weights;

        foreach (var term in found)
        {
            findings.Pool.Add(AnswerKind.Term, term);

            var at = Words.IndexOfWhole(sentence.Text, term);
            if (at < 0)
            {
                continue;
            }

            var uses = sentence.Profile.Uses(Words.Split(term)[0]);
            var weight = Math.Min(weights.KeyTermBase + weights.KeyTermPerUse * uses, weights.KeyTermMax);
            var written = new Span(at, sentence.Text.Substring(at, term.Length));

            findings.AddBlank(sentence, RuleNames.KeyTerm, weight, AnswerKind.Term, written, term);
        }

        return found.Count > 0;
    }
}
