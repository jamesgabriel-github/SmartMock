using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection.Filipino;

/// <summary>"Ang ibig sabihin ng X ay Y" asks what X means. Y has to be short enough to type.</summary>
internal sealed class IbigSabihinRule(BasicModeRules rules, QuestionBuilder builder) : IDetectionRule
{
    private readonly Regex _pattern = FilipinoTerm.Sentence(
        rules.Languages.Fil.Patterns.IbigSabihin, ("term", "[^,]+?"), ("meaning", "[^,]+"));

    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var match = _pattern.Match(sentence.Text);
        if (!match.Success)
        {
            return false;
        }

        var filipino = rules.Languages.Fil;
        var term = match.Groups["term"].Value;
        var meaning = builder.Bare(match.Groups["meaning"].Value);
        if (meaning.Length == 0 || Words.Count(meaning) > filipino.Limits.CalledAnswerMaxWords)
        {
            return false;
        }

        // Only an acronym's meaning has others like it to be wrong with.
        var kind = TextProfile.LooksLikeAcronym(term) ? AnswerKind.AcronymMeaning : AnswerKind.Meaning;
        var prompt = QuestionBuilder.Fill(filipino.Templates.Meaning, ("term", term));
        findings.Add(sentence, RuleNames.Definition, rules.Scoring.Weights.Definition, kind, prompt, meaning);
        findings.Pool.Add(kind, meaning);
        return true;
    }
}
