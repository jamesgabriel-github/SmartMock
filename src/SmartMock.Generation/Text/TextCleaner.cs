using System.Text;
using System.Text.RegularExpressions;

namespace SmartMock.Generation.Text;

/// <summary>
/// Fixes spacing, quotes and line breaks from pasted text, PDFs and web pages.
/// The result has one line per paragraph, with a blank line between paragraphs.
/// Cleaning cleaned text changes nothing.
/// </summary>
public static partial class TextCleaner
{
    public const string ParagraphBreak = "\n\n";

    public static string Clean(string text)
    {
        var cleaned = ReplaceBrokenCharacters(text).Normalize(NormalizationForm.FormC);

        cleaned = LineEnding().Replace(cleaned, "\n");
        cleaned = cleaned.Replace("\u2029", ParagraphBreak);
        cleaned = CurlyDoubleQuote().Replace(cleaned, "\"");
        cleaned = CurlySingleQuote().Replace(cleaned, "'");
        cleaned = SoftHyphen().Replace(cleaned, "");
        cleaned = Invisible().Replace(cleaned, "");
        cleaned = ControlCharacter().Replace(cleaned, " ");

        // "photo-\nsynthesis" is one word; "Spanish-\nAmerican" keeps its hyphen.
        cleaned = SplitWord().Replace(cleaned, "");
        cleaned = SplitCompound().Replace(cleaned, "");

        var paragraphs = BlankLine().Split(cleaned)
            .Select(paragraph => Whitespace().Replace(paragraph, " ").Trim())
            .Where(paragraph => paragraph.Length > 0);

        return string.Join(ParagraphBreak, paragraphs);
    }

    // Half a surrogate pair would make Normalize throw.
    private static string ReplaceBrokenCharacters(string text)
    {
        var result = new StringBuilder(text.Length);
        Span<char> units = stackalloc char[2];
        foreach (var rune in text.EnumerateRunes())
        {
            var length = rune.EncodeToUtf16(units);
            result.Append(units[..length]);
        }

        return result.ToString();
    }

    [GeneratedRegex(@"\r\n?|\u0085|\u2028")]
    private static partial Regex LineEnding();

    [GeneratedRegex("[\u201C\u201D\u201E\u201F]")]
    private static partial Regex CurlyDoubleQuote();

    [GeneratedRegex("[\u2018\u2019\u201A\u201B]")]
    private static partial Regex CurlySingleQuote();

    // A soft hyphen is invisible, and at the end of a line it splits a word.
    [GeneratedRegex(@"\u00AD(?:[^\S\n]*\n[^\S\n]*)?")]
    private static partial Regex SoftHyphen();

    [GeneratedRegex("[\u200B\u2060\uFEFF]")]
    private static partial Regex Invisible();

    [GeneratedRegex(@"[\p{Cc}-[\n]]")]
    private static partial Regex ControlCharacter();

    [GeneratedRegex(@"(?<=\p{L})[-\u2010][^\S\n]*\n[^\S\n]*(?=\p{Ll})")]
    private static partial Regex SplitWord();

    [GeneratedRegex(@"(?<=[\p{L}\p{Nd}][-\u2010])[^\S\n]*\n[^\S\n]*(?=[\p{Lu}\p{Nd}])")]
    private static partial Regex SplitCompound();

    [GeneratedRegex(@"\n[^\S\n]*\n\s*")]
    private static partial Regex BlankLine();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Whitespace();
}
