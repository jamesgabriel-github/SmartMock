using System.Text.Json;
using System.Text.Json.Nodes;
using SmartMock.Generation;

namespace SmartMock.Api.Sources;

/// <summary>sources.result: the GenerationResult of generation.schema.json, with the sentences added so the
/// screen can replay the scan (docs/06 section 3).</summary>
public static class StoredResult
{
    private const string Sentences = "sentences";

    public static string Write(GenerationResult result)
    {
        var json = JsonSerializer.SerializeToNode(result, GenerationJson.Options)!.AsObject();
        json[Sentences] = JsonSerializer.SerializeToNode(result.Sentences, GenerationJson.Options);
        return json.ToJsonString(GenerationJson.Options);
    }

    /// <summary>The result as the schema has it, and the sentences, as SourceStatus sends them.</summary>
    public static (JsonObject Result, JsonNode Sentences) Split(string stored)
    {
        var json = JsonNode.Parse(stored)!.AsObject();
        var sentences = json[Sentences]!;
        json.Remove(Sentences);
        return (json, sentences);
    }

    public static IReadOnlyList<GeneratedQuestion> Questions(string stored) =>
        JsonSerializer.Deserialize<GenerationResult>(stored, GenerationJson.Options)!.Questions;
}
