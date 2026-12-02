using SmartMock.Generation.Text;

namespace SmartMock.Generation.Tests.Text;

public class TextCleanerTests
{
    [Fact]
    public void Curly_quotes_become_straight_ones()
    {
        Assert.Equal("\"Noli\" and Rizal's", TextCleaner.Clean("\u201CNoli\u201D and Rizal\u2019s"));
    }

    [Theory]
    [InlineData("Plants   use\tlight.", "Plants use light.")]
    [InlineData("Plants use\nlight.", "Plants use light.")]
    [InlineData("Plants use\r\nlight.", "Plants use light.")]
    [InlineData("  Plants\u00A0use light.  ", "Plants use light.")]
    [InlineData("Plants\u0000use\u200B light.", "Plants use light.")]
    public void Extra_spaces_and_line_breaks_are_collapsed(string text, string expected)
    {
        Assert.Equal(expected, TextCleaner.Clean(text));
    }

    [Theory]
    [InlineData("photo-\nsynthesis", "photosynthesis")]
    [InlineData("photo- \r\n synthesis", "photosynthesis")]
    [InlineData("photo\u00AD\nsynthesis", "photosynthesis")]
    [InlineData("the Spanish-\nAmerican War", "the Spanish-American War")]
    [InlineData("COVID-\n19", "COVID-19")]
    [InlineData("well-known facts", "well-known facts")]
    [InlineData("one thing -\nanother", "one thing - another")]
    public void Words_split_across_lines_are_joined(string text, string expected)
    {
        Assert.Equal(expected, TextCleaner.Clean(text));
    }

    [Fact]
    public void A_blank_line_stays_as_a_paragraph_break()
    {
        Assert.Equal("Cell parts\n\nThe nucleus.", TextCleaner.Clean("\n\nCell parts \n \n\n\n The nucleus.\n\n"));
    }

    [Fact]
    public void Accents_typed_as_separate_marks_are_combined()
    {
        Assert.Equal("Jos\u00E9", TextCleaner.Clean("Jose\u0301"));
    }

    [Fact]
    public void A_broken_character_does_not_fail_the_text()
    {
        Assert.Equal("a\uFFFDb", TextCleaner.Clean("a\uD800b"));
    }

    [Fact]
    public void Cleaning_cleaned_text_changes_nothing()
    {
        var once = TextCleaner.Clean("\u201CCells\u201D are\r\nsmall.\r\n\r\nPhoto-\r\nsynthesis   is a process.");

        Assert.Equal(once, TextCleaner.Clean(once));
    }
}
