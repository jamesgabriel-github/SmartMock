using SmartMock.Generation.Detection;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Detection;

public class FactRuleTests
{
    [Fact]
    public void A_person_at_the_start_becomes_who()
    {
        Found.One(
            "Emilio Aguinaldo became the first President of the Philippines.",
            RuleNames.Who,
            "Who became the first President of the Philippines?",
            "Emilio Aguinaldo");
    }

    [Theory]
    [InlineData("Andres Bonifacio and Emilio Jacinto led the group.")]
    [InlineData("Emilio Aguinaldo, the first President, led the group.")]
    [InlineData("The Katipunan became a very large group.")]
    public void Who_needs_one_person_followed_by_a_verb(string text)
    {
        Assert.DoesNotContain(TestData.Analyze(text).Candidates, candidate => candidate.Rule == RuleNames.Who);
    }

    [Theory]
    [InlineData("The school was built in 1920.", "In what year was the school built?")]
    [InlineData("MySQL was first released in 1995.", "In what year was MySQL first released?")]
    public void Was_in_a_year_asks_in_what_year(string text, string prompt)
    {
        Assert.Contains(
            TestData.Analyze(text).Candidates,
            candidate => candidate.Rule == RuleNames.YearQuestion && candidate.Prompt == prompt);
    }

    [Theory]
    [InlineData("The school was open since 1920.")]
    [InlineData("In the north, the school was built in 1920.")]
    [InlineData("The school opened its doors in 1920.")]
    public void Other_year_sentences_do_not_ask_in_what_year(string text)
    {
        Assert.DoesNotContain(TestData.Analyze(text).Candidates, candidate => candidate.Rule == RuleNames.YearQuestion);
    }

    [Theory]
    [InlineData("The parts of a flower are the petal, the stem, and the leaf.", "Enumerate the parts of a flower.", "petal; stem; leaf")]
    [InlineData("The parts of a flower are the petal, the stem and the leaf.", "Enumerate the parts of a flower.", "petal; stem; leaf")]
    [InlineData("The layers of the Earth consist of the crust, the mantle, and the core.", "Enumerate the layers of the Earth.", "crust; mantle; core")]
    [InlineData("The choices on the menu include salt and pepper, sugar, and oil.", "Enumerate the choices on the menu.", "salt and pepper; sugar; oil")]
    [InlineData("The two seasons here are the dry season, and the wet season.", "Enumerate the two seasons here.", "dry season; wet season")]
    public void A_list_asks_to_enumerate(string text, string prompt, string answer)
    {
        var candidate = Found.One(text, RuleNames.Enumeration, prompt, answer);

        Assert.Equal(answer.Split("; "), candidate.Items);
        Assert.Equal(AnswerKind.List, candidate.Kind);
    }

    [Fact]
    public void A_list_also_makes_a_blank_of_its_last_item()
    {
        Found.One(
            "The parts of a flower are the petal, the stem, and the leaf.",
            RuleNames.ListItem,
            "The parts of a flower are the petal, the stem, and the _____.",
            "leaf");
    }

    [Theory]
    [InlineData("Many flowers have a petal, a stem, and a leaf.")]
    [InlineData("The colors are red, orange, yellow, green, blue, indigo, and violet.")]
    [InlineData("The reasons are that it was already very old, that it was too far, and its size.")]
    [InlineData("The town is small, quiet.")]
    public void A_list_starts_with_the_and_has_2_to_6_short_items(string text)
    {
        Assert.DoesNotContain(TestData.Analyze(text).Candidates, candidate => candidate.Rule == RuleNames.Enumeration);
    }

    [Theory]
    [InlineData("The war began on December 8, 1941.", "The war began on _____.", "December 8, 1941")]
    [InlineData("The war began in December 1941.", "The war began in _____.", "December 1941")]
    public void A_date_is_blanked_whole(string text, string prompt, string answer)
    {
        Found.One(text, RuleNames.Date, prompt, answer);
        Assert.DoesNotContain(TestData.Analyze(text).Candidates, candidate => candidate.Rule is RuleNames.Year or RuleNames.Number);
    }

    [Fact]
    public void A_year_on_its_own_is_blanked()
    {
        Found.One("The long war began in 1941 up north.", RuleNames.Year, "The long war began in _____ up north.", "1941");
    }

    [Theory]
    [InlineData("The adult body has 206 bones in total.", "206")]
    [InlineData("The country paid 20 million dollars for it all.", "20 million")]
    [InlineData("The tax rose by 3.5% for most workers.", "3.5%")]
    [InlineData("The ticket costs 1,200 pesos for each person.", "1,200")]
    [InlineData("The sample grew 1500 million cells in a week.", "1500 million")]
    [InlineData("The price rose 12 percent in only one week.", "12 percent")]
    public void A_number_is_blanked_with_its_unit(string text, string answer)
    {
        var candidate = Assert.Single(TestData.Analyze(text).Candidates, candidate => candidate.Rule == RuleNames.Number);

        Assert.Equal(answer, candidate.Answer);
        Assert.Equal(text.Replace(answer, "_____"), candidate.Prompt);
    }

    [Theory]
    [InlineData("The COVID-19 virus and CO2 were studied together.")]
    [InlineData("The class starts at 10:30 every single morning.")]
    [InlineData("The 21st century brought many new inventions here.")]
    [InlineData("The shop opened on June 12 without any warning.")]
    public void Digits_inside_a_word_a_time_or_a_date_are_not_numbers(string text)
    {
        Assert.DoesNotContain(TestData.Analyze(text).Candidates, candidate => candidate.Rule == RuleNames.Number);
    }

    [Theory]
    [InlineData("The anthem was composed by Julian Felipe in Cavite.", RuleNames.Person, "Julian Felipe")]
    [InlineData("The anthem was composed by Julian Felipe in Cavite.", RuleNames.Name, "Cavite")]
    [InlineData("Students read the novel Noli Me Tangere in class.", RuleNames.Title, "Noli Me Tangere")]
    [InlineData("Students recite the poem \"Sa Aking Kabata\" in class.", RuleNames.Title, "Sa Aking Kabata")]
    [InlineData("The students admire Manuel L. Quezon very much today.", RuleNames.Person, "Manuel L. Quezon")]
    [InlineData("The class read about Rizal's life in school.", RuleNames.Name, "Rizal")]
    [InlineData("Under the Treaty of Paris, the war finally ended.", RuleNames.Name, "Treaty of Paris")]
    public void Names_are_blanked_whole(string text, string rule, string answer)
    {
        Assert.Contains(TestData.Analyze(text).Candidates, candidate => candidate.Rule == rule && candidate.Answer == answer);
    }

    [Fact]
    public void A_first_word_is_a_name_only_if_the_text_shows_it()
    {
        const string sentence = "Spain ruled the islands for a long time.";

        Assert.DoesNotContain(TestData.Analyze(sentence).Candidates, candidate => candidate.Answer == "Spain");
        Assert.Contains(
            TestData.Analyze($"{sentence} People later fought against Spain.").Candidates,
            candidate => candidate.SentenceIndex == 0 && candidate.Rule == RuleNames.Name && candidate.Answer == "Spain");
    }

    [Fact]
    public void An_answer_that_shows_elsewhere_in_the_question_is_not_asked()
    {
        var candidates = TestData.Analyze("The people of Cebu love the food of Cebu.").Candidates;

        Assert.DoesNotContain(candidates, candidate => candidate.Answer == "Cebu");
    }

    [Fact]
    public void A_key_term_after_an_article_is_blanked()
    {
        var candidate = Found.One(
            "Roots take in water through the epidermis of a plant.",
            RuleNames.KeyTerm,
            "Roots take in water through the _____ of a plant.",
            "epidermis");

        Assert.Equal(0.45m, candidate.Score);
    }

    [Fact]
    public void A_verb_of_the_patterns_ends_a_key_term()
    {
        var candidates = TestData.Analyze("A byte consists of eight small bits.").Candidates;

        Assert.Contains(candidates, candidate => candidate.Rule == RuleNames.KeyTerm && candidate.Answer == "byte");
        Assert.DoesNotContain(candidates, candidate => candidate.Answer.Contains("consists"));
    }

    [Fact]
    public void An_acronyms_long_form_is_not_taken_for_a_person()
    {
        var candidates = TestData.Analyze("Random Access Memory (RAM) stores data temporarily.").Candidates;

        Assert.DoesNotContain(candidates, candidate => candidate.Kind == AnswerKind.Person);
        Assert.Contains(candidates, candidate => candidate.Rule == RuleNames.Name && candidate.Answer == "Random Access Memory");
    }

    [Fact]
    public void Common_words_are_never_key_terms()
    {
        var candidates = TestData.Analyze("We study the people, the plants and the water of the world.").Candidates;

        Assert.DoesNotContain(candidates, candidate => candidate.Rule == RuleNames.KeyTerm);
    }

    [Theory]
    [InlineData(2, 0.50)]
    [InlineData(3, 0.55)]
    [InlineData(4, 0.60)]
    [InlineData(6, 0.60)]
    public void A_repeated_word_scores_higher_up_to_a_limit(int uses, double score)
    {
        var text = string.Join(' ', Enumerable.Repeat("Livers keep some glucose ready for later.", uses));

        var candidate = TestData.Analyze(text).Candidates.First(candidate => candidate.Answer == "glucose");

        Assert.Equal((decimal)score, candidate.Score);
    }
}
