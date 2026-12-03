using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using SmartMock.Api.Data;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

/// <summary>Saving the ticked questions as drafts.</summary>
[Collection(DatabaseCollection.Name)]
public class SourceDraftTests(DatabaseFixture app)
{
    [Fact]
    public async Task Only_the_picked_questions_become_drafts()
    {
        var (client, bank, source, generated) = await DoneAsync();
        var last = generated.Count - 1;

        var response = await client.PostAsync(Runs.Drafts(source), new { indexes = new[] { last, 0, 0 } });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal(2, (await ApiClient.JsonAsync(response)).GetProperty("created").GetInt32());

        // Newest first, so the first generated question is on top.
        var saved = (await client.GetJsonAsync(Banks.Questions(bank))).EnumerateArray().ToList();
        Assert.Equal(
            [generated[0].GetProperty("prompt").GetString(), generated[last].GetProperty("prompt").GetString()],
            saved.Select(q => q.GetProperty("prompt").GetString()));

        foreach (var (question, from) in saved.Zip([generated[0], generated[last]]))
        {
            Assert.Equal("draft", question.GetProperty("status").GetString());
            Assert.Equal("basic", question.GetProperty("origin").GetString());
            Assert.Equal("en", question.GetProperty("language").GetString());
            Assert.Equal(from.GetProperty("rule").GetString(), question.GetProperty("rule").GetString());
            Assert.Equal(from.GetProperty("score").GetDecimal(), question.GetProperty("score").GetDecimal());
            Assert.Equal(from.GetProperty("format").GetString(), question.GetProperty("format").GetString());
            Assert.Equal(from.GetProperty("answer").GetString(), question.GetProperty("answer").GetString());
            Assert.Equal(Strings(from, "options"), Strings(question, "wrongOptions"));
            Assert.DoesNotContain(question.GetProperty("answer").GetString(), Strings(question, "acceptedAnswers"));
            Assert.Contains(question.GetProperty("sourceExcerpt").GetString(), Documents.Paragraphs.Append(Rewritten(from)));
        }

        Assert.All(
            await app.QueryAsync(db => db.Questions.AsNoTracking().Where(q => q.BankId == bank).ToListAsync()),
            q => Assert.Equal(source, q.SourceId));
        Assert.Equal(2, (await client.GetJsonAsync(Banks.Bank(bank))).GetProperty("draftCount").GetInt32());
        Assert.NotEqual(
            JsonValueKind.Null,
            (await client.GetJsonAsync(Runs.Source(source))).GetProperty("draftsSavedAt").ValueKind);
    }

    [Fact]
    public async Task Filipino_notes_become_Filipino_drafts()
    {
        using var client = app.CreateClient();
        await client.RegisterAsync();
        var bank = await client.CreateBankAsync();
        var source = await client.StartTextAsync(
            bank,
            "Ang potosintesis ay ang proseso ng paggawa ng pagkain ng mga halaman. " +
            "Si Emilio Aguinaldo ang naging unang Pangulo ng Pilipinas.");
        var done = await app.FinishAsync(client, source);
        var all = Enumerable.Range(0, done.GetProperty("result").GetProperty("questions").GetArrayLength()).ToArray();

        await client.PostAsync(Runs.Drafts(source), new { indexes = all });

        var saved = (await client.GetJsonAsync(Banks.Questions(bank))).EnumerateArray().ToList();
        Assert.Equal(
            ["Ano ang tawag sa proseso ng paggawa ng pagkain ng mga halaman?", "Sino ang naging unang Pangulo ng Pilipinas?"],
            saved.Select(q => q.GetProperty("prompt").GetString()));
        Assert.All(saved, q => Assert.Equal("fil", q.GetProperty("language").GetString()));
    }

    [Fact]
    public async Task Saving_twice_is_refused()
    {
        var (client, bank, source, _) = await DoneAsync();
        Assert.Equal(HttpStatusCode.Created, (await client.PostAsync(Runs.Drafts(source), new { indexes = new[] { 0 } })).StatusCode);

        var again = await client.PostAsync(Runs.Drafts(source), new { indexes = new[] { 1 } });

        await AssertConflictAsync(again, "drafts_already_saved");
        Assert.Equal(1, await QuestionCountAsync(bank));
    }

    [Fact]
    public async Task Of_two_saves_at_once_only_one_goes_through()
    {
        var (client, bank, source, _) = await DoneAsync();
        await client.RefreshTokenAsync();

        var both = await Task.WhenAll(Enumerable.Range(0, 4)
            .Select(_ => client.PostAsync(Runs.Drafts(source), new { indexes = new[] { 0, 1 } })));

        Assert.Single(both, r => r.StatusCode == HttpStatusCode.Created);
        Assert.Equal(3, both.Count(r => r.StatusCode == HttpStatusCode.Conflict));
        Assert.Equal(2, await QuestionCountAsync(bank));
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("{\"indexes\":[]}")]
    [InlineData("{\"indexes\":[-1]}")]
    [InlineData("{\"indexes\":[0,999]}")]
    public async Task Something_real_has_to_be_picked(string body)
    {
        var (client, bank, source, _) = await DoneAsync();

        var response = await client.PostContentAsync(
            Runs.Drafts(source), new StringContent(body, System.Text.Encoding.UTF8, "application/json"));

        await Banks.AssertInvalidAsync(response, "indexes", "no_drafts_picked");
        Assert.Equal(0, await QuestionCountAsync(bank));
        Assert.Null((await app.SourceRowAsync(source))!.DraftsSavedAt);
    }

    [Fact]
    public async Task A_source_that_is_not_done_has_nothing_to_save()
    {
        using var client = app.CreateClient();
        await client.RegisterAsync();
        var bank = await client.CreateBankAsync();
        var waiting = await client.StartTextAsync(bank);
        var failing = await client.StartTextAsync(bank, "1 2 3 4 5 6 7 8 9 10");
        await app.RunJobAsync(failing);

        foreach (var source in new[] { waiting, failing })
        {
            await AssertConflictAsync(
                await client.PostAsync(Runs.Drafts(source), new { indexes = new[] { 0 } }), "source_not_done");
        }
    }

    [Fact]
    public async Task Saved_drafts_can_be_edited_like_any_question()
    {
        var (client, bank, source, generated) = await DoneAsync();
        var all = Enumerable.Range(0, generated.Count).ToArray();
        await client.PostAsync(Runs.Drafts(source), new { indexes = all });

        foreach (var question in (await client.GetJsonAsync(Banks.Questions(bank))).EnumerateArray())
        {
            var response = await client.PutAsync(Banks.Question(question.GetProperty("id").GetInt64()), new
            {
                format = question.GetProperty("format").GetString(),
                prompt = question.GetProperty("prompt").GetString(),
                answer = question.GetProperty("answer").GetString(),
                items = Strings(question, "items"),
                wrongOptions = Strings(question, "wrongOptions"),
                acceptedAnswers = Strings(question, "acceptedAnswers"),
            });

            // What the generator saves has to pass the editor's own checks.
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Equal("draft", (await ApiClient.JsonAsync(response)).GetProperty("status").GetString());
        }
    }

    [Fact]
    public async Task Drafts_outlive_their_source()
    {
        var (client, bank, source, _) = await DoneAsync();
        await client.PostAsync(Runs.Drafts(source), new { indexes = new[] { 0 } });

        await app.QueryAsync(db => db.Sources.Where(s => s.Id == source).ExecuteDeleteAsync());

        var question = Assert.Single(await app.QueryAsync(db => db.Questions.Where(q => q.BankId == bank).ToListAsync()));
        Assert.Null(question.SourceId);
        Assert.Equal(QuestionStatus.Draft, question.Status);
    }

    private async Task<(ApiClient Client, long Bank, long Source, List<JsonElement> Generated)> DoneAsync()
    {
        var client = app.CreateClient();
        await client.RegisterAsync();
        var bank = await client.CreateBankAsync();
        var source = await client.StartTextAsync(bank);
        var done = await app.FinishAsync(client, source);
        var generated = done.GetProperty("result").GetProperty("questions").EnumerateArray().ToList();
        Assert.True(generated.Count >= 2);
        return (client, bank, source, generated);
    }

    private Task<int> QuestionCountAsync(long bank) => app.QueryAsync(db => db.Questions.CountAsync(q => q.BankId == bank));

    private static string?[] Strings(JsonElement element, string name) =>
        element.TryGetProperty(name, out var list) ? [.. list.EnumerateArray().Select(item => item.GetString())] : [];

    private static string? Rewritten(JsonElement generated) =>
        generated.GetProperty("source").TryGetProperty("rewritten", out var rewritten) ? rewritten.GetString() : null;

    private static async Task AssertConflictAsync(HttpResponseMessage response, string code)
    {
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(code, await ApiClient.CodeAsync(response));
    }
}
