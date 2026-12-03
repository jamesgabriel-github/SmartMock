using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection;

/// <summary>The wording of one language's questions: templates, blanks and articles.</summary>
public sealed partial class QuestionBuilder
{
    private readonly Regex _leadingArticle;
    private readonly Func<bool, string, string> _asTopic;

    public QuestionBuilder(EnglishRules rules)
        : this(rules, rules.Templates, (hadArticle, term) => hadArticle ? $"The {term}" : Words.Capitalize(term))
    {
    }

    public QuestionBuilder(FilipinoRules rules)
        : this(rules, rules.Templates, (_, term) => Fill(rules.Templates.TopicSubject, ("term", term)))
    {
    }

    private QuestionBuilder(LanguageRules rules, TemplateRules templates, Func<bool, string, string> asTopic)
    {
        _leadingArticle = Patterns.Build($@"^(?i:{Patterns.AnyOf(rules.Articles)})\s+");
        _asTopic = asTopic;
        Templates = templates;
    }

    /// <summary>The wording both languages have. A rule for one language reads its own from the rules.</summary>
    public TemplateRules Templates { get; }

    /// <summary>A defined term as it would open a sentence, for a later "It" or "Ito" to stand for.</summary>
    public string AsTopic(bool hadArticle, string term) => _asTopic(hadArticle, term);

    /// <summary>Fills a template's {placeholders} in one pass, so braces in the text are left alone.</summary>
    public static string Fill(string template, params (string Name, string Value)[] values) =>
        Placeholder().Replace(template, match => values.First(value => value.Name == match.Groups["name"].Value).Value);

    /// <summary>The sentence with the answer blanked out, ending with a period.</summary>
    public string Blank(string sentence, Span answer) =>
        sentence[..answer.Index] + Templates.Blank + sentence[answer.End..] + ".";

    /// <summary>For a subject that moves into the middle of a question: "The pigment" becomes "the pigment".</summary>
    public static string LowercaseArticle(string text) =>
        CapitalArticle().IsMatch(text) ? Words.LowercaseFirst(text) : text;

    /// <summary>A term without a leading article, a bracket after it or surrounding quotes.</summary>
    public string Bare(string term) =>
        TrailingBracket().Replace(_leadingArticle.Replace(term.Trim(), ""), "").Trim('"', '\'', ' ');

    [GeneratedRegex(@"\{(?<name>\w+)\}")]
    private static partial Regex Placeholder();

    [GeneratedRegex(@"^(?:The|A|An) ")]
    private static partial Regex CapitalArticle();

    // "central processing unit (CPU)" is answered without the bracket.
    [GeneratedRegex(@"\s*\([^()]*\)$")]
    private static partial Regex TrailingBracket();
}
