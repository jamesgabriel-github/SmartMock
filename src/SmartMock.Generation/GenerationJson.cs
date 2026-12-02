using System.Text.Json;
using System.Text.Json.Serialization;

namespace SmartMock.Generation;

public static class GenerationJson
{
    /// <summary>The JSON shape of generation.schema.json: camelCase names and enum values.</summary>
    public static JsonSerializerOptions Options { get; } = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase, allowIntegerValues: false) },
    };
}
