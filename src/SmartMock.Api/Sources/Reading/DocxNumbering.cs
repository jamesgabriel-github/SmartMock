using System.Globalization;
using System.Text;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;

namespace SmartMock.Api.Sources.Reading;

/// <summary>Word's automatic numbers, which aren't part of a document's text, counted again paragraph by
/// paragraph (docs/07 section 8.4). Use one for a whole document, and ask in reading order.</summary>
internal sealed class DocxNumbering(MainDocumentPart main, DocxStyles styles)
{
    // Word has nine levels. The rest are caps, so a made-up file can't ask for a line of a million letters.
    private const int Levels = 9;
    private const int MaxLabelPattern = 50;
    private const long MaxRepeatedLetter = 26 * 30;
    private const long MaxRoman = 3999;

    private static readonly (int Value, string Letters)[] Romans =
    [
        (1000, "m"), (900, "cm"), (500, "d"), (400, "cd"), (100, "c"), (90, "xc"), (50, "l"), (40, "xl"),
        (10, "x"), (9, "ix"), (5, "v"), (4, "iv"), (1, "i"),
    ];

    private readonly Dictionary<int, NumberingInstance> _numbers = Index(
        main.NumberingDefinitionsPart?.Numbering?.Elements<NumberingInstance>(), number => number.NumberID?.Value);

    private readonly Dictionary<int, AbstractNum> _lists = Index(
        main.NumberingDefinitionsPart?.Numbering?.Elements<AbstractNum>(), list => list.AbstractNumberId?.Value);

    // Keyed by the list, or by the number alone when it starts the list over, and the level.
    private readonly Dictionary<(bool Own, int Id, int Level), long> _counters = [];

    /// <summary>What Word writes before this paragraph, such as "1." or "b)", or null. Counts it.</summary>
    public string? Next(Paragraph paragraph)
    {
        var (numberId, level) = NumberingOf(paragraph);
        if (numberId == 0 || level is < 0 or >= Levels) return null;
        if (!_numbers.TryGetValue(numberId, out var number)) return null;
        if (number.AbstractNumId?.Val?.Value is not { } listId || !_lists.TryGetValue(listId, out var list)) return null;
        if (LevelOf(number, list, level) is not { } definition) return null;

        var own = number.Elements<LevelOverride>().Any(change => change.StartOverrideNumberingValue is not null);
        var id = own ? numberId : listId;
        _counters[(own, id, level)] = _counters.TryGetValue((own, id, level), out var last)
            ? last + 1
            : StartOf(number, list, level);

        // So a, b, c starts again under each question.
        for (var deeper = level + 1; deeper < Levels; deeper++) _counters.Remove((own, id, deeper));

        if (definition.NumberingFormat?.Val?.Value is { } format && format == NumberFormatValues.Bullet) return null;

        var label = new StringBuilder(definition.LevelText?.Val?.Value ?? "");
        if (label.Length > MaxLabelPattern) label.Length = MaxLabelPattern;

        for (var at = 0; at < Levels; at++)
        {
            var mark = $"%{at + 1}";
            if (!label.ToString().Contains(mark, StringComparison.Ordinal)) continue;

            var value = _counters.TryGetValue((own, id, at), out var counted) ? counted : StartOf(number, list, at);
            label.Replace(mark, Written(value, LevelOf(number, list, at)?.NumberingFormat?.Val?.Value));
        }

        var written = label.ToString().Trim();
        return written.Length > 0 ? written : null;
    }

    // The paragraph's own numbering, and otherwise its style's. A number of 0 means none.
    private (int NumberId, int Level) NumberingOf(Paragraph paragraph)
    {
        var own = paragraph.ParagraphProperties?.NumberingProperties;
        var numberId = own?.NumberingId?.Val?.Value;
        var level = own?.NumberingLevelReference?.Val?.Value;

        if (numberId is null)
        {
            var style = styles.Chain(paragraph.ParagraphProperties?.ParagraphStyleId?.Val?.Value)
                .Select(found => found.StyleParagraphProperties?.NumberingProperties)
                .FirstOrDefault(found => found?.NumberingId?.Val?.Value is not null);
            numberId = style?.NumberingId?.Val?.Value;
            level ??= style?.NumberingLevelReference?.Val?.Value;
        }

        return (numberId ?? 0, level ?? 0);
    }

    // A number may redefine a level of its list.
    private static Level? LevelOf(NumberingInstance number, AbstractNum list, int level) =>
        OverrideOf(number, level)?.GetFirstChild<Level>()
        ?? list.Elements<Level>().FirstOrDefault(found => found.LevelIndex?.Value == level);

    private static long StartOf(NumberingInstance number, AbstractNum list, int level) =>
        OverrideOf(number, level)?.StartOverrideNumberingValue?.Val?.Value
        ?? LevelOf(number, list, level)?.StartNumberingValue?.Val?.Value
        ?? 1;

    private static LevelOverride? OverrideOf(NumberingInstance number, int level) =>
        number.Elements<LevelOverride>().FirstOrDefault(change => change.LevelIndex?.Value == level);

    private static string Written(long value, NumberFormatValues? format)
    {
        if (format == NumberFormatValues.Bullet) return "";

        if (value is > 0 and <= MaxRepeatedLetter
            && (format == NumberFormatValues.LowerLetter || format == NumberFormatValues.UpperLetter))
        {
            // After z, Word goes on with aa, bb, cc.
            var letters = new string((char)('a' + (value - 1) % 26), (int)((value - 1) / 26) + 1);
            return format == NumberFormatValues.UpperLetter ? letters.ToUpperInvariant() : letters;
        }

        if (value is > 0 and <= MaxRoman
            && (format == NumberFormatValues.LowerRoman || format == NumberFormatValues.UpperRoman))
        {
            var roman = Roman((int)value);
            return format == NumberFormatValues.UpperRoman ? roman.ToUpperInvariant() : roman;
        }

        return value.ToString(CultureInfo.InvariantCulture);
    }

    private static string Roman(int value)
    {
        var roman = new StringBuilder();
        foreach (var (size, letters) in Romans)
        {
            for (; value >= size; value -= size) roman.Append(letters);
        }

        return roman.ToString();
    }

    private static Dictionary<int, T> Index<T>(IEnumerable<T>? elements, Func<T, int?> id)
    {
        var index = new Dictionary<int, T>();
        foreach (var element in elements ?? [])
        {
            if (id(element) is { } key) index.TryAdd(key, element);
        }

        return index;
    }
}
