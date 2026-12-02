using System.Text.Json;
using System.Text.Json.Nodes;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests;

/// <summary>The three paragraphs of docs/prototypes/samples.php, run through the whole generator.</summary>
public class SampleResultsTests
{
    [Theory]
    [InlineData("biology")]
    [InlineData("history")]
    [InlineData("it")]
    public async Task The_questions_are_the_expected_ones(string sample)
    {
        var (request, expected) = Sample(sample);

        var result = await TestData.Generator.GenerateAsync(request);

        Assert.Equal(expected.Questions.Select(question => question.Prompt), result.Questions.Select(question => question.Prompt));

        foreach (var (wanted, made) in expected.Questions.Zip(result.Questions))
        {
            Assert.Equal(wanted.Format, made.Format);
            Assert.Equal(wanted.Answer, made.Answer);
            Assert.Equal(Sorted(wanted.Options), Sorted(made.Options));
            Assert.Equal(wanted.AcceptedAnswers, made.AcceptedAnswers);
        }
    }

    [Theory]
    [InlineData("biology")]
    [InlineData("history")]
    [InlineData("it")]
    public async Task Everything_else_but_the_stats_is_as_expected_too(string sample)
    {
        var (request, expected) = Sample(sample);

        var result = await TestData.Generator.GenerateAsync(request);

        var wanted = Comparable(expected);
        var made = Comparable(result);
        Assert.True(JsonNode.DeepEquals(wanted, made), $"Expected {wanted.ToJsonString()}\nbut got {made.ToJsonString()}");
    }

    // Wrong options are a set, and the stats are about the run.
    private static JsonNode Comparable(GenerationResult result)
    {
        var json = JsonSerializer.SerializeToNode(
            result with { Questions = [.. result.Questions.Select(question => question with { Options = Sorted(question.Options) })] },
            GenerationJson.Options)!;
        json.AsObject().Remove("stats");
        return json;
    }

    private static string[] Sorted(IEnumerable<string> options) => [.. options.Order(StringComparer.Ordinal)];

    private static (GenerationRequest Request, GenerationResult Result) Sample(string name)
    {
        var json = JsonNode.Parse(TestData.Docs("sample-output.json"))![name]!;

        return (
            json["request"].Deserialize<GenerationRequest>(GenerationJson.Options)!,
            json["result"].Deserialize<GenerationResult>(GenerationJson.Options)!);
    }
}
