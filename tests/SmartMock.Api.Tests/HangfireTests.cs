using System.Text.Json;
using Hangfire;
using Hangfire.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using SmartMock.Api.Jobs;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

[Collection(DatabaseCollection.Name)]
public class HangfireTests(DatabaseFixture app)
{
    [Fact]
    public void The_shared_test_api_runs_no_job_server() =>
        Assert.DoesNotContain(app.Factory.Services.GetServices<IHostedService>(), IsHangfire);

    /// <summary>The one test that goes through Hangfire itself, with its tables in the throwaway database.</summary>
    [Fact]
    public async Task A_queued_run_is_picked_up_and_finished()
    {
        await using var factory = app.CreateFactory(runJobs: true);
        Assert.Contains(factory.Services.GetServices<IHostedService>(), IsHangfire);
        using var client = new ApiClient(factory);
        await client.RegisterAsync();
        var bank = await client.CreateBankAsync();

        var source = await client.StartTextAsync(bank);

        var status = default(JsonElement);
        for (var attempt = 0; attempt < 150; attempt++)
        {
            status = await client.GetJsonAsync(Runs.Source(source));
            if (status.GetProperty("status").GetString() is "done" or "failed") break;
            await Task.Delay(200);
        }

        Assert.Equal("done", status.GetProperty("status").GetString());
    }

    [Fact]
    public async Task The_clean_up_is_scheduled_for_three_in_the_morning_in_Manila_and_runs()
    {
        await using var factory = app.CreateFactory(runJobs: true);
        using var client = new ApiClient(factory);
        await client.RegisterAsync();
        var bankId = await client.CreateBankAsync();
        await client.CreateQuestionAsync(bankId, Attempts.TrueFalse());
        var left = await client.StartAsync(Attempts.Settings(bankId));
        await app.QueryAsync(db => db.Attempts.Where(a => a.Id == left)
            .ExecuteUpdateAsync(changes => changes.SetProperty(a => a.StartedAt, DateTimeOffset.UtcNow.AddDays(-2))));

        using var connection = factory.Services.GetRequiredService<JobStorage>().GetConnection();
        var job = Assert.Single(connection.GetRecurringJobs());
        Assert.Equal(ScheduledJobs.CleanUp, job.Id);
        Assert.Equal("0 3 * * *", job.Cron);
        Assert.Equal("Asia/Manila", job.TimeZoneId);

        factory.Services.GetRequiredService<IRecurringJobManager>().Trigger(ScheduledJobs.CleanUp);
        for (var attempt = 0; attempt < 150 && await app.AttemptRowAsync(left) is not null; attempt++)
        {
            await Task.Delay(200);
        }

        Assert.Null(await app.AttemptRowAsync(left));
    }

    private static bool IsHangfire(IHostedService service) =>
        service.GetType().Namespace == typeof(IBackgroundJobClient).Namespace;
}
