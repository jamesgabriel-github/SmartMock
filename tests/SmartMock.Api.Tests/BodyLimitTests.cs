using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SmartMock.Api.Data;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

/// <summary>The body limits on a guest's calls (docs/06 section 4.5) for a body that doesn't announce its size. Only
/// a real server counts the bytes as they arrive, so these run on one, over plain HTTP.</summary>
[Collection(DatabaseCollection.Name)]
public class BodyLimitTests(DatabaseFixture app)
{
    [Fact]
    public async Task A_huge_body_sent_in_pieces_is_turned_down()
    {
        // Development, so the cookies work over plain HTTP.
        await using var factory = app.Factory.WithWebHostBuilder(builder => builder.UseEnvironment("Development"));
        factory.UseKestrel(0);
        factory.StartServer();
        await AssertOnThrowawayDatabaseAsync(factory.Services);
        var address = factory.Services.GetRequiredService<IServer>()
            .Features.Get<IServerAddressesFeature>()!.Addresses.First();

        using var owner = new ApiClient(new HttpClient { BaseAddress = new Uri(address) });
        await owner.RegisterAsync();
        var bankId = await owner.CreateBankAsync();
        await owner.CreateQuestionAsync(bankId, Attempts.Enumeration("Name the three branches."));
        var code = (await owner.ShareAsync(bankId)).Code();

        using var guest = new ApiClient(new HttpClient { BaseAddress = new Uri(address) });
        var settings = Shares.Settings(1, "practice", "text");
        var started = await guest.PostAsync(Shares.Tests(code), settings);
        Assert.Equal(HttpStatusCode.Created, started.StatusCode);
        var id = (await ApiClient.JsonAsync(started)).GetProperty("guestTestId").GetString();
        var test = $"/api/shared/{code}/guest-tests/{id}";

        // JSON content doesn't say how long it is, so it goes in chunks.
        var bigStart = new Dictionary<string, object?>(settings) { ["padding"] = new string('a', 17 * 1024) };
        await AssertTurnedDownAsync(await guest.PostAsync(Shares.Tests(code), bigStart));
        await AssertTurnedDownAsync(
            await guest.PostAsync($"{test}/check", new { position = 1, text = new string('a', 17 * 1024) }));
        await AssertTurnedDownAsync(
            await guest.PostAsync($"{test}/submit", new { answers = Array.Empty<object>(), padding = new string('a', 257 * 1024) }));

        // The test is still open.
        var submitted = await guest.PostAsync($"{test}/submit", new { answers = Array.Empty<object>(), timedOut = false });
        Assert.Equal(HttpStatusCode.OK, submitted.StatusCode);
    }

    private static async Task AssertTurnedDownAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("validation_failed", await ApiClient.CodeAsync(response));
    }

    /// <summary>Development reads the developer's own settings, so make sure they didn't win.</summary>
    private static async Task AssertOnThrowawayDatabaseAsync(IServiceProvider services)
    {
        await using var scope = services.CreateAsyncScope();
        var database = scope.ServiceProvider.GetRequiredService<AppDbContext>().Database;
        Assert.StartsWith("smartmock_test_", database.GetDbConnection().Database);
    }
}
