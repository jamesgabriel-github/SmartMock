using System.Text.Json;
using SmartMock.Generation.Import;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Import;

/// <summary>What a file reader's lines become in the text box (docs/07 section 2).</summary>
public class BoxTextTests
{
    [Fact]
    public void The_Word_sample_becomes_its_box_text()
    {
        var lines = JsonSerializer.Deserialize<List<ImportLine>>(
            ImportData.Docs("06-word-numbering-bold.lines.json"), new JsonSerializerOptions(JsonSerializerDefaults.Web))!;

        var text = BoxText.Write(lines);

        Assert.Equal(ImportData.Docs("06-word-numbering-bold.txt").ReplaceLineEndings("\n").TrimEnd('\n'), text);
    }

    [Theory]
    [InlineData("b. Jupiter", "*b. Jupiter")]
    [InlineData("B) Jupiter", "*B) Jupiter")]
    [InlineData("(c) Mars", "*(c) Mars")]
    [InlineData("  d. Venus", "  *d. Venus")]
    public void A_marked_choice_line_gets_a_star(string line, string written)
    {
        Assert.Equal(written, BoxText.Write([new ImportLine(line, Bold: true)]));
        Assert.Equal(written, BoxText.Write([new ImportLine(line, Underline: true)]));
        Assert.Equal(written, BoxText.Write([new ImportLine(line, Highlight: true)]));
        Assert.Equal(line, BoxText.Write([new ImportLine(line)]));
    }

    [Theory]
    [InlineData("HEALTH 7 - QUIZ")]
    [InlineData("1. Which nutrient gives energy?")]
    [InlineData("Answer: heart")]
    [InlineData("*b. Jupiter")]
    // A whole line of choices in bold doesn't say which one is meant.
    [InlineData("a. Mouse   b. Keyboard   c. Printer")]
    public void Other_marked_lines_are_left_alone(string line) =>
        Assert.Equal(line, BoxText.Write([new ImportLine(line, Bold: true)]));

    [Fact]
    public void Lines_are_joined_with_line_breaks() =>
        Assert.Equal("one\n\ntwo", BoxText.Write([new ImportLine("one"), new ImportLine(""), new ImportLine("two")]));
}
