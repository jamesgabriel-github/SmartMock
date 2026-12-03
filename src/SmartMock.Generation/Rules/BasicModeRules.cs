using System.Text.Json;

namespace SmartMock.Generation.Rules;

/// <summary>
/// Every word list, pattern, weight and limit basic mode uses, bound from basic-mode-rules.json.
/// A missing key fails at load.
/// </summary>
public sealed class BasicModeRules
{
    private const string ResourceName = "basic-mode-rules.json";

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public required int Version { get; init; }
    public required FilterRules Filters { get; init; }
    public required ScoringRules Scoring { get; init; }
    public required TrueFalseRules TrueFalse { get; init; }
    public required DistractorRules Distractors { get; init; }
    public required GradingRules Grading { get; init; }
    public required LanguageRuleSet Languages { get; init; }

    /// <summary>Reads the rules file built into this library. Load it once, at startup.</summary>
    public static BasicModeRules Load()
    {
        using var stream = typeof(BasicModeRules).Assembly.GetManifestResourceStream(ResourceName)
            ?? throw new InvalidOperationException($"{ResourceName} isn't embedded in the assembly.");
        using var reader = new StreamReader(stream);
        return Parse(reader.ReadToEnd());
    }

    public static BasicModeRules Parse(string json) =>
        JsonSerializer.Deserialize<BasicModeRules>(json, JsonOptions)
        ?? throw new JsonException("The rules file is empty.");
}

public sealed class FilterRules
{
    public required int MinWords { get; init; }
    public required int MaxWords { get; init; }
}

public sealed class ScoringRules
{
    public required RuleWeights Weights { get; init; }
    public required ScorePenalties Penalties { get; init; }
    public required decimal MinScore { get; init; }
    public required int MaxPerSentence { get; init; }
    public required int DefaultQuestionCount { get; init; }
    public required int MaxQuestionCount { get; init; }
}

public sealed class TrueFalseRules
{
    /// <summary>Which picked questions may become true or false: every third one.</summary>
    public required int Every { get; init; }

    public required decimal ScoreFactor { get; init; }

    /// <summary>The answer of the first one made. They alternate from there.</summary>
    public required bool FirstIsTrue { get; init; }
}

public sealed class RuleWeights
{
    public required decimal Definition { get; init; }
    public required decimal Called { get; init; }
    public required decimal AlsoKnownAs { get; init; }
    public required decimal Acronym { get; init; }
    public required decimal Who { get; init; }
    public required decimal YearQuestion { get; init; }
    public required decimal Enumeration { get; init; }
    public required decimal Date { get; init; }
    public required decimal Year { get; init; }
    public required decimal ListItem { get; init; }
    public required decimal Person { get; init; }
    public required decimal Name { get; init; }
    public required decimal Title { get; init; }
    public required decimal Number { get; init; }
    public required decimal KeyTermBase { get; init; }
    public required decimal KeyTermPerUse { get; init; }
    public required decimal KeyTermMax { get; init; }
}

public sealed class ScorePenalties
{
    public required decimal PronounReplaced { get; init; }
    public required decimal RefersBack { get; init; }
    public required decimal Negative { get; init; }
    public required decimal IdentificationOnly { get; init; }
}

public sealed class DistractorRules
{
    public required int Needed { get; init; }
    public required IReadOnlyList<int> YearOffsets { get; init; }
    public required IReadOnlyList<decimal> NumberFactors { get; init; }
    public required decimal MaxPercent { get; init; }
    public required string Fallback { get; init; }
}

public sealed class GradingRules
{
    /// <summary>
    /// Pairs of "from" and "to", applied in this order to the answers of Filipino questions, so borrowed
    /// words spelled two ways still match ("normalization" and "normalisasyon").
    /// </summary>
    public required IReadOnlyList<IReadOnlyList<string>> SpellingSwaps { get; init; }
}

public sealed class LanguageRuleSet
{
    public required EnglishRules En { get; init; }
    public required FilipinoRules Fil { get; init; }
}

/// <summary>The word lists and limits both languages have.</summary>
public abstract class LanguageRules
{
    public required IReadOnlyList<string> Markers { get; init; }
    public required IReadOnlyList<string> Abbreviations { get; init; }
    public required IReadOnlyList<string> LinkingWords { get; init; }
    public required PronounRules Pronouns { get; init; }
    public required IReadOnlyList<string> Demonstratives { get; init; }
    public required IReadOnlyList<string> Negations { get; init; }
    public required IReadOnlyList<string> SentenceStarters { get; init; }
    public required IReadOnlyList<string> Articles { get; init; }
    public required IReadOnlyList<string> KeyTermMarkers { get; init; }
    public required IReadOnlyList<string> Months { get; init; }
    public required IReadOnlyDictionary<string, int> NumberWords { get; init; }
    public required IReadOnlyList<string> NumberUnits { get; init; }
    public required IReadOnlyList<string> PercentUnits { get; init; }
    public required IReadOnlyDictionary<string, long> LargeNumberUnits { get; init; }
    public required IReadOnlyList<string> OtherDateOrders { get; init; }
    public required IReadOnlyList<string> TitleNouns { get; init; }
    public required IReadOnlyList<string> NameConnectors { get; init; }
    public required IReadOnlyList<string> AcronymConnectors { get; init; }
    public required DetectionLimits Limits { get; init; }
    public required IReadOnlyList<string> Conjunctions { get; init; }
    public required IReadOnlyList<string> NotSubjectStarts { get; init; }
    public required IReadOnlyList<string> ClauseWords { get; init; }
    public required IReadOnlyList<string> Stopwords { get; init; }
}

public sealed class EnglishRules : LanguageRules
{
    public required IReadOnlyList<string> NoPluralEndings { get; init; }
    public required IReadOnlyList<string> NonPersonNameWords { get; init; }
    public required PatternRules Patterns { get; init; }
    public required IReadOnlyList<string> RefersBackWords { get; init; }
    public required IReadOnlyList<string> NotCalledAnswerStarts { get; init; }
    public required EnglishTemplates Templates { get; init; }
    public required string CommonWordsFile { get; init; }
    public required IReadOnlyList<string> CommonWordsStandIn { get; init; }
}

public sealed class FilipinoRules : LanguageRules
{
    /// <summary>Words such as "si" and "ni", which say the name after them is a person's.</summary>
    public required IReadOnlyList<string> PersonMarkers { get; init; }

    public required IReadOnlyList<string> DateForms { get; init; }

    /// <summary>The number words with their linker, such as "tatlong".</summary>
    public required IReadOnlyDictionary<string, int> NumberWordsLinked { get; init; }

    public required FilipinoPatternRules Patterns { get; init; }
    public required FilipinoTemplates Templates { get; init; }
}

public sealed class PronounRules
{
    public required IReadOnlyList<string> ReplaceWithTopic { get; init; }
    public required IReadOnlyList<string> ReplaceWithPerson { get; init; }
    public required IReadOnlyList<string> Skip { get; init; }
}

public sealed class PatternRules
{
    public required IReadOnlyList<string> DefinitionVerbs { get; init; }
    public required IReadOnlyList<string> DefinitionPhrases { get; init; }
    public required IReadOnlyList<string> CalledPhrases { get; init; }
    public required IReadOnlyList<string> AlsoKnownAs { get; init; }
    public required IReadOnlyList<string> EnumerationVerbs { get; init; }
    public required IReadOnlyList<string> YearPrepositions { get; init; }
}

public sealed class DetectionLimits
{
    public required int DefinitionSubjectMaxWords { get; init; }
    public required int CalledAnswerMaxWords { get; init; }
    public required int EnumerationMinItems { get; init; }
    public required int EnumerationMaxItems { get; init; }
    public required int EnumerationItemMaxWords { get; init; }
    public required int PersonMinWords { get; init; }
    public required int PersonMaxWords { get; init; }
    public required int KeyTermMinLength { get; init; }
    public required int KeyTermRepeatedMinLength { get; init; }
    public required int KeyTermRepeatedMinUses { get; init; }
}

/// <summary>The question wording both languages have.</summary>
public abstract class TemplateRules
{
    public required string DefinitionTerm { get; init; }
    public required string AlsoKnownAs { get; init; }
    public required string Acronym { get; init; }
    public required string Who { get; init; }
    public required string YearQuestion { get; init; }
    public required string Enumeration { get; init; }
    public required string TrueFalseLabel { get; init; }
    public required string Blank { get; init; }
}

public sealed class EnglishTemplates : TemplateRules
{
    public required string DefinitionTermVerb { get; init; }
    public required string DefinitionName { get; init; }
    public required string Called { get; init; }
}

public sealed class FilipinoTemplates : TemplateRules
{
    public required string Meaning { get; init; }
    public required string DateQuestion { get; init; }

    /// <summary>How a defined term opens a sentence, when "Ito" is replaced by it.</summary>
    public required string TopicSubject { get; init; }

    /// <summary>How a person's name opens a sentence, when "Siya" is replaced by it.</summary>
    public required string PersonSubject { get; init; }
}

/// <summary>
/// The shapes of the Filipino sentences the rules look for. {term} and the like are the parts to find,
/// and "(isang|ang)" is either word.
/// </summary>
public sealed class FilipinoPatternRules
{
    public required string Definition { get; init; }
    public required IReadOnlyList<string> TinatawagNa { get; init; }
    public required string AngTawagSa { get; init; }
    public required string KilalaBilang { get; init; }
    public required string IbigSabihin { get; init; }
    public required IReadOnlyList<string> Sino { get; init; }
    public required string Kailan { get; init; }
    public required string Enumeration { get; init; }

    /// <summary>A sentence starting with one of these doesn't start with a verb.</summary>
    public required IReadOnlyList<string> VerbFirstExcludes { get; init; }

    /// <summary>Nor does one with any of these in it.</summary>
    public required IReadOnlyList<string> VerbFirstForbids { get; init; }
}
