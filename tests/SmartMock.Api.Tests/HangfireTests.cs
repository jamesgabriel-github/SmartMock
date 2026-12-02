using System.Text.Json;
using Hangfire;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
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

    private static bool IsHangfire(IHostedService service) =>
        service.GetType().Namespace == typeof(IBackgroundJobClient).Namespace;
}
