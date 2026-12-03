using SmartMock.Generation.Detection;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests;

/// <summary>Filipino questions from start to finish: accepted answers, wrong options and the request.</summary>
public class FilipinoGenerationTests
{
    private const string History =
        "Ipinahayag ang kalayaan ng Pilipinas noong Hunyo 12, 1898. " +
        "Si Emilio Aguinaldo ang naging unang Pangulo ng Pilipinas. " +
        "Itinatag ni Andres Bonifacio ang Katipunan noong 1892. " +
        "Isinulat ni José Rizal ang Noli Me Tangere noong 1887.";

    [Fact]
    public void A_full_date_has_other_orders_and_wrong_dates_of_its_own_form()
    {
        var date = Completed(History, RuleNames.Date);

        Assert.Equal(
            ["Hunyo 12, 1898", "12 Hunyo 1898", "Hunyo 12 1898", "ika-12 ng Hunyo, 1898"], date.AcceptedAnswers);
        Assert.Equal(["Hunyo 12, 1896", "Hunyo 12, 1901", "Hunyo 12, 1893"], date.Options);
    }

    [Fact]
    public void An_ika_date_keeps_its_form_and_its_day_is_not_a_number()
    {
        var candidates = TestData.Complete("Isinilang ang bayani noong ika-19 ng Hunyo, 1861.");
        var date = candidates.Single(candidate => candidate.Rule == RuleNames.Date);

        Assert.Contains("Hunyo 19, 1861", date.AcceptedAnswers);
        Assert.Equal(["ika-19 ng Hunyo, 1859", "ika-19 ng Hunyo, 1864", "ika-19 ng Hunyo, 1856"], date.Options);
        Assert.DoesNotContain(candidates, candidate => candidate.Rule is RuleNames.Number or RuleNames.Year);
    }

    [Fact]
    public void Dates_in_the_other_language_or_form_are_not_offered()
    {
        var date = Completed(
            "Ipinahayag ang kalayaan noong Hunyo 12, 1898. " +
            "The war ended on August 13, 1898 in the city. " +
            "The treaty was signed on December 10, 1898 in Paris. " +
            "The law took effect on July 4, 1902 in the islands.",
            RuleNames.Date, "Hunyo 12, 1898");

        Assert.Equal(["Hunyo 12, 1896", "Hunyo 12, 1901", "Hunyo 12, 1893"], date.Options);
    }

    [Fact]
    public void A_number_with_a_linker_is_also_accepted_without_it_and_in_digits()
    {
        var number = Completed("Ipinagbili ng Espanya ang bansa sa halagang 20 milyong dolyar.", RuleNames.Number);

        Assert.Equal("20 milyong", number.Answer);
        Assert.Equal(["20 milyong", "20 milyon", "20,000,000"], number.AcceptedAnswers);
        Assert.Equal(["10 milyong", "30 milyong", "40 milyong"], number.Options);
    }

    [Fact]
    public void A_made_up_percentage_never_passes_100()
    {
        var number = Completed("Umaabot sa 80 porsiyento ng pulo ang kagubatan.", RuleNames.Number);

        Assert.Equal(["40 porsiyento", "60 porsiyento", "20 porsiyento"], number.Options);
    }

    [Fact]
    public void A_Filipino_term_gets_no_made_up_singular_or_plural()
    {
        var term = Completed("Ang datos ay isang mahalagang bahagi ng pananaliksik.", RuleNames.Definition);

        Assert.Equal(["datos"], term.AcceptedAnswers);
    }

    [Theory]
    [InlineData("auto")]
    [InlineData("fil")]
    public async Task Filipino_notes_make_Filipino_questions(string language)
    {
        var result = await Generate(History, language);

        Assert.Equal(4, result.Questions.Count);
        Assert.All(result.Questions, question => Assert.Equal("fil", question.Language));
        Assert.Contains(result.Questions, question => question.Prompt == "Sino ang naging unang Pangulo ng Pilipinas?");
    }

    [Fact]
    public async Task Each_sentence_of_mixed_notes_gets_its_own_language()
    {
        var result = await Generate(
            "A database is an organized collection of data stored electronically. " +
            "Ang potosintesis ay isang proseso ng paggawa ng pagkain.", "auto");

        Assert.Equal(["en", "fil"], result.Questions.Select(question => question.Language));
        Assert.Equal(
            [
                "What term refers to an organized collection of data stored electronically?",
                "Ano ang tawag sa proseso ng paggawa ng pagkain?",
            ],
            result.Questions.Select(question => question.Prompt));
    }

    [Fact]
    public async Task Asking_for_English_reads_every_sentence_as_English()
    {
        var result = await Generate(History, "en");

        Assert.All(result.Questions, question => Assert.Equal("en", question.Language));
        Assert.DoesNotContain(result.Questions, question => question.Prompt.StartsWith("Sino", StringComparison.Ordinal));
    }

    [Fact]
    public async Task A_Filipino_blank_can_become_true_or_false()
    {
        var result = await Generate(
            "Binuksan ang unang paaralan sa bayan noong taong 1801 ng umaga. " +
            "Binuksan ang bagong tulay sa bayan noong taong 1802 ng umaga. " +
            "Binuksan ang lumang palengke sa bayan noong taong 1803 ng umaga.", "auto");

        var statement = Assert.Single(result.Questions, question => question.Format == QuestionFormat.TrueFalse);
        Assert.Equal("fil", statement.Language);
        Assert.Equal("False", statement.Answer);
        Assert.StartsWith("Binuksan ang lumang palengke sa bayan noong taong ", statement.Prompt);
        Assert.DoesNotContain("1803", statement.Prompt);
    }

    private static Candidate Completed(string text, string rule, string? answer = null) =>
        TestData.Complete(text).Single(candidate => candidate.Rule == rule && (answer is null || candidate.Answer == answer));

    private static Task<GenerationResult> Generate(string text, string language) =>
        TestData.Generator.GenerateAsync(new GenerationRequest { Text = text, Language = language });
}
