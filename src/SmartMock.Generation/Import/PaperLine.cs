using System.Text.RegularExpressions;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Import;

/// <summary>A line of the box: as it was, for the excerpt, and cleaned, for reading.</summary>
internal sealed partial record PaperLine(string Original, string Text)
{
    /// <summary>The text's lines. Each is cleaned on its own, since cleaning the whole would join a question
    /// to its choices (docs/07 section 8.3).</summary>
    public static List<PaperLine> Of(string text) => LineEnding().Split(text)
        .Select(line => new PaperLine(line.Trim(), Clean(line)))
        .ToList();

    // Cleaning makes every run of spaces one, but two spaces or a tab are what separate choices on a line.
    // So each stretch between them is cleaned, and the gap is kept as two spaces.
    private static string Clean(string line) => string.Join("  ", WideGap().Split(line)
        .Select(TextCleaner.Clean)
        .Where(piece => piece.Length > 0));

    [GeneratedRegex(@"\r\n|[\n\r\u0085  ]", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex LineEnding();

    [GeneratedRegex(@"\s*\t\s*|\s{2,}", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex WideGap();
}
