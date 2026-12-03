using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

/// <summary>The "in a row" counter of Practice mode and the best run saved with the test (docs/06 section
/// 4.2).</summary>
[Collection(DatabaseCollection.Name)]
public class InARowTests(DatabaseFixture app)
{
    private const int Enumeration = 3;

    private static JsonElement Of(JsonElement element, string name) => element.GetProperty(name);

    private static (int Now, int Best) Run(JsonElement check) =>
        (Of(check, "inARow").GetInt32(), Of(check, "bestRun").GetInt32());

    private static object True(int position) => new { position, text = "True" };

    private static object False(int position) => new { position, text = "False" };

    private static object Listed(params string[] items) => new { position = Enumeration, items };

    /// <summary>A test of six questions in this order: two true or false, an enumeration of three items, and
    /// three more true or false. The clock moves on before every call, so each has its own time.</summary>
    private async Task<Test> StartAsync(string mode = "practice")
    {
        var clock = new SetClock(SetClock.Manila(10, 12));
        var factory = app.Factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services => services.AddSingleton<TimeProvider>(clock)));
        var client = new ApiClient(factory);
        await client.RegisterAsync();
        var bankId = await client.CreateBankAsync();
        object[] questions =
        [
            Attempts.TrueFalse("Question 1."),
            Attempts.TrueFalse("Question 2."),
            Attempts.Enumeration(),
            Attempts.TrueFalse("Question 4."),
            Attempts.TrueFalse("Question 5."),
            Attempts.TrueFalse("Question 6."),
        ];
        foreach (var question in questions)
        {
            // Unshuffled tests take questions oldest first.
            clock.Advance(TimeSpan.FromSeconds(1));
            await client.CreateQuestionAsync(bankId, question);
        }

        var id = await client.StartAsync(Attempts.Settings(bankId, count: 6, mode: mode));
        return new Test(factory, clock, client, id);
    }

    private sealed record Test(
        WebApplicationFactory<Program> Factory, SetClock Clock, ApiClient Client, long Id) : IAsyncDisposable
    {
        public Task<JsonElement> CheckAsync(object answer)
        {
            Clock.Advance(TimeSpan.FromSeconds(5));
            return Client.CheckAsync(Id, answer);
        }

        public async Task<JsonElement> SubmitAsync(params object[] answers)
        {
            Clock.Advance(TimeSpan.FromSeconds(5));
            var response = await Client.PostAsync(Attempts.Submit(Id), new { answers, timedOut = false });
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            return await ApiClient.JsonAsync(response);
        }

        public async ValueTask DisposeAsync()
        {
            Client.Dispose();
            await Factory.DisposeAsync();
        }
    }

    [Fact]
    public async Task A_partly_right_enumeration_ends_a_run_in_the_middle()
    {
        await using var test = await StartAsync();

        var runs = new List<(int, int)>
        {
            Run(await test.CheckAsync(True(1))),
            Run(await test.CheckAsync(True(2))),
            Run(await test.CheckAsync(Listed("Executive", "Judicial"))),
            Run(await test.CheckAsync(True(4))),
            Run(await test.CheckAsync(True(5))),
            Run(await test.CheckAsync(True(6))),
        };
        var result = await test.SubmitAsync();

        Assert.Equal([(1, 1), (2, 2), (0, 2), (1, 2), (2, 2), (3, 3)], runs);
        Assert.Equal(3, Of(result, "bestRun").GetInt32());
        Assert.Equal(3, (await app.AttemptRowAsync(test.Id))!.BestRun);
    }

    [Fact]
    public async Task A_fully_right_enumeration_adds_to_the_run()
    {
        await using var test = await StartAsync();

        await test.CheckAsync(True(1));
        var check = await test.CheckAsync(Listed("judicial", "executive", "legislative"));

        Assert.Equal((2, 2), Run(check));
    }

    [Fact]
    public async Task A_wrong_answer_resets_the_run_and_the_best_is_kept()
    {
        await using var test = await StartAsync();

        await test.CheckAsync(True(1));
        await test.CheckAsync(True(2));
        var wrong = await test.CheckAsync(False(4));
        var after = await test.CheckAsync(True(5));
        var result = await test.SubmitAsync();

        Assert.Equal((0, 2), Run(wrong));
        Assert.Equal((1, 2), Run(after));
        Assert.Equal(2, Of(result, "bestRun").GetInt32());
    }

    [Fact]
    public async Task The_run_follows_the_order_checked_not_the_order_of_the_questions()
    {
        await using var test = await StartAsync();

        // In question order these would be right, wrong, right, right: a best run of 2.
        await test.CheckAsync(True(6));
        await test.CheckAsync(True(1));
        await test.CheckAsync(True(5));
        var wrong = await test.CheckAsync(False(2));
        var result = await test.SubmitAsync();

        Assert.Equal((0, 3), Run(wrong));
        Assert.Equal(3, Of(result, "bestRun").GetInt32());
    }

    [Fact]
    public async Task A_refresh_gets_the_run_back_with_each_checked_answer()
    {
        await using var test = await StartAsync();
        await test.CheckAsync(True(5));
        await test.CheckAsync(True(4));
        await test.CheckAsync(False(1));
        await test.CheckAsync(True(2));

        var running = await test.Client.GetJsonAsync(Attempts.Running(test.Id));

        Assert.Equal(1, Of(running, "inARow").GetInt32());
        var runs = Of(running, "items").EnumerateArray()
            .Where(item => Of(item, "check").ValueKind == JsonValueKind.Object)
            .Select(item => (Of(item, "position").GetInt32(), Run(Of(item, "check"))));
        // As each stood when it was checked.
        Assert.Equal([(1, (0, 2)), (2, (1, 2)), (4, (2, 2)), (5, (1, 1))], runs);
    }

    [Fact]
    public async Task Answers_that_were_never_checked_do_not_count()
    {
        await using var test = await StartAsync();
        await test.CheckAsync(True(1));

        // Right, but only graded by the submit.
        var result = await test.SubmitAsync(True(2), True(4), True(5), True(6));

        Assert.Equal(1, Of(result, "bestRun").GetInt32());
    }

    [Fact]
    public async Task A_practice_test_with_nothing_checked_has_a_best_run_of_0()
    {
        await using var test = await StartAsync();

        var result = await test.SubmitAsync(True(1), True(2));

        Assert.Equal(0, Of(result, "bestRun").GetInt32());
    }

    [Fact]
    public async Task An_exam_has_no_run()
    {
        await using var test = await StartAsync(mode: "exam");

        var result = await test.SubmitAsync(True(1), True(2));

        Assert.Equal(JsonValueKind.Null, Of(result, "bestRun").ValueKind);
        Assert.Null((await app.AttemptRowAsync(test.Id))!.BestRun);
    }
}
