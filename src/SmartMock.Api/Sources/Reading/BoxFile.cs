using SmartMock.Api.Errors;
using SmartMock.Generation.Import;

namespace SmartMock.Api.Sources.Reading;

/// <summary>A file's text for the import box (docs/07 section 2). .docx and PDF files are read line by line, with
/// "*" before a marked choice; .txt and .md files go in as they're written.</summary>
public static class BoxFile
{
    /// <summary>The text, cut at the end of a line when it's longer than the box holds.</summary>
    /// <exception cref="SourceException">file_unreadable or no_text_found.</exception>
    public static (string Text, bool Truncated) Read(
        FileKind kind, byte[] content, int limit, CancellationToken cancellationToken)
    {
        string text;
        try
        {
            text = kind switch
            {
                FileKind.Docx => BoxText.Write(DocxLines.Read(content, limit, cancellationToken)),
                FileKind.Pdf => BoxText.Write(PdfLines.Read(content, limit, cancellationToken)),
                _ => PlainText.Decode(content).ReplaceLineEndings("\n"),
            };
        }
        // The libraries throw many kinds of exception for a damaged or locked file.
        catch (Exception error) when (error is not OperationCanceledException)
        {
            throw new SourceException(ErrorCodes.FileUnreadable, error);
        }

        var box = Cut(text.Replace("\0", ""), limit);
        // A scanned PDF gives nothing, or only its page numbers.
        if (!box.Text.Any(char.IsLetter)) throw new SourceException(ErrorCodes.NoTextFound);

        return box;
    }

    private static (string Text, bool Truncated) Cut(string text, int limit)
    {
        if (text.Length <= limit) return (text, false);

        var end = text.LastIndexOf('\n', limit);
        // One enormous line: cut inside it, as other sources are.
        if (end <= 0) end = SourceText.CutAt(text, limit);

        return (text[..end].TrimEnd(), true);
    }
}
