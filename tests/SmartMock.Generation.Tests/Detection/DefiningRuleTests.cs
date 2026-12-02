using SmartMock.Generation.Detection;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Detection;

public class DefiningRuleTests
{
    [Theory]
    [InlineData("A database is an organized collection of data.", "What term refers to an organized collection of data?", "database")]
    [InlineData("The mitochondria is the engine of every living cell.", "What term refers to the engine of every living cell?", "mitochondria")]
    [InlineData("The Katipunan was a secret society in Manila.", "What was a secret society in Manila?", "Katipunan")]
    [InlineData("Osmosis is a slow movement of water.", "What is a slow movement of water?", "Osmosis")]
    public void A_definition_asks_for_the_term(string text, string prompt, string answer)
    {
        Found.One(text, RuleNames.Definition, prompt, answer);
    }

    [Fact]
    public void A_bracket_after_the_term_is_left_out_of_the_answer()
    {
        Found.One(
            "The central processing unit (CPU) is the part that runs instructions.",
            RuleNames.Definition,
            "What term refers to the part that runs instructions?",
            "central processing unit");
    }

    [Theory]
    [InlineData("HTTP refers to the protocol used to move pages.","What term refers to the protocol used to move pages?", "HTTP")]
    [InlineData("Osmosis means the slow movement of water.", "What term means the slow movement of water?", "Osmosis")]
    [InlineData("A herbivore is defined as an animal that eats plants.", "What term is defined as an animal that eats plants?", "herbivore")]
    [InlineData("Biome is a term for a large natural region.", "What term is a term for a large natural region?", "Biome")]
    public void A_definition_with_a_verb_asks_for_the_term(string text, string prompt, string answer)
    {
        Found.One(text, RuleNames.Definition, prompt, answer);
    }

    [Theory]
    [InlineData("There is a long river in the north.")]
    [InlineData("One example is a cat inside the house.")]
    [InlineData("Plants which grow fast are a problem here.")]
    [InlineData("The very old stone bridge near our town is a landmark.")]
    [InlineData("The tools are a hammer, a saw, and a nail.")]
    [InlineData("A virus is a particle that makes each virus copy.")]
    public void Not_every_is_sentence_defines_a_term(string text)
    {
        Assert.DoesNotContain(TestData.Analyze(text).Candidates, candidate => candidate.Rule == RuleNames.Definition);
    }

    [Fact]
    public void A_sentence_about_a_person_is_asked_with_who_not_as_a_definition()
    {
        var candidates = TestData.Analyze("Jose Rizal was a Filipino doctor and writer.").Candidates;

        Assert.DoesNotContain(candidates, candidate => candidate.Rule == RuleNames.Definition);
        Assert.Contains(candidates, candidate => candidate.Prompt == "Who was a Filipino doctor and writer?");
    }

    [Theory]
    [InlineData("The green pigment that absorbs light is called chlorophyll.", "What is the green pigment that absorbs light called?", "chlorophyll")]
    [InlineData("A young frog is known as a tadpole.", "What is a young frog known as?", "tadpole")]
    [InlineData("Water vapor turning to liquid is also called condensation.", "What is Water vapor turning to liquid called?", "condensation")]
    [InlineData("These are rare, but such animals are termed hybrids.", null, null)]
    public void Called_asks_what_it_is_called(string text, string? prompt, string? answer)
    {
        if (prompt is null)
        {
            Assert.DoesNotContain(TestData.Analyze(text).Candidates, candidate => candidate.Rule == RuleNames.Called);
            return;
        }

        Found.One(text, RuleNames.Called, prompt, answer!);
    }

    [Theory]
    [InlineData("The country was named after King Philip of Spain.")]
    [InlineData("The doctor was called to the town at night.")]
    [InlineData("The first stage is called the very long and slow resting phase.")]
    public void Called_needs_a_short_name_for_the_thing(string text)
    {
        Assert.DoesNotContain(TestData.Analyze(text).Candidates, candidate => candidate.Rule == RuleNames.Called);
    }

    [Fact]
    public void Also_known_as_asks_what_goes_by_the_other_name()
    {
        Found.One(
            "The mitochondria, also known as the powerhouse of the cell, produce energy.",
            RuleNames.AlsoKnownAs,
            "What is also known as the powerhouse of the cell?",
            "mitochondria");
    }

    [Fact]
    public void A_sentence_defines_in_one_way_only()
    {
        var candidates = TestData.Analyze("A tadpole, also called a polliwog, is a young frog.").Candidates;

        Assert.Contains(candidates, candidate => candidate.Rule == RuleNames.AlsoKnownAs);
        Assert.DoesNotContain(candidates, candidate => candidate.Rule is RuleNames.Definition or RuleNames.Called);
    }

    [Theory]
    [InlineData("Students use Structured Query Language (SQL) for data.", "What does SQL stand for?", "Structured Query Language")]
    [InlineData("He joined the Technical Education and Skills Development Authority (TESDA).", null, null)]
    [InlineData("Rizal joined the Technical Education and Skills Development Authority (TESDA).", "What does TESDA stand for?", "Technical Education and Skills Development Authority")]
    public void An_acronym_asks_what_it_stands_for(string text, string? prompt, string? answer)
    {
        if (prompt is null)
        {
            // "He" has no person to stand for, so the whole sentence is skipped.
            Assert.Empty(TestData.Analyze(text).Candidates);
            return;
        }

        Found.One(text, RuleNames.Acronym, prompt, answer!);
    }

    [Fact]
    public void Initials_that_do_not_match_are_not_an_acronym()
    {
        Assert.Empty(TestData.Analyze("The red planet (ABC) is very far away.").Profile.Acronyms);
    }

    [Fact]
    public void Defined_and_listed_terms_are_the_strong_ones()
    {
        var pool = TestData.Analyze(
            "A database is an organized collection of data. The main parts are the table, the row, and the key.").Pool;

        Assert.Equal(["database", "table", "row", "key"], pool.Strong(AnswerKind.Term));
        Assert.Contains("organized collection", pool.All(AnswerKind.Term));
    }
}
