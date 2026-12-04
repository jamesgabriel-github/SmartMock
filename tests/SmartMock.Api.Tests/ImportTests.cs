using System.Net;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Hosting;
using SmartMock.Api.Data;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

/// <summary>The two import calls, and an import's source and drafts (docs/06 section 5.3a).</summary>
[Collection(DatabaseCollection.Name)]
public class ImportTests(DatabaseFixture app)
{
    private const string Sample = "06-word-numbering-bold";

    [Fact]
    public async Task A_Word_file_goes_into_the_box_and_its_text_gives_the_expected_questions()
    {
        var (client, bank) = await BankAsync();
        var sources = await SourceTotalAsync();

        var read = await client.FileTextAsync("Health quiz.docx", Documents.ImportSample($"{Sample}.docx"));

        Assert.Equal(HttpStatusCode.OK, read.StatusCode);
        var file = await ApiClient.JsonAsync(read);
        Assert.Equal(["text", "truncated", "fileName"], file.EnumerateObject().Select(p => p.Name));
        var text = file.GetProperty("text").GetString()!;
        Assert.Equal(Documents.ImportSampleText($"{Sample}.txt").TrimEnd('\n'), text);
        Assert.False(file.GetProperty("truncated").GetBoolean());
        Assert.Equal("Health quiz.docx", file.GetProperty("fileName").GetString());
        Assert.Equal(sources, await SourceTotalAsync());

        var (_, result) = await client.ImportedAsync(bank, text, "file", "Health quiz.docx");

        var expected = JsonNode.Parse(Documents.ImportSampleText($"{Sample}.expected.json"))!["questions"]!.AsArray();
        var found = JsonNode.Parse(result.GetProperty("questions").GetRawText())!.AsArray();
        Assert.Equal(expected.Count, found.Count);
        foreach (var (should, got) in expected.Zip(found))
        {
            foreach (var (name, value) in should!.AsObject())
            {
                Assert.True(JsonNode.DeepEquals(value, got![name]), $"{name} of {should.ToJsonString()}");
            }
        }
    }

    [Fact]
    public async Task An_import_is_done_at_once_and_keeps_the_text_as_sent()
    {
        var (client, bank) = await BankAsync();

        var (source, result) = await client.ImportedAsync(bank, $"  {Imports.Paper}  ", "file", "  quiz.pdf ");

        Assert.Equal("import", result.GetProperty("mode").GetString());
        var status = await client.GetJsonAsync(Runs.Source(source));
        Assert.Equal("import", status.GetProperty("purpose").GetString());
        Assert.Equal("file", status.GetProperty("kind").GetString());
        Assert.Equal("quiz.pdf", status.GetProperty("label").GetString());
        Assert.Equal("done", status.GetProperty("status").GetString());
        Assert.Equal(Imports.Paper, status.GetProperty("text").GetString());
        Assert.False(status.TryGetProperty("sentences", out _));
        Assert.True(JsonNode.DeepEquals(
            JsonNode.Parse(result.GetRawText()), JsonNode.Parse(status.GetProperty("result").GetRawText())));

        var row = (await app.SourceRowAsync(source))!;
        Assert.Equal(SourcePurpose.Import, row.Purpose);
        Assert.Equal("quiz.pdf", row.FileName);
        Assert.Equal(64, row.TextHash!.Length);
        Assert.NotNull(row.FinishedAt);
        Assert.DoesNotContain(source, app.Queue.Queued);
    }

    [Fact]
    public async Task Typed_text_has_its_own_label()
    {
        var (client, bank) = await BankAsync();

        var (source, _) = await client.ImportedAsync(bank, label: "something else");

        var row = (await app.SourceRowAsync(source))!;
        Assert.Equal(("Typed or pasted text", SourceKind.Text, null), (row.Label, row.Kind, row.FileName));
    }

    [Fact]
    public async Task Text_read_from_photos_flags_every_question()
    {
        var (client, bank) = await BankAsync();

        var (source, result) = await client.ImportedAsync(bank, from: "photos", label: "2 photos");

        Assert.All(
            result.GetProperty("questions").EnumerateArray(),
            question => Assert.Contains("fromPhoto", question.Strings("flags")));
        Assert.Equal("photos", (await client.GetJsonAsync(Runs.Source(source))).GetProperty("kind").GetString());
    }

    [Fact]
    public async Task Text_with_no_questions_is_refused_and_nothing_is_kept()
    {
        var (client, bank) = await BankAsync();

        var response = await client.ImportAsync(bank, Documents.Lesson);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
        Assert.Equal("no_questions_found", await ApiClient.CodeAsync(response));
        Assert.Equal(0, await app.SourceCountAsync(bank));
    }

    [Fact]
    public async Task The_text_must_hold_ten_words_and_fit_in_the_box()
    {
        var (client, bank) = await BankAsync();

        await Banks.AssertInvalidAsync(await client.ImportAsync(bank, "1. Too short?"), "text", "text_too_short");
        await Banks.AssertInvalidAsync(
            await client.ImportAsync(bank, Imports.Paper.PadRight(100_000, 'x') + "x"), "text", "text_too_long");
        Assert.Equal(0, await app.SourceCountAsync(bank));
    }

    [Theory]
    [InlineData("url", "quiz.txt")]
    [InlineData(null, "quiz.txt")]
    [InlineData("file", "  ")]
    [InlineData("photos", null)]
    public async Task How_the_text_got_there_must_be_said(string? from, string? label)
    {
        var (client, bank) = await BankAsync();

        var response = await client.PostAsync(Imports.Start(bank), new { text = Imports.Paper, from, label });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("validation_failed", await ApiClient.CodeAsync(response));
        Assert.Equal(0, await app.SourceCountAsync(bank));
    }

    [Fact]
    public async Task A_long_label_is_cut()
    {
        var (client, bank) = await BankAsync();

        var (source, _) = await client.ImportedAsync(bank, from: "photos", label: new string('n', 300));

        Assert.Equal(200, (await app.SourceRowAsync(source))!.Label.Length);
    }

    [Fact]
    public async Task Saved_drafts_carry_the_paper_and_its_flags()
    {
        var (client, bank) = await BankAsync();

        var (source, drafts) = await client.DraftsAsync(
            bank, Documents.ImportSampleText("07-tricky-choices.txt"), "file", "biology.docx");

        Assert.Equal(5, drafts.Count);
        Assert.All(drafts, draft =>
        {
            Assert.Equal("draft", draft.GetProperty("status").GetString());
            Assert.Equal("imported", draft.GetProperty("origin").GetString());
            Assert.Equal(JsonValueKind.Null, draft.GetProperty("rule").ValueKind);
            Assert.Equal(JsonValueKind.Null, draft.GetProperty("score").ValueKind);
            Assert.Equal("en", draft.GetProperty("language").GetString());
            Assert.Equal("file", draft.GetProperty("sourceKind").GetString());
            Assert.Equal("biology.docx", draft.GetProperty("sourceLabel").GetString());
        });

        // The paper's first question is on top.
        var planet = drafts[1];
        Assert.Equal("Mars", planet.GetProperty("answer").GetString());
        Assert.Equal(["Venus", "Jupiter", "Saturn"], planet.Strings("wrongOptions"));
        Assert.Equal(["Mercury"], planet.Strings("droppedOptions"));
        Assert.Equal(["extraWrongOptions"], planet.Strings("importFlags"));
        Assert.StartsWith("2. Which planet", planet.GetProperty("sourceExcerpt").GetString());
        Assert.Equal("", drafts[2].GetProperty("answer").GetString());
        Assert.Contains("noAnswer", drafts[2].Strings("importFlags"));

        var row = (await app.QuestionRowAsync(planet.GetProperty("id").GetInt64()))!;
        Assert.Equal((source, QuestionOrigin.Imported), (row.SourceId, row.Origin));

        var again = await client.PostAsync(Runs.Drafts(source), new { indexes = new[] { 0 } });
        Assert.Equal(HttpStatusCode.Conflict, again.StatusCode);
        Assert.Equal("drafts_already_saved", await ApiClient.CodeAsync(again));
    }

    [Fact]
    public async Task Enumeration_true_or_false_and_alternates_are_saved_in_their_columns()
    {
        var (client, bank) = await BankAsync();

        var (_, drafts) = await client.DraftsAsync(
            bank,
            "Test I. Enumeration\n1. Give the three main island groups of the Philippines.\n"
            + "Test II. True or False\n1. The Sun is a star at the center of our system.\n"
            + "Test III. Identification\n1. The capital city of the Philippines is _____.\n"
            + "Answer key\nTest I\n1. Luzon, Visayas, Mindanao\nTest II\n1. T\nTest III\n1. Manila / Maynila");

        // Newest first, so in the paper's order.
        Assert.Equal(
            [("enumeration", "Luzon; Visayas; Mindanao"), ("trueFalse", "True"), ("objective", "Manila")],
            drafts.Select(d => (d.GetProperty("format").GetString(), d.GetProperty("answer").GetString())));
        Assert.Equal(["Luzon", "Visayas", "Mindanao"], drafts[0].Strings("items"));
        Assert.Equal(["Maynila"], drafts[2].Strings("acceptedAnswers"));
    }

    [Fact]
    public async Task A_choice_listed_twice_is_not_a_wrong_option_when_it_is_the_answer()
    {
        var (client, bank) = await BankAsync();

        var (_, drafts) = await client.DraftsAsync(
            bank, "1. Which planet is known as the red planet of our system?\n*a. Mars\nb. Venus\nc. Mars\nd. Earth");

        Assert.Equal(["Venus", "Earth"], drafts[0].Strings("wrongOptions"));
    }

    [Fact]
    public async Task Another_users_bank_and_import_are_not_found()
    {
        var (ana, bank) = await BankAsync();
        var (source, _) = await ana.ImportedAsync(bank);
        var (ben, _) = await BankAsync();

        await Banks.AssertNotFoundAsync(await ben.ImportAsync(bank));
        await Banks.AssertNotFoundAsync(await ben.Http.GetAsync(Runs.Source(source)));
        await Banks.AssertNotFoundAsync(await ben.PostAsync(Runs.Drafts(source), new { indexes = new[] { 0 } }));
        Assert.Equal(1, await app.SourceCountAsync(bank));
    }

    [Fact]
    public async Task Signing_in_and_the_antiforgery_header_are_needed()
    {
        var (client, bank) = await BankAsync();
        using var visitor = app.CreateClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await visitor.ImportAsync(bank)).StatusCode);
        Assert.Equal(
            HttpStatusCode.Unauthorized, (await visitor.FileTextAsync("quiz.txt", Runs.Utf8(Imports.Paper))).StatusCode);
        var forged = await client.FileTextAsync("quiz.txt", Runs.Utf8(Imports.Paper), withToken: false);
        Assert.Equal("antiforgery_failed", await ApiClient.CodeAsync(forged));
        var posted = await client.PostAsync(Imports.Start(bank), new { text = Imports.Paper, from = "typed" }, withToken: false);
        Assert.Equal("antiforgery_failed", await ApiClient.CodeAsync(posted));
    }

    [Theory]
    [InlineData("quiz.exe", "file_type")]
    [InlineData("renamed.pdf", "file_type")]
    [InlineData("renamed.docx", "file_type")]
    public async Task A_file_of_the_wrong_type_is_refused(string name, string code)
    {
        var (client, _) = await BankAsync();

        await Banks.AssertInvalidAsync(await client.FileTextAsync(name, Runs.Utf8(Imports.Paper)), "file", code);
    }

    [Fact]
    public async Task A_missing_or_too_large_file_is_refused()
    {
        var (client, _) = await BankAsync();
        var other = new MultipartFormDataContent { { new StringContent("nothing"), "note" } };

        await Banks.AssertInvalidAsync(await client.PostContentAsync(Imports.FileText, other), "file", "file_missing");
        await Banks.AssertInvalidAsync(
            await client.FileTextAsync("big.txt", Enumerable.Repeat((byte)'a', 10 * 1024 * 1024 + 1).ToArray()),
            "file", "file_too_large");
        await Banks.AssertInvalidAsync(
            await client.FileTextAsync("huge.txt", Enumerable.Repeat((byte)'a', 11 * 1024 * 1024).ToArray()),
            "file", "file_too_large");
    }

    [Fact]
    public async Task A_file_with_nothing_to_read_says_why()
    {
        var (client, _) = await BankAsync();

        var scan = await client.FileTextAsync("scan.pdf", Documents.Pdf([], []));
        var damaged = await client.FileTextAsync("broken.pdf", Runs.Utf8("%PDF-1.7 and then nothing a reader knows"));

        Assert.Equal(HttpStatusCode.UnprocessableEntity, scan.StatusCode);
        Assert.Equal("no_text_found", await ApiClient.CodeAsync(scan));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, damaged.StatusCode);
        Assert.Equal("file_unreadable", await ApiClient.CodeAsync(damaged));
    }

    [Fact]
    public async Task A_long_file_is_cut_and_says_so()
    {
        var (client, _) = await BankAsync();
        var lines = string.Join("\n", Enumerable.Repeat(new string('a', 99), 1500));

        var file = await ApiClient.JsonAsync(await client.FileTextAsync("long.txt", Runs.Utf8(lines)));

        Assert.True(file.GetProperty("truncated").GetBoolean());
        Assert.Equal(99_999, file.GetProperty("text").GetString()!.Length);
    }

    /// <summary>ASP.NET would write an upload this size to a temporary file. The upload for generating drafts
    /// shows that the watch would see it.</summary>
    [Fact]
    public async Task A_file_for_the_box_never_touches_the_disk()
    {
        var (client, bank) = await BankAsync();
        var big = Runs.Utf8(Imports.Paper + new string('\n', 500_000));
        var folder = Environment.GetEnvironmentVariable("ASPNETCORE_TEMP") ?? Path.GetTempPath();
        var written = 0;
        using var watcher = new FileSystemWatcher(folder, "ASPNETCORE_*");
        watcher.Created += (_, _) => Interlocked.Increment(ref written);
        watcher.EnableRaisingEvents = true;

        Assert.Equal(HttpStatusCode.OK, (await client.FileTextAsync("quiz.txt", big)).StatusCode);
        // Without the header, the antiforgery check reads the form to look for the token there.
        Assert.Equal(HttpStatusCode.BadRequest, (await client.FileTextAsync("quiz.txt", big, withToken: false)).StatusCode);
        await Task.Delay(500);
        Assert.Equal(0, written);

        await Runs.StartedAsync(await client.UploadAsync(bank, "quiz.txt", big));
        await Task.Delay(500);
        Assert.NotEqual(0, written);
    }

    [Fact]
    public async Task Photo_text_is_only_for_imports()
    {
        var (client, bank) = await BankAsync();

        var response = await client.PostAsync(Runs.Start(bank), new { kind = "photos", text = Documents.Lesson });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(0, await app.SourceCountAsync(bank));
    }

    [Theory]
    [InlineData("RateLimits:ImportFile:Permits", true)]
    [InlineData("RateLimits:Import:Permits", false)]
    public async Task Both_calls_have_their_own_rate_limit(string setting, bool file)
    {
        await using var factory = app.CreateFactory(runJobs: false)
            .WithWebHostBuilder(builder => builder.UseSetting(setting, "1"));
        using var client = new ApiClient(factory);
        await client.RegisterAsync();
        var bank = await client.CreateBankAsync();
        Task<HttpResponseMessage> Call() =>
            file ? client.FileTextAsync("quiz.txt", Runs.Utf8(Imports.Paper)) : client.ImportAsync(bank);

        Assert.True((await Call()).IsSuccessStatusCode);
        var refused = await Call();

        Assert.Equal(HttpStatusCode.TooManyRequests, refused.StatusCode);
        Assert.Equal("rate_limited", await ApiClient.CodeAsync(refused));
        Assert.True(refused.Headers.RetryAfter!.Delta > TimeSpan.Zero);
    }

    private async Task<(ApiClient Client, long Bank)> BankAsync()
    {
        var client = app.CreateClient();
        await client.RegisterAsync();
        return (client, await client.CreateBankAsync());
    }

    private Task<int> SourceTotalAsync() => app.QueryAsync(db => Task.FromResult(db.Sources.Count()));
}
