using System.Net;
using System.Text.Json;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

/// <summary>From Filipino notes to a graded test: the drafts are marked Filipino, so their answers can be typed
/// with the other spelling (docs/06 section 4.2).</summary>
[Collection(DatabaseCollection.Name)]
public class FilipinoGradingTests(DatabaseFixture app)
{
    private const string Notes =
        "Ang potosintesis ay ang proseso ng paggawa ng pagkain ng mga halaman. " +
        "Normalisasyon ang tawag sa proseso ng pag-aayos ng datos upang mabawasan ang pag-uulit.";

    [Fact]
    public async Task Either_spelling_is_right_in_your_own_test()
    {
        using var client = app.CreateClient();
        var bank = await FilipinoBankAsync(client);

        var test = await client.StartTestAsync(Attempts.Settings(bank, count: 2, style: "identification"));
        var id = test.GetProperty("attemptId").GetInt64();

        var checkedFirst = await client.CheckAsync(id, new { position = 1, text = "photosynthesis" });
        AssertRight(checkedFirst, "typo");
        var submitted = await client.PostAsync(
            Attempts.Submit(id), new { answers = new[] { new { position = 2, text = "normalization" } } });

        Assert.Equal(HttpStatusCode.OK, submitted.StatusCode);
        var result = await ApiClient.JsonAsync(submitted);
        Assert.Equal(100, result.GetProperty("percent").GetInt32());
        AssertRight(result.GetProperty("items")[1], "exact");
    }

    [Fact]
    public async Task Either_spelling_is_right_in_a_guests_test()
    {
        using var owner = app.CreateClient();
        var code = (await owner.ShareAsync(await FilipinoBankAsync(owner))).Code();
        // Its own API, so this guest's calls don't count against the other guest tests.
        await using var factory = app.CreateFactory(runJobs: false);
        using var guest = new ApiClient(factory);

        var settings = Shares.Settings(count: 2);
        settings["style"] = "identification";
        var started = await guest.StartSharedAsync(code, settings);
        var test = $"/api/shared/{code}/guest-tests/{started.GetProperty("guestTestId").GetString()}";

        var checkedFirst = await guest.PostAsync($"{test}/check", new { position = 1, text = "photosynthesis" });
        var submitted = await guest.PostAsync(
            $"{test}/submit", new { answers = new[] { new { position = 2, text = "normalization" } } });

        Assert.Equal(HttpStatusCode.OK, checkedFirst.StatusCode);
        AssertRight(await ApiClient.JsonAsync(checkedFirst), "typo");
        Assert.Equal(HttpStatusCode.OK, submitted.StatusCode);
        AssertRight((await ApiClient.JsonAsync(submitted)).GetProperty("items")[1], "exact");
    }

    /// <summary>A signed-up user's bank of the two questions made from the notes, both Ready.</summary>
    private async Task<long> FilipinoBankAsync(ApiClient client)
    {
        await client.RegisterAsync();
        var bank = await client.CreateBankAsync();
        var source = await client.StartTextAsync(bank, Notes);
        var done = await app.FinishAsync(client, source);
        var questions = done.GetProperty("result").GetProperty("questions");
        Assert.Equal(
            ["potosintesis", "normalisasyon"],
            questions.EnumerateArray().Select(q => q.GetProperty("answer").GetString()!.ToLowerInvariant()));

        await client.PostAsync(Runs.Drafts(source), new { indexes = new[] { 0, 1 } });
        var ready = await client.PostAsync(Banks.MarkAllReady(bank));
        Assert.Equal(HttpStatusCode.OK, ready.StatusCode);
        return bank;
    }

    private static void AssertRight(JsonElement graded, string matchedBy)
    {
        Assert.Equal(1, graded.GetProperty("score").GetDecimal());
        Assert.Equal(matchedBy, graded.GetProperty("matchedBy").GetString());
    }
}
