using SmartMock.Generation.Detection;
using SmartMock.Generation.Selection;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Selection;

public class TrueFalseMakerTests
{
    private static readonly TrueFalseMaker Maker = new(TestData.Rules);

    [Fact]
    public void Every_third_question_becomes_true_or_false_starting_with_false()
    {
        var questions = Apply([.. Enumerable.Range(0, 10).Select(_ => Blank("It ended in _____.", "1898", "1899"))]);

        Assert.Equal(10, questions.Count);
        Assert.Equal(
            [(2, "False"), (5, "True"), (8, "False")],
            questions.Select((question, index) => (index, question))
                .Where(pair => pair.question.Format == QuestionFormat.TrueFalse)
                .Select(pair => (pair.index, pair.question.Answer)));
    }

    [Fact]
    public void A_false_statement_has_a_wrong_option_in_the_blank()
    {
        var question = Third(Blank("It ended in _____.", "1898", "1899", "1887", "1892"), notes: "dropped 'Also,'");

        Assert.Equal(QuestionFormat.TrueFalse, question.Format);
        Assert.Equal("trueFalse", question.Rule);
        Assert.Equal("It ended in 1899.", question.Prompt);
        Assert.Equal("False", question.Answer);
        Assert.Equal(["False"], question.AcceptedAnswers);
        Assert.Empty(question.Options);
        Assert.False(question.CanBeMultipleChoice);
        Assert.Equal(0.63m, question.Score);
        Assert.Equal(["dropped 'Also,'", "made from the year question; '1898' swapped for '1899'"], question.Notes);
        Assert.Equal("The sentence.", question.Source.Sentence);
    }

    [Fact]
    public void A_true_statement_gets_the_sentences_own_words_back()
    {
        var candidate = Blank("_____ is stored in food.", "energy", "water") with
        {
            Rule = RuleNames.KeyTerm,
            Blank = new Blanked(0, "Energy"),
        };

        var question = Apply([Other(), Other(), candidate, Other(), Other(), candidate])[5];
        Assert.Equal("True", question.Answer);
        Assert.Equal("Energy is stored in food.", question.Prompt);
        Assert.Equal(["True"], question.AcceptedAnswers);
        Assert.Equal("made from the key term question; 'energy' put back", Assert.Single(question.Notes));
    }

    [Fact]
    public void A_question_that_cannot_change_stays_and_the_next_one_still_starts_with_false()
    {
        var blank = Blank("It ended in _____.", "1898", "1899");
        var identificationOnly = blank with { Options = [] };

        var questions = Apply([Other(), Other(), Other(), Other(), Other(), identificationOnly, Other(), Other(), blank]);

        Assert.Equal(QuestionFormat.Objective, questions[2].Format); // not a fill-in-the-blank
        Assert.Equal(QuestionFormat.Objective, questions[5].Format); // no wrong options
        Assert.Equal("False", questions[8].Answer);
    }

    [Theory]
    [InlineData("_____ gives plants food.", "Chlorophyll", "water", "Water gives plants food.")]
    [InlineData("\"_____\" gives plants food.", "Chlorophyll", "water", "\"Water\" gives plants food.")]
    [InlineData("_____ shows how sour it is.", "Density", "pH", "pH shows how sour it is.")]
    [InlineData("Plants need _____ to grow.", "water", "light", "Plants need light to grow.")]
    public void A_word_that_opens_the_statement_gets_a_capital(string prompt, string written, string option, string expected)
    {
        Assert.Equal(expected, Third(Blank(prompt, written, option)).Prompt);
    }

    [Theory]
    [InlineData("It is a _____ of data.", "It is a record of data.")]
    [InlineData("It is an _____ of data.", "It is an index of data.")]
    [InlineData("An _____ holds data.", "An index holds data.")]
    [InlineData("Eat foods with vitamin A _____ daily.", "Eat foods with vitamin A index daily.")]
    [InlineData("It is the _____ of data.", "It is the index of data.")]
    public void A_false_statement_keeps_a_and_an_correct(string prompt, string expected)
    {
        Assert.Equal(expected, Third(Blank(prompt, "table", "index", "record", "field")).Prompt);
    }

    [Fact]
    public void With_no_option_that_fits_the_article_the_blank_stays()
    {
        var candidate = Blank("It is a _____ of data.", "table", "index", "entry", "outline");

        var question = Third(candidate);

        Assert.Equal(QuestionFormat.Objective, question.Format);
        Assert.Equal(candidate.Prompt, question.Prompt);
    }

    private static GeneratedQuestion Third(Candidate candidate, params string[] notes) =>
        Apply([Other(), Other(), candidate], notes)[2];

    private static IReadOnlyList<GeneratedQuestion> Apply(IReadOnlyList<Candidate> picked, params string[] notes) =>
        Maker.Apply([.. picked.Select(candidate => (candidate, Question(candidate, notes)))]);

    private static Candidate Blank(string prompt, string answer, params string[] options) => new()
    {
        SentenceIndex = 0,
        Rule = RuleNames.Year,
        Kind = AnswerKind.Year,
        Prompt = prompt,
        Answer = answer,
        AcceptedAnswers = [answer],
        Options = options,
        Score = 0.7m,
        Blank = new Blanked(prompt.IndexOf("_____", StringComparison.Ordinal), answer),
    };

    // A real question, with no blank.
    private static Candidate Other() => Blank("_____", "x", "y") with { Prompt = "Who did it?", Blank = null };

    private static GeneratedQuestion Question(Candidate candidate, string[] notes) => new()
    {
        Format = QuestionFormat.Objective,
        Language = "en",
        Prompt = candidate.Prompt,
        Answer = candidate.Answer,
        AcceptedAnswers = candidate.AcceptedAnswers,
        Options = candidate.Options,
        CanBeMultipleChoice = candidate.CanBeMultipleChoice,
        Source = new QuestionSource { SentenceIndex = 0, Sentence = "The sentence." },
        Rule = candidate.Rule,
        Score = candidate.Score,
        Notes = notes,
    };
}
