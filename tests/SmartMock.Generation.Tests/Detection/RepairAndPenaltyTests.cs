using SmartMock.Generation.Detection;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Detection;

public class RepairAndPenaltyTests
{
    [Theory]
    [InlineData(
        "A database is a collection of data. It stores records for many users.",
        "The database stores records for many users.")]
    [InlineData(
        "The green pigment in leaves is called chlorophyll. It absorbs light from the sun.",
        "Chlorophyll absorbs light from the sun.")]
    [InlineData(
        "Jose Rizal wrote two famous novels. He studied medicine in Madrid.",
        "Jose Rizal studied medicine in Madrid.")]
    [InlineData(
        "The Treaty of Paris was signed in 1898. This treaty ended the long war.",
        "The Treaty of Paris ended the long war.")]
    [InlineData(
        "The Treaty of Paris was signed in 1898. However, under this treaty the war ended.",
        "Under the Treaty of Paris the war ended.")]
    public void A_sentence_that_points_back_is_repaired(string text, string repaired)
    {
        var sentence = TestData.Analyze(text).Sentences[1];

        Assert.Null(sentence.SkipReason);
        Assert.Equal(repaired, sentence.Rewritten);
    }

    [Fact]
    public void Replacing_a_pronoun_lowers_the_score_and_is_noted()
    {
        var analysis = TestData.Analyze("A database is a collection of data. It stores records for the registrar.");

        Assert.Equal(["'It' -> 'The database'"], analysis.Sentences[1].Notes);
        Assert.Equal(0.41m, analysis.Candidates.Single(candidate => candidate.Answer == "registrar").Score);
    }

    [Theory]
    [InlineData("It stores records for many users.")]
    [InlineData("He studied medicine in the city.")]
    [InlineData("A database is a collection of data. It's used by many people.")]
    [InlineData("This makes it the foundation of the web.")]
    [InlineData("Their roots grow deep into the soil.")]
    [InlineData("However, this makes the plant grow very fast.")]
    [InlineData("The Treaty of Paris was signed. People were happy then. This treaty ended the war.")]
    public void What_cannot_be_repaired_is_skipped(string text)
    {
        Assert.Equal(SkipReason.PointsBack, TestData.Analyze(text).Sentences[^1].SkipReason);
    }

    [Theory]
    [InlineData("Is the epidermis part of a leaf?", SkipReason.IsQuestion)]
    [InlineData("Roots absorb water.", SkipReason.TooShort)]
    public void Unusable_sentences_are_skipped_with_the_reason(string text, SkipReason reason)
    {
        Assert.Equal(reason, TestData.Analyze(text).Sentences[0].SkipReason);
    }

    [Fact]
    public void A_very_long_sentence_is_skipped()
    {
        var text = "The epidermis " + string.Join(' ', Enumerable.Repeat("grows", 40)) + ".";

        Assert.Equal(SkipReason.TooLong, TestData.Analyze(text).Sentences[0].SkipReason);
    }

    [Theory]
    [InlineData("Farmers use this method for the epidermis.", 0.32, "refers back (this/these)")]
    [InlineData("Dead roots do not have the epidermis.", 0.27, "negative sentence")]
    public void A_weak_sentence_scores_lower(string text, double score, string note)
    {
        var analysis = TestData.Analyze(text);

        Assert.Equal([note], analysis.Sentences[0].Notes);
        Assert.Equal((decimal)score, analysis.Candidates.Single(candidate => candidate.Answer == "epidermis").Score);
    }

    [Fact]
    public void That_as_a_relative_word_costs_nothing()
    {
        var analysis = TestData.Analyze("A primary key is a column that identifies each row.");

        Assert.Empty(analysis.Sentences[0].Notes);
        Assert.Equal(1.0m, analysis.Candidates.Single(candidate => candidate.Rule == RuleNames.Definition).Score);
    }
}
