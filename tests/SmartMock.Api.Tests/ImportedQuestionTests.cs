using System.Net;
using System.Text.Json;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

/// <summary>Imported drafts afterwards: missing answers, flags, and copies of a bank that holds them
/// (docs/06 section 5.2).</summary>
[Collection(DatabaseCollection.Name)]
public class ImportedQuestionTests(DatabaseFixture app)
{
    // The first has its answer and 5 choices; the second has no answer.
    private const string Paper =
        "1. Which planet is the largest in our solar system?\na. Earth\n*b. Jupiter\nc. Mars\nd. Venus\ne. Saturn\n"
        + "2. Which gas do plants take in from the air?\na. Oxygen\nb. Carbon dioxide\nc. Nitrogen";

    [Fact]
    public async Task A_draft_without_an_answer_cannot_be_marked_Ready()
    {
        var (client, bank, _, answered, unanswered) = await DraftsAsync();

        var refused = await client.PatchAsync(Banks.Status(Id(unanswered)), new { status = "ready" });

        Assert.Equal(HttpStatusCode.Conflict, refused.StatusCode);
        Assert.Equal("answer_needed", await ApiClient.CodeAsync(refused));
        Assert.Equal("draft", await StatusAsync(client, bank, Id(unanswered)));
        var marked = await client.PatchAsync(Banks.Status(Id(answered)), new { status = "ready" });
        Assert.Equal(HttpStatusCode.OK, marked.StatusCode);
        // The flags stay until the question is saved in the editor, whatever its status.
        var response = await ApiClient.JsonAsync(marked);
        Assert.Equal(["extraWrongOptions"], response.Strings("importFlags"));
        Assert.Equal("Typed or pasted text", response.GetProperty("sourceLabel").GetString());
        Assert.Equal("text", response.GetProperty("sourceKind").GetString());
    }

    [Fact]
    public async Task Marking_all_Ready_leaves_the_ones_without_an_answer()
    {
        var (client, bank, _, answered, unanswered) = await DraftsAsync();

        var result = await ApiClient.JsonAsync(await client.PostAsync(Banks.MarkAllReady(bank)));

        Assert.Equal(1, result.GetProperty("updated").GetInt32());
        Assert.Equal(1, result.GetProperty("needAnswer").GetInt32());
        Assert.Equal("ready", await StatusAsync(client, bank, Id(answered)));
        Assert.Equal("draft", await StatusAsync(client, bank, Id(unanswered)));
    }

    [Fact]
    public async Task Saving_in_the_editor_clears_the_flags_and_the_dropped_choices()
    {
        var (client, bank, _, answered, unanswered) = await DraftsAsync();

        foreach (var question in new[] { answered, unanswered })
        {
            var saved = await client.PutAsync(
                Banks.Question(Id(question)), Banks.Objective("Which one is it?", "This one", ["That one"]));

            Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
            var response = await ApiClient.JsonAsync(saved);
            Assert.Empty(response.Strings("importFlags"));
            Assert.Empty(response.Strings("droppedOptions"));
            Assert.Equal("imported", response.GetProperty("origin").GetString());
            var row = (await app.QuestionRowAsync(Id(question)))!;
            Assert.Empty(row.ImportFlags);
            Assert.Empty(row.DroppedOptions);
        }

        var ready = await ApiClient.JsonAsync(await client.PostAsync(Banks.MarkAllReady(bank)));
        Assert.Equal((2, 0), (ready.GetProperty("updated").GetInt32(), ready.GetProperty("needAnswer").GetInt32()));
    }

    [Fact]
    public async Task A_request_cannot_set_the_flags()
    {
        var (client, bank) = await BankAsync();

        var created = await client.PostAsync(Banks.Questions(bank), new
        {
            format = "objective",
            prompt = "Which one is it?",
            answer = "This one",
            importFlags = new[] { "noAnswer" },
            droppedOptions = new[] { "Other" },
            origin = "imported",
        });

        var question = await ApiClient.JsonAsync(created);
        Assert.Empty(question.Strings("importFlags"));
        Assert.Empty(question.Strings("droppedOptions"));
        Assert.Equal("manual", question.GetProperty("origin").GetString());
        Assert.Equal(JsonValueKind.Null, question.GetProperty("sourceKind").ValueKind);
        Assert.Equal(JsonValueKind.Null, question.GetProperty("sourceLabel").ValueKind);
    }

    [Fact]
    public async Task A_copy_of_the_bank_keeps_the_flags_and_dropped_choices_but_not_the_source()
    {
        var (client, bank, _, _, _) = await DraftsAsync();
        await client.PostAsync(Banks.MarkAllReady(bank));
        var code = (await client.ShareAsync(bank)).Code();
        var (ben, _) = await BankAsync();

        var copy = await ben.CopyAsync(code);

        var question = Assert.Single((await ben.GetJsonAsync(Banks.Questions(copy))).EnumerateArray().ToList());
        Assert.Equal(["extraWrongOptions"], question.Strings("importFlags"));
        Assert.Equal(["Saturn"], question.Strings("droppedOptions"));
        Assert.Equal("imported", question.GetProperty("origin").GetString());
        Assert.Equal(JsonValueKind.Null, question.GetProperty("sourceLabel").ValueKind);
    }

    private static long Id(JsonElement question) => question.GetProperty("id").GetInt64();

    private static async Task<string?> StatusAsync(ApiClient client, long bank, long id) =>
        (await client.GetJsonAsync(Banks.Questions(bank))).EnumerateArray()
            .Single(question => Id(question) == id).GetProperty("status").GetString();

    private async Task<(ApiClient Client, long Bank)> BankAsync()
    {
        var client = app.CreateClient();
        await client.RegisterAsync();
        return (client, await client.CreateBankAsync());
    }

    private async Task<(ApiClient Client, long Bank, long Source, JsonElement Answered, JsonElement Unanswered)>
        DraftsAsync()
    {
        var (client, bank) = await BankAsync();
        var (source, drafts) = await client.DraftsAsync(bank, Paper);
        return (client, bank, source, drafts[0], drafts[1]);
    }
}
