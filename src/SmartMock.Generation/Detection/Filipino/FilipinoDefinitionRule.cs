using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection.Filipino;

/// <summary>
/// "Ang X ay isang Y" or "Ang X ay ang Y" asks what Y is called. "Ang dahon ay berde" only describes.
/// </summary>
internal sealed class FilipinoDefinitionRule(BasicModeRules rules, QuestionBuilder builder) : IDetectionRule
{
    private readonly Regex _pattern = FilipinoTerm.Sentence(
        rules.Languages.Fil.Patterns.Definition, ("term", "[^,]+?"), ("definition", ".+"));

    // "ang cell wall, cell membrane, at nucleus" and "ang ugat, tangkay at dahon" are lists, not definitions.
    private readonly Regex _list = Patterns.Build(
        $@",\s*(?:{Patterns.AnyOf(rules.Languages.Fil.Conjunctions)})\s|(?<=\say\sang\s[^,]+),[^,]*\s(?:{Patterns.AnyOf(rules.Languages.Fil.Conjunctions)})\s");

    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var match = _pattern.Match(sentence.Text);
        if (!match.Success)
        {
            return false;
        }

        var written = match.Groups["term"].Value;
        var term = builder.Bare(written);
        if (!FilipinoTerm.Fits(term, sentence, rules.Languages.Fil) || _list.IsMatch(sentence.Text))
        {
            return false;
        }

        var prompt = QuestionBuilder.Fill(builder.Templates.DefinitionTerm, ("definition", match.Groups["definition"].Value));
        findings.Add(sentence, RuleNames.Definition, rules.Scoring.Weights.Definition, sentence.KindOf(term), prompt, term);
        findings.AddStrongTerm(sentence, term);
        findings.Define(sentence, hadArticle: true, FilipinoTerm.WithPlural(written, term));
        return true;
    }
}
