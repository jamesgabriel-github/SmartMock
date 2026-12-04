using System.Text.Json;
using SmartMock.Generation.Import;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Import;

/// <summary>import-rules.json: the word lists of docs/07 section 3, in English and Filipino.</summary>
public class ImportRulesTests
{
    private static ImportRules Rules => ImportData.Rules;

    [Theory]
    [InlineData("multipleChoice", "multiple choice, choose, letter of the correct answer, encircle, shade", "piliin, bilugan, titik ng tamang sagot")]
    [InlineData("trueFalse", "true or false, true if, false if", "tama o mali, tama kung, mali kung")]
    [InlineData("identification", "identification, identify, fill in the blank, supply", "tukuyin, punan, isulat ang tamang sagot")]
    [InlineData("enumeration", "enumerate, enumeration, list down, give the", "isa-isahin, magbigay ng")]
    [InlineData("matching", "matching, match column, column a, column b", "pagtambalin, hanay a, hanay b")]
    [InlineData("essay", "essay, explain, discuss, in your own words", "sanaysay, ipaliwanag")]
    public void Every_part_type_has_its_words_in_both_languages(string type, string english, string filipino)
    {
        var lists = type switch
        {
            "multipleChoice" => Rules.PartTypes.MultipleChoice,
            "trueFalse" => Rules.PartTypes.TrueFalse,
            "identification" => Rules.PartTypes.Identification,
            "enumeration" => Rules.PartTypes.Enumeration,
            "matching" => Rules.PartTypes.Matching,
            _ => Rules.PartTypes.Essay,
        };

        Assert.Subset(lists.En.ToHashSet(), english.Split(", ").ToHashSet());
        Assert.Subset(lists.Fil.ToHashSet(), filipino.Split(", ").ToHashSet());
    }

    [Fact]
    public void The_other_lists_of_section_3_are_there()
    {
        Assert.Subset(Rules.PartWords.ToHashSet(), new HashSet<string> { "test", "part", "pagsusulit", "bahagi", "section" });
        Assert.Subset(Rules.DirectionsWords.ToHashSet(), new HashSet<string> { "directions", "instructions", "panuto", "direksyon" });
        Assert.Subset(
            Rules.KeyHeadings.ToHashSet(),
            new HashSet<string> { "answer key", "answers", "key to correction", "key", "susi sa pagwawasto", "mga sagot", "sagot" });
        Assert.Subset(Rules.AnswerLineWords.ToHashSet(), new HashSet<string> { "answer", "ans", "correct answer", "sagot" });
        Assert.Subset(
            Rules.NotAnswerBefore.ToHashSet(),
            "no number # quiz test exam lesson chapter unit module week grade part set item page blg bilang aralin yunit linggo baitang pagsusulit bahagi"
                .Split(' ').ToHashSet());
        Assert.Subset(Rules.RefersToChoices.En.ToHashSet(), new HashSet<string> { "all of the above", "none of the above", "both a and b" });
        Assert.Subset(Rules.RefersToChoices.Fil.ToHashSet(), new HashSet<string> { "lahat ng nabanggit", "wala sa nabanggit" });
        Assert.Subset(Rules.PictureWords.En.ToHashSet(), new HashSet<string> { "figure", "picture", "diagram", "graph", "map", "table" });
        Assert.Contains("larawan", Rules.PictureWords.Fil);
        Assert.Contains("tama", Rules.TrueWords.Fil);
        Assert.Contains("mali", Rules.FalseWords.Fil);
    }

    [Fact]
    public void A_missing_list_fails_at_load() =>
        Assert.Throws<JsonException>(() => ImportRules.Parse("""{ "version": 1 }"""));
}
