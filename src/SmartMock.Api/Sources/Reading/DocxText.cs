using System.Text;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;

namespace SmartMock.Api.Sources.Reading;

/// <summary>The paragraphs of a Word document, tables included. Headers, footers and notes are left out.</summary>
public static class DocxText
{
    public static ExtractedText Read(byte[] content, int enough, CancellationToken cancellationToken)
    {
        DocxZip.CheckSize(content);

        using var document = WordprocessingDocument.Open(new MemoryStream(content), isEditable: false);
        var main = document.MainDocumentPart ?? throw new InvalidDataException("The document has no text part.");

        var text = new StringBuilder();
        using var reader = OpenXmlReader.Create(main);
        var more = reader.Read();
        while (more)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (reader.ElementType != typeof(Paragraph) || !reader.IsStartElement)
            {
                more = reader.Read();
                continue;
            }

            if (text.Length >= enough) return new ExtractedText(text.ToString(), CutShort: true);

            // Loading the paragraph moves the reader past it.
            Append(text, (Paragraph)reader.LoadCurrentElement()!);
            more = !reader.EOF;
        }

        return new ExtractedText(text.ToString());
    }

    private static void Append(StringBuilder text, Paragraph paragraph)
    {
        foreach (var part in paragraph.Descendants())
        {
            switch (part)
            {
                case Text run:
                    text.Append(run.Text);
                    break;
                case TabChar:
                    text.Append(' ');
                    break;
                case Break or CarriageReturn:
                    text.Append('\n');
                    break;
            }
        }

        text.Append("\n\n");
    }
}
