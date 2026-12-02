using System.Text;
using System.Text.RegularExpressions;
using AngleSharp.Dom;
using AngleSharp.Html.Parser;
using SmartReader;

namespace SmartMock.Api.Sources.Reading;

/// <summary>
/// The article on a web page, as paragraphs. SmartReader finds the article in the page we already downloaded.
/// Its own plain text runs headings and list items together, so the paragraphs are rebuilt from its HTML here.
/// Headings, tables, figures and reference marks such as [1] are left out: none of them is a sentence, and a
/// mark after a full stop would glue two sentences together. So are the lists that close an article, such as
/// its references and links: they can be a large part of the page.
/// </summary>
public static partial class ArticleText
{
    private static readonly HashSet<string> LeftOut = new(StringComparer.Ordinal)
    {
        "script", "style", "noscript", "template", "table", "figure", "figcaption", "nav", "aside", "form",
        "button", "svg", "math", "iframe", "h1", "h2", "h3", "h4", "h5", "h6",
    };

    private static readonly HashSet<string> Blocks = new(StringComparer.Ordinal)
    {
        "address", "article", "blockquote", "body", "center", "dd", "details", "div", "dl", "dt", "footer",
        "header", "hr", "li", "main", "ol", "p", "pre", "section", "summary", "ul",
    };

    // What follows one of these headings is a list of links and books, not the article.
    private static readonly HashSet<string> ClosingSections = new(StringComparer.OrdinalIgnoreCase)
    {
        "references", "notes and references", "footnotes", "citations", "bibliography", "further reading",
        "external links", "see also",
    };

    // Reference lists as Wikipedia and other sites mark them.
    private const string ReferenceLists = "ol.references, .reflist, [role=doc-endnotes], [role=doc-bibliography]";

    /// <param name="charSet">What the server said the page is written in, if it did. Otherwise the page's own
    /// word is taken.</param>
    public static string Read(Uri address, byte[] body, string? charSet)
    {
        var parser = new HtmlParser();
        using var page = Named(charSet) is { } encoding
            ? parser.ParseDocument(encoding.GetString(body))
            : parser.ParseDocument(new MemoryStream(body));

        RemoveClosingLists(page);
        var article = new Reader(address.AbsoluteUri, page).GetArticle();
        if (string.IsNullOrWhiteSpace(article.Content)) return "";

        using var content = parser.ParseDocument(article.Content);
        var text = new StringBuilder();
        Append(text, content.Body!);
        return text.ToString();
    }

    private static Encoding? Named(string? charSet)
    {
        var name = charSet?.Trim().Trim('"', '\'');
        if (string.IsNullOrEmpty(name)) return null;

        try
        {
            return CodePagesEncodingProvider.Instance.GetEncoding(name) ?? Encoding.GetEncoding(name);
        }
        catch (ArgumentException)
        {
            return null;
        }
    }

    private static void RemoveClosingLists(IDocument page)
    {
        foreach (var list in page.QuerySelectorAll(ReferenceLists)) list.Remove();

        // Not h1: that's the title of the page, whatever it says.
        foreach (var heading in page.QuerySelectorAll("h2, h3, h4"))
        {
            var title = Title(heading);
            if (!ClosingSections.Contains(title)) continue;

            // Some sites wrap a heading with its edit link.
            var start = heading.ParentElement is { LocalName: "div" } wrapper && Title(wrapper) == title
                ? wrapper
                : heading;

            // The section runs to the next heading of the same level or a higher one.
            while (start.NextSibling is { } next && !StartsSection(next, heading.LocalName[1]))
                next.Parent!.RemoveChild(next);
            start.Remove();
        }
    }

    private static string Title(IElement element) =>
        BracketedWords().Replace(element.TextContent, "").Trim().TrimEnd(':').TrimEnd();

    private static bool StartsSection(INode node, char level) =>
        node is IElement element
        && (IsHeading(element, level) || element.QuerySelectorAll("h1, h2, h3, h4").Any(h => IsHeading(h, level)));

    private static bool IsHeading(IElement element, char level) =>
        element.LocalName is ['h', >= '1' and <= '6'] name && name[1] <= level;

    private static void Append(StringBuilder text, INode node)
    {
        if (node is IText words)
        {
            // Line breaks in the HTML are only how it was typed.
            text.Append(words.Data.ReplaceLineEndings(" "));
            return;
        }

        if (node is not IElement element) return;

        var name = element.LocalName;
        if (LeftOut.Contains(name) || (name == "sup" && ReferenceMark().IsMatch(element.TextContent))) return;

        if (name == "br")
        {
            text.Append('\n');
            return;
        }

        var block = Blocks.Contains(name);
        if (block) text.Append("\n\n");
        foreach (var child in element.ChildNodes) Append(text, child);
        if (block) text.Append("\n\n");
    }

    // The "[edit]" beside a heading.
    [GeneratedRegex(@"\[[^\[\]]{0,40}\]")]
    private static partial Regex BracketedWords();

    // "[1]", "[a]", "[citation needed]", and several in one.
    [GeneratedRegex(@"\A\s*(\[[^\[\]]{0,40}\]\s*)+\z")]
    private static partial Regex ReferenceMark();
}
