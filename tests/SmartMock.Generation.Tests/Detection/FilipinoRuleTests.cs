using SmartMock.Generation.Detection;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Detection;

public class FilipinoRuleTests
{
    // The rows of the Filipino detection rules table in docs/02, and the other shapes it names.
    [Theory]
    [InlineData(
        "Ang database ay isang organisadong koleksyon ng datos.",
        RuleNames.Definition, "Ano ang tawag sa organisadong koleksyon ng datos?", "database")]
    [InlineData(
        "Ang database ay isang organized collection ng data.",
        RuleNames.Definition, "Ano ang tawag sa organized collection ng data?", "database")]
    [InlineData(
        "Ang potosintesis ay ang proseso ng paggawa ng pagkain ng halaman.",
        RuleNames.Definition, "Ano ang tawag sa proseso ng paggawa ng pagkain ng halaman?", "potosintesis")]
    [InlineData(
        "Tinatawag na chlorophyll ang berdeng pigment na sumisipsip ng liwanag.",
        RuleNames.Called, "Ano ang tawag sa berdeng pigment na sumisipsip ng liwanag?", "chlorophyll")]
    [InlineData(
        "Ang berdeng pigment na sumisipsip ng liwanag ay tinatawag na chlorophyll.",
        RuleNames.Called, "Ano ang tawag sa berdeng pigment na sumisipsip ng liwanag?", "chlorophyll")]
    [InlineData(
        "Normalisasyon ang tawag sa proseso ng pag-aayos ng datos upang mabawasan ang pag-uulit.",
        RuleNames.Called, "Ano ang tawag sa proseso ng pag-aayos ng datos upang mabawasan ang pag-uulit?",
        "normalisasyon")]
    [InlineData(
        "Ang mitochondria, na kilala rin bilang powerhouse ng cell, ay gumagawa ng enerhiya.",
        RuleNames.AlsoKnownAs, "Ano ang kilala rin bilang powerhouse ng cell?", "mitochondria")]
    [InlineData(
        "Ang ibig sabihin ng HTTP ay HyperText Transfer Protocol.",
        RuleNames.Definition, "Ano ang ibig sabihin ng HTTP?", "HyperText Transfer Protocol")]
    [InlineData(
        "Itinatag ang Komisyon sa Wikang Filipino (KWF) noong 1991.",
        RuleNames.Acronym, "Ano ang ibig sabihin ng KWF?", "Komisyon sa Wikang Filipino")]
    [InlineData(
        "Si Emilio Aguinaldo ang naging unang Pangulo ng Pilipinas.",
        RuleNames.Who, "Sino ang naging unang Pangulo ng Pilipinas?", "Emilio Aguinaldo")]
    [InlineData(
        "Si Apolinario Mabini ay ang utak ng Himagsikan.",
        RuleNames.Who, "Sino ang utak ng Himagsikan?", "Apolinario Mabini")]
    [InlineData(
        "Itinatag ni Andres Bonifacio ang Katipunan noong 1892.",
        RuleNames.YearQuestion, "Sa anong taon itinatag ni Andres Bonifacio ang Katipunan?", "1892")]
    [InlineData(
        "Ipinahayag ang kalayaan ng Pilipinas noong Hunyo 12, 1898.",
        RuleNames.YearQuestion, "Kailan ipinahayag ang kalayaan ng Pilipinas?", "Hunyo 12, 1898")]
    [InlineData(
        "Isinilang ang bayani noong ika-19 ng Hunyo, 1861.",
        RuleNames.YearQuestion, "Kailan isinilang ang bayani?", "ika-19 ng Hunyo, 1861")]
    [InlineData(
        "Isinulat ni José Rizal ang Noli Me Tangere.",
        RuleNames.Person, "Isinulat ni _____ ang Noli Me Tangere.", "José Rizal")]
    [InlineData(
        "Ipinahayag ang kalayaan ng Pilipinas noong Hunyo 12, 1898.",
        RuleNames.Date, "Ipinahayag ang kalayaan ng Pilipinas noong _____.", "Hunyo 12, 1898")]
    public void A_Filipino_sentence_makes_its_question(string text, string rule, string prompt, string answer)
    {
        Assert.Equal("fil", Found.One(text, rule, prompt, answer).Language);
    }

    [Theory]
    [InlineData(
        "Ang tatlong pangunahing bahagi ng plant cell ay ang cell wall, cell membrane, at nucleus.",
        "Isa-isahin ang tatlong pangunahing bahagi ng plant cell.", "cell wall; cell membrane; nucleus")]
    [InlineData(
        "Ang mga bahagi ng halaman ay ang ugat, ang tangkay at ang dahon.",
        "Isa-isahin ang mga bahagi ng halaman.", "ugat; tangkay; dahon")]
    public void A_list_is_asked_for_item_by_item(string text, string prompt, string answer)
    {
        Found.One(text, RuleNames.Enumeration, prompt, answer);

        Assert.DoesNotContain(TestData.Analyze(text).Candidates, candidate => candidate.Rule == RuleNames.Definition);
    }

    [Theory]
    [InlineData("Ang dahon ng halaman ay berde at malapad.")]
    [InlineData("Ang isa sa mga bahagi ay ang ugat ng halaman.")]
    [InlineData("Ang ibig sabihin ng demokrasya ay pamahalaan ng mga tao para sa mga tao.")]
    [InlineData("Ang halamang tumutubo kapag tag-ulan ay isang damo sa bukid.")]
    public void Not_everything_is_a_definition(string text)
    {
        Assert.DoesNotContain(TestData.Analyze(text).Candidates, candidate => candidate.Rule == RuleNames.Definition);
    }

    [Theory]
    [InlineData("Ang Katipunan ay itinatag noong 1892.")]
    [InlineData("Si Andres Bonifacio ang nagtatag nito noong 1892.")]
    [InlineData("Noong digmaan, bumagsak ang lungsod noong 1942.")]
    [InlineData("Ang lungsod ng Maynila ay bumagsak noong 1942.")]
    [InlineData("Bumagsak ang lungsod noong panahon ng digmaan.")]
    [InlineData("May malaking baha sa lungsod noong 1972.")]
    [InlineData("Lumaya ang bansa, ayon sa aklat, noong 1946.")]
    public void Only_a_sentence_that_starts_with_its_verb_asks_when(string text)
    {
        Assert.DoesNotContain(TestData.Analyze(text).Candidates, candidate => candidate.Rule == RuleNames.YearQuestion);
    }

    [Fact]
    public void Only_a_name_after_si_ni_or_kay_is_a_person()
    {
        var pool = TestData.Analyze("Ibinigay kay Maria Clara ang aklat na Noli Me Tangere sa Maynila.").Pool;

        Assert.Equal(["Maria Clara"], pool.All(AnswerKind.Person));
        Assert.Contains("Noli Me Tangere", pool.All(AnswerKind.Title));
        Assert.Contains("Maynila", pool.All(AnswerKind.Name));
    }

    [Theory]
    [InlineData(
        "Ang potosintesis ay isang proseso ng mga halaman. Ito ay nagaganap sa mga dahon.",
        "Ang potosintesis ay nagaganap sa mga dahon.")]
    [InlineData(
        "Tinatawag na chlorophyll ang berdeng pigment ng dahon. Ito ay sumisipsip ng liwanag ng araw.",
        "Ang chlorophyll ay sumisipsip ng liwanag ng araw.")]
    [InlineData(
        "Si José Rizal ang sumulat ng nobela. Siya ay nag-aral ng medisina sa Madrid.",
        "Si José Rizal ay nag-aral ng medisina sa Madrid.")]
    [InlineData(
        "A database is a collection of data. Ang potosintesis ay isang proseso ng halaman. It stores records for many users.",
        "The database stores records for many users.")]
    public void A_Filipino_sentence_that_points_back_is_repaired(string text, string repaired)
    {
        var sentence = TestData.Analyze(text).Sentences[^1];

        Assert.Null(sentence.SkipReason);
        Assert.Equal(repaired, sentence.Rewritten);
    }

    [Theory]
    [InlineData("A database is a collection of data. Ito ay ginagamit ng maraming tao.")]
    [InlineData("Ang database ay isang koleksyon ng datos. It stores records for many users.")]
    public void A_term_is_not_carried_into_the_other_language(string text)
    {
        Assert.Equal(SkipReason.PointsBack, TestData.Analyze(text).Sentences[1].SkipReason);
    }
}
