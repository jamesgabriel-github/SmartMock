using SmartMock.Generation.Import;
using UglyToad.PdfPig;
using UglyToad.PdfPig.Content;
using UglyToad.PdfPig.DocumentLayoutAnalysis.WordExtractor;

namespace SmartMock.Api.Sources.Reading;

/// <summary>
/// A text PDF's lines for the import box (docs/07 section 8.5), laid out by <see cref="PdfPage"/>. Underlines
/// and highlights are drawings in a PDF, not part of its text, so only bold is seen. A scanned page is a
/// picture and gives nothing.
/// </summary>
public static class PdfLines
{
    /// <param name="enough">How many characters are plenty. Reading stops once there are more.</param>
    public static IReadOnlyList<ImportLine> Read(byte[] content, int enough, CancellationToken cancellationToken)
    {
        using var document = PdfDocument.Open(content);
        var lines = new List<ImportLine>();
        long length = 0;

        foreach (var page in document.GetPages())
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (length > enough) break;

            // Text at a slant is a watermark.
            var words = page.GetWords(NearestNeighbourWordExtractor.Instance)
                .Where(word => !string.IsNullOrWhiteSpace(word.Text) && word.TextOrientation != TextOrientation.Other)
                .ToList();

            foreach (var line in PdfPage.Lines(words))
            {
                lines.Add(line);
                length += line.Text.Length + 1;
            }
        }

        return lines;
    }
}
