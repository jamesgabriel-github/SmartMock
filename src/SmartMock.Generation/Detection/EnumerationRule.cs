using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection;

/// <summary>
/// "The (three) Y are A, B, and C", or "Ang (tatlong) Y ay ang A, B, at C", asks for every item, and also
/// makes a blank of the last one.
/// </summary>
public sealed class EnumerationRule : IDetectionRule
{
    private readonly RuleWeights _weights;
    private readonly DetectionLimits _limits;
    private readonly QuestionBuilder _builder;
    private readonly Regex _pattern;
    private readonly Regex _leadingConjunction;
    private readonly Regex _conjunction;

    public EnumerationRule(BasicModeRules rules, QuestionBuilder builder)
        : this(rules.Scoring.Weights, rules.Languages.En, builder,
            $@"^The\s+(?<topic>[^,]+?)\s+(?:{Patterns.AnyOf(rules.Languages.En.Patterns.EnumerationVerbs)})\s+(?<list>[^,]+,.+)$")
    {
    }

    public EnumerationRule(BasicModeRules rules, FilipinoRules filipino, QuestionBuilder builder)
        : this(rules.Scoring.Weights, filipino, builder, "^" + Patterns.FromShape(
            filipino.Patterns.Enumeration,
            new Dictionary<string, string> { ["topic"] = "[^,]+?", ["list"] = "[^,]+,.+" }) + "$")
    {
    }

    private EnumerationRule(RuleWeights weights, LanguageRules language, QuestionBuilder builder, string pattern)
    {
        _weights = weights;
        _limits = language.Limits;
        _builder = builder;
        _pattern = Patterns.Build(pattern);
        _leadingConjunction = Patterns.Build($@"^(?:{Patterns.AnyOf(language.Conjunctions)})\s+");
        _conjunction = Patterns.Build($@"\s+(?:{Patterns.AnyOf(language.Conjunctions)})\s+");
    }

    public bool Detect(SentenceContext sentence, Findings findings)
    {
        var match = _pattern.Match(sentence.Text);
        if (!match.Success || Items(match.Groups["list"].Value) is not { } items)
        {
            return false;
        }

        var prompt = QuestionBuilder.Fill(_builder.Templates.Enumeration, ("topic", match.Groups["topic"].Value));
        findings.Add(
            sentence, RuleNames.Enumeration, _weights.Enumeration, AnswerKind.List,
            prompt, string.Join("; ", items), items);

        var last = items[^1];
        var at = Words.IndexOfWhole(sentence.Text, last, match.Groups["list"].Index);
        if (at >= 0)
        {
            findings.AddBlank(
                sentence, RuleNames.ListItem, _weights.ListItem, sentence.KindOf(last),
                new Span(at, sentence.Text.Substring(at, last.Length)), last);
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

        var items = parts.Select(_builder.Bare).ToList();

        return items.Count >= _limits.EnumerationMinItems
            && items.Count <= _limits.EnumerationMaxItems
            && items.All(item => item.Length > 0 && Words.Count(item) <= _limits.EnumerationItemMaxWords)
                ? items
                : null;
    }
}
