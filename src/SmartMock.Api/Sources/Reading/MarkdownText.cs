using System.Text.RegularExpressions;

namespace SmartMock.Api.Sources.Reading;

/// <summary>
/// Takes the common Markdown marks out and keeps the words (Gab, 2026-12-02), so "# Photosynthesis" and
/// "**chlorophyll**" don't end up inside questions. Headings, list items and table rows each become a
/// paragraph of their own, so they don't run into the sentence beside them.
/// </summary>
public static partial class MarkdownText
{
    public static string Strip(string markdown)
    {
        var text = markdown.ReplaceLineEndings("\n");
        text = FrontMatter().Replace(text, "");
        text = Comment().Replace(text, "");

        // Whole lines first: fences, rules, underlined headings and table borders, and link definitions.
        text = Fence().Replace(text, "");
        text = RuleLine().Replace(text, "");
        text = TableBorder().Replace(text, "");
        text = LinkDefinition().Replace(text, "");

        text = Quote().Replace(text, "");
        text = Heading().Replace(text, "\n$1\n");
        text = ListItem().Replace(text, "\n");
        text = TableRow().Replace(text, row => $"\n{row.Groups[1].Value.Replace('|', ' ')}\n");

        text = Image().Replace(text, "");
        text = Link().Replace(text, "$1");
        text = Code().Replace(text, "$1");
        text = Strong().Replace(text, "$2");
        text = Starred().Replace(text, "$1");
        text = Underscored().Replace(text, "$1");
        text = Struck().Replace(text, "$1");
        return Escape().Replace(text, "$1");
    }

    [GeneratedRegex(@"\A---\n.*?\n---[^\S\n]*(\n|\z)", RegexOptions.Singleline)]
    private static partial Regex FrontMatter();

    [GeneratedRegex("<!--.*?-->", RegexOptions.Singleline)]
    private static partial Regex Comment();

    [GeneratedRegex(@"^[^\S\n]*(```|~~~)[^\n]*$", RegexOptions.Multiline)]
    private static partial Regex Fence();

    [GeneratedRegex(@"^[^\S\n]*([-*_=])([^\S\n]*\1){2,}[^\S\n]*$", RegexOptions.Multiline)]
    private static partial Regex RuleLine();

    [GeneratedRegex(@"^[^\S\n]*\|?[^\S\n]*:?-{2,}:?[^\S\n]*(\|[^\S\n]*:?-{2,}:?[^\S\n]*)*\|?[^\S\n]*$", RegexOptions.Multiline)]
    private static partial Regex TableBorder();

    [GeneratedRegex(@"^[^\S\n]{0,3}\[[^\]\n]+\]:[^\S\n]*\S+[^\n]*$", RegexOptions.Multiline)]
    private static partial Regex LinkDefinition();

    [GeneratedRegex(@"^[^\S\n]{0,3}(>[^\S\n]?)+", RegexOptions.Multiline)]
    private static partial Regex Quote();

    [GeneratedRegex(@"^[^\S\n]{0,3}#{1,6}[^\S\n]+([^\n]*?)[^\S\n]*#*[^\S\n]*$", RegexOptions.Multiline)]
    private static partial Regex Heading();

    [GeneratedRegex(@"^[^\S\n]*([-*+]|\d{1,3}[.)])[^\S\n]+(\[[ xX]\][^\S\n]+)?", RegexOptions.Multiline)]
    private static partial Regex ListItem();

    [GeneratedRegex(@"^[^\S\n]*\|([^\n]*)\|[^\S\n]*$", RegexOptions.Multiline)]
    private static partial Regex TableRow();

    [GeneratedRegex(@"!\[[^\]\n]*\](\([^)\n]*\)|\[[^\]\n]*\])")]
    private static partial Regex Image();

    // The address may hold one pair of brackets, as Wikipedia's do.
    [GeneratedRegex(@"\[([^\]\n]*)\](\(([^()\n]|\([^()\n]*\))*\)|\[[^\]\n]*\])")]
    private static partial Regex Link();

    [GeneratedRegex(@"`+([^`\n]+?)`+")]
    private static partial Regex Code();

    [GeneratedRegex(@"(?<![\\\w*])(\*\*|__)(?=[^\s*_])(.+?)(?<=[^\s*_\\])\1(?![\w*])")]
    private static partial Regex Strong();

    [GeneratedRegex(@"(?<![\\\w*])\*(?=[^\s*])(.+?)(?<=[^\s*\\])\*(?![\w*])")]
    private static partial Regex Starred();

    // Not inside a word, so file_name keeps its underscore, and not a run of them, which is a blank.
    [GeneratedRegex(@"(?<![\\\w])_(?=[^\s_])(.+?)(?<=[^\s_\\])_(?!\w)")]
    private static partial Regex Underscored();

    [GeneratedRegex(@"~~(?=\S)(.+?)(?<=\S)~~")]
    private static partial Regex Struck();

    [GeneratedRegex(@"\\([\\`*_{}\[\]()#+\-.!>|~])")]
    private static partial Regex Escape();
}
