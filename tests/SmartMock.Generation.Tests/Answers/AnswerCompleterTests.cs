using SmartMock.Generation.Answers;
using SmartMock.Generation.Detection;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Answers;

public class AnswerCompleterTests
{
    private static readonly AcceptedAnswerBuilder Builder =
        new(TestData.Rules.Languages.En, new WordForms(TestData.Rules.Languages.En));

    private static readonly AcronymPair[] Sql = [new("SQL", "Structured Query Language")];

    [Theory]
    [InlineData(AnswerKind.Term, "the nucleus", "the nucleus|nucleus")]
    [InlineData(AnswerKind.Term, "chloroplasts", "chloroplasts|chloroplast")]
    [InlineData(AnswerKind.Term, "chloroplast", "chloroplast|chloroplasts")]
    [InlineData(AnswerKind.Term, "green pigment", "green pigment|green pigments")]
    [InlineData(AnswerKind.Term, "Enzyme", "Enzyme|Enzymes")] // capitalised only for opening the sentence
    [InlineData(AnswerKind.Term, "photosynthesis", "photosynthesis")]
    [InlineData(AnswerKind.Term, "mitochondria", "mitochondria")]
    [InlineData(AnswerKind.Term, "evaporation", "evaporation")]
    [InlineData(AnswerKind.Term, "nucleus", "nucleus")]
    [InlineData(AnswerKind.Term, "glass", "glass")]
    [InlineData(AnswerKind.Term, "primary key", "primary key")]
    [InlineData(AnswerKind.Name, "Katipunan", "Katipunan")]
    [InlineData(AnswerKind.Person, "José Rizal", "José Rizal|Jose Rizal")]
    [InlineData(AnswerKind.AcronymMeaning, "Structured Query Language", "Structured Query Language|SQL")]
    [InlineData(AnswerKind.Name, "SQL", "SQL|Structured Query Language")]
    [InlineData(AnswerKind.Date, "June 12, 1898", "June 12, 1898|12 June 1898|June 12 1898")]
    [InlineData(AnswerKind.Date, "June 1898", "June 1898")]
    [InlineData(AnswerKind.Number, "20 million", "20 million|20,000,000")]
    [InlineData(AnswerKind.Number, "1.5 billion", "1.5 billion|1,500,000,000")]
    [InlineData(AnswerKind.Number, "20 thousand", "20 thousand")]
    [InlineData(AnswerKind.Year, "1898", "1898")]
    public void An_answer_is_saved_with_its_other_spellings(AnswerKind kind, string answer, string expected)
    {
        Assert.Equal(expected.Split('|'), Builder.Build(Candidate(kind, answer), Sql));
    }

    [Fact]
    public void An_enumeration_accepts_its_items()
    {
        var candidate = Candidate(AnswerKind.List, "cell wall; nucleus") with { Items = ["cell wall", "nucleus"] };

        Assert.Equal(["cell wall", "nucleus"], Builder.Build(candidate, []));
    }

    [Fact]
    public void Without_three_wrong_options_a_question_scores_less()
    {
        var who = Assert.Single(
            TestData.Complete("Emilio Aguinaldo became the first President of the Philippines."),
            candidate => candidate.Rule == RuleNames.Who);

        Assert.Empty(who.Options);
        Assert.False(who.CanBeMultipleChoice);
        Assert.Equal(0.77m, who.Score); // 0.85 × 0.9
    }

    [Fact]
    public void An_enumeration_loses_nothing_for_having_none()
    {
        var enumeration = Assert.Single(
            TestData.Complete("The parts of a flower are the petal, the stem, and the leaf."),
            candidate => candidate.Rule == RuleNames.Enumeration);

        Assert.Empty(enumeration.Options);
        Assert.Equal(0.8m, enumeration.Score);
    }

    private static Candidate Candidate(AnswerKind kind, string answer) => new()
    {
        SentenceIndex = 0,
        Rule = RuleNames.Definition,
        Kind = kind,
        Prompt = "What is it?",
        Answer = answer,
        Score = 1,
    };
}
