using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using UglyToad.PdfPig.Content;
using UglyToad.PdfPig.Core;
using UglyToad.PdfPig.Fonts.Standard14Fonts;
using UglyToad.PdfPig.Writer;
using PageSize = UglyToad.PdfPig.Content.PageSize;

namespace SmartMock.Api.Tests.Support;

/// <summary>Text to generate from, and files made to hold it.</summary>
public static class Documents
{
    public static readonly string[] Paragraphs =
    [
        "Photosynthesis is the process that plants use to make food from light.",
        "The green pigment that absorbs light is called chlorophyll.",
        "Emilio Aguinaldo became the first President of the Philippines in 1899.",
        "The Philippines declared independence from Spain on June 12, 1898.",
    ];

    public static readonly string Lesson = string.Join(" ", Paragraphs);

    /// <summary>One page per list of lines. A page with no lines is what a scan looks like to SmartMock.</summary>
    public static byte[] Pdf(params string[][] pages)
    {
        var builder = new PdfDocumentBuilder();
        var font = builder.AddStandard14Font(Standard14Font.Helvetica);
        foreach (var lines in pages)
        {
            var page = builder.AddPage(PageSize.A4);
            var y = 800d;
            foreach (var line in lines)
            {
                if (line.Length > 0) page.AddText(line, 11, new PdfPoint(40, y), font);
                y -= 14;
            }
        }

        return builder.Build();
    }

    /// <summary>One A4 page with each piece of text at its own place, for columns and choices side by side.
    /// </summary>
    public static byte[] PlacedPdf(params (double X, double Y, string Text, bool Bold)[] pieces)
    {
        var builder = new PdfDocumentBuilder();
        var plain = builder.AddStandard14Font(Standard14Font.Helvetica);
        var bold = builder.AddStandard14Font(Standard14Font.HelveticaBold);
        var page = builder.AddPage(PageSize.A4);
        foreach (var piece in pieces)
        {
            page.AddText(piece.Text, 11, new PdfPoint(piece.X, piece.Y), piece.Bold ? bold : plain);
        }

        return builder.Build();
    }

    /// <summary>A file of docs/data/import.</summary>
    public static byte[] ImportSample(string name) =>
        File.ReadAllBytes(Path.Combine(AppContext.BaseDirectory, "import", name));

    public static string ImportSampleText(string name) =>
        File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "import", name)).ReplaceLineEndings("\n");

    public static byte[] Docx(params OpenXmlElement[] content)
    {
        using var stream = new MemoryStream();
        using (var document = WordprocessingDocument.Create(stream, WordprocessingDocumentType.Document))
        {
            document.AddMainDocumentPart().Document = new Document(new Body(content));
        }

        return stream.ToArray();
    }

    public static Paragraph Paragraph(params string[] runs) =>
        new(runs.Select(run => new Run(new Text(run) { Space = SpaceProcessingModeValues.Preserve })));

    public static byte[] Docx(IEnumerable<string> paragraphs) =>
        Docx([.. paragraphs.Select(text => Paragraph(text))]);

    public static string Html(string body) =>
        $"<!DOCTYPE html><html><head><title>Plants</title></head><body><nav><a href=\"/\">Home page menu</a></nav>"
        + $"<article>{body}</article></body></html>";
}
