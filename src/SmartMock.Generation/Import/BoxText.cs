namespace SmartMock.Generation.Import;

/// <summary>The text a file puts in the box (docs/07 section 2): its lines, with a "*" before the letter of
/// a choice that was bold, underlined or highlighted, so the mark survives as text the user can see.</summary>
public static class BoxText
{
    public static string Write(IEnumerable<ImportLine> lines) => string.Join('\n', lines.Select(Written));

    private static string Written(ImportLine line)
    {
        var start = line.Text.Length - line.Text.TrimStart().Length;
        var text = line.Text[start..];

        // A bold heading or prompt gets no mark, and a marked line of several choices doesn't say which.
        return line.IsMarked && ChoiceSplitter.IsOneUnmarkedChoice(text)
            ? string.Concat(line.Text.AsSpan(0, start), "*", text)
            : line.Text;
    }
}
