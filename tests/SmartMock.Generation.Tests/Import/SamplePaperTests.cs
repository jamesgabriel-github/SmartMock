using System.Text.Json;
using System.Text.Json.Nodes;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Import;

/// <summary>The papers in docs/data/import, each against the result it should give.</summary>
public class SamplePaperTests
{
    private static readonly JsonSerializerOptions Readable = new() { WriteIndented = true };

    private static readonly string[] Papers =
    [
        "01-key-heading",
        "02-inline-choices-dash-key",
        "03-three-parts-key-by-part",
        "04-three-parts-key-no-headers",
        "05-filipino",
        "06-word-numbering-bold",
        "07-tricky-choices",
        "08-matching-essay-enumeration",
        "09-ocr-misreads",
        "10-answers-marked-no-key",
        "11-answers-written-in",
    ];

    public static TheoryData<string> Samples => new(Papers);

    [Theory]
    [MemberData(nameof(Samples))]
    public void The_result_is_the_expected_one(string sample)
    {
        var expected = JsonNode.Parse(ImportData.Docs($"{sample}.expected.json"))!.AsObject();
        var fromPhoto = expected["fromPhoto"]!.GetValue<bool>();

        var result = ImportData.Parser.Parse(ImportData.Docs($"{sample}.txt"), fromPhoto, ImportData.MaxQuestions);

        var made = JsonSerializer.SerializeToNode(result, GenerationJson.Options)!.AsObject();
        Assert.Equal("import", made["mode"]!.GetValue<string>());

        // The expected files leave out the excerpts and the mode, and say which paper they're for.
        foreach (var extra in new[] { "source", "fromPhoto" }) expected.Remove(extra);
        made.Remove("mode");

        Assert.Equal(Canonical(expected), Canonical(made));
    }

    [Fact]
    public void Every_sample_in_docs_is_tested()
    {
        var folder = Path.Combine(AppContext.BaseDirectory, "import");
        var papers = Directory.GetFiles(folder, "*.txt").Select(Path.GetFileNameWithoutExtension).Order();

        Assert.Equal(Papers.Order(), papers);
    }

    [Fact]
    public void An_excerpt_is_the_items_own_lines()
    {
        var result = ImportData.Parser.Parse(ImportData.Docs("07-tricky-choices.txt"), false, ImportData.MaxQuestions);

        Assert.Equal(
            "2. Which planet is known as the Red Planet?\na. Venus   b. Mars   c. Jupiter   d. Saturn   e. Mercury",
            result.Questions[1].Excerpt);
    }

    // Properties and flags in one order, so a difference shows as a difference in the text.
    private static string Canonical(JsonNode? node) => Sort(node, null)!.ToJsonString(Readable);

    private static JsonNode? Sort(JsonNode? node, string? name) => node switch
    {
        JsonObject properties => new JsonObject(properties
            .Where(property => property.Key != "excerpt")
            .OrderBy(property => property.Key, StringComparer.Ordinal)
            .Select(property => KeyValuePair.Create(property.Key, Sort(property.Value, property.Key)))),
        JsonArray items when name == "flags" => new JsonArray(
            [.. items.Select(item => item!.GetValue<string>()).Order(StringComparer.Ordinal)
                .Select(flag => (JsonNode?)JsonValue.Create(flag))]),
        JsonArray items => new JsonArray([.. items.Select(item => Sort(item, null))]),
        null => null,
        _ => node.DeepClone(),
    };
}
