using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;

namespace SmartMock.Api.Sources.Reading;

/// <summary>A document's styles, and what they do to a run's bold, underline and highlight.</summary>
internal sealed class DocxStyles
{
    private readonly Dictionary<string, Style> _styles = [];

    // A long document asks about the same few styles thousands of times.
    private readonly Dictionary<string, Marks> _characterStyles = [];

    public DocxStyles(MainDocumentPart main)
    {
        foreach (var style in main.StyleDefinitionsPart?.Styles?.Elements<Style>() ?? [])
        {
            if (style.StyleId?.Value is { } id) _styles.TryAdd(id, style);
        }
    }

    /// <summary>The style and the ones it's based on, nearest first.</summary>
    public IEnumerable<Style> Chain(string? id)
    {
        var seen = new HashSet<string>();
        while (id is not null && seen.Add(id) && _styles.TryGetValue(id, out var style))
        {
            yield return style;
            id = style.BasedOn?.Val?.Value;
        }
    }

    /// <summary>What the run says itself wins over its character style, such as "Strong".</summary>
    public Marks Of(Run? run)
    {
        var properties = run?.RunProperties;
        if (properties is null) return default;

        var style = OfStyle(properties.RunStyle?.Val?.Value);
        var own = Read(properties);
        return new Marks(own.Bold ?? style.Bold, own.Underline ?? style.Underline, own.Highlight ?? style.Highlight);
    }

    private Marks OfStyle(string? id)
    {
        if (id is null) return default;
        if (_characterStyles.TryGetValue(id, out var known)) return known;

        var marks = default(Marks);
        foreach (var style in Chain(id))
        {
            var found = Read(style.StyleRunProperties);
            marks = new Marks(
                marks.Bold ?? found.Bold, marks.Underline ?? found.Underline, marks.Highlight ?? found.Highlight);
        }

        return _characterStyles[id] = marks;
    }

    // Null where nothing is said.
    private static Marks Read(OpenXmlElement? properties)
    {
        var bold = properties?.GetFirstChild<Bold>();
        var underline = properties?.GetFirstChild<Underline>();
        var highlight = properties?.GetFirstChild<Highlight>();

        return new Marks(
            bold is null ? null : bold.Val?.Value ?? true,
            underline is null ? null : underline.Val?.Value is not { } line || line != UnderlineValues.None,
            highlight is null ? null : highlight.Val?.Value is not { } color || color != HighlightColorValues.None);
    }

    internal readonly record struct Marks(bool? Bold, bool? Underline, bool? Highlight);
}
