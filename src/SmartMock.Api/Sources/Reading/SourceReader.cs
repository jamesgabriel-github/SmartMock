using SmartMock.Api.Errors;
using SmartMock.Api.Sources.Web;

namespace SmartMock.Api.Sources.Reading;

/// <summary>Turns a file or a downloaded page into text.</summary>
public static class SourceReader
{
    /// <param name="enough">How many characters are plenty. A reader may stop once it has them.</param>
    /// <exception cref="SourceException">file_unreadable.</exception>
    public static ExtractedText File(FileKind kind, byte[] content, int enough, CancellationToken cancellationToken)
    {
        try
        {
            return kind switch
            {
                FileKind.Pdf => PdfText.Read(content, enough, cancellationToken),
                FileKind.Docx => DocxText.Read(content, enough, cancellationToken),
                FileKind.Markdown => new ExtractedText(MarkdownText.Strip(PlainText.Decode(content))),
                _ => new ExtractedText(PlainText.Decode(content)),
            };
        }
        // The libraries throw many kinds of exception for a damaged or locked file.
        catch (Exception error) when (error is not OperationCanceledException)
        {
            throw new SourceException(ErrorCodes.FileUnreadable, error);
        }
    }

    /// <summary>A web page, or a link straight to a PDF or Word file.</summary>
    /// <exception cref="SourceException">url_unsupported_type or file_unreadable.</exception>
    public static ExtractedText Download(WebDownload download, int enough, CancellationToken cancellationToken)
    {
        // What's inside counts before what the server calls it.
        if (download.Body.AsSpan().StartsWith("%PDF-"u8) || download.MediaType == "application/pdf")
        {
            return File(FileKind.Pdf, download.Body, enough, cancellationToken);
        }

        if (FileTypes.IsDocx(download.Body)) return File(FileKind.Docx, download.Body, enough, cancellationToken);

        if (download.MediaType is "text/html" or "application/xhtml+xml")
        {
            return new ExtractedText(ArticleText.Read(download.Address, download.Body, download.CharSet));
        }

        throw new SourceException(ErrorCodes.UrlUnsupportedType);
    }
}
