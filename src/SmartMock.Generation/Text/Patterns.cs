using System.Text.RegularExpressions;

namespace SmartMock.Generation.Text;

/// <summary>Builds the patterns that take their words from the rules file.</summary>
internal static class Patterns
{
    // The text comes from users, so no pattern may run on without end.
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(2);

    public static Regex Build(string pattern) => new(pattern, RegexOptions.CultureInvariant, Timeout);

    /// <summary>
    /// The pattern for a sentence shape from the rules file, such as "Si {person} (ang|ay ang) {rest}":
    /// each {name} becomes a group matching <paramref name="parts"/>[name], "(a|b)" is either phrase,
    /// and the rest is taken as written, with any run of spaces between words.
    /// </summary>
    public static string FromShape(string shape, IReadOnlyDictionary<string, string> parts) =>
        string.Concat(ShapeToken.Split(shape).Select(token => token switch
        {
            "" => "",
            ['{', .. var name, '}'] => $"(?<{name}>{parts[name]})",
            ['(', .. var either, ')'] => $"(?:{string.Join('|', either.Split('|').OrderByDescending(phrase => phrase.Length).Select(Phrase))})",
            _ when string.IsNullOrWhiteSpace(token) => @"\s+",
            _ => Regex.Escape(token),
        }));

    private static readonly Regex ShapeToken = new(@"(\{\w+\}|\([^()]*\|[^()]*\)|\s+)", RegexOptions.CultureInvariant, Timeout);

    private static string Phrase(string phrase) => string.Join(@"\s+", phrase.Split(' ').Select(Regex.Escape));

    /// <summary>The words as alternatives, longest first so "consists of" wins over "consist".</summary>
    public static string AnyOf(IEnumerable<string> words) =>
        string.Join('|', words.OrderByDescending(word => word.Length).Select(Regex.Escape));
}
