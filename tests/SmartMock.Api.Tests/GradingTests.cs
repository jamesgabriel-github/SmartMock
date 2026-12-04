using SmartMock.Api.Data;
using SmartMock.Api.TestTaking;
using SmartMock.Generation.Rules;

namespace SmartMock.Api.Tests;

/// <summary>Grading (docs/06 section 4.2). No database.</summary>
public class GradingTests
{
    private static readonly SpellingSwaps Swaps = new(BasicModeRules.Load());

    private static AttemptAnswer Identification(string answer, params string[] alternates) => new()
    {
        RunAs = RunAs.Identification,
        Answer = answer,
        AcceptedAnswers = [.. alternates],
    };

    private static AttemptAnswer Graded(AttemptAnswer answer)
    {
        Grader.Grade(answer, Swaps);
        return answer;
    }

    [Theory]
    [InlineData("Emilio Aguinaldo", "emilio AGUINALDO")]
    [InlineData("Emilio Aguinaldo", "  Emilio   Aguinaldo ")]
    [InlineData("José Rizal", "jose rizal")]
    [InlineData("Jose Rizal", "José Rizal")]
    [InlineData("Parañaque", "paranaque")]
    [InlineData("Manila", "Manila.")]
    [InlineData("Manila.", "manila")]
    [InlineData("Manila", "Manila .")]
    [InlineData("Newton's law", "Newton’s law")]
    [InlineData("Newton’s law", "newton's law")]
    [InlineData("the \"Katipunan\"", "the “Katipunan”")]
    [InlineData("C++", "c++")]
    [InlineData("20,000,000", "20,000,000.")]
    public void These_are_the_same_answer(string saved, string typed) =>
        Assert.Equal(MatchedBy.Exact, Grader.Match(typed, saved, []));

    [Theory]
    [InlineData("C++", "C")]
    [InlineData("-5", "5")]
    [InlineData("U.S.A.", "USA")]
    [InlineData("3.14", "314")]
    [InlineData("20,000,000", "20000000")]
    [InlineData("Manila", "Manila..")]
    [InlineData("Manila", "Manila!")]
    [InlineData("mother-in-law", "motherinlaw")]
    [InlineData("mother-in-law", "mother in law")]
    public void Punctuation_counts(string saved, string typed) => Assert.Null(Grader.Match(typed, saved, []));

    [Theory]
    [InlineData("photosynthesis", "photosynthsis")]
    [InlineData("photosynthesis", "photosynthesiss")]
    [InlineData("photosynthesis", "photosyntheses")]
    [InlineData("photosynthesis", "photo synthesis")]
    [InlineData("Emilio Aguinaldo", "EmilioAguinaldo")]
    [InlineData("planet", "planot")]
    [InlineData("planet", "plane")]
    [InlineData("September 12, 1898", "Septembr 12, 1898")]
    public void One_wrong_letter_is_forgiven_from_6_letters(string saved, string typed) =>
        Assert.Equal(MatchedBy.Typo, Grader.Match(typed, saved, []));

    [Theory]
    // Two mistakes.
    [InlineData("photosynthesis", "fotosinthesis")]
    [InlineData("photosynthesis", "photosynthseis")]
    // Fewer than 6 letters.
    [InlineData("cells", "cell")]
    [InlineData("Luzon", "Luson")]
    [InlineData("abc de", "abc df")]
    [InlineData("AB-123456", "AC-123456")]
    // A digit or a symbol is never a typo.
    [InlineData("September 12, 1898", "September 12, 1899")]
    [InlineData("September 12, 1898", "September 12, 189")]
    [InlineData("September 12, 1898", "September 12, 18988")]
    [InlineData("September 12, 1898", "September 12 1898")]
    [InlineData("September 12, 1898", "September l2, 1898")]
    [InlineData("Objective-C", "Objective+C")]
    [InlineData("mother-in-law", "mother-in-law?")]
    public void Anything_more_is_wrong(string saved, string typed) => Assert.Null(Grader.Match(typed, saved, []));

    [Fact]
    public void Accepted_alternates_count_and_so_does_a_typo_in_one()
    {
        string[] alternates = ["Sequel language", "SQL"];

        Assert.Equal(MatchedBy.Alternate, Grader.Match("sql", "Structured Query Language", alternates));
        Assert.Equal(MatchedBy.Typo, Grader.Match("sequel languge", "Structured Query Language", alternates));
        Assert.Null(Grader.Match("sqk", "Structured Query Language", alternates));
    }

    [Fact]
    public void An_exact_alternate_beats_a_typo_of_the_answer() =>
        Assert.Equal(MatchedBy.Alternate, Grader.Match("planets", "planet", ["planets"]));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void No_answer_scores_0(string? typed)
    {
        var answer = Identification("Manila");
        answer.ResponseText = typed;

        Grader.Grade(answer, Swaps);

        Assert.Equal(0, answer.Score);
        Assert.Null(answer.MatchedBy);
    }

    [Theory]
    [InlineData((short)1, 1)]
    [InlineData((short)0, 0)]
    [InlineData((short)4, 0)]
    [InlineData((short)-1, 0)]
    [InlineData(null, 0)]
    public void Multiple_choice_is_the_chosen_option(short? choice, int score)
    {
        var answer = Graded(new AttemptAnswer
        {
            RunAs = RunAs.MultipleChoice,
            Answer = "Emilio Aguinaldo",
            Choices = ["José Rizal", "Emilio Aguinaldo", "Andres Bonifacio", "Apolinario Mabini"],
            ResponseChoice = choice,
        });

        Assert.Equal(score, answer.Score);
        Assert.Null(answer.MatchedBy);
    }

    [Theory]
    [InlineData("True", 1)]
    [InlineData("False", 0)]
    [InlineData(null, 0)]
    public void True_or_false_is_the_picked_word(string? picked, int score) =>
        Assert.Equal(score, Graded(new AttemptAnswer { RunAs = RunAs.TrueFalse, Answer = "True", ResponseText = picked }).Score);

    [Theory]
    [InlineData(new[] { "judicial", "Executive", "LEGISLATIVE" }, 3, 1.0)]
    [InlineData(new[] { "Judicial", "", "Executve" }, 2, 0.67)]
    [InlineData(new[] { "Executive", "Executive", "Executive" }, 1, 0.33)]
    [InlineData(new[] { "Army", "Navy", "Police" }, 0, 0.0)]
    [InlineData(new string[0], 0, 0.0)]
    public void Enumeration_counts_each_item_once_in_any_order(string[] given, int hit, double score)
    {
        var answer = Graded(new AttemptAnswer
        {
            RunAs = RunAs.Enumeration,
            Items = ["Executive", "Legislative", "Judicial"],
            ResponseItems = [.. given],
        });

        Assert.Equal(hit, answer.Hit);
        Assert.Equal(3, answer.Total);
        Assert.Equal((decimal)score, answer.Score);
    }

    [Fact]
    public void A_response_that_fits_two_items_leaves_room_for_the_other()
    {
        // "mantles" is one item exactly and the other with a typo; "mantless" only fits the first.
        var answer = Graded(new AttemptAnswer
        {
            RunAs = RunAs.Enumeration,
            Items = ["Mantles", "Mantle"],
            ResponseItems = ["mantles", "mantless"],
        });

        Assert.Equal(2, answer.Hit);
    }

    [Theory]
    // The example from docs/02, and others where the swaps make both spellings the same.
    [InlineData("normalisasyon", "normalization")]
    [InlineData("normalization", "Normalisasyon.")]
    [InlineData("Luzon", "Luson")]
    [InlineData("Thomas", "Tomas")]
    [InlineData("pamilya", "pamilia")]
    public void Spellings_that_swap_to_the_same_word_are_exact(string saved, string typed) =>
        Assert.Equal(MatchedBy.Exact, Grader.Match(typed, saved, [], Swaps));

    [Theory]
    // One letter apart only after the swaps.
    [InlineData("potosintesis", "photosynthesis")]
    [InlineData("photosynthesis", "potosintesis")]
    [InlineData("computer", "kompyuter")]
    [InlineData("kompyuter", "computer")]
    // One letter apart as typed, but two after the swaps.
    [InlineData("elephant", "elepjant")]
    [InlineData("bathala", "batahala")]
    public void A_typo_counts_before_or_after_the_swaps(string saved, string typed) =>
        Assert.Equal(MatchedBy.Typo, Grader.Match(typed, saved, [], Swaps));

    [Theory]
    [InlineData("chlorophyll", "kloropil")]
    // "photon" has 6 letters, but swapped it's "foton", with 5.
    [InlineData("photon", "voton")]
    // Punctuation and digits still count.
    [InlineData("Setyembre 12, 1898", "Setyembre 12, 1899")]
    [InlineData("-5", "5")]
    public void The_swaps_do_not_forgive_everything(string saved, string typed) =>
        Assert.Null(Grader.Match(typed, saved, [], Swaps));

    [Fact]
    public void A_swapped_spelling_of_an_accepted_answer_is_an_alternate()
    {
        string[] alternates = ["database normalisasyon"];

        Assert.Equal(MatchedBy.Alternate, Grader.Match("database normalization", "normal form", alternates, Swaps));
        Assert.Equal(MatchedBy.Typo, Grader.Match("database normalizationn", "normal form", alternates, Swaps));
    }

    [Fact]
    public void The_answer_itself_comes_before_an_accepted_one() =>
        Assert.Equal(MatchedBy.Exact, Grader.Match("normalization", "normalisasyon", ["normalization"], Swaps));

    [Theory]
    [InlineData("fil", 1)]
    [InlineData("en", 0)]
    // Written by hand.
    [InlineData(null, 0)]
    public void Only_a_Filipino_question_is_swapped(string? language, int score)
    {
        var answer = Identification("normalisasyon");
        answer.Language = language;
        answer.ResponseText = "normalization";

        Assert.Equal(score, Graded(answer).Score);
    }

    [Theory]
    [InlineData("fil", 2)]
    [InlineData("en", 0)]
    [InlineData(null, 0)]
    public void The_items_of_a_Filipino_list_are_swapped_too(string? language, int hit)
    {
        var answer = Graded(new AttemptAnswer
        {
            RunAs = RunAs.Enumeration,
            Language = language,
            Items = ["kompyuter", "Luzon"],
            ResponseItems = ["Luson", "computer"],
        });

        Assert.Equal(hit, answer.Hit);
    }

    [Theory]
    [InlineData(new[] { 1.0, 0.67, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 0.0 }, 8.67, 87)]
    [InlineData(new[] { 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0 }, 1.0, 13)]
    [InlineData(new[] { 0.67, 0.0 }, 0.67, 34)]
    [InlineData(new[] { 1.0, 1.0, 0.0 }, 2.0, 67)]
    public void The_percent_is_rounded_with_halves_up(double[] scores, double score, int percent)
    {
        var answers = scores.Select(s => new AttemptAnswer { Score = (decimal)s }).ToList();

        Assert.Equal(((decimal)score, percent), Grader.Totals(answers));
    }
}
