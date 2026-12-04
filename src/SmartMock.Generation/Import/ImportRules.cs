using System.Text.Json;

namespace SmartMock.Generation.Import;

/// <summary>
/// Every word list and limit the test paper parser uses, bound from import-rules.json (docs/07 section 3).
/// A missing key fails at load.
/// </summary>
public sealed class ImportRules
{
    private const string ResourceName = "import-rules.json";

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public required int Version { get; init; }
    public required ImportLimitRules Limits { get; init; }
    public required string[] PartWords { get; init; }
    public required string[] DirectionsWords { get; init; }
    public required string[] KeyHeadings { get; init; }
    public required string[] AnswerLineWords { get; init; }

    /// <summary>A word that never ends an answer written before a number, so "Quiz No. 1." stays a title.</summary>
    public required string[] NotAnswerBefore { get; init; }

    public required PartTypeRules PartTypes { get; init; }

    /// <summary>What may follow a part type's title, as in "Matching Type".</summary>
    public required string[] TitleSuffixes { get; init; }

    public required BothLanguages TrueWords { get; init; }
    public required BothLanguages FalseWords { get; init; }

    /// <summary>Short ways a key writes True and False, such as "T". They aren't enough to make a question
    /// true or false by themselves.</summary>
    public required string[] TrueMarks { get; init; }

    public required string[] FalseMarks { get; init; }

    /// <summary>"or", between two ways of writing an answer.</summary>
    public required string[] AlternateWords { get; init; }

    /// <summary>At the end of a choice, they mark it as the answer.</summary>
    public required string[] MarkedSuffixes { get; init; }

    public required BothLanguages RefersToChoices { get; init; }
    public required BothLanguages PictureWords { get; init; }

    /// <summary>Reads the rules file built into this library. Load it once, at startup.</summary>
    public static ImportRules Load()
    {
        using var stream = typeof(ImportRules).Assembly.GetManifestResourceStream(ResourceName)
            ?? throw new InvalidOperationException($"{ResourceName} isn't embedded in the assembly.");
        using var reader = new StreamReader(stream);
        return Parse(reader.ReadToEnd());
    }

    public static ImportRules Parse(string json) =>
        JsonSerializer.Deserialize<ImportRules>(json, JsonOptions)
        ?? throw new JsonException("The rules file is empty.");
}

public sealed class ImportLimitRules
{
    /// <summary>A longer prompt is skipped: it's the longest a question can be saved.</summary>
    public required int MaxPromptChars { get; init; }

    public required int MaxAnswerBeforeWords { get; init; }

    /// <summary>In a key without a heading, the longest an answer is.</summary>
    public required int MaxKeyAnswerWords { get; init; }

    /// <summary>The fewest pairs that make a key without a heading.</summary>
    public required int MinKeyPairs { get; init; }

    /// <summary>How much of each line of such a key is number-and-answer pairs.</summary>
    public required double MinKeyShare { get; init; }

    public required int MaxHeaderWords { get; init; }
    public required int MaxRomanTitleWords { get; init; }

    /// <summary>"Manila/Maynila" is two answers; "km/h" is one.</summary>
    public required int MinUnspacedAlternateChars { get; init; }
}

public sealed class PartTypeRules
{
    public required PartTypeWords Matching { get; init; }
    public required PartTypeWords Essay { get; init; }
    public required PartTypeWords TrueFalse { get; init; }
    public required PartTypeWords Enumeration { get; init; }
    public required PartTypeWords Identification { get; init; }
    public required PartTypeWords MultipleChoice { get; init; }
}

public sealed class PartTypeWords
{
    public required string[] En { get; init; }
    public required string[] Fil { get; init; }

    /// <summary>Lines that are a part's heading all by themselves, such as "IDENTIFICATION".</summary>
    public required string[] Titles { get; init; }
}

public sealed class BothLanguages
{
    public required string[] En { get; init; }
    public required string[] Fil { get; init; }

    public IEnumerable<string> All => En.Concat(Fil);
}
