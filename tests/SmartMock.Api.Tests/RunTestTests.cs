using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

/// <summary>A running test: reading it again, checking, submitting and leaving (docs/06 section 5.4).</summary>
[Collection(DatabaseCollection.Name)]
public class RunTestTests(DatabaseFixture app)
{
    private async Task<ApiClient> SignedInAsync()
    {
        var client = app.CreateClient();
        await client.RegisterAsync();
        return client;
    }

    private static long Id(JsonElement element) => element.GetProperty("id").GetInt64();

    private static List<string> Names(JsonElement element) => element.EnumerateObject().Select(p => p.Name).ToList();

    private static List<string> Strings(JsonElement array) => array.EnumerateArray().Select(e => e.GetString()!).ToList();

    private static List<JsonElement> Items(JsonElement test) => test.GetProperty("items").EnumerateArray().ToList();

    private static JsonElement Of(JsonElement element, string name) => element.GetProperty(name);

    /// <summary>A bank with one question of each way a test can run, oldest first: multiple choice,
    /// identification, enumeration and true or false.</summary>
    private static async Task<long> BankAsync(ApiClient client)
    {
        var bankId = await client.CreateBankAsync();
        await client.CreateQuestionAsync(bankId, Banks.Objective(explanation: "He was sworn in at Malolos."));
        await client.CreateQuestionAsync(bankId, new
        {
            format = "objective",
            prompt = "Who wrote Noli Me Tangere?",
            answer = "José Rizal",
            acceptedAnswers = new[] { "Pepe" },
        });
        await client.CreateQuestionAsync(bankId, Attempts.Enumeration());
        await client.CreateQuestionAsync(bankId, Attempts.TrueFalse());
        return bankId;
    }

    private static async Task<long> StartAsync(ApiClient client, string mode = "practice", int? timerMinutes = null) =>
        await client.StartAsync(Attempts.Settings(await BankAsync(client), count: 4, mode: mode, timerMinutes: timerMinutes));

    /// <summary>The index of the right option of the first question.</summary>
    private async Task<int> RightChoiceAsync(long id)
    {
        var answer = (await app.AttemptRowAsync(id))!.Answers[0];
        return answer.Choices.IndexOf(answer.Answer);
    }

    [Fact]
    public async Task A_check_grades_the_answer_and_says_what_was_right()
    {
        using var client = await SignedInAsync();
        var id = await StartAsync(client);
        var right = await RightChoiceAsync(id);

        var check = await client.CheckAsync(id, new { position = 1, choice = right });

        Assert.Equal(
            ["position", "score", "hit", "total", "matchedBy", "correctAnswer", "correctItems", "explanation",
                "sourceExcerpt", "inARow", "bestRun", "response"],
            Names(check));
        Assert.Equal(1, Of(check, "score").GetDecimal());
        Assert.Equal("Emilio Aguinaldo", Of(check, "correctAnswer").GetString());
        Assert.Equal("He was sworn in at Malolos.", Of(check, "explanation").GetString());
        Assert.Equal(JsonValueKind.Null, Of(check, "matchedBy").ValueKind);
        Assert.Equal(0, Of(check, "inARow").GetInt32());
        Assert.Equal(right, Of(Of(check, "response"), "choice").GetInt32());

        var row = (await app.AttemptRowAsync(id))!;
        Assert.Equal(1, row.Answers[0].Score);
        Assert.NotNull(row.Answers[0].CheckedAt);
        Assert.Null(row.FinishedAt);
        Assert.Null(row.Answers[1].Score);
    }

    [Fact]
    public async Task Each_way_of_running_is_checked()
    {
        using var client = await SignedInAsync();
        var id = await StartAsync(client);
        var wrong = (await RightChoiceAsync(id) + 1) % 4;

        var choice = await client.CheckAsync(id, new { position = 1, choice = wrong });
        var typed = await client.CheckAsync(id, new { position = 2, text = " pepe " });
        var listed = await client.CheckAsync(id, new { position = 3, items = new[] { "judicial", "", "Executive", "extra" } });
        var picked = await client.CheckAsync(id, new { position = 4, text = "False" });

        Assert.Equal(0, Of(choice, "score").GetDecimal());
        Assert.Equal(1, Of(typed, "score").GetDecimal());
        Assert.Equal("alternate", Of(typed, "matchedBy").GetString());
        Assert.Equal("pepe", Of(Of(typed, "response"), "text").GetString());
        Assert.Equal(0.67m, Of(listed, "score").GetDecimal());
        Assert.Equal(2, Of(listed, "hit").GetInt32());
        Assert.Equal(3, Of(listed, "total").GetInt32());
        Assert.Equal(["Executive", "Legislative", "Judicial"], Strings(Of(listed, "correctItems")));
        // One for each expected item.
        Assert.Equal(["judicial", "", "Executive"], Strings(Of(Of(listed, "response"), "items")));
        Assert.Equal(0, Of(picked, "score").GetDecimal());
        Assert.Equal("True", Of(picked, "correctAnswer").GetString());
    }

    [Fact]
    public async Task A_refresh_carries_on_with_the_checked_answers_only()
    {
        using var client = await SignedInAsync();
        var bankId = await BankAsync(client);
        var id = await client.StartAsync(Attempts.Settings(bankId, count: 4));
        await client.CheckAsync(id, new { position = 2, text = "jose rizal" });

        var response = await client.Http.GetAsync(Attempts.Running(id));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var text = await response.Content.ReadAsStringAsync();
        var test = JsonDocument.Parse(text).RootElement;
        Assert.Equal(id, Of(test, "attemptId").GetInt64());
        Assert.Equal(bankId, Of(test, "bankId").GetInt64());
        var items = Items(test);
        Assert.Equal([1, 2, 3, 4], items.Select(i => Of(i, "position").GetInt32()));
        Assert.Equal("exact", Of(Of(items[1], "check"), "matchedBy").GetString());
        Assert.Equal("José Rizal", Of(Of(items[1], "check"), "correctAnswer").GetString());
        Assert.Equal("jose rizal", Of(Of(Of(items[1], "check"), "response"), "text").GetString());
        Assert.All(new[] { items[0], items[2], items[3] }, i => Assert.Equal(JsonValueKind.Null, Of(i, "check").ValueKind));
        // Nothing about the questions that aren't checked yet.
        Assert.DoesNotContain("Executive", text);
        Assert.DoesNotContain("Malolos", text);
    }

    [Fact]
    public async Task A_test_outlives_its_bank_and_is_graded_from_its_copy()
    {
        using var client = await SignedInAsync();
        var bankId = await client.CreateBankAsync();
        var question = await client.CreateQuestionAsync(bankId);
        var id = await client.StartAsync(Attempts.Settings(bankId, style: "identification"));
        var edited = await client.PutAsync(Banks.Question(Id(question)), Banks.Objective(answer: "Manuel Quezon"));
        Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync(Banks.Bank(bankId))).StatusCode);

        var test = await client.GetJsonAsync(Attempts.Running(id));
        var check = await client.CheckAsync(id, new { position = 1, text = "Emilio Aguinaldo" });

        Assert.Equal(JsonValueKind.Null, Of(test, "bankId").ValueKind);
        Assert.Equal("Philippine History", Of(test, "bankName").GetString());
        Assert.Equal(1, Of(check, "score").GetDecimal());
        Assert.Equal("Emilio Aguinaldo", Of(check, "correctAnswer").GetString());
    }

    [Theory]
    [InlineData("""{ "position": 1 }""")]
    [InlineData("""{ "position": 1, "choice": 4 }""")]
    [InlineData("""{ "position": 1, "choice": -1 }""")]
    [InlineData("""{ "position": 1, "text": "Emilio Aguinaldo" }""")]
    [InlineData("""{ "position": 2, "text": "   " }""")]
    [InlineData("""{ "position": 3, "items": ["", " ", null] }""")]
    [InlineData("""{ "position": 3 }""")]
    [InlineData("""{ "position": 4, "text": "Maybe" }""")]
    public async Task Nothing_to_grade_is_refused(string body)
    {
        using var client = await SignedInAsync();
        var id = await StartAsync(client);

        var response = await client.PostAsync(Attempts.Check(id), JsonSerializer.Deserialize<JsonElement>(body));

        await Banks.AssertInvalidAsync(response, "answer", "answer_empty");
        Assert.All((await app.AttemptRowAsync(id))!.Answers, a => Assert.Null(a.CheckedAt));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(5)]
    [InlineData(null)]
    public async Task A_question_that_is_not_in_the_test_is_refused(int? position)
    {
        using var client = await SignedInAsync();
        var id = await StartAsync(client);

        var response = await client.PostAsync(Attempts.Check(id), new { position, text = "True" });

        await Banks.AssertInvalidAsync(response, "position", "position_invalid");
    }

    [Fact]
    public async Task An_answer_is_checked_only_once()
    {
        using var client = await SignedInAsync();
        var id = await StartAsync(client);
        await client.CheckAsync(id, new { position = 2, text = "wrong" });

        var again = await client.PostAsync(Attempts.Check(id), new { position = 2, text = "José Rizal" });

        Assert.Equal(HttpStatusCode.Conflict, again.StatusCode);
        Assert.Equal("already_checked", await ApiClient.CodeAsync(again));
        Assert.Equal("wrong", (await app.AttemptRowAsync(id))!.Answers[1].ResponseText);
    }

    [Fact]
    public async Task A_double_tap_checks_once()
    {
        using var client = await SignedInAsync();
        var id = await StartAsync(client);
        var answer = new { position = 4, text = "True" };

        var responses = await Task.WhenAll(
            Enumerable.Range(0, 4).Select(_ => client.PostAsync(Attempts.Check(id), answer)));

        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.OK);
        foreach (var refused in responses.Where(r => r.StatusCode != HttpStatusCode.OK))
        {
            Assert.Equal("already_checked", await ApiClient.CodeAsync(refused));
        }
    }

    [Fact]
    public async Task Exam_answers_are_not_checked_one_by_one()
    {
        using var client = await SignedInAsync();
        var id = await StartAsync(client, mode: "exam");

        var response = await client.PostAsync(Attempts.Check(id), new { position = 4, text = "True" });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("not_practice", await ApiClient.CodeAsync(response));
    }

    [Fact]
    public async Task A_submit_grades_everything_and_finishes_the_test()
    {
        using var client = await SignedInAsync();
        var id = await StartAsync(client, mode: "exam");

        await client.SubmitAsync(
            id,
            // Without a timer, nothing can time out.
            timedOut: true,
            new { position = 1, choice = await RightChoiceAsync(id) },
            new { position = 3, items = new[] { "Legislative", "Executive" } },
            new { position = 4, text = "True" },
            new { position = 9, text = "no such question" });

        var row = (await app.AttemptRowAsync(id))!;
        Assert.NotNull(row.FinishedAt);
        Assert.False(row.TimedOut);
        Assert.Equal(2.67m, row.Score);
        Assert.Equal(67, row.Percent);
        Assert.Null(row.BestRun);
        Assert.Equal([1, 0, 0.67m, 1], row.Answers.Select(a => a.Score!.Value));
        Assert.Null(row.Answers[1].ResponseText);
        Assert.Equal(2, row.Answers[2].Hit);
        Assert.All(row.Answers, a => Assert.Null(a.CheckedAt));
    }

    [Fact]
    public async Task A_submit_keeps_the_answers_already_checked()
    {
        using var client = await SignedInAsync();
        var id = await StartAsync(client);
        await client.CheckAsync(id, new { position = 4, text = "False" });

        await client.SubmitAsync(id, answers: [new { position = 4, text = "True" }, new { position = 2, text = "Pepe" }]);

        var row = (await app.AttemptRowAsync(id))!;
        Assert.Equal("False", row.Answers[3].ResponseText);
        Assert.Equal(0, row.Answers[3].Score);
        Assert.Equal(1, row.Answers[1].Score);
        Assert.Equal(1, row.Score);
        Assert.Equal(25, row.Percent);
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("""{ "answers": null }""")]
    [InlineData("""{ "answers": [null, {}, { "position": 1, "choice": 9 }] }""")]
    public async Task A_submit_is_accepted_with_no_answers(string body)
    {
        using var client = await SignedInAsync();
        var id = await StartAsync(client, mode: "exam");

        var response = await client.PostAsync(Attempts.Submit(id), JsonSerializer.Deserialize<JsonElement>(body));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var row = (await app.AttemptRowAsync(id))!;
        Assert.Equal(0, row.Score);
        Assert.Equal(0, row.Percent);
        Assert.Equal(0, row.Answers[2].Hit);
        Assert.Equal(3, row.Answers[2].Total);
    }

    [Fact]
    public async Task Two_submits_at_once_finish_the_test_once()
    {
        using var client = await SignedInAsync();
        var id = await StartAsync(client, mode: "exam");
        var body = new { answers = new[] { new { position = 4, text = "True" } }, timedOut = false };

        var responses = await Task.WhenAll(
            Enumerable.Range(0, 4).Select(_ => client.PostAsync(Attempts.Submit(id), body)));

        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.OK);
        foreach (var refused in responses.Where(r => r.StatusCode != HttpStatusCode.OK))
        {
            Assert.Equal("already_finished", await ApiClient.CodeAsync(refused));
        }

        Assert.Equal(1, (await app.AttemptRowAsync(id))!.Score);
    }

    [Fact]
    public async Task A_finished_test_cannot_be_taken_changed_or_left()
    {
        using var client = await SignedInAsync();
        var id = await StartAsync(client);
        await client.SubmitAsync(id);
        var finished = (await app.AttemptRowAsync(id))!.FinishedAt;

        HttpResponseMessage[] responses =
        [
            await client.Http.GetAsync(Attempts.Running(id)),
            await client.PostAsync(Attempts.Check(id), new { position = 4, text = "True" }),
            await client.PostAsync(Attempts.Submit(id), new { answers = Array.Empty<object>(), timedOut = false }),
            await client.DeleteAsync(Attempts.Attempt(id)),
        ];

        foreach (var response in responses)
        {
            Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
            Assert.Equal("already_finished", await ApiClient.CodeAsync(response));
        }

        Assert.Equal(finished, (await app.AttemptRowAsync(id))!.FinishedAt);
    }

    [Fact]
    public async Task Leaving_deletes_the_unfinished_test()
    {
        using var client = await SignedInAsync();
        var id = await StartAsync(client);
        await client.CheckAsync(id, new { position = 4, text = "True" });

        var response = await client.DeleteAsync(Attempts.Attempt(id));

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Null(await app.AttemptRowAsync(id));
        Assert.False(await app.QueryAsync(db => db.AttemptAnswers.AnyAsync(a => a.AttemptId == id)));
        await Banks.AssertNotFoundAsync(await client.DeleteAsync(Attempts.Attempt(id)));
    }

    [Fact]
    public async Task Another_users_test_is_not_found()
    {
        using var ana = await SignedInAsync();
        using var ben = await SignedInAsync();
        var id = await StartAsync(ana);

        await Banks.AssertNotFoundAsync(await ben.Http.GetAsync(Attempts.Running(id)));
        await Banks.AssertNotFoundAsync(await ben.PostAsync(Attempts.Check(id), new { position = 4, text = "True" }));
        await Banks.AssertNotFoundAsync(await ben.PostAsync(Attempts.Submit(id), new { timedOut = false }));
        await Banks.AssertNotFoundAsync(await ben.DeleteAsync(Attempts.Attempt(id)));

        var row = (await app.AttemptRowAsync(id))!;
        Assert.Null(row.FinishedAt);
        Assert.All(row.Answers, a => Assert.Null(a.CheckedAt));

        // Nor does a finished one say that it's finished.
        await ana.SubmitAsync(id);
        await Banks.AssertNotFoundAsync(await ben.Http.GetAsync(Attempts.Running(id)));
        await Banks.AssertNotFoundAsync(await ben.DeleteAsync(Attempts.Attempt(id)));
    }

    [Fact]
    public async Task Signed_out_gets_401()
    {
        using var client = app.CreateClient();

        HttpResponseMessage[] responses =
        [
            await client.Http.GetAsync(Attempts.Running(1)),
            await client.PostAsync(Attempts.Check(1), new { position = 1 }),
            await client.PostAsync(Attempts.Submit(1), new { timedOut = false }),
            await client.DeleteAsync(Attempts.Attempt(1)),
        ];

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode));
    }

    [Fact]
    public async Task Checking_submitting_and_leaving_need_the_antiforgery_header()
    {
        using var client = await SignedInAsync();
        var id = await StartAsync(client);

        HttpResponseMessage[] responses =
        [
            await client.PostAsync(Attempts.Check(id), new { position = 4, text = "True" }, withToken: false),
            await client.PostAsync(Attempts.Submit(id), new { timedOut = false }, withToken: false),
            await client.DeleteAsync(Attempts.Attempt(id), withToken: false),
        ];

        foreach (var response in responses) Assert.Equal("antiforgery_failed", await ApiClient.CodeAsync(response));
    }

    [Fact]
    public async Task No_answer_is_checked_after_the_deadline_but_a_submit_is_accepted()
    {
        var clock = new TestClock();
        await using var factory = app.Factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services => services.AddSingleton<TimeProvider>(clock)));
        using var client = new ApiClient(factory);
        await client.RegisterAsync();
        // Two of a kind: with the clock standing still, both questions have the same age.
        var bankId = await client.CreateBankAsync();
        await client.CreateQuestionAsync(bankId, Attempts.TrueFalse("The sun is a star."));
        await client.CreateQuestionAsync(bankId, Attempts.TrueFalse("A whale is a mammal."));
        var id = await client.StartAsync(Attempts.Settings(bankId, count: 2, timerMinutes: 5));

        // The 30 seconds of grace are for an answer already on its way.
        clock.Advance(TimeSpan.FromSeconds(5 * 60 + 30));
        await client.CheckAsync(id, new { position = 1, text = "True" });
        clock.Advance(TimeSpan.FromSeconds(1));
        var late = await client.PostAsync(Attempts.Check(id), new { position = 2, text = "True" });
        var test = await client.GetJsonAsync(Attempts.Running(id));
        await client.SubmitAsync(id, answers: new { position = 2, text = "True" });

        Assert.Equal(HttpStatusCode.Conflict, late.StatusCode);
        Assert.Equal("time_up", await ApiClient.CodeAsync(late));
        Assert.Equal(0, Of(test, "secondsLeft").GetInt32());
        var row = (await app.AttemptRowAsync(id))!;
        // Past the deadline by the server's clock, whatever the client said.
        Assert.True(row.TimedOut);
        Assert.Equal(2, row.Score);
    }

    [Fact]
    public async Task The_client_can_say_the_timer_ran_out()
    {
        using var client = await SignedInAsync();
        var id = await StartAsync(client, timerMinutes: 5);

        await client.SubmitAsync(id, timedOut: true);

        Assert.True((await app.AttemptRowAsync(id))!.TimedOut);
    }

    private sealed class TestClock : TimeProvider
    {
        private DateTimeOffset _now = new(2026, 12, 2, 7, 0, 0, TimeSpan.Zero);

        public override DateTimeOffset GetUtcNow() => _now;

        public void Advance(TimeSpan by) => _now += by;
    }
}
