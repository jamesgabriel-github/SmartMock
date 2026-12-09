using System.Net;
using System.Text.Json;
using SmartMock.Api.Data;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

[Collection(DatabaseCollection.Name)]
public class QuestionTests(DatabaseFixture app)
{
    private async Task<(ApiClient Client, long Bank)> BankAsync()
    {
        var client = app.CreateClient();
        await client.RegisterAsync();
        return (client, await client.CreateBankAsync());
    }

    private static long Id(JsonElement question) => question.GetProperty("id").GetInt64();

    private static string[] Texts(JsonElement question, string property) =>
        question.GetProperty(property).EnumerateArray().Select(e => e.GetString()!).ToArray();

    [Fact]
    public async Task A_hand_written_objective_question_is_ready()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;

        var question = await client.CreateQuestionAsync(bank, new
        {
            format = "objective",
            prompt = "  The first President of the Philippines was _____.  ",
            answer = " Emilio Aguinaldo ",
            items = new[] { "dropped", "dropped" },
            wrongOptions = new[] { "José Rizal", "  ", "Andres Bonifacio", "Apolinario Mabini" },
            acceptedAnswers = new[] { "Aguinaldo", "", "emilio  aguinaldo" },
            explanation = "   ",
        });

        Assert.Equal("objective", question.GetProperty("format").GetString());
        Assert.Equal("The first President of the Philippines was _____.", question.GetProperty("prompt").GetString());
        Assert.Equal("Emilio Aguinaldo", question.GetProperty("answer").GetString());
        Assert.Empty(Texts(question, "items"));
        Assert.Equal(["José Rizal", "Andres Bonifacio", "Apolinario Mabini"], Texts(question, "wrongOptions"));
        Assert.Equal(["Aguinaldo"], Texts(question, "acceptedAnswers"));
        Assert.Equal(JsonValueKind.Null, question.GetProperty("explanation").ValueKind);
        Assert.False(question.GetProperty("checkExplanation").GetBoolean());
        Assert.Equal("ready", question.GetProperty("status").GetString());
        Assert.Equal("manual", question.GetProperty("origin").GetString());
        Assert.True(question.GetProperty("canBeMultipleChoice").GetBoolean());
        Assert.Equal(bank, question.GetProperty("bankId").GetInt64());
        Assert.EndsWith("Z", question.GetProperty("createdAt").GetString());
    }

    [Fact]
    public async Task Without_three_wrong_options_it_cannot_be_multiple_choice()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;

        var question = await client.CreateQuestionAsync(bank, Banks.Objective(wrongOptions: ["José Rizal"]));

        Assert.False(question.GetProperty("canBeMultipleChoice").GetBoolean());
    }

    [Fact]
    public async Task Enumeration_keeps_its_items_and_joins_them_for_the_answer()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;

        var question = await client.CreateQuestionAsync(bank, new
        {
            format = "enumeration",
            prompt = "Name the three branches of the Philippine government.",
            answer = "ignored",
            items = new[] { " Executive ", "", "Legislative", "Judiciary" },
            wrongOptions = new[] { "dropped" },
            acceptedAnswers = new[] { "dropped" },
        });

        Assert.Equal("enumeration", question.GetProperty("format").GetString());
        Assert.Equal(["Executive", "Legislative", "Judiciary"], Texts(question, "items"));
        Assert.Equal("Executive; Legislative; Judiciary", question.GetProperty("answer").GetString());
        Assert.Empty(Texts(question, "wrongOptions"));
        Assert.Empty(Texts(question, "acceptedAnswers"));
        Assert.False(question.GetProperty("canBeMultipleChoice").GetBoolean());
    }

    [Fact]
    public async Task True_or_false_keeps_only_its_answer()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;

        var question = await client.CreateQuestionAsync(bank, new
        {
            format = "trueFalse",
            prompt = "The Philippines has more than 7,000 islands.",
            answer = "True",
            items = new[] { "dropped" },
            wrongOptions = new[] { "dropped" },
            explanation = "It has about 7,600.",
        });

        Assert.Equal("trueFalse", question.GetProperty("format").GetString());
        Assert.Equal("True", question.GetProperty("answer").GetString());
        Assert.Empty(Texts(question, "items"));
        Assert.Empty(Texts(question, "wrongOptions"));
        Assert.Equal("It has about 7,600.", question.GetProperty("explanation").GetString());
        Assert.Equal(QuestionFormat.TrueFalse, (await app.QuestionRowAsync(Id(question)))!.Format);
    }

    public static TheoryData<object, string, string> BadQuestions => new()
    {
        { new { prompt = "Q", answer = "A" }, "format", "format_invalid" },
        { new { format = "essay", prompt = "Q" }, "format", "format_invalid" },
        { new { format = "Objective", prompt = "Q", answer = "A" }, "format", "format_invalid" },
        { new { format = "objective", prompt = "  ", answer = "A" }, "prompt", "prompt_required" },
        { new { format = "objective", prompt = new string('a', 1001), answer = "A" }, "prompt", "prompt_too_long" },
        { new { format = "objective", prompt = "Q", answer = " " }, "answer", "answer_required" },
        { new { format = "objective", prompt = "Q", answer = "A", wrongOptions = new[] { "1", "2", "3", "4" } }, "wrongOptions", "too_many_wrong_options" },
        { new { format = "objective", prompt = "Q", answer = "José Rizal", wrongOptions = new[] { " jose   RIZAL " } }, "wrongOptions", "wrong_option_matches_answer" },
        { new { format = "enumeration", prompt = "Q", items = new[] { "Only one", "  " } }, "items", "items_too_few" },
        { new { format = "enumeration", prompt = "Q" }, "items", "items_too_few" },
        { new { format = "trueFalse", prompt = "Q" }, "answer", "true_false_required" },
        { new { format = "trueFalse", prompt = "Q", answer = "true" }, "answer", "true_false_required" },
    };

    [Theory]
    [MemberData(nameof(BadQuestions), DisableDiscoveryEnumeration = true)]
    public async Task Refuses_a_question_that_is_not_complete(object input, string field, string code)
    {
        var (client, bank) = await BankAsync();
        using var _ = client;
        var existing = await client.CreateQuestionAsync(bank);

        await Banks.AssertInvalidAsync(await client.PostAsync(Banks.Questions(bank), input), field, code);
        await Banks.AssertInvalidAsync(await client.PutAsync(Banks.Question(Id(existing)), input), field, code);

        Assert.Single((await client.GetJsonAsync(Banks.Questions(bank))).EnumerateArray());
        Assert.Equal("Emilio Aguinaldo", (await app.QuestionRowAsync(Id(existing)))!.Answer);
    }

    [Theory]
    [InlineData("5", "-5")]
    [InlineData("1.5", "15")]
    [InlineData("C", "C++")]
    [InlineData("C++", "C#")]
    public async Task Symbols_make_a_wrong_option_different(string answer, string wrong)
    {
        var (client, bank) = await BankAsync();
        using var _ = client;

        var question = await client.CreateQuestionAsync(bank, Banks.Objective(answer: answer, wrongOptions: [wrong]));

        Assert.Equal([wrong], Texts(question, "wrongOptions"));
    }

    [Fact]
    public async Task Accepts_a_prompt_of_1000_characters()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;

        var question = await client.CreateQuestionAsync(bank, Banks.Objective(prompt: new string('a', 1000)));

        Assert.Equal(1000, question.GetProperty("prompt").GetString()!.Length);
    }

    [Fact]
    public async Task Lists_a_banks_questions_newest_first_and_by_status()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;
        var first = Id(await client.CreateQuestionAsync(bank));
        var second = Id(await client.CreateQuestionAsync(bank));
        var otherBank = await client.CreateBankAsync("Other");
        await client.CreateQuestionAsync(otherBank);
        await app.MakeDraftAsync(first);

        async Task<long[]> ListAsync(string query) =>
            (await client.GetJsonAsync(Banks.Questions(bank) + query)).EnumerateArray().Select(Id).ToArray();

        Assert.Equal([second, first], await ListAsync(""));
        Assert.Equal([first], await ListAsync("?status=draft"));
        Assert.Equal([second], await ListAsync("?status=ready"));
        await Banks.AssertInvalidAsync(
            await client.Http.GetAsync(Banks.Questions(bank) + "?status=Ready"), "status", "status_invalid");
    }

    [Fact]
    public async Task Editing_replaces_the_content_and_keeps_the_status()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;
        var id = Id(await client.CreateQuestionAsync(bank));
        await app.MakeDraftAsync(id);

        var response = await client.PutAsync(Banks.Question(id), new
        {
            format = "enumeration",
            prompt = "Name two.",
            items = new[] { "One", "Two" },
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var row = (await app.QuestionRowAsync(id))!;
        Assert.Equal(QuestionFormat.Enumeration, row.Format);
        Assert.Equal("Name two.", row.Prompt);
        Assert.Equal(["One", "Two"], row.Items);
        Assert.Empty(row.WrongOptions);
        Assert.Equal(QuestionStatus.Draft, row.Status);
        Assert.Equal(QuestionOrigin.Manual, row.Origin);
        Assert.True(row.UpdatedAt > row.CreatedAt);
    }

    [Fact]
    public async Task A_changed_answer_flags_the_explanation_until_it_is_saved_again()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;
        var id = Id(await client.CreateQuestionAsync(bank, Banks.Objective(explanation: "He led the revolution.")));

        async Task<bool> SaveAsync(string answer, string? explanation, string prompt = "Q")
        {
            var response = await client.PutAsync(
                Banks.Question(id), Banks.Objective(prompt, answer, [], explanation));
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            return (await ApiClient.JsonAsync(response)).GetProperty("checkExplanation").GetBoolean();
        }

        Assert.False(await SaveAsync("Emilio Aguinaldo", "He led the revolution.", "A new prompt"));
        Assert.True(await SaveAsync("Aguinaldo", "He led the revolution."));
        // Saving something else leaves the flag where it is.
        Assert.True(await SaveAsync("Aguinaldo", "He led the revolution.", "Another prompt"));
        Assert.False(await SaveAsync("Aguinaldo", "He was proclaimed in 1899."));
        // A new answer with a new explanation in the same save is fine.
        Assert.False(await SaveAsync("Emilio Aguinaldo", "The Malolos Republic."));
        Assert.True(await SaveAsync("Aguinaldo", "The Malolos Republic."));
        Assert.False(await SaveAsync("Aguinaldo", null));
        Assert.False(await SaveAsync("Emilio Aguinaldo", null));
    }

    [Fact]
    public async Task Changed_enumeration_items_flag_the_explanation()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;
        object Enumeration(params string[] items) =>
            new { format = "enumeration", prompt = "Name them.", items, explanation = "The branches." };
        var id = Id(await client.CreateQuestionAsync(bank, Enumeration("Executive", "Legislative")));

        var same = await ApiClient.JsonAsync(
            await client.PutAsync(Banks.Question(id), Enumeration("Executive", "Legislative")));
        var changed = await ApiClient.JsonAsync(
            await client.PutAsync(Banks.Question(id), Enumeration("Executive", "Judiciary")));

        Assert.False(same.GetProperty("checkExplanation").GetBoolean());
        Assert.True(changed.GetProperty("checkExplanation").GetBoolean());
    }

    [Fact]
    public async Task Status_goes_between_draft_and_ready()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;
        var id = Id(await client.CreateQuestionAsync(bank));

        var draft = await client.PatchAsync(Banks.Status(id), new { status = "draft" });
        Assert.Equal("draft", (await ApiClient.JsonAsync(draft)).GetProperty("status").GetString());
        Assert.Equal(QuestionStatus.Draft, (await app.QuestionRowAsync(id))!.Status);

        await client.PatchAsync(Banks.Status(id), new { status = "ready" });
        Assert.Equal(QuestionStatus.Ready, (await app.QuestionRowAsync(id))!.Status);

        foreach (var status in new[] { null, "", "done", "Draft", "0" })
        {
            await Banks.AssertInvalidAsync(
                await client.PatchAsync(Banks.Status(id), new { status }), "status", "status_invalid");
        }

        Assert.Equal(QuestionStatus.Ready, (await app.QuestionRowAsync(id))!.Status);
    }

    [Fact]
    public async Task Mark_all_ready_changes_only_the_drafts_of_that_bank()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;
        var first = Id(await client.CreateQuestionAsync(bank));
        var second = Id(await client.CreateQuestionAsync(bank));
        await client.CreateQuestionAsync(bank);
        var otherBank = await client.CreateBankAsync("Other");
        var elsewhere = Id(await client.CreateQuestionAsync(otherBank));
        foreach (var id in new[] { first, second, elsewhere }) await app.MakeDraftAsync(id);

        var response = await client.PostAsync(Banks.MarkAllReady(bank));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(2, (await ApiClient.JsonAsync(response)).GetProperty("updated").GetInt32());
        Assert.Empty((await client.GetJsonAsync(Banks.Questions(bank) + "?status=draft")).EnumerateArray());
        Assert.Equal(QuestionStatus.Draft, (await app.QuestionRowAsync(elsewhere))!.Status);
    }

    [Fact]
    public async Task Mark_ready_changes_only_the_picked_drafts_that_have_an_answer()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;
        var answered = Id(await client.CreateQuestionAsync(bank));
        var unanswered = Id(await client.CreateQuestionAsync(bank));
        var alreadyReady = Id(await client.CreateQuestionAsync(bank));
        var notPicked = Id(await client.CreateQuestionAsync(bank));
        await app.MakeDraftAsync(answered);
        await app.MakeUnansweredDraftAsync(unanswered);
        await app.MakeDraftAsync(notPicked);

        var response = await client.PostAsync(
            Banks.MarkReady(bank), new { ids = new[] { answered, unanswered, alreadyReady, answered } });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await ApiClient.JsonAsync(response);
        // The Ready question is left alone and isn't counted anywhere.
        Assert.Equal((1, 1), (result.GetProperty("updated").GetInt32(), result.GetProperty("needAnswer").GetInt32()));
        Assert.Equal(QuestionStatus.Ready, (await app.QuestionRowAsync(answered))!.Status);
        Assert.Equal(QuestionStatus.Draft, (await app.QuestionRowAsync(unanswered))!.Status);
        Assert.Equal(QuestionStatus.Ready, (await app.QuestionRowAsync(alreadyReady))!.Status);
        Assert.Equal(QuestionStatus.Draft, (await app.QuestionRowAsync(notPicked))!.Status);
    }

    [Fact]
    public async Task Deletes_the_picked_questions_and_only_those()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;
        var first = Id(await client.CreateQuestionAsync(bank));
        var second = Id(await client.CreateQuestionAsync(bank));
        var kept = Id(await client.CreateQuestionAsync(bank));

        var response = await client.PostAsync(Banks.DeleteQuestions(bank), new { ids = new[] { first, second, second } });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(2, (await ApiClient.JsonAsync(response)).GetProperty("deleted").GetInt32());
        Assert.Null(await app.QuestionRowAsync(first));
        Assert.Null(await app.QuestionRowAsync(second));
        Assert.NotNull(await app.QuestionRowAsync(kept));
    }

    [Fact]
    public async Task Ids_from_another_bank_or_user_are_left_alone_in_select_mode()
    {
        var (ana, bank) = await BankAsync();
        using var _ = ana;
        var mine = Id(await ana.CreateQuestionAsync(bank));
        var otherBank = await ana.CreateBankAsync("Other");
        var inOtherBank = Id(await ana.CreateQuestionAsync(otherBank));
        using var ben = app.CreateClient();
        await ben.RegisterAsync();
        var benBank = await ben.CreateBankAsync("Ben's");
        var bens = Id(await ben.CreateQuestionAsync(benBank));
        var all = new[] { mine, inOtherBank, bens, 999_999_999L };
        foreach (var id in new[] { mine, inOtherBank, bens }) await app.MakeDraftAsync(id);

        // Ana lists a question of her other bank, one of Ben's and one that doesn't exist.
        var ready = await ApiClient.JsonAsync(await ana.PostAsync(Banks.MarkReady(bank), new { ids = all }));

        Assert.Equal((1, 0), (ready.GetProperty("updated").GetInt32(), ready.GetProperty("needAnswer").GetInt32()));
        Assert.Equal(QuestionStatus.Ready, (await app.QuestionRowAsync(mine))!.Status);
        Assert.Equal(QuestionStatus.Draft, (await app.QuestionRowAsync(inOtherBank))!.Status);
        Assert.Equal(QuestionStatus.Draft, (await app.QuestionRowAsync(bens))!.Status);

        var deleted = await ApiClient.JsonAsync(await ana.PostAsync(Banks.DeleteQuestions(bank), new { ids = all }));

        Assert.Equal(1, deleted.GetProperty("deleted").GetInt32());
        Assert.Null(await app.QuestionRowAsync(mine));
        Assert.NotNull(await app.QuestionRowAsync(inOtherBank));
        Assert.NotNull(await app.QuestionRowAsync(bens));
    }

    [Fact]
    public async Task Another_users_bank_is_not_found_in_select_mode()
    {
        var (ana, bank) = await BankAsync();
        using var _ = ana;
        var id = Id(await ana.CreateQuestionAsync(bank));
        await app.MakeDraftAsync(id);
        using var ben = app.CreateClient();
        await ben.RegisterAsync();

        // Not found even with no ids, so nothing tells Ben the bank exists.
        await Banks.AssertNotFoundAsync(await ben.PostAsync(Banks.MarkReady(bank), new { ids = new[] { id } }));
        await Banks.AssertNotFoundAsync(await ben.PostAsync(Banks.DeleteQuestions(bank), new { ids = new[] { id } }));
        await Banks.AssertNotFoundAsync(await ben.PostAsync(Banks.DeleteQuestions(bank), new { }));

        Assert.Equal(QuestionStatus.Draft, (await app.QuestionRowAsync(id))!.Status);
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("{\"ids\":null}")]
    [InlineData("{\"ids\":[]}")]
    public async Task Select_mode_needs_at_least_one_id(string body)
    {
        var (client, bank) = await BankAsync();
        using var _ = client;
        var id = Id(await client.CreateQuestionAsync(bank));
        await app.MakeDraftAsync(id);

        foreach (var path in new[] { Banks.MarkReady(bank), Banks.DeleteQuestions(bank) })
        {
            var response = await client.PostContentAsync(path, new StringContent(body, System.Text.Encoding.UTF8, "application/json"));
            await Banks.AssertInvalidAsync(response, "ids", "no_questions_picked");
        }

        Assert.Equal(QuestionStatus.Draft, (await app.QuestionRowAsync(id))!.Status);
    }

    [Fact]
    public async Task Select_mode_takes_500_ids_but_not_501()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;
        var id = Id(await client.CreateQuestionAsync(bank));
        var five_hundred = Enumerable.Range(1, 499).Select(n => (long)-n).Append(id).ToArray();
        var many = five_hundred.Append(-500L).ToArray();

        foreach (var path in new[] { Banks.MarkReady(bank), Banks.DeleteQuestions(bank) })
        {
            await Banks.AssertInvalidAsync(
                await client.PostAsync(path, new { ids = many }), "ids", "too_many_questions_picked");
        }
        Assert.NotNull(await app.QuestionRowAsync(id));

        // A repeated id counts once, so 600 ids that are 500 different ones are fine.
        var repeated = five_hundred.Concat(five_hundred.Take(100)).ToArray();
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync(Banks.MarkReady(bank), new { ids = repeated })).StatusCode);
        var deleted = await client.PostAsync(Banks.DeleteQuestions(bank), new { ids = five_hundred });
        Assert.Equal(1, (await ApiClient.JsonAsync(deleted)).GetProperty("deleted").GetInt32());
    }

    [Fact]
    public async Task Deleting_picked_questions_keeps_the_copies_in_tests_already_taken()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;
        var id = Id(await client.CreateQuestionAsync(bank));
        var attempt = await client.StartAsync(Attempts.Settings(bank));

        await client.PostAsync(Banks.DeleteQuestions(bank), new { ids = new[] { id } });

        var answer = Assert.Single((await app.AttemptRowAsync(attempt))!.Answers);
        Assert.Null(answer.QuestionId);
        Assert.Equal("Emilio Aguinaldo", answer.Answer);
    }

    [Fact]
    public async Task Deletes_one_question()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;
        var keep = Id(await client.CreateQuestionAsync(bank));
        var gone = Id(await client.CreateQuestionAsync(bank));

        var response = await client.DeleteAsync(Banks.Question(gone));

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Null(await app.QuestionRowAsync(gone));
        Assert.NotNull(await app.QuestionRowAsync(keep));
        await Banks.AssertNotFoundAsync(await client.DeleteAsync(Banks.Question(gone)));
    }

    [Fact]
    public async Task Another_users_question_is_not_found_and_stays_as_it_was()
    {
        var (ana, bank) = await BankAsync();
        using var _ = ana;
        var id = Id(await ana.CreateQuestionAsync(bank));
        using var ben = app.CreateClient();
        await ben.RegisterAsync();

        await Banks.AssertNotFoundAsync(await ben.PutAsync(Banks.Question(id), Banks.Objective(answer: "Ben")));
        // Not found even when the body is wrong, so nothing tells Ben the question exists.
        await Banks.AssertNotFoundAsync(await ben.PutAsync(Banks.Question(id), new { }));
        await Banks.AssertNotFoundAsync(await ben.PatchAsync(Banks.Status(id), new { status = "draft" }));
        await Banks.AssertNotFoundAsync(await ben.DeleteAsync(Banks.Question(id)));

        var row = (await app.QuestionRowAsync(id))!;
        Assert.Equal("Emilio Aguinaldo", row.Answer);
        Assert.Equal(QuestionStatus.Ready, row.Status);
    }

    [Fact]
    public async Task Extra_values_in_a_question_are_ignored()
    {
        var (ana, anaBank) = await BankAsync();
        using var _ = ana;
        var anaQuestion = Id(await ana.CreateQuestionAsync(anaBank));
        using var ben = app.CreateClient();
        var benId = await app.UserIdAsync(await ben.RegisterAsync());
        var benBank = await ben.CreateBankAsync("Ben's");
        object Body(string answer) => new
        {
            format = "objective",
            prompt = "Q",
            answer,
            userId = benId,
            id = anaQuestion,
            bankId = anaBank,
            status = "draft",
            origin = "basic",
            checkExplanation = true,
            rule = "definition",
            score = 0.9,
            shareCode = "K7QX4M2P",
            copiesCount = 9,
        };

        var id = Id(await ben.CreateQuestionAsync(benBank, Body("First")));
        var saved = await ben.PutAsync(Banks.Question(id), Body("Second"));

        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        Assert.NotEqual(anaQuestion, id);
        var row = (await app.QuestionRowAsync(id))!;
        Assert.Equal(benBank, row.BankId);
        Assert.Equal("Second", row.Answer);
        Assert.Equal(QuestionStatus.Ready, row.Status);
        Assert.Equal(QuestionOrigin.Manual, row.Origin);
        Assert.False(row.CheckExplanation);
        Assert.Null(row.Rule);
        Assert.Null(row.Score);
        Assert.Equal("Emilio Aguinaldo", (await app.QuestionRowAsync(anaQuestion))!.Answer);
    }

    [Fact]
    public async Task Question_changes_without_the_antiforgery_header_are_refused()
    {
        var (client, bank) = await BankAsync();
        using var _ = client;
        var id = Id(await client.CreateQuestionAsync(bank));

        HttpResponseMessage[] responses =
        [
            await client.PostAsync(Banks.Questions(bank), Banks.Objective(), withToken: false),
            await client.PostAsync(Banks.MarkAllReady(bank), withToken: false),
            await client.PostAsync(Banks.MarkReady(bank), new { ids = new[] { id } }, withToken: false),
            await client.PostAsync(Banks.DeleteQuestions(bank), new { ids = new[] { id } }, withToken: false),
            await client.PutAsync(Banks.Question(id), Banks.Objective(answer: "No"), withToken: false),
            await client.PatchAsync(Banks.Status(id), new { status = "draft" }, withToken: false),
            await client.DeleteAsync(Banks.Question(id), withToken: false),
        ];

        foreach (var response in responses)
        {
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Equal("antiforgery_failed", await ApiClient.CodeAsync(response));
        }

        Assert.Single((await client.GetJsonAsync(Banks.Questions(bank))).EnumerateArray());
        Assert.Equal("Emilio Aguinaldo", (await app.QuestionRowAsync(id))!.Answer);
    }
}
