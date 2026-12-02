using SmartMock.Api.Questions;

namespace SmartMock.Api.Tests;

public class AnswerTextTests
{
    [Theory]
    [InlineData("Emilio Aguinaldo", "emilio aguinaldo")]
    [InlineData("José Rizal", "Jose Rizal")]
    [InlineData("  Jose \t  Rizal ", "jose rizal")]
    [InlineData("Señor", "senor")]
    public void Capitals_accents_and_extra_spaces_do_not_count(string first, string second) =>
        Assert.True(AnswerText.Same(first, second));

    [Theory]
    [InlineData("5", "-5")]
    [InlineData("1.5", "15")]
    [InlineData("C", "C++")]
    [InlineData("C++", "C#")]
    [InlineData("Jose P. Rizal", "Jose P Rizal")]
    [InlineData("<", ">")]
    [InlineData("database", "data base")]
    public void Symbols_and_word_breaks_count(string first, string second) =>
        Assert.False(AnswerText.Same(first, second));
}
