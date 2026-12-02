using System.Text.Json;
using System.Text.Json.Nodes;
using SmartMock.Generation.Detection;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Detection;

/// <summary>Every question expected from the samples must be among the candidates, before selection.</summary>
public class SampleCandidatesTests
{
    [Theory]
    [InlineData("biology")]
    [InlineData("history")]
    [InlineData("it")]
    public void Each_expected_question_is_found(string sample)
    {
        var (request, result) = Sample(sample);
        var analysis = TestData.Analyze(request.Text);
        var candidates = TestData.Completer.Complete(analysis);

        foreach (var expected in result.Questions.Where(question => question.Rule != RuleNames.TrueFalse))
        {
            var found = candidates.SingleOrDefault(candidate =>
                candidate.SentenceIndex == expected.Source.SentenceIndex
                && candidate.Rule == expected.Rule
                && candidate.Prompt == expected.Prompt
                && candidate.Answer == expected.Answer);

            Assert.True(found is not null, $"Missing: [{expected.Rule}] {expected.Prompt} ({expected.Answer})");
            Assert.Equal(expected.Items, found.Items);

            Assert.Equal(expected.Score, found.Score);
            Assert.Equal(expected.AcceptedAnswers, found.AcceptedAnswers);
            Assert.Equal(expected.Options.Order(StringComparer.Ordinal), found.Options.Order(StringComparer.Ordinal));
            Assert.Equal(expected.CanBeMultipleChoice, found.CanBeMultipleChoice);

            var sentence = analysis.Sentences[expected.Source.SentenceIndex];
            Assert.Equal(expected.Source.Sentence, sentence.Original);
            Assert.Equal(expected.Source.Rewritten, sentence.Rewritten);
            Assert.Equal(expected.Notes, sentence.Notes);
        }
    }

    [Fact]
    public void The_true_or_false_sample_has_the_year_blank_it_replaces()
    {
        var candidates = TestData.Complete(Sample("history").Request.Text);

        var blank = Assert.Single(candidates, candidate => candidate.SentenceIndex == 2 && candidate.Rule == RuleNames.Year);
        Assert.Equal("The Treaty of Paris ended the Spanish-American War in _____.", blank.Prompt);
        Assert.Equal("1898", blank.Answer);
        Assert.Equal(0.7m, blank.Score);

        // The false statement puts one of these in the blank.
        Assert.Equal(["1899", "1887", "1892"], blank.Options);
    }

    [Fact]
    public void A_negative_sentence_scores_too_low_to_be_used()
    {
        var completed = TestData.Complete(Sample("biology").Request.Text);

        var candidates = completed.Where(candidate => candidate.SentenceIndex == 6).ToList();
        Assert.NotEmpty(candidates);
        Assert.All(candidates, candidate => Assert.True(candidate.Score < TestData.Rules.Scoring.MinScore));
    }

    [Fact]
    public void A_sentence_that_cannot_stand_alone_is_skipped()
    {
        var analysis = TestData.Analyze(Sample("it").Request.Text);

        Assert.Equal(SkipReason.PointsBack, analysis.Sentences[6].SkipReason);
        Assert.DoesNotContain(analysis.Candidates, candidate => candidate.SentenceIndex == 6);
    }

    private static (GenerationRequest Request, GenerationResult Result) Sample(string name)
    {
        var json = JsonNode.Parse(TestData.Docs("sample-output.json"))![name]!;

        return (
            json["request"].Deserialize<GenerationRequest>(GenerationJson.Options)!,
            json["result"].Deserialize<GenerationResult>(GenerationJson.Options)!);
    }
}
