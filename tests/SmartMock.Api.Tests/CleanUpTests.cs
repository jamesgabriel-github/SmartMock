using System.Net;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SmartMock.Api.Jobs;
using SmartMock.Api.Sources;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

/// <summary>The daily job (docs/06 section 5.3).</summary>
[Collection(DatabaseCollection.Name)]
public class CleanUpTests(DatabaseFixture app)
{
    private static readonly TimeSpan Moment = TimeSpan.FromSeconds(1);

    /// <summary>The API with a clock the test moves by hand, and a user signed in to it.</summary>
    private async Task<(WebApplicationFactory<Program> Factory, TestClock Clock, ApiClient Client)> ClockedAsync()
    {
        var clock = new TestClock();
        var factory = app.Factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services => services.AddSingleton<TimeProvider>(clock)));
        var client = new ApiClient(factory);
        await client.RegisterAsync();
        return (factory, clock, client);
    }

    private static async Task CleanUpAsync(WebApplicationFactory<Program> factory)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<CleanUpJob>().RunAsync(CancellationToken.None);
    }

    private static async Task<long> BankAsync(ApiClient client)
    {
        var bankId = await client.CreateBankAsync();
        await client.CreateQuestionAsync(bankId, Attempts.TrueFalse());
        return bankId;
    }

    private Task<int> AnswerCountAsync(long attemptId) =>
        app.QueryAsync(db => db.AttemptAnswers.CountAsync(a => a.AttemptId == attemptId));

    [Fact]
    public async Task A_test_left_unfinished_goes_after_a_day()
    {
        var (factory, clock, client) = await ClockedAsync();
        await using var _ = factory;
        using var disposing = client;
        var bankId = await BankAsync(client);
        var finished = await client.StartAsync(Attempts.Settings(bankId, mode: "exam"));
        await client.SubmitAsync(finished);
        var left = await client.StartAsync(Attempts.Settings(bankId));
        clock.Advance(TimeSpan.FromHours(1));
        var later = await client.StartAsync(Attempts.Settings(bankId));

        // Exactly a day old isn't older than a day.
        clock.Advance(TimeSpan.FromHours(23));
        await CleanUpAsync(factory);
        Assert.NotNull(await app.AttemptRowAsync(left));

        clock.Advance(Moment);
        await CleanUpAsync(factory);

        Assert.Null(await app.AttemptRowAsync(left));
        Assert.Equal(0, await AnswerCountAsync(left));
        Assert.NotNull(await app.AttemptRowAsync(later));
        Assert.NotNull(await app.AttemptRowAsync(finished));
        Assert.Equal(1, await AnswerCountAsync(finished));
    }

    [Fact]
    public async Task A_source_that_was_never_saved_goes_after_a_week()
    {
        var (factory, clock, client) = await ClockedAsync();
        await using var _ = factory;
        using var disposing = client;
        var bankId = await client.CreateBankAsync();
        var done = await client.StartTextAsync(bankId);
        await app.RunJobAsync(done);
        // Still queued, with its upload waiting: what a crash would leave behind.
        var stuck = await Runs.StartedAsync(await client.UploadAsync(bankId, "notes.txt", Runs.Utf8(Documents.Lesson)));
        Assert.True(File.Exists(app.UploadPath(stuck)));

        var saved = await client.StartTextAsync(bankId);
        await app.RunJobAsync(saved);
        var response = await client.PostAsync(Runs.Drafts(saved), new { indexes = new[] { 0 } });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        clock.Advance(TimeSpan.FromDays(1));
        var recent = await client.StartTextAsync(bankId);

        // Exactly a week old isn't older than a week.
        clock.Advance(TimeSpan.FromDays(6));
        await CleanUpAsync(factory);
        Assert.NotNull(await app.SourceRowAsync(done));

        clock.Advance(Moment);
        await CleanUpAsync(factory);

        Assert.Null(await app.SourceRowAsync(done));
        Assert.Null(await app.SourceRowAsync(stuck));
        Assert.False(File.Exists(app.UploadPath(stuck)));
        Assert.NotNull(await app.SourceRowAsync(recent));
        Assert.NotNull(await app.SourceRowAsync(saved));
        Assert.Equal(
            1,
            await app.QueryAsync(db => db.Questions.CountAsync(q => q.BankId == bankId && q.SourceId == saved)));
    }

    [Fact]
    public async Task Sharing_whose_time_is_up_is_turned_off()
    {
        var (factory, clock, client) = await ClockedAsync();
        await using var _ = factory;
        using var disposing = client;
        var (ended, _) = await client.SharedBankAsync();
        clock.Advance(TimeSpan.FromHours(1));
        var (live, code) = await client.SharedBankAsync();

        // To the moment before the first one ends, an hour and a moment before the second.
        clock.Advance(TimeSpan.FromDays(30) - TimeSpan.FromHours(1) - Moment);
        await CleanUpAsync(factory);
        Assert.NotNull((await app.BankRowAsync(ended))!.ShareCode);

        clock.Advance(Moment);
        await CleanUpAsync(factory);

        var off = (await app.BankRowAsync(ended))!;
        Assert.Null(off.ShareCode);
        Assert.Null(off.ShareSince);
        Assert.Null(off.ShareExpiresAt);
        var on = (await app.BankRowAsync(live))!;
        Assert.Equal(code, on.ShareCode);
        Assert.NotNull(on.ShareSince);
        Assert.NotNull(on.ShareExpiresAt);
    }

    [Fact]
    public async Task Cleaning_up_with_nothing_old_is_fine()
    {
        var (factory, _, client) = await ClockedAsync();
        await using var disposing = factory;
        using var alsoDisposing = client;

        await CleanUpAsync(factory);
        await CleanUpAsync(factory);
    }

    private sealed class TestClock : TimeProvider
    {
        // Behind the real clock, so a run here finds nothing of the other tests' old enough to delete.
        private DateTimeOffset _now = new(2026, 1, 5, 7, 0, 0, TimeSpan.Zero);

        public override DateTimeOffset GetUtcNow() => _now;

        public void Advance(TimeSpan by) => _now += by;
    }
}
