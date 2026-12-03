using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection;

/// <summary>The wording of questions: templates, blanks and articles.</summary>
public sealed partial class QuestionBuilder(EnglishRules rules)
{
    private readonly Regex _leadingArticle =
        Patterns.Build($@"^(?i:{Patterns.AnyOf(rules.Articles)})\s+");

    public EnglishTemplates Templates => rules.Templates;

    /// <summary>Fills a template's {placeholders} in one pass, so braces in the text are left alone.</summary>
    public static string Fill(string template, params (string Name, string Value)[] values) =>
        Placeholder().Replace(template, match => values.First(value => value.Name == match.Groups["name"].Value).Value);

    /// <summary>The sentence with the answer blanked out, ending with a period.</summary>
    public string Blank(string sentence, Span answer) =>
        sentence[..answer.Index] + rules.Templates.Blank + sentence[answer.End..] + ".";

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
