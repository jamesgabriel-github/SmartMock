using SmartMock.Generation.Detection;
using SmartMock.Generation.Selection;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Selection;

public class QuestionRankerTests
{
    private static readonly QuestionRanker Ranker = new(TestData.Rules.Scoring);

    [Fact]
    public void A_candidate_under_the_minimum_score_is_never_picked()
    {
        var ranking = Rank(2, Candidate(0, 0.4m, "kept"), Candidate(1, 0.39m, "dropped"));

        Assert.Equal(["kept"], Answers(ranking));
        Assert.Equal([(1, SkipReason.LowScore)], Skipped(ranking));
    }

    [Fact]
    public void Each_sentence_gives_only_its_best_question()
    {
        var ranking = Rank(1, Candidate(0, 0.6m, "weaker"), Candidate(0, 0.9m, "stronger"));

        Assert.Equal(["stronger"], Answers(ranking));
        Assert.Empty(ranking.Skipped);
    }

    [Fact]
    public void The_best_ones_are_picked_and_put_in_the_order_of_the_text()
    {
        var ranking = Rank(3, 2, Candidate(0, 0.5m, "first"), Candidate(1, 0.9m, "second"), Candidate(2, 1.0m, "third"));

        Assert.Equal(["second", "third"], Answers(ranking));
        Assert.Equal([(0, SkipReason.OverLimit)], Skipped(ranking));
    }

    [Fact]
    public void With_equal_scores_the_earlier_sentence_and_then_the_earlier_rule_win()
    {
        var ranking = Rank(2, 1, Candidate(0, 0.7m, "found first"), Candidate(0, 0.7m, "found second"), Candidate(1, 0.7m, "later"));

        Assert.Equal(["found first"], Answers(ranking));
    }

    [Fact]
    public void An_answer_is_asked_only_once()
    {
        var ranking = Rank(2, Candidate(0, 0.9m, "Katipunan"), Candidate(1, 0.8m, "katipunan"));

        Assert.Equal(["Katipunan"], Answers(ranking));
        Assert.Equal([(1, SkipReason.DuplicateAnswer)], Skipped(ranking));
    }

    [Fact]
    public void A_sentence_whose_best_answer_is_taken_gives_its_next_best()
    {
        var ranking = Rank(2, Candidate(0, 0.9m, "nucleus"), Candidate(1, 0.8m, "nucleus"), Candidate(1, 0.5m, "membrane"));

        Assert.Equal(["nucleus", "membrane"], Answers(ranking));
        Assert.Empty(ranking.Skipped);
    }

    [Theory]
    [InlineData("cells", "cell")] // singular and plural
    [InlineData("SQL", "Structured Query Language")] // an acronym pair
    [InlineData("Rizal", "Rízal")] // accents
    [InlineData("20 million", "20,000,000")] // digits
    public void An_answer_written_another_way_is_the_same_answer(string first, string other)
    {
        var ranking = Rank(2, Candidate(0, 0.9m, first, first, other), Candidate(1, 0.8m, other));

        Assert.Equal([first], Answers(ranking));
        Assert.Equal([(1, SkipReason.DuplicateAnswer)], Skipped(ranking));
    }

    [Fact]
    public void A_list_is_the_same_only_as_a_list_of_the_same_items()
    {
        var ranking = Rank(
            4,
            List(0, 0.8m, "wall", "nucleus"),
            List(1, 0.8m, "Nucleus", "wall"),
            Candidate(2, 0.5m, "nucleus"),
            List(3, 0.8m, "wall", "membrane"));

        Assert.Equal(["wall; nucleus", "nucleus", "wall; membrane"], Answers(ranking));
        Assert.Equal([(1, SkipReason.DuplicateAnswer)], Skipped(ranking));
    }

    [Fact]
    public void Every_sentence_without_a_question_is_listed_with_its_reason()
    {
        AnalyzedSentence[] sentences =
        [
            Sentence(0), Sentence(1, SkipReason.PointsBack), Sentence(2), Sentence(3), Sentence(4), Sentence(5), Sentence(6),
        ];

        var ranking = Ranker.Rank(
            sentences,
            [
                Candidate(0, 0.9m, "picked"),
                // 2 has no candidate at all.
                Candidate(3, 0.3m, "weak"),
                Candidate(4, 0.8m, "picked"),
                Candidate(5, 0.7m, "also picked"),
                Candidate(6, 0.5m, "left over"),
            ],
            2);

        Assert.Equal(
            [
                (1, SkipReason.PointsBack),
                (2, SkipReason.NoFact),
                (3, SkipReason.LowScore),
                (4, SkipReason.DuplicateAnswer),
                (6, SkipReason.OverLimit),
            ],
            Skipped(ranking));
        Assert.Equal("Sentence 6.", ranking.Skipped[^1].Sentence);
    }

    private static Ranking Rank(int count, params Candidate[] candidates) =>
        Rank(candidates.Max(candidate => candidate.SentenceIndex) + 1, count, candidates);

    private static Ranking Rank(int sentences, int count, params Candidate[] candidates) =>
        Ranker.Rank([.. Enumerable.Range(0, sentences).Select(index => Sentence(index))], candidates, count);

    private static AnalyzedSentence Sentence(int index, SkipReason? skip = null) =>
        new(index, $"Sentence {index}.", null, [], skip);

    private static Candidate Candidate(int sentence, decimal score, string answer, params string[] accepted) => new()
    {
        SentenceIndex = sentence,
        Rule = RuleNames.KeyTerm,
        Kind = AnswerKind.Term,
        Prompt = "_____.",
        Answer = answer,
        AcceptedAnswers = accepted.Length > 0 ? accepted : [answer],
        Score = score,
    };

    private static Candidate List(int sentence, decimal score, params string[] items) =>
        Candidate(sentence, score, string.Join("; ", items), items) with { Kind = AnswerKind.List, Items = items };

    private static IEnumerable<string> Answers(Ranking ranking) => ranking.Picked.Select(candidate => candidate.Answer);

    private static IEnumerable<(int, SkipReason)> Skipped(Ranking ranking) =>
        ranking.Skipped.Select(skipped => (skipped.SentenceIndex, skipped.Reason));
}
