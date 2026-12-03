using System.Globalization;
using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using SmartMock.Api.Data;
using SmartMock.Api.Tests.Support;
using SmartMock.Api.TestTaking;

namespace SmartMock.Api.Tests;

/// <summary>The result of a finished test, and the best score it gives its bank (docs/06 sections 4.2 and
/// 5.4).</summary>
[Collection(DatabaseCollection.Name)]
public class ResultTests(DatabaseFixture app)
{
    private async Task<ApiClient> SignedInAsync()
    {
        var client = app.CreateClient();
        await client.RegisterAsync();
        return client;
    }

    private static JsonElement Of(JsonElement element, string name) => element.GetProperty(name);

    private static List<string> Names(JsonElement element) => element.EnumerateObject().Select(p => p.Name).ToList();

    private static List<JsonElement> List(JsonElement element, string name) =>
        element.GetProperty(name).EnumerateArray().ToList();

    private static List<string> Strings(JsonElement array) => array.EnumerateArray().Select(e => e.GetString()!).ToList();

    private static DateTimeOffset Time(JsonElement element, string name) =>
        DateTimeOffset.Parse(Of(element, name).GetString()!, CultureInfo.InvariantCulture);

    /// <summary>A bank with one question of each way a test can run, oldest first: multiple choice,
    /// identification, enumeration and true or false.</summary>
    private static async Task<(long Bank, List<long> Questions)> BankAsync(ApiClient client)
    {
        var bankId = await client.CreateBankAsync();
        object[] inputs =
        [
            Banks.Objective(explanation: "He was sworn in at Malolos."),
            new
            {
                format = "objective",
                prompt = "Who wrote Noli Me Tangere?",
                answer = "José Rizal",
                acceptedAnswers = new[] { "Pepe" },
            },
            Attempts.Enumeration(),
            Attempts.TrueFalse(),
        ];
        var ids = new List<long>();
        foreach (var input in inputs)
        {
            ids.Add((await client.CreateQuestionAsync(bankId, input)).GetProperty("id").GetInt64());
        }

        return (bankId, ids);
    }

    private static Task<long> StartAsync(ApiClient client, long bankId, int count = 4, int? timerMinutes = null) =>
        client.StartAsync(Attempts.Settings(bankId, count: count, mode: "exam", timerMinutes: timerMinutes));

    /// <summary>A bank with two true-or-false questions, both True.</summary>
    private static async Task<long> TwoTrueAsync(ApiClient client)
    {
        var bankId = await client.CreateBankAsync();
        await client.CreateQuestionAsync(bankId, Attempts.TrueFalse("The sun is a star."));
        await client.CreateQuestionAsync(bankId, Attempts.TrueFalse("A whale is a mammal."));
        return bankId;
    }

    /// <summary>Takes a test from that bank with this many of the two right, and gives its result.</summary>
    private static async Task<JsonElement> TakeAsync(ApiClient client, long bankId, int right)
    {
        var id = await StartAsync(client, bankId, count: 2);
        var answers = Enumerable.Range(1, 2).Select(position => new { position, text = position <= right ? "True" : "False" });
        var response = await client.PostAsync(Attempts.Submit(id), new { answers, timedOut = false });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await ApiClient.JsonAsync(response);
    }

    private static Task<JsonElement> ResultAsync(ApiClient client, long id) => client.GetJsonAsync(Attempts.Attempt(id));

    /// <summary>The API with a clock the test moves by hand.</summary>
    private (WebApplicationFactory<Program> Factory, TestClock Clock) Clocked()
    {
        var clock = new TestClock();
        var factory = app.Factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services => services.AddSingleton<TimeProvider>(clock)));
        return (factory, clock);
    }

    [Theory]
    [InlineData(100, "excellent")]
    [InlineData(90, "excellent")]
    [InlineData(89, "passed")]
    [InlineData(75, "passed")]
    [InlineData(74, "almost")]
    [InlineData(50, "almost")]
    [InlineData(49, "keepReviewing")]
    [InlineData(0, "keepReviewing")]
    public void The_verdict_follows_the_percent(int percent, string verdict) =>
        Assert.Equal(verdict, EnumText.Of(Grader.VerdictFor(percent, passMark: 75)));

    [Theory]
    [InlineData(60, "passed")]
    [InlineData(59, "almost")]
    public void The_pass_mark_comes_from_config(int percent, string verdict) =>
        Assert.Equal(verdict, EnumText.Of(Grader.VerdictFor(percent, passMark: 60)));

    [Fact]
    public async Task A_result_has_the_score_and_every_answer()
    {
        using var client = await SignedInAsync();
        var (bankId, _) = await BankAsync(client);
        var id = await StartAsync(client, bankId);
        var choices = (await app.AttemptRowAsync(id))!.Answers[0].Choices;

        var response = await client.PostAsync(Attempts.Submit(id), new
        {
            answers = new object[]
            {
                new { position = 1, choice = choices.IndexOf("Emilio Aguinaldo") },
                new { position = 2, text = "pepe" },
                new { position = 3, items = new[] { "judicial", "", "executive" } },
            },
            timedOut = false,
        });
        var submitted = await ApiClient.JsonAsync(response);
        var result = await ResultAsync(client, id);

        // A submit answers with the same result.
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(
            ["id", "bankId", "bankExists", "shareCode", "bankName", "hue", "style", "mode", "delivery", "startedAt",
                "finishedAt", "durationSeconds", "timedOut", "questionCount", "score", "percent", "passMark",
                "verdict", "fullyCorrect", "bestRun", "isNewBest", "byType", "items"],
            Names(result));
        Assert.Equal(Names(result), Names(submitted));
        Assert.Equal(id, Of(submitted, "id").GetInt64());
        Assert.Equal(Of(result, "score").GetDecimal(), Of(submitted, "score").GetDecimal());

        Assert.Equal(id, Of(result, "id").GetInt64());
        Assert.Equal(bankId, Of(result, "bankId").GetInt64());
        Assert.True(Of(result, "bankExists").GetBoolean());
        Assert.Equal(JsonValueKind.Null, Of(result, "shareCode").ValueKind);
        Assert.Equal("Philippine History", Of(result, "bankName").GetString());
        Assert.Equal("exam", Of(result, "mode").GetString());
        Assert.False(Of(result, "timedOut").GetBoolean());
        Assert.Equal(4, Of(result, "questionCount").GetInt32());
        // 1 + 1 + 0.67 + 0
        Assert.Equal(2.67m, Of(result, "score").GetDecimal());
        Assert.Equal(67, Of(result, "percent").GetInt32());
        Assert.Equal(75, Of(result, "passMark").GetInt32());
        Assert.Equal("almost", Of(result, "verdict").GetString());
        Assert.Equal(2, Of(result, "fullyCorrect").GetInt32());
        Assert.Equal(JsonValueKind.Null, Of(result, "bestRun").ValueKind);
        Assert.False(Of(result, "isNewBest").GetBoolean());

        Assert.Equal(
            ["multipleChoice 1/1", "identification 1/1", "enumeration 0.67/1", "trueFalse 0/1"],
            List(result, "byType").Select(t => string.Create(
                CultureInfo.InvariantCulture,
                $"{Of(t, "runAs").GetString()} {Of(t, "got").GetDecimal():0.##}/{Of(t, "of").GetInt32()}")));

        var items = List(result, "items");
        Assert.Equal(
            ["position", "runAs", "prompt", "yourAnswer", "yourItems", "correctAnswer", "correctItems", "score",
                "hit", "total", "matchedBy", "explanation", "sourceExcerpt"],
            Names(items[0]));
        Assert.Equal("Emilio Aguinaldo", Of(items[0], "yourAnswer").GetString());
        Assert.Equal("Emilio Aguinaldo", Of(items[0], "correctAnswer").GetString());
        Assert.Equal("He was sworn in at Malolos.", Of(items[0], "explanation").GetString());
        Assert.Equal("pepe", Of(items[1], "yourAnswer").GetString());
        Assert.Equal("José Rizal", Of(items[1], "correctAnswer").GetString());
        Assert.Equal("alternate", Of(items[1], "matchedBy").GetString());
        Assert.Equal(JsonValueKind.Null, Of(items[2], "yourAnswer").ValueKind);
        Assert.Equal(["judicial", "", "executive"], Strings(Of(items[2], "yourItems")));
        Assert.Equal(["Executive", "Legislative", "Judicial"], Strings(Of(items[2], "correctItems")));
        Assert.Equal(2, Of(items[2], "hit").GetInt32());
        Assert.Equal(3, Of(items[2], "total").GetInt32());
        // Left blank.
        Assert.Equal(JsonValueKind.Null, Of(items[3], "yourAnswer").ValueKind);
        Assert.Equal(JsonValueKind.Null, Of(items[3], "yourItems").ValueKind);
        Assert.Equal("True", Of(items[3], "correctAnswer").GetString());
        Assert.Equal(JsonValueKind.Null, Of(items[3], "correctItems").ValueKind);
    }

    [Fact]
    public async Task The_breakdown_adds_up_the_questions_that_ran_the_same_way()
    {
        using var client = await SignedInAsync();

        var result = await TakeAsync(client, await TwoTrueAsync(client), right: 1);

        var type = Assert.Single(List(result, "byType"));
        Assert.Equal("trueFalse", Of(type, "runAs").GetString());
        Assert.Equal(1, Of(type, "got").GetDecimal());
        Assert.Equal(2, Of(type, "of").GetInt32());
        Assert.Equal(50, Of(result, "percent").GetInt32());
    }

    [Fact]
    public async Task A_new_best_beats_every_earlier_test_from_the_bank()
    {
        var (factory, clock) = Clocked();
        await using var _ = factory;
        using var client = new ApiClient(factory);
        await client.RegisterAsync();
        var bankId = await TwoTrueAsync(client);
        var otherBank = await TwoTrueAsync(client);

        async Task<JsonElement> Next(long bank, int right)
        {
            clock.Advance(TimeSpan.FromMinutes(1));
            return await TakeAsync(client, bank, right);
        }

        var first = await Next(bankId, 1);
        await Next(otherBank, 2);
        var same = await Next(bankId, 1);
        var better = await Next(bankId, 2);
        var tied = await Next(bankId, 2);

        // Nothing to beat the first time, however good.
        Assert.False(Of(first, "isNewBest").GetBoolean());
        Assert.False(Of(same, "isNewBest").GetBoolean());
        Assert.True(Of(better, "isNewBest").GetBoolean());
        Assert.False(Of(tied, "isNewBest").GetBoolean());
        // Later tests don't take it back.
        Assert.True(Of(await ResultAsync(client, Of(better, "id").GetInt64()), "isNewBest").GetBoolean());
    }

    [Theory]
    [InlineData(null, 7230, 7230, false)]
    [InlineData(5, 192, 192, false)]
    // Left closed, and sent when it was opened again: the timer is all it can have taken.
    [InlineData(5, 7230, 300, true)]
    public async Task The_time_taken_never_passes_the_timer(int? timer, int later, int taken, bool timedOut)
    {
        var (factory, clock) = Clocked();
        await using var _ = factory;
        using var client = new ApiClient(factory);
        await client.RegisterAsync();
        var id = await StartAsync(client, await TwoTrueAsync(client), count: 2, timerMinutes: timer);

        clock.Advance(TimeSpan.FromSeconds(later) + TimeSpan.FromMilliseconds(600));
        await client.SubmitAsync(id);
        var result = await ResultAsync(client, id);

        Assert.Equal(taken, Of(result, "durationSeconds").GetInt32());
        Assert.Equal(timedOut, Of(result, "timedOut").GetBoolean());
        Assert.Equal(TimeSpan.FromSeconds(later) + TimeSpan.FromMilliseconds(600), Time(result, "finishedAt") - Time(result, "startedAt"));
    }

    [Fact]
    public async Task A_result_stays_the_same_when_the_bank_is_edited_or_deleted()
    {
        using var client = await SignedInAsync();
        var (bankId, questions) = await BankAsync(client);
        var id = await StartAsync(client, bankId);
        await client.SubmitAsync(id, answers: new { position = 4, text = "True" });
        var before = await ResultAsync(client, id);

        await client.PutAsync(Banks.Question(questions[0]), Banks.Objective(prompt: "Something else?", answer: "Nobody"));
        await client.DeleteAsync(Banks.Question(questions[3]));
        await client.PatchAsync(Banks.Bank(bankId), new { name = "Renamed" });
        var edited = await ResultAsync(client, id);
        await client.DeleteAsync(Banks.Bank(bankId));
        var deleted = await ResultAsync(client, id);

        Assert.Equal(before.GetRawText(), edited.GetRawText());
        Assert.Equal(Of(before, "items").GetRawText(), Of(deleted, "items").GetRawText());
        Assert.Equal("Philippine History", Of(deleted, "bankName").GetString());
        Assert.Equal(Of(before, "score").GetDecimal(), Of(deleted, "score").GetDecimal());
        // All that changes: there's no bank to go back to, or to beat.
        Assert.False(Of(deleted, "bankExists").GetBoolean());
        Assert.Equal(JsonValueKind.Null, Of(deleted, "bankId").ValueKind);
        Assert.False(Of(deleted, "isNewBest").GetBoolean());
    }

    [Fact]
    public async Task An_unfinished_test_has_no_result()
    {
        using var client = await SignedInAsync();
        var (bankId, _) = await BankAsync(client);
        var id = await StartAsync(client, bankId);

        var response = await client.Http.GetAsync(Attempts.Attempt(id));

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("not_finished", await ApiClient.CodeAsync(response));
    }

    [Fact]
    public async Task Another_users_result_is_not_found()
    {
        using var ana = await SignedInAsync();
        using var ben = await SignedInAsync();
        var (bankId, _) = await BankAsync(ana);
        var id = await StartAsync(ana, bankId);

        // Not even whether it's finished.
        await Banks.AssertNotFoundAsync(await ben.Http.GetAsync(Attempts.Attempt(id)));
        await ana.SubmitAsync(id);

        await Banks.AssertNotFoundAsync(await ben.Http.GetAsync(Attempts.Attempt(id)));
        await Banks.AssertNotFoundAsync(await ana.Http.GetAsync(Attempts.Attempt(id + 1000)));
    }

    [Fact]
    public async Task Signed_out_gets_401()
    {
        using var client = app.CreateClient();

        var response = await client.Http.GetAsync(Attempts.Attempt(1));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task A_bank_shows_the_best_finished_percent()
    {
        using var client = await SignedInAsync();
        var bankId = await TwoTrueAsync(client);
        var untested = await TwoTrueAsync(client);

        async Task<List<JsonElement>> Bests()
        {
            var list = (await client.GetJsonAsync(Banks.All)).EnumerateArray()
                .ToDictionary(b => Of(b, "id").GetInt64(), b => Of(b, "bestPercent"));
            return [list[bankId], list[untested], Of(await client.GetJsonAsync(Banks.Bank(bankId)), "bestPercent")];
        }

        // A test that's still running doesn't count.
        await StartAsync(client, untested, count: 2);
        var none = await Bests();
        await TakeAsync(client, bankId, right: 2);
        await TakeAsync(client, bankId, right: 1);
        var taken = await Bests();

        Assert.All(none, best => Assert.Equal(JsonValueKind.Null, best.ValueKind));
        Assert.Equal(100, taken[0].GetInt32());
        Assert.Equal(JsonValueKind.Null, taken[1].ValueKind);
        Assert.Equal(100, taken[2].GetInt32());
    }

    private sealed class TestClock : TimeProvider
    {
        private DateTimeOffset _now = new(2026, 12, 2, 7, 0, 0, TimeSpan.Zero);

        public override DateTimeOffset GetUtcNow() => _now;

        public void Advance(TimeSpan by) => _now += by;
    }
}
