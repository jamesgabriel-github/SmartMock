using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection.Filipino;

/// <summary>"Tinatawag na X ang Y" and "Ang Y ay tinatawag na X" ask what Y is called.</summary>
internal sealed class TinatawagNaRule(BasicModeRules rules, QuestionBuilder builder) : IDetectionRule
{
    private readonly IReadOnlyList<Regex> _patterns =
    [
        .. rules.Languages.Fil.Patterns.TinatawagNa.Select(shape =>
            FilipinoTerm.Sentence(shape, ("term", "[^,]+?"), ("definition", ".+?"))),
    ];

    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var match = _patterns.Select(pattern => pattern.Match(sentence.Text)).FirstOrDefault(found => found.Success);
        if (match is null)
        {
            return false;
        }

        var filipino = rules.Languages.Fil;
        var written = match.Groups["term"].Value;
        var term = builder.Bare(written);
        if (!FilipinoTerm.Fits(term, sentence, filipino) || Words.Count(term) > filipino.Limits.CalledAnswerMaxWords)
        {
            return false;
        }

        var prompt = QuestionBuilder.Fill(builder.Templates.DefinitionTerm, ("definition", match.Groups["definition"].Value));
        findings.Add(sentence, RuleNames.Called, rules.Scoring.Weights.Called, sentence.KindOf(term), prompt, term);
        findings.AddStrongTerm(sentence, term);
        findings.Define(sentence, hadArticle: true, FilipinoTerm.WithPlural(written, term));
        return true;
    }
}
