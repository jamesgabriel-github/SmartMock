using System.Text.Json;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using SmartMock.Api.Sources;
using SmartMock.Api.Sources.Reading;
using SmartMock.Api.Tests.Support;
using SmartMock.Generation.Import;

namespace SmartMock.Api.Tests;

/// <summary>Getting a file's lines for the import box (docs/07 sections 2, 8.4 and 8.5).</summary>
public class ImportReadingTests
{
    private const int Enough = 100_000;
    private const string Sample = "06-word-numbering-bold";

    [Fact]
    public void The_sample_Word_file_gives_its_lines_and_its_box_text()
    {
        var lines = DocxLines.Read(Documents.ImportSample($"{Sample}.docx"), Enough, CancellationToken.None);

        var expected = JsonSerializer.Deserialize<List<ImportLine>>(
            Documents.ImportSampleText($"{Sample}.lines.json"), JsonSerializerOptions.Web)!;
        Assert.Equal(expected, lines);
        Assert.Equal(Documents.ImportSampleText($"{Sample}.txt").TrimEnd('\n'), BoxText.Write(lines));
    }

    [Fact]
    public void A_style_can_number_its_paragraphs_through_the_style_it_is_based_on()
    {
        var file = Word(
            List(1, Level(0, NumberFormatValues.Decimal, "%1.")),
            [
                new Style(new StyleParagraphProperties(Numbered(1))) { StyleId = "ListBase", Type = StyleValues.Paragraph },
                new Style(new BasedOn { Val = "ListBase" }) { StyleId = "ListNumber", Type = StyleValues.Paragraph },
            ],
            Styled("ListNumber", "First"),
            Styled("ListNumber", "Second"),
            // A number of 0 takes the numbering away.
            new Paragraph(
                new ParagraphProperties(new ParagraphStyleId { Val = "ListNumber" }, Numbered(0)), Run("Not numbered")),
            Styled("ListNumber", "Third"));

        Assert.Equal(["1. First", "2. Second", "Not numbered", "3. Third"], Texts(file));
    }

    [Fact]
    public void Letters_and_Roman_numbers_are_written_as_Word_writes_them()
    {
        var file = Word(
            List(1,
                Level(0, NumberFormatValues.UpperRoman, "%1.", start: 4),
                Level(1, NumberFormatValues.UpperLetter, "(%2)"),
                Level(2, NumberFormatValues.LowerRoman, "%1.%2.%3)")),
            [],
            Item(1, 0, "Part"), Item(1, 1, "One"), Item(1, 2, "Deep"), Item(1, 2, "Deeper"), Item(1, 1, "Two"),
            Item(1, 0, "Next"), Item(1, 1, "Again"));

        Assert.Equal(
            ["IV. Part", "(A) One", "IV.A.i) Deep", "IV.A.ii) Deeper", "(B) Two", "V. Next", "(A) Again"], Texts(file));
    }

    [Fact]
    public void A_list_can_start_over_with_its_own_start_and_its_own_level()
    {
        var again = new NumberingInstance(
            new AbstractNumId { Val = 0 },
            new LevelOverride(new StartOverrideNumberingValue { Val = 7 }) { LevelIndex = 0 },
            new LevelOverride(Level(1, NumberFormatValues.LowerLetter, "%2)")) { LevelIndex = 1 })
        { NumberID = 2 };
        var file = Word(
            [.. List(1, Level(0, NumberFormatValues.Decimal, "%1."), Level(1, NumberFormatValues.Bullet, "•")), again],
            [],
            Item(1, 0, "One"), Item(1, 1, "A bullet"), Item(2, 0, "Seven"), Item(2, 1, "A letter"), Item(1, 0, "Two"));

        Assert.Equal(["1. One", "A bullet", "7. Seven", "a) A letter", "2. Two"], Texts(file));
    }

    [Fact]
    public void A_line_is_marked_only_when_all_of_its_text_is()
    {
        var strong = new Style(new StyleRunProperties(new Bold())) { StyleId = "Strong", Type = StyleValues.Character };
        var file = Word(
            List(1, Level(0, NumberFormatValues.LowerLetter, "%1.")),
            [strong],
            new Paragraph(new ParagraphProperties(Numbered(1)), Run("By its style", new RunStyle { Val = "Strong" })),
            new Paragraph(Run("Turned off again", new RunStyle { Val = "Strong" }, new Bold { Val = false })),
            new Paragraph(Run("One "), Run("bold", new Bold()), Run(" word")),
            // A plain space between two bold runs says nothing.
            new Paragraph(Run("Both", new Bold()), Run(" "), Run("bold", new Bold())),
            new Paragraph(Run("Not underlined", new Underline { Val = UnderlineValues.None })),
            new Paragraph(Run("Underlined", new Underline { Val = UnderlineValues.Double })),
            new Paragraph(Run("Highlighted", new Highlight { Val = HighlightColorValues.Green })),
            new Paragraph());

        Assert.Equal(
            [
                new ImportLine("a. By its style", Bold: true),
                new ImportLine("Turned off again"),
                new ImportLine("One bold word"),
                new ImportLine("Both bold", Bold: true),
                new ImportLine("Not underlined"),
                new ImportLine("Underlined", Underline: true),
                new ImportLine("Highlighted", Highlight: true),
                new ImportLine(""),
            ],
            DocxLines.Read(file, Enough, CancellationToken.None));
    }

    [Fact]
    public void Line_breaks_split_a_paragraph_and_a_table_row_is_one_line()
    {
        var file = Word(
            List(1, Level(0, NumberFormatValues.Decimal, "%1.")),
            [],
            new Paragraph(
                new ParagraphProperties(Numbered(1)),
                new Run(new Text("Which is largest?"), new Break(), new Text("a. Luzon"), new TabChar(), new Text("b. Visayas"))),
            new Table(
                new TableRow(new TableCell(Item(1, 0, "Rizal")), new TableCell(new Paragraph(Run("hero")))),
                new TableRow(new TableCell(new Paragraph()), new TableCell(new Paragraph(Run("c. Palawan", new Bold()))))),
            new Paragraph(Run("After the table")));

        Assert.Equal(
            [
                new ImportLine("1. Which is largest?"),
                new ImportLine("a. Luzon\tb. Visayas"),
                new ImportLine("2. Rizal  hero"),
                new ImportLine("c. Palawan", Bold: true),
                new ImportLine("After the table"),
            ],
            DocxLines.Read(file, Enough, CancellationToken.None));
    }

    [Fact]
    public void Choices_side_by_side_stay_on_their_rows()
    {
        var pdf = Documents.PlacedPdf(
            (40, 780, "1. Which island group is the largest in the Philippines?", false),
            (60, 764, "a. Luzon", false), (180, 764, "b. Visayas", false), (300, 764, "c. Mindanao", false),
            (420, 764, "d. Palawan", false),
            (40, 748, "2. Which gas do plants take in from the air?", false),
            (60, 732, "a. Oxygen", false), (250, 732, "b. Carbon dioxide", false),
            (60, 716, "c. Nitrogen", false), (250, 716, "d. Helium", false));

        Assert.Equal(
            [
                "1. Which island group is the largest in the Philippines?",
                "a. Luzon  b. Visayas  c. Mindanao  d. Palawan",
                "2. Which gas do plants take in from the air?",
                "a. Oxygen  b. Carbon dioxide",
                "c. Nitrogen  d. Helium",
            ],
            PdfTexts(pdf));
    }

    [Fact]
    public void Two_columns_are_read_left_then_right_under_a_heading_across_both()
    {
        var pieces = new List<(double, double, string, bool)>
        {
            (120, 810, "A LONG HEADING THAT RUNS ACROSS BOTH OF THE COLUMNS BELOW IT", true),
        };
        for (var column = 0; column < 2; column++)
        {
            var x = 40 + column * 280d;
            var y = 780d;
            for (var number = column * 2 + 1; number <= column * 2 + 2; number++)
            {
                pieces.Add((x, y, $"{number}. What is item number {number} about?", false));
                pieces.Add((x + 20, y - 14, "a. This one", false));
                pieces.Add((x + 20, y - 28, "b. That one", false));
                y -= 42;
            }
        }

        pieces.Add((260, 60, "Science reviewer, page 1", false));

        Assert.Equal(
            [
                "A LONG HEADING THAT RUNS ACROSS BOTH OF THE COLUMNS BELOW IT",
                "1. What is item number 1 about?", "a. This one", "b. That one",
                "2. What is item number 2 about?", "a. This one", "b. That one",
                "3. What is item number 3 about?", "a. This one", "b. That one",
                "4. What is item number 4 about?", "a. This one", "b. That one",
                "Science reviewer, page 1",
            ],
            PdfTexts(Documents.PlacedPdf([.. pieces])));
    }

    [Fact]
    public void A_key_in_rows_is_read_across()
    {
        var pdf = Documents.PlacedPdf(
            (40, 780, "Answer key", true),
            (40, 760, "1. B", false), (140, 760, "2. C", false), (240, 760, "3. A", false),
            (40, 746, "4. D", false), (140, 746, "5. A", false), (240, 746, "6. B", false));

        Assert.Equal(["Answer key", "1. B  2. C  3. A", "4. D  5. A  6. B"], PdfTexts(pdf));
    }

    [Fact]
    public void A_number_set_well_before_its_question_stays_with_it()
    {
        var pdf = Documents.PlacedPdf(
            (40, 780, "1.", false), (80, 780, "Which planet is the largest?", false),
            (80, 766, "a.", false), (110, 766, "Earth", false));

        Assert.Equal(["1. Which planet is the largest?", "a. Earth"], PdfTexts(pdf));
    }

    [Fact]
    public void Bold_choices_are_marked_also_after_a_plain_letter_or_beside_plain_ones()
    {
        var pdf = Documents.PlacedPdf(
            (40, 780, "1. Which planet is the largest?", false),
            (60, 766, "a. Earth", false),
            (60, 752, "b.", false), (73, 752, "Jupiter", true),
            (40, 738, "2. Which planet is known as the red planet?", false),
            (60, 724, "a. Venus", false), (250, 724, "b. Mars", true));

        var lines = PdfLines.Read(pdf, Enough, CancellationToken.None);

        Assert.Equal(
            "1. Which planet is the largest?\na. Earth\n*b. Jupiter\n"
            + "2. Which planet is known as the red planet?\na. Venus\n*b. Mars",
            BoxText.Write(lines));
    }

    [Fact]
    public void A_box_text_is_cut_at_the_end_of_a_line()
    {
        var file = Documents.Docx(Enumerable.Range(1, 50).Select(number => $"Line number {number}"));

        var (text, truncated) = BoxFile.Read(FileKind.Docx, file, 40, CancellationToken.None);

        Assert.True(truncated);
        Assert.Equal("Line number 1\nLine number 2", text);
    }

    [Fact]
    public void A_text_that_just_fits_is_whole_and_one_long_line_is_cut_at_a_word()
    {
        Assert.Equal(
            ("abc\ndef", false),
            BoxFile.Read(FileKind.Text, Runs.Utf8("abc\r\ndef"), 7, CancellationToken.None));
        Assert.Equal(
            ("one two", true),
            BoxFile.Read(FileKind.Text, Runs.Utf8("one two three"), 10, CancellationToken.None));
    }

    [Fact]
    public void Markdown_goes_in_as_written()
    {
        var (text, _) = BoxFile.Read(
            FileKind.Markdown, Runs.Utf8("# Quiz\n\n1. Which is **bold**?\n*b. Yes"), Enough, CancellationToken.None);

        Assert.Equal("# Quiz\n\n1. Which is **bold**?\n*b. Yes", text);
    }

    [Theory]
    [InlineData(FileKind.Pdf, "%PDF-1.7 and then nothing a reader knows", "file_unreadable")]
    [InlineData(FileKind.Docx, "PK not really a zip", "file_unreadable")]
    [InlineData(FileKind.Text, "  \n 12 \n ", "no_text_found")]
    public void A_file_without_text_to_give_says_why(FileKind kind, string content, string code)
    {
        var refused = Assert.Throws<SourceException>(
            () => BoxFile.Read(kind, Runs.Utf8(content), Enough, CancellationToken.None));

        Assert.Equal(code, refused.Code);
    }

    [Fact]
    public void A_scanned_PDF_has_no_text()
    {
        var refused = Assert.Throws<SourceException>(
            () => BoxFile.Read(FileKind.Pdf, Documents.Pdf([], []), Enough, CancellationToken.None));

        Assert.Equal("no_text_found", refused.Code);
    }

    private static IEnumerable<string> Texts(byte[] docx) =>
        DocxLines.Read(docx, Enough, CancellationToken.None).Select(line => line.Text);

    private static IEnumerable<string> PdfTexts(byte[] pdf) =>
        PdfLines.Read(pdf, Enough, CancellationToken.None).Select(line => line.Text);

    private static byte[] Word(OpenXmlElement[] numbering, Style[] styles, params OpenXmlElement[] body)
    {
        using var stream = new MemoryStream();
        using (var document = WordprocessingDocument.Create(stream, WordprocessingDocumentType.Document))
        {
            var main = document.AddMainDocumentPart();
            main.Document = new Document(new Body(body));
            // Word keeps the lists before the numbers that use them.
            main.AddNewPart<NumberingDefinitionsPart>().Numbering = new Numbering(
                numbering.OrderBy(element => element is NumberingInstance));
            main.AddNewPart<StyleDefinitionsPart>().Styles = new Styles(styles);
        }

        return stream.ToArray();
    }

    // A list and the number that uses it. The list's id is the number's, less one.
    private static OpenXmlElement[] List(int numberId, params Level[] levels) =>
    [
        new AbstractNum(levels) { AbstractNumberId = numberId - 1 },
        new NumberingInstance(new AbstractNumId { Val = numberId - 1 }) { NumberID = numberId },
    ];

    private static Level Level(int at, NumberFormatValues format, string text, int start = 1) => new(
        new StartNumberingValue { Val = start }, new NumberingFormat { Val = format }, new LevelText { Val = text })
    { LevelIndex = at };

    private static NumberingProperties Numbered(int numberId, int level = 0) =>
        new(new NumberingLevelReference { Val = level }, new NumberingId { Val = numberId });

    private static Paragraph Item(int numberId, int level, string text) =>
        new(new ParagraphProperties(Numbered(numberId, level)), Run(text));

    private static Paragraph Styled(string style, string text) =>
        new(new ParagraphProperties(new ParagraphStyleId { Val = style }), Run(text));

    private static Run Run(string text, params OpenXmlElement[] properties) =>
        new(new RunProperties(properties.Select(property => property.CloneNode(true))),
            new Text(text) { Space = SpaceProcessingModeValues.Preserve });
}
