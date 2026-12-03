using System.Text.Json;
using System.Text.Json.Nodes;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests;

public class RulesFileTests
{
    [Fact]
    public void The_built_in_rules_are_the_ones_in_docs()
    {
        using var stream = typeof(BasicModeRules).Assembly.GetManifestResourceStream("basic-mode-rules.json")!;
        using var reader = new StreamReader(stream);

        Assert.Equal(Lines(TestData.Docs("basic-mode-rules.json")), Lines(reader.ReadToEnd()));
    }

    [Fact]
    public void Limits_weights_and_word_lists_are_bound()
    {
        var rules = TestData.Rules;

        Assert.Equal(5, rules.Filters.MinWords);
        Assert.Equal(40, rules.Filters.MaxWords);
        Assert.Equal(1.0m, rules.Scoring.Weights.Definition);
        Assert.Equal(0.05m, rules.Scoring.Weights.KeyTermPerUse);
        Assert.Equal(0.9m, rules.Scoring.Penalties.IdentificationOnly);
        Assert.Equal(0.4m, rules.Scoring.MinScore);
        Assert.Equal(10, rules.Scoring.DefaultQuestionCount);
        Assert.Equal(50, rules.Scoring.MaxQuestionCount);
        Assert.Equal(3, rules.TrueFalse.Every);
        Assert.Equal(0.9m, rules.TrueFalse.ScoreFactor);
        Assert.False(rules.TrueFalse.FirstIsTrue);
        Assert.Equal(3, rules.Distractors.Needed);
        Assert.Equal([-2, 3, -5, 6, 1, -1], rules.Distractors.YearOffsets);
        Assert.Equal([0.5m, 1.5m, 2m, 3m, 0.75m, 0.25m], rules.Distractors.NumberFactors);
        Assert.Equal(100m, rules.Distractors.MaxPercent);
        Assert.Equal(["percent", "%"], rules.Languages.En.PercentUnits);
        Assert.Equal(1_000_000_000, rules.Languages.En.LargeNumberUnits["billion"]);
        Assert.Equal(["{day} {month} {year}", "{month} {day} {year}"], rules.Languages.En.OtherDateOrders);
        Assert.Contains("sis", rules.Languages.En.NoPluralEndings);
        Assert.Contains("U.S.", rules.Languages.En.Abbreviations);
        Assert.Contains("However", rules.Languages.En.LinkingWords);
        Assert.Equal(["It"], rules.Languages.En.Pronouns.ReplaceWithTopic);
        Assert.Equal(3, rules.Languages.En.NumberWords["three"]);
        Assert.Equal("What term refers to {definition}?", rules.Languages.En.Templates.DefinitionTerm);
        Assert.Contains("process", rules.Languages.En.CommonWordsStandIn);
    }

    [Fact]
    public void The_Filipino_rules_and_spelling_swaps_are_bound()
    {
        var rules = TestData.Rules;
        var filipino = rules.Languages.Fil;

        Assert.Equal(
            ["tion>syon", "ph>f", "th>t", "c>k", "z>s", "y>i"],
            rules.Grading.SpellingSwaps.Select(swap => string.Join('>', swap)));
        Assert.Contains("ang", filipino.Markers);
        Assert.Contains("Gayunpaman", filipino.LinkingWords);
        Assert.Contains("si", filipino.PersonMarkers);
        Assert.Contains("Hunyo", filipino.Months);
        Assert.Equal(3, filipino.NumberWordsLinked["tatlong"]);
        Assert.Equal(1_000_000, filipino.LargeNumberUnits["milyong"]);
        Assert.Equal(["at", "o"], filipino.Conjunctions);
        Assert.Equal(4, filipino.Limits.KeyTermMinLength);
        Assert.Equal("Ang {term} ay (isang|ang) {definition}", filipino.Patterns.Definition);
        Assert.Equal(2, filipino.Patterns.Sino.Count);
        Assert.Equal(["ay"], filipino.Patterns.VerbFirstForbids);
        Assert.Equal("Ano ang tawag sa {definition}?", filipino.Templates.DefinitionTerm);
        Assert.Equal("Kailan {rest}?", filipino.Templates.DateQuestion);
        Assert.Equal("Si {person}", filipino.Templates.PersonSubject);

        // From spaCy's list, and from our own.
        Assert.Contains("nagkaroon", filipino.Stopwords);
        Assert.Contains("tinatawag", filipino.Stopwords);
        Assert.Equal(filipino.Stopwords.Count, filipino.Stopwords.Distinct().Count());
    }

    [Fact]
    public void A_missing_setting_fails_at_load()
    {
        var json = JsonNode.Parse(TestData.Docs("basic-mode-rules.json"))!;
        json["filters"]!.AsObject().Remove("minWords");

        Assert.Throws<JsonException>(() => BasicModeRules.Parse(json.ToJsonString()));
    }

    // Git may give the two copies different line endings.
    private static string Lines(string text) => text.ReplaceLineEndings("\n").TrimEnd();
}
