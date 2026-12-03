using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection.Filipino;

/// <summary>
/// A sentence that starts with its verb and ends with "noong" and a date or a year asks "Kailan …?" or
/// "Sa anong taon …?". Without a dictionary, a first word that isn't a listed one or a name stands for a
/// verb.
/// </summary>
internal sealed class KailanRule(BasicModeRules rules, QuestionBuilder builder, TermExtractor terms) : IDetectionRule
{
    // The last "noong", so an earlier one stays in the question.
    private readonly Regex _pattern = FilipinoTerm.Sentence(
        rules.Languages.Fil.Patterns.Kailan, ("verbFirstSentence", "[^,]+"), ("dateOrYear", ".+?"));

    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var match = _pattern.Match(sentence.Text);
        if (!match.Success)
        {
            return false;
        }

        var said = match.Groups["verbFirstSentence"].Value;
        var when = match.Groups["dateOrYear"].Value;
        var isDate = IsAll(when, terms.Dates(when));
        if (!(isDate || IsAll(when, terms.Years(when))) || !StartsWithVerb(said, sentence))
        {
            return false;
        }

        var filipino = rules.Languages.Fil;
        var prompt = QuestionBuilder.Fill(
            isDate ? filipino.Templates.DateQuestion : builder.Templates.YearQuestion,
            ("rest", Words.LowercaseFirst(said)));

        findings.Add(
            sentence, RuleNames.YearQuestion, rules.Scoring.Weights.YearQuestion,
            isDate ? AnswerKind.Date : AnswerKind.Year, prompt, when);
        return true;
    }

    private static bool IsAll(string text, IReadOnlyList<Span> found) => found.Count == 1 && found[0].Text == text;

    private bool StartsWithVerb(string said, SentenceContext sentence)
    {
        var patterns = rules.Languages.Fil.Patterns;
        var first = Words.Split(said)[0];

        return char.IsLetter(first[0])
            && !patterns.VerbFirstExcludes.Contains(first)
            && !patterns.VerbFirstForbids.Any(word => Words.IndexOfWhole(said, word) >= 0)
            && !sentence.Names.Any(name => name.Span.Index == Words.FirstLetter(said));
    }
}
