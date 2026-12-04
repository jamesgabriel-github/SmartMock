using System.Text.Json;
using System.Text.Json.Nodes;
using SmartMock.Generation;
using SmartMock.Generation.Import;

namespace SmartMock.Api.Sources;

/// <summary>sources.result for an import: the ImportResult of docs/07 section 5, sent back as it's stored.</summary>
public static class StoredImport
{
    public static string Write(ImportResult result) => JsonSerializer.Serialize(result, GenerationJson.Options);

    public static JsonNode Read(string stored) => JsonNode.Parse(stored)!;

    public static IReadOnlyList<PaperQuestion> Questions(string stored) =>
        JsonSerializer.Deserialize<ImportResult>(stored, GenerationJson.Options)!.Questions;
}
