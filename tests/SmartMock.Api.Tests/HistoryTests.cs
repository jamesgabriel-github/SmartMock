using System.Globalization;
using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SmartMock.Api.Data;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

/// <summary>The list of finished tests (docs/06 section 5.4).</summary>
[Collection(DatabaseCollection.Name)]
public class HistoryTests(DatabaseFixture app)
{
    private async Task<ApiClient> SignedInAsync()
    {
        var client = app.CreateClient();
        await client.RegisterAsync();
        return client;
    }

    private static JsonElement Of(JsonElement element, string name) => element.GetProperty(name);

    private static List<JsonElement> Items(JsonElement page) => Of(page, "items").EnumerateArray().ToList();

    private static List<long> Ids(JsonElement page) => Items(page).Select(row => Of(row, "id").GetInt64()).ToList();

    private static long? Next(JsonElement page) =>
        Of(page, "nextBefore") is { ValueKind: JsonValueKind.Number } next ? next.GetInt64() : null;

    private static Task<JsonElement> HistoryAsync(ApiClient client, string query = "") =>
        client.GetJsonAsync(Attempts.All + query);

    /// <summary>A bank with one true-or-false question, whose answer is True.</summary>
    private static async Task<long> BankAsync(ApiClient client, string name = "Philippine History")
    {
        var bankId = await client.CreateBankAsync(name);
        await client.CreateQuestionAsync(bankId, Attempts.TrueFalse());
        return bankId;
    }

    private static Task<long> StartAsync(ApiClient client, long bankId, string mode = "exam") =>
        client.StartAsync(Attempts.Settings(bankId, mode: mode));

    private static async Task<long> TakeAsync(ApiClient client, long bankId)
    {
        var id = await StartAsync(client, bankId);
        await client.SubmitAsync(id);
        return id;
    }

    /// <summary>The API with a clock the test moves by hand.</summary>
    private (WebApplicationFactory<Program> Factory, TestClock Clock) Clocked()
    {
        var clock = new TestClock();
        var factory = app.Factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services => services.AddSingleton<TimeProvider>(clock)));
        return (factory, clock);
    }

    [Fact]
    public async Task A_new_account_has_an_empty_history()
    {
        using var client = await SignedInAsync();

        var page = await HistoryAsync(client);

        Assert.Empty(Items(page));
        Assert.Null(Next(page));
    }

    [Fact]
    public async Task A_row_has_the_test_as_it_finished()
    {
        var (factory, clock) = Clocked();
        await using var _ = factory;
        using var client = new ApiClient(factory);
        await client.RegisterAsync();
        var bankId = await BankAsync(client);
        var id = await StartAsync(client, bankId, mode: "practice");
        clock.Advance(TimeSpan.FromMinutes(3));
        await client.SubmitAsync(id, answers: new { position = 1, text = "True" });
        var bank = (await app.BankRowAsync(bankId))!;

        var row = Assert.Single(Items(await HistoryAsync(client)));

        Assert.Equal(
            ["id", "bankName", "hue", "mode", "questionCount", "percent", "passed", "finishedAt"],
            row.EnumerateObject().Select(p => p.Name));
        Assert.Equal(id, Of(row, "id").GetInt64());
        Assert.Equal("Philippine History", Of(row, "bankName").GetString());
        Assert.Equal(bank.Hue, Of(row, "hue").GetInt32());
        Assert.Equal("practice", Of(row, "mode").GetString());
        Assert.Equal(1, Of(row, "questionCount").GetInt32());
        Assert.Equal(100, Of(row, "percent").GetInt32());
        Assert.True(Of(row, "passed").GetBoolean());
        Assert.EndsWith("Z", Of(row, "finishedAt").GetString());
        Assert.Equal(
            clock.GetUtcNow(),
            DateTimeOffset.Parse(Of(row, "finishedAt").GetString()!, CultureInfo.InvariantCulture));
    }

    [Theory]
    [InlineData(100, true)]
    [InlineData(75, true)]
    [InlineData(74, false)]
    [InlineData(0, false)]
    public async Task Passed_follows_the_pass_mark(int percent, bool passed)
    {
        using var client = await SignedInAsync();
        var id = await TakeAsync(client, await BankAsync(client));
        await app.QueryAsync(db => db.Attempts.Where(a => a.Id == id)
            .ExecuteUpdateAsync(changes => changes.SetProperty(a => a.Percent, percent)));

        var row = Assert.Single(Items(await HistoryAsync(client)));

        Assert.Equal(passed, Of(row, "passed").GetBoolean());
    }

    [Fact]
    public async Task The_latest_finished_test_comes_first_and_running_ones_stay_out()
    {
        var (factory, clock) = Clocked();
        await using var _ = factory;
        using var client = new ApiClient(factory);
        await client.RegisterAsync();
        var bankId = await BankAsync(client);
        var startedFirst = await StartAsync(client, bankId);
        clock.Advance(TimeSpan.FromMinutes(1));
        var startedSecond = await StartAsync(client, bankId);
        await StartAsync(client, bankId);

        clock.Advance(TimeSpan.FromMinutes(1));
        await client.SubmitAsync(startedSecond);
        clock.Advance(TimeSpan.FromMinutes(1));
        await client.SubmitAsync(startedFirst);

        Assert.Equal([startedFirst, startedSecond], Ids(await HistoryAsync(client)));
    }

    [Fact]
    public async Task Pages_hold_twenty_tests()
    {
        var (factory, clock) = Clocked();
        await using var _ = factory;
        using var client = new ApiClient(factory);
        await client.RegisterAsync();
        var bankId = await BankAsync(client);
        var taken = new List<long>();
        for (var i = 0; i < 21; i++)
        {
            clock.Advance(TimeSpan.FromMinutes(1));
            taken.Add(await TakeAsync(client, bankId));
        }

        taken.Reverse();

        var first = await HistoryAsync(client);
        var second = await HistoryAsync(client, $"?before={Next(first)}");

        Assert.Equal(taken.Take(20), Ids(first));
        Assert.Equal(taken[19], Next(first));
        Assert.Equal(taken.Skip(20), Ids(second));
        Assert.Null(Next(second));

        // A page that ends exactly at the last test says there's no more.
        Assert.Null(Next(await HistoryAsync(client, $"?before={taken[0]}&limit=20")));
    }

    [Fact]
    public async Task Tests_that_finished_at_the_same_moment_are_each_listed_once()
    {
        var (factory, _) = Clocked();
        await using var disposing = factory;
        using var client = new ApiClient(factory);
        await client.RegisterAsync();
        var bankId = await BankAsync(client);
        var taken = new List<long> { await TakeAsync(client, bankId) };
        taken.Add(await TakeAsync(client, bankId));
        taken.Add(await TakeAsync(client, bankId));
        taken.Reverse();

        var listed = new List<long>();
        var query = "?limit=1";
        while (true)
        {
            var page = await HistoryAsync(client, query);
            listed.AddRange(Ids(page));
            if (Next(page) is not { } next || listed.Count > taken.Count) break;
            query = $"?limit=1&before={next}";
        }

        Assert.Equal(taken, listed);
    }

    [Theory]
    [InlineData(-5, 1)]
    [InlineData(0, 1)]
    [InlineData(30, 30)]
    [InlineData(500, 50)]
    public async Task The_page_size_is_kept_within_bounds(int limit, int rows)
    {
        using var client = app.CreateClient();
        var email = await client.RegisterAsync();
        var userId = await app.UserIdAsync(email);
        await app.QueryAsync(db =>
        {
            db.Attempts.AddRange(Enumerable.Range(1, 51).Select(minute => new Attempt
            {
                UserId = userId,
                BankName = "Philippine History",
                QuestionCount = 1,
                StartedAt = DateTimeOffset.UtcNow.AddMinutes(-minute - 1),
                FinishedAt = DateTimeOffset.UtcNow.AddMinutes(-minute),
                Score = 1,
                Percent = 100,
            }));
            return db.SaveChangesAsync();
        });

        var page = await HistoryAsync(client, $"?limit={limit}");

        Assert.Equal(rows, Items(page).Count);
    }

    [Fact]
    public async Task A_test_stays_listed_when_its_bank_is_deleted()
    {
        using var client = await SignedInAsync();
        var bankId = await BankAsync(client, "Biology");
        var id = await TakeAsync(client, bankId);
        await client.DeleteAsync(Banks.Bank(bankId));

        var row = Assert.Single(Items(await HistoryAsync(client)));

        Assert.Equal(id, Of(row, "id").GetInt64());
        Assert.Equal("Biology", Of(row, "bankName").GetString());
    }

    [Fact]
    public async Task Nobody_sees_another_users_tests()
    {
        using var ana = await SignedInAsync();
        using var ben = await SignedInAsync();
        var anas = await TakeAsync(ana, await BankAsync(ana));
        var bens = await TakeAsync(ben, await BankAsync(ben));

        Assert.Equal([anas], Ids(await HistoryAsync(ana)));
        Assert.Equal([bens], Ids(await HistoryAsync(ben)));
        await Banks.AssertNotFoundAsync(await ben.Http.GetAsync($"{Attempts.All}?before={anas}"));
    }

    [Fact]
    public async Task A_page_cant_carry_on_after_a_test_that_isnt_in_the_history()
    {
        using var client = await SignedInAsync();
        var running = await StartAsync(client, await BankAsync(client));

        await Banks.AssertNotFoundAsync(await client.Http.GetAsync($"{Attempts.All}?before={running}"));
        await Banks.AssertNotFoundAsync(await client.Http.GetAsync($"{Attempts.All}?before={running + 1000}"));
    }

    [Theory]
    [InlineData("?before=last")]
    [InlineData("?limit=all")]
    public async Task A_page_asked_for_in_words_is_refused(string query)
    {
        using var client = await SignedInAsync();

        var response = await client.Http.GetAsync(Attempts.All + query);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("validation_failed", await ApiClient.CodeAsync(response));
    }

    [Fact]
    public async Task Signed_out_gets_401()
    {
        using var client = app.CreateClient();

        var response = await client.Http.GetAsync(Attempts.All);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    private sealed class TestClock : TimeProvider
    {
        private DateTimeOffset _now = new(2026, 12, 2, 7, 0, 0, TimeSpan.Zero);

        public override DateTimeOffset GetUtcNow() => _now;

        public void Advance(TimeSpan by) => _now += by;
    }
}
