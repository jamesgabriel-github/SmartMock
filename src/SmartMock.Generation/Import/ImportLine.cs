namespace SmartMock.Generation.Import;

/// <summary>A line read from a file. It's bold, underlined or highlighted only when all of its text is.</summary>
public sealed record ImportLine(string Text, bool Bold = false, bool Underline = false, bool Highlight = false)
{
    public bool IsMarked => Bold || Underline || Highlight;
}
