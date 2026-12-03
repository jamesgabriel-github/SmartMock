using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

/// <summary>POST /api/attempts (docs/06 sections 4.1 and 5.4).</summary>
[Collection(DatabaseCollection.Name)]
public class StartTestTests(DatabaseFixture app)
{
    private async Task<ApiClient> SignedInAsync()
    {
        var client = app.CreateClient();
        await client.RegisterAsync();
        return client;
    }

    private static long Id(JsonElement element) => element.GetProperty("id").GetInt64();

    private static List<string> Names(JsonElement element) => element.EnumerateObject().Select(p => p.Name).ToList();

    private static List<string> Strings(JsonElement array) => array.EnumerateArray().Select(e => e.GetString()!).ToList();

    private static List<JsonElement> Items(JsonElement test) => test.GetProperty("items").EnumerateArray().ToList();

    /// <summary>A bank with one objective question, ready to be tested.</summary>
    private static async Task<long> BankWithQuestionAsync(ApiClient client)
    {
        var bankId = await client.CreateBankAsync();
        await client.CreateQuestionAsync(bankId);
        return bankId;
    }

    [Fact]
    public async Task Starts_a_test_from_a_bank_without_sending_any_answer()
    {
        using var client = await SignedInAsync();
        var bankId = await client.CreateBankAsync("Philippine History");
        await client.CreateQuestionAsync(bankId, new
        {
            format = "objective",
            prompt = "Who became the first President of the Philippines in 1899?",
            answer = "Emilio Aguinaldo",
            acceptedAnswers = new[] { "Aguinaldo" },
            explanation = "He was sworn in at Malolos.",
        });
        await client.CreateQuestionAsync(bankId, Attempts.Enumeration());
        await client.CreateQuestionAsync(bankId, Attempts.TrueFalse());

        var response = await client.PostAsync(Attempts.All, Attempts.Settings(bankId, count: 3));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var text = await response.Content.ReadAsStringAsync();
        var test = JsonDocument.Parse(text).RootElement;
        Assert.Equal(
            ["attemptId", "bankId", "shareCode", "bankName", "hue", "style", "mode", "delivery", "startedAt", "deadlineAt",
                "secondsLeft", "items", "inARow"],
            Names(test));
        Assert.Equal(bankId, test.GetProperty("bankId").GetInt64());
        Assert.Equal(JsonValueKind.Null, test.GetProperty("shareCode").ValueKind);
        Assert.Equal("Philippine History", test.GetProperty("bankName").GetString());
        Assert.Equal("multipleChoice", test.GetProperty("style").GetString());
        Assert.Equal("practice", test.GetProperty("mode").GetString());
        Assert.Equal("text", test.GetProperty("delivery").GetString());
        Assert.EndsWith("Z", test.GetProperty("startedAt").GetString());
        Assert.Equal(JsonValueKind.Null, test.GetProperty("deadlineAt").ValueKind);
        Assert.Equal(JsonValueKind.Null, test.GetProperty("secondsLeft").ValueKind);
        Assert.Equal(0, test.GetProperty("inARow").GetInt32());

        var items = Items(test);
        Assert.Equal([1, 2, 3], items.Select(i => i.GetProperty("position").GetInt32()));
        Assert.All(items, item => Assert.Equal(
            ["position", "runAs", "prompt", "choices", "itemCount", "language", "check"], Names(item)));
        Assert.All(items, item => Assert.Equal(JsonValueKind.Null, item.GetProperty("check").ValueKind));
        Assert.Equal(["identification", "enumeration", "trueFalse"], items.Select(i => i.GetProperty("runAs").GetString()));
        Assert.Equal(3, items[1].GetProperty("itemCount").GetInt32());
        Assert.DoesNotContain("Aguinaldo", text);
        Assert.DoesNotContain("Executive", text);
        Assert.DoesNotContain("Malolos", text);
    }

    [Fact]
    public async Task Only_ready_questions_go_into_a_test()
    {
        using var client = await SignedInAsync();
        var bankId = await client.CreateBankAsync();
        var ready = await client.CreateQuestionAsync(bankId, Banks.Objective(prompt: "Ready one?"));
        var draft = await client.CreateQuestionAsync(bankId, Banks.Objective(prompt: "Draft one?"));
        await app.MakeDraftAsync(Id(draft));

        var tooMany = await client.PostAsync(Attempts.All, Attempts.Settings(bankId, count: 2));
        var test = await client.StartTestAsync(Attempts.Settings(bankId, count: 1, shuffle: true));

        await Banks.AssertInvalidAsync(tooMany, "count", "count_invalid");
        var row = (await app.AttemptRowAsync(test.GetProperty("attemptId").GetInt64()))!;
        Assert.Equal(Id(ready), Assert.Single(row.Answers).QuestionId);
    }

    [Fact]
    public async Task A_bank_with_only_drafts_has_nothing_to_test()
    {
        using var client = await SignedInAsync();
        var bankId = await client.CreateBankAsync();
        await app.MakeDraftAsync(Id(await client.CreateQuestionAsync(bankId)));

        var response = await client.PostAsync(Attempts.All, Attempts.Settings(bankId));

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("no_ready_questions", await ApiClient.CodeAsync(response));
    }

    [Fact]
    public async Task Multiple_choice_needs_three_wrong_options()
    {
        using var client = await SignedInAsync();
        var bankId = await client.CreateBankAsync();
        await client.CreateQuestionAsync(bankId, Banks.Objective(prompt: "Three?", wrongOptions: ["a", "b", "c"], answer: "d"));
        await client.CreateQuestionAsync(bankId, Banks.Objective(prompt: "Two?", wrongOptions: ["a", "b"], answer: "d"));
        await client.CreateQuestionAsync(bankId, Attempts.Enumeration());
        await client.CreateQuestionAsync(bankId, Attempts.TrueFalse());

        var items = Items(await client.StartTestAsync(Attempts.Settings(bankId, count: 4)));

        Assert.Equal(
            ["multipleChoice", "identification", "enumeration", "trueFalse"],
            items.Select(i => i.GetProperty("runAs").GetString()));
        Assert.Equal(["a", "b", "c", "d"], Strings(items[0].GetProperty("choices")).Order(StringComparer.Ordinal));
        Assert.All(items.Skip(1), item => Assert.Equal(JsonValueKind.Null, item.GetProperty("choices").ValueKind));
        Assert.All(
            new[] { items[0], items[1], items[3] },
            item => Assert.Equal(JsonValueKind.Null, item.GetProperty("itemCount").ValueKind));
    }

    [Fact]
    public async Task An_identification_test_gives_no_choices()
    {
        using var client = await SignedInAsync();
        var bankId = await BankWithQuestionAsync(client);

        var item = Assert.Single(Items(await client.StartTestAsync(Attempts.Settings(bankId, style: "identification"))));

        Assert.Equal("identification", item.GetProperty("runAs").GetString());
        Assert.Equal(JsonValueKind.Null, item.GetProperty("choices").ValueKind);
    }

    [Fact]
    public async Task Without_shuffle_the_oldest_questions_come_first()
    {
        using var client = await SignedInAsync();
        var bankId = await client.CreateBankAsync();
        foreach (var name in new[] { "First?", "Second?", "Third?" })
        {
            await client.CreateQuestionAsync(bankId, Banks.Objective(prompt: name));
        }

        var items = Items(await client.StartTestAsync(Attempts.Settings(bankId, count: 2)));

        Assert.Equal(["First?", "Second?"], items.Select(i => i.GetProperty("prompt").GetString()));
    }

    [Fact]
    public async Task A_shuffled_test_asks_each_question_once()
    {
        using var client = await SignedInAsync();
        var bankId = await client.CreateBankAsync();
        var prompts = Enumerable.Range(1, 6).Select(n => $"Question {n}?").ToList();
        foreach (var prompt in prompts) await client.CreateQuestionAsync(bankId, Banks.Objective(prompt: prompt));

        var items = Items(await client.StartTestAsync(Attempts.Settings(bankId, count: 6, shuffle: true)));

        Assert.Equal(prompts, items.Select(i => i.GetProperty("prompt").GetString()!).Order(StringComparer.Ordinal));
    }

    [Fact]
    public async Task Saves_the_test_with_its_own_copy_of_each_question()
    {
        var email = ApiClient.NewEmail();
        using var client = app.CreateClient();
        await client.RegisterAsync(email);
        await client.CreateBankAsync();
        var bankId = await client.CreateBankAsync("Biology");
        var question = await client.CreateQuestionAsync(bankId, new
        {
            format = "objective",
            prompt = "What do leaves make?",
            answer = "Glucose",
            wrongOptions = new[] { "Salt", "Iron", "Sand" },
            acceptedAnswers = new[] { "Sugar" },
            explanation = "From light.",
        });

        var test = await client.StartTestAsync(Attempts.Settings(bankId, mode: "exam"));

        var row = (await app.AttemptRowAsync(test.GetProperty("attemptId").GetInt64()))!;
        Assert.Equal(await app.UserIdAsync(email), row.UserId);
        Assert.Equal(bankId, row.BankId);
        Assert.Equal("Biology", row.BankName);
        Assert.Equal(1, row.Hue);
        Assert.Equal(Data.TestMode.Exam, row.Mode);
        Assert.Equal(1, row.QuestionCount);
        Assert.Null(row.ShareCode);
        Assert.Null(row.FinishedAt);
        Assert.Null(row.Score);
        var answer = Assert.Single(row.Answers);
        Assert.Equal(Id(question), answer.QuestionId);
        Assert.Equal("Glucose", answer.Answer);
        Assert.Equal(["Sugar"], answer.AcceptedAnswers);
        Assert.Equal("From light.", answer.Explanation);
        Assert.Equal(["Glucose", "Iron", "Salt", "Sand"], answer.Choices.Order(StringComparer.Ordinal));
        Assert.Equal(
            Strings(Items(test)[0].GetProperty("choices")),
            answer.Choices);
        Assert.Null(answer.CheckedAt);
        Assert.Null(answer.Score);
    }

    [Fact]
    public async Task A_timer_sets_the_deadline_and_the_seconds_left()
    {
        using var client = await SignedInAsync();
        var bankId = await BankWithQuestionAsync(client);

        var test = await client.StartTestAsync(Attempts.Settings(bankId, timerMinutes: 15));

        Assert.Equal(
            test.GetProperty("startedAt").GetDateTime().AddMinutes(15),
            test.GetProperty("deadlineAt").GetDateTime());
        Assert.Equal(900, test.GetProperty("secondsLeft").GetInt32());
    }

    [Theory]
    [InlineData("style", "essay", "style", "style_invalid")]
    [InlineData("style", null, "style", "style_invalid")]
    [InlineData("mode", "Practice", "mode", "mode_invalid")]
    [InlineData("delivery", "braille", "delivery", "delivery_invalid")]
    [InlineData("count", 0, "count", "count_invalid")]
    [InlineData("count", 2, "count", "count_invalid")]
    [InlineData("count", null, "count", "count_invalid")]
    [InlineData("timerMinutes", 7, "timerMinutes", "timer_invalid")]
    public async Task Refuses_settings_that_are_not_on_the_list(string setting, object? value, string field, string code)
    {
        using var client = await SignedInAsync();
        var bankId = await BankWithQuestionAsync(client);
        var settings = Attempts.Settings(bankId);
        settings[setting] = value;

        var response = await client.PostAsync(Attempts.All, settings);

        await Banks.AssertInvalidAsync(response, field, code);
    }

    [Fact]
    public async Task Accepts_voice_delivery()
    {
        using var client = await SignedInAsync();
        var bankId = await BankWithQuestionAsync(client);

        var test = await client.StartTestAsync(Attempts.Settings(bankId, delivery: "voice"));

        Assert.Equal("voice", test.GetProperty("delivery").GetString());
    }

    [Fact]
    public async Task Another_users_bank_is_not_found()
    {
        using var ana = await SignedInAsync();
        using var ben = await SignedInAsync();
        var bankId = await BankWithQuestionAsync(ana);

        await Banks.AssertNotFoundAsync(await ben.PostAsync(Attempts.All, Attempts.Settings(bankId)));
        await Banks.AssertNotFoundAsync(await ben.PostAsync(Attempts.All, Attempts.Settings(999_999)));
        Assert.False(await app.QueryAsync(db => db.Attempts.AnyAsync(a => a.BankId == bankId)));
    }

    [Fact]
    public async Task Extra_fields_in_the_body_are_ignored()
    {
        var email = ApiClient.NewEmail();
        using var client = app.CreateClient();
        await client.RegisterAsync(email);
        using var other = await SignedInAsync();
        var bankId = await BankWithQuestionAsync(client);
        var settings = Attempts.Settings(bankId);
        settings["id"] = 123_456;
        settings["userId"] = Guid.NewGuid();
        settings["shareCode"] = "K7QX4M2P";
        settings["score"] = 100;
        settings["finishedAt"] = "2026-01-01T00:00:00Z";

        var test = await client.StartTestAsync(settings);

        var row = (await app.AttemptRowAsync(test.GetProperty("attemptId").GetInt64()))!;
        Assert.NotEqual(123_456, row.Id);
        Assert.Equal(await app.UserIdAsync(email), row.UserId);
        Assert.Null(row.ShareCode);
        Assert.Null(row.Score);
        Assert.Null(row.FinishedAt);
    }

    [Fact]
    public async Task Deleting_the_bank_keeps_the_test()
    {
        using var client = await SignedInAsync();
        var bankId = await BankWithQuestionAsync(client);
        var test = await client.StartTestAsync(Attempts.Settings(bankId));

        var deleted = await client.DeleteAsync(Banks.Bank(bankId));

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        var row = (await app.AttemptRowAsync(test.GetProperty("attemptId").GetInt64()))!;
        Assert.Null(row.BankId);
        var answer = Assert.Single(row.Answers);
        Assert.Null(answer.QuestionId);
        Assert.Equal("Emilio Aguinaldo", answer.Answer);
    }

    [Fact]
    public async Task Signed_out_gets_401()
    {
        using var client = app.CreateClient();

        var response = await client.PostAsync(Attempts.All, Attempts.Settings(1));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Needs_the_antiforgery_header()
    {
        using var client = await SignedInAsync();
        var bankId = await BankWithQuestionAsync(client);

        var response = await client.PostAsync(Attempts.All, Attempts.Settings(bankId), withToken: false);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("antiforgery_failed", await ApiClient.CodeAsync(response));
    }
}
