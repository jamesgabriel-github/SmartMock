using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

/// <summary>Taking a test from a share code without an account (docs/06 sections 4.4, 4.5 and 5.5). Each test runs
/// its own API, because guests are all counted by one address: their rate limits, wrong codes and open tests would
/// otherwise add up from test to test.</summary>
[Collection(DatabaseCollection.Name)]
public class GuestTests(DatabaseFixture app)
{
    private const string President = "Who became the first President of the Philippines in 1899?";
    private const string Branches = "Name the three branches of the Philippine government.";
    private const string Why = "He was sworn in at Malolos.";

    /// <summary>A shared bank of an objective question and an enumeration, someone with no account, and a clock the
    /// test moves.</summary>
    private sealed record Scene(
        WebApplicationFactory<Program> Factory,
        SetClock Clock,
        ApiClient Owner,
        ApiClient Guest,
        long BankId,
        string Code) : IAsyncDisposable
    {
        public async ValueTask DisposeAsync()
        {
            Owner.Dispose();
            Guest.Dispose();
            await Factory.DisposeAsync();
        }
    }

    private async Task<Scene> SetUpAsync(params (string Key, string Value)[] settings)
    {
        var clock = new SetClock(SetClock.Manila(3, 10));
        var factory = app.Clocked(clock).WithWebHostBuilder(builder =>
        {
            foreach (var (key, value) in settings) builder.UseSetting(key, value);
        });

        var owner = new ApiClient(factory);
        await owner.RegisterAsync();
        var bankId = await owner.CreateBankAsync();
        await owner.CreateQuestionAsync(bankId, new
        {
            format = "objective",
            prompt = President,
            answer = "Emilio Aguinaldo",
            wrongOptions = new[] { "José Rizal", "Andres Bonifacio", "Apolinario Mabini" },
            acceptedAnswers = new[] { "Miong" },
            explanation = Why,
        });
        // Questions made at the same moment are ordered as drafts from one text are, the later one first.
        clock.Advance(TimeSpan.FromSeconds(1));
        await owner.CreateQuestionAsync(bankId, Attempts.Enumeration(Branches));
        var code = (await owner.ShareAsync(bankId)).Code();

        return new Scene(factory, clock, owner, new ApiClient(factory), bankId, code);
    }

    private static string GuestTest(string code, string id) => $"/api/shared/{code}/guest-tests/{id}";

    private static string Check(string code, string id) => $"{GuestTest(code, id)}/check";

    private static string Submit(string code, string id) => $"{GuestTest(code, id)}/submit";

    private static Dictionary<string, object?> Settings(
        int count = 2,
        string mode = "practice",
        string style = "identification",
        int? timerMinutes = null,
        string delivery = "text")
    {
        var settings = Shares.Settings(count, mode, delivery);
        settings["style"] = style;
        settings["timerMinutes"] = timerMinutes;
        return settings;
    }

    private static object Right(int position = 1) => new { position, text = "Emilio Aguinaldo" };

    private static object Nothing => new { answers = Array.Empty<object>(), timedOut = false };

    /// <summary>A started guest test. Unshuffled, so the objective question is first.</summary>
    private sealed record Started(string Id, JsonElement Test, string Raw);

    private static async Task<Started> StartAsync(
        ApiClient client, string code, Dictionary<string, object?>? settings = null)
    {
        var response = await client.PostAsync(Shares.Tests(code), settings ?? Settings());
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var raw = await response.Content.ReadAsStringAsync();
        var body = JsonDocument.Parse(raw).RootElement;
        return new Started(body.GetProperty("guestTestId").GetString()!, body.GetProperty("test"), raw);
    }

    private static async Task<JsonElement> OkAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await ApiClient.JsonAsync(response);
    }

    private static async Task AssertEndedAsync(HttpResponseMessage response) =>
        await Shares.AssertRefusedAsync(response, HttpStatusCode.NotFound, "guest_test_not_found");

    private static async Task AssertDeadAsync(HttpResponseMessage response) =>
        await Shares.AssertRefusedAsync(response, HttpStatusCode.NotFound, "share_not_found");

    private static async Task AssertBlockedAsync(HttpResponseMessage response) =>
        await Shares.AssertRefusedAsync(response, HttpStatusCode.TooManyRequests, "share_tries_used");

    private static async Task GuessAsync(ApiClient client, int times, int from = 0)
    {
        for (var guess = from; guess < from + times; guess++)
        {
            await AssertDeadAsync(await client.Http.GetAsync(Shares.Preview(Shares.Wrong(guess))));
        }
    }

    private static bool IsNull(JsonElement element, string property) =>
        element.GetProperty(property).ValueKind == JsonValueKind.Null;

    /// <summary>How many rows every table holds.</summary>
    private Task<List<int>> RowCountsAsync() => app.QueryAsync(async db => new List<int>
    {
        await db.Users.CountAsync(),
        await db.UserClaims.CountAsync(),
        await db.UserLogins.CountAsync(),
        await db.UserTokens.CountAsync(),
        await db.Banks.CountAsync(),
        await db.Questions.CountAsync(),
        await db.Sources.CountAsync(),
        await db.Attempts.CountAsync(),
        await db.Set<Data.AttemptAnswer>().CountAsync(),
    });

    [Fact]
    public async Task A_guest_sees_the_preview_with_nothing_of_their_own()
    {
        await using var scene = await SetUpAsync();

        var response = await scene.Guest.Http.GetAsync(Shares.Preview(scene.Code));

        var text = await response.Content.ReadAsStringAsync();
        var preview = await OkAsync(response);
        Assert.Equal(2, preview.GetProperty("questionCount").GetInt32());
        Assert.False(preview.GetProperty("isOwner").GetBoolean());
        Assert.True(IsNull(preview, "myCopyBankId"));
        foreach (var hidden in new[] { "Aguinaldo", "Rizal", "Miong", "Malolos", "Executive" })
        {
            Assert.DoesNotContain(hidden, text);
        }
    }

    [Fact]
    public async Task A_guest_starts_a_practice_test_checks_it_and_submits_it()
    {
        await using var scene = await SetUpAsync();

        var started = await StartAsync(scene.Guest, scene.Code);

        Assert.Matches("^[A-Za-z0-9_-]{22}$", started.Id);
        Assert.True(IsNull(started.Test, "attemptId"));
        Assert.True(IsNull(started.Test, "bankId"));
        Assert.Equal(scene.Code, started.Test.GetProperty("shareCode").GetString());
        Assert.Equal(2, started.Test.GetProperty("items").GetArrayLength());
        // Nothing about any answer before it's checked.
        foreach (var hidden in new[] { "Aguinaldo", "Miong", "Malolos", "Executive", "Judicial" })
        {
            Assert.DoesNotContain(hidden, started.Raw);
        }

        var response = await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right());
        var raw = await response.Content.ReadAsStringAsync();
        var check = await OkAsync(response);
        Assert.Equal(1, check.GetProperty("score").GetDecimal());
        Assert.Equal("Emilio Aguinaldo", check.GetProperty("correctAnswer").GetString());
        Assert.Equal(Why, check.GetProperty("explanation").GetString());
        Assert.Equal(1, check.GetProperty("inARow").GetInt32());
        // Only the question checked.
        Assert.DoesNotContain("Executive", raw);
        Assert.DoesNotContain("Judicial", raw);

        var result = await OkAsync(await scene.Guest.PostAsync(Submit(scene.Code, started.Id), new
        {
            answers = new object[] { new { position = 2, items = new[] { "Judicial", "Executive", "Senate" } } },
            timedOut = false,
        }));
        Assert.True(IsNull(result, "id"));
        Assert.True(IsNull(result, "bankId"));
        Assert.False(result.GetProperty("bankExists").GetBoolean());
        Assert.False(result.GetProperty("isNewBest").GetBoolean());
        Assert.Equal(scene.Code, result.GetProperty("shareCode").GetString());
        Assert.Equal(1.67m, result.GetProperty("score").GetDecimal());
        Assert.Equal(84, result.GetProperty("percent").GetInt32());
        Assert.Equal("passed", result.GetProperty("verdict").GetString());
        Assert.Equal(1, result.GetProperty("bestRun").GetInt32());
        Assert.Equal("Emilio Aguinaldo", result.GetProperty("items")[0].GetProperty("yourAnswer").GetString());
    }

    [Fact]
    public async Task An_exam_shows_no_answers_until_it_is_submitted()
    {
        await using var scene = await SetUpAsync();
        var started = await StartAsync(scene.Guest, scene.Code, Settings(mode: "exam", style: "multipleChoice"));

        var response = await scene.Guest.PostAsync(Check(scene.Code, started.Id), new { position = 1, choice = 0 });

        var raw = await response.Content.ReadAsStringAsync();
        await Shares.AssertRefusedAsync(response, HttpStatusCode.Conflict, "not_practice");
        Assert.DoesNotContain("Aguinaldo", raw);
        Assert.DoesNotContain(Why, started.Raw);
        Assert.DoesNotContain("Executive", started.Raw);

        var choices = started.Test.GetProperty("items")[0].GetProperty("choices")
            .EnumerateArray().Select(c => c.GetString()).ToList();
        var result = await OkAsync(await scene.Guest.PostAsync(Submit(scene.Code, started.Id), new
        {
            answers = new object[] { new { position = 1, choice = choices.IndexOf("Emilio Aguinaldo") } },
            timedOut = false,
        }));
        Assert.Equal(50, result.GetProperty("percent").GetInt32());
        Assert.Equal(Why, result.GetProperty("items")[0].GetProperty("explanation").GetString());
        Assert.True(IsNull(result, "bestRun"));
    }

    [Fact]
    public async Task A_repeated_check_gives_the_first_grade_again()
    {
        await using var scene = await SetUpAsync();
        var started = await StartAsync(scene.Guest, scene.Code);
        await OkAsync(await scene.Guest.PostAsync(Check(scene.Code, started.Id), new { position = 1, text = "Rizal" }));
        await OkAsync(await scene.Guest.PostAsync(
            Check(scene.Code, started.Id), new { position = 2, items = new[] { "Executive", "Legislative", "Judicial" } }));

        var again = await OkAsync(await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right()));

        Assert.Equal(0, again.GetProperty("score").GetDecimal());
        Assert.Equal("Rizal", again.GetProperty("response").GetProperty("text").GetString());
        // The run as it stands now, after the second question.
        Assert.Equal(1, again.GetProperty("inARow").GetInt32());
        Assert.Equal(1, again.GetProperty("bestRun").GetInt32());
        var result = await OkAsync(await scene.Guest.PostAsync(Submit(scene.Code, started.Id), Nothing));
        Assert.Equal(1, result.GetProperty("score").GetDecimal());
    }

    [Fact]
    public async Task A_check_is_refused_as_it_is_for_anyone()
    {
        await using var scene = await SetUpAsync();
        var started = await StartAsync(scene.Guest, scene.Code, Settings(timerMinutes: 5));
        var check = Check(scene.Code, started.Id);

        await Banks.AssertInvalidAsync(
            await scene.Guest.PostAsync(check, new { position = 1, text = "  " }), "answer", "answer_empty");
        await Banks.AssertInvalidAsync(await scene.Guest.PostAsync(check, Right(3)), "position", "position_invalid");

        scene.Clock.Advance(TimeSpan.FromMinutes(5) + TimeSpan.FromSeconds(31));
        await Shares.AssertRefusedAsync(
            await scene.Guest.PostAsync(check, Right()), HttpStatusCode.Conflict, "time_up");

        var result = await OkAsync(await scene.Guest.PostAsync(Submit(scene.Code, started.Id), Nothing));
        Assert.True(result.GetProperty("timedOut").GetBoolean());
        Assert.Equal(300, result.GetProperty("durationSeconds").GetInt32());
    }

    [Fact]
    public async Task Voice_needs_an_account()
    {
        await using var scene = await SetUpAsync();

        var response = await scene.Guest.PostAsync(Shares.Tests(scene.Code), Settings(delivery: "voice"));

        await Shares.AssertRefusedAsync(response, HttpStatusCode.BadRequest, "voice_needs_account");
        // Someone signed in may.
        await scene.Owner.StartSharedAsync(scene.Code, Settings(delivery: "voice"));
    }

    [Fact]
    public async Task Bad_settings_and_an_empty_bank_are_refused()
    {
        await using var scene = await SetUpAsync();

        await Banks.AssertInvalidAsync(
            await scene.Guest.PostAsync(Shares.Tests(scene.Code), Settings(count: 3)), "count", "count_invalid");
        await Banks.AssertInvalidAsync(
            await scene.Guest.PostAsync(Shares.Tests(scene.Code), Settings(delivery: "sign")),
            "delivery",
            "delivery_invalid");

        await app.QueryAsync(db => db.Questions
            .Where(q => q.BankId == scene.BankId)
            .ExecuteUpdateAsync(changes => changes.SetProperty(q => q.Status, Data.QuestionStatus.Draft)));
        await Shares.AssertRefusedAsync(
            await scene.Guest.PostAsync(Shares.Tests(scene.Code), Settings()),
            HttpStatusCode.Conflict,
            "no_ready_questions");
    }

    [Fact]
    public async Task Nothing_a_guest_does_is_written_to_the_database()
    {
        await using var scene = await SetUpAsync();
        var rows = await RowCountsAsync();
        var bank = (await app.BankRowAsync(scene.BankId))!;

        await OkAsync(await scene.Guest.Http.GetAsync(Shares.Preview(scene.Code)));
        var settings = Settings();
        settings["userId"] = Guid.NewGuid();
        settings["bankId"] = 1;
        var started = await StartAsync(scene.Guest, scene.Code, settings);
        await OkAsync(await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right()));
        await OkAsync(await scene.Guest.PostAsync(Submit(scene.Code, started.Id), Nothing));

        Assert.Equal(rows, await RowCountsAsync());
        var after = (await app.BankRowAsync(scene.BankId))!;
        Assert.Equal(bank.UpdatedAt, after.UpdatedAt);
        Assert.Equal(0, after.CopiesCount);
    }

    [Fact]
    public async Task A_guest_can_do_nothing_else()
    {
        await using var scene = await SetUpAsync();
        var guest = scene.Guest;

        HttpResponseMessage[] responses =
        [
            await guest.Http.GetAsync("/api/me"),
            await guest.Http.GetAsync("/api/me/progress"),
            await guest.Http.GetAsync(Banks.All),
            await guest.Http.GetAsync(Banks.Bank(scene.BankId)),
            await guest.Http.GetAsync(Banks.Questions(scene.BankId)),
            await guest.PostAsync(Banks.All, new { name = "Mine" }),
            await guest.PostAsync(Attempts.All, Attempts.Settings(scene.BankId)),
            await guest.Http.GetAsync(Attempts.All),
            await guest.PostAsync(Shares.Copy(scene.Code)),
            await guest.PostAsync(Shares.Renew(scene.BankId)),
        ];

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode));
    }

    [Theory]
    [InlineData("off")]
    [InlineData("renewed")]
    [InlineData("ended")]
    [InlineData("deleted")]
    public async Task A_code_that_stops_working_ends_the_guest_s_test(string how)
    {
        await using var scene = await SetUpAsync();
        var started = await StartAsync(scene.Guest, scene.Code);
        var other = await StartAsync(scene.Guest, scene.Code);

        if (how == "ended")
        {
            // Thirty days on, to the minute. A guest test lasts 2 hours, so it's started again just before.
            scene.Clock.Advance(TimeSpan.FromDays(30) - TimeSpan.FromMinutes(1));
            started = await StartAsync(scene.Guest, scene.Code);
            other = await StartAsync(scene.Guest, scene.Code);
            await OkAsync(await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right()));
            scene.Clock.Advance(TimeSpan.FromMinutes(1));
        }
        else
        {
            await OkAsync(await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right()));
            var response = how switch
            {
                "off" => await scene.Owner.DeleteAsync(Shares.Share(scene.BankId)),
                "renewed" => await scene.Owner.PostAsync(Shares.Renew(scene.BankId)),
                _ => await scene.Owner.DeleteAsync(Banks.Bank(scene.BankId)),
            };
            Assert.True(response.IsSuccessStatusCode);
        }

        await AssertDeadAsync(await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right(2)));
        await AssertDeadAsync(await scene.Guest.PostAsync(Submit(scene.Code, other.Id), Nothing));
        await AssertDeadAsync(await scene.Guest.PostAsync(Submit(scene.Code, started.Id), Nothing));
        await AssertDeadAsync(await scene.Guest.Http.GetAsync(Shares.Preview(scene.Code)));
        await AssertDeadAsync(await scene.Guest.PostAsync(Shares.Tests(scene.Code), Settings()));
    }

    [Fact]
    public async Task Turning_sharing_back_on_does_not_bring_a_test_back()
    {
        await using var scene = await SetUpAsync();
        var started = await StartAsync(scene.Guest, scene.Code);
        await scene.Owner.DeleteAsync(Shares.Share(scene.BankId));
        var code = (await scene.Owner.ShareAsync(scene.BankId)).Code();

        await AssertDeadAsync(await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right()));
        // Nor under the new code.
        await AssertEndedAsync(await scene.Guest.PostAsync(Check(code, started.Id), Right()));
    }

    [Fact]
    public async Task A_test_is_reached_only_by_its_id_under_its_own_code()
    {
        await using var scene = await SetUpAsync();
        var started = await StartAsync(scene.Guest, scene.Code);
        var otherBank = await scene.Owner.CreateBankAsync("Biology");
        await scene.Owner.CreateQuestionAsync(otherBank);
        var otherCode = (await scene.Owner.ShareAsync(otherBank)).Code();

        await AssertEndedAsync(await scene.Guest.PostAsync(Check(otherCode, started.Id), Right()));
        await AssertEndedAsync(await scene.Guest.PostAsync(Submit(otherCode, started.Id), Nothing));
        await AssertEndedAsync(await scene.Guest.PostAsync(Check(scene.Code, "no-such-test"), Right()));
        await AssertDeadAsync(await scene.Guest.PostAsync(Check(Shares.Wrong(), started.Id), Right()));

        // The test itself is as it was, and its code may be typed any way.
        var typed = $"{scene.Code[..4]}-{scene.Code[4..]}".ToLowerInvariant();
        await OkAsync(await scene.Guest.PostAsync(Check(typed, started.Id), Right()));
    }

    [Fact]
    public async Task A_submitted_test_is_gone()
    {
        await using var scene = await SetUpAsync();
        var started = await StartAsync(scene.Guest, scene.Code);
        await OkAsync(await scene.Guest.PostAsync(Submit(scene.Code, started.Id), Nothing));

        await AssertEndedAsync(await scene.Guest.PostAsync(Submit(scene.Code, started.Id), Nothing));
        await AssertEndedAsync(await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right()));
    }

    [Fact]
    public async Task Submits_sent_together_finish_the_test_once()
    {
        await using var scene = await SetUpAsync();
        var started = await StartAsync(scene.Guest, scene.Code);

        var responses = await Task.WhenAll(
            Enumerable.Range(0, 8).Select(_ => scene.Guest.PostAsync(Submit(scene.Code, started.Id), Nothing)));

        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.OK);
        Assert.Equal(7, responses.Count(r => r.StatusCode == HttpStatusCode.NotFound));
    }

    [Fact]
    public async Task A_guest_test_is_over_after_two_hours()
    {
        await using var scene = await SetUpAsync();
        var started = await StartAsync(scene.Guest, scene.Code);

        scene.Clock.Advance(TimeSpan.FromHours(2) - TimeSpan.FromSeconds(1));
        await OkAsync(await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right()));

        scene.Clock.Advance(TimeSpan.FromSeconds(1));
        await AssertEndedAsync(await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right(2)));
        await AssertEndedAsync(await scene.Guest.PostAsync(Submit(scene.Code, started.Id), Nothing));
    }

    [Fact]
    public async Task Only_so_many_guest_tests_can_be_open_at_once()
    {
        await using var scene = await SetUpAsync(("Guests:MaxOpenTests", "2"));
        var first = await StartAsync(scene.Guest, scene.Code);
        await StartAsync(scene.Guest, scene.Code);

        await Shares.AssertRefusedAsync(
            await scene.Guest.PostAsync(Shares.Tests(scene.Code), Settings()),
            HttpStatusCode.ServiceUnavailable,
            "guests_busy");
        // Tests that are saved don't take up room.
        await scene.Owner.StartSharedAsync(scene.Code, Settings());

        await OkAsync(await scene.Guest.PostAsync(Submit(scene.Code, first.Id), Nothing));
        await StartAsync(scene.Guest, scene.Code);

        scene.Clock.Advance(TimeSpan.FromHours(2));
        await StartAsync(scene.Guest, scene.Code);
        await StartAsync(scene.Guest, scene.Code);
    }

    [Fact]
    public async Task Guests_wrong_codes_are_counted_by_address()
    {
        await using var scene = await SetUpAsync();
        await GuessAsync(scene.Guest, 20);

        await AssertBlockedAsync(await scene.Guest.Http.GetAsync(Shares.Preview(scene.Code)));
        // Another visitor from the same address is held back too, but not someone signed in.
        using var another = new ApiClient(scene.Factory);
        await AssertBlockedAsync(await another.PostAsync(Shares.Tests(scene.Code), Settings()));
        await scene.Owner.GetJsonAsync(Shares.Preview(scene.Code));

        scene.Clock.Advance(TimeSpan.FromMinutes(60));
        await OkAsync(await scene.Guest.Http.GetAsync(Shares.Preview(scene.Code)));
    }

    [Fact]
    public async Task Wrong_codes_on_the_guest_test_calls_count_too()
    {
        await using var scene = await SetUpAsync();
        for (var guess = 0; guess < 10; guess++)
        {
            await AssertDeadAsync(await scene.Guest.PostAsync(Check(Shares.Wrong(guess), "made-up"), Right()));
            await AssertDeadAsync(await scene.Guest.PostAsync(Submit(Shares.Wrong(guess), "made-up"), Nothing));
        }

        await AssertBlockedAsync(await scene.Guest.PostAsync(Check(scene.Code, "made-up"), Right()));
        await AssertBlockedAsync(await scene.Guest.PostAsync(Submit(scene.Code, "made-up"), Nothing));
    }

    [Fact]
    public async Task An_open_guest_test_goes_on_during_a_block()
    {
        await using var scene = await SetUpAsync();
        var started = await StartAsync(scene.Guest, scene.Code);
        await GuessAsync(scene.Guest, 20);

        await AssertBlockedAsync(await scene.Guest.PostAsync(Shares.Tests(scene.Code), Settings()));
        await AssertBlockedAsync(await scene.Guest.PostAsync(Check(scene.Code, "made-up"), Right()));
        await AssertBlockedAsync(await scene.Guest.PostAsync(Check(Shares.Wrong(30), started.Id), Right()));

        await OkAsync(await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right()));
        await OkAsync(await scene.Guest.PostAsync(Submit(scene.Code, started.Id), Nothing));
        // Once it's finished, its id opens nothing.
        await AssertBlockedAsync(await scene.Guest.PostAsync(Submit(scene.Code, started.Id), Nothing));
    }

    [Fact]
    public async Task A_code_that_dies_during_a_block_still_ends_the_test()
    {
        await using var scene = await SetUpAsync();
        var started = await StartAsync(scene.Guest, scene.Code);
        await GuessAsync(scene.Guest, 20);
        await scene.Owner.DeleteAsync(Shares.Share(scene.BankId));

        await AssertDeadAsync(await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right()));
        await AssertBlockedAsync(await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right()));
    }

    [Fact]
    public async Task An_ended_test_s_dead_code_counts_as_a_wrong_one()
    {
        await using var scene = await SetUpAsync();
        var started = await StartAsync(scene.Guest, scene.Code);
        await scene.Owner.DeleteAsync(Shares.Share(scene.BankId));
        await GuessAsync(scene.Guest, 19);

        await AssertDeadAsync(await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right()));

        await AssertBlockedAsync(await scene.Guest.Http.GetAsync(Shares.Preview(Shares.Wrong(40))));
    }

    [Fact]
    public async Task Guest_answers_have_a_rate_limit()
    {
        await using var scene = await SetUpAsync();
        var started = await StartAsync(scene.Guest, scene.Code);
        for (var made = 0; made < 120; made++)
        {
            await OkAsync(await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right()));
        }

        // Check and submit share the limit.
        var response = await scene.Guest.PostAsync(Submit(scene.Code, started.Id), Nothing);

        await Shares.AssertRefusedAsync(response, HttpStatusCode.TooManyRequests, "rate_limited");
        Assert.True(response.Headers.RetryAfter?.Delta > TimeSpan.Zero);
    }

    [Fact]
    public async Task Guest_changes_without_the_antiforgery_header_are_refused()
    {
        await using var scene = await SetUpAsync();
        var started = await StartAsync(scene.Guest, scene.Code);

        HttpResponseMessage[] responses =
        [
            await scene.Guest.PostAsync(Shares.Tests(scene.Code), Settings(), withToken: false),
            await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right(), withToken: false),
            await scene.Guest.PostAsync(Submit(scene.Code, started.Id), Nothing, withToken: false),
        ];

        foreach (var response in responses) Assert.Equal("antiforgery_failed", await ApiClient.CodeAsync(response));
        await OkAsync(await scene.Guest.PostAsync(Submit(scene.Code, started.Id), Nothing));
    }

    [Fact]
    public async Task A_huge_answer_is_turned_down()
    {
        await using var scene = await SetUpAsync();
        var started = await StartAsync(scene.Guest, scene.Code);
        var body = JsonSerializer.Serialize(new { position = 1, text = new string('a', 17 * 1024) });
        var content = new StringContent(body, Encoding.UTF8, "application/json");
        content.Headers.ContentLength = Encoding.UTF8.GetByteCount(body);

        var response = await scene.Guest.PostContentAsync(Check(scene.Code, started.Id), content);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("validation_failed", await ApiClient.CodeAsync(response));
        // Nothing was checked.
        var check = await OkAsync(await scene.Guest.PostAsync(Check(scene.Code, started.Id), Right()));
        Assert.Equal(1, check.GetProperty("score").GetDecimal());
    }
}
