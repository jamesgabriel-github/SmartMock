using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using SmartMock.Api.Data;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

/// <summary>What a share code opens: the preview, a test and a copy (docs/06 sections 4.4 and 5.5).</summary>
[Collection(DatabaseCollection.Name)]
public class SharedBankTests(DatabaseFixture app)
{
    private const string President = "Who became the first President of the Philippines in 1899?";
    private const string Branches = "Name the three branches of the Philippine government.";
    private const string Noli = "Noli Me Tangere was published in 1887.";
    private const string DraftPrompt = "Where was the First Philippine Republic proclaimed?";

    private async Task<ApiClient> SignedInAsync()
    {
        var client = app.CreateClient();
        await client.RegisterAsync();
        return client;
    }

    private static long Id(JsonElement element) => element.GetProperty("id").GetInt64();

    private static List<string> Names(JsonElement element) => element.EnumerateObject().Select(p => p.Name).ToList();

    private static List<string> Prompts(JsonElement array) =>
        array.EnumerateArray().Select(e => e.GetProperty("prompt").GetString()!).ToList();

    private static bool IsNull(JsonElement element, string property) =>
        element.GetProperty(property).ValueKind == JsonValueKind.Null;

    /// <summary>A shared bank with a question of each format, with everything that mustn't show, and a
    /// draft.</summary>
    private async Task<(ApiClient Owner, long BankId, string Code)> FullBankAsync()
    {
        var owner = await SignedInAsync();
        var bankId = await owner.CreateBankAsync("Philippine History");
        await owner.CreateQuestionAsync(bankId, new
        {
            format = "objective",
            prompt = President,
            answer = "Emilio Aguinaldo",
            wrongOptions = new[] { "José Rizal", "Andres Bonifacio", "Apolinario Mabini" },
            acceptedAnswers = new[] { "Miong" },
            explanation = "He was sworn in at Malolos.",
        });
        await owner.CreateQuestionAsync(bankId, Attempts.Enumeration(Branches));
        await owner.CreateQuestionAsync(bankId, Attempts.TrueFalse(Noli));
        var draft = await owner.CreateQuestionAsync(bankId, Banks.Objective(DraftPrompt, "Kawit"));
        await app.MakeDraftAsync(Id(draft));
        return (owner, bankId, (await owner.ShareAsync(bankId)).Code());
    }

    [Fact]
    public async Task The_preview_holds_only_what_anyone_with_the_code_may_see()
    {
        var (owner, _, code) = await FullBankAsync();
        using var disposing = owner;
        using var ben = await SignedInAsync();

        var response = await ben.Http.GetAsync(Shares.Preview(code));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var text = await response.Content.ReadAsStringAsync();
        var preview = JsonDocument.Parse(text).RootElement;
        Assert.Equal(
            ["code", "name", "ownerFirstName", "hue", "questionCount", "counts", "questions", "isOwner", "myCopyBankId"],
            Names(preview));
        Assert.Equal(["objective", "enumeration", "trueFalse"], Names(preview.GetProperty("counts")));
        var questions = preview.GetProperty("questions").EnumerateArray().ToList();
        Assert.All(questions, q => Assert.Equal(
            ["position", "format", "canBeMultipleChoice", "itemCount", "prompt"], Names(q)));

        Assert.Equal(code, preview.GetProperty("code").GetString());
        Assert.Equal("Philippine History", preview.GetProperty("name").GetString());
        Assert.Equal("Ana", preview.GetProperty("ownerFirstName").GetString());
        Assert.Equal(3, preview.GetProperty("questionCount").GetInt32());
        Assert.All(
            preview.GetProperty("counts").EnumerateObject(), count => Assert.Equal(1, count.Value.GetInt32()));
        // Oldest first, as an unshuffled test runs them. The draft isn't there.
        Assert.Equal([President, Branches, Noli], Prompts(preview.GetProperty("questions")));
        Assert.Equal([1, 2, 3], questions.Select(q => q.GetProperty("position").GetInt32()));
        Assert.Equal(
            ["objective", "enumeration", "trueFalse"], questions.Select(q => q.GetProperty("format").GetString()));
        Assert.Equal([true, false, false], questions.Select(q => q.GetProperty("canBeMultipleChoice").GetBoolean()));
        Assert.True(IsNull(questions[0], "itemCount"));
        Assert.Equal(3, questions[1].GetProperty("itemCount").GetInt32());
        Assert.False(preview.GetProperty("isOwner").GetBoolean());
        Assert.True(IsNull(preview, "myCopyBankId"));

        string[] hidden =
        [
            "Aguinaldo", "Rizal", "Bonifacio", "Mabini", "Miong", "Malolos", "Executive", "Judicial",
            DraftPrompt, "Kawit", "Reyes", "@example.com", "2008", "bankId\"", "answer", "explanation", "excerpt",
        ];
        Assert.All(hidden, word => Assert.DoesNotContain(word, text));
    }

    [Fact]
    public async Task The_preview_knows_the_owner_and_your_newest_copy()
    {
        var (owner, _, code) = await FullBankAsync();
        using var disposing = owner;
        using var ben = await SignedInAsync();

        var mine = await owner.GetJsonAsync(Shares.Preview(code));
        Assert.True(mine.GetProperty("isOwner").GetBoolean());
        Assert.True(IsNull(mine, "myCopyBankId"));

        await ben.CopyAsync(code);
        var newest = await ben.CopyAsync(code);
        var preview = await ben.GetJsonAsync(Shares.Preview(code));
        Assert.Equal(newest, preview.GetProperty("myCopyBankId").GetInt64());

        // Someone else's copies aren't yours.
        using var cara = await SignedInAsync();
        Assert.True(IsNull(await cara.GetJsonAsync(Shares.Preview(code)), "myCopyBankId"));
    }

    [Fact]
    public async Task A_code_is_found_however_it_was_typed()
    {
        using var ana = await SignedInAsync();
        var (_, code) = await ana.SharedBankAsync();

        foreach (var typed in new[]
        {
            code,
            $"{code[..4]}-{code[4..]}".ToLowerInvariant(),
            Uri.EscapeDataString($" {code[..4]} {code[4..]} "),
            Uri.EscapeDataString($"https://host/s/{code}"),
        })
        {
            var preview = await ana.GetJsonAsync(Shares.Preview(typed));
            Assert.Equal(code, preview.GetProperty("code").GetString());
        }
    }

    [Theory]
    [InlineData("K7QX4M20")]
    [InlineData("K7QX4M2O")]
    [InlineData("K7QX4M21")]
    [InlineData("K7QX4M2I")]
    [InlineData("K7QX4M2")]
    [InlineData("K7QX4M2PP")]
    [InlineData("ZZZZZZZZ")]
    public async Task A_code_that_matches_nothing_doesnt_work(string code)
    {
        using var client = await SignedInAsync();

        await client.AssertDeadAsync(code);
    }

    [Fact]
    public async Task A_test_from_a_shared_bank_is_your_own_and_keeps_the_code()
    {
        var (owner, bankId, code) = await FullBankAsync();
        using var disposing = owner;
        using var ben = app.CreateClient();
        var benId = await app.UserIdAsync(await ben.RegisterAsync());
        var settings = Shares.Settings(count: 3);
        // The bank comes from the code, whatever the body says.
        settings["bankId"] = 999999;

        var response = await ben.PostAsync(Shares.Tests(code), settings);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var text = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("Miong", text);
        Assert.DoesNotContain("Malolos", text);
        var test = JsonDocument.Parse(text).RootElement;
        Assert.True(IsNull(test, "bankId"));
        Assert.Equal(code, test.GetProperty("shareCode").GetString());
        Assert.Equal("Philippine History", test.GetProperty("bankName").GetString());
        Assert.Equal([President, Branches, Noli], Prompts(test.GetProperty("items")));

        var attemptId = test.GetProperty("attemptId").GetInt64();
        var row = (await app.AttemptRowAsync(attemptId))!;
        Assert.Equal(benId, row.UserId);
        Assert.Equal(bankId, row.BankId);
        Assert.Equal(code, row.ShareCode);

        var refreshed = await ben.GetJsonAsync(Attempts.Running(attemptId));
        Assert.Equal(code, refreshed.GetProperty("shareCode").GetString());
        await ben.CheckAsync(attemptId, new { position = 3, text = "True" });
        await ben.SubmitAsync(attemptId);

        var result = await ben.GetJsonAsync(Attempts.Attempt(attemptId));
        Assert.Equal(code, result.GetProperty("shareCode").GetString());
        Assert.True(IsNull(result, "bankId"));
        Assert.False(result.GetProperty("bankExists").GetBoolean());
        var history = await ben.GetJsonAsync(Attempts.All);
        Assert.Equal(attemptId, Id(history.GetProperty("items")[0]));
        var progress = await ben.GetJsonAsync("/api/me/progress");
        Assert.True(IsNull(progress.GetProperty("lastAttempt"), "bankId"));
        // Not a way into the bank itself.
        await Banks.AssertNotFoundAsync(await ben.Http.GetAsync(Banks.Bank(bankId)));
        // And the test is nobody else's, the owner included.
        await Banks.AssertNotFoundAsync(await owner.Http.GetAsync(Attempts.Attempt(attemptId)));
    }

    [Fact]
    public async Task A_result_still_reads_after_sharing_ends_and_the_bank_is_gone()
    {
        var (owner, bankId, code) = await FullBankAsync();
        using var disposing = owner;
        using var ben = await SignedInAsync();
        var test = await ben.StartSharedAsync(code, Shares.Settings(count: 3, mode: "exam"));
        var attemptId = test.GetProperty("attemptId").GetInt64();

        await owner.DeleteAsync(Shares.Share(bankId));
        // A test already started carries on: it has its own copy.
        await ben.SubmitAsync(attemptId, answers: new { position = 3, text = "True" });
        await owner.PatchAsync(Banks.Bank(bankId), new { name = "Renamed" });
        await owner.DeleteAsync(Banks.Bank(bankId));

        var result = await ben.GetJsonAsync(Attempts.Attempt(attemptId));
        Assert.Equal("Philippine History", result.GetProperty("bankName").GetString());
        Assert.Equal(code, result.GetProperty("shareCode").GetString());
        Assert.Equal(33, result.GetProperty("percent").GetInt32());
        Assert.Equal([President, Branches, Noli], Prompts(result.GetProperty("items")));
        Assert.Equal("Emilio Aguinaldo", result.GetProperty("items")[0].GetProperty("correctAnswer").GetString());
    }

    [Fact]
    public async Task The_owner_can_take_a_test_from_their_own_code()
    {
        var (owner, bankId, code) = await FullBankAsync();
        using var disposing = owner;

        var test = await owner.StartSharedAsync(code);

        Assert.Equal(bankId, test.GetProperty("bankId").GetInt64());
        Assert.Equal(code, test.GetProperty("shareCode").GetString());
    }

    [Fact]
    public async Task A_shared_test_checks_its_settings()
    {
        var (owner, _, code) = await FullBankAsync();
        using var disposing = owner;
        using var ben = await SignedInAsync();

        // Three Ready questions: the draft doesn't count.
        await Banks.AssertInvalidAsync(
            await ben.PostAsync(Shares.Tests(code), Shares.Settings(count: 4)), "count", "count_invalid");
        await Banks.AssertInvalidAsync(
            await ben.PostAsync(Shares.Tests(code), Shares.Settings(mode: "quiz")), "mode", "mode_invalid");
        // Signed-in users may answer by voice; guests won't.
        await ben.StartSharedAsync(code, Shares.Settings(delivery: "voice"));
    }

    [Fact]
    public async Task A_shared_bank_with_nothing_ready_offers_no_test_and_no_copy()
    {
        var (owner, bankId, code) = await FullBankAsync();
        using var disposing = owner;
        using var ben = await SignedInAsync();
        await app.QueryAsync(db => db.Questions
            .Where(q => q.BankId == bankId)
            .ExecuteUpdateAsync(changes => changes.SetProperty(q => q.Status, QuestionStatus.Draft)));

        await Shares.AssertRefusedAsync(
            await ben.PostAsync(Shares.Tests(code), Shares.Settings()), HttpStatusCode.Conflict, "no_ready_questions");
        await Shares.AssertRefusedAsync(
            await ben.PostAsync(Shares.Copy(code)), HttpStatusCode.Conflict, "no_ready_questions");

        var preview = await ben.GetJsonAsync(Shares.Preview(code));
        Assert.Equal(0, preview.GetProperty("questionCount").GetInt32());
        Assert.Equal(0, (await ben.GetJsonAsync(Banks.All)).GetArrayLength());
        Assert.Equal(0, (await app.BankRowAsync(bankId))!.CopiesCount);
    }

    [Fact]
    public async Task A_copy_takes_the_ready_questions_with_everything_about_them()
    {
        var (owner, bankId, code) = await FullBankAsync();
        using var disposing = owner;
        // One as the generator would have left it, with a flag to check.
        await app.QueryAsync(db => db.Questions
            .Where(q => q.BankId == bankId && q.Prompt == President)
            .ExecuteUpdateAsync(changes => changes
                .SetProperty(q => q.Origin, QuestionOrigin.Basic)
                .SetProperty(q => q.Rule, "who")
                .SetProperty(q => q.Score, 0.85m)
                .SetProperty(q => q.Language, "en")
                .SetProperty(q => q.SourceExcerpt, "Emilio Aguinaldo became the first President.")
                .SetProperty(q => q.CheckExplanation, true)));
        using var ben = app.CreateClient();
        var benId = await app.UserIdAsync(await ben.RegisterAsync());
        await ben.CreateBankAsync("Mine");

        var response = await ben.PostAsync(Shares.Copy(code), new { userId = Guid.NewGuid(), name = "Hijacked" });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var copyId = (await ApiClient.JsonAsync(response)).GetProperty("bankId").GetInt64();
        var copy = (await app.BankRowAsync(copyId))!;
        Assert.Equal(benId, copy.UserId);
        Assert.Equal("Philippine History", copy.Name);
        Assert.Equal(1, copy.Hue);
        Assert.Equal(bankId, copy.CopiedFromBankId);
        Assert.Equal("Ana", copy.CopiedFromOwnerName);
        Assert.Null(copy.ShareCode);
        Assert.Equal(1, (await app.BankRowAsync(bankId))!.CopiesCount);
        Assert.Equal(1, (await owner.GetJsonAsync(Banks.Bank(bankId))).GetProperty("share")
            .GetProperty("copiesCount").GetInt32());

        var listed = (await ben.GetJsonAsync(Banks.All))[0];
        Assert.Equal("Ana", listed.GetProperty("copiedFrom").GetProperty("ownerName").GetString());
        Assert.False(listed.GetProperty("isShared").GetBoolean());

        var questions = (await ben.GetJsonAsync(Banks.Questions(copyId))).EnumerateArray().ToList();
        // Newest first, in the original's order. The draft stayed behind.
        Assert.Equal([Noli, Branches, President], questions.Select(q => q.GetProperty("prompt").GetString()));
        Assert.All(questions, q => Assert.Equal("ready", q.GetProperty("status").GetString()));
        Assert.All(questions, q => Assert.False(q.GetProperty("checkExplanation").GetBoolean()));
        var president = questions[2];
        Assert.Equal("Emilio Aguinaldo", president.GetProperty("answer").GetString());
        Assert.Equal(3, president.GetProperty("wrongOptions").GetArrayLength());
        Assert.Equal("Miong", president.GetProperty("acceptedAnswers")[0].GetString());
        Assert.Equal("He was sworn in at Malolos.", president.GetProperty("explanation").GetString());
        Assert.Equal("basic", president.GetProperty("origin").GetString());
        Assert.Equal("who", president.GetProperty("rule").GetString());
        Assert.Equal(0.85m, president.GetProperty("score").GetDecimal());
        Assert.Equal("en", president.GetProperty("language").GetString());
        Assert.Equal("Emilio Aguinaldo became the first President.", president.GetProperty("sourceExcerpt").GetString());
        Assert.Equal(3, questions[1].GetProperty("items").GetArrayLength());
    }

    [Fact]
    public async Task A_copy_keeps_the_order_of_questions_saved_together()
    {
        using var owner = await SignedInAsync();
        var bankId = await owner.CreateBankAsync();
        string[] prompts = ["First.", "Second.", "Third.", "Fourth."];
        // Saved from one run: one time for all, and the first in the text added last.
        foreach (var prompt in prompts.Reverse()) await owner.CreateQuestionAsync(bankId, Attempts.TrueFalse(prompt));
        var together = new DateTimeOffset(2026, 11, 1, 0, 0, 0, TimeSpan.Zero);
        await app.QueryAsync(db => db.Questions
            .Where(q => q.BankId == bankId)
            .ExecuteUpdateAsync(changes => changes.SetProperty(q => q.CreatedAt, together)));
        var code = (await owner.ShareAsync(bankId)).Code();
        using var ben = await SignedInAsync();

        var copyId = await ben.CopyAsync(code);

        Assert.Equal(prompts, Prompts((await ben.GetJsonAsync(Shares.Preview(code))).GetProperty("questions")));
        Assert.Equal(
            Prompts(await owner.GetJsonAsync(Banks.Questions(bankId))),
            Prompts(await ben.GetJsonAsync(Banks.Questions(copyId))));
        var test = await ben.StartTestAsync(Attempts.Settings(copyId, count: 4));
        Assert.Equal(prompts, Prompts(test.GetProperty("items")));
    }

    [Fact]
    public async Task A_copy_and_its_original_never_change_each_other()
    {
        var (owner, bankId, code) = await FullBankAsync();
        using var disposing = owner;
        using var ben = await SignedInAsync();
        var copyId = await ben.CopyAsync(code);

        var copied = (await ben.GetJsonAsync(Banks.Questions(copyId)))[0];
        await ben.PutAsync(Banks.Question(Id(copied)), Attempts.TrueFalse("Changed in the copy.", "False"));
        var original = (await owner.GetJsonAsync(Banks.Questions(bankId))).EnumerateArray()
            .Single(q => q.GetProperty("prompt").GetString() == President);
        await owner.PutAsync(Banks.Question(Id(original)), Banks.Objective("Changed in the original.", "Someone"));

        var theirs = Prompts(await owner.GetJsonAsync(Banks.Questions(bankId)));
        var mine = Prompts(await ben.GetJsonAsync(Banks.Questions(copyId)));
        Assert.Contains(Noli, theirs);
        Assert.DoesNotContain("Changed in the copy.", theirs);
        Assert.Contains(President, mine);
        Assert.DoesNotContain("Changed in the original.", mine);
        // The owner can't reach the copy.
        await Banks.AssertNotFoundAsync(await owner.Http.GetAsync(Banks.Bank(copyId)));

        await owner.DeleteAsync(Shares.Share(bankId));
        await owner.DeleteAsync(Banks.Bank(bankId));
        Assert.Equal(3, (await ben.GetJsonAsync(Banks.Questions(copyId))).GetArrayLength());
    }

    [Fact]
    public async Task Owners_cant_copy_their_own_bank()
    {
        var (owner, bankId, code) = await FullBankAsync();
        using var disposing = owner;

        await Shares.AssertRefusedAsync(
            await owner.PostAsync(Shares.Copy(code)), HttpStatusCode.Conflict, "copy_own_bank");

        Assert.Equal(1, (await owner.GetJsonAsync(Banks.All)).GetArrayLength());
        Assert.Equal(0, (await app.BankRowAsync(bankId))!.CopiesCount);
    }
}
