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

/// <summary>GET /api/me/progress (docs/06 section 4.3): the streak, the 7-day chart, the recent average and the
/// latest test, with days counted in the Philippines.</summary>
[Collection(DatabaseCollection.Name)]
public class ProgressTests(DatabaseFixture app)
{
    private const string Path = "/api/me/progress";

    private static JsonElement Of(JsonElement element, string name) => element.GetProperty(name);

    private static int Days(JsonElement progress) => Of(Of(progress, "streak"), "days").GetInt32();

    private static bool Studied(JsonElement progress) => Of(Of(progress, "streak"), "studiedToday").GetBoolean();

    private static List<JsonElement> Week(JsonElement progress) => Of(progress, "last7Days").EnumerateArray().ToList();

    private static List<string> Dates(JsonElement progress) =>
        Week(progress).Select(day => Of(day, "date").GetString()!).ToList();

    private static List<int> Answered(JsonElement progress) =>
        Week(progress).Select(day => Of(day, "answered").GetInt32()).ToList();

    private static Task<JsonElement> ProgressAsync(ApiClient client) => client.GetJsonAsync(Path);

    /// <summary>A signed-in user of an API whose clock the test sets.</summary>
    /// <param name="day">The day of December it is, at noon in Manila, when they sign up.</param>
    private async Task<Student> StudentAsync(int day = 10)
    {
        var clock = new SetClock(SetClock.Manila(day, 12));
        var factory = app.Factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services => services.AddSingleton<TimeProvider>(clock)));
        var client = new ApiClient(factory);
        var userId = await app.UserIdAsync(await client.RegisterAsync());
        return new Student(factory, clock, client, userId);
    }

    private sealed record Student(
        WebApplicationFactory<Program> Factory, SetClock Clock, ApiClient Client, Guid UserId) : IAsyncDisposable
    {
        public async ValueTask DisposeAsync()
        {
            Client.Dispose();
            await Factory.DisposeAsync();
        }
    }

    /// <summary>Writes a test straight into the database, so it can have finished at any time.</summary>
    private async Task<long> SeedAsync(Guid userId, DateTimeOffset? finished, int questions = 1, int percent = 100)
    {
        var attempt = new Attempt
        {
            UserId = userId,
            BankName = "Philippine History",
            QuestionCount = questions,
            StartedAt = (finished ?? SetClock.Manila(10, 11)).AddMinutes(-5).ToUniversalTime(),
            FinishedAt = finished?.ToUniversalTime(),
            Score = finished is null ? null : questions,
            Percent = finished is null ? null : percent,
        };
        await app.QueryAsync(db =>
        {
            db.Attempts.Add(attempt);
            return db.SaveChangesAsync();
        });
        return attempt.Id;
    }

    [Fact]
    public async Task A_new_account_has_no_progress_yet()
    {
        await using var student = await StudentAsync();

        var progress = await ProgressAsync(student.Client);

        Assert.Equal(
            ["today", "streak", "last7Days", "answeredLast7Days", "recentAverage", "lastAttempt"],
            progress.EnumerateObject().Select(p => p.Name));
        Assert.Equal("2026-12-10", Of(progress, "today").GetString());
        Assert.Equal(0, Days(progress));
        Assert.False(Studied(progress));
        Assert.Equal(
            ["2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10"],
            Dates(progress));
        Assert.Equal([0, 0, 0, 0, 0, 0, 0], Answered(progress));
        Assert.Equal(0, Of(progress, "answeredLast7Days").GetInt32());
        Assert.Equal(JsonValueKind.Null, Of(Of(progress, "recentAverage"), "percent").ValueKind);
        Assert.Equal(0, Of(Of(progress, "recentAverage"), "tests").GetInt32());
        Assert.Equal(JsonValueKind.Null, Of(progress, "lastAttempt").ValueKind);
    }

    [Fact]
    public async Task A_streak_crosses_midnight_in_the_Philippines()
    {
        await using var student = await StudentAsync();
        var bankId = await student.Client.CreateBankAsync();
        await student.Client.CreateQuestionAsync(bankId, Attempts.TrueFalse());

        // 11:30 PM and 12:30 AM in Manila are both December 8 in UTC.
        foreach (var time in new[] { SetClock.Manila(8, 23, 30), SetClock.Manila(9, 0, 30) })
        {
            student.Clock.Set(time);
            var id = await student.Client.StartAsync(Attempts.Settings(bankId));
            await student.Client.SubmitAsync(id);
        }

        var progress = await ProgressAsync(student.Client);

        Assert.Equal("2026-12-09", Of(progress, "today").GetString());
        Assert.Equal(2, Days(progress));
        Assert.True(Studied(progress));
        Assert.Equal([0, 0, 0, 0, 0, 1, 1], Answered(progress));
    }

    [Fact]
    public async Task No_test_yet_today_keeps_the_streak_from_yesterday()
    {
        await using var student = await StudentAsync();
        await SeedAsync(student.UserId, SetClock.Manila(8, 20));
        await SeedAsync(student.UserId, SetClock.Manila(9, 7));
        await SeedAsync(student.UserId, SetClock.Manila(9, 21));

        student.Clock.Set(SetClock.Manila(10, 23, 59));
        var evening = await ProgressAsync(student.Client);
        student.Clock.Set(SetClock.Manila(11, 0));
        var nextDay = await ProgressAsync(student.Client);

        Assert.Equal(2, Days(evening));
        Assert.False(Studied(evening));
        // A whole day went by without a test.
        Assert.Equal(0, Days(nextDay));
    }

    [Fact]
    public async Task A_day_without_a_test_starts_the_streak_again()
    {
        await using var student = await StudentAsync();
        await SeedAsync(student.UserId, SetClock.Manila(6, 9));
        await SeedAsync(student.UserId, SetClock.Manila(7, 9));
        // Nothing on December 8.
        await SeedAsync(student.UserId, SetClock.Manila(9, 9));
        await SeedAsync(student.UserId, SetClock.Manila(10, 9));

        var progress = await ProgressAsync(student.Client);

        Assert.Equal(2, Days(progress));
        Assert.True(Studied(progress));
    }

    [Fact]
    public async Task A_streak_can_be_longer_than_the_chart()
    {
        // Signed up on the day itself: a login doesn't last the 20 days from the usual start.
        await using var student = await StudentAsync(day: 30);
        for (var day = 1; day <= 30; day++) await SeedAsync(student.UserId, SetClock.Manila(day, 9));

        var progress = await ProgressAsync(student.Client);

        Assert.Equal(30, Days(progress));
        Assert.Equal(7, Week(progress).Count);
        Assert.Equal(7, Of(progress, "answeredLast7Days").GetInt32());
    }

    [Fact]
    public async Task The_chart_adds_up_the_questions_of_each_of_the_last_seven_days()
    {
        await using var student = await StudentAsync();
        // The first moment of the oldest day, and the last one before it.
        await SeedAsync(student.UserId, SetClock.Manila(4, 0), questions: 3);
        await SeedAsync(student.UserId, SetClock.Manila(3, 23, 59), questions: 50);
        await SeedAsync(student.UserId, SetClock.Manila(7, 8), questions: 10);
        await SeedAsync(student.UserId, SetClock.Manila(7, 22), questions: 5);
        await SeedAsync(student.UserId, SetClock.Manila(10, 11), questions: 2);

        var progress = await ProgressAsync(student.Client);

        Assert.Equal([3, 0, 0, 15, 0, 0, 2], Answered(progress));
        Assert.Equal(20, Of(progress, "answeredLast7Days").GetInt32());
    }

    [Fact]
    public async Task Unfinished_tests_never_count()
    {
        await using var student = await StudentAsync();
        await SeedAsync(student.UserId, finished: null, questions: 20);

        var progress = await ProgressAsync(student.Client);

        Assert.Equal(0, Days(progress));
        Assert.False(Studied(progress));
        Assert.Equal(0, Of(progress, "answeredLast7Days").GetInt32());
        Assert.Equal(0, Of(Of(progress, "recentAverage"), "tests").GetInt32());
        Assert.Equal(JsonValueKind.Null, Of(progress, "lastAttempt").ValueKind);
    }

    [Theory]
    [InlineData(new[] { 80 }, 80, 1)]
    [InlineData(new[] { 66, 67 }, 67, 2)]
    // Only the latest five of these six.
    [InlineData(new[] { 0, 100, 90, 80, 70, 61 }, 80, 5)]
    public async Task The_average_covers_the_last_five_tests(int[] oldestFirst, int percent, int tests)
    {
        await using var student = await StudentAsync();
        for (var index = 0; index < oldestFirst.Length; index++)
        {
            await SeedAsync(student.UserId, SetClock.Manila(1 + index, 9), percent: oldestFirst[index]);
        }

        var average = Of(await ProgressAsync(student.Client), "recentAverage");

        Assert.Equal(percent, Of(average, "percent").GetInt32());
        Assert.Equal(tests, Of(average, "tests").GetInt32());
    }

    [Fact]
    public async Task The_last_attempt_is_the_latest_one_finished()
    {
        await using var student = await StudentAsync();
        var bankId = await student.Client.CreateBankAsync("Biology");
        await student.Client.CreateQuestionAsync(bankId, Attempts.TrueFalse());
        var first = await student.Client.StartAsync(Attempts.Settings(bankId));
        student.Clock.Advance(TimeSpan.FromMinutes(1));
        var second = await student.Client.StartAsync(Attempts.Settings(bankId));
        student.Clock.Advance(TimeSpan.FromMinutes(1));
        await student.Client.SubmitAsync(second);
        student.Clock.Advance(TimeSpan.FromMinutes(1));
        // Started first, finished last.
        await student.Client.SubmitAsync(first, answers: new { position = 1, text = "True" });
        var bank = (await app.BankRowAsync(bankId))!;

        var last = Of(await ProgressAsync(student.Client), "lastAttempt");

        Assert.Equal(
            ["attemptId", "bankId", "bankName", "hue", "finishedAt", "percent"],
            last.EnumerateObject().Select(p => p.Name));
        Assert.Equal(first, Of(last, "attemptId").GetInt64());
        Assert.Equal(bankId, Of(last, "bankId").GetInt64());
        Assert.Equal("Biology", Of(last, "bankName").GetString());
        Assert.Equal(bank.Hue, Of(last, "hue").GetInt32());
        Assert.Equal(100, Of(last, "percent").GetInt32());
        Assert.EndsWith("Z", Of(last, "finishedAt").GetString());
        Assert.Equal(
            student.Clock.GetUtcNow(),
            DateTimeOffset.Parse(Of(last, "finishedAt").GetString()!, CultureInfo.InvariantCulture));
    }

    [Fact]
    public async Task A_deleted_bank_leaves_the_progress_but_no_bank_to_go_back_to()
    {
        await using var student = await StudentAsync();
        var bankId = await student.Client.CreateBankAsync("Biology");
        await student.Client.CreateQuestionAsync(bankId, Attempts.TrueFalse());
        await student.Client.SubmitAsync(await student.Client.StartAsync(Attempts.Settings(bankId)));
        await student.Client.DeleteAsync(Banks.Bank(bankId));

        var progress = await ProgressAsync(student.Client);

        Assert.Equal(1, Days(progress));
        Assert.Equal(JsonValueKind.Null, Of(Of(progress, "lastAttempt"), "bankId").ValueKind);
        Assert.Equal("Biology", Of(Of(progress, "lastAttempt"), "bankName").GetString());
    }

    [Fact]
    public async Task Someone_elses_bank_is_not_a_bank_to_go_back_to()
    {
        await using var student = await StudentAsync();
        using var other = app.CreateClient();
        await other.RegisterAsync();
        var theirs = await other.CreateBankAsync();
        var id = await SeedAsync(student.UserId, SetClock.Manila(10, 9));
        // As a test from a shared bank will be.
        await app.QueryAsync(db => db.Attempts.Where(a => a.Id == id)
            .ExecuteUpdateAsync(changes => changes.SetProperty(a => a.BankId, theirs)));

        var last = Of(await ProgressAsync(student.Client), "lastAttempt");

        Assert.Equal(JsonValueKind.Null, Of(last, "bankId").ValueKind);
    }

    [Fact]
    public async Task Another_users_tests_never_count()
    {
        await using var student = await StudentAsync();
        using var other = app.CreateClient();
        var otherId = await app.UserIdAsync(await other.RegisterAsync());
        await SeedAsync(otherId, SetClock.Manila(9, 9), questions: 30, percent: 10);
        await SeedAsync(otherId, SetClock.Manila(10, 9), questions: 30, percent: 10);
        var own = await SeedAsync(student.UserId, SetClock.Manila(10, 8), questions: 4, percent: 90);

        var progress = await ProgressAsync(student.Client);

        Assert.Equal(1, Days(progress));
        Assert.Equal([0, 0, 0, 0, 0, 0, 4], Answered(progress));
        Assert.Equal(90, Of(Of(progress, "recentAverage"), "percent").GetInt32());
        Assert.Equal(own, Of(Of(progress, "lastAttempt"), "attemptId").GetInt64());
    }

    [Fact]
    public async Task Signed_out_gets_401()
    {
        using var client = app.CreateClient();

        var response = await client.Http.GetAsync(Path);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
