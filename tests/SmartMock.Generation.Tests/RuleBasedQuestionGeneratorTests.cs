using System.Text.Json;
using System.Text.Json.Nodes;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests;

public class RuleBasedQuestionGeneratorTests
{
    private static readonly string Years = string.Join(
        ' ', Enumerable.Range(1801, 12).Select(year => $"Their old town hall opened again in {year}."))
        .Replace("Their", "Our");

    private const string Cell =
        "The three main parts of a plant cell are the cell wall, the cell membrane, and the nucleus. " +
        "The Treaty of Paris ended the Spanish-American War in 1898.";

    [Fact]
    public async Task Without_a_count_it_makes_up_to_ten()
    {
        var result = await Generate(Years);

        Assert.Equal(10, result.Questions.Count);
        Assert.Equal([SkipReason.OverLimit, SkipReason.OverLimit], result.Skipped.Select(skipped => skipped.Reason));
    }

    [Theory]
    [InlineData(1)]
    [InlineData(12)]
    [InlineData(50)]
    public async Task It_makes_as_many_as_asked_and_the_text_allows(int count)
    {
        var result = await Generate(Years, count);

        Assert.Equal(Math.Min(count, 12), result.Questions.Count);
    }

    [Fact]
    public async Task A_replaced_blank_does_not_add_a_question()
    {
        var result = await Generate(Years, 6);

        Assert.Equal(6, result.Questions.Count);
        Assert.Equal(2, result.Questions.Count(question => question.Format == QuestionFormat.TrueFalse));
        Assert.Equal(6, result.Questions.Select(question => question.Source.SentenceIndex).Distinct().Count());
    }

    [Fact]
    public async Task Only_the_asked_formats_are_made()
    {
        var objective = await Generate(Years, formats: [QuestionFormat.Objective]);
        Assert.Equal(10, objective.Questions.Count);
        Assert.All(objective.Questions, question => Assert.Equal(QuestionFormat.Objective, question.Format));

        var enumeration = await Generate(Cell, formats: [QuestionFormat.Enumeration]);
        Assert.Equal(QuestionFormat.Enumeration, Assert.Single(enumeration.Questions).Format);
        Assert.Equal(SkipReason.NoFact, Assert.Single(enumeration.Skipped).Reason);

        // Without the enumeration, its sentence still gives a blank.
        var withoutLists = await Generate(Cell, formats: [QuestionFormat.Objective]);
        Assert.Equal(2, withoutLists.Questions.Count);
        Assert.Equal("listItem", withoutLists.Questions[0].Rule);

        // True or false is made from objective questions.
        Assert.Empty((await Generate(Years, formats: [QuestionFormat.TrueFalse])).Questions);
    }

    [Theory]
    [InlineData(0, "basic", "auto")]
    [InlineData(51, "basic", "auto")]
    [InlineData(10, "smart", "auto")]
    [InlineData(10, "basic", "fil")]
    public async Task A_request_basic_mode_cannot_answer_is_refused(int count, string mode, string language)
    {
        var request = new GenerationRequest { Text = Cell, Count = count, Mode = mode, Language = language };

        await Assert.ThrowsAnyAsync<ArgumentException>(() => TestData.Generator.GenerateAsync(request));
    }

    [Theory]
    [InlineData("auto")]
    [InlineData("en")]
    public async Task Auto_and_English_use_the_English_rules(string language)
    {
        var result = await TestData.Generator.GenerateAsync(new GenerationRequest { Text = Cell, Language = language });

        Assert.Equal(2, result.Questions.Count);
        Assert.All(result.Questions, question => Assert.Equal("en", question.Language));
    }

    [Theory]
    [InlineData("")]
    [InlineData("  \n\n  ")]
    public async Task Text_with_nothing_in_it_gives_an_empty_result(string text)
    {
        var result = await Generate(text);

        Assert.Empty(result.Questions);
        Assert.Empty(result.Skipped);
        Assert.Empty(result.Sentences);
        Assert.Equal(0, result.Stats.Sentences);
    }

    [Fact]
    public async Task The_result_lists_every_sentence_and_counts_the_run()
    {
        var result = await Generate("What is a cell? " + Cell);

        Assert.Equal(3, result.Sentences.Count);
        Assert.Equal("What is a cell?", result.Sentences[0]);
        Assert.Equal(3, result.Stats.Sentences);
        Assert.True(result.Stats.Candidates > result.Questions.Count);
        Assert.True(result.Stats.Milliseconds >= 0);
        Assert.Equal(SkipReason.IsQuestion, Assert.Single(result.Skipped).Reason);
    }

    [Fact]
    public async Task The_same_text_gives_the_same_questions()
    {
        var first = await Generate(Years + " " + Cell);
        var again = await Generate(Years + " " + Cell);

        Assert.Equal(Json(first)["questions"]!.ToJsonString(), Json(again)["questions"]!.ToJsonString());
    }

    [Fact]
    public async Task Underscores_already_in_the_text_are_left_alone()
    {
        var result = await Generate(
            "Write _____ on your own paper when the war ended in 1801. " +
            "Their old town hall opened again in 1802.".Replace("Their", "Our") + " " +
            "Write _____ on your own paper when the road opened in 1803.");

        var statement = Assert.Single(result.Questions, question => question.Format == QuestionFormat.TrueFalse);
        Assert.StartsWith("Write _____ on your own paper when the road opened in ", statement.Prompt);
        Assert.DoesNotContain("1803", statement.Prompt);
    }

    [Fact]
    public async Task Every_question_fits_the_schema()
    {
        var schema = JsonNode.Parse(TestData.Docs("generation.schema.json"))!["$defs"]!["GeneratedQuestion"]!;
        var allowed = schema["properties"]!.AsObject().Select(property => property.Key).ToHashSet();
        var required = schema["required"]!.AsArray().Select(name => name!.GetValue<string>()).ToList();

        var result = Json(await Generate(Years + " " + Cell, 50));

        Assert.All(result["questions"]!.AsArray(), question =>
        {
            var names = question!.AsObject().Select(property => property.Key).ToList();
            Assert.Subset(allowed, names.ToHashSet());
            Assert.All(required, name => Assert.Contains(name, names));
            Assert.Contains(question["options"]!.AsArray().Count, new[] { 0, 3 });
        });
    }

    [Fact]
    public async Task A_cancelled_run_stops()
    {
        await Assert.ThrowsAnyAsync<OperationCanceledException>(
            () => TestData.Generator.GenerateAsync(new GenerationRequest { Text = Cell }, new CancellationToken(canceled: true)));
    }

    private static Task<GenerationResult> Generate(
        string text, int? count = null, IReadOnlyList<QuestionFormat>? formats = null) =>
        TestData.Generator.GenerateAsync(new GenerationRequest { Text = text, Count = count, Formats = formats });

    private static JsonNode Json(GenerationResult result) => JsonSerializer.SerializeToNode(result, GenerationJson.Options)!;
}
