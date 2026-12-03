using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using SmartMock.Api.Sharing;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

/// <summary>Turning sharing on and off for your own bank (docs/06 sections 4.4 and 5.5).</summary>
[Collection(DatabaseCollection.Name)]
public class SharingTests(DatabaseFixture app)
{
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private static DateTime At(JsonElement element, string property) =>
        element.GetProperty(property).GetDateTime().ToUniversalTime();

    private async Task<ApiClient> SignedInAsync()
    {
        var client = app.CreateClient();
        await client.RegisterAsync();
        return client;
    }

    private async Task<(WebApplicationFactory<Program> Factory, SetClock Clock, ApiClient Client, string Email)>
        ClockedAsync()
    {
        var clock = new SetClock(SetClock.Manila(3, 10));
        var factory = app.Clocked(clock);
        var client = new ApiClient(factory);
        var email = await client.RegisterAsync();
        return (factory, clock, client, email);
    }

    private static async Task<JsonElement> ListedAsync(ApiClient client, long bankId) =>
        (await client.GetJsonAsync(Banks.All)).EnumerateArray().Single(b => b.GetProperty("id").GetInt64() == bankId);

    private static async Task AssertOffAsync(ApiClient client, long bankId)
    {
        var detail = await client.GetJsonAsync(Banks.Bank(bankId));
        Assert.False(detail.GetProperty("isShared").GetBoolean());
        Assert.Equal(JsonValueKind.Null, detail.GetProperty("share").ValueKind);
        Assert.False((await ListedAsync(client, bankId)).GetProperty("isShared").GetBoolean());
    }

    [Fact]
    public async Task Turning_sharing_on_gives_a_code_that_works_for_30_days()
    {
        var (factory, clock, client, _) = await ClockedAsync();
        await using var disposing = factory;
        using var alsoDisposing = client;
        var bankId = await client.CreateBankAsync();
        await client.CreateQuestionAsync(bankId);
        await AssertOffAsync(client, bankId);

        var share = await client.ShareAsync(bankId);

        Assert.Equal(
            ["code", "url", "since", "expiresAt", "copiesCount"], share.EnumerateObject().Select(p => p.Name));
        var code = share.Code();
        Assert.Equal(8, code.Length);
        Assert.All(code, c => Assert.Contains(c, Alphabet));
        Assert.Equal($"http://localhost:5173/s/{code}", share.GetProperty("url").GetString());
        Assert.Equal(clock.GetUtcNow().UtcDateTime, At(share, "since"));
        Assert.Equal(clock.GetUtcNow().AddDays(30).UtcDateTime, At(share, "expiresAt"));
        Assert.Equal(0, share.GetProperty("copiesCount").GetInt32());

        var detail = await client.GetJsonAsync(Banks.Bank(bankId));
        Assert.True(detail.GetProperty("isShared").GetBoolean());
        Assert.Equal(code, detail.GetProperty("share").Code());
        Assert.True((await ListedAsync(client, bankId)).GetProperty("isShared").GetBoolean());
        Assert.Equal(code, (await app.BankRowAsync(bankId))!.ShareCode);
    }

    [Fact]
    public async Task Turning_it_on_while_its_on_changes_nothing()
    {
        var (factory, clock, client, _) = await ClockedAsync();
        await using var disposing = factory;
        using var alsoDisposing = client;
        var (bankId, code) = await client.SharedBankAsync();
        var first = await client.GetJsonAsync(Banks.Bank(bankId));
        clock.Advance(TimeSpan.FromDays(2));

        var again = await client.ShareAsync(bankId);

        Assert.Equal(code, again.Code());
        Assert.Equal(At(first.GetProperty("share"), "expiresAt"), At(again, "expiresAt"));
    }

    [Fact]
    public async Task A_bank_without_ready_questions_cant_be_shared()
    {
        using var client = await SignedInAsync();
        var bankId = await client.CreateBankAsync();

        await Shares.AssertRefusedAsync(
            await client.PostAsync(Shares.Share(bankId)), HttpStatusCode.Conflict, "share_no_ready");

        var question = await client.CreateQuestionAsync(bankId);
        await app.MakeDraftAsync(question.GetProperty("id").GetInt64());
        await Shares.AssertRefusedAsync(
            await client.PostAsync(Shares.Share(bankId)), HttpStatusCode.Conflict, "share_no_ready");
        Assert.Null((await app.BankRowAsync(bankId))!.ShareCode);
    }

    [Fact]
    public async Task A_new_code_works_for_30_days_and_stops_the_old_one()
    {
        var (factory, clock, client, _) = await ClockedAsync();
        await using var disposing = factory;
        using var alsoDisposing = client;
        var (bankId, old) = await client.SharedBankAsync();
        using var ben = new ApiClient(factory);
        await ben.RegisterAsync();
        await ben.CopyAsync(old);
        clock.Advance(TimeSpan.FromDays(3));

        var response = await client.PostAsync(Shares.Renew(bankId));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var share = await ApiClient.JsonAsync(response);
        Assert.NotEqual(old, share.Code());
        Assert.Equal(clock.GetUtcNow().UtcDateTime, At(share, "since"));
        Assert.Equal(clock.GetUtcNow().AddDays(30).UtcDateTime, At(share, "expiresAt"));
        Assert.Equal(1, share.GetProperty("copiesCount").GetInt32());
        await ben.AssertDeadAsync(old);
        await ben.GetJsonAsync(Shares.Preview(share.Code()));
    }

    [Fact]
    public async Task Keep_sharing_keeps_the_code_and_moves_the_end()
    {
        var (factory, clock, client, _) = await ClockedAsync();
        await using var disposing = factory;
        using var alsoDisposing = client;
        var (bankId, code) = await client.SharedBankAsync();
        var since = clock.GetUtcNow();
        clock.Advance(TimeSpan.FromDays(10));

        var response = await client.PostAsync(Shares.Extend(bankId));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var share = await ApiClient.JsonAsync(response);
        Assert.Equal(code, share.Code());
        Assert.Equal(since.UtcDateTime, At(share, "since"));
        Assert.Equal(clock.GetUtcNow().AddDays(30).UtcDateTime, At(share, "expiresAt"));
        Assert.Equal(At(share, "expiresAt"), (await app.BankRowAsync(bankId))!.ShareExpiresAt!.Value.UtcDateTime);
    }

    [Fact]
    public async Task Turning_sharing_off_stops_the_code_at_once()
    {
        using var client = await SignedInAsync();
        var (bankId, code) = await client.SharedBankAsync();
        using var ben = await SignedInAsync();

        var response = await client.DeleteAsync(Shares.Share(bankId));

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        await ben.AssertDeadAsync(code);
        await AssertOffAsync(client, bankId);
        var row = (await app.BankRowAsync(bankId))!;
        Assert.Null(row.ShareCode);
        Assert.Null(row.ShareSince);
        Assert.Null(row.ShareExpiresAt);
        // Off already is as good as turned off.
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync(Shares.Share(bankId))).StatusCode);
    }

    [Fact]
    public async Task A_new_code_and_keep_sharing_need_sharing_to_be_on()
    {
        using var client = await SignedInAsync();
        var bankId = await client.CreateBankAsync();
        await client.CreateQuestionAsync(bankId);

        async Task AssertOffBothWaysAsync()
        {
            foreach (var path in new[] { Shares.Renew(bankId), Shares.Extend(bankId) })
            {
                await Shares.AssertRefusedAsync(await client.PostAsync(path), HttpStatusCode.Conflict, "share_off");
            }
        }

        await AssertOffBothWaysAsync();
        await client.ShareAsync(bankId);
        await client.DeleteAsync(Shares.Share(bankId));
        await AssertOffBothWaysAsync();
        Assert.Null((await app.BankRowAsync(bankId))!.ShareCode);
    }

    [Fact]
    public async Task Sharing_ends_by_itself_at_its_end_date()
    {
        var (factory, clock, client, email) = await ClockedAsync();
        await using var disposing = factory;
        using var alsoDisposing = client;
        var (bankId, code) = await client.SharedBankAsync();
        var end = clock.GetUtcNow().AddDays(30);
        using var ben = new ApiClient(factory);
        var benEmail = await ben.RegisterAsync();

        clock.Set(end.AddMinutes(-1));
        await client.LogInAsync(email);
        await ben.LogInAsync(benEmail);
        await ben.GetJsonAsync(Shares.Preview(code));
        await ben.StartSharedAsync(code);
        await ben.CopyAsync(code);
        Assert.True((await client.GetJsonAsync(Banks.Bank(bankId))).GetProperty("isShared").GetBoolean());

        clock.Set(end);

        await ben.AssertDeadAsync(code);
        await AssertOffAsync(client, bankId);
        foreach (var path in new[] { Shares.Renew(bankId), Shares.Extend(bankId) })
        {
            await Shares.AssertRefusedAsync(await client.PostAsync(path), HttpStatusCode.Conflict, "share_off");
        }

        // Turning it on again starts over, even before the clean-up has been round.
        var share = await client.ShareAsync(bankId);
        Assert.NotEqual(code, share.Code());
        Assert.Equal(0, share.GetProperty("copiesCount").GetInt32());
        Assert.Equal(end.AddDays(30).UtcDateTime, At(share, "expiresAt"));
    }

    [Fact]
    public async Task A_code_thats_taken_is_made_again()
    {
        var maker = new ListedCodes("QQQQQQ22", "QQQQQQ22", "QQQQQQ33");
        await using var factory = app.Factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services => services.AddSingleton<IShareCodeMaker>(maker)));
        using var client = new ApiClient(factory);
        await client.RegisterAsync();

        var (_, first) = await client.SharedBankAsync();
        var (_, second) = await client.SharedBankAsync();

        Assert.Equal("QQQQQQ22", first);
        Assert.Equal("QQQQQQ33", second);
    }

    [Fact]
    public async Task Another_users_bank_is_not_found()
    {
        using var ana = await SignedInAsync();
        var (bankId, code) = await ana.SharedBankAsync();
        using var ben = await SignedInAsync();
        var before = (await app.BankRowAsync(bankId))!;

        await Banks.AssertNotFoundAsync(await ben.PostAsync(Shares.Share(bankId)));
        await Banks.AssertNotFoundAsync(await ben.PostAsync(Shares.Renew(bankId)));
        await Banks.AssertNotFoundAsync(await ben.PostAsync(Shares.Extend(bankId)));
        await Banks.AssertNotFoundAsync(await ben.DeleteAsync(Shares.Share(bankId)));

        var after = (await app.BankRowAsync(bankId))!;
        Assert.Equal(code, after.ShareCode);
        Assert.Equal(before.ShareExpiresAt, after.ShareExpiresAt);
    }

    [Fact]
    public async Task Every_share_endpoint_needs_a_signed_in_user_for_now()
    {
        using var ana = await SignedInAsync();
        var (bankId, code) = await ana.SharedBankAsync();
        using var nobody = app.CreateClient();

        HttpResponseMessage[] responses =
        [
            await nobody.PostAsync(Shares.Share(bankId)),
            await nobody.PostAsync(Shares.Renew(bankId)),
            await nobody.PostAsync(Shares.Extend(bankId)),
            await nobody.DeleteAsync(Shares.Share(bankId)),
            await nobody.Http.GetAsync(Shares.Preview(code)),
            await nobody.PostAsync(Shares.Tests(code), Shares.Settings()),
            await nobody.PostAsync(Shares.Copy(code)),
        ];

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode));
        var row = (await app.BankRowAsync(bankId))!;
        Assert.Equal(code, row.ShareCode);
        Assert.Equal(0, row.CopiesCount);
    }

    [Fact]
    public async Task Changes_without_the_antiforgery_header_are_refused()
    {
        using var ana = await SignedInAsync();
        var (bankId, code) = await ana.SharedBankAsync();
        using var ben = await SignedInAsync();

        HttpResponseMessage[] responses =
        [
            await ana.PostAsync(Shares.Renew(bankId), withToken: false),
            await ana.DeleteAsync(Shares.Share(bankId), withToken: false),
            await ben.PostAsync(Shares.Tests(code), Shares.Settings(), withToken: false),
            await ben.PostAsync(Shares.Copy(code), withToken: false),
        ];

        foreach (var response in responses) Assert.Equal("antiforgery_failed", await ApiClient.CodeAsync(response));
        var row = (await app.BankRowAsync(bankId))!;
        Assert.Equal(code, row.ShareCode);
        Assert.Equal(0, row.CopiesCount);
    }

    private sealed class ListedCodes(params string[] codes) : IShareCodeMaker
    {
        private readonly Queue<string> _codes = new(codes);

        public string New() => _codes.Dequeue();
    }
}
