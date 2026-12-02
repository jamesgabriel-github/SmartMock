using System.Text;
using UglyToad.PdfPig;
using UglyToad.PdfPig.DocumentLayoutAnalysis.TextExtractor;

namespace SmartMock.Api.Sources.Reading;

/// <summary>The text of a PDF, page by page. A scanned page is a picture and gives nothing.</summary>
public static class PdfText
{
    public static ExtractedText Read(byte[] content, int enough, CancellationToken cancellationToken)
    {
        using var document = PdfDocument.Open(content);
        var options = new ContentOrderTextExtractor.Options { SeparateParagraphsWithDoubleNewline = true };
        var text = new StringBuilder();

        foreach (var page in document.GetPages())
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (text.Length >= enough) return new ExtractedText(text.ToString(), CutShort: true);

            // One line break between pages, since a sentence often runs from one onto the next.
            text.Append(ContentOrderTextExtractor.GetText(page, options)).Append('\n');
        }

        return new ExtractedText(text.ToString());
    }
}
