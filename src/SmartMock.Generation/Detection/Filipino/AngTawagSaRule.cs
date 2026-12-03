using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection.Filipino;

/// <summary>"X ang tawag sa Y" asks what Y is called.</summary>
internal sealed class AngTawagSaRule(BasicModeRules rules, QuestionBuilder builder) : IDetectionRule
{
    private readonly Regex _pattern = FilipinoTerm.Sentence(
        rules.Languages.Fil.Patterns.AngTawagSa, ("term", "[^,]+?"), ("definition", ".+"));

    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var match = _pattern.Match(sentence.Text);
        if (!match.Success)
        {
            return false;
        }

        var written = match.Groups["term"].Value;
        var term = builder.Bare(written);
        if (!FilipinoTerm.Fits(term, sentence, rules.Languages.Fil))
        {
            return false;
        }

        // "Normalisasyon" has its capital only because it opens the sentence.
        if (written == term && IsOnlyOpeningCapital(term, sentence))
        {
            term = Words.LowercaseFirst(term);
        }

        var prompt = QuestionBuilder.Fill(builder.Templates.DefinitionTerm, ("definition", match.Groups["definition"].Value));
        findings.Add(sentence, RuleNames.Called, rules.Scoring.Weights.Called, sentence.KindOf(term), prompt, term);
        findings.AddStrongTerm(sentence, term);
        findings.Define(sentence, hadArticle: true, term);
        return true;
    }

    private static bool IsOnlyOpeningCapital(string term, SentenceContext sentence) =>
        char.IsUpper(term[0]) && !term.Skip(1).Any(char.IsUpper) && !sentence.Profile.IsProper(term);
}
