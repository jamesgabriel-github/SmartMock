using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Text;

public class SentenceFilterTests
{
    [Theory]
    [InlineData(4, SkipReason.TooShort)]
    [InlineData(5, null)]
    [InlineData(40, null)]
    [InlineData(41, SkipReason.TooLong)]
    public void A_sentence_needs_5_to_40_words(int words, SkipReason? expected)
    {
        var sentence = string.Join(' ', Enumerable.Repeat("cell", words)) + ".";

        Assert.Equal(expected, TestData.Filter.CheckLength(sentence));
    }

    [Theory]
    [InlineData("What is a cell?", true)]
    [InlineData("He asked, \"What is a cell?\"", true)]
    [InlineData("A cell is a unit of life.", false)]
    public void Questions_are_recognised(string sentence, bool expected)
    {
        Assert.Equal(expected, TestData.Filter.IsQuestion(sentence));
    }

    [Theory]
    [InlineData("However, animal cells do not have a cell wall.", "Animal cells do not have a cell wall.")]
    [InlineData("In addition, roots absorb water.", "Roots absorb water.")]
    [InlineData("On the other hand, roots absorb water.", "Roots absorb water.")]
    [InlineData("As a result, Spain left.", "Spain left.")]
    public void A_linking_word_at_the_start_is_dropped(string sentence, string expected)
    {
        Assert.Equal(expected, TestData.Filter.DropLinkingWords(sentence).Sentence);
    }

    [Fact]
    public void Each_dropped_linking_word_is_noted()
    {
        var result = TestData.Filter.DropLinkingWords("However, for example, roots absorb water.");

        Assert.Equal("Roots absorb water.", result.Sentence);
        Assert.Equal(["dropped 'However,'", "dropped 'For example,'"], result.Notes);
    }

    [Theory]
    [InlineData("Also known as the red planet, Mars is small.")]
    [InlineData("Thusly, the plant grows.")]
    [InlineData("The plant, however, grows.")]
    [InlineData("However,")]
    public void Anything_else_is_left_alone(string sentence)
    {
        var result = TestData.Filter.DropLinkingWords(sentence);

        Assert.Equal(sentence, result.Sentence);
        Assert.Empty(result.Notes);
    }
}
