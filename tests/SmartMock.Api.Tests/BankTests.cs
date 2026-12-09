using System.Net;
using Microsoft.EntityFrameworkCore;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

[Collection(DatabaseCollection.Name)]
public class BankTests(DatabaseFixture app)
{
    private async Task<ApiClient> SignedInAsync()
    {
        var client = app.CreateClient();
        await client.RegisterAsync();
        return client;
    }

    [Fact]
    public async Task Creates_a_bank_with_its_summary()
    {
        using var client = await SignedInAsync();

        var response = await client.PostAsync(Banks.All, new { name = "  Earth Science  " });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var bank = await ApiClient.JsonAsync(response);
        Assert.Equal("Earth Science", bank.GetProperty("name").GetString());
        Assert.Equal(0, bank.GetProperty("hue").GetInt32());
        Assert.Equal(0, bank.GetProperty("readyCount").GetInt32());
        Assert.Equal(0, bank.GetProperty("draftCount").GetInt32());
        Assert.Equal(System.Text.Json.JsonValueKind.Null, bank.GetProperty("bestPercent").ValueKind);
        Assert.False(bank.GetProperty("isShared").GetBoolean());
        Assert.Equal(System.Text.Json.JsonValueKind.Null, bank.GetProperty("copiedFrom").ValueKind);
        Assert.EndsWith("Z", bank.GetProperty("createdAt").GetString());
    }

    [Fact]
    public async Task Hues_go_round_the_five_highlighters()
    {
        using var client = await SignedInAsync();
        var hues = new List<int>();

        for (var i = 1; i <= 6; i++)
        {
            var id = await client.CreateBankAsync($"Bank {i}");
            hues.Add((await app.BankRowAsync(id))!.Hue);
        }

        Assert.Equal([0, 1, 2, 3, 4, 0], hues);
    }

    [Fact]
    public async Task Lists_only_your_banks_newest_first_with_their_counts()
    {
        using var ana = await SignedInAsync();
        using var ben = await SignedInAsync();
        var first = await ana.CreateBankAsync("First");
        var second = await ana.CreateBankAsync("Second");
        await ben.CreateBankAsync("Ben's");
        await ana.CreateQuestionAsync(first);
        var draft = await ana.CreateQuestionAsync(first);
        await app.MakeDraftAsync(draft.GetProperty("id").GetInt64());

        var banks = (await ana.GetJsonAsync(Banks.All)).EnumerateArray().ToList();

        Assert.Equal([second, first], banks.Select(b => b.GetProperty("id").GetInt64()));
        Assert.Equal(1, banks[1].GetProperty("readyCount").GetInt32());
        Assert.Equal(1, banks[1].GetProperty("draftCount").GetInt32());
    }

    [Fact]
    public async Task One_bank_comes_with_its_share_code_which_is_off()
    {
        using var client = await SignedInAsync();
        var id = await client.CreateBankAsync("Biology");

        var bank = await client.GetJsonAsync(Banks.Bank(id));

        Assert.Equal("Biology", bank.GetProperty("name").GetString());
        Assert.Equal(System.Text.Json.JsonValueKind.Null, bank.GetProperty("share").ValueKind);
    }

    [Fact]
    public async Task Renames_a_bank_and_keeps_its_hue()
    {
        using var client = await SignedInAsync();
        await client.CreateBankAsync();
        var id = await client.CreateBankAsync("Old name");

        var response = await client.PatchAsync(Banks.Bank(id), new { name = " New name " });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var bank = await ApiClient.JsonAsync(response);
        Assert.Equal("New name", bank.GetProperty("name").GetString());
        Assert.Equal(1, bank.GetProperty("hue").GetInt32());
        Assert.Equal("New name", (await app.BankRowAsync(id))!.Name);
    }

    [Theory]
    [InlineData(null, "bank_name_required")]
    [InlineData("", "bank_name_required")]
    [InlineData("   ", "bank_name_required")]
    [InlineData("long", "bank_name_too_long")]
    public async Task Refuses_a_name_that_is_blank_or_too_long(string? sent, string code)
    {
        using var client = await SignedInAsync();
        var id = await client.CreateBankAsync("Kept");
        var name = sent == "long" ? new string('a', 101) : sent;

        await Banks.AssertInvalidAsync(await client.PostAsync(Banks.All, new { name }), "name", code);
        await Banks.AssertInvalidAsync(await client.PatchAsync(Banks.Bank(id), new { name }), "name", code);

        Assert.Single((await client.GetJsonAsync(Banks.All)).EnumerateArray());
        Assert.Equal("Kept", (await app.BankRowAsync(id))!.Name);
    }

    [Fact]
    public async Task Accepts_a_name_of_100_characters()
    {
        using var client = await SignedInAsync();

        var response = await client.PostAsync(Banks.All, new { name = new string('a', 100) });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    [Fact]
    public async Task Deleting_a_bank_deletes_its_questions()
    {
        using var client = await SignedInAsync();
        var id = await client.CreateBankAsync();
        var question = await client.CreateQuestionAsync(id);

        var response = await client.DeleteAsync(Banks.Bank(id));

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Null(await app.BankRowAsync(id));
        Assert.Null(await app.QuestionRowAsync(question.GetProperty("id").GetInt64()));
        await Banks.AssertNotFoundAsync(await client.Http.GetAsync(Banks.Bank(id)));
        await Banks.AssertNotFoundAsync(await client.DeleteAsync(Banks.Bank(id)));
    }

    [Fact]
    public async Task Another_users_bank_is_not_found_and_stays_as_it_was()
    {
        using var ana = await SignedInAsync();
        using var ben = await SignedInAsync();
        var id = await ana.CreateBankAsync("Ana's bank");
        var question = (await ana.CreateQuestionAsync(id)).GetProperty("id").GetInt64();
        await app.MakeDraftAsync(question);

        await Banks.AssertNotFoundAsync(await ben.Http.GetAsync(Banks.Bank(id)));
        await Banks.AssertNotFoundAsync(await ben.PatchAsync(Banks.Bank(id), new { name = "Ben's now" }));
        await Banks.AssertNotFoundAsync(await ben.Http.GetAsync(Banks.Questions(id)));
        await Banks.AssertNotFoundAsync(await ben.PostAsync(Banks.Questions(id), Banks.Objective()));
        await Banks.AssertNotFoundAsync(await ben.PostAsync(Banks.MarkAllReady(id)));
        await Banks.AssertNotFoundAsync(await ben.PostAsync(Banks.MarkReady(id), new { ids = new[] { question } }));
        await Banks.AssertNotFoundAsync(await ben.PostAsync(Banks.DeleteQuestions(id), new { ids = new[] { question } }));
        await Banks.AssertNotFoundAsync(await ben.DeleteAsync(Banks.Bank(id)));

        Assert.Equal("Ana's bank", (await app.BankRowAsync(id))!.Name);
        var rows = await app.QueryAsync(db => db.Questions.AsNoTracking().Where(q => q.BankId == id).ToListAsync());
        Assert.Equal(Data.QuestionStatus.Draft, Assert.Single(rows).Status);
        Assert.Empty((await ben.GetJsonAsync(Banks.All)).EnumerateArray());
    }

    [Theory]
    [InlineData("/api/banks/999999999")]
    [InlineData("/api/banks/abc")]
    [InlineData("/api/banks/99999999999999999999")]
    public async Task A_bank_that_does_not_exist_is_not_found(string path)
    {
        using var client = await SignedInAsync();

        await Banks.AssertNotFoundAsync(await client.Http.GetAsync(path));
    }

    [Fact]
    public async Task Extra_values_in_the_body_are_ignored()
    {
        using var ana = app.CreateClient();
        var anaId = await app.UserIdAsync(await ana.RegisterAsync());
        using var ben = app.CreateClient();
        var benId = await app.UserIdAsync(await ben.RegisterAsync());
        var anaBank = await ana.CreateBankAsync("Ana's bank");
        object Body(string name) => new
        {
            name,
            userId = anaId,
            id = anaBank,
            hue = 3,
            shareCode = "K7QX4M2P",
            copiesCount = 9,
            copiedFromOwnerName = "Cara",
        };

        var created = await ApiClient.JsonAsync(await ben.PostAsync(Banks.All, Body("Mine")));
        var id = created.GetProperty("id").GetInt64();
        var renamed = await ben.PatchAsync(Banks.Bank(id), Body("Still mine"));

        Assert.Equal(HttpStatusCode.OK, renamed.StatusCode);
        Assert.NotEqual(anaBank, id);
        var row = (await app.BankRowAsync(id))!;
        Assert.Equal(benId, row.UserId);
        Assert.Equal("Still mine", row.Name);
        Assert.Equal(0, row.Hue);
        Assert.Null(row.ShareCode);
        Assert.Equal(0, row.CopiesCount);
        Assert.Null(row.CopiedFromOwnerName);
        Assert.Equal("Ana's bank", (await app.BankRowAsync(anaBank))!.Name);
    }

    [Fact]
    public async Task Changes_without_the_antiforgery_header_are_refused()
    {
        using var client = await SignedInAsync();
        var id = await client.CreateBankAsync("Kept");

        var post = await client.PostAsync(Banks.All, new { name = "No" }, withToken: false);
        var patch = await client.PatchAsync(Banks.Bank(id), new { name = "No" }, withToken: false);
        var delete = await client.DeleteAsync(Banks.Bank(id), withToken: false);

        foreach (var response in new[] { post, patch, delete })
        {
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Equal("antiforgery_failed", await ApiClient.CodeAsync(response));
        }

        Assert.Equal("Kept", (await app.BankRowAsync(id))!.Name);
        Assert.Single((await client.GetJsonAsync(Banks.All)).EnumerateArray());
    }

    [Fact]
    public async Task Banks_and_questions_need_a_signed_in_user()
    {
        using var owner = await SignedInAsync();
        var bank = await owner.CreateBankAsync("Kept");
        var question = (await owner.CreateQuestionAsync(bank)).GetProperty("id").GetInt64();
        using var client = app.CreateClient();

        HttpResponseMessage[] responses =
        [
            await client.Http.GetAsync(Banks.All),
            await client.PostAsync(Banks.All, new { name = "No" }),
            await client.Http.GetAsync(Banks.Bank(bank)),
            await client.PatchAsync(Banks.Bank(bank), new { name = "No" }),
            await client.DeleteAsync(Banks.Bank(bank)),
            await client.Http.GetAsync(Banks.Questions(bank)),
            await client.PostAsync(Banks.Questions(bank), Banks.Objective()),
            await client.PostAsync(Banks.MarkAllReady(bank)),
            await client.PostAsync(Banks.MarkReady(bank), new { ids = new[] { question } }),
            await client.PostAsync(Banks.DeleteQuestions(bank), new { ids = new[] { question } }),
            await client.PutAsync(Banks.Question(question), Banks.Objective()),
            await client.PatchAsync(Banks.Status(question), new { status = "draft" }),
            await client.DeleteAsync(Banks.Question(question)),
        ];

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode));
        Assert.All(responses, r => Assert.Null(r.Headers.Location));
        Assert.Equal("Kept", (await app.BankRowAsync(bank))!.Name);
        Assert.Equal(Data.QuestionStatus.Ready, (await app.QuestionRowAsync(question))!.Status);
    }
}
