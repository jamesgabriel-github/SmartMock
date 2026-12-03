using SmartMock.Generation.Tests.Support;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Tests.Text;

/// <summary>Filtering and repairing Filipino sentences, which reach these without their final stop.</summary>
public class FilipinoSentenceTests
{
    [Theory]
    [InlineData("Gayunpaman, ang ugat ay sumisipsip ng tubig", "Ang ugat ay sumisipsip ng tubig")]
    [InlineData("Bukod pa rito, ang ugat ay sumisipsip ng tubig", "Ang ugat ay sumisipsip ng tubig")]
    [InlineData("Sa kabilang banda, umalis ang mga Espanyol", "Umalis ang mga Espanyol")]
    [InlineData("Kaya ng halaman na gumawa ng pagkain", "Kaya ng halaman na gumawa ng pagkain")]
    public void A_linking_word_set_off_by_a_comma_is_dropped(string sentence, string expected)
    {
        Assert.Equal(expected, TestData.FilipinoFilter.DropLinkingWords(sentence).Sentence);
    }

    [Theory]
    [InlineData("Ang selula ng hayop ay walang cell wall", false)]
    [InlineData("Ang selula ng hayop ay wala nito", true)]
    [InlineData("Hindi berde ang ugat ng halaman", true)]
    [InlineData("Di nagtagal ay umalis ang mga Espanyol", true)]
    [InlineData("Ang di-tuwirang pahayag ay isang uri nito", false)]
    public void Filipino_negations_are_recognised(string sentence, bool expected)
    {
        Assert.Equal(expected, TestData.FilipinoFilter.IsNegative(sentence));
    }

    [Theory]
    [InlineData("Mahalaga ang prosesong ito sa mga halaman", true)]
    [InlineData("Nilagdaan ang kasunduang iyon noong 1898", true)]
    [InlineData("Umunlad ang bansa na ito pagkaraan ng digmaan", true)]
    [InlineData("Ginagamit ito ng maraming mag-aaral", false)]
    [InlineData("Berde ang dahon ng halaman", false)]
    public void A_noun_followed_by_a_pointing_word_still_points_back(string sentence, bool expected)
    {
        Assert.Equal(expected, TestData.FilipinoFilter.StillPointsBack(sentence));
    }

    [Fact]
    public void Ito_becomes_the_term_defined_earlier()
    {
        var result = Repair("Ito ay nagaganap sa mga dahon", new ReferenceMemory { Topic = "Ang photosynthesis" });

        Assert.Equal("Ang photosynthesis ay nagaganap sa mga dahon", result.Sentence);
        Assert.Equal(["'Ito' -> 'Ang photosynthesis'"], result.Notes);
        Assert.Equal(0.9m, result.Penalty);
    }

    [Fact]
    public void Siya_becomes_si_and_the_person()
    {
        var result = Repair("Siya ang sumulat ng Noli Me Tangere", new ReferenceMemory { Person = "José Rizal" });

        Assert.Equal("Si José Rizal ang sumulat ng Noli Me Tangere", result.Sentence);
        Assert.False(result.PointsBack);
    }

    [Theory]
    [InlineData("Ito ay nagaganap sa mga dahon")]
    [InlineData("Siya ang sumulat ng nobela")]
    [InlineData("Ito'y nagaganap sa mga dahon")]
    [InlineData("Ang mga ito ay nagaganap sa dahon")]
    [InlineData("Dito nagmumula ang pagkain ng halaman")]
    [InlineData("Sila ang unang nanirahan sa pulo")]
    [InlineData("Nito lamang natuklasan ang bagong pulo")]
    public void What_cannot_be_repaired_points_back(string sentence)
    {
        Assert.True(Repair(sentence, new ReferenceMemory()).PointsBack);
    }

    [Fact]
    public void A_pointing_word_after_a_noun_is_not_replaced()
    {
        var result = Repair(
            "Sa ilalim ng kasunduang ito ay umalis ang Espanya",
            new ReferenceMemory { PreviousNames = ["Kasunduan"] });

        Assert.Equal("Sa ilalim ng kasunduang ito ay umalis ang Espanya", result.Sentence);
        Assert.Empty(result.Notes);
        Assert.Equal(1m, result.Penalty);
    }

    private static RepairResult Repair(string sentence, ReferenceMemory memory) =>
        TestData.FilipinoRepairer.Repair(sentence, memory);
}
