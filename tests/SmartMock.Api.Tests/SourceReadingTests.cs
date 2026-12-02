using System.Text;
using DocumentFormat.OpenXml.Wordprocessing;
using SmartMock.Api.Sources;
using SmartMock.Api.Sources.Reading;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

/// <summary>Getting the text out of files and pages.</summary>
public class SourceReadingTests
{
    private static string Read(FileKind kind, byte[] content) =>
        SourceText.Prepare(SourceReader.File(kind, content, 100_000, CancellationToken.None).Text, 100_000).Text;

    [Fact]
    public void A_pdf_sentence_runs_on_over_lines_and_pages()
    {
        var pdf = Documents.Pdf(
            ["The green pigment that absorbs", "light is called chlorophyll. Photo-", "synthesis happens in"],
            ["the leaves of a plant."]);

        var text = Read(FileKind.Pdf, pdf);

        Assert.Contains("The green pigment that absorbs light is called chlorophyll.", text);
        Assert.Contains("happens in the leaves of a plant.", text);
    }

    [Fact]
    public void A_gap_in_a_pdf_ends_a_paragraph()
    {
        var pdf = Documents.Pdf(["Parts of a plant cell", "", "", "", "The nucleus holds the genes of the cell.", "It sits inside."]);

        var text = Read(FileKind.Pdf, pdf);

        Assert.Equal("Parts of a plant cell\n\nThe nucleus holds the genes of the cell. It sits inside.", text);
    }

    [Fact]
    public void A_word_document_gives_a_paragraph_for_each_of_its_own()
    {
        var docx = Documents.Docx(
            Documents.Paragraph("Plant cells"),
            Documents.Paragraph("The nucleus ", "holds the genes."),
            new Table(new TableRow(new TableCell(Documents.Paragraph("In a table.")))),
            new Paragraph(new Run(new Text("Before"), new TabChar(), new Text("after"), new Break(), new Text("below"))));

        var text = Read(FileKind.Docx, docx);

        Assert.Equal("Plant cells\n\nThe nucleus holds the genes.\n\nIn a table.\n\nBefore after below", text);
    }

    [Fact]
    public void A_long_document_is_not_read_to_the_end()
    {
        var docx = Documents.Docx(Enumerable.Repeat("The nucleus holds the genes of the cell.", 100));

        var read = SourceReader.File(FileKind.Docx, docx, 200, CancellationToken.None);

        Assert.True(read.CutShort);
        Assert.InRange(read.Text.Length, 200, 300);
    }

    [Theory]
    [InlineData("# Plants", "Plants")]
    [InlineData("## Plants ##", "Plants")]
    [InlineData("The **nucleus** and the *wall* and __sap__ and _sun_.", "The nucleus and the wall and sap and sun.")]
    [InlineData("See [the leaf](https://en.wikipedia.org/wiki/Leaf_(botany)) here.", "See the leaf here.")]
    [InlineData("A leaf ![a drawing](leaf.png) grows.", "A leaf  grows.")]
    [InlineData("Use `dotnet build` now.", "Use dotnet build now.")]
    [InlineData("> Water is wet.", "Water is wet.")]
    [InlineData("It was ~~red~~ green.", "It was red green.")]
    [InlineData("Keep file_name_here and 2 * 3 * 4 and _____ as they are.", "Keep file_name_here and 2 * 3 * 4 and _____ as they are.")]
    [InlineData("A \\*starred\\* word.", "A *starred* word.")]
    public void Markdown_marks_go_and_words_stay(string markdown, string expected) =>
        Assert.Equal(expected, MarkdownText.Strip(markdown).Trim());

    [Fact]
    public void Markdown_headings_and_list_items_stand_alone()
    {
        const string markdown = """
            ---
            title: Cells
            ---
            Cell parts
            ==========
            ### Main parts
            - The nucleus
            2. The wall
            - [x] The membrane

            | Part | Job |
            | --- | :---: |
            | Wall | support |

            ```
            sample line
            ```
            [leaf]: https://example.com/leaf
            <!-- a note to myself -->
            """;

        var text = SourceText.Prepare(MarkdownText.Strip(markdown), 1000).Text;

        Assert.Equal(
            "Cell parts\n\nMain parts\n\nThe nucleus\n\nThe wall\n\nThe membrane\n\nPart Job\n\nWall support\n\nsample line",
            text);
    }

    public static TheoryData<byte[]> Encodings => new()
    {
        Encoding.UTF8.GetBytes("José Rizal – doctor"),
        Marked(Encoding.UTF8),
        Marked(Encoding.Unicode),
        Marked(Encoding.BigEndianUnicode),
        // Windows-1252, as an older Notepad saves it.
        new byte[] { 0x4A, 0x6F, 0x73, 0xE9, 0x20, 0x52, 0x69, 0x7A, 0x61, 0x6C, 0x20, 0x96, 0x20, 0x64, 0x6F, 0x63,
            0x74, 0x6F, 0x72 },
    };

    /// <summary>The same words behind the encoding's byte order mark.</summary>
    private static byte[] Marked(Encoding encoding) =>
        [.. encoding.GetPreamble(), .. encoding.GetBytes("José Rizal – doctor")];

    [Theory]
    [MemberData(nameof(Encodings))]
    public void A_text_file_is_read_whatever_it_was_saved_as(byte[] content)
    {
        Assert.True(FileTypes.Matches(FileKind.Text, content));
        Assert.Equal("José Rizal – doctor", PlainText.Decode(content));
    }

    [Fact]
    public void A_locked_word_document_gets_through_to_be_reported_as_unreadable()
    {
        byte[] locked =
            [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1, 0, 0, .. Encoding.Unicode.GetBytes("EncryptedPackage")];
        byte[] oldWord = [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1, 0, 0, 0, 0];

        Assert.True(FileTypes.Matches(FileKind.Docx, locked));
        Assert.False(FileTypes.Matches(FileKind.Docx, oldWord));
        Assert.Equal(
            "file_unreadable",
            Assert.Throws<SourceException>(() => SourceReader.File(FileKind.Docx, locked, 100, CancellationToken.None)).Code);
    }

    [Fact]
    public void A_page_is_rebuilt_as_paragraphs()
    {
        var html = Documents.Html("""
            <h1>Photosynthesis</h1>
            <p>Plants make food from light.<sup class="reference"><a href="#n1">[1]</a></sup> They need
            water too.<sup>[<i>citation needed</i>]</sup></p>
            <table><tr><th>Infobox</th><td>numbers</td></tr><tr><th>Kingdom</th><td>Plantae</td></tr></table>
            <ul><li>The leaf catches light</li><li>The root takes water</li></ul>
            <p>Water is H<sub>2</sub>O and area is m<sup>2</sup> here.</p>
            <script>alert('no')</script>
            """);

        var text = SourceText.Prepare(
            ArticleText.Read(new Uri("https://example.com/"), Encoding.UTF8.GetBytes(html), "utf-8"), 1000).Text;

        Assert.Equal(
            "Plants make food from light. They need water too.\n\nThe leaf catches light\n\nThe root takes water\n\n"
            + "Water is H2O and area is m2 here.",
            text);
    }

    [Fact]
    public void The_lists_that_close_an_article_are_left_out()
    {
        var html = Documents.Html("""
            <p>Plants make their own food from the light of the sun every day.</p>
            <section><div><h2>See also</h2></div><ul><li>Artificial leaves and other things</li></ul></section>
            <section><div><h2>How it works</h2></div><p>The leaf takes in light and the root takes in water.</p></section>
            <ol class="references"><li>Smith, J. (1999). A book about leaves and light.</li></ol>
            <div><h2>References<span>[edit]</span></h2></div>
            <p>Jones, A. (2001). Another book about leaves and light.</p>
            <h3>Journals</h3>
            <ul><li>The Journal of Leaves, volume four</li></ul>
            <h2>Why it matters</h2>
            <p>Almost all the food that people eat starts with a green plant.</p>
            <h3>External links:</h3>
            <ul><li>A website about leaves and light</li></ul>
            """);

        var text = SourceText.Prepare(
            ArticleText.Read(new Uri("https://example.com/"), Encoding.UTF8.GetBytes(html), "utf-8"), 1000).Text;

        Assert.Equal(
            "Plants make their own food from the light of the sun every day.\n\n"
            + "The leaf takes in light and the root takes in water.\n\n"
            + "Almost all the food that people eat starts with a green plant.",
            text);
    }

    [Theory]
    [InlineData("windows-1252")]
    [InlineData(null)]
    public void A_page_in_an_older_encoding_keeps_its_accents(string? headerCharSet)
    {
        var html = "<html><head><meta charset=\"windows-1252\"></head><body><article><p>Jos"
            + "é Rizal wrote two novels about the country.</p></article></body></html>";
        var bytes = Encoding.Latin1.GetBytes(html);

        var text = ArticleText.Read(new Uri("https://example.com/"), bytes, headerCharSet);

        Assert.Contains("José Rizal", text);
    }

    [Theory]
    [InlineData("alpha beta gamma", 100, "alpha beta gamma", false)]
    [InlineData("alpha beta gamma", 12, "alpha beta", true)]
    [InlineData("alpha beta gamma", 10, "alpha beta", true)]
    [InlineData("abcdefghijklmnop", 10, "abcdefghij", true)]
    [InlineData("abcdefghi\U0001F600jk", 10, "abcdefghi", true)]
    public void Text_is_cut_at_the_end_of_a_word(string raw, int limit, string expected, bool cut) =>
        Assert.Equal((expected, cut), SourceText.Prepare(raw, limit));
}
