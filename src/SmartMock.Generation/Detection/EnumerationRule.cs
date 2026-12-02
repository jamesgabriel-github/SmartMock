using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection;

/// <summary>
/// "The (three) Y are A, B, and C" asks for every item, and also makes a blank of the last one.
/// </summary>
public sealed class EnumerationRule(BasicModeRules rules, QuestionBuilder builder) : IDetectionRule
{
    private readonly Regex _pattern = Patterns.Build(
        $@"^The\s+(?<topic>[^,]+?)\s+(?:{Patterns.AnyOf(rules.Languages.En.Patterns.EnumerationVerbs)})\s+(?<list>[^,]+,.+)$");

    private readonly Regex _leadingConjunction = Patterns.Build(
        $@"^(?:{Patterns.AnyOf(rules.Languages.En.Conjunctions)})\s+");

    private readonly Regex _conjunction = Patterns.Build(
        $@"\s+(?:{Patterns.AnyOf(rules.Languages.En.Conjunctions)})\s+");

    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var match = _pattern.Match(sentence.Text);
        if (!match.Success || Items(match.Groups["list"].Value) is not { } items)
        {
            return false;
        }

        var prompt = QuestionBuilder.Fill(builder.Templates.Enumeration, ("topic", match.Groups["topic"].Value));
        findings.Add(
            sentence, RuleNames.Enumeration, rules.Scoring.Weights.Enumeration, AnswerKind.List,
            prompt, string.Join("; ", items), items);

        var last = items[^1];
        var at = Words.IndexOfWhole(sentence.Text, last, match.Groups["list"].Index);
        if (at >= 0)
        {
            findings.Add(
                sentence, RuleNames.ListItem, rules.Scoring.Weights.ListItem, sentence.KindOf(last),
                builder.Blank(sentence.Text, new Span(at, sentence.Text.Substring(at, last.Length))), last);
        }

        foreach (var item in items)
        {
            findings.AddStrongTerm(sentence, item);
        }

        return true;
    }

    // The items of "A, B, and C" or "A, B and C", or null if this isn't a short list.
    private IReadOnlyList<string>? Items(string list)
    {
        var parts = list.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();
        if (parts.Count == 0)
        {
            return null;
        }

        // Only the end of the list is split at "and", so "salt and pepper, sugar, and oil" keeps its pair.
        var end = parts[^1];
        parts.RemoveAt(parts.Count - 1);

        if (_leadingConjunction.IsMatch(end))
        {
            parts.Add(_leadingConjunction.Replace(end, ""));
        }
        else if (_conjunction.IsMatch(end))
        {
            parts.AddRange(_conjunction.Split(end, 2));
        }
        else
        {
            return null;
        }

        var limits = rules.Languages.En.Limits;
        var items = parts.Select(builder.Bare).ToList();

        return items.Count >= limits.EnumerationMinItems
            && items.Count <= limits.EnumerationMaxItems
            && items.All(item => item.Length > 0 && Words.Count(item) <= limits.EnumerationItemMaxWords)
                ? items
                : null;
    }
}
