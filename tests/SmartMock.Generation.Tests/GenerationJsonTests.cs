using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests;

public class GenerationJsonTests
{
    // Refuses any property the types don't have.
    private static readonly JsonSerializerOptions Strict = new(GenerationJson.Options)
    {
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
    };

    [Theory]
    [InlineData("biology")]
    [InlineData("history")]
    [InlineData("it")]
    public void The_sample_requests_and_results_fit_the_types_and_come_back_the_same(string sample)
    {
        var expected = JsonNode.Parse(TestData.Docs("sample-output.json"))![sample]!;

        var request = expected["request"].Deserialize<GenerationRequest>(Strict)!;
        var result = expected["result"].Deserialize<GenerationResult>(Strict)!;

        AssertSameJson(expected["request"]!, JsonSerializer.SerializeToNode(request, GenerationJson.Options)!);
        AssertSameJson(expected["result"]!, JsonSerializer.SerializeToNode(result, GenerationJson.Options)!);
    }

    [Fact]
    public void Enums_are_written_as_the_schemas_camel_case_values()
    {
        var schema = JsonNode.Parse(TestData.Docs("generation.schema.json"))!["$defs"]!;
        var reasons = schema["GenerationResult"]!["properties"]!["skipped"]!["items"]!["properties"]!["reason"]!["enum"]!;
        var formats = schema["GeneratedQuestion"]!["properties"]!["format"]!["enum"]!;

        Assert.Equal(Strings(reasons), Written<SkipReason>());
        Assert.Equal(Strings(formats), Written<QuestionFormat>());
    }

    [Fact]
    public void The_sentence_list_is_not_part_of_the_result()
    {
        var result = new GenerationResult
        {
            Mode = GenerationModes.Basic,
            Questions = [],
            Skipped = [],
            Stats = new GenerationStats { Sentences = 1, Candidates = 0, Milliseconds = 0 },
            Sentences = ["One sentence."],
        };

        var json = JsonSerializer.SerializeToNode(result, GenerationJson.Options)!.AsObject();

        Assert.Equal(["mode", "questions", "skipped", "stats"], json.Select(property => property.Key));
    }

    private static string[] Strings(JsonNode array) => [.. array.AsArray().Select(item => item!.GetValue<string>())];

    private static string[] Written<TEnum>()
        where TEnum : struct, Enum =>
        [.. Enum.GetValues<TEnum>().Select(value => JsonSerializer.SerializeToNode(value, GenerationJson.Options)!.GetValue<string>())];

    private static void AssertSameJson(JsonNode expected, JsonNode actual) =>
        Assert.True(JsonNode.DeepEquals(expected, actual), $"Expected {expected.ToJsonString()}\nbut got {actual.ToJsonString()}");
}
