using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;

namespace SmartMock.Generation.Detection.Filipino;

/// <summary>"Si X ang Y" and "Si X ay ang Y" ask who is Y.</summary>
internal sealed class SinoRule(BasicModeRules rules, QuestionBuilder builder) : IDetectionRule
{
    private readonly IReadOnlyList<Regex> _patterns =
    [
        .. rules.Languages.Fil.Patterns.Sino.Select(shape =>
            FilipinoTerm.Sentence(shape, ("person", "[^,]+?"), ("rest", ".+"))),
    ];

    /// <summary>What the sentence says of the person it opens with, or null if it isn't shaped this way.</summary>
    public string? RestAfter(string sentence, string person) =>
        _patterns
            .Select(pattern => pattern.Match(sentence))
            .FirstOrDefault(match => match.Success && match.Groups["person"].Value == person)
            ?.Groups["rest"].Value;

    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var subject = sentence.Names.FirstOrDefault(name => name.IsWhoSubject);
        if (subject is null || RestAfter(sentence.Text, subject.Span.Text) is not { } rest)
        {
            return false;
        }

        var prompt = QuestionBuilder.Fill(builder.Templates.Who, ("rest", rest));
        findings.Add(sentence, RuleNames.Who, rules.Scoring.Weights.Who, AnswerKind.Person, prompt, subject.Span.Text);
        return true;
    }
}
