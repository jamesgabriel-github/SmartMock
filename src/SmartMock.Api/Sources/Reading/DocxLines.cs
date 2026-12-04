using System.Text;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using SmartMock.Generation.Import;

namespace SmartMock.Api.Sources.Reading;

/// <summary>
/// A Word document's lines for the import box (docs/07 section 8.4): one for each paragraph or table row, with
/// the automatic numbers written back in, and whether all of the line is bold, underlined or highlighted.
/// Headers, footers and notes are left out.
/// </summary>
public static class DocxLines
{
    private const string Gap = "  ";

    /// <param name="enough">How many characters are plenty. Reading stops once there are more.</param>
    public static IReadOnlyList<ImportLine> Read(byte[] content, int enough, CancellationToken cancellationToken)
    {
        DocxZip.CheckSize(content);

        using var document = WordprocessingDocument.Open(new MemoryStream(content), isEditable: false);
        var main = document.MainDocumentPart ?? throw new InvalidDataException("The document has no text part.");
        var styles = new DocxStyles(main);
        var numbering = new DocxNumbering(main, styles);

        var lines = new List<ImportLine>();
        long length = 0;
        using var reader = OpenXmlReader.Create(main);
        var more = reader.Read();
        while (more && length <= enough)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var row = reader.ElementType == typeof(TableRow);
            if (!reader.IsStartElement || !(row || reader.ElementType == typeof(Paragraph)))
            {
                more = reader.Read();
                continue;
            }

            // Loading the element moves the reader past it.
            var element = reader.LoadCurrentElement()!;
            more = !reader.EOF;

            var read = row ? [Row((TableRow)element, styles, numbering)] : Lines((Paragraph)element, styles, numbering);
            foreach (var line in read)
            {
                var finished = line.Finish();
                lines.Add(finished);
                length += finished.Text.Length + 1;
            }
        }

        return lines;
    }

    // One line, with the cells two spaces apart, so choices laid out in a table stay apart.
    private static Line Row(TableRow row, DocxStyles styles, DocxNumbering numbering)
    {
        var joined = new Line();
        // A text box's paragraphs are read as part of the paragraph that holds it.
        var paragraphs = row.Descendants<Paragraph>().Where(paragraph => !paragraph.Ancestors<Paragraph>().Any());
        foreach (var line in paragraphs.SelectMany(paragraph => Lines(paragraph, styles, numbering)))
        {
            joined.Join(line, Gap);
        }

        return joined;
    }

    // A paragraph is one line, and a line break inside it starts another.
    private static List<Line> Lines(Paragraph paragraph, DocxStyles styles, DocxNumbering numbering)
    {
        var lines = new List<Line> { new() };
        Run? run = null;
        var marks = default(DocxStyles.Marks);

        foreach (var part in paragraph.Descendants())
        {
            var text = part switch
            {
                Text written => written.Text,
                TabChar => "\t",
                NoBreakHyphen => "-",
                _ => null,
            };
            var breaks = part is Break or CarriageReturn;
            if (text is null && !breaks) continue;
            // A text box is in the file twice, once for older versions of Word.
            if (part.Ancestors<AlternateContentFallback>().Any()) continue;

            if (breaks)
            {
                lines.Add(new Line());
                continue;
            }

            var parent = part.Parent as Run;
            if (parent != run)
            {
                run = parent;
                marks = styles.Of(run);
            }

            lines[^1].Add(text!, marks);
        }

        lines[0].Number = numbering.Next(paragraph);
        return lines;
    }

    private sealed class Line
    {
        private readonly StringBuilder _text = new();
        private bool _written;
        private bool _bold = true;
        private bool _underline = true;
        private bool _highlight = true;

        /// <summary>Word's automatic number, which says nothing about how the line is marked.</summary>
        public string? Number { get; set; }

        public void Add(string text, DocxStyles.Marks marks)
        {
            _text.Append(text);
            if (string.IsNullOrWhiteSpace(text)) return;

            _written = true;
            _bold &= marks.Bold == true;
            _underline &= marks.Underline == true;
            _highlight &= marks.Highlight == true;
        }

        public void Join(Line next, string gap)
        {
            var text = next.Numbered();
            if (text.Length == 0) return;

            if (_text.Length > 0) _text.Append(gap);
            _text.Append(text);
            if (!next._written) return;

            _written = true;
            _bold &= next._bold;
            _underline &= next._underline;
            _highlight &= next._highlight;
        }

        public ImportLine Finish() =>
            new(Numbered(), _written && _bold, _written && _underline, _written && _highlight);

        private string Numbered()
        {
            var text = _text.ToString().TrimEnd();
            return Number is null ? text : $"{Number} {text}".TrimEnd();
        }
    }
}
