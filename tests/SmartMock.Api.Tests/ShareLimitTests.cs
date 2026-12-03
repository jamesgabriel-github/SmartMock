using System.Net;
using Microsoft.AspNetCore.Mvc.Testing;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

/// <summary>The wrong-code limit (docs/06 section 4.4) and the share rate limits (section 9), for signed-in users.
/// Guests, counted by IP address, are in <see cref="GuestTests"/>.</summary>
[Collection(DatabaseCollection.Name)]
public class ShareLimitTests(DatabaseFixture app)
{
    /// <summary>A shared bank, someone to guess at codes, and a clock the test moves.</summary>
    private sealed record Scene(
        WebApplicationFactory<Program> Factory,
        SetClock Clock,
        ApiClient Owner,
        ApiClient Guesser,
        long BankId,
        string Code) : IAsyncDisposable
    {
        public async ValueTask DisposeAsync()
        {
            Owner.Dispose();
            Guesser.Dispose();
            await Factory.DisposeAsync();
        }
    }

    private async Task<Scene> SetUpAsync()
    {
        var clock = new SetClock(SetClock.Manila(3, 10));
        var factory = app.Clocked(clock);
        var owner = new ApiClient(factory);
        await owner.RegisterAsync();
        var (bankId, code) = await owner.SharedBankAsync();
        var guesser = new ApiClient(factory);
        await guesser.RegisterAsync();
        return new Scene(factory, clock, owner, guesser, bankId, code);
    }

    private static async Task GuessAsync(ApiClient client, int times, int from = 0)
    {
        for (var guess = from; guess < from + times; guess++)
        {
            await Shares.AssertRefusedAsync(
                await client.Http.GetAsync(Shares.Preview(Shares.Wrong(guess))),
                HttpStatusCode.NotFound,
                "share_not_found");
        }
    }

    private static async Task AssertBlockedAsync(HttpResponseMessage response, int seconds)
    {
        await Shares.AssertRefusedAsync(response, HttpStatusCode.TooManyRequests, "share_tries_used");
        Assert.Equal(TimeSpan.FromSeconds(seconds), response.Headers.RetryAfter?.Delta);
    }

    [Fact]
    public async Task After_20_wrong_codes_even_the_right_one_is_refused()
    {
        await using var scene = await SetUpAsync();
        await GuessAsync(scene.Guesser, 20);

        await AssertBlockedAsync(await scene.Guesser.Http.GetAsync(Shares.Preview(scene.Code)), 3600);
        await AssertBlockedAsync(await scene.Guesser.PostAsync(Shares.Tests(scene.Code), Shares.Settings()), 3600);
        await AssertBlockedAsync(await scene.Guesser.PostAsync(Shares.Copy(scene.Code)), 3600);
        // Not even something that can't be a code gets another answer.
        await AssertBlockedAsync(await scene.Guesser.Http.GetAsync(Shares.Preview("nope")), 3600);
        Assert.Equal(0, (await app.BankRowAsync(scene.BankId))!.CopiesCount);

        // Counted by account: someone else on the same address isn't held back, and the owner's own pages work.
        using var other = new ApiClient(scene.Factory);
        await other.RegisterAsync();
        await other.GetJsonAsync(Shares.Preview(scene.Code));
        await scene.Owner.ShareAsync(scene.BankId);
    }

    [Fact]
    public async Task Wrong_codes_count_on_every_share_endpoint()
    {
        await using var scene = await SetUpAsync();
        // Three calls each: preview, new test and copy.
        for (var guess = 0; guess < 5; guess++) await scene.Guesser.AssertDeadAsync(Shares.Wrong(guess));
        await GuessAsync(scene.Guesser, 5, from: 100);

        await AssertBlockedAsync(await scene.Guesser.Http.GetAsync(Shares.Preview(scene.Code)), 3600);
    }

    [Fact]
    public async Task Badly_formed_codes_dont_count()
    {
        await using var scene = await SetUpAsync();
        for (var guess = 0; guess < 25; guess++)
        {
            await Shares.AssertRefusedAsync(
                await scene.Guesser.Http.GetAsync(Shares.Preview($"K7QX4M{guess}0")),
                HttpStatusCode.NotFound,
                "share_not_found");
        }

        await GuessAsync(scene.Guesser, 19);

        await scene.Guesser.GetJsonAsync(Shares.Preview(scene.Code));
    }

    [Fact]
    public async Task The_block_lifts_after_an_hour()
    {
        await using var scene = await SetUpAsync();
        await GuessAsync(scene.Guesser, 20);

        scene.Clock.Advance(TimeSpan.FromMinutes(59));
        // Trying while blocked doesn't make the wait longer.
        await AssertBlockedAsync(await scene.Guesser.Http.GetAsync(Shares.Preview(Shares.Wrong(30))), 60);

        scene.Clock.Advance(TimeSpan.FromMinutes(1));
        await scene.Guesser.GetJsonAsync(Shares.Preview(scene.Code));
        // And the count starts again.
        await GuessAsync(scene.Guesser, 19, from: 40);
        await scene.Guesser.GetJsonAsync(Shares.Preview(scene.Code));
    }

    [Fact]
    public async Task Only_wrong_codes_within_an_hour_add_up()
    {
        await using var scene = await SetUpAsync();
        await GuessAsync(scene.Guesser, 19);
        scene.Clock.Advance(TimeSpan.FromMinutes(60));

        await GuessAsync(scene.Guesser, 19, from: 19);
        await scene.Guesser.GetJsonAsync(Shares.Preview(scene.Code));

        scene.Clock.Advance(TimeSpan.FromMinutes(59));
        await GuessAsync(scene.Guesser, 1, from: 38);
        await AssertBlockedAsync(await scene.Guesser.Http.GetAsync(Shares.Preview(scene.Code)), 3600);
    }

    [Fact]
    public async Task Guesses_sent_all_at_once_get_no_extra_answers()
    {
        await using var scene = await SetUpAsync();

        var responses = await Task.WhenAll(
            Enumerable.Range(0, 40).Select(guess => scene.Guesser.Http.GetAsync(Shares.Preview(Shares.Wrong(guess)))));

        Assert.Equal(20, responses.Count(r => r.StatusCode == HttpStatusCode.NotFound));
        Assert.Equal(20, responses.Count(r => r.StatusCode == HttpStatusCode.TooManyRequests));
    }

    [Theory]
    [InlineData("preview", 60)]
    [InlineData("tests", 10)]
    [InlineData("copy", 10)]
    public async Task Each_share_endpoint_has_a_rate_limit(string call, int allowed)
    {
        await using var scene = await SetUpAsync();
        Task<HttpResponseMessage> CallAsync() => call switch
        {
            "preview" => scene.Guesser.Http.GetAsync(Shares.Preview(scene.Code)),
            "tests" => scene.Guesser.PostAsync(Shares.Tests(scene.Code), Shares.Settings()),
            _ => scene.Guesser.PostAsync(Shares.Copy(scene.Code)),
        };
        for (var made = 0; made < allowed; made++) Assert.True((await CallAsync()).IsSuccessStatusCode);

        var response = await CallAsync();

        await Shares.AssertRefusedAsync(response, HttpStatusCode.TooManyRequests, "rate_limited");
        Assert.True(response.Headers.RetryAfter?.Delta > TimeSpan.Zero);
    }
}
